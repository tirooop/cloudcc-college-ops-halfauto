import fs from 'fs'
import path from 'path'
import { request as pwRequest } from 'playwright'

/**
 * Usage:
 *   node scripts/batch-create-fields.mjs \
 *     --defs temp-check/onboarding-field-defs.json \
 *     --object student_profiles \
 *     --prefix a15 \
 *     --objid 2026B1F4679D22FZnApP \
 *     --layout add202693856A30FSCqc \
 *     --label "Student Profiles"
 *
 * Params can also come from env:
 *   FIELD_OBJECT, FIELD_PREFIX, FIELD_OBJID, FIELD_LAYOUT, FIELD_LABEL
 *
 * Cookie/token comes from temp-check/cloudcc-storage-state.json (Playwright storageState).
 */

const args = process.argv.slice(2)
function argValue(name, fallback) {
  const flag = `--${name}`
  const idx = args.indexOf(flag)
  if (idx >= 0 && args[idx + 1]) return args[idx + 1]
  return process.env[`FIELD_${name.toUpperCase()}`] || fallback
}

const workspace = process.cwd()
const defsPath = path.resolve(argValue('defs', path.join(workspace, 'temp-check', 'onboarding-field-defs.json')))
const storageStatePath = path.resolve(argValue('state', path.join(workspace, 'temp-check', 'cloudcc-storage-state.json')))
const objectApi = argValue('object', 'student_profiles')
const prefix = argValue('prefix')
const objid = argValue('objid')
const layoutId = argValue('layout', '')
const objectLabel = argValue('label', objectApi)
const setupBase = argValue('setupBase', 'https://cnbh01gw.cloudcc.com')
const logPath = path.join(workspace, 'temp-check', `batch-create-log.${Date.now()}.json`)
const setupOrigin = (() => {
  try {
    return new URL(setupBase).origin
  } catch {
    return 'https://cnbh01gw.cloudcc.com'
  }
})()
const fieldSetupBasePath = /global-gw\.cloudcc\.com/i.test(setupOrigin)
  ? '/ccsetup/api/fieldSetup'
  : '/setup/api/fieldSetup'
const localTokenCachePath = path.join(workspace, '.cloudcc-cache.json')

const COLLEGES_EXTRA_FIELD_DEFS = [
  { fieldLabel: 'City', apiName: 'city', type: 'Text', required: 'No' },
  { fieldLabel: 'College External ID', apiName: 'college_external_id', type: 'Text', required: 'No' },
  { fieldLabel: 'Province Or State', apiName: 'province_or_state', type: 'Text', required: 'No' },
  { fieldLabel: 'College Name', apiName: 'college_name', type: 'Text', required: 'No' },
  { fieldLabel: 'College Type', apiName: 'college_type', type: 'Picklist (Single)', required: 'No', picklistValues: 'Public,Private,Community,For Profit' },
  { fieldLabel: 'SAT Range Low', apiName: 'sat_range_low', type: 'Number', required: 'No' },
  { fieldLabel: 'SAT Range High', apiName: 'sat_range_high', type: 'Number', required: 'No' },
  { fieldLabel: 'Tuition Out State', apiName: 'tuition_out_state', type: 'Number', required: 'No' },
  { fieldLabel: 'Tuition In State', apiName: 'tuition_in_state', type: 'Number', required: 'No' },
  { fieldLabel: 'Acceptance Rate', apiName: 'acceptance_rate', type: 'Percent', required: 'No' },
  { fieldLabel: 'College Code', apiName: 'college_code', type: 'Text', required: 'No' },
  { fieldLabel: 'Size Category', apiName: 'size_category', type: 'Picklist (Single)', required: 'No', picklistValues: 'Small,Medium,Large' },
  { fieldLabel: 'State', apiName: 'state', type: 'Text', required: 'No' },
  { fieldLabel: 'Website', apiName: 'website', type: 'Text', required: 'No' },
  { fieldLabel: 'Enrollment', apiName: 'enrollment', type: 'Number', required: 'No' },
  { fieldLabel: 'Ranking National', apiName: 'ranking_national', type: 'Number', required: 'No' },
  { fieldLabel: 'Mapping Version', apiName: 'mapping_version', type: 'Text', required: 'No' },
  { fieldLabel: 'Source API', apiName: 'source_api', type: 'Text', required: 'No' },
  { fieldLabel: 'Fetched At', apiName: 'fetched_at', type: 'Date/Time', required: 'No' },
  { fieldLabel: 'Country', apiName: 'country', type: 'Text', required: 'No' },
  { fieldLabel: 'School Name Normalized', apiName: 'school_name_normalized', type: 'Text', required: 'No' },
  { fieldLabel: 'Source Type', apiName: 'source_type', type: 'Picklist (Single)', required: 'No', picklistValues: 'Manual,Imported,Matched,API' },
  { fieldLabel: 'Match Confidence', apiName: 'match_confidence', type: 'Picklist (Single)', required: 'No', picklistValues: 'Low,Medium,High' },
  { fieldLabel: 'Website Match Reason', apiName: 'website_match_reason', type: 'Picklist (Single)', required: 'No', picklistValues: 'Exact,Partial,Domain Match,No Match' },
  { fieldLabel: 'Admission Rounds Supported', apiName: 'admission_rounds_supported', type: 'Text Area', required: 'No' },
  { fieldLabel: 'Requirements Available', apiName: 'requirements_available', type: 'Text Area', required: 'No' },
  { fieldLabel: 'Data Quality Flags', apiName: 'data_quality_flags', type: 'Text Area', required: 'No' },
  { fieldLabel: 'Source URL', apiName: 'source_url', type: 'Text Area', required: 'No' },
  { fieldLabel: 'Institution', apiName: 'institution_name', type: 'Text', required: 'No' },
  { fieldLabel: 'Testscore', apiName: 'test_score', type: 'Text', required: 'No' },
]

const APPLICATION_TIMELINE_ITEMS_EXTRA_FIELD_DEFS = [
  { fieldLabel: 'Event Description', apiName: 'event_description', type: 'Text Area', required: 'No' },
  { fieldLabel: 'Notes', apiName: 'notes', type: 'Text Area', required: 'No' },
  { fieldLabel: 'Source URL', apiName: 'source_url', type: 'Text Area', required: 'No' },
  { fieldLabel: 'Last Verified At', apiName: 'last_verified_at', type: 'Date/Time', required: 'No' },
  { fieldLabel: 'Review Status', apiName: 'review_status', type: 'Picklist (Single)', required: 'No', picklistValues: 'auto_accepted,manual_review,verified' },
  { fieldLabel: 'Admission Cycle', apiName: 'admission_cycle', type: 'Picklist (Single)', required: 'No', picklistValues: 'Fall,Spring,Summer,Rolling' },
  { fieldLabel: 'Deadline Round', apiName: 'deadline_round', type: 'Picklist (Single)', required: 'No', picklistValues: 'EA,ED1,ED2,RD,Deposit,Interview,Submit Target,Other' },
  { fieldLabel: 'Display Order', apiName: 'display_order', type: 'Number', required: 'No' },
  { fieldLabel: 'Label Short', apiName: 'label_short', type: 'Text', required: 'No' },
  { fieldLabel: 'Audience Scope', apiName: 'audience_scope', type: 'Picklist (Single)', required: 'No', picklistValues: 'All Applicants,First-Year,International,Transfer' },
  { fieldLabel: 'Intake Year', apiName: 'intake_year', type: 'Number', required: 'No' },
  { fieldLabel: 'Is Estimated', apiName: 'is_estimated', type: 'Checkbox', required: 'No' },
]

const EXTRA_FIELD_DEFS = {
  consulting_firms: [
    { fieldLabel: 'Start Date', apiName: 'startdate', type: 'Date', required: 'No' },
    { fieldLabel: 'End Date', apiName: 'end_date', type: 'Date', required: 'No' },
    { fieldLabel: 'Next Billing Date', apiName: 'next_billing_date', type: 'Date', required: 'No' },
    { fieldLabel: 'Is Member', apiName: 'is_member', type: 'Checkbox', required: 'No' },
    { fieldLabel: 'Trial Start At', apiName: 'trial_start_at', type: 'Date/Time', required: 'No' },
    { fieldLabel: 'Trial End At', apiName: 'trial_end_at', type: 'Date/Time', required: 'No' },
    { fieldLabel: 'Service Status', apiName: 'service_status', type: 'Picklist (Single)', required: 'No', picklistValues: 'Active,Suspended,Expired' },
    { fieldLabel: 'Is Trial Once Used', apiName: 'is_trial_once_used', type: 'Checkbox', required: 'No' },
    { fieldLabel: 'Service Activated At', apiName: 'service_activated_at', type: 'Date/Time', required: 'No' },
    { fieldLabel: 'Service Deactivated At', apiName: 'service_deactivated_at', type: 'Date/Time', required: 'No' },
    { fieldLabel: 'Manager Portal User', apiName: 'manager_portal_user_id', type: 'Lookup', required: 'No' },
  ],
  colleges: COLLEGES_EXTRA_FIELD_DEFS,
  Colleges: COLLEGES_EXTRA_FIELD_DEFS,
  application_timeline_items: APPLICATION_TIMELINE_ITEMS_EXTRA_FIELD_DEFS,
  Application_Timeline_Items: APPLICATION_TIMELINE_ITEMS_EXTRA_FIELD_DEFS,
  portal_user: [
    { fieldLabel: 'Contact', apiName: 'contact_id', type: 'Lookup', required: 'No' },
    { fieldLabel: 'Consulting Firms', apiName: 'consulting_firms', type: 'Lookup', required: 'No' },
    { fieldLabel: 'Login Status', apiName: 'login_status', type: 'Picklist (Single)', required: 'No', picklistValues: 'Active,Inactive,Pending' },
  ],
  Contact: [
    { fieldLabel: 'Portal User', apiName: 'portal_user_id', type: 'Lookup', required: 'No' },
    { fieldLabel: 'Consulting Firms', apiName: 'consulting_firms', type: 'Lookup', required: 'No' },
    { fieldLabel: 'Contact Type', apiName: 'contact_type', type: 'Picklist (Single)', required: 'No', picklistValues: 'Admin,Student,Advisor,Parent' },
  ],
  verification_code: [
    { fieldLabel: 'Send Source', apiName: 'send_source', type: 'Text', required: 'No' },
    { fieldLabel: 'Type', apiName: 'type', type: 'Picklist (Single)', required: 'No', picklistValues: 'Email,SMS' },
    { fieldLabel: 'Expire Time', apiName: 'expire_time', type: 'Date/Time', required: 'No' },
  ],
}

if (!prefix || !objid) {
  console.error('Missing required: --prefix and --objid')
  process.exit(1)
}

// dtype / fdtype mapping (Chinese strings observed in capture)
const TYPE_MAP = {
  Text: { dtype: 'S:\u6587\u672c', fdtype: 'S', length: 255, repeatable: true },
  'Text Area': { dtype: 'S:\u6587\u672c', fdtype: 'S', length: 500, repeatable: true },
  'Text Area (Long)': { dtype: 'S:\u6587\u672c', fdtype: 'S', length: 500, repeatable: true },
  'Rich Text': { dtype: 'S:\u6587\u672c', fdtype: 'S', length: 500, repeatable: true },
  Number: { dtype: 'N:\u6570\u5b57', fdtype: 'N', length: 10, decimalPlaces: 0, repeatable: true },
  Percent: { dtype: 'P:\u767e\u5206\u6bd4', fdtype: 'P', length: 10, decimalPlaces: 2, repeatable: true },
  Checkbox: { dtype: 'B:\u590d\u9009\u6846', fdtype: 'B' },
  Date: { dtype: 'D:\u65e5\u671f', fdtype: 'D' },
  'Date/Time': { dtype: 'F:\u65e5\u671f/\u65f6\u95f4', fdtype: 'F' }, // observed in capture
  'Picklist (Single)': { dtype: 'L:\u9009\u9879\u5217\u8868', fdtype: 'L' },
  'Picklist (Multi-Select)': { dtype: 'M:\u591a\u9009\u5217\u8868', fdtype: 'M' }, // dtype string for multi-select guessed
  Lookup: { dtype: 'Y:\u67e5\u627e\u5173\u7cfb', fdtype: 'Y' },
  'Lookup (Contact)': { dtype: 'Y:\u67e5\u627e\u5173\u7cfb', fdtype: 'Y', related: { api: 'Contact', objid: 'contact', childrelationName: 'Contact' } },
}

function normalizeLookupName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[_\s]+/g, ' ')
    .trim()
}

const LOOKUP_ALIASES = {
  Contact: ['Contacts'],
  Account: ['Accounts'],
  Student_Users: ['Student Users', 'Portal_Users', 'Portal Users'],
  Advisor_Users: ['Advisor Users', 'Consultant_Users', 'Consultant Users'],
  Consulting_Firms: ['Consulting Firms'],
  Student_Consultant_Relations: ['Student Consultant Relations'],
  Colleges: ['Colleges'],
  College_Programs: ['College Programs'],
  College_Match_Results: ['College Match Results'],
  College_Recommendation_Publish: ['College Recommendation Publish'],
  Task_Templates: ['Task Templates'],
  Task_Template_Items: ['Task Template Items'],
}

const LOOKUP_FALLBACKS = {
  'student users': { objid: '2026848C227D052pY6MU', prefix: 'a02', childrelationName: 'Portal User' },
  'advisor users': { objid: '2026B0E9A05CBF0tLgi3', prefix: 'a14', childrelationName: 'Consultant Users' },
  'student consultant relations': { objid: '2026B0E047A4156x5Hi9', prefix: 'a16', childrelationName: 'Student Consultant Relations' },
  'consulting firms': { objid: '20267A912BE07B6ELCMX', prefix: 'a13', childrelationName: 'Consulting Firms' },
  account: { objid: '2026641DB6279D1grafR', prefix: 'a12', childrelationName: 'Accounts' },
  accounts: { objid: '2026641DB6279D1grafR', prefix: 'a12', childrelationName: 'Accounts' },
}

function loadJSON(p) {
  const raw = fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '')
  return JSON.parse(raw)
}

function extractTokenFromStorage(state) {
  const cookie = (state.cookies || []).find((c) => c.domain === '.cloudcc.com' && c.name.includes('7RI'))
  return cookie ? cookie.value : null
}

function readCloudccAccessToken() {
  const envToken = process.env.CLOUDCC_ACCESS_TOKEN
  if (envToken && envToken.trim()) return envToken.trim()

  try {
    if (!fs.existsSync(localTokenCachePath)) return null
    const raw = fs.readFileSync(localTokenCachePath, 'utf8')
    const json = JSON.parse(raw)
    for (const value of Object.values(json || {})) {
      if (value && typeof value === 'object' && typeof value.accessToken === 'string' && value.accessToken.trim()) {
        return value.accessToken.trim()
      }
    }
  } catch {
    // ignore
  }

  return null
}

function parseOptions(raw) {
  if (!raw) return ''
  return raw
    .replace(/`/g, ' ')
    .split(/[,\uFF0C\n\r]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .join('\r\n')
}

function isRequired(val) {
  return typeof val === 'string' && val.trim().toLowerCase() === 'yes'
}

function addLookupTarget(map, name, target) {
  const key = normalizeLookupName(name)
  if (!key || !target?.objid) return
  map[key] = {
    objid: String(target.objid || ''),
    prefix: String(target.prefix || ''),
    childrelationName: String(target.childrelationName || target.label || target.objectApi || name || ''),
  }
}

function buildLookupTargetMap(objList) {
  const map = {}
  for (const obj of objList || []) {
    const target = {
      objid: obj.id || obj.objid || '',
      prefix: obj.prefix || '',
      childrelationName: obj.label || obj.schemetableName || '',
      label: obj.label || obj.schemetableName || '',
      objectApi: obj.schemetableName || '',
    }
    addLookupTarget(map, obj.schemetableName, target)
    addLookupTarget(map, obj.label, target)
  }

  for (const [canonical, aliases] of Object.entries(LOOKUP_ALIASES)) {
    const candidates = [canonical, ...aliases]
    const resolved = candidates
      .map((name) => map[normalizeLookupName(name)])
      .find(Boolean)
    if (!resolved) continue
    for (const name of candidates) addLookupTarget(map, name, resolved)
  }

  for (const [name, target] of Object.entries(LOOKUP_FALLBACKS)) {
    if (!map[normalizeLookupName(name)]) addLookupTarget(map, name, target)
  }

  return map
}

function buildPayload(field, layout, profiles, lookupTargetMap) {
  let mapping = TYPE_MAP[field.type]
  if (!mapping && /^Lookup\s*\(/i.test(field.type)) mapping = TYPE_MAP.Lookup
  if (!mapping) mapping = TYPE_MAP.Text
  const obj = {
    id: '',
    nameLabel: field.fieldLabel,
    apiname: field.apiName,
    remark: '',
    helps: '',
    schemefieldLength: String(mapping.length || 255),
    isrepeat: mapping.repeatable ? 'true' : undefined,
    casesensitive: mapping.fdtype === 'S' ? '' : undefined,
    placeholder: '',
    defaultValue: '',
  }

  if (!mapping.repeatable) delete obj.isrepeat
  if (mapping.fdtype !== 'S') delete obj.casesensitive

  const payload = {
    objid,
    obj,
    dtype: mapping.dtype,
    fdtype: mapping.fdtype,
    ischecked: String(isRequired(field.required)),
    iscover: '',
    formulaText: '',
    layoutIds: layout,
    profileFieldJson: profiles.map((p) => ({ profileId: p.id, visible: 'true', readonly: 'false' })),
  }

  if (mapping.fdtype === 'N') {
    obj.decimalPlaces = String(mapping.decimalPlaces ?? 0)
    obj.displayThousands = '0'
  }

  if (mapping.fdtype === 'L' || mapping.fdtype === 'M') {
    obj.edittype = 'select'
    payload.useGlobalSelect = '0'
    payload.globalSelectId = 'province'
    payload.ptext = parseOptions(field.picklistValues)
    payload.isPicklistSorted = '0'
    payload.defPl = '0'
    if (!payload.ptext) payload.ptext = 'Option A\r\nOption B'
  }

  if (mapping.fdtype === 'Y') {
    const m = field.type.match(/Lookup\s*\(([^)]+)\)/i)
    const targetName = m ? m[1].trim() : (mapping.related && mapping.related.api) || 'Contact'
    const target = lookupTargetMap[normalizeLookupName(targetName)]
    if (!target) throw new Error(`Unknown lookup target "${targetName}" for field "${field.apiName}"`)
    obj.lookupObj = target.objid
    obj.childrelationName = field.fieldLabel || target.childrelationName || targetName
    obj.lookupObjDefaultField = '--无--'
    payload.lookupObjDefaultValue = ''
    payload.lookupObjDefaultValueMod = '0'
    payload.lookupObjDefaultValuePrefix = ''
  }

  return payload
}

async function main() {
  const defs = loadJSON(defsPath)
  const state = loadJSON(storageStatePath)
  const token = extractTokenFromStorage(state) || readCloudccAccessToken()
  if (!token) {
    console.error('No accesstoken found in storage state')
    process.exit(1)
  }

  const section = (defs.sections || []).find((s) => (s.apiName || '').toLowerCase() === objectApi.toLowerCase())
  if (!section) {
    console.error('Section not found in defs for object', objectApi)
    process.exit(1)
  }
  const fields = [...(section.fields || [])]
  const extraFields = EXTRA_FIELD_DEFS[objectApi] || EXTRA_FIELD_DEFS[section.apiName] || []
  const existingApiNames = new Set(fields.map((f) => String(f.apiName || '').toLowerCase()))
  const addedExtraFields = []
  for (const field of extraFields) {
    if (!existingApiNames.has(String(field.apiName || '').toLowerCase())) {
      fields.push(field)
      existingApiNames.add(String(field.apiName || '').toLowerCase())
      addedExtraFields.push({ apiName: field.apiName, fieldLabel: field.fieldLabel, type: field.type })
    }
  }

  // prepare Playwright request context
  const api = await pwRequest.newContext({
    extraHTTPHeaders: {
      'content-type': 'application/json;charset=UTF-8',
      accesstoken: token,
      referer: `${setupOrigin}/`,
      origin: setupOrigin,
    },
    storageState: storageStatePath,
  })

  // fetch profile/layout if layoutId not supplied
  let effectiveLayout = layoutId
  let profiles = []
  const newPageBody = {
    isformula: 0,
    dtype: 'S',
    prefix,
    objid,
    objectLabel,
    canAddAddress: '',
    canAddLocation: '',
    canAddAutoNumber: 'yes',
    canAddMaster: 'yes',
    canAddSummary: 'yes',
  }
    const np = await api.post(`${setupBase}${fieldSetupBasePath}/newPage`, { data: newPageBody })
  if (!np.ok()) {
    console.error('newPage failed', np.status(), await np.text())
    process.exit(1)
  }
  const npJson = await np.json()
  if (!effectiveLayout) effectiveLayout = npJson.data?.layoutList?.[0]?.id
  profiles = npJson.data?.profileList || []
  if (!profiles.length) {
    profiles = [
      { id: 'aaa000001' },
      { id: 'aaa000003' },
      { id: 'aaa201718EF9667Fx2XL' },
      { id: 'aaa20198F06881DHOm9t' },
      { id: 'aaa201723453E5EBNtzU' },
      { id: 'aaa201749A33FCEE5Xoa' },
    ]
  }
  const lookupTargetMap = buildLookupTargetMap(npJson.data?.objList || [])

  if (!effectiveLayout || !profiles.length) {
    console.error('Missing layout or profiles')
    process.exit(1)
  }

  const results = []
  for (const field of fields) {
    const payload = buildPayload(field, effectiveLayout, profiles, lookupTargetMap)
    try {
      // newField
      const nf = await api.post(`${setupBase}${fieldSetupBasePath}/newField`, {
        data: { prefix, objid, objectLabel },
      })
      if (!nf.ok()) throw new Error(`newField ${nf.status()}`)

      // save
      const sv = await api.post(`${setupBase}${fieldSetupBasePath}/save`, { data: payload })
      const svJson = await sv.json().catch(() => ({}))
      const ok = sv.ok() && String(svJson.returnCode) === '1' && svJson.result !== false
      results.push({
        field: field.apiName,
        label: field.fieldLabel,
        type: field.type,
        status: ok ? 'created' : 'failed',
        http: sv.status(),
        returnCode: svJson.returnCode,
        returnInfo: svJson.returnInfo,
      })
    } catch (e) {
      results.push({ field: field.apiName, label: field.fieldLabel, type: field.type, status: 'error', error: String(e) })
    }
  }

  fs.writeFileSync(
    logPath,
    JSON.stringify(
      {
        ranAt: new Date().toISOString(),
        setupBase,
        objectApi,
        prefix,
        objid,
        layoutId: effectiveLayout,
        addedExtraFields,
        results,
      },
      null,
      2
    ),
    'utf8'
  )
  console.log('Done. Results ->', logPath)
  await api.dispose()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
