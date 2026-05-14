import path from 'path'
import {
  argValue,
  createApiContext,
  extractTokenFromStorage,
  normalizeApiName,
  nowStamp,
  parseSections,
  postJson,
  readJson,
  resolveSetupApiPath,
  writeJson,
} from './_cloudcc_shared.mjs'

const args = process.argv.slice(2)
const workspace = process.cwd()
const defsPath = path.resolve(argValue(args, 'defs', path.join(workspace, 'temp-check', 'publish-browser-field-defs.json')))
const statePath = path.resolve(argValue(args, 'state', path.join(workspace, 'temp-check', 'cloudcc-storage-state.json')))
const outPath = path.resolve(argValue(args, 'out', path.join(workspace, 'temp-check', `object-snapshot.${nowStamp()}.json`)))
const latestPath = path.resolve(argValue(args, 'latest', path.join(workspace, 'temp-check', 'object-snapshot-latest.json')))
const setupBase = argValue(args, 'setupBase', 'https://cnbh01gw.cloudcc.com')
const objectListPath = argValue(
  args,
  'objectListPath',
  resolveSetupApiPath(setupBase, '/setup/api/customObject/list', '/ccsetup/api/customObject/list')
)

async function fetchObjects(setupBase, objectListPath, statePath, token) {
  const ctx = await createApiContext({ storageStatePath: statePath, token, setupBase })
  try {
    const { ok, status, body } = await postJson(ctx, `${setupBase}${objectListPath}`, {})
    if (!ok) {
      return { ok: false, status, objects: [], error: body }
    }
    const list = body?.data?.objList || []
    const out = []
    for (const obj of list) {
      out.push({
        objectApi: obj.schemetableName || '',
        objectApiNorm: normalizeApiName(obj.schemetableName),
        label: obj.label || obj.schemetableName || '',
        objid: obj.id || '',
        prefix: obj.prefix || '',
        layoutId: obj.layoutid || obj.layoutId || '',
      })
    }
    return { ok: true, status, objects: out, error: null }
  } finally {
    await ctx.dispose()
  }
}

async function main() {
  const defs = readJson(defsPath)
  const sectionMap = parseSections(defs)
  const state = readJson(statePath)
  const token = extractTokenFromStorage(state)
  if (!token) throw new Error('No CloudCC token found in storage state')

  const objectResp = await fetchObjects(setupBase, objectListPath, statePath, token)
  const objectMap = {}
  for (const o of objectResp.objects) objectMap[o.objectApiNorm] = o

  const byDefs = []
  for (const [apiNorm, section] of Object.entries(sectionMap)) {
    const hit = objectMap[apiNorm]
    byDefs.push({
      objectApi: section.apiName,
      label: section.label || section.apiName,
      hasDefs: true,
      defsFieldCount: (section.fields || []).length,
      exists: Boolean(hit?.objid && hit?.prefix),
      objid: hit?.objid || '',
      prefix: hit?.prefix || '',
      layoutId: hit?.layoutId || '',
    })
  }

  const report = {
    generatedAt: new Date().toISOString(),
    defsPath: path.relative(workspace, defsPath),
    statePath: path.relative(workspace, statePath),
    setupBase,
    objectListPath,
    objectFetchOk: objectResp.ok,
    objectFetchStatus: objectResp.status,
    objectFetchError: objectResp.error,
    totals: {
      defsObjects: byDefs.length,
      existingObjects: byDefs.filter((x) => x.exists).length,
      missingObjects: byDefs.filter((x) => !x.exists).length,
    },
    objectsByDefs: byDefs.sort((a, b) => a.objectApi.localeCompare(b.objectApi)),
    cloudObjectsRaw: objectResp.objects,
  }

  writeJson(outPath, report)
  writeJson(latestPath, report)

  console.log(`snapshot=${outPath}`)
  console.log(`objects_defs=${report.totals.defsObjects} existing=${report.totals.existingObjects} missing=${report.totals.missingObjects}`)
}

main().catch((err) => {
  console.error(err?.stack || err?.message || String(err))
  process.exit(1)
})
