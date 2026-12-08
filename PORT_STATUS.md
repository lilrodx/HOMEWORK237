# HomeWork237 — port status (2026-12-08, after the user created the accounts)

## What is built and verified

Portable app in `~/workspace/homework237-port/` (388 KB excluding node_modules):

- `server/index.js` (580 lines) — Express API covering all 29 original actions:
  register/login/me, profile + ratings, jobs + houses (create/edit/status),
  applications (apply/accept/reject/withdraw), saved, messages, contact form,
  founder admin overview, stats, `/health`. Ownership checks everywhere;
  delete cascades preserved (deleting a post removes its applications,
  ratings, saved copies, listing messages and photo).
- `server/db.js` — Postgres pool (Supabase) + photo storage (Supabase Storage
  bucket `listing-photos`; local `uploads/` fallback for dev only).
- `server/seed.js` — SAMPLE jobs/houses + sample accounts (password `sample123`).
- `public/` — full single-page app (1,838 lines): landing page with founder
  story, auth (email + password; Google/Facebook honestly marked "not yet"),
  role choice, three dashboards with Home/Profile/Messages/Menu, search +
  Ask HomeWork helper (labelled a simple helper, not a real AI), posting with
  gallery photos, Available → Reserved → Taken, Requirements & Conditions,
  ratings, delete-with-confirmation everywhere, founder admin with CSV/JSON
  download, light/dark themes, correct two-hands logo (`logo.webp`).
- `db/schema.sql`, `render.yaml`, `.env.example`, `README.md` (deploy steps).

## Verification (local, 2026-12-08)

- `npm test` (test/e2e.js): **43 checks passed, 0 failed** — boots the real
  server and tests register/login, posting with photos, search, save, apply,
  accept, rate, messages, delete rules (403s), taken-listing hiding, photo
  removal, delete cascades, admin gating, contact form, and static serving.
- Two real bugs found and fixed by the tests: ambiguous `city` column in
  search SQL, and pg-mem caching `gen_random_uuid()` (test-only fix).
- `npm run seed` works. Static assets all serve 200 (`/`, `/app.js`,
  `/styles.css`, `/logo.webp`, `/health`, `/api/stats`).

## Verification limits (be honest)

- Local Postgres could NOT be installed: `apt-get update` hung on the Debian
  mirror for 7+ minutes and was killed. Tests ran against pg-mem (in-memory
  Postgres emulation) instead. A real-Postgres smoke test on Supabase is
  still needed once the credentials below exist.
- No live-browser render check was possible from this subagent; the parent
  should have the user open the Render URL once it is live.

## What is blocked — exactly what is needed from the user

1. **Supabase credentials** (user created project `homework237` with
   marcrodneyxx@gmail.com). Needed, via the secure flow — never in plain
   chat: Supabase project URL, anon key, service-role key, and the Postgres
   connection string (`DATABASE_URL`, pooled, port 6543). Without these I
   cannot create the tables/bucket or deploy.
2. **Render service**: the code must be pushed to the GitHub repo first
   (separate agent's job — not done here), then a free Web Service created
   from that repo on Render (or a Render API key / deploy hook shared
   securely). I have no access to the user's Render account.
3. **Domain**: not bought — needs the user's pick and approval (~$10–15/year).
4. **Later, not in this port**: Google sign-in (Google Cloud OAuth client),
   MTN/Orange Money payments (aggregator agreement).

## Next steps in order

1. User pastes the Supabase values through the secure flow.
2. Push this `homework237-port/` code to https://github.com/lilrodx/HOMEWORK237
   (replacing the static showcase copy, keeping the README honest).
3. Create the Render Web Service from the repo with the env vars in
   `.env.example`; run `db/schema.sql` in Supabase; create the
   `listing-photos` bucket.
4. Smoke-test the Render `*.onrender.com` URL end-to-end (register → post →
   apply → message → delete → admin), then share it as the showcase link.
