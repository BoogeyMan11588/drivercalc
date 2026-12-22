# Clerk and Supabase integration foundation

## Decision

DriverCalc will use Clerk for identity and Supabase Postgres for shared application data. The Next.js application remains the trusted application server and UI.

This document records the integration boundary before either provider is connected. It does not enable authentication, create provider projects, or change current browser-local persistence.

## Responsibilities

- **Clerk** owns user identity, sign-in, sign-up, password reset, and session lifecycle.
- **Supabase Postgres** stores operational records and workspace-scoped application data.
- **Next.js server code** validates the Clerk session, resolves the user's workspace membership, validates input, and performs authorized data operations.
- **The browser** uses the application UI and must not receive database credentials or privileged Supabase keys.

## Workspace model

- Each Clerk user starts with a private DriverCalc workspace.
- A workspace is the tenant boundary for operational data.
- Every persisted business record must carry a workspace identifier, directly or through a parent record.
- Membership records connect a Clerk user ID to a workspace and a role.
- Workspace membership and role checks are enforced on the server and by database Row Level Security (RLS).
- Future workspace sharing can add memberships without changing the ownership model.

Do not use email addresses as permanent identity keys. Store the stable Clerk user ID.

## Request and data-access flow

1. A request reaches the Next.js application.
2. Server code validates the Clerk session and obtains the stable Clerk user ID.
3. Server code resolves the user's workspace membership.
4. The operation is scoped to that workspace.
5. Supabase RLS independently rejects reads or writes outside the authorized workspace.
6. Responses contain only data the current user is allowed to access.

The browser must never be trusted to supply its own authoritative user ID or workspace ID. Derive identity from the verified session and verify workspace membership server-side.

## Supabase security requirements

- Enable RLS on every table containing application or tenant data.
- Policies must scope access through verified Clerk identity and workspace membership.
- Use a Clerk JWT template / Supabase third-party-auth integration so Postgres policies can validate the Clerk subject.
- Use only the Supabase publishable key in browser code, if direct browser access is introduced and explicitly protected by RLS.
- Never expose the Supabase secret/service-role key in client bundles, public environment variables, logs, or source control.
- Prefer server-side data access for operational writes so validation and business rules remain centralized.
- Do not assume Prisma automatically applies Supabase RLS. Any future Prisma connection must be proven to execute as a role subject to the intended policies; privileged connections must not be used as a substitute for authorization.

## Environment configuration (planned)

Server-only variables will be introduced when integration begins:

- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `CLERK_SECRET_KEY`
- `CLERK_JWT_ISSUER_DOMAIN` (only if required by the selected Supabase JWT configuration)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (server-only; avoid unless a specific privileged administrative task requires it)
- `DATABASE_URL` (only if the chosen server-side database client requires a direct Postgres connection)

Do not add real credentials to `.env.example`. Keep secret values in the deployment environment and local ignored `.env.local`.

## Existing data and migration

Current operational records are browser-local. They are not shared between browsers or devices. Keep that behavior intact until the hosted database path is implemented and tested.

Before migration:
- Inventory every `drivercalc-*` storage key and its TypeScript record shape.
- Define stable database IDs, workspace ownership, timestamps, and relationships.
- Build a versioned, validated import path from the existing DriverCalc backup format.
- Test import against a non-production workspace and compare record counts and key relationships.
- Preserve the original browser data and exported backup until the user verifies the migrated records.

Do not silently discard unknown backup keys or overwrite existing database records during an import.

## Delivery sequence

1. Complete the local Docker deployment and Tailscale work-network reachability test.
2. Create the Clerk application and Supabase project; configure development environments.
3. Add Clerk sign-in/session handling to Next.js.
4. Add workspace bootstrap and membership resolution.
5. Add Supabase JWT trust and RLS policies; test cross-workspace denial.
6. Add server-side repositories and migrate one low-risk data area first.
7. Migrate the remaining operational modules and invoice history.
8. Verify backup/restore, multi-user isolation, and deployment secrets before production use.

Provider projects can be created before the network test, but application integration and data migration should wait until the self-hosted baseline is reachable and stable.

## Explicitly out of scope for this foundation

- No Clerk or Supabase SDK installation.
- No live provider credentials or project IDs.
- No authentication UI or middleware changes.
- No database migrations or changes to current localStorage behavior.
- No automatic cloud sync.
