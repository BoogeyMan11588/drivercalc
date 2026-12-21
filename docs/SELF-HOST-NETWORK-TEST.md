# Self-hosted network access test

This is a temporary, isolated deployment path for checking whether a work network can reach DriverCalc through Tailscale. It does not change the existing GitHub Pages deployment.

## Build and run on the ZimaBlade

From a clone of this branch:

```bash
docker build -t drivercalc-network-test .
docker run -d --name drivercalc-network-test --restart unless-stopped -p 127.0.0.1:3080:80 drivercalc-network-test
```

The container binds only to the ZimaBlade's loopback interface. It is not exposed directly to the LAN or public internet.

## Publish privately with Tailscale Serve

With Tailscale installed and connected on the ZimaBlade:

```bash
sudo tailscale serve --bg http://127.0.0.1:3080
sudo tailscale serve status
```

Use the HTTPS URL reported by `tailscale serve status` from the work computer, with Tailscale connected on both devices. Do not configure Funnel or router port forwarding.

To stop the private proxy:

```bash
sudo tailscale serve reset
```

To stop the test container:

```bash
docker rm -f drivercalc-network-test
```

## What the page tests

- HTTPS page delivery through the private Tailscale Serve URL.
- Browser JavaScript hydration and page rendering.
- A same-origin HTTP request to `/healthz`.
- Response time and server response timestamp.

The health endpoint is served by Nginx in the test container. This validates the private HTTP path and container reachability; it is not a test of a future Next.js API or Supabase connectivity.
