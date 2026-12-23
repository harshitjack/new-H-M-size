# FitMatch

FitMatch is a mobile-friendly size finder for T-shirts and tops. Shoppers can compare a size they already wear or enter chest and waist measurements. The first version includes Zara, H&M, Uniqlo, Mango, and Westside.

> **Sample data:** The included size ranges are invented demonstration values, not verified brand size charts. The app marks them as SAMPLE and does not present them as official brand guidance. Replace them with verified charts before relying on recommendations.

## Run locally

1. Install Node.js 20.9 or newer.
2. Install packages: `npm install`
3. Start the website: `npm run dev`
4. Open [http://localhost:3000](http://localhost:3000).

Check the app with `npm run lint` and `npm run build`.

## Add Supabase and use the admin page

1. Create a Supabase project.
2. Open the Supabase SQL editor and run [`supabase/schema.sql`](./supabase/schema.sql).
3. Copy `.env.example` to `.env.local`.
4. Fill in `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `FITMATCH_ADMIN_PASSWORD`.
5. Set `FITMATCH_ADMIN_SESSION_SECRET` to a private, random value with at least 32 characters. Keep `.env.local` private; never commit it or expose the service role key in browser code.
6. Restart the dev server and open [http://localhost:3000/admin](http://localhost:3000/admin).

The admin page lets you add, edit, and delete brands and size-chart rows, or import a CSV. A CSV needs these headers:

```csv
brand,category,gender,size,chest_min,chest_max,waist_min,waist_max,source_link,last_updated
```

Use `T-shirts` or `Tops` for category, `men` or `women` for gender, and centimetres for measurements. Leave unavailable values blank; the shopper flow will not recommend from a chart missing required measurements. Download a sample CSV from the admin page.

When Supabase is configured, its charts replace the built-in sample charts in the shopper flow. If a target brand or category has no complete chart, FitMatch explains that it cannot make a recommendation rather than guessing.

## Privacy

Shoppers do not need an account. Body measurements are used in the page and are not sent to Supabase. Optional fit feedback is stored in the browser's local storage; use **Your data → Delete saved feedback** to remove it. The admin service role key is used only in server-side API routes.

## Deploy

Deploy the Next.js project to Vercel, add the same environment variables in the Vercel project settings, and run the Supabase schema in the production Supabase project. Never add secret values to `NEXT_PUBLIC_*` variables.
