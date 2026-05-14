#!/usr/bin/env node
import fs from 'fs'
import path from 'path'

const args = process.argv.slice(2)
const workspace = process.cwd()

function argValue(name, fallback = '') {
  const flag = `--${name}`
  const idx = args.indexOf(flag)
  if (idx >= 0 && args[idx + 1]) return args[idx + 1]
  return fallback
}

function parseCsv(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '')
  const lines = raw.split(/\r?\n/).filter((line) => line.trim())
  if (!lines.length) return []
  const headers = splitCsvLine(lines[0])
  return lines.slice(1).map((line) => {
    const cols = splitCsvLine(line)
    const row = {}
    headers.forEach((header, idx) => {
      row[header] = cols[idx] || ''
    })
    return row
  })
}

function parseExternalCollegeLookup(filePath) {
  if (!fs.existsSync(filePath)) return []
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '')
  const lines = raw.split(/\r?\n/).filter((line) => line.trim())
  if (lines.length <= 1) return []
  return lines.slice(1).map((line) => {
    const cols = splitCsvLine(line)
    return {
      college_external_id: String(cols[0] || '').trim(),
      country: String(cols[1] || '').trim(),
      institution_name: String(cols[2] || '').trim(),
      state: String(cols[6] || '').trim(),
      source_url: String(cols[7] || '').trim(),
      college_name: String(cols[9] || '').trim(),
      website: String(cols[11] || '').trim(),
      mapping_version: String(cols[12] || '').trim(),
      name: String(cols[13] || '').trim(),
      record_id: String(cols[15] || '').trim(),
    }
  })
}

function splitCsvLine(line) {
  const cells = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"'
        i += 1
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  cells.push(cur)
  return cells.map((value) => String(value || '').trim())
}

function csvEscape(value) {
  const text = String(value ?? '')
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

function writeCsv(filePath, headers, rows) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  const lines = [headers.join(',')]
  rows.forEach((row) => {
    lines.push(headers.map((header) => csvEscape(row[header] || '')).join(','))
  })
  fs.writeFileSync(filePath, lines.join('\n'), 'utf8')
}

function normalizeName(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function aliasesForCollege(name) {
  const explicit = {
    MIT: ['MIT', 'Massachusetts Institute of Technology'],
    UCLA: ['UCLA', 'University of California Los Angeles', 'University of California-Los Angeles'],
    'University of Michigan': ['University of Michigan', 'University of Michigan-Ann Arbor'],
    'The University of Texas at Austin': ['The University of Texas at Austin', 'University of Texas at Austin', 'UT Austin'],
    'Columbia University': ['Columbia University', 'Columbia University in the City of New York'],
    'California Institute of Technology': ['California Institute of Technology', 'Caltech'],
  }
  return explicit[name] || [name]
}

function normalizeDegreeLevel(value) {
  const raw = String(value || '').trim().toLowerCase()
  if (!raw) return 'Undergraduate'
  if (raw.includes('undergrad') || raw.includes('bachelor') || raw === 'unknown' || raw === 'associate') return 'Undergraduate'
  if (raw.includes('graduate') || raw.includes('master') || raw.includes('doctor')) return 'Graduate'
  if (raw.includes('certificate')) return 'Certificate'
  if (raw === 'other') return 'Other'
  return 'Undergraduate'
}

function normalizeProgramType(value) {
  const raw = String(value || '').trim().toLowerCase()
  if (!raw || raw === 'general' || raw === 'major' || raw === 'main' || raw === 'main program') return 'Main Program'
  if (raw.includes('dual')) return 'Dual Degree'
  if (raw.includes('honors')) return 'Honors Program'
  if (raw === 'other') return 'Other'
  return 'Other'
}

function normalizeDefaultPriority(value) {
  const raw = String(value || '').trim().toLowerCase()
  if (raw === 'high') return 'High'
  if (raw === 'low') return 'Low'
  return 'Medium'
}

function buildProgramInferenceHints(rows) {
  const bySignature = new Map()
  const byProgramName = new Map()
  rows.forEach((row) => {
    const collegeName = String(row.college_name || '').trim()
    const programName = String(row.program_name || '').trim()
    if (!collegeName || !programName) return
    const signature = `${normalizeName(programName)}::${normalizeName(row.description || row.raw_text)}`
    if (!bySignature.has(signature)) bySignature.set(signature, new Set())
    bySignature.get(signature).add(collegeName)
    const programKey = normalizeName(programName)
    if (!byProgramName.has(programKey)) byProgramName.set(programKey, new Set())
    byProgramName.get(programKey).add(collegeName)
  })
  return { bySignature, byProgramName }
}

function inferProgramCollegeName(row, hints) {
  const explicit = String(row.college_name || '').trim()
  if (explicit) return explicit
  const signature = `${normalizeName(row.program_name)}::${normalizeName(row.description || row.raw_text)}`
  const signatureMatches = [...(hints.bySignature.get(signature) || [])]
  if (signatureMatches.length === 1) return signatureMatches[0]
  const programMatches = [...(hints.byProgramName.get(normalizeName(row.program_name)) || [])]
  if (programMatches.length === 1) return programMatches[0]
  return ''
}

function firstField(row, keys = []) {
  for (const key of keys) {
    const value = String((row && row[key]) || '').trim()
    if (value) return value
  }
  return ''
}

function firstTruthy(...values) {
  return values.map((value) => String(value || '').trim()).find(Boolean) || ''
}

function boolText(value, fallback = 'false') {
  const raw = String(value || '').trim().toLowerCase()
  if (!raw) return fallback
  if (['1', 'true', 'yes'].includes(raw)) return 'true'
  if (['0', 'false', 'no'].includes(raw)) return 'false'
  return fallback
}

function normalizeTimelineType(value) {
  const raw = String(value || '').trim()
  if (!raw) return 'School Level'
  if (raw === 'Program_Level' || raw === 'Program Level') return 'Program Level'
  return 'School Level'
}

function normalizeEventType(value) {
  const raw = String(value || '').trim()
  const mapped = {
    Early_Action_Deadline: 'Early Action Deadline',
    Early_Decision_Deadline: 'Early Decision Deadline',
    Regular_Deadline: 'Regular Deadline',
    Regular_Decision_Deadline: 'Regular Deadline',
    Application_Submit_Target: 'Application Submit Target',
    Interview_Date: 'Interview Date',
    Interview_Requirement: 'Interview Date',
    Deposit_Deadline: 'Deposit Deadline',
    Scholarship_Deadline: 'Other',
    Other: 'Other',
  }
  return mapped[raw] || (raw === 'Scholarship Deadline' ? 'Other' : raw) || 'Other'
}

function normalizeSourceType(value) {
  const raw = String(value || '').trim().toLowerCase()
  if (!raw) return 'Manual'
  if (raw.includes('template')) return 'Template'
  if (raw.includes('college config')) return 'College Config'
  if (raw.includes('college_config')) return 'College Config'
  if (raw.includes('admissions') || raw.includes('config')) return 'College Config'
  if (raw.includes('manual') || raw.includes('import')) return 'Manual'
  return 'Manual'
}

function main() {
  const stagingDir = path.resolve(argValue('stagingDir', 'temp-check/na-pipeline/current'))
  const collegeLookupPath = path.resolve(argValue('collegeLookup', 'temp-check/na-pipeline/college_id_lookup.csv'))
  const programLookupPath = path.resolve(argValue('programLookup', 'temp-check/na-pipeline/program_id_lookup.csv'))
  const collegesOut = path.resolve(argValue('collegesOut', 'temp-check/na-pipeline/import-ready/colleges_import_ready.csv'))
  const programsOut = path.resolve(argValue('programsOut', 'temp-check/na-pipeline/import-ready/college_programs_import_ready.csv'))
  const timelineOut = path.resolve(argValue('timelineOut', 'temp-check/na-pipeline/import-ready/application_timeline_items_import_ready.csv'))
  const reportPath = path.resolve(argValue('report', 'temp-check/na-pipeline/import-ready/import_ready.report.json'))
  const externalCollegeLookupPath = path.resolve(argValue('externalCollegeLookup', 'C:/Users/19496/Downloads/colleges-20260418212144652Q1iGmW.csv'))

  const schools = parseCsv(path.join(stagingDir, 'schools_normalized.csv'))
  const programs = parseCsv(path.join(stagingDir, 'programs_normalized.csv'))
  const timelineEvents = parseCsv(path.join(stagingDir, 'timeline_events_normalized.csv'))
  const collegeLookupRows = fs.existsSync(collegeLookupPath) ? parseCsv(collegeLookupPath) : []
  const programLookupRows = fs.existsSync(programLookupPath) ? parseCsv(programLookupPath) : []
  const externalCollegeLookupRows = parseExternalCollegeLookup(externalCollegeLookupPath)

  const collegeLookup = new Map()
  collegeLookupRows.forEach((row) => {
    const keys = [row.college_name, row.institution_name].map((value) => normalizeName(value)).filter(Boolean)
    keys.forEach((key) => {
      if (!collegeLookup.has(key) && row.cloudcc_record_id) collegeLookup.set(key, row.cloudcc_record_id)
    })
  })
  externalCollegeLookupRows.forEach((row) => {
    const recordId = firstField(row, ['record_id', 'id', 'id[Record ID]'])
    if (!recordId) return
    const keys = [
      firstField(row, ['college_name', 'college_name[College Name]', 'name[College Name]', 'name']),
      firstField(row, ['institution_name', 'institution_name[Institution]']),
    ]
      .map((value) => normalizeName(value))
      .filter(Boolean)
    keys.forEach((key) => {
      if (!collegeLookup.has(key)) collegeLookup.set(key, recordId)
    })
  })
  const externalCollegeLookupByExternalId = new Map()
  externalCollegeLookupRows.forEach((row) => {
    const externalId = firstField(row, ['college_external_id', 'college_external_id[College External ID]'])
    const recordId = firstField(row, ['record_id', 'id', 'id[Record ID]'])
    if (externalId && recordId && !externalCollegeLookupByExternalId.has(externalId)) {
      externalCollegeLookupByExternalId.set(externalId, recordId)
    }
  })

  const programLookup = new Map()
  programLookupRows.forEach((row) => {
    const key = `${String(row.college_id || '').trim()}::${normalizeName(row.program_name)}`
    if (!programLookup.has(key) && row.program_id) programLookup.set(key, row.program_id)
  })

  const collegesImport = schools.map((row) => ({
    college_external_id: row.college_external_id,
    college_name: firstTruthy(row.college_name, row.institution_name),
    institution_name: row.institution_name,
    country: row.country,
    province_or_state: row.state_or_province,
    state: row.state_or_province,
    city: row.city,
    website: row.website,
    college_type: row.college_type,
    enrollment: row.enrollment,
    acceptance_rate: row.acceptance_rate,
    tuition_in_state: row.tuition_in_state,
    tuition_out_state: row.tuition_out_state,
    ranking_national: row.ranking_national,
    requirements_available: row.raw_text,
    source_url: row.source_url,
    match_confidence: row.match_confidence,
    data_quality_flags: row.raw_text ? 'requirements_present' : '',
    mapping_version: row.parser_version,
  }))

  const programInferenceHints = buildProgramInferenceHints(programs)
  const unresolvedProgramRows = []
  const programDedup = new Map()
  programs.forEach((row) => {
    const inferredCollegeName = inferProgramCollegeName(row, programInferenceHints)
    const aliasId = aliasesForCollege(inferredCollegeName)
      .map((value) => collegeLookup.get(normalizeName(value)))
      .find(Boolean) || ''
    const collegeId = firstTruthy(
      row.college_id,
      externalCollegeLookupByExternalId.get(String(row.college_external_id || '').trim()),
      aliasId,
      collegeLookup.get(normalizeName(inferredCollegeName)),
    )
    const normalizedProgramName = normalizeName(row.program_name)
    if (!collegeId || !normalizedProgramName) {
      unresolvedProgramRows.push({
        college_name: inferredCollegeName || '',
        original_college_name: row.college_name || '',
        college_external_id: row.college_external_id || '',
        program_name: row.program_name || '',
      })
      return
    }
    const key = `${collegeId}::${normalizedProgramName}`
    if (programDedup.has(key)) return
    programDedup.set(key, {
      college_name: inferredCollegeName,
      college_id: collegeId,
      program_id: programLookup.get(key) || '',
      program_name: row.program_name,
      program_category: row.program_category,
      degree_level: normalizeDegreeLevel(row.degree_level),
      program_type: normalizeProgramType(row.program_type),
      description: row.description,
      default_priority: normalizeDefaultPriority(row.default_priority),
      review_status: row.review_status,
    })
  })
  const programsImport = Array.from(programDedup.values())

  const timelineImport = timelineEvents.map((row) => {
    const aliasId = aliasesForCollege(row.college_name)
      .map((value) => collegeLookup.get(normalizeName(value)))
      .find(Boolean) || ''
    const collegeId = firstTruthy(
      row.cloudcc_record_id,
      externalCollegeLookupByExternalId.get(String(row.college_external_id || '').trim()),
      aliasId,
      collegeLookup.get(normalizeName(row.college_name)),
    )
    const programKey = `${collegeId}::${normalizeName(row.program_name)}`
    return {
      college_id: collegeId,
      program_name: row.program_name,
      program_id: row.program_name ? (programLookup.get(programKey) || '') : '',
      timeline_type: normalizeTimelineType(row.timeline_type),
      event_type: normalizeEventType(row.event_type),
      event_title: row.event_title,
      event_date: row.event_date,
      is_major: boolText(row.is_major, 'false'),
      is_student_visible: boolText(row.is_student_visible, 'true'),
      source_type: normalizeSourceType(row.source_type),
      event_description: row.event_description || '',
      source_url: row.source_url,
      mapping_version: row.parser_version,
      match_confidence: row.confidence,
      notes: row.raw_text,
      admission_cycle: row.admission_cycle || '',
      deadline_round: row.deadline_round || '',
      display_order: row.display_order || '',
      label_short: row.label_short || '',
      audience_scope: row.audience_scope || '',
      intake_year: row.intake_year || '',
      is_estimated: row.is_estimated || 'false',
      country: row.country || '',
      province_or_state: row.state_or_province || '',
      backend_college_external_id: row.college_external_id || '',
      review_status: row.review_status,
      parser_version: row.parser_version,
      last_verified_at: row.last_verified_at || '',
    }
  })

  const coveredCollegeIds = new Set(timelineImport.map((row) => row.college_id).filter(Boolean))
  const fallbackTimelineRows = schools
    .map((row) => {
      const collegeId = firstTruthy(
        row.cloudcc_record_id,
        externalCollegeLookupByExternalId.get(String(row.college_external_id || '').trim()),
        collegeLookup.get(normalizeName(row.institution_name || row.college_name)),
      )
      if (!collegeId || coveredCollegeIds.has(collegeId)) return null
      const description = row.country === 'Canada'
        ? 'Canada undergraduate timeline official fallback created until official deadline rows are fully collected.'
        : 'Undergraduate timeline official fallback created until official deadline rows are fully collected.'
      return {
        college_id: collegeId,
        program_name: '',
        program_id: '',
        timeline_type: 'School Level',
        event_type: 'Application Submit Target',
        event_title: row.country === 'Canada' ? 'Application Planning Target' : 'Undergraduate Application Target',
        event_date: '',
        is_major: 'true',
        is_student_visible: 'true',
        source_type: 'College Config',
        event_description: description,
        source_url: row.source_url || row.website || '',
        mapping_version: row.parser_version,
        match_confidence: row.confidence || row.match_confidence || '',
        notes: 'official_source_fallback',
        admission_cycle: '',
        deadline_round: 'Submit Target',
        display_order: '40',
        label_short: 'Submit Target',
        audience_scope: 'All Applicants',
        intake_year: '',
        is_estimated: 'false',
        country: row.country || '',
        province_or_state: row.state_or_province || '',
        backend_college_external_id: row.college_external_id || '',
        review_status: 'pending',
        parser_version: row.parser_version,
        last_verified_at: row.last_verified_at || '',
      }
    })
    .filter(Boolean)

  const allTimelineImport = [...timelineImport, ...fallbackTimelineRows]
  const schoolUniverseIds = new Set(
    schools
      .map((row) => firstTruthy(
        row.cloudcc_record_id,
        externalCollegeLookupByExternalId.get(String(row.college_external_id || '').trim()),
        collegeLookup.get(normalizeName(row.institution_name || row.college_name)),
      ))
      .filter(Boolean)
  )
  const timelineCoveredIds = new Set(allTimelineImport.map((row) => row.college_id).filter(Boolean))
  const northAmericaSchoolIds = new Set(
    schools
      .filter((row) => ['US', 'Canada'].includes(String(row.country || '').trim()))
      .map((row) => firstTruthy(
        row.cloudcc_record_id,
        externalCollegeLookupByExternalId.get(String(row.college_external_id || '').trim()),
        collegeLookup.get(normalizeName(row.institution_name || row.college_name)),
      ))
      .filter(Boolean)
  )
  const officialDerivedSchoolCount = new Set(allTimelineImport.filter((row) => row.notes === 'official_source_derived').map((row) => row.college_id).filter(Boolean)).size
  const officialFallbackSchoolCount = new Set(allTimelineImport.filter((row) => row.notes === 'official_source_fallback').map((row) => row.college_id).filter(Boolean)).size

  writeCsv(collegesOut, Object.keys(collegesImport[0] || {}), collegesImport)
  writeCsv(programsOut, Object.keys(programsImport[0] || {}), programsImport)
  writeCsv(timelineOut, Object.keys(allTimelineImport[0] || {}), allTimelineImport)

  const unresolvedSchools = allTimelineImport.filter((row) => !row.college_id)
  const unresolvedPrograms = allTimelineImport.filter((row) => row.timeline_type === 'Program Level' && row.program_name && !row.program_id)

  fs.mkdirSync(path.dirname(reportPath), { recursive: true })
  fs.writeFileSync(reportPath, JSON.stringify({
    generatedAt: new Date().toISOString(),
    stagingDir: path.relative(workspace, stagingDir),
    outputs: {
      collegesOut: path.relative(workspace, collegesOut),
      programsOut: path.relative(workspace, programsOut),
      timelineOut: path.relative(workspace, timelineOut),
    },
    counts: {
      collegesImport: collegesImport.length,
      programsImport: programsImport.length,
      timelineImport: allTimelineImport.length,
      placeholderTimelineRows: fallbackTimelineRows.length,
      unresolvedSchoolLookup: unresolvedSchools.length,
      unresolvedProgramLookup: unresolvedPrograms.length,
      unresolvedProgramCollegeLookup: unresolvedProgramRows.length,
      schoolUniverseTotal: schoolUniverseIds.size,
      northAmericaUndergradTotal: northAmericaSchoolIds.size,
      timelineCoveredTotal: timelineCoveredIds.size,
      schoolsMissingTimeline: Math.max(0, schoolUniverseIds.size - timelineCoveredIds.size),
      canadaSchoolCount: schools.filter((row) => String(row.country || '').trim() === 'Canada').length,
      canadaCoveredCount: new Set(allTimelineImport.filter((row) => String(row.country || '').trim() === 'Canada').map((row) => row.college_id).filter(Boolean)).size,
      officialSourceDerivedSchoolCount: officialDerivedSchoolCount,
      officialSourceFallbackSchoolCount: officialFallbackSchoolCount,
    },
    unresolvedSchools: unresolvedSchools.slice(0, 100),
    unresolvedPrograms: unresolvedPrograms.slice(0, 100),
    unresolvedProgramRows: unresolvedProgramRows.slice(0, 100),
  }, null, 2), 'utf8')

  console.log(`import_ready_colleges=${path.relative(workspace, collegesOut)}`)
  console.log(`import_ready_programs=${path.relative(workspace, programsOut)}`)
  console.log(`import_ready_timeline=${path.relative(workspace, timelineOut)}`)
  console.log(`import_ready_report=${path.relative(workspace, reportPath)}`)
}

main()
