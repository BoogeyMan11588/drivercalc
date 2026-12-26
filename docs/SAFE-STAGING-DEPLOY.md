# Safe staging deployment and rollback

Use `scripts/deploy-staging.sh` to update the standalone staging container to a known immutable image and automatically restore the prior image digest if the replacement fails its health check.

## Prerequisites

- Run from the directory containing `compose.yaml`.
- Docker Compose is installed and the existing `drivercalc-server-staging` service is running.
- The host is authenticated to the private GHCR package.
- The current image has a recorded GHCR repository digest.

## Deploy a build

Use the immutable `server-sha-*` tag produced by the container publish workflow:

```bash
chmod +x scripts/deploy-staging.sh
./scripts/deploy-staging.sh ghcr.io/boogeyman11588/drivercalc:server-sha-<commit-sha>
```

The script:
1. Rejects mutable tags such as `server-main`.
2. Records the currently running image's immutable repository digest.
3. Pulls the target image before replacing the running service.
4. Recreates only the Compose `app` service.
5. Waits for Docker's container health check.
6. Restores the previous digest automatically if the new container becomes unhealthy or does not become healthy before the timeout.

The existing Tailscale Serve target remains on loopback port 3001 throughout. The static container on port 3000 is not changed.

## Health timeout

The default health wait is 120 seconds. Override it when needed:

```bash
DRIVERCALC_HEALTH_TIMEOUT=180 ./scripts/deploy-staging.sh ghcr.io/boogeyman11588/drivercalc:server-sha-<commit-sha>
```

## Manual recovery

If the script reports a critical rollback failure, inspect:

```bash
docker compose ps
docker compose logs --tail=200 app
docker inspect drivercalc-server-staging
```

Do not remove the previous image until the replacement has been verified through the Tailscale URL.

## Safety boundaries

- Use only immutable `server-sha-*` tags or image digests for deployment.
- The script does not change Tailscale Serve, enable Funnel, alter firewall rules, or expose a public interface.
- It does not modify the static container, database, application data, or secrets.
- This is a single-host staging deployment helper, not a zero-downtime production deployment.
