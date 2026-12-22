# Supabase map development setup

This guide prepares an isolated Supabase project for the DriverCalc map prototype. It does not add Clerk, user tables, workspace membership, or production authentication.

## 1. Create a development project

1. Sign in to [Supabase](https://supabase.com/).
2. Create a new project named `drivercalc-map-dev`.
3. Choose a strong database password and save it in a password manager.
4. Use a development project only. Do not connect production or operational data.
5. Wait for the database to finish provisioning.

## 2. Apply the map schema

1. Open the project dashboard and select **SQL Editor**.
2. Open `supabase/migrations/202612220001_map_foundation.sql` from this repository.
3. Paste the complete SQL into a new query and run it.
4. In **Table Editor**, verify these tables exist:
   - `facilities`
   - `map_areas`
   - `map_markers`
5. Confirm Row Level Security is enabled on all three tables.

The schema stores area outlines as GeoJSON Polygon/MultiPolygon and point markers as GeoJSON Point. GeoJSON coordinates use [longitude, latitude]. There are no nested areas or sub-area relationships.

## 3. Temporary development access warning

The migration installs temporary RLS policies that allow anonymous and authenticated users to create, read, update, and delete map records. This is intentionally limited to an isolated development project so the map can be tested before Clerk.

**Anyone who obtains the project's URL and publishable key can use these temporary permissions.** Use dummy/test locations only. Do not store employee, customer, movement, or other operational information. Never put a Supabase secret/service-role key in browser code, a `NEXT_PUBLIC_*` variable, GitHub, or a chat.

These temporary policies must be replaced with workspace-scoped policies before production use or before Clerk is enabled.

## 4. Get the client connection values

In **Project Settings → API** (or the project's API keys page), copy:

- Project URL
- Publishable key (the key intended for browser clients)

Do not copy or use the secret/service-role key for the browser integration.

The application will use these environment variables when the client integration is added:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

Keep real values in local ignored environment files and the deployment environment. Do not commit them.

## 5. Verify database access

After the schema is applied, use the Supabase Table Editor to create one test facility. Then add a test area with GeoJSON similar to:

```json
{
  "type": "Polygon",
  "coordinates": [[
    [-76.60, 39.27],
    [-76.59, 39.27],
    [-76.59, 39.28],
    [-76.60, 39.28],
    [-76.60, 39.27]
  ]]
}
```

The example is only sample geometry, not a surveyed or navigational boundary.

## 6. Before production

- Remove the temporary anonymous CRUD policies.
- Add Clerk identity and workspace ownership.
- Replace the development policies with workspace-scoped RLS policies.
- Verify cross-workspace reads and writes are denied.
- Review and migrate any test data deliberately.

Do not use this development schema as a production security configuration.
