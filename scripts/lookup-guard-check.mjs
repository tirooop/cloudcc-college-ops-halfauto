import path from 'path'
import {
  argValue,
  isLookupField,
  lookupTargetName,
  normalizeApiName,
  parseSections,
  readJson,
  writeJson,
  nowStamp,
} from './_cloudcc_shared.mjs'

const args = process.argv.slice(2)
const workspace = process.cwd()
const defsPath = path.resolve(argValue(args, 'defs', path.join(workspace, 'temp-check', 'publish-browser-field-defs.json')))
const snapshotPath = path.resolve(argValue(args, 'snapshot', path.join(workspace, 'temp-check', 'object-snapshot-latest.json')))
const outPath = path.resolve(argValue(args, 'out', path.join(workspace, 'temp-check', `lookup-guard-report.${nowStamp()}.json`)))
const strict = args.includes('--strict')

function normalizeLabel(v) {
  return String(v || '').trim().toLowerCase().replace(/[_\s]+/g, ' ')
}

function resolveLookupTarget(rawTarget, objectByApi, objectByLabel) {
  const byApi = objectByApi[normalizeApiName(rawTarget)]
  if (byApi) return byApi
  const byLabel = objectByLabel[normalizeLabel(rawTarget)]
  if (byLabel) return byLabel
  return null
}

async function main() {
  const defs = readJson(defsPath)
  const snapshot = readJson(snapshotPath)
  const sections = parseSections(defs)
  const objects = snapshot.objectsByDefs || []

  const objectByApi = {}
  const objectByLabel = {}
  for (const o of objects) {
    objectByApi[normalizeApiName(o.objectApi)] = o
    objectByLabel[normalizeLabel(o.label)] = o
  }

  const checks = []
  for (const [objectApiNorm, section] of Object.entries(sections)) {
    for (const field of section.fields || []) {
      if (!isLookupField(field)) continue
      const targetRaw = lookupTargetName(field.type)
      const targetObj = resolveLookupTarget(targetRaw, objectByApi, objectByLabel)
      const ok = Boolean(targetObj?.exists && targetObj?.objid && targetObj?.prefix)
      checks.push({
        objectApi: section.apiName,
        fieldApi: field.apiName,
        fieldLabel: field.fieldLabel,
        lookupType: field.type,
        targetRaw,
        targetResolvedObjectApi: targetObj?.objectApi || '',
        targetResolvedObjid: targetObj?.objid || '',
        targetResolvedPrefix: targetObj?.prefix || '',
        ok,
        reason: ok ? 'OK' : 'MISSING_LOOKUP_TARGET_OBJECT',
      })
    }
  }

  const errors = checks.filter((x) => !x.ok)
  const report = {
    generatedAt: new Date().toISOString(),
    defsPath: path.relative(workspace, defsPath),
    snapshotPath: path.relative(workspace, snapshotPath),
    totalLookupFields: checks.length,
    errorCount: errors.length,
    checks,
  }

  writeJson(outPath, report)
  console.log(`lookup_guard_report=${outPath}`)
  console.log(`lookup_total=${checks.length} errors=${errors.length}`)
  if (strict && errors.length > 0) process.exit(2)
}

main().catch((err) => {
  console.error(err?.stack || err?.message || String(err))
  process.exit(1)
})
