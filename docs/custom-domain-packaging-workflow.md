# Custom Domain Packaging Workflow

This project supports a production build flow for a standalone domain deployment.

## Goal

- Ensure CloudCC token is always fetched through the same auth chain.
- Avoid relying on static `VUE_APP_CLOUDCC_ACCESS_TOKEN`.
- Produce a deployable package for the production domain/site repository.

## Token flow

1. `authService.validateLatestToken()` runs before every request.
2. `authService.ensureToken()` refreshes token when it is missing or expiring soon.
3. If CloudCC returns `10002`, the app does:
   - `clearToken()`
   - `getToken()`
   - retry once
4. OpenCall requests keep headers minimal for CloudCC Site/CORS compatibility.

## Local build flow

1. Copy `.env.production.cauth.template` to `.env.local`.
2. Fill all `TODO_*` values.
3. Confirm the domain mode:
   - root path deploy: `VUE_APP_PUBLIC_PATH=/`
   - subpath deploy: set `VUE_APP_PUBLIC_PATH=/your-path/`
4. Run:

```bash
npm run build
```

5. Package the output:

```bash
Compress-Archive -Path "dist\*" -DestinationPath "dist-site-upload.zip" -Force
```

## Deployment artifact

Upload the generated `dist-site-upload.zip` to the production domain repository or the corresponding site deployment target.

## Branch workflow

Recommended local branch usage:

- `site` branch: keep domain/site packaging related changes.
- `workflow` branch: keep build workflow, templates, and deployment automation notes.
- `dev` branch: merge the validated packaging changes for development verification.

## Update process

When the local repository changes later:

1. Update source files.
2. Rebuild the app.
3. Recreate `dist-site-upload.zip`.
4. Sync the branch that matches the change type.
5. Push to the remote `dev` branch after validation.

## Notes

- Do not depend on a fixed token value in production.
- Keep the cauth token path as the primary source of truth.
- Rebuild and repack after every token/auth flow change.
