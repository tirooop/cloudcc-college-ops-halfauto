#!/usr/bin/env node
import fs from 'fs'
import path from 'path'
import { spawnSync } from 'child_process'
import { argValue, ensureStorageStateFromEnv, writeJson } from './_cloudcc_shared.mjs'

const args = process.argv.slice(2)
const workspace = process.cwd()
const configPath = path.resolve(argValue(args, 'config', path.join(workspace, 'config', 'college-data-pipeline.json')))
const mode = String(argValue(args, 'mode', 'build') || 'build').trim()
const skipBuild = String(argValue(args, 'skip-build', '') || '').trim() === '1'

const EMPTY_CLOUDCC_HEADERS = [
  'address04[Address Street]',
  'address05[Address Zip Code]',
  'address01[Address State]',
  'address02[Address City]',
  'address00[Address Country]',
  'address03[Address County]',
  'acceptance_rate[Acceptance Rate]',
  'act_range_low[ACT Range Low]',
  'admission_rounds_supported[Admission Rounds Supported]',
  'college_code[College Code]',
  'city[City]',
  'website[Website]',
  'source_url[Source URL]',
  'website_match_reason[Website Match Reason]',
  'tuition_out_state[Tuition Out State]',
  'tuition_in_state[Tuition In State]',
  'test_id[Test]',
  'requirements_available[Requirements Available]',
  'state[State]',
  'source_type[Source Type]',
  'source_api[Source API]',
  'size_category[Size Category]',
  'school_name_normalized[School Name Normalized]',
  'sat_range_low[SAT Range Low]',
  'sat_range_high[SAT Range High]',
  'recordtype[Record Type]',
  'id[Record ID]',
  'college_external_id[College External ID]',
  'ranking_national[Ranking National]',
  'province_or_state[Province Or State]',
  'college_name[College Name]',
  'ownerid[Owner]',
  'match_confidence[Match Confidence]',
  'mapping_version[Mapping Version]',
  'lbsaddress[LBS Address]',
  'lastmodifydate[Last Modified Date]',
  'lastmodifybyid[Last Modified By]',
  'institution_name[Institution]',
  'fetched_at[Fetched At]',
  'data_quality_flags[Data Quality Flags]',
  'currency[Currency]',
  'enrollment[Enrollment]',
  'createdate[Created Date]',
  'country[Country]',
  'createbyid[Created By]',
  'college_type[College Type]',
  'name[College Name]',
]

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''))
}

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
}

function ensureCsvWithHeader(filePath, headerLine) {
  if (fs.existsSync(filePath)) return
  ensureDir(filePath)
  fs.writeFileSync(filePath, `${headerLine}\n`, 'utf8')
}

function ensureOptionalInputs(config) {
  const inputs = config.inputs || {}
  const runV6Dir = path.resolve(workspace, inputs.runV6Dir || 'tmp/run_v6')
  fs.mkdirSync(runV6Dir, { recursive: true })

  const currentExport = path.resolve(workspace, inputs.currentCloudccExport || 'tmp/cloudcc_current_colleges.csv')
  ensureCsvWithHeader(currentExport, EMPTY_CLOUDCC_HEADERS.join(','))
  ensureCsvWithHeader(path.join(runV6Dir, 'matched_colleges.csv'), 'id')
  ensureCsvWithHeader(path.join(runV6Dir, 'manual_review_promoted.csv'), 'id')
  ensureCsvWithHeader(path.join(runV6Dir, 'timeline_events_ready_for_import.csv'), 'college_name,program_name,timeline_type,event_type,event_date,event_title,event_description,source_type,is_major,is_student_visible')

  const canadaPath = path.resolve(workspace, inputs.canadaImportCsv || 'temp-check/canada/canada-schools.import.csv')
  ensureCsvWithHeader(canadaPath, 'college_external_id,college_name')
}

function runNodeScript(scriptPath, scriptArgs = []) {
  const cmd = ['node', scriptPath, ...scriptArgs]
  const run = spawnSync(cmd[0], cmd.slice(1), {
    cwd: workspace,
    encoding: 'utf8',
    stdio: 'pipe',
    env: process.env,
  })
  return {
    command: cmd.join(' '),
    exitCode: run.status,
    stdout: run.stdout || '',
    stderr: run.stderr || '',
  }
}

function relativeSafe(filePath) {
  return path.relative(workspace, path.resolve(filePath))
}

function buildSteps(config) {
  const inputs = config.inputs || {}
  const outputs = config.outputs || {}
  return [
    {
      name: 'prepare-cloudcc-auth',
      script: 'scripts/prepare-cloudcc-auth.mjs',
      args: ['--out', config.auth && config.auth.statePath ? config.auth.statePath : 'temp-check/cloudcc-storage-state.ci.json'],
      stage: 'auth',
    },
    {
      name: 'align-college-tables',
      script: 'scripts/align-college-tables.mjs',
      args: [
        '--out', outputs.alignedMergedCsv,
        '--report', outputs.alignedReportJson,
        ...((inputs.alignInputs || []).map((item) => item)),
      ],
      stage: 'build',
    },
    {
      name: 'fill-college-fields',
      script: 'scripts/fill-college-fields.mjs',
      args: [
        '--base', outputs.alignedMergedCsv || inputs.baseMerged,
        '--sources', (inputs.fillSources || []).join(','),
        '--out', outputs.enrichedCsv,
        '--report', outputs.enrichedReportJson,
        '--missing', outputs.enrichedMissingCsv,
      ],
      stage: 'build',
    },
    {
      name: 'merge-colleges-v7',
      script: 'scripts/merge-colleges-v7.mjs',
      args: [
        '--current', inputs.currentCloudccExport,
        '--run-v6-dir', inputs.runV6Dir,
        '--canada', inputs.canadaImportCsv,
        '--enriched', outputs.enrichedCsv,
        '--out', outputs.mergedV7Csv,
        '--report', outputs.mergedV7ReportJson,
        '--conflicts', outputs.mergedV7ConflictsCsv,
        '--timeline', outputs.mergedV7TimelineRollupCsv,
      ],
      stage: 'build',
    },
    {
      name: 'export-college-writeback-v7',
      script: 'scripts/export-college-writeback-v7.mjs',
      args: [
        '--current', inputs.currentCloudccExport,
        '--v7', outputs.mergedV7Csv,
        '--timeline-src', path.join(inputs.runV6Dir, 'timeline_events_ready_for_import.csv'),
        '--update-out', outputs.cloudccUpdatesCsv,
        '--insert-out', outputs.cloudccInsertsCsv,
        '--timeline-out', outputs.timelineImportCsv,
        '--admissions-out', outputs.admissionsImportCsv,
        '--report', outputs.writebackReportJson,
      ],
      stage: 'build',
    },
    {
      name: 'crawl-programs',
      script: 'scripts/crawl-programs.mjs',
      args: [
        '--source', inputs.programTemplate,
        '--lookup', outputs.mergedV7Csv,
        '--out', outputs.programImportCsv,
        '--report', outputs.programReportJson,
      ],
      stage: 'build',
    },
    {
      name: 'crawl-timeline-events',
      script: 'scripts/crawl-timeline-events.mjs',
      args: [
        '--source', inputs.timelineTemplate,
        '--lookup', outputs.mergedV7Csv,
        '--out', outputs.timelineCrawlCsv,
        '--report', outputs.timelineCrawlReportJson,
      ],
      stage: 'build',
    },
    {
      name: 'build-canada-deadline-import',
      script: 'scripts/build-canada-deadline-import.mjs',
      args: [
        '--source', inputs.canadaDeadlineTemplate || 'docs/canada-deadline-mapping-template.csv',
        '--lookup', outputs.mergedV7Csv,
        '--alias', inputs.aliasRegistryCsv || 'temp-check/school-alias-registry.csv',
        '--out', outputs.canadaTimelineCsv,
        '--report', outputs.canadaTimelineReportJson,
      ],
      stage: 'build',
    },
    {
      name: 'build-source-registry',
      script: 'scripts/build-source-registry.mjs',
      args: [
        '--fullSchools', inputs.fullSchoolUniverseCsv || 'C:/Users/19496/Downloads/colleges-20260418212144652Q1iGmW.csv',
        '--merged', outputs.mergedV7Csv,
        '--canada', inputs.canadaImportCsv,
        '--rules', inputs.sourcePriorityRulesCsv || 'temp-check/source-priority-rules.csv',
        '--demoTimeline', inputs.demoTimelineCsv || 'temp-check/demo-timeline-events-2026-04-18.csv',
        '--out', outputs.sourceRegistryCsv,
        '--report', outputs.sourceRegistryReportJson,
      ],
      stage: 'build',
    },
    {
      name: 'build-na-staging',
      script: 'scripts/build-na-staging.mjs',
      args: [
        '--fullSchools', inputs.fullSchoolUniverseCsv || 'C:/Users/19496/Downloads/colleges-20260418212144652Q1iGmW.csv',
        '--merged', outputs.mergedV7Csv,
        '--registry', outputs.sourceRegistryCsv,
        '--aliasRegistry', inputs.aliasRegistryCsv || 'temp-check/school-alias-registry.csv',
        '--demoTimeline', inputs.demoTimelineCsv || 'temp-check/demo-timeline-events-2026-04-18.csv',
        '--programImport', outputs.programImportCsv,
        '--programTemplate', inputs.programTemplate,
        '--outDir', outputs.naStagingCurrentDir,
        '--report', outputs.naStagingReportJson,
      ],
      stage: 'build',
    },
    {
      name: 'diff-staging-artifacts',
      script: 'scripts/diff-staging-artifacts.mjs',
      args: [
        '--currentDir', outputs.naStagingCurrentDir,
        '--latestDir', outputs.naStagingLatestDir,
        '--report', outputs.naStagingDiffReportJson,
        '--summary', outputs.naStagingDiffSummaryMd,
      ],
      stage: 'build',
    },
    {
      name: 'resolve-cloudcc-college-ids',
      script: 'scripts/resolve-cloudcc-college-ids.mjs',
      args: [
        '--source', path.join(outputs.naStagingCurrentDir, 'schools_normalized.csv'),
        '--out', outputs.naCollegeLookupCsv,
        '--report', outputs.naCollegeLookupReportJson,
      ],
      stage: 'build',
    },
    {
      name: 'resolve-cloudcc-program-ids',
      script: 'scripts/resolve-cloudcc-program-ids.mjs',
      args: [
        '--source', path.join(outputs.naStagingCurrentDir, 'programs_normalized.csv'),
        '--collegeLookup', outputs.naCollegeLookupCsv,
        '--out', outputs.naProgramLookupCsv,
        '--report', outputs.naProgramLookupReportJson,
      ],
      stage: 'build',
    },
    {
      name: 'build-na-import-ready',
      script: 'scripts/build-na-import-ready.mjs',
      args: [
        '--stagingDir', outputs.naStagingCurrentDir,
        '--collegeLookup', outputs.naCollegeLookupCsv,
        '--programLookup', outputs.naProgramLookupCsv,
        '--externalCollegeLookup', inputs.fullSchoolUniverseCsv || 'C:/Users/19496/Downloads/colleges-20260418212144652Q1iGmW.csv',
        '--collegesOut', outputs.naCollegesImportReadyCsv,
        '--programsOut', outputs.naProgramsImportReadyCsv,
        '--timelineOut', outputs.naTimelineImportReadyCsv,
        '--report', outputs.naImportReadyReportJson,
      ],
      stage: 'build',
    },
    {
      name: 'snapshot-staging-artifacts',
      script: 'scripts/snapshot-staging-artifacts.mjs',
      args: [
        '--currentDir', outputs.naStagingCurrentDir,
        '--latestDir', outputs.naStagingLatestDir,
        '--report', outputs.naStagingSnapshotReportJson,
      ],
      stage: 'build',
    },
  ]
}

function buildImportCommands(config, execute = false) {
  const imports = config.imports || {}
  const commands = []
  for (const [name, item] of Object.entries(imports)) {
    if (!item || !item.enabled) continue
    if (execute && !item.executeEnabled) continue
    const modeValue = execute ? 'execute' : 'dry-run'
    const required = Array.isArray(item.requiredFields) ? item.requiredFields.join(',') : ''
    const csvPaths = [item.csvPath]
    if (name === 'colleges' && item.insertCsvPath) csvPaths.push(item.insertCsvPath)
    csvPaths.filter(Boolean).forEach((csvPath, index) => {
      commands.push({
        name: `${execute ? 'execute' : 'dry-run'}-${name}${index === 1 ? '-inserts' : ''}`,
        script: 'scripts/import-upsert-by-key.mjs',
        args: [
          '--csv', csvPath,
          '--object', item.objectApi,
          '--key', item.keyField,
          '--mode', modeValue,
          '--required', required,
          '--setupBase', config.setupBase || 'https://global-gw.cloudcc.com',
          '--state', config.auth && config.auth.statePath ? config.auth.statePath : 'temp-check/cloudcc-storage-state.ci.json',
        ],
        stage: execute ? 'execute' : 'dry-run',
      })
    })
  }
  return commands
}

function summarizeArtifacts(config) {
  const outputs = config.outputs || {}
  return Object.values(outputs)
    .filter(Boolean)
    .map((item) => path.resolve(workspace, item))
    .filter((item, index, list) => list.indexOf(item) === index)
    .filter((item) => fs.existsSync(item))
}

function maybeCreateBaseline(config, report) {
  const outputs = config.outputs || {}
  const inputs = config.inputs || {}
  const files = [
    inputs.currentCloudccExport,
    outputs.cloudccUpdatesCsv,
    outputs.cloudccInsertsCsv,
    outputs.programImportCsv,
    outputs.timelineCrawlCsv,
  ].filter(Boolean)
  const run = runNodeScript('scripts/create-import-baseline.mjs', [
    '--out-dir', outputs.baselineDir || 'tmp/import-baselines',
    '--files', files.join(','),
  ])
  report.steps.push({
    name: 'create-import-baseline',
    stage: 'execute',
    command: run.command,
    exitCode: run.exitCode,
    stdout: run.stdout.trim(),
    stderr: run.stderr.trim(),
  })
  return run.exitCode === 0
}

function writeSummary(config, report) {
  const outputs = config.outputs || {}
  const summaryPath = path.resolve(workspace, outputs.pipelineSummaryMd || 'temp-check/college-data-pipeline-summary.md')
  ensureDir(summaryPath)
  const artifactLines = report.artifacts.map((item) => `- ${item}`)
  const stepLines = report.steps.map((step) => `- ${step.stage}: ${step.name} -> ${step.exitCode === 0 ? 'ok' : `failed (${step.exitCode})`}`)
  const lines = [
    '# College Data Pipeline Summary',
    '',
    `- Generated At: ${report.generatedAt}`,
    `- Mode: ${report.mode}`,
    `- Build Executed: ${report.buildExecuted}`,
    '',
    '## Steps',
    ...stepLines,
    '',
    '## Artifacts',
    ...artifactLines,
  ]
  fs.writeFileSync(summaryPath, `${lines.join('\n')}\n`, 'utf8')
  report.summaryPath = relativeSafe(summaryPath)
}

function main() {
  if (!fs.existsSync(configPath)) {
    throw new Error(`Pipeline config not found: ${configPath}`)
  }
  const config = readJson(configPath)
  ensureStorageStateFromEnv({
    outPath: path.resolve(workspace, config.auth && config.auth.statePath ? config.auth.statePath : 'temp-check/cloudcc-storage-state.ci.json'),
  })
  ensureOptionalInputs(config)

  const report = {
    generatedAt: new Date().toISOString(),
    configPath: relativeSafe(configPath),
    mode,
    buildExecuted: !skipBuild,
    steps: [],
    artifacts: [],
  }

  if (!skipBuild) {
    for (const step of buildSteps(config)) {
      const run = runNodeScript(step.script, step.args)
      report.steps.push({
        name: step.name,
        stage: step.stage,
        command: run.command,
        exitCode: run.exitCode,
        stdout: run.stdout.trim(),
        stderr: run.stderr.trim(),
      })
      if (run.exitCode !== 0) break
    }
  }

  const buildFailed = report.steps.some((step) => step.exitCode !== 0 && step.stage !== 'dry-run' && step.stage !== 'execute')
  if (!buildFailed && (mode === 'dry-run' || mode === 'execute')) {
    for (const step of buildImportCommands(config, false)) {
      const run = runNodeScript(step.script, step.args)
      report.steps.push({
        name: step.name,
        stage: step.stage,
        command: run.command,
        exitCode: run.exitCode,
        stdout: run.stdout.trim(),
        stderr: run.stderr.trim(),
      })
      if (run.exitCode !== 0 && mode === 'execute') break
    }
  }

  const dryRunFailed = report.steps.some((step) => step.stage === 'dry-run' && step.exitCode !== 0)
  if (!buildFailed && !dryRunFailed && mode === 'execute') {
    maybeCreateBaseline(config, report)
    for (const step of buildImportCommands(config, true)) {
      const run = runNodeScript(step.script, step.args)
      report.steps.push({
        name: step.name,
        stage: step.stage,
        command: run.command,
        exitCode: run.exitCode,
        stdout: run.stdout.trim(),
        stderr: run.stderr.trim(),
      })
      if (run.exitCode !== 0) break
    }
  }

  report.artifacts = summarizeArtifacts(config).map((item) => relativeSafe(item))
  writeSummary(config, report)
  const reportPath = path.resolve(workspace, (config.outputs && config.outputs.pipelineReportJson) || 'temp-check/college-data-pipeline-report.json')
  writeJson(reportPath, report)
  console.log(`pipeline_report=${relativeSafe(reportPath)}`)
  console.log(`pipeline_summary=${report.summaryPath}`)

  if (report.steps.some((step) => step.exitCode !== 0)) process.exit(1)
}

main()
