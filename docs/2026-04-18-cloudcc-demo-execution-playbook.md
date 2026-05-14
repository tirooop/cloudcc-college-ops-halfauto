# 2026-04-18 CloudCC Demo Execution Playbook

## Purpose
- Record the exact CloudCC-facing process used to move the demo forward.
- Preserve the working method for:
  - canonical demo source discovery
  - field creation
  - OpenCall verification
  - rapid data build and future extension
- Reduce rework when the next demo iteration needs more data or more structured links.

## What Was Done
### 1. Real CloudCC data was fetched directly
Data was not inferred from the UI. It was fetched by calling CloudCC OpenCall methods against:

- `https://global-gw.cloudcc.com/api/openCall/common`

Using the same backend classes already used by the app:

- `CollegeBrowserService.listDraftsByStudentAdvisor`
- `UserRegistrationService.getAdvisorStudentBindings`
- `CollegeBrowserService.listPublishedItemsByStudent`
- `OnboardingService.getStudentPublishedTimelineByUserId`

### 2. Canonical demo source candidate was discovered
The current working canonical candidate discovered from CloudCC is:

- `advisorUserId`: `a022026134E27036jULz`
- `studentUserId`: `a022026CFDDBDC1JDIov`
- `studentContactId`: `0032026B54A2F36YMEAd`
- `publishId`: `a092026D300006EYwOcf`
- `visibleCollegeCount`: `12`
- `visibleTimelineCount`: `0`

Interpretation:
- publish path is live
- student visible college list is live
- timeline still needs real data creation / sync

### 3. Structured task bridge was moved forward
The `tasks.program_id` field was created in CloudCC successfully.

Creation log:
- [batch-create-log.1776521935206.json](/Users/19496/Downloads/aiSaas/college-application-crm/temp-check/batch-create-log.1776521935206.json)

This removed the main blocker preventing a first-class program lookup on tasks.

## How Data Was Retrieved
### A. Token acquisition
Token was obtained from CloudCC cauth using existing local config from `.env.local`.

Required env values:
- `VUE_APP_CLOUDCC_USERNAME`
- `VUE_APP_CLOUDCC_SAFETY_MARK`
- `VUE_APP_CLOUDCC_CLIENT_ID`
- `VUE_APP_CLOUDCC_SECRET_KEY`
- `VUE_APP_CLOUDCC_ORG_ID`

Resulting access token was cached locally in:
- `.cloudcc-cache.json`

### B. OpenCall request pattern
Payload shape used:

```json
{
  "className": "CollegeBrowserService",
  "methodName": "listDraftsByStudentAdvisor",
  "params": [
    { "argType": "java.lang.String", "argValue": "..." }
  ]
}
```

The repository already contains the same mechanism in:
- [utils.js](/Users/19496/Downloads/aiSaas/college-application-crm/src/api/cloudcc/utils.js)

### C. Storage state refresh
The previous Playwright storage state had expired. To recover:

1. Reused the existing `.playwright-cloudcc` browser profile.
2. Opened `https://ap0.cloudcc.com/`.
3. Re-exported:
   - `temp-check/cloudcc-storage-state.json`
4. Added token fallback support to `scripts/batch-create-fields.mjs` so field creation can use `.cloudcc-cache.json` even when the storage state cookie is stale.

## Key Decisions
### 1. UI was not expanded unnecessarily
The focus stayed on the demo path:

- advisor publish
- student visible schools
- student timeline
- tasks tied to school/program/publish context

### 2. Compatibility fallback was removed after field creation
Before `tasks.program_id` existed, program context had to be preserved in task description text.

After field creation:
- task creation now uses real `program_id`
- task display can use real program lookup

### 3. Hosted verification remains the gate
Even with the front-end and task bridge in place, the demo is not complete until:

- publish verification is green
- timeline rows exist
- timeline rows align to the active publish

## Current State
### Green
- demo-safe front-end shell is in place
- publish verification UI exists
- student college list is tied to active publish
- student timeline is tied to active publish
- program rendering is wired through school list, timeline, advisor detail, publish flow, and college detail
- task bridge now supports structured `program_id`

### Yellow
- canonical demo IDs are known but not yet written back into the main runbook
- timeline count is still `0` for the current canonical candidate
- hosted rehearsal still needs to be run end-to-end

### Red
- no real student-visible timeline rows yet for the canonical publish

## Rapid Build Manual
### 1. Re-fetch canonical candidate
Use direct OpenCall against:

- `CollegeBrowserService.listDraftsByStudentAdvisor`
- `UserRegistrationService.getAdvisorStudentBindings`
- `CollegeBrowserService.listPublishedItemsByStudent`
- `OnboardingService.getStudentPublishedTimelineByUserId`

Minimal goal:
- identify one advisor
- identify one student
- identify one active publish
- record visible college count
- record visible timeline count

### 2. Add missing fields fast
Use:
- [batch-create-fields.mjs](/Users/19496/Downloads/aiSaas/college-application-crm/scripts/batch-create-fields.mjs)

Current working pattern:

```powershell
node scripts/batch-create-fields.mjs --defs temp-check/tasks-program-field-defs.json --object tasks --prefix a10 --objid 202695023680766ascMB --layout add2026DEF28527ue8O4 --label Tasks --setupBase https://global-gw.cloudcc.com
```

### 3. Rapid school/program data fill
Use only the demo school pool.

Minimum fields to fill on `colleges`:
- `institution_name`
- `city`
- `state`
- `country`
- `college_type`
- `acceptance_rate`
- `tuition_out_state`
- `enrollment`
- `ranking_national`

Minimum fields to fill on `college_programs`:
- `college_id`
- `program_name`
- `degree_level`
- `program_type`
- `description`

### 4. Rapid timeline build
Timeline objects must carry:
- `student_user_id`
- `college_id`
- `program_id`
- `recommendation_publish_id`
- `event_type`
- `event_title`
- `event_date`
- `is_student_visible`

The current canonical target should be brought from:
- `visibleTimelineCount = 0`
to:
- a non-zero count with rows aligned to the same `publishId`

## Extension Manual
### Program Layering Rule
Use a two-layer model for all future program work:

- `program_category`: control-layer picklist for filtering, template routing, and demo grouping
- `program_id`: relationship-layer lookup to the real `college_programs` record

Do not replace the lookup with a long picklist.

Recommended first-pass `program_category` values:

- `Computer Science`
- `Data Science`
- `Engineering`
- `Business`
- `Economics`
- `Biology`
- `Psychology`
- `Design`
- `Media`
- `Mathematics`
- `Education`
- `Health Sciences`
- `Other`

CloudCC object expectations for `college_programs`:

- `program_name`
- `program_category`
- `degree_level`
- `program_type`
- `college_id`
- `description`

Execution rule:

- create the real `college_programs` row first
- classify it with `program_category` second
- keep `timeline`, `tasks`, and publish relationships on `program_id`
- treat `program_category` as display/filter metadata only

### A. If you need more structured task behavior
Extend `task_template_items` with:
- `requires_college`
- `requires_program`
- `student_visible_default`

Use `task_template_items` as the source of template behavior rather than hardcoding more cases in the UI.

### B. If you need richer timeline -> task automation
Keep the current front-end mapping, then promote it later into service-side rules.

Current useful mapping family:
- `Regular_Deadline` -> `Application Submission`
- `Interview_Date` -> `Interview Preparation`
- `Scholarship_Deadline` -> `Scholarship Application`
- `Portfolio_Requirement` -> `Portfolio Preparation`

### C. If you need to rebuild CloudCC setup state
Use these assets:
- `temp-check/object-snapshot-latest.json`
- `temp-check/publish-browser-field-defs.json`
- `scripts/object-snapshot.mjs`
- `scripts/object-create-from-snapshot.mjs`
- `scripts/field-create-from-snapshot.mjs`

## Next Required Actions
1. Write the canonical ids and counts into the main demo runbook.
2. Create real timeline rows for the canonical publish.
3. Run advisor verification again and confirm:
   - visible colleges = draft items
   - orphan rows = `0`
   - mixed publish scope = absent
4. Run the student walkthrough again and confirm:
   - school count correct
   - timeline count > `0`
   - task source context renders correctly

## Files To Reuse
- [taskTemplateSchema.js](/Users/19496/Downloads/aiSaas/college-application-crm/src/config/taskTemplateSchema.js)
- [BulkTaskCreation.vue](/Users/19496/Downloads/aiSaas/college-application-crm/src/views/advisor/BulkTaskCreation.vue)
- [TaskManagementService.java](/Users/19496/Downloads/aiSaas/college-application-crm/classes/TaskManagementService/TaskManagementService.java)
- [OnboardingService.java](/Users/19496/Downloads/aiSaas/college-application-crm/classes/OnboardingService/OnboardingService.java)
- [2026-04-18-demo-readiness-and-4day-plan.md](/Users/19496/Downloads/aiSaas/college-application-crm/md/2026-04-18-demo-readiness-and-4day-plan.md)
- [2026-04-18-demo-runbook.md](/Users/19496/Downloads/aiSaas/college-application-crm/md/2026-04-18-demo-runbook.md)
