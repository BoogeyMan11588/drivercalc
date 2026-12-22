# Self-hosted network access test

This is an isolated deployment test for checking whether a work network can reach DriverCalc through Tailscale. It does not replace or modify the GitHub Pages deployment.

## Target host

- MINISFORUM NAB6 Lite
- Windows 11 Pro
- Docker Desktop using the WSL2 backend
- Tailscale installed and connected on the Windows host

The current Dockerfile builds a static Next.js export and serves it with Nginx. This test does not validate a future Next.js server runtime, Clerk authentication, or Supabase connectivity.

## Build and run on the NAB6

Open PowerShell in the repository root:

```powershell
docker build -t drivercalc-network-test .
docker run -d --name drivercalc-network-test --restart unless-stopped -p 127.0.0.1:3080:80 drivercalc-network-test
```

The published port is bound to the Windows host loopback interface only. Do not change it to `0.0.0.0` or expose it through router port forwarding.

Verify the container and health endpoint:

```powershell
docker ps --filter "name=drivercalc-network-test"
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:3080/healthz
```

The health response body should be `ok`.

## Publish privately with Tailscale Serve

In PowerShell on the NAB6, with Tailscale connected:

```powershell
tailscale serve --bg http://127.0.0.1:3080
tailscale serve status
```

Use the HTTPS URL reported by `tailscale serve status` from a second device with Tailscale connected. Do not enable Funnel or configure router port forwarding.

If this host already serves other applications through Tailscale Serve, inspect the current configuration before changing or resetting it. A global Serve reset can affect other services.

## Work-network verification

From the work computer:

1. Connect Tailscale using the approved client and account.
2. Open the HTTPS URL reported by the NAB6's Tailscale Serve status.
3. Confirm the DriverCalc page renders and browser JavaScript hydrates.
4. Open `/network-test`.
5. Confirm the health check reports **Reachable** and records a response time.
6. Record the result and any browser/network error. Do not include authentication tokens or private device details in shared logs.

## What this test verifies

- HTTPS page delivery through the private Tailscale Serve URL.
- Browser JavaScript hydration and page rendering.
- A same-origin request to `/healthz`.
- Response time and server response timestamp.

The health endpoint is served by Nginx in the test container. This verifies the private HTTP path and static container reachability only. It does not test a future Next.js API, authentication, database connectivity, shared persistence, or workspace isolation.

## Stop the test

Stop and remove the container:

```powershell
docker rm -f drivercalc-network-test
```

If this test was the only Tailscale Serve handler on the host, remove its Serve configuration with:

```powershell
tailscale serve reset
```

Do not use the reset command if other applications on the host depend on existing Serve configuration.
