# HomeWork237 — portable build (Render + Supabase)

Find work and find a home in Cameroon, in one place, at a fair price, without
being cheated. Built by a young developer. Pilot city: Douala.

This is the portable port of the HomeWork237 app that lived in Muse. It is a
single Node service: an Express JSON API + a static single-page frontend.
It runs on **Render (free web service)** with **Supabase Free** for Postgres
and photo storage.

## What it does

- Landing page (Home / About / Contact) with the story of a young developer and live stats
- Sign-up / login with email + password, three roles: seeker, employer, landlord
  (Google and Facebook sign-in are not available yet — the sign-up screen says so)
- Three dashboards, each with Home / Profile / Messages / Menu tabs
- Search + "Ask HomeWork" helper (simple keyword helper in English, French and
  Pidgin — labelled honestly in the app, not a real AI model)
- Employers post jobs and landlords post houses, with photos from the gallery
- Available → Reserved → Taken, with taken listings hidden from the feed
- Requirements & Conditions on every listing (ID card and clean-record checks)
- Applications, ratings/reviews, saved listings, messages
- Delete anything posted or sent by mistake (with confirmation first)
- Owner admin (owner email is set in the server config, never shown on the site), with CSV/JSON download
- Light and dark themes, Cameroon colours used sparingly

## Run it locally

```bash
npm install
cp .env.example .env   # then fill in your Supabase values
npm run seed           # optional: a few clearly-labelled SAMPLE listings
npm start              # serves the app on http://localhost:10000
```

## Deploy to Render + Supabase (free tiers)

1. **Supabase** (the user creates this): create a free project called
   `homework237` at supabase.com. In the Supabase SQL editor, run
   `db/schema.sql`. In Storage, create a public bucket called
   `listing-photos`. Copy the project URL, anon key and service-role key.
2. **Render** (the user creates this): sign in with GitHub, create a new
   Web Service from this repo, using `render.yaml` (or set the build command
   to `npm install` and the start command to `npm start`).
3. **Environment variables on Render** (from `.env.example`):
   `DATABASE_URL` (Supabase pooled connection string, port 6543),
   `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
   `SUPABASE_STORAGE_BUCKET=listing-photos`, `JWT_SECRET` (Render can
   generate one), `OWNER_EMAIL` (the owner email, set in Render — never shown on the site), `APP_URL` (the
   Render URL, e.g. `https://homework237.onrender.com`).
4. Open the Render URL and smoke-test: register → post a job with a photo →
   apply → message → delete the post → open the admin view as the owner.

**Free-tier notes:** Render free sleeps after 15 minutes idle (first visit
takes about a minute to wake). Supabase Free pauses after 1 week of
inactivity. Photos need the Supabase keys — without them, uploads fall back
to a local `uploads/` folder, which does not survive on Render's free disk,
so set the Supabase keys before sharing the link.

## What is NOT in this build yet

- Google/Facebook sign-in (needs a Google Cloud OAuth client — free, but it
  needs the owner's Google account)
- In-app payments: removed by the owner's decision (2026-12-08) — listings only offer Apply and Send Message.
- A custom domain (about $10–15/year, only with the owner's say-so)

## Files

- `server/index.js` — the API (all 29 actions from the original app)
- `server/db.js` — Postgres pool + photo storage (Supabase or local fallback)
- `server/seed.js` — SAMPLE listings for the showcase
- `db/schema.sql` — Postgres schema (same file to run in Supabase)
- `public/` — the frontend (index.html, styles.css, app.js, logo.webp)
- `render.yaml` — Render blueprint (web service only; the database is Supabase)
