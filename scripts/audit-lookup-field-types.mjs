import path from 'path'
import {
  argValue,
  createApiContext,
  extractTokenFromStorage,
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
const setupBase = argValue(args, 'setupBase', 'https://cnbh01gw.cloudcc.com')
const outPath = path.resolve(argValue(args, 'out', path.join(workspace, 'temp-check', `lookup-field-audit.${nowStamp()}.json`)))
const objectFilter = argValue(args, 'object', '').trim().toLowerCase()
const strict = args.includes('--strict')

function flattenLayoutFields(layoutSections) {
  const rows = []
  for (const section of layoutSections || []) {
    for (const columnGroup of section.columns || []) {
      for (const field of columnGroup || []) {
        if (!field?.apiname) continue
        rows.push({
          apiName: String(field.apiname || ''),
          label: String(field.label || field.name || ''),
          fieldId: String(field.id || ''),
          actualType: String(field.type || ''),
          required: Boolean(field.required),
          readonly: Boolean(field.readonly),
          sectionName: String(section.sectionName || ''),
        })
      }
    }
  }
  return rows
}

function flattenObjectFields(fieldRows) {
  const rows = []
  for (const field of fieldRows || []) {
    if (!field?.apiname) continue
    rows.push({
      apiName: String(field.apiname || ''),
      label: String(field.label || field.name || ''),
      fieldId: String(field.id || ''),
      actualType: String(field.schemefieldtype || field.type || ''),
      required: String(field.required || '').toLowerCase() === 'true',
      readonly: String(field.readonly || '').toLowerCase() === 'true',
      typeName: String(field.schemefieldtypename || ''),
    })
  }
  return rows
}

function expectedApiCandidates(objectApi, fieldApi) {
  const objectKey = String(objectApi || '').toLowerCase()
  const fieldKey = String(fieldApi || '').toLowerCase()
  if (objectKey === 'payments' && fieldKey === 'payment_currency') return ['payment_currency', 'currency']
  return [fieldKey]
}

async function fetchLayoutFields(ctx, obj) {
  const newPageBody = {
    isformula: 0,
    dtype: 'S',
    prefix: obj.prefix,
    objid: obj.objid,
    objectLabel: obj.label || obj.objectApi,
    canAddAddress: '',
    canAddLocation: '',
    canAddAutoNumber: 'yes',
    canAddMaster: 'yes',
    canAddSummary: 'yes',
  }

  const newPageResp = await ctx.post(`${setupBase}/setup/api/fieldSetup/newPage`, { data: newPageBody })
  if (!newPageResp.ok()) throw new Error(`fieldSetup/newPage failed for ${obj.objectApi}: HTTP ${newPageResp.status()}`)
  const newPageJson = await newPageResp.json()
  const layoutId = newPageJson?.data?.layoutList?.[0]?.id
  if (!layoutId) throw new Error(`No layoutId returned for ${obj.objectApi}`)

  const layoutResp = await ctx.post(`${setupBase}/ccsetup/api/modifyLayoutLightning/queryLayout`, {
    data: { objId: obj.objid, layoutId },
  })
  if (!layoutResp.ok()) throw new Error(`modifyLayoutLightning/queryLayout failed for ${obj.objectApi}: HTTP ${layoutResp.status()}`)
  const layoutJson = await layoutResp.json()
  const sections = layoutJson?.data?.sections || []
  return { layoutId, fields: flattenLayoutFields(sections) }
}

async function fetchObjectFields(ctx, obj) {
  const resp = await ctx.post(`${setupBase}/ccsetup/api/fieldSetup/queryField`, {
    data: { prefix: obj.prefix },
  })
  if (!resp.ok()) throw new Error(`fieldSetup/queryField failed for ${obj.objectApi}: HTTP ${resp.status()}`)
  const json = await resp.json()
  const fields = json?.data?.data || []
  return flattenObjectFields(fields)
}

async function main() {
  const defs = readJson(defsPath)
  const snapshot = readJson(snapshotPath)
  const state = readJson(statePath)
  const token = extractTokenFromStorage(state)
  if (!token) throw new Error('No CloudCC token found in storage state')

  const sections = parseSections(defs)
  const objects = (snapshot.objectsByDefs || []).filter((o) => o.hasDefs && o.exists)
  const selectedObjects = objectFilter ? objects.filter((o) => o.objectApi.toLowerCase() === objectFilter) : objects

  const ctx = await createApiContext({ storageStatePath: statePath, token, setupBase })
  try {
    const checks = []
    for (const obj of selectedObjects) {
      const section = sections[obj.objectApi.toLowerCase()]
      if (!section) continue
      const { layoutId, fields: layoutFields } = await fetchLayoutFields(ctx, obj)
      const objectFields = await fetchObjectFields(ctx, obj)
      const layoutByApi = Object.fromEntries(layoutFields.map((f) => [f.apiName.toLowerCase(), f]))
      const actualByApi = Object.fromEntries(objectFields.map((f) => [f.apiName.toLowerCase(), f]))

      for (const defField of section.fields || []) {
        const key = String(defField.apiName || '').toLowerCase()
        const candidates = expectedApiCandidates(obj.objectApi, defField.apiName)
        const matchedApi = candidates.find((candidate) => actualByApi[candidate]) || ''
        const actual = matchedApi ? actualByApi[matchedApi] : null
        const layoutActual = layoutByApi[key] || (matchedApi ? layoutByApi[matchedApi] || null : null)
        const expectedLookup = isLookupField(defField)
        const expectedTypeCode = expectedLookup ? 'Y' : null
        const actualTypeCode = actual?.actualType || ''
        const apiLooksLikeId = key.endsWith('_id')
        const mismatch = expectedLookup && actual && actualTypeCode !== expectedTypeCode
        const legacyMatched = Boolean(actual && matchedApi && matchedApi !== key)
        const layoutVisible = Boolean(layoutActual)
        let status = 'ok'
        if (!actual) status = 'missing_field'
        else if (mismatch) status = 'lookup_type_mismatch'
        else if (legacyMatched) status = 'legacy_present'
        else if (!layoutVisible) status = 'layout_hidden'

        checks.push({
          objectApi: obj.objectApi,
          objid: obj.objid,
          prefix: obj.prefix,
          layoutId,
          fieldApi: defField.apiName,
          expectedApiCandidates: candidates,
          fieldLabel: defField.fieldLabel,
          expectedDefType: defField.type,
          expectedTypeCode,
          apiLooksLikeId,
          actualExists: Boolean(actual),
          matchedApiName: actual?.apiName || '',
          layoutVisible,
          actualFieldId: actual?.fieldId || '',
          actualLabel: actual?.label || '',
          actualTypeCode,
          actualTypeName: actual?.typeName || '',
          actualSectionName: layoutActual?.sectionName || '',
          status,
        })
      }
    }

    const mismatches = checks.filter((x) => x.status === 'lookup_type_mismatch')
    const missing = checks.filter((x) => x.status === 'missing_field')
    const layoutHidden = checks.filter((x) => x.status === 'layout_hidden')
    const legacyPresent = checks.filter((x) => x.status === 'legacy_present')
    const report = {
      generatedAt: new Date().toISOString(),
      defsPath: path.relative(workspace, defsPath),
      snapshotPath: path.relative(workspace, snapshotPath),
      statePath: path.relative(workspace, statePath),
      totalChecks: checks.length,
      mismatchCount: mismatches.length,
      missingCount: missing.length,
      layoutHiddenCount: layoutHidden.length,
      legacyPresentCount: legacyPresent.length,
      mismatches,
      missing,
      layoutHidden,
      legacyPresent,
      checks,
    }

    writeJson(outPath, report)
    console.log(`lookup_field_audit=${outPath}`)
    console.log(
      `checks=${checks.length} mismatches=${mismatches.length} missing=${missing.length} layoutHidden=${layoutHidden.length} legacyPresent=${legacyPresent.length}`
    )
    if (strict && (mismatches.length || missing.length)) process.exit(2)
  } finally {
    await ctx.dispose()
  }
}

main().catch((err) => {
  console.error(err?.stack || err?.message || String(err))
  process.exit(1)
})
