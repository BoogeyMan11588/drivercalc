# DriverCalc Compose deployment

This Compose file runs the standalone Next.js server as a private staging service. Clerk's publishable key is included at image build time; the Clerk secret key is injected only at container runtime.

## Requirements

- Docker Engine or Docker Desktop with the Compose plugin.
- GHCR access to the private `drivercalc` package.
- Tailscale running on the Windows host if remote private access is needed.\n- A Clerk instance with its publishable key configured as the GitHub Actions secret `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`.

## Start or update staging

Create a local `.env` file beside `compose.yaml` (it is git-ignored) and set the Clerk **secret** key:\n\n```dotenv\nCLERK_SECRET_KEY=sk_test_your_clerk_secret_key\n```\n\nUse the matching test-instance key for staging. Never commit this file, paste the key into chat, or pass it as a Docker build argument. The Compose configuration refuses to start without it.\n\nRun these commands from the repository directory (or the directory containing `compose.yaml`) in Ubuntu/WSL:

```bash
docker login ghcr.io
docker compose pull
docker compose up -d
docker compose ps
docker compose logs --tail=100 app
```

The service publishes host port `3001` on `127.0.0.1` only. The Windows Tailscale Serve configuration can continue forwarding to `http://127.0.0.1:3001`. Do not bind this service to `0.0.0.0`, configure router port forwarding, or enable Funnel.

## Configuration

Compose supports these optional variables:

| Variable | Default | Purpose |
|---|---|---|
| `DRIVERCALC_IMAGE` | `ghcr.io/boogeyman11588/drivercalc:server-main` | Image tag or immutable digest |
| `DRIVERCALC_BIND_ADDRESS` | `127.0.0.1` | Host interface to publish |
| `DRIVERCALC_PORT` | `3001` | Host port |\n| `CLERK_SECRET_KEY` | required | Server-only Clerk secret, injected at runtime |

For a one-off override:

```bash
DRIVERCALC_PORT=3011 docker compose up -d
```

Keep the bind address at `127.0.0.1` for the Tailscale Serve arrangement.

## Health, logs, and restart behavior

- The container restarts unless explicitly stopped.
- Health checks request the public `/healthz` endpoint from inside the container. `/network-test`, `/sign-in`, and `/healthz` are public; all other matched application routes require a valid Clerk session.
- Logs use Docker's rotating `json-file` driver (10 MB, three files).
- The process runs with an init process, drops Linux capabilities, and enables `no-new-privileges`.
- Check health with:

```bash
docker compose ps
docker inspect --format='{{.State.Health.Status}}' drivercalc-server-staging
```

## Roll back to a previous image

Prefer an immutable `server-sha-...` tag from a previously successful publish. Set it for the Compose update:

```bash
DRIVERCALC_IMAGE=ghcr.io/boogeyman11588/drivercalc:server-sha-REPLACE_WITH_KNOWN_GOOD_SHA docker compose up -d
```

Confirm the container is healthy and the app loads before considering the rollback complete. Record the known-good tag before each update; do not rely on the moving `server-main` tag for rollback.

## Scope and limitations

This is a single-container staging deployment. It does not provide database persistence, Supabase RLS, backups, automated deployment, or production cutover. The Clerk secret remains outside the image and source control. Keep the existing static container available until the standalone staging service has been verified after updates.
