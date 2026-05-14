import fs from 'fs'
import path from 'path'
import readline from 'readline'
import { chromium } from 'playwright'

const args = process.argv.slice(2)

function argValue(name, fallback = '') {
  const flag = `--${name}`
  const idx = args.indexOf(flag)
  if (idx >= 0 && args[idx + 1]) return args[idx + 1]
  return fallback
}

const workspaceRoot = process.cwd()
const setupBase = argValue('setupBase', process.env.CLOUDCC_SETUP_BASE || 'https://global-gw.cloudcc.com')
const targetUrl =
  argValue('targetUrl', process.env.CLOUDCC_CAPTURE_URL || '') ||
  'https://ap0.cloudcc.com/setup/#/settings/customobject'
const screenshotName = argValue('screenshot', `cloudcc-field-after-login-${Date.now()}.png`)
const outDir = path.resolve(argValue('outDir', path.join(workspaceRoot, 'temp-check')))
const storageStatePath = path.resolve(argValue('stateOut', path.join(outDir, 'cloudcc-storage-state.json')))
const captureOutPath = path.resolve(argValue('captureOut', path.join(outDir, `cloudcc-create-field-capture.${Date.now()}.json`)))
const screenshotPath = path.resolve(path.join(outDir, screenshotName))
const localTokenCachePath = path.join(workspaceRoot, '.cloudcc-cache.json')

fs.mkdirSync(outDir, { recursive: true })

function readCloudccAccessToken() {
  const envToken = String(process.env.CLOUDCC_ACCESS_TOKEN || '').trim()
  if (envToken) return envToken
  try {
    if (!fs.existsSync(localTokenCachePath)) return ''
    const raw = fs.readFileSync(localTokenCachePath, 'utf8')
    const json = JSON.parse(raw)
    for (const value of Object.values(json || {})) {
      const token = String(value && value.accessToken ? value.accessToken : '').trim()
      if (token) return token
    }
  } catch {
    return ''
  }
  return ''
}

function redactHeaders(headers) {
  const redacted = {}
  for (const [key, value] of Object.entries(headers || {})) {
    const lower = key.toLowerCase()
    if (lower.includes('authorization') || lower.includes('token') || lower.includes('cookie') || lower.includes('secret')) {
      redacted[key] = '[REDACTED]'
    } else {
      redacted[key] = value
    }
  }
  return redacted
}

function truncate(text, max = 12000) {
  if (typeof text !== 'string') return text
  if (text.length <= max) return text
  return text.slice(0, max) + '...<truncated>'
}

function safeJsonParse(text) {
  if (typeof text !== 'string') return null
  const trimmed = text.trim()
  if (!trimmed) return null
  try {
    return JSON.parse(trimmed)
  } catch {
    return null
  }
}

function waitForEnter(promptText) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  return new Promise((resolve) => {
    rl.question(promptText, () => {
      rl.close()
      resolve()
    })
  })
}

function isFieldSetupEndpoint(url) {
  const u = String(url || '').toLowerCase()
  return (
    u.includes('/setup/api/fieldsetup/newpage') ||
    u.includes('/setup/api/fieldsetup/newfield') ||
    u.includes('/setup/api/fieldsetup/save') ||
    u.includes('/ccsetup/api/fieldsetup/newfield') ||
    u.includes('/ccsetup/api/fieldsetup/save') ||
    u.includes('/ccsetup/api/fieldsetup/newpage')
  )
}

const capture = {
  meta: {
    createdAt: new Date().toISOString(),
    setupBase,
    targetUrl,
    storageStatePath,
    screenshotPath,
  },
  matched: null,
  events: [],
}

let matchedRequest = null
let matchedResponse = null

console.log('[cloudcc-login-field] Opening browser for login and one sample field creation')
console.log('[cloudcc-login-field] targetUrl =', targetUrl)
console.log('[cloudcc-login-field] storageStateOut =', storageStatePath)
console.log('[cloudcc-login-field] screenshotOut =', screenshotPath)
console.log('[cloudcc-login-field] captureOut =', captureOutPath)

const browser = await chromium.launch({ headless: false })
const accessToken = readCloudccAccessToken()
const context = await browser.newContext({
  storageState: fs.existsSync(storageStatePath) ? storageStatePath : undefined,
  viewport: null,
})

if (accessToken) {
  await context.addInitScript((token) => {
    try {
      localStorage.setItem('accessToken', token)
      localStorage.setItem('accesstoken', token)
    } catch {
      // ignore
    }
  }, accessToken)
}

function attachNetworkLogging(page) {
  if (!page || page.__captureAttached) return
  page.__captureAttached = true

  page.on('request', async (req) => {
    try {
      if (req.method() !== 'POST' && req.method() !== 'PUT') return
      const url = req.url()
      const postData = req.postData() || ''
      const event = {
        t: new Date().toISOString(),
        kind: 'request',
        method: req.method(),
        url,
        headers: redactHeaders(req.headers()),
        postData: truncate(postData, 15000),
        postDataJson: safeJsonParse(postData),
      }
      capture.events.push(event)
      if (!matchedRequest && isFieldSetupEndpoint(url)) {
        matchedRequest = event
        console.log('[cloudcc-login-field] Matched field request:', url)
      }
    } catch {
      // ignore
    }
  })

  page.on('response', async (resp) => {
    try {
      const req = resp.request()
      if (req.method() !== 'POST' && req.method() !== 'PUT') return
      const url = resp.url()
      const info = {
        t: new Date().toISOString(),
        kind: 'response',
        url,
        status: resp.status(),
        ok: resp.ok(),
        headers: redactHeaders(resp.headers()),
      }
      try {
        info.body = truncate(await resp.text(), 20000)
      } catch {
        info.body = ''
      }
      capture.events.push(info)
      if (!matchedResponse && matchedRequest && isFieldSetupEndpoint(url)) {
        matchedResponse = info
        console.log('[cloudcc-login-field] Matched field response status:', resp.status())
      }
    } catch {
      // ignore
    }
  })

  page.on('popup', (popup) => attachNetworkLogging(popup))
}

const page = context.pages()[0] || (await context.newPage())
for (const p of context.pages()) attachNetworkLogging(p)
context.on('page', (p) => attachNetworkLogging(p))

await page.goto(targetUrl, { waitUntil: 'domcontentloaded' })

await waitForEnter(
  '\n[cloudcc-login-field] Please login in the opened browser if needed, then create ONE sample field in the UI.\n' +
    "After the field is saved and visible on screen, press Enter here to save login state and screenshot.\n> "
)

await page.screenshot({ path: screenshotPath, fullPage: true })
capture.matched = { request: matchedRequest, response: matchedResponse }
fs.writeFileSync(captureOutPath, JSON.stringify(capture, null, 2), 'utf8')
await context.storageState({ path: storageStatePath })

console.log('[cloudcc-login-field] Saved screenshot:', screenshotPath)
console.log('[cloudcc-login-field] Saved storageState:', storageStatePath)
console.log('[cloudcc-login-field] Saved capture:', captureOutPath)

await context.close()
await browser.close()

