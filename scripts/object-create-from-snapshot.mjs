import path from 'path'
import { spawnSync } from 'child_process'
import {
  argValue,
  createApiContext,
  extractTokenFromStorage,
  nowStamp,
  parseSections,
  postJson,
  readJson,
  resolveSetupApiPath,
  writeJson,
} from './_cloudcc_shared.mjs'

const args = process.argv.slice(2)
const workspace = process.cwd()

const snapshotPath = path.resolve(argValue(args, 'snapshot', path.join(workspace, 'temp-check', 'object-snapshot-latest.json')))
const defsPath = path.resolve(argValue(args, 'defs', path.join(workspace, 'temp-check', 'publish-browser-field-defs.json')))
const statePath = path.resolve(argValue(args, 'state', path.join(workspace, 'temp-check', 'cloudcc-storage-state.json')))
const setupBase = argValue(args, 'setupBase', 'https://cnbh01gw.cloudcc.com')
const createEndpoint = argValue(
  args,
  'createEndpoint',
  resolveSetupApiPath(setupBase, '/setup/api/customObject/saveButton', '/ccsetup/api/customObject/saveButton')
)
const execute = args.includes('--execute')
const outPath = path.resolve(argValue(args, 'out', path.join(workspace, 'temp-check', `object-create-log.${nowStamp()}.json`)))

function payloadForObject(objectApi, label) {
  return {
    iscreatperm: 'true',
    profileFieldArr: [
      { profileid: 'aaa000001', permission: '1,1,1,1,1,1' },
      { profileid: 'aaa000003', permission: '1,1,1,1,0,0' },
    ],
    nameLabel: objectApi,
    obj: {
      label: label || objectApi,
      schemetableName: objectApi,
      dataType: 'S',
      showFormat: '{yyyy}{mm}{dd}{000}',
      beginIndex: '0',
      isquickcreated: 'false',
      islbs: 'false',
      isreportcreated: 'false',
    },
  }
}

async function runCreateForMissing(missing, setupBase, endpoint, token, statePath) {
  const ctx = await createApiContext({ storageStatePath: statePath, token, setupBase })
  const rows = []
  try {
    for (const m of missing) {
      const payload = payloadForObject(m.objectApi, m.label)
      const { ok, status, body } = await postJson(ctx, `${setupBase}${endpoint}`, payload)
      rows.push({
        objectApi: m.objectApi,
        label: m.label,
        ok,
        status,
        response: body,
      })
    }
  } finally {
    await ctx.dispose()
  }
  return rows
}

async function main() {
  const snapshot = readJson(snapshotPath)
  const defs = readJson(defsPath)
  const sections = parseSections(defs)
  const byDefs = snapshot.objectsByDefs || []

  const missing = byDefs
    .filter((x) => x.hasDefs && !x.exists)
    .map((x) => ({ objectApi: x.objectApi, label: x.label || sections[x.objectApi?.toLowerCase()]?.label || x.objectApi }))

  const state = readJson(statePath)
  const token = extractTokenFromStorage(state)

  const report = {
    generatedAt: new Date().toISOString(),
    mode: execute ? 'execute' : 'dry-run',
    setupBase,
    createEndpoint,
    snapshotPath: path.relative(workspace, snapshotPath),
    defsPath: path.relative(workspace, defsPath),
    missingObjects: missing,
    results: [],
  }

  if (execute) {
    if (!token) throw new Error('No CloudCC token found in storage state')
    report.results = await runCreateForMissing(missing, setupBase, createEndpoint, token, statePath)

    const refresh = spawnSync(
      'node',
      ['scripts/object-snapshot.mjs', '--defs', defsPath, '--state', statePath, '--setupBase', setupBase],
      {
        cwd: workspace,
        encoding: 'utf8',
      }
    )
    report.postSnapshotRefresh = {
      exitCode: refresh.status,
      stdout: refresh.stdout,
      stderr: refresh.stderr,
    }
  } else {
    report.results = missing.map((m) => ({
      objectApi: m.objectApi,
      label: m.label,
      ok: null,
      status: 'DRY_RUN',
      payloadTemplate: payloadForObject(m.objectApi, m.label),
    }))
  }

  writeJson(outPath, report)
  console.log(`object_create_log=${outPath}`)
  console.log(`mode=${report.mode} missing=${missing.length}`)
}

main().catch((err) => {
  console.error(err?.stack || err?.message || String(err))
  process.exit(1)
})
