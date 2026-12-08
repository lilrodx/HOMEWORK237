# HomeWork237 — port status (2026-12-08, after the user created the accounts)

## Home / Messages / Profile rebuilt to match the prototype (2026-12-08)

The user said the live Home, Messages and Profile pages "didn't come out
like the prototype". The prototype (Muse artifact `homework237`) was
inspected and the port was rebuilt page-by-page against it:

- **Home is role-specific now.** Seeker: search (filters instantly as you
  type) + Ask HomeWork hint box + Jobs/Houses pills + feed + My
  applications below the feed. Employer: Post a new job + Jobs you posted
  (status controls, Edit/Delete) + Applications received. Landlord: List a
  new house + Houses you listed with availability. Employer/landlord Home
  has **no public browse feed** — that was the main visible difference.
- **Messages is a conversation list + thread now** (avatar, name, last
  message, time-ago; tap to open green/sand bubbles with a reply
  composer; delete your own messages). The old flat list and the
  "paste a user ID" form are gone. Conversations start from a listing
  or an application, as in the prototype. No call button — the prototype
  has none either.
- **Profile matches the prototype**: photo header (name in caps, role ·
  city · member since, email/phone, ID badge), edit form (name, phone,
  town select, About me, ID-card checkbox, Save profile), My ratings &
  reviews (with job titles), Saved listings with a red Remove button.
  The old ratings bug is fixed — the page was reading the wrong field
  names, so it always said "No ratings yet".
- **Profile picture upload (new, at the user's request — the prototype
  has only an initial-letter avatar):** pick a photo from the gallery on
  the Profile tab; it is stored in the `listing-photos` bucket, shown on
  Profile, on public profiles, in listing details and in Messages, with
  the initial-letter circle as the fallback. Remove-photo is supported.
  A Skills field was also added (comma-separated, shown as chips) — the
  prototype has no dedicated skills field, only a bio placeholder.
- **Listing detail matches the prototype:** photo first, Check-profile
  button, Requirements & Conditions in a green-bordered box with
  ID-required / clean-record chips, inline Apply (message box) and
  Message boxes instead of pop-up prompts. Jobs carry a company name;
  houses carry a type; both are set on the post form.
- Tests: `npm test` now **49 checks, 0 failed** (was 43), including
  avatar upload, skills/ID badge, company/flags/house-type, message
  avatars and application seeker details.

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
