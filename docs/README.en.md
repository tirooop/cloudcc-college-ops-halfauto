# CloudCC Object and Field Automation Handoff

This handoff package is intentionally narrowed to CloudCC object and field automation only.

## Included

- Object creation scripts
- Field creation scripts
- Object snapshot scripts
- Field check and lookup check scripts
- Login-state capture and post-field-creation screenshot scripts
- Field definition JSON
- Environment templates
- Sample snapshot and report files
- Chinese and English documentation

## Directory Structure

- `scripts/`
  Core automation scripts
- `defs/`
  Field definition JSON files
- `env/`
  Environment templates and parameter guide
- `samples/`
  Example snapshots and reports
- `docs/`
  Chinese and English guides

## Recommended Execution Order

1. Prepare auth
2. Run object snapshot
3. Dry-run object creation
4. Dry-run field creation
5. Run lookup and field verification
6. Only then use execute mode

## Core Scripts

### 1. `object-snapshot.mjs`

Purpose:

- Fetch the current object list from the target tenant
- Compare it with defs and identify missing objects

Recommended usage:

- Run before any creation work
- Run again after object creation to refresh the snapshot

### 2. `object-create-from-snapshot.mjs`

Purpose:

- Create missing objects detected by the snapshot

Recommended usage:

- Start with dry-run
- Verify object API names and labels before `--execute`

### 3. `field-create-from-snapshot.mjs`

Purpose:

- Batch-create fields for objects that already exist
- Split creation into non-lookup and lookup phases

Why this matters:

- Lookup fields depend on target objects already existing
- Creating regular fields first reduces dependency conflicts

### 4. `batch-create-fields.mjs`

Purpose:

- Create fields directly for a single object using defs

Important implementation details:

- `TYPE_MAP` maps logical field types to CloudCC request payload types
- `Picklist (Single)` and `Picklist (Multi-Select)` are already mapped
- `parseOptions()` converts comma-separated picklist values into the format expected by CloudCC
- `LOOKUP_ALIASES` and `LOOKUP_FALLBACKS` help resolve lookup targets safely

## How Different Field Types Are Represented

### Text / Number / Date / Checkbox

These are mapped directly in `TYPE_MAP` inside `batch-create-fields.mjs`.

### Picklist

In defs, use:

- `type: "Picklist (Single)"`
- `picklistValues: "A,B,C"`

The script parses `picklistValues` and submits them as the option set during field creation.

### Checklist / Multi-Select Style Fields

If by checklist you mean a multi-select option field, the current package uses:

- `type: "Picklist (Multi-Select)"`

This maps to:

- `dtype: 'M:多选列表'`
- `fdtype: 'M'`

If your tenant uses a different dedicated checklist widget, add a new mapping in `TYPE_MAP`.

### Lookup

Lookup fields must satisfy three conditions:

1. The target object already exists
2. The target object's `objid/prefix/childrelationName` can be resolved
3. Lookup fields should not be created before their target objects exist

The package reduces lookup conflicts in two ways:

1. `field-create-from-snapshot.mjs` creates non-lookup fields first, then lookup fields
2. `batch-create-fields.mjs` uses `LOOKUP_ALIASES` and `LOOKUP_FALLBACKS` to resolve target objects

## How Picklist Values Are Reviewed

Recommended review flow:

1. Validate `picklistValues` in defs before creation
2. Run snapshot and field audit after creation
3. If there is a visible UI, verify the final option list in the UI as well

Relevant scripts:

- `scripts/audit-lookup-field-types.mjs`
- `scripts/lookup-guard-check.mjs`

If needed later, a dedicated picklist audit script can be added.

## Environment Parameters

See:

- [env/ENV_PARAMETER_GUIDE.md](C:/Users/19496/Downloads/aiSaas/college-application-crm/temp-check/cloudcc-college-ops-handoff-20260513/env/ENV_PARAMETER_GUIDE.md)

Most important parameters:

- `setupBase`
- `VUE_APP_CLOUDCC_GLOBAL_URL`
- `VUE_APP_CLOUDCC_AUTH_URL`
- `VUE_APP_CLOUDCC_CLIENT_ID`
- `VUE_APP_CLOUDCC_SECRET_KEY`
- `VUE_APP_CLOUDCC_ORG_ID`
- Object-level `objid / prefix / layoutId`

## Sample Files

- `samples/object-snapshot-latest.json`

These samples are for structure reference only and should not be treated as tenant truth.

## Login State Capture and Screenshot

This package now also includes:

- `scripts/capture-cloudcc-login-and-field.mjs`
- `scripts/capture-cloudcc-login-and-field.ps1`

Purpose:

1. Open a browser automatically
2. Let you complete one CloudCC login manually if needed
3. Let you create one sample field manually
4. After you press Enter, automatically save:
   - logged-in `storageState`
   - field-creation request capture
   - current page screenshot

PowerShell usage:

```powershell
pwsh .\scripts\capture-cloudcc-login-and-field.ps1
```

Or with explicit arguments:

```powershell
pwsh .\scripts\capture-cloudcc-login-and-field.ps1 `
  -SetupBase "https://global-gw.cloudcc.com" `
  -TargetUrl "https://ap0.cloudcc.com/setup/#/settings/customobject" `
  -OutDir ".\temp-check"
```

By default, outputs are written to `temp-check/`, and `.gitignore` already excludes them from commits.
