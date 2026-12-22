# Deployment readiness audit

Audit date: 2026-12-22  
Target host: MINISFORUM NAB6 Lite, Windows 11 Pro, Docker Desktop with WSL2  
Target access: private Tailscale Serve URL; no public port forwarding or Funnel

## Executive status

**Status: not ready for production deployment.** The repository contains a viable static-site Docker image for a limited network-reachability test. It does not yet contain a production deployment stack or the server runtime required by the planned Clerk/Supabase integration.

This audit records the current repository state. It does not claim that a Docker image has been built, that the app has run on the NAB6, or that work-network access has been verified.

## Verified repository state

| Area | Current state | Readiness |
|---|---|---|
| Application build | Next.js 16 configured for static export when `NEXT_OUTPUT_MODE=export` | Suitable for current static test |
| Container | Multi-stage Dockerfile builds static output and serves it with Nginx | Build not yet validated on target host |
| Health check | Nginx serves `/healthz` with plain-text `ok` | Implemented; runtime not yet verified |
| Network test | `/network-test` probes same-origin `/healthz` | Implemented; work-network path unverified |
| Container orchestration | No Compose file is present | Missing |
| Persistent database | Prisma schema has a PostgreSQL datasource but no application models | Not implemented |
| Authentication | No Clerk runtime integration; `next-auth` remains in dependencies | Not implemented |
| Shared persistence | Operational data remains browser-local | Not implemented |
| PWA | App Router manifest and app identity are unified | Metadata only; no offline guarantee |
| Secrets | No `.env.example`; Docker build context excludes `.env*` | Add a documented environment template when runtime secrets are introduced |
| Public deployment | GitHub Pages workflow still deploys on pushes to `main` | Public static deployment remains separate from private self-hosting |

## Critical architecture distinction

The current Dockerfile sets `NEXT_OUTPUT_MODE=export`, builds the static `out` directory, and copies it into Nginx. That is appropriate for the current browser-based application and the initial Tailscale connectivity test.

A static export cannot host Next.js server routes, server actions, Clerk session validation, or server-side Supabase access. Before Clerk/Supabase runtime integration, the deployment must move to a Node.js Next.js server container (or another supported server runtime). Do not try to place server-only credentials in the static browser bundle.

The current Prisma schema contains only a PostgreSQL datasource and no application models. The existing Prisma client helper is scaffolding, not evidence of a working database connection or persistence layer.

## Findings to resolve before production

### P0 — required before authenticated production use

- [ ] Replace static export/Nginx-only hosting with a supported Next.js server runtime before adding Clerk server sessions or server-side data access.
- [ ] Implement Clerk authentication and server-side workspace authorization.
- [ ] Implement Supabase schema, workspace membership, RLS policies, and server-side data access.
- [ ] Migrate browser-local data with versioned export/import, validation, and retained backups.
- [ ] Configure secrets outside source control and outside all client-side bundles.
- [ ] Test that one workspace cannot read or modify another workspace's records.
- [ ] Establish backup and restore procedures for the database and user exports.

### P1 — required before the first self-hosted test is considered stable

- [ ] Build the existing Dockerfile on the NAB6 using Docker Desktop/WSL2.
- [ ] Add a Compose deployment definition with a stable service name, restart policy, loopback-only published port, and health check.
- [ ] Run the container and verify `/healthz`, the root page, static assets, and `/network-test`.
- [ ] Publish the loopback port only through Tailscale Serve. Do not use Funnel, router port forwarding, or a public reverse proxy.
- [ ] Test from a second Tailscale device, then repeat from the work network.
- [ ] Record the tested Tailscale URL, browser result, health response, and latency without recording secrets.
- [ ] Verify Docker Desktop starts after Windows sign-in and containers recover after a full host restart.
- [ ] Set the production metadata base URL; `app/layout.tsx` currently falls back to `http://localhost:3000` when `NEXTAUTH_URL` is unset.
- [ ] Decide whether the public GitHub Pages deployment should remain enabled once private self-hosting is accepted.

### P2 — operational hardening

- [ ] Review the external Abacus script loaded from `app/layout.tsx`; establish whether the app still needs it before production.
- [ ] Review the remaining `next-auth` and Prisma scaffolding before selecting the final Clerk/Supabase implementation; avoid maintaining two auth systems.
- [ ] Pin and periodically update base images and dependencies; rebuild and retest after security updates.
- [ ] Define a tested update/rollback procedure and retain the previous working image.
- [ ] Add monitoring for container health, host disk space, Docker availability, and Tailscale connectivity.
- [ ] Confirm Windows power, restart, and automatic sign-in behavior for unattended operation.

## Current static network-test procedure

The existing Dockerfile can be used for an isolated test without adding database services:

1. Build the image on the NAB6.
2. Run it with its HTTP port bound to `127.0.0.1` only.
3. Verify `http://127.0.0.1:3080/healthz` returns `ok`.
4. Publish that local endpoint with Tailscale Serve.
5. Open the Tailscale HTTPS URL from another device and visit `/network-test`.
6. Repeat from the work network with Tailscale connected.

This test verifies the static site and private network path only. It does not validate authentication, database access, shared persistence, or the future Next.js server deployment.

## CI and deployment observations

- Pull requests targeting `main` run the repository CI workflow.
- CI currently runs the calculation test file, a selected-file ESLint command, and a static-export build.
- The CI push trigger is limited to `feature/operations-platform`; normal pushes to `main` do not run that CI workflow.
- The GitHub Pages workflow separately builds and deploys the static export on every push to `main`.
- The latest Pages deployment after PR #33 completed successfully. This verifies that the Pages static build/deploy job completed, not that the Docker image or NAB6 deployment works.
- The package scripts expose `npm run lint`, but the CI workflow uses a selected-file ESLint command rather than the full lint script.

## Recommended next implementation steps

1. Add a small Compose definition for the current static network test and validate it on the NAB6.
2. Perform the Tailscale work-network test before changing the app's persistence or authentication behavior.
3. Separately design the production Next.js server container needed for Clerk and Supabase.
4. Add auth, database, workspace isolation, and migration in separate reviewed changes.
