#!/usr/bin/env bash
set -Eeuo pipefail

# Deploy one immutable standalone image tag and roll back automatically if
# the replacement container does not become healthy.
readonly SERVICE="app"
readonly CONTAINER="drivercalc-server-staging"
readonly HEALTH_TIMEOUT="${DRIVERCALC_HEALTH_TIMEOUT:-120}"

usage() {
  echo "Usage: $0 ghcr.io/boogeyman11588/drivercalc:server-sha-<commit>" >&2
  echo "   or: $0 ghcr.io/boogeyman11588/drivercalc@sha256:<digest>" >&2
}

if [[ $# -ne 1 ]]; then
  usage
  exit 2
fi

target_image="$1"
case "$target_image" in
  ghcr.io/boogeyman11588/drivercalc:server-sha-*) ;;
  ghcr.io/boogeyman11588/drivercalc@sha256:*) ;;
  *)
    echo "Refusing mutable or unexpected image reference: $target_image" >&2
    echo "Use an immutable server-sha-* tag or sha256 digest." >&2
    exit 2
    ;;
esac

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker CLI not found." >&2
  exit 1
fi
docker compose version >/dev/null

if ! docker inspect "$CONTAINER" >/dev/null 2>&1; then
  echo "Staging container '$CONTAINER' is not running; deploy it once with docker compose first." >&2
  exit 1
fi

current_image="$(docker inspect --format '{{.Config.Image}}' "$CONTAINER")"
previous_digest="$(docker image inspect "$current_image" --format '{{if .RepoDigests}}{{index .RepoDigests 0}}{{end}}')"
if [[ -z "$previous_digest" || "$previous_digest" != *@sha256:* ]]; then
  echo "Cannot identify the current image's immutable digest; refusing deployment." >&2
  exit 1
fi

wait_for_health() {
  local container_id="$1"
  local elapsed=0
  local status="starting"

  while (( elapsed < HEALTH_TIMEOUT )); do
    status="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}missing{{end}}' "$container_id" 2>/dev/null || echo missing)"
    case "$status" in
      healthy) return 0 ;;
      unhealthy|missing)
        echo "Container health status: $status" >&2
        return 1
        ;;
    esac
    sleep 3
    elapsed=$((elapsed + 3))
  done

  echo "Health check timed out after ${HEALTH_TIMEOUT}s (last status: $status)." >&2
  return 1
}

echo "Current image digest: $previous_digest"
echo "Pulling target image: $target_image"
DRIVERCALC_IMAGE="$target_image" docker compose pull "$SERVICE"

echo "Starting target image..."
DRIVERCALC_IMAGE="$target_image" docker compose up -d --no-deps "$SERVICE"
new_container="$(docker compose ps -q "$SERVICE")"

if [[ -n "$new_container" ]] && wait_for_health "$new_container"; then
  echo "Deployment healthy: $target_image"
  exit 0
fi

echo "Deployment failed health verification; restoring $previous_digest" >&2
docker image inspect "$previous_digest" >/dev/null 2>&1 || docker pull "$previous_digest"
DRIVERCALC_IMAGE="$previous_digest" docker compose up -d --no-deps "$SERVICE"
rollback_container="$(docker compose ps -q "$SERVICE")"

if [[ -n "$rollback_container" ]] && wait_for_health "$rollback_container"; then
  echo "Rollback succeeded. Previous image is healthy: $previous_digest" >&2
  exit 1
fi

echo "CRITICAL: rollback container did not become healthy. Inspect: docker compose logs $SERVICE" >&2
exit 2
