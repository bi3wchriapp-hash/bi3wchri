# بيع و شري · Bi3 w Chri

A classifieds marketplace for Mauritania: cars, real estate, phones, livestock, jobs and services, priced in MRU.
The app is in Arabic (right-to-left), French and English, works on phones and computers, and can be installed on a phone's home screen.

## What it does

- Browse ads by category, city and neighbourhood; search, filter by price, sort
- Category details: year, mileage, fuel and gearbox for cars; sale/rent, rooms and size for property; new/used for goods
- Post an ad with up to 5 photos; edit or delete your own ads
- Sign up with your phone number and an SMS code
- Contact sellers by in-app chat, WhatsApp or phone call
- Favourites, "all ads from this seller", report an ad (3 reports hide it until you review it)

## Run it on your computer

```bash
npm install
npm run dev
```

Without Supabase keys the app runs in **preview mode**: your ads stay in your browser, 14 demo ads are shown, and chat is off.

## Connect Supabase (the live database)

1. Create a project at [supabase.com](https://supabase.com). A region close to Mauritania (for example Frankfurt or Paris) keeps it fast.
2. In the dashboard, open **SQL Editor > New query**, paste all of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
   This creates the tables, the security rules, the photo storage and live updates. It is safe to run again after an update.
3. Turn on phone sign-in: **Authentication > Sign In / Providers > Phone**. Pick an SMS provider (for example Twilio) and paste its keys.
   While testing, add **test phone numbers** with a fixed code there, so no real SMS is sent.
4. Copy `.env.example` to `.env.local` and fill in the project URL and the anon (public) key from **Project Settings > API**.
5. Run `npm run dev` again. The status line under the title now says the ads are live.

## Put it online

The site runs on **Cloudflare Workers** (free). The repo's `wrangler.jsonc` tells Cloudflare to serve the built `dist/` folder.
In the Worker's **Settings › Build**: build command `npm run build`, deploy command `npx wrangler deploy`, and build variables
`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Every push to `main` deploys automatically.

**Ad translation.** `worker/index.js` answers `/api/translate?id=<ad>&to=<lang>`: it reads the ad from Supabase,
guesses its language (`src/langdetect.js`) and translates the title and description with Cloudflare Workers AI
(`@cf/meta/m2m100-1.2b`, free daily amount on the free plan). Each translation is kept in Cloudflare's cache, so an ad
is translated once per language and version. If anything fails, the app shows the ad exactly as written.

Other static hosts work too:

With Vercel, Netlify or Cloudflare Pages:

- Build command: `npm run build`
- Output folder: `dist`
- Environment variables: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`

Then add your site's address in Supabase under **Authentication > URL Configuration**.

## Moderation

Reports are in the `reports` table (only visible to you in the dashboard). An ad reported by 3 different people gets
`status = 'hidden'`. To put it back, set `status` to `active` and `report_count` to `0` in the `ads` table.
Ads expire 60 days after posting (`expires_at`).

## Project layout

| Path | What it is |
| --- | --- |
| `index.html` | Page structure and dialogs |
| `src/style.css` | Design (dark, photo-first) |
| `src/data.js` | Categories, cities, extra fields, Arabic, French and English texts, demo ads |
| `src/main.js` | App logic |
| `src/backend/supabase.js` | Live data: sign-in, ads, photos, chat, reports |
| `src/backend/local.js` | Preview data kept in the browser |
| `supabase/schema.sql` | Database tables and security rules |
| `prototype/` | The original single-file prototype |
