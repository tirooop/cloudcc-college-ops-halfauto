import fs from 'fs'
import path from 'path'
import { request as pwRequest } from 'playwright'

export function argValue(args, name, fallback = '') {
  const flag = `--${name}`
  const idx = args.indexOf(flag)
  if (idx >= 0 && args[idx + 1]) return args[idx + 1]
  return fallback
}

export function readJson(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '')
  return JSON.parse(raw)
}

export function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8')
}

export function nowStamp() {
  return Date.now()
}

export function extractTokenFromStorage(state) {
  const cookie = (state.cookies || []).find((c) => c.domain === '.cloudcc.com' && String(c.name || '').includes('7RI'))
  return cookie ? cookie.value : null
}

export function readOptionalJson(filePath, fallback = null) {
  if (!filePath) return fallback
  if (!fs.existsSync(filePath)) return fallback
  return readJson(filePath)
}

export function readCloudccAccessToken({
  state = null,
  envVarName = 'CLOUDCC_ACCESS_TOKEN',
  localTokenCachePath = path.join(process.cwd(), '.cloudcc-cache.json'),
} = {}) {
  const envToken = String(process.env[envVarName] || '').trim()
  if (envToken) return envToken

  const stateToken = state ? extractTokenFromStorage(state) : ''
  if (stateToken) return stateToken

  try {
    if (!fs.existsSync(localTokenCachePath)) return ''
    const cache = JSON.parse(fs.readFileSync(localTokenCachePath, 'utf8'))
    for (const value of Object.values(cache || {})) {
      const token = String(value && value.accessToken ? value.accessToken : '').trim()
      if (token) return token
    }
  } catch {
    return ''
  }

  return ''
}

export function ensureStorageStateFromEnv({
  outPath,
  jsonEnvName = 'CLOUDCC_STORAGE_STATE_JSON',
  base64EnvName = 'CLOUDCC_STORAGE_STATE_BASE64',
} = {}) {
  const rawJson = String(process.env[jsonEnvName] || '').trim()
  const rawBase64 = String(process.env[base64EnvName] || '').trim()
  if (!rawJson && !rawBase64) return ''

  let content = rawJson
  if (!content && rawBase64) {
    content = Buffer.from(rawBase64, 'base64').toString('utf8')
  }
  if (!content) return ''

  const parsed = JSON.parse(content)
  const target = path.resolve(outPath || path.join(process.cwd(), 'temp-check', 'cloudcc-storage-state.ci.json'))
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, JSON.stringify(parsed, null, 2), 'utf8')
  return target
}

export function normalizeApiName(v) {
  return String(v || '').trim().toLowerCase()
}

export async function createApiContext({ storageStatePath, token, setupBase }) {
  const origin = new URL(setupBase).origin
  const options = {
    extraHTTPHeaders: {
      'content-type': 'application/json;charset=UTF-8',
      accesstoken: token,
      referer: `${origin}/`,
      origin,
    },
  }
  if (storageStatePath && fs.existsSync(storageStatePath)) {
    options.storageState = storageStatePath
  }
  return pwRequest.newContext(options)
}

export async function postJson(ctx, url, data) {
  const resp = await ctx.post(url, { data })
  const text = await resp.text()
  let body = null
  try {
    body = JSON.parse(text)
  } catch (_) {
    body = { raw: text }
  }
  return { ok: resp.ok(), status: resp.status(), body }
}

export function parseSections(defs) {
  const sections = defs.sections || []
  const map = {}
  for (const s of sections) {
    const key = normalizeApiName(s.apiName)
    if (!key) continue
    map[key] = s
  }
  return map
}

export function isLookupField(field) {
  return /^Lookup(\s*\(|$)/i.test(String(field?.type || ''))
}

export function lookupTargetName(fieldType) {
  const m = String(fieldType || '').match(/^Lookup\s*\(([^)]+)\)/i)
  return m ? m[1].trim() : ''
}

export function isGlobalGwSetupBase(setupBase = '') {
  try {
    const url = new URL(String(setupBase || ''))
    return /global-gw\.cloudcc\.com$/i.test(url.hostname)
  } catch {
    return false
  }
}

export function resolveSetupApiPath(setupBase, legacyPath, ccsetupPath) {
  return isGlobalGwSetupBase(setupBase) ? ccsetupPath : legacyPath
}
