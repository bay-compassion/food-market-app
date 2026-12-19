# Auth0 configuration sync

The reviewed Auth0 tenant configuration lives in `infrastructure/auth0/tenant/`. Auth0's official
[Deploy CLI](https://auth0.com/docs/deploy-monitor/deploy-cli-tool) is pinned as a development
dependency. The npm commands call `infrastructure/auth0/auth0.mts`, which uses the Deploy CLI's
[Node module API](https://auth0.com/docs/deploy-monitor/deploy-cli-tool/use-as-a-node-module).
This workflow is manual; app builds and Netlify deploys do not change Auth0 resources.

## Credentials

The Deploy CLI needs a dedicated Machine to Machine application authorized for the Auth0
Management API. Use `infrastructure/auth0/.env.source` for the tenant read by exports and
`infrastructure/auth0/.env.target` for the tenant read or written by plans and imports:

```bash
cp infrastructure/auth0/.env.example infrastructure/auth0/.env.source
cp infrastructure/auth0/.env.example infrastructure/auth0/.env.target
```

Fill in `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, and `AUTH0_CLIENT_SECRET`. These ignored files contain
Management API credentials and are separate from the app's public `VITE_AUTH0_*` settings. The
source application needs read scopes. The target application needs read/create/update scopes for
the managed resources. Neither needs delete scopes, and `AUTH0_ALLOW_DELETE` remains false.

Shell environment variables take precedence over values loaded from these files. Clear stale
`AUTH0_*` variables before running a command. Do not set the app API identifier as
`AUTH0_AUDIENCE`; the Deploy CLI reserves that variable for the Management API audience.

## Pull dashboard changes into the repository

```bash
pnpm run auth0:export
```

The command reads the source tenant and writes `infrastructure/auth0/export/tenant.yaml`. The
export directory is ignored because it is an unreviewed staging area. Exported configuration can
contain sensitive connection settings, URLs, scripts, and templates; some secrets appear as
placeholders or cannot be exported. Review the complete output and its companion files before
copying changes into `infrastructure/auth0/tenant/`. Preserve relative paths for companion files
and inspect the Git diff for secrets.

The CLI omits resource identifiers by default for portability and excludes the M2M application
used to run it. Review changes to application callback/logout/web-origin URLs, API audience and
RS256 settings, client grants, RBAC and access-token permissions, connections, and the roles in
[`roles.md`](roles.md). An omitted resource is skipped by import; an empty collection can request
deletion if deletion is ever enabled.

## Preview and push reviewed changes

```bash
pnpm run auth0:plan
pnpm run auth0:import
```

Both commands use only `infrastructure/auth0/tenant/tenant.yaml`, never the unreviewed export.
`auth0:plan` uses the Deploy CLI's dry-run preview and forcibly disables automatic and interactive
apply. It reads the target tenant and shows proposed changes without writing them. Review that
output before running `auth0:import`, which creates or updates resources in the target tenant.
Imports do not sync users, passwords, sessions, MFA enrollments, or role assignments.

## Managed scope

### Application Logo

The `The Bay Compassion` entry under `clients` in `tenant/tenant.yaml` sets `logo_uri` to
`https://app.thebaycompassion.org/bay-compassion-logo.png`, served from
`public/bay-compassion-logo.png`. Auth0 uses the hosted URL; the Deploy CLI does not upload the
image. Keep this URL publicly accessible and update it here when the asset moves, then use
`auth0:plan` and `auth0:import` to sync the application setting. The tenant's `picture_url` uses
the same asset. These settings are managed through `clients` and `tenant` without enabling
the separate `branding` resource.

### Email Provider

Auth0 sends its account email, including the password reset that invites a new worker, through
[Resend](https://resend.com). Auth0's built-in provider is for testing only. The `emailProvider`
entry in `tenant/tenant.yaml` holds the provider and from address, while the API key stays in the
ignored `.env.target` as `RESEND_API_KEY`. The Deploy CLI substitutes that value for the
`##RESEND_API_KEY##` placeholder during plans and imports.

To set it up on a tenant:

1. In Resend, confirm `thebaycompassion.org` is verified, then create an API key with sending
   access limited to that domain. The from address in `tenant/tenant.yaml` must use a verified
   domain, so change both together if the provider moves to a subdomain.
2. Add `RESEND_API_KEY` to `infrastructure/auth0/.env.target`.
3. Grant the Deploy CLI application `read:email_provider`, `create:email_provider`, and
   `update:email_provider` on the Management API. The source application only needs the read scope.
4. Run `pnpm run auth0:plan`, review the output, then run `pnpm run auth0:import`.
5. Choose **Forgot Password** on the sign-in page with a test account and confirm the email arrives.

A plan does not list a provider being created or replaced, so a missing row is not evidence that
the provider is already in place. Confirm it with `auth0:export` after an import, which shows the
provider's name and from address. Auth0 never returns the API key, so keep the placeholder when
copying an export into `tenant/`. To rotate the key, replace it in `.env.target` and import.

## Allowlisted Resources

`infrastructure/auth0/config.json` allowlists applications, client grants, APIs, connections,
database connections, roles, the email provider, and basic tenant settings. This applies in both directions. It can
include unrelated resources when they share the same Auth0 tenant, so keep only intended resources
in the reviewed configuration.

The config also leaves out the two login connections, `Username-Password-Authentication` and
`google-oauth2`, by name. Other apps in this tenant are managed from their own repositories, and
each enables itself on these connections. An import here turns off any application on these
connections that `tenant.yaml` doesn't list, so people couldn't sign in to those apps. The
connections' entries stay in `tenant.yaml` as a record of their settings, but an import no longer
applies them: change those settings in the dashboard, then copy them back from an export. The
database connection can still appear in a plan's output, because the Deploy CLI's preview doesn't
filter it; the import skips it.

The config also excludes the Deploy CLI application by name and strips resource IDs, client IDs,
client secrets, signing keys, and creation/update timestamps during both export and import. These
guards keep machine-specific identifiers and credentials from returning on a later sync. The Node
script passes the config programmatically so shell variables cannot override its deletion,
identifier-export, secret-export, or field-exclusion safeguards.

Branding, Universal Login templates, custom domains, log streams, organizations, Actions, MFA,
and other optional features are outside this scope. Branding is omitted because the source
tenant's Universal Login template endpoint returned HTTP 402 for a paid feature and caused the
whole export to fail. If the app begins using an excluded resource, extend `AUTH0_INCLUDED_ONLY`
deliberately and grant the corresponding Management API scopes. Do not combine it with
`AUTH0_EXCLUDED`.

Run `pnpm run auth0:export --help` to see command help. If an export fails because of a missing
scope, grant the indicated read scope and rerun; do not treat a failed or partial export as the
current tenant configuration.
