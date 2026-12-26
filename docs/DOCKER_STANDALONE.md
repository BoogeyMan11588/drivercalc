# DriverCalc standalone server container

The repository publishes two separate container variants:

- `ghcr.io/boogeyman11588/drivercalc:main` — existing static Nginx export.
- `ghcr.io/boogeyman11588/drivercalc:server-main` — Next.js standalone Node server.

The GitHub Pages workflow remains a static export and is not changed by the server image.

## Run the standalone image for staging

Authenticate to GHCR on the host, then pull and run:

```bash
docker pull ghcr.io/boogeyman11588/drivercalc:server-main

docker run -d \
  --name drivercalc-server-staging \
  --restart unless-stopped \
  -p 127.0.0.1:3001:3000 \
  ghcr.io/boogeyman11588/drivercalc:server-main
```

The existing static staging container can remain on port 3000. The standalone server uses host port 3001 so both variants can be compared without downtime.

Check the container:

```bash
docker ps --filter name=drivercalc-server-staging
docker inspect --format='{{.State.Health.Status}}' drivercalc-server-staging
curl -I http://127.0.0.1:3001
```

## Configuration and security

The image receives only the existing public build-time configuration:

- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN`

These values are client-visible by design. Do not add Clerk secret keys, Supabase service-role keys, database passwords, or other server-only credentials as Docker build arguments. Server-only credentials will be added as runtime environment variables in the later authentication/database work.

This PR establishes a Node-based Next.js runtime and a separate GHCR tag. It does not yet implement server-side Clerk enforcement, Supabase ownership/RLS, persistent storage, or production deployment. Keep Tailscale Serve private and do not enable Funnel.
