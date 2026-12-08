# HomeWork237 — port status (2026-12-08, after the user created the accounts)

## Dashboard in a new tab after sign-up + Ask HomeWork now works (2026-12-08)

Two changes the user asked for on a voice call, after the messaging demo:

**1. Dashboard in a new tab after creating an account.** Before, sign-up
replaced the landing page in the same tab. Now the register handler opens
the dashboard tab synchronously on submit (`window.open('about:blank',
'_blank')`, before the API call, so the browser does not block it as a
popup), then after `afterAuth()` succeeds it navigates that tab to
`/?dashboard=1` and the original tab goes back to the landing view with
the toast "Your dashboard opened in a new tab — this page stays here."
If the browser blocks the new tab, it falls back to the old same-tab
role-choice view and says so. On load, `init()` honours `?dashboard=1`:
after the saved token restores the user, a seeker sees the role-choice
view (Find Work / Find a Home) and an employer/landlord goes straight to
their dashboard home. Login is unchanged — it still opens the dashboard
in the same tab. The role-choice step is kept in the new tab.

**2. Ask HomeWork actually works.** Before, "ASK HOMEWORK" was only a
static hint box saying the search filters the feed — there was no input,
no endpoint, no helper, which is why the user said it was not working.
Now there is a real box on the seeker Home tab (input + ASK button +
answer area + results), labelled honestly "SMART HELPER — SEARCHES LIVE
LISTINGS", and a new server endpoint `POST /api/ask` (logged-in users
only). It normalises the question, translates common French and Pidgin
words to the English terms used in listings (plombier → plumber,
chauffeur → driver, maison → house, chambre → room, cuisinier → cook,
maçon → bricklayer, salaire → pay; Pidgin wok → job, haus → house,
plomba → plumber, draiva → driver, kuk → cook), searches the live jobs
and houses in the database, and answers in plain language from those
real listings only: what was found, fair-price guidance from the actual
listed pay/rent (range + middle amount, never invented numbers), and a
scam warning on every answer (never pay before seeing the job/house,
never pay an agent fee upfront). A place name alone cannot match
everything in that town — if the question has a job/house word, a
listing must match that word. If nothing matches it says so honestly
and suggests widening the search. It never invents listings. The client
renders the answer and the matching listings as clickable cards that
open the listing detail, and shows a plain error message if the call
fails. No external AI, no API keys, no paid services, no new
dependencies. Founder / About section untouched (still text-only,
waiting for his picture); logo, favicon/og tags, portfolio link, hero
layout, animations, themes and all existing features intact.
- Tests: `npm test` **58 passed, 0 failed** (was 49; +9 new checks:
  Ask needs login, empty question rejected, English + French + house
  matches, honest no-match, real pay quoted, Ask box + `?dashboard=1`
  markers in the served page/JS). One scoring bug was caught by the
  tests and fixed: "astronaut in Douala" first matched everything
  because of "Douala" alone.
- Local serve verified: Ask returned the live test job for "plumber in
  Douala", "plombier à Douala" and Pidgin "I need plomba wok for
  Douala", all quoting the real 50,000 FCFA pay, and honestly found
  nothing for "astronaut in Douala".

## Hero rebuilt horizontal, text no longer squeezed (2026-12-08)

The user asked for the first page to be horizontal — text and picture side
by side, text not squeezed — and for more pictures on the landing page.
Root cause: the whole page was capped at `main { max-width: 768px }`, so
at desktop widths the hero's 1.2fr/0.8fr split left the text column only
~400px wide. Fixed: main is now 1120px wide; the hero splits 1fr/1fr with
a 2.5rem gap (3.5rem at ≥960px), photo 420px tall, H1 3rem at ≥960px.
Mobile still stacks cleanly (text above, photo below, full width).
Also added a wide photo banner before How it works — two builders
studying plans (`builders-plans.jpg`, Pexels, Emmanuel Codden, free
licence, no attribution needed) — and a "DOUALA · CAMEROON" chip on the
hero photo. Founder / About section still left empty on purpose, waiting
for the picture he will send himself. No credit line on the page; sources
are recorded in `IMAGE_SOURCES.md` only.

## User's own photos replace the Wikimedia photos (2026-12-08)

The user sent three of his own photos and said "Add these and more if
possible that really captivate the eye", and that he did not want the
previous Wikimedia photos. The landing page now uses his three photos
plus three CC0 extras (no attribution needed anywhere, no credit line
on the page):

- **Hero:** his aerial photo of a Cameroon town
  (`cameroon-city-aerial.jpg`).
- **Find Work card:** a carpenter's workshop (CC0, StockSnap / James
  Frid, `carpenter-workshop.jpg`).
- **Find a Home card:** his keyboard photo — red "real estate" key
  and Cameroon flag key (`real-estate-cameroon.jpg`).
- **Photo strip:** his Cameroon market photo, a modern apartment
  building (CC0, Flickr / DennisM2) and a bright modern living room
  (CC0, Rawpixel).
- **Founder / About section:** left empty on purpose — he said he is
  looking for a picture for that space himself, so nothing goes there
  until he sends it. (His market photo was briefly placed there and
  was removed again for this reason.)
- **Added later at his request ("add new ones to complement the ones I
  sent"):** two more CC0 photos in the photo strip — a tailor sewing at
  his machine (`tailor-sewing.jpg`, Rawpixel CC0) and colourful African
  crafts at a Kampala market stall (`kampala-crafts.jpg`, WordPress
  Photos / Fanny Nyayic, CC0). The strip now has 5 photos.
- The five old Wikimedia photos were removed from `public/images/`
  locally; they still exist in the GitHub repo history and should be
  deleted from the repo HEAD too (browser delete). Sources and licences
  are recorded in `IMAGE_SOURCES.md` (repo only, not on the page).
  Local tests: 49 passed, 0 failed; all six new images serve 200
  locally; zero Wikimedia references in the served HTML.

## Landing page rebuilt to match the prototype (2026-12-08)

The user said the live site looked too empty — even the landing page was
"just text, text, text", with no pictures and no visible animations. The
prototype (Muse artifact `homework237`) was inspected twice (inspections
`51256161-...` and `41089e15-...`, both confirmed). The landing page now
follows the prototype's exact section order and copy:

- **Hero:** eyebrow "Douala · Yaoundé · All of Cameroon", H1 "Find work.
  Find a home. Without being cheated.", the prototype's scam/price
  paragraph, "Find work" / "Find a home" buttons, and live stats
  "Jobs open / Houses open / Members". Hero photo is a real Douala
  street photograph (Wikimedia Commons, "Douala traffic") — the
  prototype's own `douala.jpg` could not be copied out of the artifact,
  so a different real Douala photo is used instead.
- **"Fresh on HomeWork237":** Jobs/Houses pill tabs with the prototype's
  honest empty states ("No jobs posted yet — be the first employer to
  post one." / "No houses listed yet — …", with "Create an employer /
  landlord account" buttons). When listings exist, the newest 6 render
  as photo-first cards (title, status pill, company/type, location ·
  time-ago, FCFA pill); tapping one asks the visitor to create an
  account. Nothing is invented — with 0 jobs / 0 houses the empty
  state shows, as in the prototype.
- **Problem / Answer:** two columns, exact prototype copy — "The
  problem we are solving" (3 bullets) vs the solid-green "How
  HomeWork237 answers" panel (3 bullets).
- **Founder:** photo left, "Built by a student who lives this
  problem", the exact quote ("…so no young person gets cheated out of
  a job or a home."), bio and the three chips (Marc Rodney / Saint
  Louis University Institute / Year One · Software Engineering). The
  photo is a real captured photo of a worker at work (Wikimedia
  Commons); the prototype's shopkeeper photo could not be copied out
  of the artifact. No portrait of Marc Rodney appears, as in the
  prototype, and "LIL ROD X" is not used in the founder copy.
- **How it works:** the prototype's 3 numbered steps (yellow circles)
  plus the centred "Create your free account" button.
- **Contact us:** the prototype's intro and field placeholders
  ("e.g. Acha Divine", "you@example.com", "How can we help?"). The
  "Built by Marc Rodney — see Marc Rodney's portfolio" link the user
  asked for on the live site is kept (it is not in the prototype).
- **Footer:** the prototype tagline ("Find work · Find home ·
  Cameroon. Built by Marc Rodney at Saint Louis University
  Institute.") plus the flag stripe. No photo-credit line on the page
  (removed 2026-12-08 at the user's request — sources and licences are
  recorded in `IMAGE_SOURCES.md` in the repo root instead).

**Deliberate additions (not in the prototype — the prototype has no
bubbles, no scroll reveals and no hover motion; its only animation is a
single 0.6s rise on the hero):** floating green/red/yellow bubbles in
the hero, IntersectionObserver scroll reveals on every section (the
old load-once animation had already finished for below-fold sections,
which is why nothing looked like it moved), hover lift on the photo
cards and How-it-works cards, a "What are you looking for?" photo-card
pair (Find Work / Find a Home), and a "Douala, Cameroon" real-photo
strip (Bonabéri, road worker, Yaoundé neighbourhoods). All photos are
real captured photographs from Wikimedia Commons — no AI images. The
five photos are hosted locally under `public/images/` and referenced
from the page as `/images/...` (no hotlinks, so the page loads faster;
sources and licences are recorded in `IMAGE_SOURCES.md`).
- Tests: `npm test` still **49 checks, 0 failed**; local serve
  verified (200, all prototype markers present, old landing copy gone).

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
