import fs from 'fs'
import path from 'path'
import { spawnSync } from 'child_process'
import {
  argValue,
  isLookupField,
  nowStamp,
  parseSections,
  readJson,
  writeJson,
} from './_cloudcc_shared.mjs'

const args = process.argv.slice(2)
const workspace = process.cwd()
const defsPath = path.resolve(argValue(args, 'defs', path.join(workspace, 'temp-check', 'publish-browser-field-defs.json')))
const snapshotPath = path.resolve(argValue(args, 'snapshot', path.join(workspace, 'temp-check', 'object-snapshot-latest.json')))
const statePath = path.resolve(argValue(args, 'state', path.join(workspace, 'temp-check', 'cloudcc-storage-state.json')))
const outPath = path.resolve(argValue(args, 'out', path.join(workspace, 'temp-check', `field-create-log.${nowStamp()}.json`)))
const objectFilter = argValue(args, 'object', '').trim().toLowerCase()
const execute = args.includes('--execute')
const batchScript = path.resolve(argValue(args, 'batchScript', path.join(workspace, 'scripts', 'batch-create-fields.mjs')))
const setupBase = argValue(args, 'setupBase', 'https://cnbh01gw.cloudcc.com')

function listBatchLogs() {
  const dir = path.join(workspace, 'temp-check')
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir)
    .filter((f) => /^batch-create-log\.\d+\.json$/i.test(f))
    .map((f) => ({ file: path.join(dir, f), mtimeMs: fs.statSync(path.join(dir, f)).mtimeMs }))
    .sort((a, b) => a.mtimeMs - b.mtimeMs)
}

function summarizeFieldResults(results) {
  const summary = { created: 0, failed: 0, error: 0, already_exists: 0 }
  for (const item of results || []) {
    const s = String(item.status || '').toLowerCase()
    if (s === 'created') summary.created += 1
    else if (s === 'failed') summary.failed += 1
    else if (s === 'error') summary.error += 1
    const info = String(item.returnInfo || item.error || '').toLowerCase()
    if (info.includes('already exist')) summary.already_exists += 1
  }
  return summary
}

function splitSection(section) {
  const nonLookup = []
  const lookup = []
  for (const f of section.fields || []) {
    if (isLookupField(f)) lookup.push(f)
    else nonLookup.push(f)
  }
  return { nonLookup, lookup }
}

function runBatch(defsFile, objectRow, statePath, batchScript) {
  const beforeLogs = listBatchLogs()
  const cmd = [
    'node',
    batchScript,
    '--defs', defsFile,
    '--state', statePath,
    '--object', objectRow.objectApi,
    '--prefix', objectRow.prefix,
    '--objid', objectRow.objid,
    '--label', objectRow.label || objectRow.objectApi,
    '--setupBase', setupBase,
  ]
  const run = spawnSync(cmd[0], cmd.slice(1), { cwd: workspace, encoding: 'utf8' })
  const afterLogs = listBatchLogs()
  const newLogs = afterLogs.filter((entry) => !beforeLogs.find((b) => b.file === entry.file))
  const matched = newLogs.length ? newLogs[newLogs.length - 1] : null
  let batchLog = null
  if (matched?.file) {
    try {
      batchLog = readJson(matched.file)
    } catch (_) {
      batchLog = null
    }
  }
  const fieldSummary = summarizeFieldResults(batchLog?.results || [])
  return {
    command: cmd.join(' '),
    exitCode: run.status,
    stdout: run.stdout,
    stderr: run.stderr,
    batchLogPath: matched ? path.relative(workspace, matched.file) : '',
    fieldSummary,
  }
}

function makeTempDefs(defs, targetSection, fields) {
  const tmp = {
    generatedAt: new Date().toISOString(),
    sections: [
      {
        label: targetSection.label,
        apiName: targetSection.apiName,
        fields,
      },
    ],
  }
  const p = path.join(workspace, 'temp-check', `_field-create-${targetSection.apiName}-${nowStamp()}.json`)
  writeJson(p, tmp)
  return p
}

async function main() {
  const defs = readJson(defsPath)
  const sections = parseSections(defs)
  const snapshot = readJson(snapshotPath)
  const objectsByDefs = (snapshot.objectsByDefs || []).filter((o) => o.hasDefs && o.exists)

  const selected = objectFilter
    ? objectsByDefs.filter((o) => o.objectApi.toLowerCase() === objectFilter)
    : objectsByDefs

  const report = {
    generatedAt: new Date().toISOString(),
    mode: execute ? 'execute' : 'dry-run',
    defsPath: path.relative(workspace, defsPath),
    snapshotPath: path.relative(workspace, snapshotPath),
    statePath: path.relative(workspace, statePath),
    setupBase,
    results: [],
  }

  for (const obj of selected) {
    const section = sections[obj.objectApi.toLowerCase()]
    if (!section) continue
    const { nonLookup, lookup } = splitSection(section)
    const row = {
      objectApi: obj.objectApi,
      objid: obj.objid,
      prefix: obj.prefix,
      nonLookupCount: nonLookup.length,
      lookupCount: lookup.length,
      runs: [],
    }

    if (execute) {
      if (nonLookup.length) {
        const defsFile = makeTempDefs(defs, section, nonLookup)
        row.runs.push({ phase: 'non_lookup', ...runBatch(defsFile, obj, statePath, batchScript) })
      }
      if (lookup.length) {
        const defsFile = makeTempDefs(defs, section, lookup)
        row.runs.push({ phase: 'lookup', ...runBatch(defsFile, obj, statePath, batchScript) })
      }
    } else {
      row.runs.push({
        phase: 'non_lookup',
        commandPreview: `node scripts/batch-create-fields.mjs --defs <temp_defs_nonlookup> --state ${path.relative(workspace, statePath)} --object ${obj.objectApi} --prefix ${obj.prefix} --objid ${obj.objid} --label "${obj.label || obj.objectApi}" --setupBase ${setupBase}`,
      })
      row.runs.push({
        phase: 'lookup',
        commandPreview: `node scripts/batch-create-fields.mjs --defs <temp_defs_lookup> --state ${path.relative(workspace, statePath)} --object ${obj.objectApi} --prefix ${obj.prefix} --objid ${obj.objid} --label "${obj.label || obj.objectApi}" --setupBase ${setupBase}`,
      })
    }
    report.results.push(row)
  }

  writeJson(outPath, report)
  console.log(`field_create_log=${outPath}`)
  console.log(`mode=${report.mode} objects=${report.results.length}`)
}

main().catch((err) => {
  console.error(err?.stack || err?.message || String(err))
  process.exit(1)
})
