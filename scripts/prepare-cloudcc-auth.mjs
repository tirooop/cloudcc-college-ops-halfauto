#!/usr/bin/env node
import path from 'path'
import { argValue, ensureStorageStateFromEnv, writeJson } from './_cloudcc_shared.mjs'

const args = process.argv.slice(2)
const workspace = process.cwd()
const outPath = path.resolve(argValue(args, 'out', path.join(workspace, 'temp-check', 'cloudcc-storage-state.ci.json')))

function main() {
  const writtenPath = ensureStorageStateFromEnv({ outPath })
  const report = {
    generatedAt: new Date().toISOString(),
    outPath: path.relative(workspace, outPath),
    stateWritten: Boolean(writtenPath),
    tokenProvided: Boolean(String(process.env.CLOUDCC_ACCESS_TOKEN || '').trim()),
    storageStateJsonProvided: Boolean(String(process.env.CLOUDCC_STORAGE_STATE_JSON || '').trim()),
    storageStateBase64Provided: Boolean(String(process.env.CLOUDCC_STORAGE_STATE_BASE64 || '').trim()),
  }
  writeJson(path.join(workspace, 'temp-check', 'cloudcc-auth-prepare-report.json'), report)
  console.log(`cloudcc_auth_state=${writtenPath ? path.relative(workspace, writtenPath) : ''}`)
  console.log(`state_written=${report.stateWritten}`)
}

main()
