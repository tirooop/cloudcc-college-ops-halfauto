# Field Types, Creation Order, and Verification Notes

This document focuses on three topics:

1. How different field types are represented in the scripts
2. Why lookup creation order matters
3. How to verify results after creation

## 1. Where field type mapping lives

Main file:

- `scripts/batch-create-fields.mjs`

Key sections:

- `TYPE_MAP`
- `parseOptions()`
- `LOOKUP_ALIASES`
- `LOOKUP_FALLBACKS`

## 2. Common field types

### Text / Text Area / Number / Date / DateTime / Checkbox

These are directly mapped in `TYPE_MAP` and sent with fixed dtype / fdtype values.

### Single Picklist

Example in defs:

```json
{
  "fieldLabel": "Service Status",
  "apiName": "service_status",
  "type": "Picklist (Single)",
  "required": "No",
  "picklistValues": "Active,Suspended,Expired"
}
```

Script behavior:

- Read `picklistValues`
- Convert them through `parseOptions()`
- Submit them as part of the field creation payload

### Multi-Select Picklist / Checklist-Style Fields

If your business checklist is effectively a multi-select option field, use:

- `Picklist (Multi-Select)`

This is currently mapped as:

- `dtype = M`
- `fdtype = M`

If your tenant uses a dedicated checklist widget instead of a multi-select picklist, add a new mapping in `TYPE_MAP`.

### Lookup

Lookup fields are the most dependency-sensitive type.

They require:

1. The referenced object already exists
2. The target object's `objid`
3. The target object's `prefix`
4. The target object's `childrelationName`

Current handling in the package:

- `field-create-from-snapshot.mjs`
  creates non-lookup fields first, then lookup fields
- `batch-create-fields.mjs`
  uses `LOOKUP_ALIASES` and `LOOKUP_FALLBACKS` to resolve lookup targets

## 3. Why lookup creation order matters

Recommended order:

1. Create objects first
2. Create regular fields second
3. Create lookup fields last

Why:

- If objects do not exist yet, lookup creation will fail
- If the target object exists but its metadata cannot be resolved, lookup creation will still fail
- When there are many cross-object references, creating regular fields first reduces debugging complexity

## 4. How to avoid lookup conflicts

Recommended flow:

1. Run `object-snapshot.mjs`
2. Run `object-create-from-snapshot.mjs`
3. Run `field-create-from-snapshot.mjs`
4. Run `audit-lookup-field-types.mjs` and `lookup-guard-check.mjs`

If a lookup target has a different name in a new tenant:

- add an alias in `LOOKUP_ALIASES`
- if needed, add a fallback in `LOOKUP_FALLBACKS`

## 5. How to verify picklist values

Recommended review steps:

1. Check `picklistValues` in defs
2. Review the batch-create log
3. Run field audit
4. If UI exists, confirm the final options visually in the UI

## 6. Minimal recommended execution chain

```bash
node scripts/object-snapshot.mjs
node scripts/object-create-from-snapshot.mjs
node scripts/field-create-from-snapshot.mjs
node scripts/audit-lookup-field-types.mjs
node scripts/lookup-guard-check.mjs
```

