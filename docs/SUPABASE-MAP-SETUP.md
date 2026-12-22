# Supabase map development setup

This guide prepares an isolated Supabase project for the DriverCalc map prototype. It does not add Clerk, user tables, workspace membership, or production authentication.

## 1. Create a development project

1. Sign in to [Supabase](https://supabase.com/).
2. Create a project named `drivercalc-map-dev` (or use the development project already created for this work).
3. Use a development project only. Do not connect production or operational data.

## 2. Apply the map schema

1. Open the project dashboard and select **SQL Editor**.
2. Open `supabase/migrations/202612220001_map_foundation.sql` from this repository.
3. Paste the complete SQL into a new query and run it.
4. Run `supabase/migrations/202612220002_facility_map_details.sql` to add facility descriptions, the optional outer-boundary GeoJSON, and the shared default-facility flag.
5. Run `supabase/migrations/202612220002_map_categories.sql` to add facility-specific area and pin categories.
5. In **Table Editor**, verify these tables exist:
   - `facilities`
   - `map_areas`
   - `map_markers`
   - `map_categories`
6. Confirm Row Level Security is enabled on all four tables.

The schema stores area outlines as GeoJSON Polygon/MultiPolygon and point markers as GeoJSON Point. The map category manager is available at `/map/categories`; categories are facility-specific and include a name, color, and enable/disable control. GeoJSON coordinates use [longitude, latitude]. There are no nested areas or sub-area relationships.

## 3. Temporary development access warning

The migration installs temporary RLS policies that allow anonymous and authenticated users to create, read, update, and delete map records. This is intentionally limited to an isolated development project so the map can be tested before Clerk.

**Anyone who obtains the project's URL and publishable key can use these temporary permissions.** Use dummy/test locations only. Do not store employee, customer, movement, or other operational information. Never put a Supabase secret/service-role key in browser code, a `NEXT_PUBLIC_*` variable, GitHub, or a chat.

These temporary policies must be replaced with workspace-scoped policies before production use or before Clerk is enabled.

## 4. Configure DriverCalc locally

In Supabase **Project Settings → API**, copy:

- Project URL
- Publishable key

Do not use the secret/service-role key.

At the repository root, create a local `.env.local` file using `.env.example` as the template:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN=YOUR_MAPBOX_PUBLIC_TOKEN
```

Replace the Supabase placeholders with values from your development project. Create a Mapbox public access token for map tiles and address search; restrict it to your app's local and deployed URLs. The token is designed for browser use, but should still have URL restrictions. Keep `.env.local` on your machine; it is ignored by Git. Restart the Next.js development server after changing environment variables.

The Facility Map is available from the main navigation at `/map`. It uses the Supabase Data API for facility records and Mapbox GL JS for the map, basemaps, geocoding, and facility boundary drawing. Facility preferences currently use browser-local storage until per-user preferences are introduced with authentication.

The application connection helper is in `lib/supabase/client.ts`. It uses the Supabase Data API with the publishable key and includes a read-only connection check against `facilities`. It does not use a service-role key or bypass RLS.

## 5. Verify the application connection

Start DriverCalc locally and open `/supabase-test`. Select **Test Supabase connection**. The page calls `checkSupabaseConnection()` and displays the result. A successful check confirms the Data API is reachable and the current public role can read `facilities`; it does not yet test inserts, updates, or deletes. This is a temporary development utility and should be removed or restricted before production deployment.

## 6. Before production

- Remove the temporary anonymous CRUD policies.
- Add Clerk identity and workspace ownership.
- Replace the development policies with workspace-scoped RLS policies.
- Verify cross-workspace reads and writes are denied.
- Review and migrate any test data deliberately.

Do not use this development schema or its temporary policies as a production security configuration.
