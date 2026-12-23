# Clerk login on GitHub Pages (testing)

This integration adds a client-side Clerk sign-in gate so the login experience can be tested before the application moves to the NAB6 server deployment.

## Important security boundary

GitHub Pages serves static files. The Clerk gate controls what the browser renders, but it does not protect downloaded JavaScript, static assets, browser-local data, or direct Supabase access. Do not put sensitive or real operational data in this preview. The existing Supabase development policies are not changed by this work.

The production deployment must use server-side authentication and restrictive Supabase Row Level Security policies.

## 1. Create the Clerk application

1. Create a Clerk application in the Clerk Dashboard.
2. Enable the sign-in methods you want to test (email/password is a straightforward starting point).
3. Copy the **Publishable key** from the application's API keys page. Do not put a Secret key in GitHub Pages or frontend code.
4. Add the GitHub Pages origin to the Clerk application's allowed origins / redirect configuration:
   - `https://boogeyman11588.github.io`
   - Add `http://localhost:3000` if testing locally.

The project is published under the `/drivercalc` path, but the browser origin is the hostname above.

## 2. Add the publishable key to GitHub

In the repository, open **Settings → Secrets and variables → Actions → New repository secret**.

- Name: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- Value: the Clerk Publishable key

The Pages workflow injects this value at build time. Re-run the **Deploy to Pages** workflow after adding or changing it.

The publishable key is designed to be public and is embedded in the static build. Never add `CLERK_SECRET_KEY` to this workflow or to any `NEXT_PUBLIC_*` variable.

## 3. Create and restrict the owner account

1. Open the deployed GitHub Pages site and create the initial owner account through Clerk's sign-in UI.
2. Verify that the account can sign in and that the dashboard appears.
3. In the Clerk Dashboard, switch the instance to an invite-only / restricted sign-up mode so other visitors cannot freely register.
4. Keep the owner account as the only invited user for this testing phase.

Clerk's sign-in component reflects the sign-up settings configured in the Clerk Dashboard.

## 4. Test

- Signed-out visitor sees the Clerk sign-in screen.
- Successful sign-in reveals the existing dashboard.
- Refreshing the page retains the Clerk session.
- The account menu in the app navigation provides account and sign-out controls.
- Signing out returns the browser to the sign-in screen.
- The `/network-test` diagnostic route remains accessible without signing in.

## 5. Next stage

Before private operational use, move to the NAB6 server deployment, enforce authentication on the server, and replace the current permissive Supabase development policies with owner-restricted policies. This GitHub Pages gate is for UI and workflow testing only.
