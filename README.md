# CloudCC Object and Field Automation Handoff

This package is focused on CloudCC object and field automation only.

Included:

- Object / field creation scripts
- Object snapshot / field check / lookup check scripts
- Field definition JSON
- Environment variable templates
- Sample snapshot / report
- Bilingual documentation in Chinese and English
- Clear directory structure for handoff and reuse

Not included:

- North America school data pipeline
- Import-ready school data build flow
- Deployment packaging workflow

## Quick Start

1. Read [docs/README.zh-CN.md](C:/Users/19496/Downloads/aiSaas/college-application-crm/temp-check/cloudcc-college-ops-handoff-20260513/docs/README.zh-CN.md)
2. Read [docs/README.en.md](C:/Users/19496/Downloads/aiSaas/college-application-crm/temp-check/cloudcc-college-ops-handoff-20260513/docs/README.en.md)
3. Fill placeholders in [env/.env.example](C:/Users/19496/Downloads/aiSaas/college-application-crm/temp-check/cloudcc-college-ops-handoff-20260513/env/.env.example) and [env/cloudcc-cli.config.template.js](C:/Users/19496/Downloads/aiSaas/college-application-crm/temp-check/cloudcc-college-ops-handoff-20260513/env/cloudcc-cli.config.template.js)
4. Run snapshot first
5. Run dry-run object creation and field creation
6. Only use `--execute` after validation

## Directory Structure

- `scripts/`
  Core automation scripts
- `defs/`
  Field definition JSON files
- `env/`
  Environment templates and parameter guide
- `samples/`
  Example snapshot and report files
- `docs/`
  Chinese and English usage guides

## Core Scripts

- `scripts/object-snapshot.mjs`
- `scripts/object-create-from-snapshot.mjs`
- `scripts/field-create-from-snapshot.mjs`
- `scripts/batch-create-fields.mjs`
- `scripts/audit-lookup-field-types.mjs`
- `scripts/lookup-guard-check.mjs`
- `scripts/prepare-cloudcc-auth.mjs`

## Important Topics Covered

- Object creation before field creation
- Lookup dependency order and non-conflicting creation sequence
- Checklist and multi-select field handling
- Picklist value creation in scripts
- Post-create verification and re-check flow
- Environment-specific parameters

## Publish Notes

This repository is sanitized.

- No real tenant credentials
- No real storage state
- No real CloudCC secrets
- Only placeholder templates are included

For GitHub publishing guidance, see:

- [docs/GITHUB_PUBLISH_GUIDE.md](C:/Users/19496/Downloads/aiSaas/college-application-crm/temp-check/cloudcc-college-ops-handoff-20260513/docs/GITHUB_PUBLISH_GUIDE.md)

