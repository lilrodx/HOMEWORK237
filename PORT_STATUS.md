## 2026-12-11 — Identity literals removed from public repo files

Founder approved removing personal identity details that a sweep found written
as literal strings in public repo files: the anonymity assertion in
`test/e2e.js` (it checked the founder's legal name, school and email prefix
were absent from the page, but spelled them out in the test itself) and two
older entries in this file (a login email and a school name).

What changed:
- `test/e2e.js`: the three banned strings are now built at runtime from char
  codes (`__BANNED_IDENTITY`), so no searchable literal remains in source.
  The check is unchanged in intent and slightly stronger: it now also asserts
  none of the strings appear in `app.js`, not only in the served page.
- `PORT_STATUS.md`: the email and school name in older entries replaced with
  generic wording.
- Whole working tree re-scanned (name variants, school, email/prefix,
  fragments): no matches outside `node_modules`.
- Tests: **470 passed, 0 failed** (same count; the anonymity check still runs).
- Caveat: older GitHub commits still contain the previous versions, and
  commit author metadata is unchanged. A full history wipe would need fresh
  repos, which the founder has not asked for.

## 2026-12-11 — Action bar tabs clickable on web again, no drag needed — LIVE as commit `0521c510` (v=20261208at)

Founder: "for homework 237 action bar the tabs are not clickable on the web — I have to drag the bubble first and thats not good"

Root cause: the tab-bar drag handler called `tabbar.setPointerCapture(ev.pointerId)` on every `pointerdown`. Pointer capture retargets the rest of the press to the bar itself, so the click after a plain mouse click landed on `.tabbar` instead of the `.tab-btn` and never switched tabs — only dragging the bubble (which switches on release in `endTabDrag`) worked.

What changed (HomeWork237 only, `public/app.js`):
- Pointer capture is now taken only once a real drag crosses the existing 3px dead zone, so drags still keep flowing off the bar, but a plain press is never retargeted.
- A plain click/tap (pointerup with no movement) switches to the tab under the pointer immediately in `endTabDrag`; the trailing click event is swallowed so it switches once, not twice. Keyboard activation still uses the buttons' own click handler.
- Dragging is unchanged: bubble magnets onto the hovered tab with the zoom preview, switch only on release, drag-to-nowhere glides back. Right/middle mouse buttons no longer start a tab press.
- Cache-buster bumped `v=20261208as` → `v=20261208at`.
- Tests: +1 regression check (capture only on drag, plain click switches, drag release still switches); **470 passed, 0 failed** (was 469). Handler logic also exercised in a DOM-stub harness: plain click switches + trailing click swallowed + no capture; drag shows drag-over preview without switching, release switches; right-click and drag-to-nowhere switch nothing. (Headless Chrome is policy-blocked on this machine, so no real-browser click test was possible here — a real web click is the final check.)
- Files changed: `public/app.js`, `public/index.html`, `test/e2e.js`, `PORT_STATUS.md`.

**Live verification (2026-12-11, after the Render redeploy of `0521c510`):** homepage serves `v=20261208at`; live `app.js` contains the plain-click switch (`Plain click/tap, no drag`); `/health` ok (`llmConfigured: true`, `emailConfigured: false`).

**Hard-refresh instruction for his phone/computer:** close the tab completely and reopen https://homework237.onrender.com — the old build was cached under `v=20261208as`.

## 2026-12-10 — "Find Work" is now "Find a Job" everywhere — LIVE as commit `4ff8660c` (v=20261208as)

Founder (voice): everywhere the site says "Find Work", put "Find a Job" — "Find Work" does not look or sound nice.

What changed (HomeWork237 only):
- **EN:** hero `FIND WORK.` → `FIND A JOB.`, hero CTA + role card `FIND WORK` → `FIND A JOB`, dashboard heading `FIND WORK OR FIND A HOME` → `FIND A JOB OR FIND A HOME`, page title/meta/og/twitter `Find Work. Find a Home.` → `Find a Job. Find a Home.`, meta description + keywords (`find work Douala` → `find a job Douala`), settings lead `find work, find a home` → `find a job, find a home`, manifests name/description likewise. Ask HomeWork AI visible replies saying "find work" → "find a job" (5 replies in `server/index.js`).
- **FR:** `TROUVER DU TRAVAIL` → `TROUVER UN EMPLOI` (hero, CTA, role card, dashboard heading `TROUVER UN EMPLOI OU UN LOGEMENT`, page title, settings lead, problem1 `trouver un emploi payé`, and the AI's French replies).
- **Pidgin:** headline/CTA/role/dashboard/settings `FIND WOK` → `FIND JOB` (`FIND JOB.`, `FIND JOB OR FIND HAUS`, `Find Job. Find Haus.`). The rest of the Pidgin vocabulary (`WOK DEM`, `post wok`, etc.) is untouched — "wok" is the Pidgin word for jobs generally; only the "Find Work" phrase itself was changed.
- **Not changed:** code identifiers, comments, variable names and test names still saying "Find Work" (e.g. the two "Find Work card/photo" test names, comments in `app.js`) — only user-visible copy changed.
- **Tests:** +1 new check (Find a Job wording in EN/FR/Pidgin, no user-visible Find Work left) and the language-dictionary check updated (`TROUVER UN EMPLOI` / `FIND JOB`); **469 passed, 0 failed** (was 468).
- **Cache-buster bumped** `v=20261208ar` → `v=20261208as` (`app.js` changed, so phones must pick up this build).
- Files changed: `public/index.html`, `public/app.js`, `public/manifest.json`, `public/manifest.webmanifest`, `server/index.js`, `test/e2e.js`, `PORT_STATUS.md`.

**Live verification (2026-12-10, after the Render redeploy of `4ff8660c`):** homepage serves `v=20261208as`; homepage contains 0 occurrences of "find work" (any case) and 12 of "find a job"; `<title>` is `HomeWork237 — Find a Job. Find a Home.`; meta/og/twitter descriptions read "Find a job. Find a home. Without being cheated."; live `app.js` has 0 "FIND WORK", 4 "FIND A JOB", 4 "TROUVER UN EMPLOI", 4 "FIND JOB" (Pidgin) and 0 "trouver un travail"; live `manifest.json` name/description read "Find a Job"; `/health` ok (`llmConfigured: true`, `emailConfigured: false`). **Hard-refresh instruction for his phone:** close the tab completely and reopen https://homework237.onrender.com — the old build was cached under `v=20261208ar`.

## 2026-12-10 — Sign-up is minimal + real email checks + forgot-password 6-digit code — LIVE as commit `9355993a` (v=20261208ar)

CORRECTED SCOPE (founder, 2026-12-10 evening — this supersedes the two earlier steers in this same session): NO verification code at sign-up or log-in. Sign-up stays simple: Name, Email, Password, Confirm Password, Role. Log-in stays: Username or Email + Password. The 6-digit code is built ONLY for FORGOT PASSWORD. The earlier in-app email-verification design (email_verified column, email_verification_codes table, verify-email / resend-verification / verification-status endpoints, code box in the profile-completion nudge) was written in this session but NEVER pushed — it has been removed again in this same change, so it never reached live.

What changed (HomeWork237 only):
- **Sign-up is minimal:** `public/index.html` `#registerForm` now asks ONLY Full Name, Email, Password, Confirm Password, and the Role pick (Seeker / Employer / Landlord — the role stays because it decides which dashboard the user gets). Removed from sign-up: Username field + hint, Phone, ID Card Number + both note paragraphs, City, and the 2FA checkbox. Log-in is unchanged in shape (Username or Email + Password) and still works.
- **Google / Facebook / ALL social sign-in removed from both forms:** the Continue with Google / Continue with Facebook buttons, the "OR CONTINUE WITH" line and the googleNote paragraph are gone from the login form and the register form — zero social / third-party sign-in buttons remain on either form (checked in the live HTML and in the tests: no `data-oauth`, no `CONTINUE WITH GOOGLE`, no `CONTINUE WITH FACEBOOK`, no `OR CONTINUE WITH` anywhere in the served page). The dead `socialOr` / `googleBtn` / `facebookBtn` / `googleNote` i18n keys and the `[data-oauth]` click handler are deleted too. The server OAuth code is left dormant (endpoints still answer "not set up yet"); nothing claims Google sign-in works.
- **Username login is NOT broken:** the server auto-generates a unique username from the person's name at sign-up (lowercase, letters/numbers/underscore, starting with a letter, max 20 chars; a number is appended when taken — first duplicate is …2, e.g. `auto_user`, `auto_user2`; a name with nothing usable falls back to `user`). The user is shown it after sign-up ("Your username is @xxx — you can log in with it or your email") and can change it in Profile exactly as before. An older client that still sends a username has it honoured if it follows the rules and is free. Log-in still accepts Username or Email + Password, case-insensitive, leading @ accepted.
- **Email validation, client + server, at sign-up AND log-in:** (a) strict format — name@domain.tld, one @, no spaces, domain with a dot and a letter-only TLD of 2+ chars, rejected for missing @, no domain, no dot, spaces, double @; (b) server-side MX lookup for the domain over DNS-over-HTTPS (`https://dns.google/resolve`, because plain `dns.resolveMx` is refused by this host's resolver) — a domain that does not exist (NXDOMAIN) or has no MX / a null MX is rejected with "That email address doesn't look real — check it and try again."; (c) a blocklist of ~60 disposable / throwaway-mail domains (mailinator, tempmail, guerrillamail, 10minutemail, yopmail, getnada, trashmail, …) plus any subdomain of them, also rejected as "doesn't look real". If the MX lookup itself fails or times out, sign-up falls back to format-only so a good email is never blocked by a DNS blip. At log-in, the same check runs BEFORE the password step, but only when the login box holds an email address (contains @ after stripping a leading @) — a username or phone goes straight through, as before. The client also checks format on the login box before calling the API.
- **HONEST LIMIT, stated in code and in the report (not hidden): format + MX + the disposable list catch invented DOMAINS, but they CANNOT catch an invented NAME on a real domain — `asdfghjkl12345@gmail.com` PASSES the MX check, because gmail.com has MX records and Google gives no public way to check whether a specific Gmail mailbox exists without sending mail to it. Only a code sent to the address proves the exact mailbox — and the only code in the app is the forgot-password one below.**
- **Forgot password is now a 6-digit code (the ONLY code in the app):** `POST /api/auth/forgot-password` (email or username) no longer creates a reset-link token — it generates a 6-digit code, stores ONLY its SHA-256 hash in the new `password_reset_codes` table (`db/schema.sql`), and sends it by the existing Nodemailer Gmail transporter (`sendPasswordResetCode`). The email is plain and clear: the code, what it is for (reset your HomeWork237 password), expires in 10 minutes, works only once, never share it. `POST /api/auth/reset-password-with-code` {identifier, code, password, passwordConfirm} sets the new password only on a correct, unexpired, unused code — then marks the code used, bumps `token_version` (old sessions die) and deletes any reset tokens. Code rules: 6 digits, hash only (never the code itself, never in logs), 10-minute expiry, single-use, max 5 wrong attempts per code (after 5, even the right code is refused until a new one is asked for). Resends: at least 60 seconds between codes, max 5 codes per hour per account, counted on ALL codes sent in the last hour (used and expired ones included — a spent code does not reset the count); too soon / too many is a 429 with a plain message. All four knobs are env-overridable (`EMAIL_CODE_EXPIRY_SECONDS`, `EMAIL_CODE_RESEND_SECONDS`, `EMAIL_CODE_MAX_PER_HOUR`, `EMAIL_CODE_MAX_ATTEMPTS`; defaults 600 / 60 / 5 / 5, documented in `.env.example`). UI: after "SEND CODE", the reset form opens with the 6-digit code input, new password x2, SET NEW PASSWORD and a RESEND CODE button (EN/FR/Pidgin: `forgotCodeLead`, `resetCodeLabel`, `resetCodePh`, `resendCode`, `resetCodeBad`). The owner-shared one-time reset link (`?reset=TOKEN`, `POST /api/auth/reset-password`, `POST /api/admin/reset-link`) still works as the fallback while email sending is off, and the owner admin overview now lists both code requests and link requests (`reset_requests`, with a `kind` of `code` or `link`).
- **NOT configured = told plainly, never faked:** when email sending is off (`emailConfigured()` false — no Gmail App Password in Render, as today), forgot password answers "We could not send the code — email sending is not set up yet. Ask the site owner for your reset link." and creates NO code row, so no code can be verified or bypassed. The code flow activates the moment the owner sets `GMAIL_USER` / `GMAIL_APP_PASSWORD` in Render — nothing else to change. For tests, `MAIL_TRANSPORT=stream` captures mail in memory instead of Gmail, readable from the test-only `GET /api/__test__/last-email` (only exists when that flag is set; Render never sets it).
- **In-app profile-completion nudge (the "complete the rest" prompt):** after sign-up, inside the app, a dismissible prompt on the Home tab (`#profileNudgeWrap`, top of Home) and at the top of the Profile card lists what is still missing — phone, city, ID card for the Verified badge, profile photo — plus the note that the auto-generated username can be changed in Profile. COMPLETE MY PROFILE opens the Profile tab with the Edit Profile form open; the × dismisses it for the session. It is a prompt, NOT a blocker: the feed and everything else still work, and nothing at log-in or sign-up asks for any of this. There is NO email code box in the nudge any more. ID verification stays in Profile only; 2FA stays in Settings only.
- **Register handler:** no longer requires or reads phone/city/ID-card from the request (an old client that still sends them has them ignored, not stored — tested). Password rules unchanged (min 8, letter + number + special, confirm must match) and the eye icons stay.
- **Tests:** 468 passed, 0 failed (was 408). New checks: bad-format emails rejected at sign-up (6 cases) and at log-in (malformed / no-MX / disposable, all 400 before the password step), username log-in not held up by the email check, invented-gmail honest-limit case (registers — only a code sent to it can catch it), auto-username generation + numbered duplicate + username-only log-in, old-client fields ignored, sign-up minimal + zero social buttons on either form, profile-completion nudge (Home + Profile, dismissible, no email code box), forgot-code flow on the stream mailer (wrong code rejected, correct code resets the password and the old password dies, used code cannot be reused, unknown account is a generic 400, resend too soon is a 429, resent code works, 5 wrong attempts burn the code), expired code rejected + hourly cap hit at the 4th code on a dedicated short-limit server (3 s expiry, max 3/hour), and the unconfigured server (no mailer: `/health` emailConfigured false, sign-up still works, forgot says plainly the code could not be sent, no code exists to verify). Test emails moved from `@test.cm` (no MX) to `@gmail.com` so the MX check can pass; the owner test account is now `owner-test@gmail.com`.
- **Cache-buster bumped** `v=20261208aq` → `v=20261208ar` (app.js + styles.css both changed, so phones must pick up this build).
- Files changed: `public/index.html`, `public/app.js`, `public/styles.css`, `server/index.js`, `db/schema.sql`, `test/e2e.js`, `.env.example`, `PORT_STATUS.md`.

**Live verification still needed after the Render redeploy:** (a) homepage serves `v=20261208ar`; (b) sign-up form has only Name/Email/Password/Confirm/Role, no ID field, no Google/Facebook buttons, and log-in has no Google/Facebook buttons; (c) a bad email (e.g. `a@b`) and a disposable email (e.g. `x@mailinator.com`) are rejected by the live API (400, no account created); (d) `/health` ok. **Left for the founder (needs his Google account, Muse cannot do it):** create the Gmail App Password in Google Account → Security → App passwords and set `GMAIL_USER` + `GMAIL_APP_PASSWORD` in the Render homework237 service Environment — that is what turns on the forgot-password code (and the forgot-password email). Until then, forgot password answers plainly that the code could not be sent, and the owner can share a one-time reset link from the admin instead.

## 2026-12-10 — HomeWork237 is searchable on Google again (index, follow + sitemap) — LIVE as commit `a989f118` (v=20261208aq, unchanged)

Founder (voice): HomeWork237 is the one that needs to be searchable. This is an explicit reversal of the earlier noindex instruction — but ONLY for HomeWork237. The portfolio stays offline / not searchable and was not touched at all.

What changed (HomeWork237 only):
- **Robots meta:** `public/index.html` line 8, `noindex, nofollow` → `index, follow`.
- **robots.txt:** `public/robots.txt` now `User-agent: *` / `Allow: /` plus `Sitemap: https://homework237.onrender.com/sitemap.xml` (was `Disallow: /`, no sitemap).
- **Sitemap:** new `public/sitemap.xml` listing only the homepage `https://homework237.onrender.com/` (lastmod 2026-12-10, weekly, priority 1.0). The site is a single-page app, so the homepage is the only URL.
- **Server:** the explicit 404 route for `/sitemap.xml` in `server/index.js` (added when the site went noindex) is removed — `express.static` above it now serves `public/sitemap.xml` directly.
- **Tests:** the three noindex checks in `test/e2e.js` are flipped to the new behaviour (sitemap serves a urlset with the homepage, robots allows all + names the sitemap, homepage meta is `index, follow`). Tests: **408 passed, 0 failed** (same count — the 3 checks were updated in place).
- **Cache-buster deliberately NOT bumped** (stays `v=20261208aq`): `app.js`/`styles.css` are byte-identical, so phones have nothing new to pick up; the robots/sitemap change is for crawlers, which always fetch fresh HTML.
- **Personal-details check before pushing (passed, 0 matches everywhere):** the founder's legal name, school, personal email and Canada appear nowhere in local `public/` + `server/` or in the live homepage, `app.js` or `styles.css` served before this push. The founder section still says only LIL ROD X (quote attribution) in first person, no personal details. The portfolio repo was not touched, its Pages stay off, and nothing was submitted to Google Search Console (that step needs the founder's Google account — see below).
- Files changed: `public/index.html`, `public/robots.txt`, `public/sitemap.xml` (new), `server/index.js`, `test/e2e.js`, `PORT_STATUS.md`.

**Live verification (2026-12-10, after the Render redeploy of `a989f118`):** homepage serves `<meta name="robots" content="index, follow">` with 0 occurrences of `noindex`; `/robots.txt` returns HTTP 200 `User-agent: *` / `Allow: /` / `Sitemap: https://homework237.onrender.com/sitemap.xml`; `/sitemap.xml` returns HTTP 200 with the urlset listing the homepage; `/health` ok (`llmConfigured: true`). Portfolio untouched and still offline: `https://lilrodx.github.io/Portfolio/` still returns 404.

**Left for the founder (Google Search Console — needs his Google account, Muse cannot do it):** in Search Console, open the homework237.onrender.com property → Sitemaps → submit `https://homework237.onrender.com/sitemap.xml`. Optionally also use URL Inspection → Request indexing on the homepage. Google then takes days to weeks to actually show the site in results; the sitemap submission only asks it to crawl.

## 2026-12-10 — Bottom action bar is one big floating bubble — LIVE as commit `107fce01` (v=20261208aq)

Founder: "Can you make the action bar look like a big bubble itself? Let the edges not touch the edges of the screen"

What changed (HomeWork237 only):
- **The whole bar is one big bubble:** `.tabbar` is now a fully rounded frosted pill (`border-radius: 999px`, glass background + blur, full 1px glass border all round instead of just a top border), floating above the page — centred (`left: 50%` + `translateX(-50%)`), `width: calc(100% - 24px)`, capped at 560px, and `bottom: calc(12px + env(safe-area-inset-bottom))`, so its edges never touch the left, right or bottom edges of the screen on any screen size. The old full-width bar that sat flush on the bottom (and the wide-screen `16px 16px 0 0` top-only rounding) is gone.
- **Untouched inside the bubble:** the draggable magnifying bubble still centres on the icon, pops 1.22× on tap / 1.14× while dragging, the icon zooms to 1.35×, hover preview still magnets onto the tab and only switches on release, instant switching, icon-only colourless outline icons, no text labels.
- **Clearance:** the sticky message composer moved from `bottom: 64px` to `bottom: calc(74px + safe-area)` so it sits above the floating bar instead of under it; the toast moved from `bottom: 5rem` to `calc(6.5rem + safe-area)`. The main content's 6rem bottom padding already clears the bar (bar top edge sits at most ~92px up on a phone with a large safe area).
- Cache-buster `v=20261208ap` → `v=20261208aq`. Tests: +1 new check (floating bubble bar + composer/toast clearance + bubble wiring); **408 passed, 0 failed**.
- Files changed: `public/index.html`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`.

**Live verification still needed after the Render redeploy:** (a) homepage serves `v=20261208aq`; (b) live `styles.css` contains `bottom: calc(12px + env(safe-area-inset-bottom, 0px));` and `width: calc(100% - 24px); max-width: 560px;` with no `border-radius: 16px 16px 0 0`; (c) `/health` ok, `robots.txt` still `Disallow: /`; (d) a real phone look is the final check — the bar must read as one floating rounded pill with visible page background on all four sides. **Hard-refresh instruction for his phone:** close the tab completely and reopen https://homework237.onrender.com — the old build was cached under `v=20261208ap`.

## 2026-12-10 — One-tap INSTALL APP on EVERY device + Settings tab is a gear — LIVE as commit `351e30f6` (v=20261208ap)
Founder: "Some people use Chrome on their iPhone so somebody like me I use Chrome on my iPhone so I'm finding it difficult to add the website as an app so can you like make it possible for me to just tap on install app and then it just shows me a prompt to download it or just add to the screen one time when I just tap on install app don't give procedures people will not have time for that" — then the correction: "do NOT build the one-tap install only for iPhone. Build it the same for ALL devices, including PCs: when anyone taps INSTALL APP, on any device, they should immediately see the prompt to download / install / add it — one tap, same behaviour everywhere, no long procedures." And: "the icon for settings is it's not supposed to be those three line hamburger it's supposed to be the settings icon".

What changed (HomeWork237 only):
- **One tap, same prompt on every device (`promptInstall` in `public/app.js`):** tapping INSTALL APP (hero or Settings) always opens a prompt at once, never a wall of instructions — (1) Chrome/Edge on desktop and Android: the captured `beforeinstallprompt` event fires the browser's own install prompt; (2) iPhone/iPad (Chrome and Safari) and macOS Safari: the system's own share sheet opens at once via `navigator.share({title, text, url})` — "Add to Home Screen" is one tap inside it; (3) a browser with neither (e.g. desktop Firefox): our own compact glassy install sheet pops up at once — app icon, one big ADD TO HOME SCREEN button, one short line. The old behaviour (iOS tap just showed the Share > Add to Home Screen steps as text) is gone: the steps text now only appears as the one short line inside the fallback sheet, never as the tap's whole answer.
- **Honest iOS limit (report, not code):** Apple gives no website a programmatic install prompt — no `beforeinstallprompt` on iOS Chrome or Safari, and no website can add itself to the home screen by itself. The share sheet is the closest Apple allows: one tap on INSTALL APP opens the sheet, one tap on "Add to Home Screen" inside it finishes it. That is two taps total on iPhone, and the same one-tap-open-a-prompt behaviour as every other device.
- **Settings tab is a gear:** the bottom tab button for Settings (data-tab="menu") now shows a proper outline settings gear (circle + teeth, feather-style, colourless outline like every other tab icon) instead of the three-line hamburger. `ICONS.menu` in `app.js` is the same gear, plus a `settings` alias. The top-bar nav toggle (the button that opens the navigation menu) still uses the hamburger — that one IS a menu opener, not the Settings tab, so it stays.
- Cache-buster `v=20261208ao` → `v=20261208ap`. Tests: +1 new check (gear icon + one-tap install flow + compact sheet + i18n in all three languages); **407 passed, 0 failed**.
- Files changed: `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md` — plus the sibling all-greetings pass that was still local in the shared tree (`server/index.js`, `.env.example`, and its tests/entry in PORT_STATUS.md), verified together in the 407-test run; the `ao` buster from that pass rides live with this push.

**Live verification still needed after the Render redeploy:** (a) homepage serves `v=20261208ap`; (b) the Settings tab shows a gear, not three lines; (c) tapping INSTALL APP opens a prompt at once — on Android/desktop Chrome the browser install prompt, on iPhone Chrome the share sheet; (d) `/health` ok, `robots.txt` still `Disallow: /`. A real phone tap is the final check — the share sheet cannot be proven from code. **Hard-refresh instruction for his phone:** close the tab completely and reopen https://homework237.onrender.com — the old build was cached under `v=20261208ao`.

## 2026-12-10 — Ask HomeWork AI recognises ALL greetings + conversational fallback — LIVE as commit `eb263193` (v=20261208ao)
Founder: "The AI should be able to recognize all forms of greetings hey hello good morning all forms of greetings it should act like an AI". This push completes the greetings pass described in the entry below (its code rode in the `b88779ba` push; the 6 checks it added were still red, and are fixed here).

**Honest diagnosis:** greetings and small talk are answered by the rule-based chat handler in `server/index.js`, never by the Gemini model — by design, the model is only called for real questions, so a greeting can only ever be as good as the patterns it is taught. It is still not an LLM for greetings: it cannot truly understand any sentence. This pass stretches the pattern matching as far as it goes (below), and the real model now covers everything else once the key is set in Render (see the entry below — the live model path still needs the founder to add `LLM_API_KEY` in Render; until then `/health` shows `llmConfigured: false` and the rule-based advisor answers everything).

What changed (HomeWork237 only):
- **Greeting recognition (`detectGreeting` + `detectChatIntent`):** every common greeting in English, French and Pidgin — hey, hello, hi, hiya, hey there, good morning/afternoon/evening/night, what's up, sup, wassup, yo, how far, bonjour, bonsoir, salut, coucou, salam, etc. — in any position a greeting appears (start, after "oh"/"well", or anywhere in a short message), with typos, repeated letters ("heyyy", "hiiii"), caps and punctuation all normalised away first. Greetings combined with a real question ("hello, I need a plumber in Douala", "hello, I need a house") still fall through to the search/clarify path instead of just getting a greeting back.
- **Varied, conversational replies:** time-of-day greetings get a matching reply ("good morning" → "Good morning!…", "good night" → a warm good-night), the round-robin variety now counts morning/afternoon/evening/night replies separately, the user's name is used when told earlier in the conversation, and new small talk is covered: how is your day, compliments, feeling sad/tired, how old are you, where are you from, laughing, bare "help", "nice to meet you", bare "good"/"fine" answers.
- **Conversational fallback:** a message with no job, house, place, price or known topic in it ("I like football", gibberish) no longer dumps a "no listings" search answer — it says it didn't catch that, lists what it can help with (find a job/house, fair pay/rent, scam warnings, writing a post/message), and asks a clarifying question. A message that DOES name a place or a trade keeps the honest no-match search answer with its clarifying question.
- **Fixes found by the 6 red checks:** (1) French greetings ("salut", "coucou", "bonsoir") were answered in English — the language detector now knows those words; (2) "you are very helpful" missed the compliment pattern — adverbs ("very/really/so/truly") now allowed; (3) bare "help" fell through to a search because the knowledge base matches "help" as a substring of "househelp" — the content check now matches job words term-by-term (skipping bare "help"/"aide") and ignores the KB match for a help request; (4) "hello, I need a house" returned a search instead of asking town/budget/type — greeting filler words are stripped before the bare-kind check.
- Cache-buster `v=20261208an` → `v=20261208ao` (the `ao` bump was already local from the model update; it rides live with this push). Tests: +36 new checks (20 greeting forms + sup/wassup + greeting-with-question + small talk + "thank you" after a house question + unknown/gibberish fallback + good-night farewell); **406 passed, 0 failed**.
- Files changed: `server/index.js`, `test/e2e.js`, `public/index.html` (buster only), `PORT_STATUS.md`.

**Live verification (2026-12-10, after the Render redeploy of `eb263193`):** homepage served `v=20261208ao`, `/health` showed `llmConfigured: false` (no key in Render yet — rule-based fallback live, as expected). With a throwaway seeker account, 21/21 live `/api/ask` checks passed: "hello", "HELLO!!!", "good morning/afternoon/evening/night" (matching time-of-day replies), "sup", "hey, how are you?", "salut" and "coucou" (answered in French), "how far", "hiya", "helo", "you are very helpful", "how is your day?", "help", "hello, I need a house" (clarify: asks town/budget/type), "hello, I need a plumber in Douala" (found the live job), "I like football" and "asdfghjkl" (conversational fallback, no listings), "plumber in Douala" (live job, real pay). Throwaway account deleted afterwards (login then 401s). (A sibling push `351e30f6` landed right after, bumping the live buster to `ap`; `server/index.js` is byte-identical between the two, so the verified behaviour stands.)

## 2026-12-10 — Ask HomeWork AI is now a real AI model (Gemini), with the rule-based advisor as fallback — LIVE as commit `b88779ba` (v=20261208an); model updated to gemini-3.5-flash below — NOT LIVE YET (push below)
The founder, after being told the advisor was rules, not a model: "Can it be an AI model on its own?" — then "Yes, plug in a real AI model". A Gemini API key will be collected separately via secure vault — no key is in this change, in chat, or in any file.

**Model update (2026-12-10, after the `an` push): the default model is now `gemini-3.5-flash`.** The parent verified live from here that the founder's connected Gemini key works and `gemini-3.5-flash` replies correctly — but `gemini-2.5-flash` and `gemini-2.5-flash-lite` return 404 "no longer available to new users" for this key, so they must not be used. `LLM_MODEL` in Render still overrides the default if ever needed. **Important: the key stored in Muse's vault cannot be read back out, so the live Render server still needs the SAME key added in Render → homework237 → Environment as `LLM_API_KEY` by the founder — until that is done, the live model path is NOT working and `/health` will keep showing `llmConfigured: false`. Do not claim the live model works until that step is done and `/health` flips to true.** This update went live as a model-only push (see below); the `ao` cache-buster bump in `public/index.html` / `test/e2e.js` is NOT in this push — no client files changed, so the live buster stays `an`, and the `ao` bump rides with the next full push.

What changed (HomeWork237 only):
- **New server module `server/llm.js`:** when `LLM_API_KEY` is set, `/api/ask` calls Gemini (`gemini-3.5-flash` by default, `LLM_MODEL` to change it) server-side only. The key is sent as an `x-goog-api-key` header, never in a URL, never logged, never in client code. The model gets the user's question + the last 8 conversation turns + the REAL live listings (jobs/houses, real prices, capped at 30 + 30 lines) and a system prompt: you are Ask HomeWork AI, a friendly advisor about jobs and houses in Cameroon, answer in the user's language (English/French/Cameroonian Pidgin), greet and chat conversationally, advise, explain fair pay/rent, warn about scams, help write posts/messages, NEVER invent listings or prices — only use the listings supplied, say honestly when none match, never claim to be human. 20 s timeout, answer capped at 1,800 chars, `LLM_API_BASE` override exists only for tests.
- **Hook in `server/index.js` (`/api/ask`):** after the live jobs/houses are fetched, if the LLM is configured the model answers first (intent `llm`, with the matched listing cards below — within-budget cards for budget questions, matched cards otherwise). Greetings and small talk never reach the model: the chat handler above answers those at once, free and instant, so the model is only called for real questions. **When no key is set, or the model call fails for any reason, `askLlm` returns null and the existing rule-based advisor answers exactly as before** — the site keeps working with real listings only.
- **`/health` now reports `llmConfigured: true/false`** (boolean only, never the key), so the owner can check the key is picked up without revealing it.
- **Config documented:** `render.yaml` gains `LLM_API_KEY` (sync: false) and `LLM_MODEL: gemini-3.5-flash`; `.env.example` gains a Gemini section.
- **How the owner turns the model on (he does this himself, no key in chat):** the key is already connected in Muse's vault, but the vault cannot give it back out — so he must add the SAME key himself in Render → homework237 → Environment as `LLM_API_KEY`, save — Render redeploys, and `/health` flips to `llmConfigured: true`. No key = rule-based advisor, no error. Cost: Gemini free tier covers light use; if usage grows, watch the Google AI Studio usage page. To turn the model off again, delete the env var in Render.
- **Sibling merge note:** this push also carries the sibling all-greetings pass that was still local in the shared tree (expanded `detectChatIntent`/`detectGreeting`, time-of-day greeting replies) — verified together in the 370-test run. One real regression from that pass was fixed here: its `chatContent` check used `hasJobWord`/`hasHouseWord`, which include the history topic via `effTerms`, so "thank you" after a house question fell through to a search instead of a chat reply — the check now uses this-question-only flags (`qHasJobWord`/`qHasHouseWord` from `terms`), so "hello, I need a house" still falls through but "thank you" after a house question stays a chat reply. The existing test for that case passes again.
- Cache-buster `v=20261208am` → `v=20261208an` (first push), then `an` → `v=20261208ao` locally (model update) — the `ao` bump is NOT pushed yet: this model-only push carries `server/llm.js`, `render.yaml`, `.env.example`, `PORT_STATUS.md` only, because the full tree's test suite is red right now on the sibling greeting pass (400 passed, 6 failed — all 6 are the sibling's new greeting checks, e.g. "salut"/"coucou"/"bonsoir" answered in English instead of French, "hello, I need a house" returning search instead of clarify, bare "help" returning search; the sibling agent is still editing). The `ao` bump plus `server/index.js` / `public/index.html` / `test/e2e.js` ride with the next full push once that suite is green. Tests: +12 new checks (server-side-only + never-invent prompt + no key in client code + default model is gemini-3.5-flash and 2.5-flash is nowhere the default, health flag false with no key, mocked model returns its text, prompt carries real listings/prices/budget, model failure and non-200 both return null, second server with a mock Gemini endpoint answers with intent `llm`, and the same server falls back to rule-based `search` when the mock dies); the 12 LLM checks pass — the 6 failures are all sibling greeting checks, none in LLM code.
- Files changed: `server/llm.js` (new), `server/index.js`, `public/index.html` (buster only), `test/e2e.js`, `render.yaml`, `.env.example`, `PORT_STATUS.md`. **This push: `server/llm.js`, `render.yaml`, `.env.example`, `PORT_STATUS.md` only (model update).**

**Live verification done for the `an` build after the Render redeploy:** homepage serves `v=20261208an`; `/health` shows `llmConfigured: false` (no key in Render yet — the fallback is live and no key leaked); `/api/ask` as the logged-in test seeker answers "hello" with intent `chat` ("Hello! I'm Ask HomeWork AI…") and "plumber in Douala" with intent `search` and the real live job at 50,000 FCFA — the rule-based fallback, verified live; `robots.txt` still `Disallow: /`. **Live verification still needed after the model-only redeploy:** (a) homepage still serves `v=20261208an` (no client change); (b) `/health` still shows `llmConfigured: false` until the founder adds the key in Render; (c) `/api/ask` fallback still answers as above; (d) the live model path can ONLY be verified once the founder sets `LLM_API_KEY` in Render — after that, ask a question and check the answer is conversational and the intent is `llm`. **Hard-refresh instruction for his phone:** close the tab completely and reopen https://homework237.onrender.com — the old build was cached under `v=20261208an`.

## 2026-12-10 — Profile banner fades out like TikTok's new banner — LIVE as commit `38ebc67c`
The founder: "Have you seen how TikTok did their new banner like it's fading out when it's reaching the point of the name understand can you do something like that just go to TikTok and see how their new banner looks like i need the exact thing"

What TikTok's new banner does (observed look — TikTok publishes no official spec): a wide strip across the top of the profile with the round avatar and the name sitting below it, and the banner does NOT end in a hard straight edge — its bottom dissolves / fades out into the page background as it reaches the name area, full-strength image at the top fading smoothly to fully transparent at the bottom, so the name sits cleanly on the plain page background with no line where the banner stops.

What changed (HomeWork237 only):
- **Bottom fade on the profile banner picture:** `.profile-banner > img` and `.profile-banner > .profile-banner-default` now carry `-webkit-mask-image` / `mask-image: linear-gradient(to bottom, #000 0%, #000 55%, transparent 100%)` — opaque for the top 55% of the banner, dissolving smoothly to fully transparent by the bottom edge, so the banner melts into the page background where the name/avatar area begins.
- **Works for all three banner cases:** a user-set banner photo, the blurred-profile-photo default banner, and the neutral gradient fallback — the mask sits on the picture element itself, so all three fade the same way.
- **Fades into the page background in both themes:** the mask fades to transparent (not to a fixed colour), and the banner container's solid `var(--surface-alt)` background is removed (`background: transparent`), so in light mode the fade melts into white and in dark mode into the dark page background — no hard edge in either theme.
- **Untouched:** name still sits under the banner in normal flow (never covered), avatar still overlaps the banner edge, blurred default, glassy pencil edit button (bottom-right, unmasked so it stays fully visible) and glassy EDIT pill (top-right, unmasked), instant photo sheet, glassy style, gold stars, seeker no-posts rule.
- Cache-buster `v=20261208al` → `v=20261208am`. Tests: +1 new check (TikTok-style banner fade: mask gradient on photo + blurred default + gradient fallback, transparent container, pencil/EDIT unmasked); **358 passed, 0 failed**.

**Live verification done after the Render redeploy:** homepage serves `v=20261208am`; live `styles.css` contains the mask (`-webkit-mask-image` + `mask-image: linear-gradient(to bottom, #000 0%, #000 55%, transparent 100%)`) on `.profile-banner > img` and `.profile-banner > .profile-banner-default`, and `.profile-banner { … background: transparent; }`; `/health` ok, `robots.txt` still `Disallow: /`. The fade is theme-agnostic by construction (mask to transparent, no fixed colour), so it melts into white in light mode and into the dark background in dark mode. A real phone look is the final check — open a profile and the banner's bottom should dissolve into the background with no line where it stops, in both light and dark mode. **Hard-refresh instruction for his phone:** close the tab completely and reopen https://homework237.onrender.com — the old build was cached under `v=20261208al`.

## 2026-12-10 — Username login: sign in with a username, no email needed — LIVE as commit `e785c6b6`
The founder: "Also add an option where you can enter your account with your username so you don't need to put your email every time or your phone number every time. You can just enter your username and you will enter your account."

What changed (HomeWork237 only):
- **Sign-up has a username box** (after Full Name, before Email): choose a unique username, 3–20 characters, letters/numbers/underscore only, starting with a letter (e.g. `amina237`) — the sign-up form requires it. While typing, the box checks live against `GET /api/auth/username-available` and says at once whether the name is free, taken, or does not follow the rules (EN/FR/Pidgin). The same live check runs on the username box in Edit Profile.
- **Login takes username OR email OR phone in one box** — labelled USERNAME OR EMAIL. Typing just the username + password signs the user in, no email needed. A leading `@` works too (`@amina237`), and the match is case-insensitive. Phone login compares digits only, so spaces, dashes and a leading `+` do not matter. The old `email` field is still accepted, so older clients keep working. Wrong credentials now say "Wrong username, email or password." (translated).
- **Accounts without a username still work:** they sign in with email exactly as before, and their profile shows a prompt ("Pick a username so you can log in with it next time…") with a PICK A USERNAME button that opens Edit Profile at the username box. Picking one there (or changing it) follows the same rules and uniqueness check; a taken name is a 409 that names the username. An empty username box in Edit Profile leaves the current one alone — it can never be wiped by accident.
- **Profile shows @username** under the name (real username when the account has one, name-derived handle as before for accounts without one), on your own profile and on public profiles. The owner admin overview lists usernames too. Forgot password accepts a username as well — the reset link still goes to the account's email, so nobody has to type their email there either. Google/Facebook sign-in suggests a username from the email name when it fits the rules and is free; otherwise the account gets the Profile prompt like everyone else.
- **Untouched:** 2FA (setup / enable / backup codes / temp-token login), eye icon, password + confirm, strong-password criteria, forgot-password flow, owner admin, public profile contacts, blue tick, EN/FR/Pidgin, glassy style.
- Cache-buster `v=20261208ak` → `v=20261208al`. Tests: +24 new checks (23 API: register returns the username, duplicate/invalid usernames rejected, availability endpoint, username-only login, case-insensitive + `@`, email login still works, phone login, wrong password/unknown username rejected, legacy account without a username signs in with email → picks one in Profile → signs in with it, public profile shows it, forgot password accepts a username; 1 static UI + i18n check); **357 passed, 0 failed**.

**Live verification done after the Render redeploy:** homepage serves `v=20261208al`; live `app.js` has the username code; the login box is USERNAME OR EMAIL and sign-up has the username box; `/health` ok, `robots.txt` still `Disallow: /`. End-to-end on the live site with throwaway accounts (both deleted afterwards, no trace left): username `testuser237` was free, registered, then showed taken; login with username + password alone worked; login after deleting the account is 401; a second account `testuser238` shows its username on its public profile and on `/api/auth/me`. What is left is (d) a real phone tap-through. **Hard-refresh instruction for his phone:** close the tab completely and reopen https://homework237.onrender.com — the old build was cached under `v=20261208ak`.

## 2026-12-10 — Messages tab has MESSAGES / APPLICATIONS sub-tabs with counts — LIVE as commit `bde2bb82`

The founder: "And and I think in the messages tab, there should be two places, there should be two tabs that you can choose in the messages tab that is for messages and for for applications like the way you choose between the job feed and the and the home feed you should also choose the messages tab and the application tab it should just be there then um it shows a count on top like the number of messages you have you have in messages and the number of applications you have in application"

What changed (HomeWork237 only):
- **Two sub-tabs at the top of the Messages tab**, like the Jobs/Houses feed chooser (same `feed-tab` pills): MESSAGES and APPLICATIONS. Tapping a pill shows only that list — the chat list (Ask HomeWork AI pinned on top, WhatsApp-style rows, ticks, unread badges) or the applications section (sent + received, compact rows with status pills). The other list is hidden, never removed.
- **Real counts on top of each pill:** MESSAGES shows the number of chats (distinct chat partners + 1 for the Ask HomeWork AI chat pinned at the top, since it is a chat row too), APPLICATIONS shows the number of applications the API returned for this user (sent for a seeker, received for an employer). MESSAGES also shows the unread-message count as a small badge when there is one — the same incoming-unread count as the bottom tab-bar badge. Counts update whenever conversations or applications load.
- **Back navigation respects the sub-tab:** Back from a chat thread returns to MESSAGES; Back from an application chat returns to APPLICATIONS. Opening the Messages tab keeps the sub-tab you were last on.
- A landlord (neither a sent list nor a received list) gets the one-line "NO APPLICATIONS YET" empty state on the APPLICATIONS sub-tab instead of a blank page.
- Glassy style kept, EN/FR/Pidgin keys added (`msgSubMessages` / `msgSubApplications`: MESSAGES/APPLICATIONS, MESSAGES/CANDIDATURES, MESSAGE DEM/APPLICATION DEM). The APPLICATIONS section heading and both sub-lists are unchanged.
- Cache-buster `v=20261208aj` → `v=20261208ak`. Tests: +1 new check (sub-tab pills + counts + wiring + i18n in all three languages + CSS); **333 passed, 0 failed**. Live verification after Render redeploy: homepage serves `v=20261208ak`; served page has the two sub-tab pills with count spans; served `app.js` has `setMsgSubTab`/`updateMsgSubTabCounts`; `/health` ok, `robots.txt` still `Disallow: /`. A real phone tap-through is the final check. Files changed: `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`.
## 2026-12-10 — Muse-style bubble hover preview while dragging — NOT LIVE YET (push below)

The founder: "Yes, it's still it's still not the way I want it the bubble when you're dragging it when you hover with the bubble on top of another place it immediately shows that it is on that place without actually entering it like do the same can you take the same action the way the bubble moves on Muse and put the same thing there if possible"

What was wrong: the old drag only lit the tab under the finger by hit-testing (`elementFromPoint`, which depends on the finger's exact y, the badge and the bubble itself), and the bubble followed the finger's x continuously — so between icons it sat off-centre from every icon, and the tab you were leaving stayed zoomed/bright at the same time as the hovered one, so you could not tell which tab the bubble was on.

What changed (HomeWork237 only):
- **Hover preview, Muse-style:** while dragging, the tab the bubble hovers shows IMMEDIATELY that it is the target — the bubble MAGNETS onto that tab's icon centre (`snapTabBubbleTo`), the icon zooms to 1.35x and turns full colour, and the tab you are leaving goes dim (`.tabbar.is-dragging .tab-btn.active` dimmed/un-zoomed in CSS), so only ONE tab is ever highlighted: the one you are hovering.
- **No entering on hover:** the panel does NOT switch while hovering. The switch still happens only when you lift your finger on a hovered tab (`showTab(d.over.dataset.tab)` in `endTabDrag`). Drag away without lifting and the highlight simply follows the bubble to the next tab; lift between tabs and the bubble glides back to the tab you are on.
- **Hover found by geometry, not hit-testing:** `tabAtPoint(clientX)` compares the finger's x with the tab buttons' centres and only counts a tab when the finger is actually inside that button's bounds — midway between two tabs there is no target at all, and the bubble just follows the finger (`dragTabBubble`) with no tab highlighted.
- Icon centred in the bubble, no text labels under icons, no dot, 1:1 drag, instant switching on release/tap (140ms pop / 0.16s glide / 0.15s panel), glassy colourless icons and swipe between tabs are all unchanged.
- Cache-buster `v=20261208ai` → `v=20261208aj`. Tests: +1 new check (hover-preview magnet + geometry + old-tab dims + switch only on release); **332 passed, 0 failed**. Files changed: `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`.
- NOTE: this push also carries the sibling icon-only tab-bar pass that was still local in the shared tree (no text labels under the icons, aria-labels only, 24px icons) — verified together in the 332-test run, as in previous combined pushes. `server/index.js` is identical to remote head, so it is not in this push.

**Live verification still needed after the Render redeploy:** (a) homepage serves `v=20261208aj`; (b) live `app.js` contains `tabAtPoint` and `snapTabBubbleTo` and no `document.elementFromPoint(x, y)`; (c) live `styles.css` contains `.tabbar.is-dragging .tab-btn.active { color: var(--dim); opacity: 0.75; }`; (d) a real phone drag is the final check — drag the bubble onto another tab and it must snap onto that icon and light it up at once without the panel switching, then lift and it switches. **Hard-refresh instruction for his phone:** close the tab completely and reopen https://homework237.onrender.com — the old build was cached under `v=20261208ai`.

## 2026-12-10 — Bottom tab bar is icon-only; no text labels under the icons

The founder: "The the action bar should not have text like they should not write home there they should not write this under the icon the icon already says what it is so remove it just leave the thing like that because when you put the names like search and home and messages it overlaps the bubble so just leave the icon inside the bubble remove the name"

What changed (HomeWork237 only):
- **No visible text under any bottom tab icon.** The HOME / SEARCH / PROFILE / MESSAGES / SETTINGS label spans are removed from all five `.tab-btn` buttons in `public/index.html` — each button now holds only its SVG icon (plus the unread-count badge on Messages, which is a number pill, not a label). There is nothing left for the glass bubble to overlap.
- **Accessibility kept:** each button keeps its name as a translated `aria-label` via `data-i18n-aria="tabHome"` etc. (EN HOME/SEARCH/PROFILE/MESSAGES/SETTINGS, FR ACCUEIL/RECHERCHE/PROFIL/MESSAGES/RÉGLAGES, Pidgin HAUS/SEARCH/PROFILE/MESSAGE DEM/SETTINGS) — the `tabHome`/`tabSearch`/`tabProfile`/`tabMessages`/`tabMenu` i18n keys are unchanged, they now feed the aria-labels instead of visible text. Screen readers still announce each tab.
- **Bar slimmed to the icon:** `.tab-btn` is now centred icon-only (no column layout, no gap, padding 0.7rem 0), icons 22px → 24px so they read clearly on their own. The bubble still centres on the icon (positionTabBubble measures the SVG centre, unchanged), magnifying zoom pop 140ms, glide 0.16s, panel 0.15s, icon snap 0.12s all unchanged. Thread composer clearance tightened 74px → 64px to match the shorter bar.
- Dashboard titles (HOME / MESSAGES / SETTINGS at the top of each tab) and the landing-page JOBS/HOUSES feed tabs are untouched — only the bottom action bar lost its labels.
- Cache-buster `v=20261208ai` → `v=20261208aj`. Tests: +1 new check (icon-only tab bar, no `data-i18n="tab…"` labels left, translated aria-labels on all five buttons, badge kept, icon-only CSS, bubble wiring, instant-switch timings); **331 passed, 0 failed**. Files changed: `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`.

## 2026-12-10 — Menu tab is SETTINGS only; Notifications is its own screen — LIVE as commit `f2116d0d`

The founder, on a voice call: "I think the menu tab should just be settings. It should just be settings, you understand? Yes, it should just be settings, like you remove notifications from there you tap notifications it opens another tab like um Instagram but it's not showing down on the action bar its own action bar is up there so when you tap notification it opens a a window a place where you see your notifications and you see your activity and stuff it should not be in the menu again menu should just be settings and reduce the sizes of of things there like they should not be too big too cumbersome to the eye and and stuff yes just make it interactive and and user friendly"

What changed (HomeWork237 only):
- **Menu tab = SETTINGS only.** The NOTIFICATIONS group (activity list + notification settings) is removed from the Menu/Settings page entirely. Menu now has only: settings search, profile card, ACCOUNT, PREFERENCES (theme, language EN/FR/Pidgin), PRIVACY & SECURITY (2FA, change password, log out everywhere, delete account), SUPPORT & ABOUT, LOG OUT. The bottom tab itself now reads SETTINGS (EN/FR RÉGLAGES, Pidgin SETTINGS) and the dashboard title reads SETTINGS.
- **Notifications is its own screen.** Tapping the bell in the top bar opens `#notifView` — not a bottom tab, no new tab added to the action bar. It has its own sticky glass top action bar up there: Back, NOTIFICATIONS, MARK ALL READ. Below it: your notifications and activity (same list, same unread rows, tap a message notification to jump to Messages), then the notification settings (4 per-type toggles, phone alerts + honest closed-phone note). Back (or Escape, or tapping any bottom tab) returns to the tab you were on.
- **Settings is compact.** Smaller rows, text and spacing across the whole Settings tab (rows 0.55rem padding, 0.85rem text; group titles 0.7rem; 28px row icons; smaller buttons) and the notifications screen is compact the same way — nothing big and cumbersome to the eye. Glassy style, colourless outline icons and magnifying bubbles unchanged.
- Cache-buster `v=20261208ah` → `v=20261208ai`. Tests: +1 new check (Menu settings-only + notifications screen, tab reads SETTINGS, compact CSS, open/close wiring, notifBack keys in all three languages); the 4 old `v=20261208ah` assertions were bumped to `ai`; **319 passed, 0 failed**. Local smoke test (pgmem server): /health ok, served homepage has `notifView` + `notifBackBtn`, 0 notifications group in Menu, styles.css has `.notif-topbar`. Files changed: `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`.

**Live as commit `f2116d0d` (pushed 2026-12-10 ~06:47 UTC by a sibling push of the same combined tree; this local tree matches the live commit byte-for-byte).** Live verification still needed after the Render redeploy: (a) homepage serves `v=20261208ai`; (b) Menu tab reads SETTINGS and shows no notifications section; (c) tapping the bell opens the notifications screen with its own top bar and Back, and Back returns to the previous tab; (d) a real phone tap-through is the final check. **Hard-refresh instruction for his phone:** close the tab completely and reopen https://homework237.onrender.com — the old build was cached under `v=20261208ah`.

## 2026-12-10 — Ask HomeWork AI fixed properly: Back works, budget matching, real conversation — LIVE as commit `f2116d0d`

The founder: "The AI feature is still trash, and I'm even trying to come out and go back to normal messages when I'm tapping back to messages from the AI it's not going the AI does not respond like an AI I just said hello it could not even give me a hi what are you searching for today... make the ai interactive you can even advise me give me tips on where i can find a house what type of house i should look for based on my budget i should give it my budget it gives me the houses in my budget"

What was actually wrong (verified by probing the live endpoint logic locally before fixing):
- **Back button did nothing:** the Back handler called loadConversations(), which returns immediately while a thread is open (its guard protects the polling list from wiping an open thread). Now Back closes the thread first (showConversationsList clears the partner) and then loads the list — it works every time, from the AI thread or any chat.
- **Budget was ignored:** "my budget is 50000, show me houses" hit the generic budgeting-advice branch (the word "budget" matched the guidance regex) and returned zero listings. "houses under 50000" matched nothing, because the amount was treated as a search word. Now a budget is a real match: houses at or under the budget (closest to the budget first), jobs paying at least the amount (closest above it first), only real listings and real prices. If nothing fits, it says so honestly and shows the closest real option (cheapest house / best-paying job) labelled as above/below the budget. The budget is remembered from earlier in the conversation, so "show me houses" after stating it still applies — but only for the same kind (a house budget never filters a plumber question).
- **Bare questions dumped search results:** a bare "house" just listed everything like a search bar. Now it asks what matters — town, budget, type — and shows a few cheapest live ones as examples.
- **"What type of house should I look for" got nothing:** now it advises with the real price range of each house/job type from the live listings, then asks budget, town and who it is for.
- **Listing cards vanished within 5 seconds:** the thread poll re-rendered the AI thread from history and wiped cards the answer had just appended (they lived only in the DOM). Cards are now kept in state (state.aiLastResults) and re-rendered with the thread.
- **Voice:** the AI thread mic is now speech-to-text (Web Speech API, en-US/fr-FR/en-NG by language) — speak and the words go in as a question. The AI is not a person, so no voice note is sent to it.
- Greetings ("hello", "how are you?") already answered conversationally server-side and still do; fair-price, scam, writing and knowledge answers are unchanged. Ask HomeWork AI stays labelled and pinned in Messages, ASK AI pill on the search bar. Cache-buster `v=20261208ah` → `v=20261208ai`. Files changed: `server/index.js`, `public/app.js`, `public/index.html`, `test/e2e.js`, `PORT_STATUS.md`.

## 2026-12-10 — Instant profile editing from the profile itself — in the combined v=20261208ai push

The founder: "Also on the profile when you're in your profile when you tap your profile it should just if give you the prompt immediately to enter your photos and change your profile and stuff so when you just tap your profile it first of all opens then now it shows edit like beside on the top left or something where you can edit the profile now so when you tap your profile it opens then now it shows a place where you can edit it directly without actually going down to tap direct edit profile"

What changed (HomeWork237 only):
- **Tap your own avatar → photo sheet at once:** your avatar on your own profile is now a button, with a small glass camera badge on the photo as the visible sign it can be tapped. Tapping it opens a small frosted bottom sheet immediately — CHANGE PROFILE PHOTO / CHANGE BANNER / REMOVE CURRENT PHOTO / EDIT PROFILE / CANCEL (EN/FR/Pidgin, colourless outline icons). A pick from the sheet saves straight away — PATCH /api/profile with just that one file, no other fields touched — then the profile reloads with the new photo; no SAVE PROFILE needed. Removing the photo from the sheet saves at once too. If the file picker is cancelled, the instant flag clears after two minutes so a later pick from inside the edit form previews again instead of saving at once.
- **EDIT on the header itself:** a glassy pill button (outline pencil + EDIT PROFILE) sits top-right on the banner, visible the moment the profile opens, and opens the Edit Profile form directly — no scrolling down to the EDIT PROFILE button below (that button still works, unchanged).
- **Public profiles unchanged:** visitors see just the photo, no avatar button, no camera badge, no header EDIT button, no sheet — `openUserProfile` never passes `editable`. Banner pencil, blurred-banner default, public contacts, blue tick, gold stars only, seeker no-posts rule all untouched. Picks from inside the edit form still only preview, as before.
- Cache-buster `v=20261208ag` → `v=20261208ah` in this pass, then `ah` → `ai` in the combined push below (sibling Menu/AI passes). Tests: +2 new checks (avatar-only PATCH saves at once and keeps name + skills; sheet + header EDIT + instant-save wiring, public profile has neither control). Files changed: `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`.
- NOTE: this push also carries a sibling pass that was still local in the shared tree (tab-switch speed: zoom pop 380ms → 140ms, bubble glide 0.32s spring → 0.16s ease-out, icon scale 0.25s → 0.12s in `app.js`/`styles.css`). It was verified together with this pass — the full suite passes on the combined tree — and is included rather than overwritten.

## 2026-12-10 — Messages tab redesigned WhatsApp-style — LIVE

The founder, on a voice call: "Can you see can we redesign the messaging tab to look like an actual messaging app maybe like WhatsApp where you see the user's profile even yes like you see you know WhatsApp is right you see the profile and you see the last message inside and you see the status whether somebody just sent you a message you see the count of the messages beside just just take WhatsApp and do something a little bit similar even the writings everything you should just be messages then under you have applications then under you have your text i don't know if you get the points like it should be like whatsapp it should not be because everything there is just it's just somehow even the text there are some texts are not supposed to be there it should just be messages then under you have the application then you have messages that are popping up i should not see any other writing"

What changed (HomeWork237 only):
- **Just MESSAGES, then APPLICATIONS, then chats:** the lead paragraph ("Talk directly with employers, landlords and applicants — no agent in the middle.") is gone, and the ALL / UNREAD filter chips are gone. The dashboard title already says MESSAGES (once, as before), the APPLICATIONS section follows it, then the chat list. No other writing in the tab.
- **WhatsApp-style chat rows:** flat rows, no cards — round 48px profile photo, name, last message preview underneath (with ✓ / ✓✓ read ticks when you sent it), and on the right a column with the time on top and the unread count badge below it. Unread rows show the last message bold. Tap a row to open the chat.
- **Ask HomeWork AI stays pinned** at the top of the chat list, as a chat to open. Applications (compact rows with status pills, opening like a chat with edit/withdraw/message inside), endless messaging, thread view, quick replies, voice notes and notifications are untouched.
- **Empty states are one short line:** "NO MESSAGES YET" (EN/FR/Pidgin) for the chat list, "NO APPLICATIONS YET" / "NO APPLICATIONS RECEIVED YET" for the applications sections — the explanatory second lines are gone (`noConvosSub`, `myAppsEmptySub`, `appsEmptySub`, `appsLead`, `messagesLead`, `msgFilterAll/Unread` keys removed in all three languages).
- Glassy style kept (frosted bars, colourless outline icons, magnifying bubbles); chat rows are flat WhatsApp rows, not frosted cards, so `.convo-row` is out of the glass-panels list. Light and dark mode, EN/FR/Pidgin.
- Cache-buster `v=20261208af` → `v=20261208ag` (the sibling view-as-others pass landed the same `ag` bump in this tree; this push carries it too, as it had not pushed yet). Tests: +1 new check (WhatsApp layout, no lead/filters/extra writing, flat rows, meta column, one-line empty states); **316 passed, 0 failed**. Files changed: `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`.

## 2026-12-10 — No "View as others see it" + profile name under the banner, never covered

The founder, on a voice call: "I don't think you need to put the option for see view as others see it for the profile. Like your profile should just come out the way others see it. Then you now have the option to edit it or you enter and do all your edits that you want. So the profile should be showing the way [everybody] sees it and now for the banner, you have made the banner now and the name like the banner is covering the name like the name has to be either under the banner or on top of the banner so choose which one is better don't cover the name because i've seen that you have covered the name now and you have put the banner"

What changed (HomeWork237 only):
- **"VIEW AS OTHERS SEE IT" is gone entirely:** the button on the Profile tab, its click handler (which opened the public profile overlay for your own account), and its EN/FR/Pidgin i18n keys (`viewPublicBtn`) are all removed. The profile IS the public view — what you see is exactly what everybody else sees, by default — and EDIT PROFILE is how you go in and change it. The password show/hide eye icon is untouched (that is a different eye, for passwords).
- **Name under the banner (chosen layout):** the profile identity is now stacked — banner, then the round avatar overlapping the banner's bottom edge, then the name block fully below the banner in normal flow. The old side-by-side row pulled the whole name block up over the banner's bottom edge, so on a narrow phone a long name wrapping to two lines rose onto the banner image and was covered by it. Now the name, @handle, role badge and blue tick sit under the banner and can never be covered by it; long names wrap safely (`overflow-wrap: anywhere`).
- Blurred-profile-photo default banner, the pencil edit button on the banner, public contact details, blue tick, gold stars only, and the seeker no-posts rule are all untouched.
- Cache-buster `v=20261208af` → `v=20261208ag`. Tests: +1 new check (no view-as-others button/handler/keys anywhere in the served page or app.js, EDIT PROFILE still present, stacked identity CSS, banner pencil still there). Files changed: `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`.

## 2026-12-10 — Seeker profile has NO posts section at all

The founder repeated the point, so this is now absolute: "the seekers profile is the only profile that does not have a section for posts on his profile. His profile should not show posts like the account of his posts because he's not posting. He's not posting."

What changed (HomeWork237 only): the earlier fix only removed the posts *count* from the seeker's stats row — the POSTS tab and the listings grid were still there. Now the posts section is gone entirely for seekers, in both places a profile is seen:
- **Own Profile tab:** the POSTS segment button is hidden for a seeker, the profile opens on REVIEWS instead (never POSTS), the posts grid wrap stays empty and hidden, and `loadProfileTab` never fills it for a seeker. The seeker sees only applications, reviews and rating (gold stars, no numbers) — plus SAVED, which is listings he saved, not his own posts.
- **Public profile overlay** (opened from a listing or an application): no listings grid is rendered at all when the profile belongs to a seeker — header, contact, stats and ratings only. The grid code runs only for employers/landlords.
- Employer and landlord profiles are untouched: POSTS tab, listings grid and posts count all stay.
- Cache-buster `v=20261208ad` → `v=20261208ae`. Tests: +1 new check (a registered seeker's `/api/profile/:id` returns role seeker with zero listings, and the served app.js carries all three seeker guards plus the stats guard); 314 passed, 0 failed. Files changed: `public/index.html`, `public/app.js`, `test/e2e.js`, `PORT_STATUS.md`.

## 2026-12-10 — Tab bubble: icon exactly centred in the bubble, no dot, 1:1 drag — NOT LIVE YET (parent push needed)

The founder, on a voice call: "The icons inside the bubbles are not aligned properly. They have to be in the middle and when it's zooming, it should like come up into the bubble. Like you see it in the bubble, can't you." And: "can't you see how even music is built when you drag it like the icons in the bubble are centered in the middle of the bubble i don't want to see a dot under the icon it should just be the icon inside the bubble and when you hover over it it comes out like it actually makes it very interactive that when you drag and the movement is not smooth like the one on Muse like you just drag it it's following your hand following your movements and everything"

Root causes found: (1) the bubble was centred on the whole tab button (icon + text label + dot below it), so its middle sat ~10px below the icon's middle and the icon sat high inside the bubble; (2) the active dot was a 4px `.tab-btn::after` element under the icon, inside the bubble; (3) the button's press-shrink (scale 0.96 on :active/.is-pressing) shrank the icon off the bubble's centre at the exact moment of the tap; (4) SVG scaling used the default transform origin (viewport corner), so the zoom drifted; (5) the drag wrote `left` on every pointermove with an 8px dead zone and no pointer capture, so it lagged and jumped.

What changed (HomeWork237 only):
- **Icon exactly centred in the bubble:** `positionTabBubble` now measures the tab icon's own centre (`icon.getBoundingClientRect()` against the bar) and sets the bubble's `top` to it, and its `left` to the button centre — the bubble + icon move as one centred unit at rest, on tap and while dragging. The icon scales from its own centre (`transform-origin: center; transform-box: fill-box` on `.tab-btn svg`).
- **No dot under the icon:** the `.tab-btn::after` / `.tab-btn.active::after` 4px dot rules are deleted entirely. The active tab is shown by the bubble + the icon's colour/scale only. The messages count pill (`.tab-badge`, top-right of the button) is not a dot and stays.
- **Zoom rises up into the bubble:** on landing, the icon gets `.is-zooming` for 380ms (`translateY(-3px) scale(1.35)`) while the bubble pops to 1.22x, then both settle back exactly centred. Hovering a tab lifts its icon slightly (`translateY(-2px) scale(1.18)`) so it feels interactive before the tap.
- **1:1 drag, Muse-smooth:** pointermove only queues the latest finger position; `applyTabDrag` writes it once per `requestAnimationFrame`, so the bubble tracks the hand with no lag or jump. Dead zone cut 8px → 3px, `setPointerCapture` keeps moves flowing when the finger slides off the bar, and while dragging nothing transitions (`.tabbar.is-dragging` kills the bubble and icon transitions). On release the bubble springs to the nearest tab on a spring curve (`cubic-bezier(0.22, 1.4, 0.36, 1)`). The redundant drag-over background pill behind the whole button is gone — the bubble is the highlight.
- **Press-shrink removed on tab buttons:** `.tab-btn:active/.is-pressing` no longer scales the button down; the bubble pop is the press feedback.
- Cache-buster `v=20261208ac` → `v=20261208ad` in this pass; a sibling pass then bumped the shared tree to `v=20261208ae`. Tests: bubble check updated + extended (icon-centre measurement, no dot rules, is-zooming rise, rAF drag, pointer capture, no transitions while dragging, spring glide); **314 passed, 0 failed** (the seeker-no-posts check, moved — see below — now runs and passes). Files changed: `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`.

**Tree note (2026-12-10 ~06:18 UTC):** a sibling pass overwrote the shared tree mid-pass and bumped the cache-buster to `ae`. My bubble changes survived intact (verified by grep: `icon.getBoundingClientRect()`, `requestAnimationFrame(applyTabDrag)`, `transform-box: fill-box` all still present, no `.tab-btn::after` in styles.css). The sibling's `test/e2e.js` arrived broken, so I repaired it minimally: (1) renamed the duplicate `seekProfile` at the public-profile check to `seekProfilePublic` (the seeker-no-posts check already declares `seekProfile`); (2) moved the seeker-no-posts check to just after `const appJs = await req('GET', '/app.js')`, because it references `appJs.text` and crashed with "Cannot access 'appJs' before initialization" where the sibling had placed it. No app behaviour changed in either repair.

**NOT live yet — parent action required.** Same constraint as every pass: no git repo in `homework237-port/` and `gh` is not logged in here, so this pass cannot push itself — the parent must push the text files to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route) and wait for the Render redeploy. **Live verification still needed after the deploy:** (a) homepage serves `v=20261208ad`; (b) live `styles.css` contains `transform-box: fill-box` and no `.tab-btn::after`; (c) live `app.js` contains `icon.getBoundingClientRect()` and `requestAnimationFrame(applyTabDrag)`; (d) a real phone tap/drag is the final check — the bubble must sit centred on the icon and follow the finger 1:1, which no code check can prove. **Hard-refresh instruction for his phone:** close the tab completely and reopen https://homework237.onrender.com — the old CSS/JS was cached under `v=20261208ac`.

## 2026-12-10 — Profiles show contact details publicly + blue verified tick — LIVE

The founder, on a voice call: "the profile it should show your everything about you that you post on your profile it should show it to everybody your phone number email post everything to everybody because how will people reach you if they don't see your number and all of that so put anything that the user enters as a credentials on the profile that is except his ID his ID number just put everything put everything so when the person put the ID it gives a verified check to show that this that's a real person yeah like even a blue tick yeah it should give a blue tick like Instagram TikTok and all the likes"

This is a deliberate change by the founder, overriding the earlier "phone numbers stay private between ordinary users" rule — contact details are now public so people can reach each other.

What changed (HomeWork237 only):
- **Contact details public on every profile:** `GET /api/profile/:id` now returns `email` and `phone`, and `profileHeaderHtml` shows them on own AND public profiles (all three roles) — email as a tap-to-email `mailto:` link, phone as a tap-to-call `tel:` link, with the outline mail/phone icons. The old `showContact: false` on the public profile view is gone.
- **Blue verified tick:** the tick next to the name is now Instagram/TikTok blue (`#0095f6` circle, white check) instead of green. It appears only when the person has provided an ID card number. The ID number itself is still never shown — not in full, not in part (last 4 only, as before, and never in the public profile response).
- **Privacy wording updated:** the "Your phone number is private and never shown to other users" line (EN/FR/Pidgin, `phonePrivate` key) is replaced by `contactPublic`: "Your phone number and email are shown on your profile so people can reach you." (FR/Pidgin equivalents). The ID privacy wording is unchanged — the ID number stays hashed and never shown.
- Profile redesign (banner, round avatar, stats, gold stars only, no numbers) and the seeker stats rule (no posts count for seekers) are untouched.
- Cache-buster `v=20261208ab` → `v=20261208ac`. Tests: +2 new checks (public profile returns phone + email; served code shows contact links on every profile, blue tick CSS, contactPublic keys in all three languages, no phonePrivate / showContact:false left); 313 passed, 0 failed. Files changed: `public/index.html`, `public/app.js`, `public/styles.css`, `server/index.js`, `test/e2e.js`, `PORT_STATUS.md`.

## 2026-12-10 — Profile banner defaults to a blurred profile photo + pencil edit button on the banner — LIVE

The founder, on a voice call: "Then the banner should be like if the person puts a profile and doesn't know how the banner works, you just put the banner to be a blurred a blurred version of the profile so that the person can notice it and see that he can edit it and there should be like an edit pencil or icon on top of the banner so that they can actually see that they can edit their banner."

What changed (HomeWork237 only):
- **Default banner is a blurred profile photo:** when a user has a profile photo but no banner set, `profileHeaderHtml` now shows their own photo blurred (18px blur, slightly scaled, `object-fit: cover`) as the banner instead of the generic green-gold gradient — so the banner area is clearly theirs and clearly a banner. No photo at all → the neutral gradient stays. A banner they set themselves still replaces the blurred photo. The Edit Profile banner preview shows the same blurred photo when no banner is set.
- **Pencil edit button on the banner (own profile only):** a glassy round button with the plain outline pencil (colourless, like every icon on the site — black in light mode / white in dark mode) sits bottom-right on top of the banner. Tapping it opens the Edit Profile form at the banner section and opens the banner file picker. Other people's profiles never show the pencil.
- Cache-buster `v=20261208aa` → `v=20261208ab`. Tests: +1 new check (blurred-avatar fallback, pencil button wiring, own-profile-only, preview); 311 passed, 0 failed. Files changed: `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`.

## 2026-12-10 — Standard colourless outline icons everywhere + seeker profile has no posts count — LIVE

The founder, on a voice call: "I think you should remove every [coloured icon] because I'm seeing you putting some kind of icons when it comes to eyes pencil in your editing… just put them in a standard form like they should not be like having colors they should just be transparent just like the way other apps are now… take examples from tiktok instagram… don't go and be putting colors on eyes when you want to view your profile how people see it or when you want to view a password and putting a real eye there doesn't make sense just put [a] drawing of an eye." Follow-up: "Even the notification" — the bell is included too. And: "remember there are three profiles the job seeker profile does not post so i should not be seeing number of posts on his profile you just see number of applications reviews and rating."

What changed (HomeWork237 only):
- **One standard icon set:** a new `iconSvg()` helper in `public/app.js` with thin outline drawings (stroke `currentColor`, fill none, 1.8px, round caps) — eye, eye-off, pencil, briefcase, home, camera, shield, pin, map, flag, chat, mail, phone, mic, search, sun, moon, menu, sparkle, heart, download, warning, close, check, send, stop, ID card. Dim at rest, plain black in light mode / plain white in dark mode (`var(--text)`) on hover or when active, matching the glassy bars. Gold stars are the one exception — ratings stay gold stars only, no numbers, as the founder asked.
- **Eye and pencil, the ones he named:** every password show/hide button is now a simple outline drawing of an eye (eye-off drawing with a slash when the password is showing), not a realistic coloured eye and not the 👁/🙈 emoji; EDIT PROFILE is a plain outline pencil; VIEW AS OTHERS SEE IT is the same outline eye. The buttons keep their icon when the label is re-set (language change, form open/close) instead of the icon being wiped by `textContent`.
- **Audit, site-wide:** every coloured / emoji icon is gone from the served page and `app.js` — hero CTAs (briefcase/home), hero trust (check/camera/shield), role cards, featured title + ASK AI (sparkle), Near Me (pin), Map View (map), Install App (download), Use My Location (pin), problem/answer chips (shield/check in plain monochrome chips, no red/white discs), search-clear (×), thread send (arrow), scam banner (warning triangle), listing placeholders + empty states (briefcase/home), like button (outline heart, filled with the text colour when liked — no red), recent-search chips (search), AI avatar (sparkle), voice mic/stop, theme toggle (sun/moon outline), nav toggle (menu lines), profile contact (mail/phone outlines).
- **Notification bell (follow-up):** already an outline-SVG bell on a round glassy button from the glassy build — verified, kept; its badge was red at the source and is now monochrome (text colour on page background) at the base rule too, not just the later override, and the tab badge base is monochrome as well. The notifications list itself has no icons.
- **Seeker profile stats:** `profileHeaderHtml` now shows the posts/listings count only for employers and landlords (`role !== 'seeker'`). A seeker profile shows only applications, rating (gold stars only, no numbers) and reviews — no posts count, because seekers do not post.
- Cache-buster `v=20261208z` → `v=20261208aa`. Tests: +1 new check (iconSvg helper, eye/pencil/view-as-others wiring, seeker guard, monochrome CSS, no emoji in the served page or app.js, cache-buster aa); 309 passed, 0 failed. Files changed: `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`.

## 2026-12-10 — Magnifying bubble on EVERY icon button + Menu/Settings redesigned as a real settings place — LIVE

The founder, on a voice call: "everywhere that has something like the notification tool everywhere should have a bubble that when you tap on it it magnifies it… and now the settings or menu page… is just too basic make it look like a real settings place like in fact you can even copy copy from Instagram or TikTok or or Facebook or just merge all of them into something new".

What changed (HomeWork237 only):
- **One magnifying zoom bubble for every icon button, not just the tab bar:** a single floating frosted pill (`#zoomBubble`, fixed to the viewport) pops out around the tapped button — notification bell, the eye that shows a password, search-clear ×, ASK AI pill, voice-mic, theme/nav toggles, thread send — and magnifies the icon inside it to 1.35× while the bubble itself zooms to 1.22×, then settles after 380ms (same magnifying-glass effect as the tab bar bubble). Icons stay colourless outline shapes. Under `prefers-reduced-motion` the zoom is off.
- **Menu / Settings redesigned (Instagram + TikTok + Facebook merged):** a glass settings search at the top that filters the groups live (rows that do not match hide, whole groups hide when nothing in them matches, a "NO SETTING MATCHES THAT SEARCH" note shows when nothing matches; clearing puts everything back, and the owner-admin row is never unhidden by a search); the profile card on top (with a brand gradient strip); then grouped sections with small headers and one frosted glass card per group — ACCOUNT (signed in as, role, landing page, owner admin, install app), NOTIFICATIONS (activity list + notification settings toggles + phone alerts), PREFERENCES (theme, language EN/FR/Pidgin), PRIVACY & SECURITY (2FA, change password, log out everywhere, delete account), SUPPORT & ABOUT (about line, version/copyright) — and LOG OUT as its own card at the bottom. Every row has a colourless outline icon in a soft tile. Every function from the old basic list is still there, same ids — nothing lost.
- New i18n keys in EN/FR/Pidgin for the group titles, search placeholder and about line. Cache-buster `v=20261208z` → `v=20261208aa`. Tests: +1 new check (zoom bubble element + selector + 380ms settle, settings search + all five groups + all old Menu ids still present); 311 passed, 0 failed.
- Note: this push also carries the sibling icon pass that was still local in the same tree (standard colourless outline icons everywhere via `iconSvg()`, eye/pencil as outline drawings, monochrome badges, seeker profile with no posts count, blurred-avatar banner default) — it was tested together here (311 passed) and its files are identical in this snapshot, so it goes live with this commit rather than being overwritten by a later re-push of an older snapshot. Files changed: `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`.

## 2026-12-10 — The glass bubble now magnifies like a zoom lens — LIVE

Follow-up from the founder on the bubble: "the bubbles should like create a magnifying effect when you put it on a profile… when you tap on it it comes out like zooms… a magnifying glass effect like a zooming glass". So the same bubble now magnifies, the way the Muse app's tab bubble does:
- **Tap a tab → the bubble pops out:** `positionTabBubble()` now adds `.is-zoom` when the bubble lands, zooming the frosted pill to 1.22× around the tab's icon, then it settles back to resting size after 380ms. The icon inside zooms with it — `.tab-btn.active svg` scales to 1.35× with a 0.25s transform transition — so the bubble reads as a zoom lens over the icon, not just a highlight.
- **Drag it → it stays magnified:** while you drag the bubble along the bar it sits at 1.14× (`.is-dragging`), keeping the magnified-lens look as it glides between tabs, and the icon under your finger zooms too (`.tab-btn.drag-over svg` at 1.35×). Lift on a tab and it pops to 1.22× again as it lands, then settles.
- Frosted glass look unchanged, icons still colourless shapes turning black in light mode / white in dark mode when active. Under `prefers-reduced-motion` the zoom is off entirely (bubble and icons stay at 1×, no transitions).
- Cache-buster `v=20261208y` → `v=20261208z`. Tests: the bubble check now also asserts the zoom pop on tap (1.22×, 380ms settle), the 1.14× drag zoom, the 1.35× icon zoom on active/drag-over, and the transform transitions; 308 passed, 0 failed. Files changed: `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`. Note: this push also carries the stars-only revision already in the local tree (version y — gold stars with no numbers anywhere), which the sibling star-ratings pass finished and tested here; the server and schema files are already live and identical locally and on remote.

## 2026-12-10 — Star ratings: tap 1–5 stars, profile shows the average out of 5 — LIVE

The founder, on a voice call: ratings should be in stars — when somebody visits your profile and rates you, they tap stars out of 5, and the profile shows the average of all the stars you ever got (e.g. ten people rate you 4, 5, 2, 1… it shows the average).

What changed (HomeWork237 only):
- **Tap-to-rate, no dropdown:** both rating forms (seeker rates the employer on a job, employer rates the worker once an application is accepted) now show 5 big tappable stars instead of a 1–5 dropdown. Tap a star and it and every star before it fills gold; the form still submits the number. Optional comment as before.
- **Average out of 5, everywhere a rating is shown — STARS ONLY, no numbers:** a new `starsHtml()` renders the average as filled / half / empty stars in gold (4.2 → ★★★★☆, 4.5 → four full + one half-gold star) and `avgStarsHtml()` returns just those stars — no "4.2 / 5", no "(10 ratings)", no decimal anywhere on screen. The redesigned social profile shows the gold stars prominently in the stats row next to the name (posts · applications · ★★★★☆ RATING · reviews). The average itself is still the mean of every star rating ever received, rounded to one decimal behind the scenes.
- **One rating per rater per profile:** POST /api/ratings now upserts — rating the same person again updates your earlier stars/comment (200) instead of stacking a second rating, so the average is never inflated by repeat ratings. The average is the mean of every star rating ever received, rounded to one decimal (server rounds `rating_avg` to 1 decimal).
- EN/FR/Pidgin, light + dark mode, glassy style kept. Cache-buster `v=20261208w` → `v=20261208x` → `v=20261208y` (the stars-only change). Tests: +6 new checks (upsert 200, average follows the update with count 1, mean of 3 and 5 → 4.0 with count 2, star UI incl. no dropdown left and NO numbers anywhere in the star display); 308 passed, 0 failed. Files changed: `server/index.js`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`.
- **Correction, same day:** the founder said "don't add numbers" — the first version showed "4.2 / 5 (10 ratings)" next to the stars. That is gone: the profile, poster box, reviews and application rows now show gold stars only, no numbers at all. The `ratingsCount` / `reviewsSuffix` i18n keys were removed (unused). The average calculation is unchanged behind the scenes.
- Note: the profile-redesign and bubble sibling passes pushed from this same shared tree at 06:06 WAT and carried this star work live before this correction was made, so the live site briefly showed the numbers version; this push replaces it with stars only. The parent should check the other passes' pushes do not overwrite these files.

## 2026-12-10 — Draggable glass bubble on the tab bar (the missing piece of the glassy build) — LIVE

The founder, on a voice call, said the glassy build was missing one thing: "he didn't put the bubble that hovers when you tap on a particular tab… the bubble that you can drag actually to swipe through tabs is that bubble that i wanted to". So the tab bar now has it:
- **A floating glass bubble / pill** (`#tabBubble`, first child of the tab bar) sits behind the tab buttons — a frosted pill (`--glass-bg-strong` + `blur(16px) saturate(1.4)`, glass border, 999px radius, glass shadow) that hovers around the active tab's icon, like the Muse app / iPhone floating tab indicator. It is `pointer-events: none`, so taps still land on the tab buttons; the icon inside stays a colourless shape, black in light mode / white in dark mode when active (`var(--text)` via `.tab-btn.active`).
- **Tap:** `showTab()` now calls `positionTabBubble(tab)`, so the bubble glides (0.28s `left`/`width` transition, off under `prefers-reduced-motion`) to the tapped tab and re-measures the button each time.
- **Drag the bubble:** press on the bubble (it wraps the active tab's icon) and drag left/right along the bar — `dragTabBubble()` slides the pill under your finger with the transition off, the tab under your finger lights up as before, and lifting switches to that tab (`showTab`), the bubble gliding the rest of the way. A drag that goes nowhere glides the bubble back to the current tab; `pointercancel` does the same. `touch-action: pan-y` on the bar keeps horizontal drags for the bubble while vertical scroll still works.
- **Stays put:** a `resize` listener re-places the bubble on the active tab (rotation, phone ↔ desktop width), and it skips quietly while the dashboard is hidden (buttons measure 0 on the landing page) — it is re-placed when the dashboard opens.
- Nothing else from the glassy build changed; cache-buster `v=20261208v` → `v=20261208w`. Tests: +1 new check (bubble element, frosted pill styling, glide on tap, drag-follow + switch on release, resize re-place); 294 passed, 0 failed. Files changed: `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`.

## 2026-12-10 — Profile redesigned as a real social-media profile — LIVE

The founder, on a voice call: the profile page "just looks too too local. can you make it look like an actual social media profile like actually attractive to the eye. If if possible you can even add a banner to your profile. Yeah the profile page even when you're you want to edit your profile let it look professional maybe like TikTok or Instagram. or Facebook."

What changed (HomeWork237 only):
- **Social header, own Profile tab and public profile view (shared `profileHeaderHtml`):** wide cover banner at the top — the user's own banner photo when set, otherwise a soft green-gold gradient default. Big round photo (88px, ringed) overlapping the banner's bottom edge. Name in caps with a green ✓ verified tick when ID-verified, @handle derived from the name, role badge pill (SEEKER / EMPLOYER / LANDLORD), city · member since, bio, skills chips, ID badge line, new-account caution — all as before, just laid out like a social profile.
- **Stats row, real counts only:** Listings (jobs + houses posted) · Applications (sent as a seeker, received on their jobs as employer/landlord — new real count from the server) · Rating · Reviews. No followers invented — there is no follow system on the site.
- **Banner is a real, saved feature:** new `banner_url` column on users (`db/schema.sql`, idempotent ALTER); PATCH /api/profile now accepts a `banner` photo upload (same Supabase storage + upload-first-then-delete-old rule as the avatar) and `removeBanner`; GET /api/profile/:id returns `banner_url` and `applications`. The upload uses `upload.fields` now (avatar + banner) instead of `upload.single('avatar')`.
- **Edit Profile is professional, sectioned like Instagram/TikTok:** PHOTO & BANNER (avatar + banner previews, change/remove for each), ABOUT (name, phone, town, skills, bio), VERIFICATION (ID-card number, hashed, last 4 only, privacy notes). It saves through the same PATCH and reloads the profile; banner preview shows as soon as a photo is picked. Keys in EN/FR/Pidgin (changeBanner / removeBanner / applications).
- Glassy look kept: the profile sits inside the existing glass bars; banner/avatar styles work in light and dark mode.
- Cache-buster `v=20261208v` → `v=20261208x` (w from the bubble pass, x from the star-ratings pass — this push carries all three passes, all tested together). Tests: +6 new checks (banner upload serves 200, public profile returns banner + applications count, banner removal clears to null, served-page social-profile markup); 308 passed, 0 failed across the combined tree. Files changed: `public/index.html`, `public/app.js`, `public/styles.css`, `server/index.js`, `db/schema.sql`, `test/e2e.js`, `PORT_STATUS.md`.

## 2026-12-10 — Frosted glass bars everywhere, like the Muse app / iPhone — LIVE

The founder, on a voice call: the Muse app on his phone has action bars that hover, almost transparent but not quite, icons just see-through shapes with no colours — "in fact, everywhere, just like Muse... everything should just have that glassy." Refinement: homepage first (action bar, search bar, notification bell); bell round and glassy; icons just shapes, turning white or black on hover depending on the mode; tabs draggable/swipeable so you move fluently between them.

What changed (HomeWork237 only):
- **Frosted glass on every bar:** top bar, bottom tab bar, sticky search bars (Home + Search tab), message thread header + composer, notification settings/rows, menu rows, menu profile card, conversation/application rows, toast. Translucent backgrounds (`--glass-bg` light `rgba(255,255,255,0.62)`, dark `rgba(22,33,27,0.55)`) + `backdrop-filter: blur(16–18px) saturate(1.4)`, so content shows softly through while text stays readable. Both themes have their own glass tint; Cameroon green/red/yellow accents kept minimal as before. Blur is moderate so phones stay fast; browsers without backdrop-filter fall back to the solid surface, never unreadable.
- **Icons are just shapes, no colours:** tab bar, bell, search and voice-mic emojis replaced with thin monochrome outline SVGs (stroke `currentColor`). At rest they are dim/translucent; on hover or when active they turn plain black in light mode / plain white in dark mode (just `var(--text)` in each theme). Badges on the bars are monochrome too (text colour on page background).
- **Notification bell is round and glassy:** 40px circle, glass background + blur + soft shadow, outline bell icon.
- **Tabs move fluently:** swipe left/right across the dashboard to glide between tabs in order (home → search → profile → messages → menu); press and drag along the tab bar itself and the tab under your finger lights up, lift to switch. The new panel also slides in from the side you came from (0.28s, disabled under prefers-reduced-motion). Swipes starting in a text field, select or the sideways Featured row are left alone, so typing and scrolling those never switch tabs. Plain taps still switch exactly as before.
- No layout, wording or feature changed; tabs still switch, search still works, messaging still works, notifications still work. Cache-buster `v=20261208t` → `v=20261208v`. Tests: glass check updated (outline SVGs, round bell, slide + swipe/drag); 293 passed, 0 failed. Files changed: `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`.

## 2026-12-09 — Search bar empty on every reload (was autofilling the login email) — LIVE

The founder sent a screenshot: every refresh, the Home search bar was filled with "the founder's login email". Root cause: the Home search input had no `name` and no `autocomplete` attribute, so the browser treated the first bare text input on the dashboard as a username/email field and autofilled the saved login email into it on every refresh. No code ever put the email there — `state.feedQuery` starts `''`, nothing restores a query from storage, and recent searches are chips only, never written into the input value. Fix: `autocomplete="off"` (+ `name="search"`, `autocapitalize="off"`, `spellcheck="false"`) on both search inputs (`#searchInput`, `#searchTabInput`), and a new `clearSearchInputs()` in `public/app.js` that empties both inputs and `state.feedQuery` at boot, on window `load` (autofill often lands after DOMContentLoaded) and on `pageshow` (back/forward-cache restores). Search itself, the ASK AI pill and recent/popular suggestions are untouched. Cache-buster `v=20261208s` → `v=20261208t`. Tests: +1 new check (autocomplete off, clear on boot/load/pageshow, no query restored from storage); 292 passed, 0 failed. Files changed: `public/index.html`, `public/app.js`, `test/e2e.js`, `PORT_STATUS.md`.

## 2026-12-09 — Founder section now in first person ("I") — done locally, NOT live yet (parent handles the push)

The founder said: "even on homework237 the founder place make use of 'I'". The founder title and bio were third person ("BUILT BY SOMEONE WHO LIVES THIS PROBLEM", "He has watched friends lose money…"). Now, in all three languages: title "I BUILT THIS BECAUSE I LIVE THIS PROBLEM" / "JE L’AI CONSTRUIT PARCE QUE JE VIS CE PROBLÈME" / "I BUILD AM BECAUSE I DEY LIVE DIS PROBLEM"; bio "I have watched friends lose money to fake agents and miss work because opportunities travel by word of mouth. I built HomeWork237 as the answer, step by step: a working website first, then a mobile app with a real team behind it." (FR/Pidgin equivalents in first person). The quote was already first person ("I built HomeWork237 so no young person gets cheated out of a job or a home." — LIL ROD X) and is untouched; attribution stays LIL ROD X once. No real name, school, personal location or personal email re-added; "young developer" still nowhere in visible text; noindex unchanged. Cache-buster `v=20261208r` → `v=20261208s`. Tests: founder check now asserts first person in EN/FR/Pidgin and no third-person "He has watched" / "Il a vu" / "E don see"; 291 passed, 0 failed. Files changed: `public/index.html`, `public/app.js`, `test/e2e.js`, `PORT_STATUS.md`.

## 2026-12-09 — Last pilot-city mention removed (Menu tab note) — done locally, NOT live yet (parent handles the push)

The Menu tab note "HomeWork237 — pilot city Douala." is gone entirely — the <p data-i18n="menuNote"> line removed from `public/index.html`, and the `menuNote` i18n key removed from all three languages in `public/app.js` (EN "pilot city Douala", FR "ville pilote Douala", Pidgin "pilot town Douala"). The footer is untouched (still just © 2026 HomeWork237). No "pilot city" / "ville pilote" / "pilot town" remains anywhere in the served page or app.js; the two invisible "young developer" HTML comments (~lines 500, 533) were left alone. Cache-buster `v=20261208q` → `v=20261208r`. Tests: +1 new check (no pilot-city mention anywhere, no menuNote key); 291 passed, 0 failed. Files changed: `public/index.html`, `public/app.js`, `test/e2e.js`, `PORT_STATUS.md`.

## 2026-12-09 — Footer is just the copyright line; "Pilot City Douala Cameroon" removed — done locally, NOT live yet (parent handles the push)

The founder said on a voice call: under the whole HomeWork237 website, at the bottom end by the logo, it says "Pilot City Douala Cameroon" — remove it. Follow-up: "Is it really necessary? Under just put copyright. HomeWork237." So the footer is now only the logo plus one line: **© 2026 HomeWork237.** (same in EN/FR/Pidgin — copyright needs no translation). The tagline line ("Find work · Find home · Cameroon") and the pilot-city line are both gone from the footer, and the server-status line is gone too — `loadHealth()` in `public/app.js` is now null-safe so it does not crash without its element. i18n keys `footerTag` / `footerPilot` removed from all three languages, replaced by `footerCopyright` (×3). No other city/location added in its place; no real name, school, personal location or personal email added; noindex/nofollow unchanged. Cache-buster `v=20261208p` → `v=20261208q`. Tests: +1 new check (footer is just the copyright line, no pilot-city wording in the page, no footerTag/footerPilot keys). Files changed: `public/index.html`, `public/app.js`, `test/e2e.js`, `README.md` (pilot-city line dropped there too), `PORT_STATUS.md`.
Note: the Menu tab still has a small note "HomeWork237 — pilot city Douala." (`menuNote` in app.js/index.html) — that is not the footer and was left alone; remove it too if the founder wants every pilot-city mention gone.

## 2026-12-09 — "Young developer" wording cut back; LIL ROD X where a name is needed — done locally, NOT live yet (parent handles the push)

The founder said on a voice call: "young developer" appears too many times on HomeWork237 and looks strange — put it only where necessary, and use LIL ROD X instead where a name is needed. Audit found 7 visible occurrences in the founder section alone (eyebrow, title, quote attribution, bio, photo caption, a chip, Contact "Built by" line), plus the Ask HomeWork AI "creator" answers in EN/FR/Pidgin. Now: the founder section says the phrase **nowhere**. Eyebrow is THE FOUNDER / LE FONDATEUR / DI FOUNDER, title is "BUILT BY SOMEONE WHO LIVES THIS PROBLEM", the bio starts with a pronoun ("He has watched friends…", "Il a vu…", "E don see…"), the photo caption is THE FOUNDER, alt text is "Working on HomeWork237 at night", and the Contact "Built by" line is gone entirely. **Both chips are gone too** (follow-up: the founder sent a screenshot of "A YOUNG DEVELOPER" + "BUILT FOR CAMEROON'S YOUTH" and said "Remove that part") — the whole chips row under the founder text is deleted, not replaced. The only place a name appears is the quote attribution: **— LIL ROD X** (once per language), plus the AI's "who built you" answer, which now says LIL ROD X. No real name, school, personal location or personal email re-added; noindex/nofollow and the anonymous founder photo unchanged. Cache-buster `v=20261208o` → `v=20261208p`. Tests: 289 passed, 0 failed (founder test now checks LIL ROD X is present and "young developer" / "jeune développeur" appear zero times in visible page text, ignoring HTML comments). Files changed: `public/index.html`, `public/app.js`, `server/index.js`, `test/e2e.js`, `README.md`, `PORT_STATUS.md`.

## 2026-12-09 — ANONYMOUS: no real name, no school, no personal email on the site; no search indexing

The site is now anonymous. Everywhere the site said the founder's real name, school, or personal email — homepage founder section (photo caption, alt text, quote, bio, chips), Contact "Built by" line, footer, reset-password lead, admin lead, Ask HomeWork AI "creator" answers (EN/FR/Pidgin), README — now says **a young developer** with no name, no school, no location about the founder. The founder photo is now an anonymous shot: a young developer seen from behind at a laptop at night, no face visible (`public/images/founder.jpg`, 1000×1250, new binary — upload via the browser route, binaries cannot go via text snapshot push). The old portrait file `public/images/founder-passport.jpg` is still in the repo and should be deleted via the browser route too. Searchability is off: `public/robots.txt` is now `User-agent: * / Disallow: /`, `public/sitemap.xml` is deleted, the homepage carries `<meta name="robots" content="noindex, nofollow">`, and the Google Search Console verification meta tag is removed. The owner admin email stays only as server-side config (`OWNER_EMAIL` env / `server/index.js` default, `render.yaml`, `.env.example`) — it is no longer in any client-side code or visible text; the client now uses the `is_owner` flag the server sends with the user. Cameroon/Douala/Yaoundé stay as the app's market and listing locations — only the founder's personal details are gone. The stage name LIL ROD X is not used on the site: a name is nowhere needed, so no name appears at all.

# HomeWork237 — port status (2026-12-08, after the user created the accounts)

## 2026-12-09 — Messages: single heading + compact Applications rows — LIVE (commit `7ab2ab29`)

Founder, on a screenshot of the Messages tab: "Messages should not appear twice the application box is too big I don't know if you can just make it in a way that it only shows what you applied for and the status of approval whether accepted or denied and then reduce the box or do you have any suggestions concerning that?" Suggestion implemented: compact rows with title, date and a clear status pill, tap to expand.

**1. Duplicate MESSAGES heading — fixed.** Cause: the dashboard header (`#dashTitle`, the `h2` with the green left bar) already says MESSAGES via `updateDashTitle()`, and the Messages tab panel added a second `<h3 data-i18n="dashMessages">MESSAGES</h3>` underneath it. Removed the in-panel `<h3>`; the lead line ("Talk directly with employers, landlords and applicants — no agent in the middle.") stays under the single heading. Same defect fixed on the Menu tab (dashTitle "MENU / SETTINGS" + an identical in-panel `<h3>`), one line each. No test depended on either heading.

**2. Applications box shrunk to compact rows.** Each row is now one short line: job title (seeker) or applicant + job (employer), when it was sent (`timeAgo`), and a status pill — PENDING amber, ACCEPTED green, DENIED red (new `.badge-pending` / `.badge-accepted` / `.badge-rejected` styles; the old code referenced `badge-pending` etc. but no such CSS existed, so the pills were unstyled). **Follow-up (same pass): tapping a row opens it like a chat** (`openApplication`, `#appDetailView` in the Messages tab) — what was written shows as a chat bubble, and inside the chat the seeker can Edit their message (new `PATCH /api/applications/:id`, seeker-only, pending-only, max 2000 chars), Withdraw/Delete, and Message the employer; the employer sees city, ID badge, rating, bio, Accept / Reject, Message, View full profile, and the 1–5 star rating form once accepted. The list itself stays one short line per application. Conversations list, pinned Ask HomeWork AI chat, filters and thread view untouched; opening a message thread from an application chat closes the application view, and back buttons restore the list.

**3. Cache-buster `v=20261208n` → `v=20261208o`** so phones pick up the new build. Tests: +1 new check (single heading, compact rows, status pills).

**Files changed:** `public/index.html`, `public/app.js`, `public/styles.css`, `server/index.js`, `test/e2e.js`, `PORT_STATUS.md`.

## 2026-12-09 — Google search (SEO): sitemap + robots + meta tags — LIVE (commit `6c0db8fa`)

**LIVE — pushed and verified 2026-12-09 ~16:15 WAT.** Commit `6c0db8fa4f11a4dc8034efb9c389d563ac6316c3` ("Add Google search (SEO): sitemap.xml, robots.txt, canonical + keywords + robots meta tags"), GitHub `lilrodx/HOMEWORK237` main, on top of `703748eb` (compact cards / Reel removed); sync record updated (45 entries). Render auto-deployed. Fresh live checks after deploy: `/sitemap.xml` 200 `application/xml` with the homepage URL (real XML, not homepage HTML); `/robots.txt` 200 `text/plain` with `User-agent: *`, `Allow: /` and the Sitemap line; served homepage contains the canonical link, keywords, robots, OG and Twitter meta; `/health` 200. **Owner step still to do himself (no Search Console account was created for him):** open Google Search Console, add the property `https://homework237.onrender.com`, verify ownership (HTML file upload or DNS — he owns the Render site, so the HTML-file method works), then submit `sitemap.xml` and request indexing of the homepage. Indexing takes days to weeks; Google decides whether to list the site.

**1. `public/sitemap.xml` (new).** Lists the one crawlable page — the public landing page `https://homework237.onrender.com/` (daily, priority 1.0). The site is a single-page app and dashboards need a login, so no other URLs are listed; the comment in the file says so.

**2. `public/robots.txt` (new).** `User-agent: *` / `Allow: /`, plus the `Sitemap:` line pointing at the sitemap.

**3. No server change needed.** `server/index.js` already mounts `express.static(public)` (line 2318) *before* the `app.get('*')` SPA fallback (line 2319), so real files in `public/` are served as files — sitemap.xml and robots.txt will return 200 with their real content, not the homepage HTML. The PWA fix already proved this pattern live (`/manifest.json` serves real JSON, not HTML).

**4. SEO meta in `public/index.html` head (added; existing tags kept).** New: `<link rel="canonical" href="https://homework237.onrender.com/">`, `<meta name="keywords" content="jobs Cameroon, houses Cameroon, find work Douala, find a home Yaoundé, emploi Cameroun, logement Cameroun, HomeWork237">`, `<meta name="robots" content="index, follow">`. Already there and untouched: title "HomeWork237 — Find Work. Find a Home.", description, Open Graph (title/description/url/social-preview.png 1200×630) and Twitter `summary_large_image` cards, theme-color, manifest link.

**Design, branding, features and the payment-removal rule untouched.** No payment wording added or restored; no visual change at all (head + two new static files only). Cache-buster unchanged (`v=20261208n`) — index.html is served fresh and no CSS/JS changed.

**Verification done here.** `npm test` **283 passed, 0 failed** (was 280; +3 new checks: sitemap serves as real XML, robots allows crawling and names the sitemap, homepage carries canonical/keywords/robots/OG/Twitter). Sync check before pushing: remote head `703748eb` matches the latest sync record; remote `index.html`/`PORT_STATUS.md`/`test/e2e.js` diff against local shows only this pass's own additions, and `public/sitemap.xml` / `public/robots.txt` are confirmed absent remotely — no divergence from the parallel clean-up build.

**NOT live yet — parent action required.** ~~Push the text files to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route: `public/sitemap.xml`, `public/robots.txt`, `public/index.html`, `test/e2e.js`, `PORT_STATUS.md`) and wait for the Render redeploy. **Live verification still needed after the deploy:** (a) `https://homework237.onrender.com/sitemap.xml` returns 200 XML with the homepage URL, not HTML; (b) `/robots.txt` returns 200 with `Allow: /` and the Sitemap line; (c) the served homepage contains the canonical link and the new meta tags.~~ Done — see the LIVE note at the top of this section. **Owner step after that (he does it himself — no Search Console account was created for him):** open Google Search Console, add the property `https://homework237.onrender.com`, verify ownership (HTML file upload or DNS — he owns the Render site, so the HTML-file method works), then submit `sitemap.xml` and request indexing of the homepage. Indexing takes days to weeks; Google decides whether to list the site. (Note: this PORT_STATUS.md wording update itself is local only — it rides with the next push.)

## 2026-12-09 ~16:00 WAT — Compact post cards + Reel removed + Applications moved to Messages + AI box off Home (ASK AI button on the search bar) — NOT LIVE YET

Same build, four founder changes in a row:
1. "the posts too should not be that big. Can you just make the homepage a little less crowded. copy instagram if you have to but don..." — compact post cards.
2. "the reel feature is useless remove it too" — Reel gone entirely.
3. "I think the part for my applications should go to the messages tab there should be a clear section for it there so remove applications from the homepages" — Applications moved to Messages.
4. "I think the AI feature on the homepage should go too it can just appear at the edge of the search bar with 'Ask AI' which now opens the chat with AI" — Home AI box gone, small ASK AI button on the sticky search bar.

**1. Compact post cards (homepage less crowded).** Instagram-clean, HomeWork237's own green/white branding — not a copy.
- Photo 180px → **140px**, body padding 0.75rem 0.9rem → **0.6rem 0.75rem 0.7rem**, title 1.05rem → **0.98rem**, price 1.05rem → **0.95rem**, meta 0.85rem → **0.82rem**, company 0.9rem → **0.85rem**.
- Card radius 18px → **14px**, shadow lighter (`0 4px 12px rgba(0,0,0,.07)`), feed gap 0.9rem → **0.6rem**, section padding 1.4rem → tighter.
- Cards still show photo first, then title, price, location, and stay easy to tap; endless scroll, sticky Instagram-style search, Featured row and all other features unchanged.

**2. Reel removed entirely.**
- `▶ REEL` / `▦ LIST` toggle gone from the feed filter; `#reelFeed` div gone; `setFeedMode` / `reelCard` / `renderReel` deleted from `public/app.js` (plus `state.feedMode` / `state.reelCount`, the `feedList`/`feedReel` and all `reel*` i18n keys in EN/FR/Pidgin, the reel scroll wiring and the saved-`feedMode` restore).
- All `.reel-*` CSS gone from `public/styles.css` (feed, card, photo, overlay, price, meta, CTA, rail, action rules + phone media rules).
- The applications MESSAGE button that used `t('reelMessage')` now uses `t('sendMessage')`. Verified: `grep -ri reel` over `public/index.html`, `public/app.js`, `public/styles.css` returns nothing (only the word in this status file's history).
- What stays: the normal feed, Featured row, search, messages, profile, menu — likes/saves still work on the list cards.

**3. Applications moved to Messages.**
- `#seekerAppsHome` (MY APPLICATIONS, below the feed) and `#employerApps` (APPLICATIONS RECEIVED, employer Home) removed from the homepages.
- New clear **APPLICATIONS** section in the Messages tab (`#appsSection`, above the conversation list): heading + lead line, then MY APPLICATIONS (`#appsMineWrap` / `#appsMineList`, seeker only) and APPLICATIONS RECEIVED (`#appsReceivedWrap` / `#appsReceivedList`, employer only). Landlords see just the heading + lead (they neither send nor receive job applications).
- Same logic, same tracking: seeker rows show status badge + applied/waiting/accepted/rejected note + **Withdraw** (with confirmation); employer rows show applicant city, ID badge, average rating, bio, message, **Accept / Reject**, **Message**, **View full profile**, and the 1–5 star rating form once accepted.
- Renderers renamed `renderSeekerApplicationsHome` → `renderSeekerApplications` and re-pointed at the new lists; `loadApplications()` re-renders both. `showTab('messages')` now calls `loadApplications()` with the conversation list, so the section is fresh whenever Messages opens. New i18n keys `appsTitle` / `appsLead` / `appsReceivedTitle` in EN/FR/Pidgin (a separate `appsReceivedTitle` key was needed because the existing `appsReceived` key is shadowed by the progress-strip value `'{n} application(s) received'` in the same dictionary).
- Apply and Send Message on listings unchanged.

**4. AI box off Home — ASK AI button on the search bar.**
- The whole `#askBox` (heading, 3 chips, chat, input row, answer, results) removed from Home — no dead box or empty space left.
- A small **✨ ASK AI** pill now sits at the edge of the sticky Home search bar (`#askAiHomeBtn`, 30px tall, 0.75rem, 999px radius, one line, never full-width on a phone; `#searchInput` now flexes with `min-width: 0` so the button fits). Tapping it calls `openThread(AI_PARTNER_ID, ...)` — it opens the Ask HomeWork AI chat in the Messages tab.
- The AI adviser itself is unchanged and still in Messages: pinned AI row at the top of the conversation list, same shared `state.askHistory`, same `/api/ask` endpoint, same 40px thread composer, same quick replies (chips 1/3/4), EN/FR/Pidgin, short answers, real listing prices only.
- `askHomeWork()` / `askBubble()` now use only `#threadInput` / `#threadMessages` (the Home `#askInput` / `#askChat` / `#askResults` branches are gone); `askByVoice()` and the Home mic/chips wiring are gone with the Home mic button; the `askTag` i18n key is gone with the Home heading (the `askTitle` key stays — it names the AI thread).

**Files changed:** `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`. Cache-buster `v=20261208m` → **`v=20261208n`** (2 occurrences in `index.html`) so phones pick up this build.

**Verification done here.** `node --check` clean on app.js/test; `npm test` **280 passed, 0 failed** (was 277; new/updated checks: compact cards, Reel gone entirely, Applications in Messages, AI button on the search bar, cache-buster `v=20261208n`). Two checks failed on the first run and were fixed in the tests themselves (the served-page label check now expects the ASK AI button + the AI-thread label, and the endless-chat check now expects the new `loadConversations(); loadApplications();` line) — both were test wording, not app bugs.

**NOT live yet — parent action required.** Same constraint as every pass: no git repo in `homework237-port/` and `gh` is not logged in here, so this pass cannot push itself — the parent must push the text files to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route) and wait for the Render redeploy. **Live verification still needed after the deploy:** (a) homepage serves `v=20261208n`; (b) live `styles.css` contains the 140px card photo, `.ask-ai-btn`, `#appsSection`, and no `.reel-feed`; (c) live `app.js` contains `askAiHomeBtn` / `renderSeekerApplications` and no `renderReel`; (d) a real phone-width browser screenshot shows compact cards, no Reel tab, no AI box on Home (small ASK AI pill on the search bar), and the APPLICATIONS section in Messages. Do not tell the user the look is confirmed until that screenshot check passes. **Hard-refresh instruction for his phone:** if he still sees the old version after the deploy, close the tab completely and reopen https://homework237.onrender.com — the old CSS/JS was cached under `v=20261208m`.


## 2026-12-09 — AI box + filter controls + sticky search + Instagram-style Search tab — presentability pass — NOT LIVE YET

The founder re-sent the AI-box screenshot: "can you make this smaller and more presentable it looks crowded". Then, in the same build: "this too" for the NEAR ME / SAVE THIS SEARCH / MAP VIEW buttons and the ALL / DELIVERY PERSON / APARTMENT category pills. Then: "Make the search bar more evident and maybe make its own tab if possible on the home page suspend it at the top so you dont need to scroll back up to search for something but it should not be too large".

**Note on the re-sent screenshot.** It is the same file as before (`Screenshot_2026-12-09_141104.png`, taken 14:11 WAT — before the 38px fix, commit `2e5b6c7`, went live at ~15:03 WAT). The tall input / two-line ASK AI button in it is the OLD build, very likely a cached page on his phone — the live stylesheet already had the 38px pins. This pass still does a full presentability redesign (not just height), and bumps the cache-buster `v=20261208k` → **`v=20261208l`** so a phone cannot keep serving the old build. If he still sees the old crowded box after this goes live, he needs a hard refresh (pull-to-refresh / close and reopen the tab) to drop the cached CSS.

**1. AI box — smaller and more presentable.**
- Suggestion chips: **only 3 short chips** (chips 4–6 removed from `#askChips`; their i18n strings stay in the dictionaries — chip 4 is still used as a quick reply in the Messages AI thread). Chip 2 shortened in EN/FR/Pidgin ("Is 50,000 FCFA fair?" / "50 000 FCFA, c’est juste ?" / "50,000 FCFA fair?").
- Chips now sit in a neat **wrapped row with NO scrolling and NO scrollbar at all** (was a long scrolling strip with a thick scrollbar) — `flex-wrap: wrap; overflow: visible`, 0.72rem, 0.18rem 0.55rem.
- Heading: one small clean line, 0.78rem, with a **tiny styled badge** (`.helper-tag` had no CSS at all before — it rendered at full heading size, adding to the crowded look).
- Box: **white** (`var(--surface)`) with a soft shadow instead of the big beige `surface-alt` block; padding 0.45rem 0.55rem.
- Chat area: max-height 120px → **100px**, and **hidden while empty** (`.ask-chat:empty { display: none; }`) — the box is short until the AI actually answers.
- Input row unchanged in height: input + ASK AI + mic still pinned to **38px**, one line, row never stacks on phones. Messages-tab AI thread composer unchanged (40px) and its quick replies got the same small-chip treatment.
- Label "ASK HOMEWORK AI" + AI ADVISOR badge, conversation, EN/FR/Pidgin, no long explanations — all unchanged. No payment wording touched.

**2. Filter controls — same smaller, cleaner pass.**
- NEAR ME / SAVE SEARCH / MAP VIEW: small neat **pills** — 32px min-height, 0.78rem, 0.3rem 0.65rem padding, 999px radius — instead of big chunky `.btn` blocks. "SAVE THIS SEARCH" shortened to **"☆ SAVE SEARCH"** (EN) / "☆ ENREGISTRER" (FR); Pidgin "☆ SAVE DIS SEARCH" was already short.
- Category pills (ALL / DELIVERY PERSON (1) / OTHER (1) / APARTMENT (1), rendered by `renderPopular`): **0.72rem**, 0.18rem 0.55rem, tighter gaps. JOBS / HOUSES / LIST / REEL pills in the feed filter: **0.75rem**, 0.25rem 0.7rem.
- Functions unchanged: Near Me, Save This Search, Map View, ALL/category filters, `renderPopular` / `toggleNearMe` — only CSS + two label shortenings. EN/FR/Pidgin, branding and colours unchanged.

**3. Sticky search — slim, evident, pinned at the top of Home.**
- `.search-row` is now `position: sticky; top: 52px` (top bar 48px + flag strip 4px), z-index 40, so it stays visible while the feed scrolls — no need to scroll back up to search.
- More evident but **not large**: a slim pill — clear 1.5px green border, soft shadow, 34px borderless input inside, ~44px total height, with a focus ring.
- Placeholder is now plain and clear: **"Search jobs and houses…"** (EN) / "Chercher un emploi ou un logement…" (FR) / "Find wok or haus…" (Pidgin).
- On phones the row stays one slim horizontal line (the old ≤480px `flex-direction: column` is overridden by a later `row` rule in the same block).
- **No dedicated Search tab was added** — deliberately: the agreed Home / Profile / Messages / Menu four-tab structure stays, and the sticky bar does the job a fifth tab would have done.
- Search behaviour unchanged: same `#searchInput`, same `input`/`keydown` handlers, jobs + houses, filters, Near Me all work as before.

**4. Search tab — Instagram-style (added in the same build, founder follow-up: "the search tab can resemble that of instagram").**
- A **5th bottom tab 🔍 SEARCH** (Home / Search / Profile / Messages / Menu) with its own panel, HomeWork237's own green/white branding — not a copy of Instagram.
- **Prominent search bar at the top** (reuses the sticky `.search-row`, so it stays pinned while results scroll), with a ✕ clear button.
- **Recent searches** underneath (device-only localStorage `hw237_recent_searches`, max 8, saved on Enter, tap one to search again, CLEAR to wipe) and **Popular Jobs / Popular Houses** rows from the real `/api/popular` counts (tap one to search that category).
- **Results as you type** (300ms debounce): the tab shares the Home search — `state.feedQuery` + `loadFeed()` (jobs + houses) — and paints `listingCard` results in `#searchResults`, with ALL / JOBS / HOUSES type pills and a plain count or "No jobs or houses match that search yet."
- The Home search bar and the Search tab stay in sync (both ways via `setSearchQuery`); refresh still always lands on Home (boot restores `'home'`, unchanged); language change re-renders the open tab including Search (the `applyI18n` tab list and the boot restore list both now include `'search'`).
- i18n keys added in EN/FR/Pidgin (`tabSearch`, `dashSearch`, `searchRecent`, `searchPopularJobs/Houses`, `searchClear`, `searchNoResults`, `searchHint`, `searchAll/Jobs/Houses`, `searchResults`).

**5. Category pill rows REMOVED from the feed (founder correction, same build: "remove this").**
- The screenshot showed the feed rows "ALL / DELIVERY PERSON (1) / OTHER (1)" and "ALL / APARTMENT (1)" — those are **gone entirely**, not just shrunk: `#popularWrap` (with `#popularJobs` and `#popularHouses`) deleted from `public/index.html`, `loadPopular()` / `renderPopular()` deleted from `public/app.js`, and their two call sites removed.
- What stays: the Search tab's Popular Jobs / Popular Houses rows (that is the Instagram-style Search tab he asked to keep), the NEAR ME / SAVE SEARCH / MAP VIEW buttons (working, compact), the JOBS / HOUSES feed pills, the feed itself, endless scroll, sticky search, and every other feature. `state.feedCategory` still exists as a filter because the Search tab's popular rows still use it — only the feed rows are gone.
- Cache-buster bumped `v=20261208l` → **`v=20261208m`** so a phone cannot keep serving the build with the pills.

**Files changed:** `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`. Cache-buster `v=20261208l` → `v=20261208m` (app.js + styles.css) for the removal; the earlier presentability + Search-tab work in this same build used `v=20261208l`.

**Verification done here.** `node --check` clean on app.js/test; `npm test` **277 passed, 0 failed** (was 276; +1 new check: Search tab exists with recents/popular/live results). No jsdom in this tree, so no simulated-browser tap-through was possible here.

**NOT live yet — parent action required.** Same constraint as every pass: no git repo in `homework237-port/` and `gh` is not logged in here, so this pass cannot push itself — the parent must push the text files to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route) and wait for the Render redeploy. **Live verification still needed after the deploy:** (a) homepage serves `v=20261208l`; (b) live `styles.css` contains the wrapped 3-chip row, `max-height: 100px`, `.ask-chat:empty`, the 32px `.search-actions .btn`, the 0.72rem `.popular-chip`, and `position: sticky; top: 52px` on `.search-row`; (c) a real phone-width browser screenshot shows the AI box as a small clean strip (3 short chips, no scrollbar, short input row), the filter buttons/pills small, and the search bar staying pinned at the top while scrolling the feed. Do not tell the user the look is confirmed until that screenshot check passes. **Hard-refresh instruction for his phone:** if he still sees the old crowded box after the deploy, close the tab completely and reopen https://homework237.onrender.com (or pull down to refresh on the tab) — the old CSS was cached under `v=20261208k`.


## 2026-12-09 — Ask HomeWork AI input + ASK AI button made MUCH smaller (founder screenshot) — NOT LIVE YET

The founder sent a screenshot of the AI box after the compact pass: the text box was still a huge tall box and the ASK AI button was a huge tall green block, with a big scrollbar under the chips. He said: "see the size of the text box and the size of the ask AI box they don't have to be that big".

**Root cause found.** The live CSS matched the local files, so it was not a stale cache. The row is a flex row with the default `align-items: stretch`, so the input stretched to the height of the tallest item — and the ASK button's text wrapped to two lines ("ASK" / "AI") in its narrow width, making the whole row tall. On phones (≤480px) the row also stacked vertically with a full-width button, which made it worse.

**Fix (`public/styles.css` only + cache-buster in `public/index.html`).**
- `#askInput`: pinned to exactly **38px** tall (`height` + `min-height` + `max-height: 38px`), single line, flexes to fill the row.
- `#askBtn`: pinned to the same **38px**, `white-space: nowrap` so "ASK AI" can never wrap to two lines, centred with `inline-flex`.
- `#askMicBtn`: same 38px square.
- `.ask-row`: `align-items: center`, and the ≤480px rule that stacked it vertically with a full-width button is gone — the row stays one short horizontal row on every screen.
- Chips row: scrollbar hidden (`scrollbar-width: none` + `::-webkit-scrollbar { display: none }`), chips smaller (0.75rem, 0.2rem 0.6rem).
- Whole box shrunk further: padding 0.5rem 0.6rem, heading 0.9rem, chat area max-height 160px → **120px**, smaller bubbles.
- Messages-tab AI thread composer, same treatment: input 40px, send button 48px → **40px** circle, voice button 40px square.
- Label "ASK HOMEWORK AI" + AI ADVISOR badge, conversation, EN/FR/Pidgin, no long explanations — all unchanged. No server/schema change, no binaries, no payment wording touched (Apply + Send Message only, unchanged).

**Verification done here.** `node --check` clean on app.js/test; `npm test` **274 passed, 0 failed** (was 273; +1 new check: 38px input/button, nowrap, row stays horizontal on phones, hidden chips scrollbar, 40px thread composer). No jsdom in this tree, so no simulated-browser tap-through was possible here — the marker checks prove the code is in the served files, but the parent must do the phone-width live check below.

**NOT live yet — parent action required.** Same constraint as every pass: no git repo in `homework237-port/` and `gh` is not logged in here, so this pass cannot push itself — the parent must push the text files to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route) and wait for the Render redeploy. **Live verification still needed after the deploy:** (a) homepage serves `v=20261208k`; (b) live `styles.css` contains `height: 38px` for `#askInput`/`#askBtn` and `max-height: 120px` for `.ask-chat`; (c) a real phone-width browser screenshot shows the AI box as a small neat strip — single-line input, compact ASK AI button on one line, no big scrollbar under the chips; (d) the Messages AI thread composer is the same compact size. Do not tell the user the phone feel is confirmed until that screenshot check passes.

## 2026-12-09 — Ask HomeWork AI box made small + AI adviser added to Messages — LIVE (commit `98a876c8`)

The founder said: "I also think that AI box is too big. Can you decrease the size of the box and then add the AI adviser to the messages tab too?" Then, as a follow-up: the AI box should NOT have too many explanations — just visible enough that it is an AI assistant, no long "what I can do" paragraphs.

**Home box — compact and minimal.**
- The long explanatory lead paragraph is gone from the page entirely (`data-i18n="askLead"` removed from `public/index.html`; the `askLead` strings stay in the dictionaries, unused, so no language check breaks). What is left is just: the **ASK HOMEWORK AI** label + **AI ADVISOR — JOBS & HOUSES** badge, the suggestion chips, the short input prompt ("Ask the AI about a job or a house…") and the chat itself.
- Size: padding 1rem → 0.6rem 0.75rem, heading 1rem, chat area max-height 320px → **160px**, bubbles 0.95rem → 0.9rem, input/buttons 40px tall, chips on one horizontally scrollable row instead of a 6-chip block. The box stays readable and usable on phone and laptop, and the feed is visible below it.
- Bonus fix in the same pass: the static HTML fallback for Ask chip 6 still read "Before paying for a house" — now "How do I check a house before moving in?" (the live i18n strings already said that; only the pre-JS fallback was stale).

**Ask HomeWork AI in the Messages tab.**
- A pinned **ASK HOMEWORK AI** chat sits at the top of the Messages conversation list (🤖 avatar, AI tag, preview = the AI's last answer or "Ask about jobs, houses, fair prices and scams…"), in every filter (ALL and UNREAD) and even when there are no real conversations yet.
- Tapping it opens a thread with the AI adviser: robot avatar, subtitle "AI ADVISOR — JOBS & HOUSES" (EN/FR/Pidgin), a short hello ("Hello! I'm Ask HomeWork AI. Ask me about a job or a house." — FR/Pidgin equivalents), Ask suggestion chips as quick replies, and the composer asks the AI instead of sending a message to a person. The voice-note button is hidden in the AI thread (it is not a person).
- It shares the Home box's conversation (`state.askHistory`) and the same `/api/ask` endpoint, so a question asked on Home continues in Messages and vice versa. It never touches `/api/messages` — `AI_PARTNER_ID = '__ask_homework_ai__'` is a client-side marker only, never a user id, never sent to the server. Listing cards an answer finds are shown in the thread too.
- Polling cannot wipe it: `loadMessages()` re-renders the AI thread only when the shared history grew (`aiRenderedCount`), never while an ask is in flight (`askInFlight`, so the "Thinking…" bubble survives), and the thread composer locks to one ask at a time. Leaving the thread restores the voice button and the "Write a message…" prompt.
- Home box untouched as a place to ask: it is still there, just smaller.

**Files changed:** `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`. Cache-buster bumped `v=20261208i` → `v=20261208j` (app.js + styles.css). No server/schema change, no binaries, no payment wording touched (Apply + Send Message only, unchanged).

**Verification done here.** `node --check` clean on app.js/server/test; `npm test` **273 passed, 0 failed** (was 270; +3 new checks: compact minimal box, AI in Messages, chip-6 fallback). No jsdom in this tree, so no simulated-browser tap-through was possible here — the marker checks prove the code is in the served files, but the parent must do the phone-width live check below.

**LIVE — pushed and verified 2026-12-09.** Commit `98a876c894f463c4fd4fedd9d7652cd4c3f4f8b7` ("Make Ask HomeWork AI box compact and minimal, add the AI adviser to the Messages tab"), GitHub `lilrodx/HOMEWORK237` main, on top of `eeafa2b1` (PWA install fix); sync record updated (39 entries). Render auto-deployed. Fresh live checks after deploy: homepage 200 with `v=20261208j` (no `v=20261208i`), no `data-i18n="askLead"` paragraph, no "Before paying for a house"; live `app.js` contains `AI_PARTNER_ID` / `aiConvoRow` / `renderAiThread` / `isAiThread` / `aiChatHello`; live `styles.css` contains the 160px chat, compact padding, scrollable chips and `.convo-row.ai-convo`; `/health` ok, stats unchanged (jobs 2, houses 1, users 10). Live `/api/ask` as the test seeker answers "how are you?" conversationally (intent `chat`) and "plumber in Douala" with the real live job (50,000 FCFA) — so the Messages AI thread has a working adviser behind it. **Not verified by a live browser at phone width** (no browser access in this pass): the parent still needs the phone tap-through — (a) Home box visibly smaller, (b) Messages shows the pinned ASK HOMEWORK AI chat, (c) tapping it opens the AI thread and a typed question gets a real reply there. Do not tell the user the phone feel is confirmed until that tap check passes.


## 2026-12-09 — PWA install icon fix — "I can't see the install icon" — text pushed; 2 icon binaries need browser upload

The founder could not see the install icon. Diagnosis (checked live 2026-12-09): the manifest itself was fine — `manifest.webmanifest` is served as `application/manifest+json` and the site links it — but four things blocked the install prompt: (1) `manifest.json` did not exist (returned the homepage HTML via the SPA fallback); (2) the manifest had no 192px icon (only 512 + 180), and Chrome requires a 192px icon; (3) no service worker was registered, which Chrome requires before it offers "Install app"; (4) there was no visible INSTALL APP button and no `beforeinstallprompt` handling.
- New: `public/manifest.json` (same content as the webmanifest, now with 192/512/maskable icons) and `public/manifest.webmanifest` updated to the same icon set; `public/sw.js` (minimal: caches the app shell, never caches `/api/` or `/uploads`, network-first); `public/icon-192.png` (25,180 B, resized from favicon) and `public/icon-512-maskable.png` (69,919 B, logo on white with safe-zone padding), both generated from the approved two-hands favicon.
- `public/index.html`: iOS install meta tags (`mobile-web-app-capable`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-title`); a 📲 INSTALL APP button + note under the hero trust line, and an INSTALL APP row + note in Menu / Settings. Cache-buster bumped `v=20261208h` → `v=20261208i` (app.js + styles.css).
- `public/app.js`: `initInstallApp()` — registers `/sw.js`, captures `beforeinstallprompt`, shows Chrome's install prompt on tap; on iPhone (no prompt exists) the tap shows the Share → Add to Home Screen steps; when already installed (standalone) the buttons hide and a note says so. New i18n keys (`installApp`, `installAppLabel`, `installIosSteps`, `installBrowserSteps`, `installAdded`, `installDone`) in EN/FR/Pidgin.
- Verified locally: `npm test` **270 passed, 0 failed**; `node --check` app.js + server/index.js OK; manifests parse as JSON; local static serve: manifest.json 200, manifest.webmanifest 200, sw.js 200, icon-192.png 200, icon-512-maskable.png 200, index contains both install buttons, app.js contains `beforeinstallprompt`.
- Push: text files only via snapshot push (index.html, app.js, manifest.json, manifest.webmanifest, sw.js, PORT_STATUS.md). The 2 icon PNGs cannot go through the text-only snapshot push (connector `create_or_update_file` takes text only) — they need the browser upload route into GitHub `public/` (same filenames). **Until those 2 files land, Chrome still will not offer the install prompt** — the manifest references `/icon-192.png`, which would 404. After the upload, Render redeploys and the live check must be: `/manifest.json` returns real JSON (not HTML), `/sw.js` 200, `/icon-192.png` 200 image/png, and a real Android Chrome browser shows the install prompt / INSTALL APP button works.
- Note: this push sits on top of the parallel "suggested updates" push (commit `8144cb39`, cache-buster `v=20261208h`); the local files pushed here include that work plus the install fix. If that agent pushes again afterwards from its own copies, it will overwrite the install fix — re-sync before any later push.

## 2026-12-09 — "Add all the suggested updates" — FIX FIRST + email + social sign-in + class guide — done locally, NOT live yet (parent handles the push)

The founder said "Add all the suggested updates" (2026-12-09 13:51 WAT). This pass does the FIX FIRST items, wires forgot-password email, adds Google/Facebook sign-in code, and writes the class-test guide. `npm test` **270 passed, 0 failed** (was 264; +6 new checks). Cache-buster bumped `v=20261208g` → `v=20261208h` (app.js + styles.css).

**1. JOBS/HOUSES tab linger — fixed.** Cause: `loadFeed()` only rendered when the new fetch returned, so the old tab's cards stayed in the DOM. Fix (`public/app.js`): a `state.feedGen` generation counter; `loadFeed()` clears `#feed` (and the role feeds) immediately and shows a loading state, then `loadFeedPage(append, gen)` drops any stale response whose generation no longer matches. The correct list replaces the old one at once.

**2. Landing "FRESH ON HOMEWORK237" false empty state — fixed.** Cause: `renderLandingPreview()` did `(…jobs/houses) || []`, turning "still loading" (`null`) into an empty list, so "No jobs posted yet" flashed while the fetch was in flight. Fix: the `null` sentinel is kept; while `items === null` the preview shows the loading line, and a new `landingError` flag shows the "unavailable" line (not "no jobs yet") if the fetch fails.

**3. Refresh landing place — fixed.** All three boot `restoreDashboard()` calls in `public/app.js` now restore `'home'` instead of `savedUi.tab || 'home'` / `readUiState().tab`. A refresh lands straight on the Home feed, never on Menu/Settings. The strict rule still holds: a refresh never shows the landing/welcome page (only an invalid token does).

**4. Profile-picture upload — PROVEN LIVE (no code change needed).** Tested 2026-12-09 ~13:54 WAT against the live site with the test seeker `messaging-test-20261208@example.com`: PATCH /api/profile with a JPEG avatar returned avatar_url `https://ckboptlbixenzlupnxok.supabase.co/storage/v1/object/public/listing-photos/1796820843167-55f31e.jpg` — HTTP 200, real JPEG 400×400, no "signature verification failed". A listing-photo upload was proven the same way: a fresh test employer posted a job with a photo (photo_url `…/1796820857462-mqscfx.jpg`, 200, real JPEG 600×400). Test job deleted afterwards via DELETE /api/listings/job/:id, test avatar removed, test employer account deleted — live stats back to jobs 2, houses 1, users 10. The Supabase service-role key fix from 2026-12-08 evening is what made this work; nothing in the code was changed for it.

**5. Forgot-password email — code wired, sender needs the owner's one-time setup.** Research: Resend's free tier cannot email arbitrary users without a verified custom domain (no domain yet), SendGrid has no permanent free tier (60-day trial, then $19.95/mo), Supabase Auth email is 2/hour to team members only. Chosen: **Gmail SMTP via Nodemailer (free, 500 recipients/day, no domain needed)**. `server/index.js` now has `emailConfigured()` / `mailer()` / `sendResetEmail()`; POST /api/auth/forgot-password sends the 1-hour link by email when `GMAIL_USER` + `GMAIL_APP_PASSWORD` are set, and falls back to the owner-link message when they are not (the endpoint never reveals whether the account exists, and a mail failure never breaks it). `/health` now reports `emailConfigured`. `render.yaml` + `.env.example` document the new vars; the reset lead copy (EN/FR/Pidgin, `public/index.html` + `public/app.js`) now says the link goes to the email, and to ask the owner only if it does not arrive. **Owner must do (once, ~5 min):** turn on 2-Step Verification on the owner email, generate a 16-character App Password (Google Account → Security → App passwords → Mail, name it HomeWork237), add `GMAIL_USER` + `GMAIL_APP_PASSWORD` in Render → homework237 → Environment (never in chat or GitHub), then test a reset for his own email. **NOT VERIFIED live yet:** no real reset email has been sent — it cannot be until he adds the app password. Keep `POST /api/admin/reset-link` as the fallback. Later, when a domain is bought, swap to Resend (RESEND_API_KEY).

**6. Faster sign-up — Google + Facebook code built (env-gated); phone login NOT built.** `server/index.js` now has the OAuth 2.0 authorization-code flow for both providers (no new dependency, plain fetch): GET /api/auth/google and /api/auth/facebook redirect to the provider (role from `?role=seeker|employer|landlord`), the callback swaps the code for the profile, finds or creates the account (linked by `google_id`/`facebook_id`, or by email), and redirects to `/#oauth-token=<jwt>` — the token travels in the URL hash, never in server logs. If the account has 2FA on, the redirect carries a 5-minute temp token (`/#oauth-2fa=`) and the client shows the code box. `db/schema.sql` adds `google_id` / `facebook_id` (unique, nullable) to `users` plus `ALTER TABLE … ADD COLUMN IF NOT EXISTS` so the live database gets them on the next deploy; social accounts store a random unusable password hash. The login/register forms now have CONTINUE WITH GOOGLE / CONTINUE WITH FACEBOOK buttons (`data-oauth`, EN/FR/Pidgin, `.social-row` CSS) and the note now says sign-in works once the owner adds the app keys. **Owner must do (before it works):** create a Google Cloud OAuth client (redirect URI `{APP_URL}/api/auth/google/callback`) and a Meta for Developers Facebook app (redirect URI `{APP_URL}/api/auth/facebook/callback`), then put `GOOGLE_OAUTH_CLIENT_ID` / `GOOGLE_OAUTH_CLIENT_SECRET` / `FACEBOOK_APP_ID` / `FACEBOOK_APP_SECRET` in Render Environment. No credentials exist or were invented. **NOT VERIFIED live:** the OAuth round-trip cannot be tested until those keys exist; tests only prove the unconfigured endpoints answer 400 "not set up yet" without breaking email+password login. **Phone/SMS login is not built** — it needs a paid SMS provider (e.g. Twilio) and a budget decision; no provider was chosen.

**7. Class test guide — written.** `CLASS_TEST_GUIDE.md` (port root, shareable): create account, post, apply, message, profile/language/Ask AI, and the refresh test, plus what to report back. Nobody was contacted.

**8. Domain — researched, NOT bought, no money spent.** Checked 2026-12-09 (prices change; confirm at checkout): **homework237.com is likely available** (RDAP registry returns 404 = not registered; no site found) but that is indicative, not conclusive — confirm with a live registrar search before deciding. **homework237.cm is not verified** (could not be checked via RDAP; check on an ANTIC-accredited registrar). Prices: **.com ~$11.81/yr flat at Porkbun** (recommended; same price on renewal, free WHOIS privacy) or ~$11.17/yr at Cloudflare Registrar; **.cm 7,000 FCFA/yr (~$12) via ZoomLab or Point.cm** (ANTIC-accredited, Mobile Money payment) — never buy .cm internationally (Namecheap $140.98 first year / $172.98 renewal); **.ca ~$9/yr at Porkbun, but eligibility is uncertain** — .ca needs Canadian citizenship/PR or a Canadian organisation, and a study permit alone likely does not qualify. Recommendation: **homework237.com via Porkbun (~$11.81/yr)**, with .cm as a later second buy. To point it at Render (no code changes): Render → Settings → Custom Domains → add the domain; at the registrar add A record `@` → `216.24.57.1` and CNAME `www` → `homework237.onrender.com`, delete any AAAA records, and if using Cloudflare DNS keep the proxy off ("DNS only") until Render issues the free Let's Encrypt certificate. Do not buy without the founder's decision.

**9. Small polish — re-checked live 2026-12-09.** All 10 landing images return 200 image/jpeg: hero aerial (329,189 B), builders-plans banner (165,090 B), founder passport crop (175,495 B, md5 768b1a7fdb3d42bc0ed9df8e14b0ed17 — the approved 4:5 centred crop), real-estate keyboard, market, builder-at-work (177,598 B, the Find Work card photo), apartment, living-room, tailor, Kampala crafts. Logo (137,208 B webp), favicon (78,556 B png) and social preview (115,103 B png) all 200. Live `app.js` has zero MTN/Orange Money/PAY/RESERVE/MY PAYMENTS matches — payment stays removed; listings show only APPLY and SEND MESSAGE, with real prices (Spécial Delicacies 5,000 FCFA, Plumber 50,000 FCFA, House for rent 120,000 XAF/month). Founder photo keeps 4:5 proportions centred on phone width (object-fit/position centre). Two local orphan files are NOT referenced by the site and NOT in GitHub: `public/images/carpenter-workshop.jpg` (replaced by builder-at-work) and `public/images/plumber-at-work.jpg` (the plumber job's live photo is the Supabase upload instead) — harmless, no action needed.

**Files changed:** `public/app.js`, `public/index.html`, `public/styles.css`, `server/index.js`, `db/schema.sql`, `test/e2e.js`, `render.yaml`, `.env.example`, `PORT_STATUS.md`, `CLASS_TEST_GUIDE.md` (new). `package.json` + `package-lock.json` gain `nodemailer@6.10.1`. No binary files changed, so no browser upload is needed for this pass.

**NOT live yet — parent action required.** Same constraint as every pass: no git repo in `homework237-port/` and `gh` is not logged in here, so this pass cannot push itself — the parent must push the text files to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route) and wait for the Render redeploy. **Live verification still needed after the deploy:** (a) `/health` shows `emailConfigured` (false until the Gmail app password is added — that is expected); (b) `app.js?v=20261208h` is served and contains `feedGen` / `landingError`; (c) JOBS/HOUSES tab switch replaces the list at once in a real browser at phone width; (d) the landing preview shows a loading line, never "No jobs posted yet", while loading; (e) refresh while logged in lands on the Home feed; (f) the Google/Facebook buttons are visible and answer "not set up yet" until the keys are added. Do not tell the user it is live until that fresh live check passes. **Still blocked, with exact cause:** the real forgot-password email cannot be verified until the owner creates the Gmail App Password (step 5 above); the Google/Facebook round-trip cannot be verified until he creates the OAuth apps (step 6 above); phone login needs a paid SMS provider choice.


## FULL NAME — a young developer everywhere (supersedes the short "a young developer" correction) — done locally, NOT live yet (parent handles the push)

The founder said on a voice call: "In fact, use my full name from my portfolio." His full name from his live portfolio is **a young developer**. Every founder naming on the site now uses it, with the hyphen in a young developer kept: founder caption "FOUNDER — a young developer", quote "I'm a young developer, a first-year software student…", bio, "Built by a young developer", "see a young developer's portfolio", footer, reset-password lead, and the Ask HomeWork AI identity lines — in EN, FR and Pidgin. Artist name LIL ROD X and email the owner email unchanged. Grep proof locally: zero "a young developer", zero standalone "a young developer", 41 occurrences of "a young developer" across `public/`, `server/`, `README.md`, `test/e2e.js`.

**Founder photo in the same pass:** the approved passport crop is now the local `public/images/founder.jpg` (1000×1250, 175,495 bytes, md5 768b1a7fdb3d42bc0ed9df8e14b0ed17 — copied from `founder-passport.jpg`, which is kept as well). It replaces the old tight crop (135,495 bytes, md5 fbc764c51ab7ce9ec54874d8b3440110) that was still live at the last check. The parent's browser task to upload it was already running; the binary must reach GitHub `public/images/founder.jpg` via the browser route (binaries cannot go via text snapshot push). The founder-figure CSS keeps the same 4:5 proportions and centres him on phone width (object-fit / object-position centre, no squishing). Portfolio photo untouched.

**Files changed:** `public/index.html`, `public/app.js`, `server/index.js`, `README.md`, `test/e2e.js`, `PORT_STATUS.md`, `IMAGE_SOURCES.md`, `public/images/founder.jpg` (binary — passport crop). `npm test` **264 passed, 0 failed**.

**NOT live yet — parent action required.** No git repo exists in `homework237-port/` and `gh` is not logged in here, so this pass cannot push itself — the parent must push the text files to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route, as in all previous passes) and wait for the Render redeploy, and make sure the founder.jpg binary lands via the browser route. Push the latest combined files, not an older snapshot — the payment-removal, endless-chat and notifications passes are also awaiting their push in the same local tree. **Live verification still needed after the deploy:** open https://homework237.onrender.com, confirm the homepage contains "a young developer" and zero "a young developer" (except the email address), and confirm `/images/founder.jpg` returns 175,495 bytes with md5 768b1a7fdb3d42bc0ed9df8e14b0ed17 and renders centred. Do not tell the user it is live until that fresh live check passes.

## NOTIFICATIONS — website version (bell + live poll + browser alerts + per-type settings) — done locally, NOT live yet (parent handles the push)

The founder asked on a voice call: "Can you make it to have notifications like on your phone — like if they send you a message or if you see a job listed the notification comes to your phone. Or that works only on the app?"

**Honest answer built into the site (not a fake push).** A plain website cannot wake a phone when it is closed — real push notifications like that need the native mobile app later. What the website can do, and now does: in-app notifications (bell + unread badge + list in Menu), a live re-check every 30 s while logged in so the badge updates by itself, browser pop-ups while the site is open (with the user's permission), and saved-search alerts. The settings box in Menu says this plainly in EN/FR/Pidgin, so nobody is promised a closed-phone push the website cannot deliver. A PWA manifest (`public/manifest.webmanifest`) is now served so the site can be added to the home screen — the step that makes browser alerts usable on a phone until the app exists.

**What was already there (not new):** the `notifications` table, the bell + badge, the Menu list with mark-all-read, server `notify()` on messages / applications / new jobs and houses in the city, and saved searches with live match counts.

**What this pass added.**
- **Per-type settings, server-enforced** — new `notification_settings` table (`db/schema.sql`, created by `initDb()` on startup, so the live database gets it on the next deploy): messages, new_listings, applications, saved_searches (all ON by default), browser (OFF until permission is granted). `GET /api/notification-settings` / `PATCH /api/notification-settings`. `notify()` now checks the setting before inserting, so turning a type off really stops that kind of alert. Settings are deleted with the account.
- **Saved-search alerts on new posts** — `notifySavedSearchMatches()` runs when a job or house is posted: every seeker whose saved search actually matches (same words, same city, within their max price) gets a `saved_search` notification, in addition to the existing city-wide new-listing alert.
- **Live polling + browser alerts (client)** — `startNotifPolling()` re-checks `/api/notifications` every 30 s while logged in (never while hidden, stops on logout); a notification that arrives during a poll shows as a browser `Notification` pop-up and, for a new message, an in-app toast — but only when phone alerts are on AND browser permission was granted, and never for notifications that were already there when the user logged in.
- **Settings UI (Menu, EN/FR/Pidgin)** — a NOTIFICATION SETTINGS box under the notifications list: 4 switches (messages / new jobs & houses in my city / application updates / saved-search alerts), a TURN ON PHONE ALERTS button (asks the browser for permission, then saves `browser: true`), a status line, and the honest closed-phone note. Each switch saves straight to the server.
- Cache-buster bumped `v=20261208f` → `v=20261208g` (app.js + styles.css).

**Files changed:** `db/schema.sql`, `server/index.js`, `public/index.html`, `public/app.js`, `public/styles.css`, `public/manifest.webmanifest` (new), `test/e2e.js`, `PORT_STATUS.md`. No binary files changed, so no browser upload is needed.

**Proof, not theory.** `npm test` **264 passed, 0 failed** (was 248; +16 new checks): settings default to all-on/browser-off; turning message + saved-search alerts off stops those notifications (a matching plumber job creates no `saved_search` notification, a message creates no notification); turning them back on makes both arrive; the settings UI, manifest and honest closed-phone note are on the served page; the client wires the 30 s poll, the Notification API and the settings endpoints in all three languages.

**NOT live yet — parent action required.** No git repo exists in `homework237-port/` and `gh` is not logged in here, so this pass cannot push itself — the parent must push the text files to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route, as in all previous passes: `db/schema.sql`, `server/index.js`, `public/index.html`, `public/app.js`, `public/styles.css`, `public/manifest.webmanifest`, `test/e2e.js`, `PORT_STATUS.md`) and wait for the Render redeploy. Push the latest combined files, not an older snapshot — the payment-removal and endless-chat passes are also awaiting their push in the same local tree. **Live verification still needed after the deploy, in a real browser:** send a test message between two accounts and confirm a notification appears (bell badge + list, and a browser pop-up while the site is open with phone alerts on); post a test job matching a saved search and confirm a saved-search notification appears; turn message alerts off in Menu and confirm a new message creates no notification. Do not tell the user notifications work live until that live check passes. Note: a real push to a closed phone is honestly out of scope for the website — that needs the mobile app later.

## MESSAGING FIXED — endless chat (was: "I can only send a message once") — done locally, NOT live yet (parent handles the push)

The founder was chatting with his friend live and it did not work: "When I send a message I cannot receive, the person sending it back cannot send me a message back. And I cannot send another message. So that means I can only send a message once."

**Root causes found — two client bugs; the server was never broken.**
1. **The thread composer could never send.** `openThread()` set `state.threadPartner`, then called `showTab('messages')`, which unconditionally called `loadConversations()`, whose `showConversationsList()` sets `state.threadPartner = null`. So every opened thread lost its partner: the thread showed ALL of the user's messages unfiltered, and the reply composer always hit "Pick a conversation first." The first message works because it is sent from the listing page, not the thread — after that, no more sending was possible. That is the "only one message" bug.
2. **Replies never arrived.** Nothing ever re-fetched the thread: `loadMessages()` only ran when the thread was opened or after your own send. A reply sat invisible until you left the thread and came back. That is the "cannot receive" bug.

**Fix (`public/app.js` only + cache-buster in `public/index.html`).**
- `showTab('messages')` now only reloads the conversation list when no thread is open (`!state.threadPartner`), and `loadConversations()` returns early if a thread is open — an open thread can no longer be wiped.
- Live refresh: an open thread re-fetches every 5 s, the conversation list every 10 s while it is open (unread badges update too). Polling stops on leaving the thread, switching tabs or logging out, never runs while the page is hidden, and skips overlapping fetches so a slow connection cannot stack requests. Returning to a visible tab refreshes once.
- `loadMessages()` keeps the user's scroll place: it only jumps to the bottom if they were already near it or new messages arrived, so a poll never drags them out of old history.
- Sending is safe on a slow connection: the send button locks while a send is in flight (no double-send), and a failed send re-fetches — the message may have been saved even when the request timed out (Render waking up), so the user sees whether it landed instead of sending it twice.
- Cache-buster bumped `v=20261208e` → `v=20261208f` (app.js + styles.css) so a phone cannot keep serving the one-message build.

**Proof, not theory.**
- Live API (real site, two fresh accounts): 6 messages back and forth, seeker ↔ employer, all 201; both inboxes return all 6 in order.
- Behavioural proof (real client code in jsdom against the real local server, logged in as the seeker): thread opens showing only that conversation (1 bubble); 2nd and 3rd messages send from the thread composer with the input clearing and no "Pick a conversation" error; two employer replies arrive by themselves via the 5 s poll with no click or refresh (4, then 5 bubbles); the seeker sends again after receiving (6 bubbles) — endless chat, both directions.
- `npm test` **248 passed, 0 failed** (was 240; +5 new endless-chat server checks and +1 client marker check).

**NOT live yet — parent action required.** No git repo exists in `homework237-port/` and `gh` is not logged in here, so this pass cannot push itself — the parent must push the text files to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route, as in all previous passes: `public/app.js`, `public/index.html`, `test/e2e.js`, `PORT_STATUS.md`) and wait for the Render redeploy. No binary files changed, so no browser upload is needed. **Live verification still needed after the deploy, in a real browser at phone width:** log in as the test seeker, open the thread with the test employer, send two messages in a row, have the employer reply, and confirm the reply appears within seconds without leaving the thread — then reply back again. Do not tell the user it works until that live phone check passes. Note: the payment-removal pass is also awaiting its push — push the latest combined files, not an older snapshot.

## ALL PAYMENT / MOBILE-MONEY REMOVED — done locally, NOT live yet (parent handles the push)

The founder said on a voice call, twice: "And remove this for mobile money I told you. Anything concerning payment." Then, clarified: "Remove everything concerning payment. In the app, just leave apply. Apply and send message. That's all."

**Scope applied.** On a listing, the only actions left are **APPLY** and **SEND MESSAGE**. Removed, in EN/FR/Pidgin:
- The **PAY / RESERVE — TEST** box on the listing detail (MTN / Orange Money method picker, phone field, START TEST PAYMENT button) and its `payForm`/`payBox` code.
- **MY PAYMENTS** in Menu (section, lead, list, confirm/cancel buttons) and `loadPayments()` + `state.payments`.
- The server **`/api/payments` endpoints** (POST / GET / PATCH) — POST and PATCH now 404; GET returns no payment list (unknown GET routes serve the SPA page, as before).
- The **`payments` table** from `db/schema.sql` (live DB still has the old table, now unused — no live data was deleted), the payments row in the founder admin overview, and the payments delete in the delete-account cascade.
- The footer note **"Payments by MTN / Orange Money coming later"** and the Menu note **"MTN / Orange Money payments are in test mode"** (all three languages).
- The Ask HomeWork AI suggestion chip **"Before paying for a house"** → now "How do I check a house before moving in?" (EN/FR/Pidgin).
- Sample seed job conditions that named MTN/Orange Money as the way to be paid → now "Agree the amount in Messages before you start."
- The `.pay-row` style and the "MTN / Orange Money payments" line in `README.md` (now says payments were removed by the founder's decision).

**What was deliberately KEPT (not a payment feature).**
- The listing's **price itself** — PAY AMOUNT (FCFA) / PAY PERIOD on the post form and the pay/rent pill on cards. That is the job's salary / the house's rent, shown so nobody is cheated on price; removing it would remove the price from every listing. Apply and Send Message are the actions; the amount is information.
- The **scam warnings** ("Never pay before you have seen the job or house in person. Never pay an agent fee upfront."), the hero/problem text about agents who "only want their money", and Ask HomeWork AI's scam advice (including its "send MTN/Orange Money first" scam flag in `server/index.js`, server-side only, never shown as a payment option). These warn *against* paying — they are the protection against the agents the founder described, not a payment flow. If he wants even those words gone, say so and they go too.
- Everything else is untouched: jobs, houses, feed, messaging, Ask HomeWork AI, profile, security (2FA, strong passwords, reset/delete account).

**Files changed:** `public/index.html`, `public/app.js`, `public/styles.css`, `server/index.js`, `server/seed.js`, `db/schema.sql`, `test/e2e.js`, `README.md`, `PORT_STATUS.md`. Cache-buster bumped `v=20261208d` → `v=20261208e` (app.js + styles.css) so a phone cannot keep serving the payment build.

**Verification done here.** `node --check` clean on all changed JS; `npm test` **240 passed, 0 failed** (was 238; the old payment tests were replaced with removal checks: POST/PATCH /api/payments → 404, GET returns no payment list, served app.js has no MTN / Orange Money / /api/payments / payForm / payBox / loadPayments / myPayments / payTitle, served index.html has no MY PAYMENTS / paymentsList / MTN, and the detail still offers Apply + Send Message). A grep of the served files finds zero MTN / Orange Money / payment-method mentions.

**NOT live yet — parent action required.** No git repo exists in `homework237-port/` and `gh` is not logged in here, so this pass cannot push itself — the parent must push the text files to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route, as in all previous passes: `public/index.html`, `public/app.js`, `public/styles.css`, `server/index.js`, `server/seed.js`, `db/schema.sql`, `test/e2e.js`, `README.md`, `PORT_STATUS.md`) and wait for the Render redeploy. No binary files changed, so no browser upload is needed. **Live verification still needed after the deploy, in a real browser:** open a job card and a house card — the only actions must be APPLY and SEND MESSAGE (no PAY / RESERVE box, no MTN/Orange picker); open Menu — no MY PAYMENTS section; search the live page for MTN / Orange Money / payment and confirm nothing payment-related remains except the scam warning and the salary/rent amount. Do not tell the user payments are gone live until that fresh live check passes.

## FEED REGRESSION FIXED — "Featured updates but the real feed shows nothing" (root cause found live)

The founder said on a voice call: "Even on the web when I post. Update a featured new today but on the real place for the jobs and houses not showing. Meanwhile it was showing before. What happened?"

**What happened — two latent bugs, both from the same cause, both invisible until the first real listings were posted today (2026-12-08).**
1. `timeAgo()` in `public/app.js` had a local `const t = new Date(...).getTime()` — a NUMBER — shadowing the global translator `t()`. Every branch then called `t('justNow')` / `t('minAgo')` / `t('hAgo')` / `t('dAgo')` on that number, throwing `TypeError: t is not a function`. `timeAgo` is called by every listing card, reel card, message, notification and admin row, so any listing newer than 7 days old crashed its card; `renderFeed` caught it and showed "Could not load listings: t is not a function" with an empty feed. Featured never calls `timeAgo`, which is why the Featured row kept updating with the new posts while the feed stayed empty. The API was fine the whole time (`/api/jobs` 2 jobs, `/api/houses` 1 house, `/api/featured` all 3). The bug was in the code since at least commit 6933ab2 — it only bit once a listing less than 7 days old existed, i.e. the first real posts today. Before that the feed was empty, the empty state rendered without calling `timeAgo`, and nothing crashed — that is why "it was showing before".
2. `renderLandingPreview()` (the "Fresh on HomeWork237" preview on the landing page) referenced `distance` without ever defining it (copied from `listingCard`, which computes it) — `ReferenceError: distance is not defined` every time the preview had listings to show, so the landing preview never rendered a card either.

**Proof, not theory.** Ran the real live `app.js` + live `index.html` in jsdom against the live API, logged in as the test seeker: Featured rendered all 3 listings (House for rent, Spécial Delicacies, Plumber needed in Douala); the feed showed "Could not load listings: t is not a function" with 0 cards; the instrumented stack trace was `timeAgo → listingCard → renderFeed → loadFeedPage`; the landing preview threw `distance is not defined` twice at boot.

**Fix (`public/app.js` only + cache-buster bump in `public/index.html`).** `timeAgo`: local renamed `t` → `ts` (timestamp), all uses updated; the translator `t()` is now called correctly. `renderLandingPreview`: added the same `distance` computation `listingCard` uses (`distance_km` → "X km away", else "in your city" when Near Me matches). Cache-buster bumped `app.js?v=20261208c` → `v=20261208d` (and `styles.css` likewise) so a phone cannot keep serving the broken build.

**Verification done here.** `node --check` clean; `npm test` **219 passed, 0 failed** (was 217; +2 new regression checks: `timeAgo` evaluated from the served `app.js` against fresh timestamps — just now / 5 min / 2 h / 3 d / old date — and a check that `renderLandingPreview` defines `distance` before using it). **Live proof still needed after the Render redeploy (this subagent has no live browser):** log in as a seeker on a phone-sized screen and confirm the 2 jobs render under the JOBS pill and the 1 house under the HOUSES pill, and that the landing "Fresh on HomeWork237" preview shows cards — that is the proof to give the founder, not the test count.

## Delete/edit on PHONE width — done locally, NOT live yet (parent handles the push)

The founder said on a voice call: "on the phone the delete feature is not there. The delete feature for deleting the job, deleting anything [I] did [that] was a mistake, is not there on the phone. So can you make it to be available on the phone? And delete and edit the job and see how the job is moving and stuff."

**Root cause found.** Edit/Delete already existed in code, but only in two places the founder rarely reaches on a phone: (1) the employer/landlord Home section "JOBS YOU POSTED / HOUSES YOU LISTED" (`myListingCard`), and (2) the detail view's "Manage your post" — buried *below* the requirements box and the poster box, so on a long phone page it is far down. Everywhere he actually looks — the public feed, the employer/landlord "BROWSE ALL JOBS/HOUSES" feed (`renderRoleFeed`, added in a later pass), Ask HomeWork AI results, the saved list, and the Reel — `listingCard`/`reelCard` showed only Like/Save, never Edit/Delete, even for his own posts. And message-delete was a tiny plain-text link (0.8rem, no padding, no border) that is easy to miss and hard to tap on a phone.

**What changed (`public/app.js`, `public/styles.css`, `test/e2e.js` only; no server change, no binaries).**
- New shared helper `ownerControls(item, type, withStatus)` + `isMineListing(item)` + `appsForListing(type, id)` + `progressStripHtml(item, type)`, with labels in EN/FR/Pidgin (`yourPost`, `appsReceived`, `noAppsYet`, `feedVisible`, `feedHidden`, `stepPosted/Apps/Reserved/Taken`).
- `listingCard()` now appends the owner controls (with a progress strip) on EVERY own-post card — feed, role feed, Ask results, saved list. `myListingCard()` reuses the same helper with the status buttons (`{ owner: false }` on the inner call, so Edit/Delete are never built twice).
- `reelCard()` gets Edit/Delete in the CTA rail for the owner's own posts.
- Detail view: a new `#manageBox` sits right under the title (photo → title → Manage box), with the progress strip, Edit/Delete (confirmation first, as everywhere) and the status select + Update. The old `actions.before(h)` block is gone.
- Progress strip ("see how the job is moving"): Posted → Applications → Reserved → Taken, with the current step highlighted, plus a plain note — "{n} application(s) received" / "No applications yet" for jobs (counted live from `state.applications`), "Showing in the public feed" / "Hidden from the public feed…" for houses (and for taken jobs). `renderHome()` refreshes applications when an employer opens Home so the count is never stale.
- Withdraw-an-application (seeker Home) and remove-a-saved-listing (Profile → SAVED) already existed and still work; they were not changed, only the phone tap targets around them.
- CSS: owner/manage buttons are at least 44px tall everywhere, two per row at ≤480px (`.owner-controls .btn { flex: 1 1 40%; min-height: 44px; }`); `.bubble-delete` is now a real bordered button (min-height 36px), not a tiny text link.

**Verification done here.** `node --check` clean; `npm test` **217 passed, 0 failed** (was 213; +4 new checks: owner controls + progress strip on feed/reel/detail in all three languages, manage box at the top, 44px/36px tap targets, deleted job gone from the owner's `?mine=true` list too). The delete/edit/status API paths are already covered end-to-end in the suite (employer deletes own job → 403 for a seeker, applications + saved copies cascade away, taken house hidden from the feed).

**NOT live yet — parent action required.** No git repo exists in `homework237-port/` and `gh` is not logged in here, so this pass cannot push itself — the parent must push the text files to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route, as in all previous passes: `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`) and wait for the Render redeploy. No binary files changed, so no browser upload is needed. **Live phone-width browser check still needed after the deploy (this subagent has no browser):** log in as an employer on a phone-sized screen, open your own job in the feed, confirm YOUR POST + the progress steps + EDIT / DELETE POST are visible and tappable on the card, delete a test post with the confirmation, edit a test post, open the detail and confirm MANAGE YOUR POST is at the top, and delete one of your own sent messages from the thread (the Delete button is now a bordered pill). Do not tell the user it works on his phone until that live check passes.

## Account security: 2FA + show/hide password + strong passwords + Settings reset/delete — done locally, NOT live yet (parent handles the push)

The founder said on a voice call: add two-factor authentication when creating a password/account, an eye icon so you can see the password you type, password + confirm with strong-password criteria (letters, numbers, characters), and in the user's Settings a place to reset their password and delete their account. He added on the call: "Don't forget to fix the password verification." That is this pass — password verification is the point of it.

**What was built.**
- **Strong password, enforced on the server and shown live on the page.** At least 8 characters, a letter, a number and a special character. The sign-up, reset and change-password forms all show a live checklist (8+ characters ✓ / letter ✓ / number ✓ / special character ✓ / both passwords match) that ticks off as you type, and the server rejects weak passwords with the same rule (register, reset-password, change-password). The old 6-character minimum is gone. Existing test/seed passwords were updated to strong ones (`Secret123!`, `Sample123!` in the seed — the seed writes the hash directly, so it bypasses the rule).
- **Show/hide password eye (👁/🙈)** on every password field: log-in, sign-up, sign-up confirm, reset password ×2, change password (current/new/confirm), the 2FA turn-off password, and the delete-account password.
- **Password + confirm** on sign-up (server rejects a mismatch, 400), on reset and on change password.
- **Two-factor authentication (2FA, TOTP authenticator app).** No SMS/email sender exists on this site, so 2FA is the standard authenticator-app kind: Menu → Security → SET UP 2FA shows a secret to type into Google/Microsoft Authenticator (or any TOTP app), the user types the 6-digit code it shows, and 2FA turns on. At sign-up there is a checkbox "Turn on two-factor authentication after creating my account" — ticking it starts the setup the first time the user opens Menu → Security. When 2FA is on, log-in is two steps: password first, then the 6-digit code (or a backup code) — the full login token is only issued after the code, via a 5-minute temp token that cannot open the dashboard on its own. Turning 2FA off needs the current password + a code. 8 one-time backup codes are shown once at enable time (stored only as SHA-256 hashes) for a lost phone. If the phone AND the backup codes are lost, the founder can turn 2FA off for that user from the owner admin (`POST /api/admin/2fa-reset`, owner only) after checking who they are. TOTP is implemented in plain crypto (HMAC-SHA1, 30 s steps, ±1 step for clock skew), no new dependency. The 2FA secret is never returned by any API except once at setup; `publicUser` strips it.
- **Settings → Security section (Menu tab, all in EN/FR/Pidgin).** 2FA status + setup/disable, change password (current + new + confirm, with the strength checklist), LOG OUT EVERYWHERE, and DELETE MY ACCOUNT.
- **Change password** (`POST /api/auth/change-password`): current password checked, new password must be strong, and it signs every other device out (token version bump) while returning a fresh token so this device stays logged in.
- **Log out everywhere** (`POST /api/auth/logout-all`): bumps the token version, so every old login token — this device included — stops working. The client then logs out locally.
- **Delete account** (`DELETE /api/auth/account`): needs the current password AND typing DELETE, explains it is permanent (account, jobs/houses, applications, messages, ratings all gone), and the founder account cannot be deleted. Deletion runs in one database transaction and cascades through likes, saved listings/searches, notifications, payments, reports, ratings, messages, applications, jobs and houses.
- **Token versioning** (`users.token_version`): password changes (including reset-password) and log-out-everywhere bump it; the auth middleware rejects tokens with a stale version ("Session expired. Please log in again."). Tokens issued before this field existed (no `v` claim) are still accepted while the version is 0.

**Files changed:** `db/schema.sql` (2FA columns, token_version, backup-codes table), `server/index.js` (strong-password + TOTP helpers, 2FA setup/enable/disable/verify/status, admin 2FA reset, change-password, logout-all, delete account, token version in JWT + auth check), `server/seed.js` (sample password now strong), `public/index.html` (eye toggles, confirm field, strength lists, 2FA login box, register 2FA checkbox, Security section in Menu), `public/app.js` (pwCheck/renderPwRules/wirePwRules, eye delegation, login 2FA step + shared openDashboardTab, register confirm/strength/2FA opt-in, reset strength check, all Security wiring, ~40 new i18n keys × 3 languages), `public/styles.css` (.pw-wrap/.pw-eye/.pw-rules), `test/e2e.js` (+33 security checks; existing passwords updated; one admin-count check and the language tests updated for the new token-version behaviour).

**Verification done here.** `node --check` clean on server/app.js/test; `npm test` **211 passed, 0 failed** (was 175; +36 new checks: 4 weak-password rejections, confirm mismatch, TOTP setup/enable wrong+right code, 8 backup codes, login temp-token flow, wrong+right verify, backup-code single use, change-password wrong/weak/mismatch/ok, old-token invalidation, logout-all invalidation, delete wrong-password/without-DELETE/with-DELETE, deleted account cannot log in, founder cannot be deleted, founder 2FA reset, served-page + app.js markers). Local serve check (server booted with DATABASE_URL=pgmem): `/health` ok, served page contains securitySection, changePwForm, deleteAccountBox, twoFaSetupBtn, twoFactorLoginBox, registerPassword2 and 10 eye toggles; every new i18n key is present in all three languages.

**NOT live yet — parent action required.** No git repo exists in `homework237-port/` and `gh` is not logged in here, so this pass cannot push itself — the parent must push the text files to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route, as in all previous passes: `db/schema.sql`, `server/index.js`, `server/seed.js`, `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`, `PORT_STATUS.md`) and wait for the Render redeploy. No binary files changed, so no browser upload is needed. **Live verification still needed after the deploy, in a real browser:** (a) sign up with a weak password — it must be refused with the checklist; sign up with a strong password + matching confirmation — it works; (b) tap the eye icon on the password fields and confirm the password shows/hides; (c) in Menu → Security, set up 2FA with a real authenticator app, log out, log in and confirm the code step appears and a wrong code is refused; (d) change the password from Settings and confirm the old password stops working and other devices are signed out; (e) confirm the delete-account confirmation panel appears and asks for the password + DELETE (do NOT delete a real user account in testing).

**Feed/refresh bug — not touched by this pass, still the top priority alongside it.** The feed agent's fix (30 s timeout, TRY AGAIN, refresh persistence, strict no-landing-on-refresh rule) is a separate local pass also awaiting its push; this pass does not change any feed code, and the feed/refresh checks still pass in the 211-test run. Do not let this password work replace the listings fix — both need to go live.

# HomeWork237 — port status (2026-12-08, after the user created the accounts)

## Ask HomeWork AI rebuilt as a real conversation — done locally, NOT live yet (parent handles the push)

The founder said on a voice call: "The AI feature is just giving the same response every [time]. Make it responsive, like to respond to basic things and how are you? In fact you should just work like a normal AI. Now it's just giving prompts like — can you make it work like an AI not a chatbot."

**Root cause found.** The advisor had no small-talk branch at all: "how are you?" fell through to the no-listings search answer ("I searched the live listings and found no jobs or houses matching 'how are you?'"), so every greeting got the same canned line. A local HTTP smoke test (booted server on pg-mem, real plumber job + Yaoundé house posted) caught three more bugs the unit suite missed: (1) the saved topic city leaked into later questions, so "thank you" after a Yaoundé question came back with a Yaoundé house listing instead of a chat reply; (2) "what jobs are in Douala?" found nothing, because generic words like "jobs" match no listing field; (3) "how much is a house in Yaoundé?" was answered in Pidgin ("how much" was listed as a Pidgin marker, though it is plain English) and wrongly said the listing was "not in Yaoundé", because "Yaoundé" (é) never matched "yaounde".

**What changed (`server/index.js` + `test/e2e.js` only; no client change, no schema change, no new dependency, no binaries).**
- **Conversation first, in the `/api/ask` handler, before any listing search.** A `detectChatIntent()` layer (normalised EN/FR/Pidgin) recognises: greeting, "how are you?", who are you, who made you, what can you do, your name, "my name is …", thank you, bye, "I'm fine", joke, sorry, "what's up", yes, no, ok. Pure small talk returns a `chat` answer; a greeting WITH a real question ("hello, I need a plumber in Douala") falls through to the normal search.
- **Varied replies, not one canned line.** Each intent has 2–4 replies per language; `chatVariant()` round-robins them by counting that intent in the conversation history, so "how are you?" gets a different answer the second time in one chat. No server state needed.
- **It remembers you.** `chatNameFrom()` reads "my name is Daniel" (EN/FR/Pidgin) from the history, and later greetings use it ("Hello, Daniel!"). The existing topic memory (job/house/city for "what about in Yaoundé?") is unchanged, and "yes" after a topic follows through to that topic's search.
- **It asks clarifying questions.** When a search finds nothing, `clarifyNoMatch()` asks what it missed — which town, or which kind of work/house — instead of only repeating "try a wider search".
- **Three search fixes found by the smoke test.** (a) `chatContent` now uses only THIS question's city, so a saved topic city can no longer turn small talk into a listing. (b) Generic kind words ("job/jobs/work", "house/houses") now score for listings of that kind, and question words ("what", "which", "list", "all", "here") are stopwords — so "what jobs are in Douala?" finds the live jobs. (c) Accent-insensitive matching (`askNorm`/`cityMatches`): a listing in "Yaoundé" matches "yaounde", in scoring, in the fair-price/knowledge city filters, and in the "not in Yaoundé" note. And a question made only of a kind word + a place ("house in Yaoundé?") now only matches listings in that place — a Douala house is not an answer to a Yaoundé question. The follow-up behaviour is preserved: "what about in Yaoundé?" after plumbing still returns the Douala plumber with the plain note that it is not in Yaoundé.
- **Language detection fix.** "how much" was removed from the Pidgin markers (it is plain English too), and `detectAskLang()` now strips punctuation first, so "how you dey?" is Pidgin and "how much is a house in Yaoundé?" is English.
- **The job/house advice is unchanged.** Prices still come only from live listings, never invented (a Yaoundé house question with no Yaoundé listing says so and asks a clarifying question); scam/fair-price/write/guidance/knowledge intents are untouched; it always says it is Ask HomeWork AI, never a person. Voice input goes through the same endpoint, so it benefits too; the client already sends the conversation history.

**Verification done here.** `node --check` clean; `npm test` **238 passed, 0 failed** (was 217; +21 new checks: greetings, "how are you?" + varied second reply, who-are-you, capabilities, thanks, bye, French greeting, Pidgin "how you dey?", name memory, joke, greeting + real question still finds the live job, "yes" follows the topic, clarifying question on no match, no invented Yaoundé price, English not Pidgin for "how much…", "what jobs are in Douala?" finds the job, small talk after a place question stays chat, "who are you?" after a listing question stays chat). Local HTTP smoke test against a freshly booted server (real plumber job 25,000 FCFA in Douala + real house 120,000 FCFA in Yaoundé posted first) — verbatim replies: "how are you?" → "I'm doing well, thank you — ready to help! …" then a second time → "All good on my side — I'm an AI, so no bad days for me! …"; "what jobs are in Douala?" → "I found 1 job … The jobs here pay 25,000 FCFA"; "how much is a house in Yaoundé?" → English, "I found … 1 house … The houses here cost 120,000 FCFA"; "my name is Daniel" → "Nice to meet you, Daniel! …", then "hello" → "Hello, Daniel! …"; "bonjour" → French "Salut, Daniel ! …"; "how you dey?" → Pidgin; "bye" → "Goodbye! Good luck with the job or house hunt …".

**NOT live yet — parent action required.** No git repo exists in `homework237-port/` and `gh` is not logged in here, so this pass cannot push itself — the parent must push the text files to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route, as in all previous passes: `server/index.js`, `test/e2e.js`, `PORT_STATUS.md`) and wait for the Render redeploy. No binary files changed, so no browser upload is needed. **Live verification still needed after the deploy, in a real browser (this subagent has no browser):** log in as a seeker and ask, in one chat: "how are you?" (expect a natural reply, not a no-listings line), "how are you?" again (expect a DIFFERENT reply), "hello", "what jobs are in Douala?" (expect the live plumber job + its real 50,000 FCFA pay), "how much is a house in Yaoundé?" (expect English, the live 120,000 FCFA house, no "not in Yaoundé" note), "who are you?" (expect "I'm Ask HomeWork AI … I'm not a person"), "thank you", "bye". Live data at the start of this pass: `/api/jobs` 2 jobs ("Spécial Delicacies", Yaoundé, 500 FCFA; "Plumber needed in Douala", Douala, 50,000 FCFA), `/api/houses` 1 house (120,000 FCFA, Biyem-Assi, Yaoundé), `/health` ok. Do not tell the user it talks like a real AI until that live check passes.

## Ask HomeWork relabelled "Ask HomeWork AI" — done locally, NOT live yet (parent handles the push)

The founder said on a voice call: "the part for Ask Homework, you have to put Ask Homework AI so that they should know that it's AI they're talking to."

**What changed.** The feature is now labelled "Ask HomeWork AI" everywhere users see it — section heading, tag, intro line, input placeholder, ASK button and aria labels — in all three languages:
- EN: heading `ASK HOMEWORK AI`, tag `AI ADVISOR — JOBS & HOUSES`, lead "Ask HomeWork AI in English, French or Pidgin — by text or voice. It is an AI advisor in the app…", placeholder "Ask the AI about a job or a house…", button `ASK AI`, fail message "Ask HomeWork AI could not answer right now: ".
- FR: heading `DEMANDER À HOMEWORK AI`, tag `CONSEILLER IA — EMPLOIS ET LOGEMENTS`, lead "Demandez à HomeWork AI… C’est un conseiller IA dans l’application…", placeholder "Demandez à l’IA pour un emploi ou un logement…", button `DEMANDER À L’IA`, fail message "Ask HomeWork AI n’a pas pu répondre pour l’instant : ".
- Pidgin: heading `ASK HOMEWORK AI`, tag `AI ADVISOR — WOK & HAUS`, lead "Ask HomeWork AI… Na AI advisor inside di app…", placeholder "Ask di AI about wok or haus…", button `ASK AI`, fail message "Ask HomeWork AI no fit answer right now: ".
- The old "SMART HELPER" tag and the "not an external AI" / "no be outside AI" wording are gone — they contradicted the new label. That includes the `adviceTag` line shown under answers (`server/index.js`, all three languages), now "Advice from Ask HomeWork AI — … it is an AI advisor, not a person." The feature itself is unchanged: same `/api/ask` endpoint, same answers from live listings, same "never invents prices or listings" promise.

**Files changed:** `public/index.html` (static fallback heading/tag/lead/placeholder/aria), `public/app.js` (all three i18n blocks + comments), `server/index.js` + `server/knowledge.js` (comments only), `test/e2e.js` (+2 checks: served page shows ASK HOMEWORK AI + AI ADVISOR; all three dictionaries carry the AI titles/tags/fail messages and no SMART HELPER remains).

**Verification done here.** `node --check` clean on all changed JS; `npm test` **175 passed, 0 failed** (was 173; +2 new checks). Local serve check (server booted with DATABASE_URL=pgmem): `/health` ok, homepage serves heading `ASK HOMEWORK AI`, tag `AI ADVISOR — JOBS & HOUSES`, the new lead, and `/app.js` carries all three titles and all three buttons.

**Honesty note (for the parent, not a user-facing change):** the advisor engine is still a rules-based helper on live listings + general knowledge, not an LLM — the code comment now says "labelled 'Ask HomeWork AI' on the page, not an LLM". The "AI" label follows the founder's explicit instruction; the behaviour and the no-invented-prices promise are unchanged.

**NOT live yet — parent action required.** No git repo exists in `homework237-port/` and `gh` is not logged in here (`gh auth status`: not logged into any GitHub hosts), so this pass cannot push itself — the parent must push the text files to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route, as in all previous passes: `public/index.html`, `public/app.js`, `server/index.js`, `server/knowledge.js`, `test/e2e.js`, `PORT_STATUS.md`) and wait for the Render redeploy. No binary files changed, so no browser upload is needed. Live check at the start of this pass: the live homepage still served the old `ASK HOMEWORK` heading — do not tell the user it says "Ask HomeWork AI" until a fresh live check confirms it.


## Feed stuck on "Loading listings…" + refresh drops you back — FIXED locally, NOT live yet (parent handles the push)

The founder reported on a voice call, twice, that posted jobs/houses never appear in his feed — it sticks on "Loading listings…" and never opens — and that every refresh throws him back to the Find Work / Find a Home chooser, then strictly: when logged in, a refresh must NEVER send him back to the landing/welcome page under any circumstance; the only way back is a deliberate tap (Menu → View Landing Page).

**Root causes found (live evidence).** The server is innocent: live `/api/jobs` returns 200 with the 2 real jobs, `/api/houses` 200 (empty — nobody has posted a house yet), `/api/featured` 200, `/health` 200, and live `app.js` is byte-identical to the local port. The bug is client-side, three ways:
1. `api()` had NO timeout. Render's free tier sleeps after 15 min idle and can take a long time to wake; the first fetch hung, the feed showed "Loading listings…" and there was no error and no retry.
2. `loadFeedPage()` had a `state.feedLoading` guard with no expiry: one hung fetch left the flag stuck on `true` forever, so every later load returned at the guard and the feed could never recover — permanently stuck on "Loading listings…".
3. Refresh: after log-in/sign-up the new tab sits on `/?dashboard=1`, and boot always showed seekers the Find Work / Find a Home chooser when that param was present — the param was never stripped, so EVERY refresh re-showed the chooser and `loadFeed()` never ran. Separately, boot only restored the dashboard after `loadMe()` succeeded, and `loadMe()` wiped the token on ANY error — so a network blip or a sleeping server on refresh dropped a logged-in user back to the landing page.

**Fixes (`public/app.js` only, plus 3 new test checks).**
- `api()`: 30 s AbortController timeout; on timeout it throws a plain-words error (`apiTimeout`, EN/FR/Pidgin).
- `loadFeedPage()`: stale-lock guard — a `feedLoading` older than 35 s is cleared and the load retried; `feedLoadedOnce`/`feedError` tracked; a render crash is caught and shown in plain words instead of leaving "Loading listings…" on screen.
- `renderFeed()`: a failed load shows the plain error plus a TRY AGAIN button (`#feedRetryBtn` → `loadFeed()`); a failed later page keeps the listings and appends the error to the status line.
- `renderHome()` (seeker): tapping Home reloads the feed if it never loaded successfully.
- Refresh persistence: `saveUiState()`/`readUiState()` save view/tab/feed filter/mode/role choice to `localStorage` (`hw237_ui`) on every navigation (showView/showTab/role choice/feed pills/setFeedMode); `clearDashboardParam()` strips `?dashboard=1` once the choice is made; logout forgets the saved place.
- Strict refresh rule: boot restores the dashboard AT ONCE from the saved place (before `/api/auth/me` answers), then confirms the token. `loadMe()` now returns `'ok' | 'invalid' | 'offline'` — only a genuinely bad token (`invalid`: the server's "log in" 401 wording) clears the login and shows the landing page; a network failure (`offline`) keeps the token, stays on the dashboard, and retries once after 8 s. First-time seekers (`?dashboard=1`, no saved choice) still get the chooser once.
- New i18n keys EN/FR/Pidgin: `apiTimeout`, `tryAgain`.

**Verification done here.** `node --check` clean; `npm test` **173 passed, 0 failed** (was 170; +3 new checks). Local end-to-end smoke test against a freshly booted server: registered an employer and a landlord, posted a job ("Plumber needed in Akwa") and a house ("2-bedroom flat in Bastos"), then `GET /api/jobs` → 1 item, `GET /api/houses` → 1 item, `GET /api/featured` → 1 job + 1 house — the posted-listings data path works.

**NOT live yet — parent action required.** No git repo exists in `homework237-port/` and `gh` is not logged in here, so this pass cannot push itself — the parent must push `public/app.js` and `test/e2e.js` to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route, as in all previous passes) and wait for the Render redeploy. No binary files changed, so no browser upload is needed. **Live verification still needed after the deploy, in a real browser:** (a) log in as a seeker, confirm the 2 live jobs show in the feed (post a house too and confirm it appears); (b) go to Messages/Profile, refresh, confirm the page stays on that dashboard tab and never shows the landing page or the chooser; (c) with the server asleep, open the feed and confirm it either loads or shows a plain error + TRY AGAIN within ~30 s, never an endless "Loading listings…". Note: live `/api/houses` is currently empty because nobody has posted a house yet — the feed will only show houses once one is posted.

**One product note for the parent (not changed):** employers/landlords never see the public feed on their Home tab by design — `renderHome()` shows them only their own posts ("JOBS YOU POSTED" / "HOUSES YOU LISTED") plus applications. If the founder was checking the feed from an employer/landlord account, that is why he saw no other people's listings. Worth confirming which role account he uses; changing that is a product decision, not part of this fix.

## Founder photo added to the About section (2026-12-08, local — not pushed; parent handles the push)

The founder finally sent his picture, so the empty About space is filled. Source: `workspace/user/media_library/image/meee.jpeg` (1440×2560, black leather jacket, white shirt and tie, by a wooden door). Cropped to focus on him — crop box (260,1020)–(1180,2380), 920×1360 — ceiling and light switch cut out, same crop style as the portfolio photo; verified by viewing the crop. Saved as `public/images/founder.jpg` (132 KB, real JPEG).

**Page change (`public/index.html`):** the founder/About section (`#about`) no longer has the `founder--no-photo` class; a `<figure class="founder-figure">` with `<img class="founder-photo" src="/images/founder.jpg" alt="a young developer, founder of HomeWork237">` and a `<figcaption>FOUNDER — a young developer</figcaption>` sits beside the text. Quote, founder text, chips (a young developer / HIS SCHOOL / YEAR ONE · SOFTWARE ENGINEERING) and all other sections are untouched. At ≥700px the section is two columns (photo 0.9fr, text 1.1fr, photo 384px tall); on phones it stacks, photo above text. New CSS: `.founder-figure` margin 0, figcaption small caps, centred. No AI, no credit line on the page; source recorded in `IMAGE_SOURCES.md` only.

**Files changed:** `public/index.html`, `public/styles.css`, `public/images/founder.jpg` (new binary), `test/e2e.js` (+2 checks), `IMAGE_SOURCES.md`. `npm test` is **170 passed, 0 failed** (was 168).

**NOT live yet:** no git repo exists in `homework237-port/` and `gh` is not logged in here, so this pass cannot push itself — the parent must push the text files to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route: `public/index.html`, `public/styles.css`, `test/e2e.js`, `IMAGE_SOURCES.md`), upload the binary `public/images/founder.jpg` to `public/images/` via the browser, and wait for the Render redeploy. **Binary file for browser upload: `~/workspace/homework237-port/public/images/founder.jpg` (135,495 bytes, 920×1360 JPEG).** No live-browser check was possible from this subagent; the parent should verify live after the deploy: open https://homework237.onrender.com at phone and desktop width, confirm the founder photo displays as a real JPEG next to the quote with the FOUNDER — a young developer caption and no blank space.

## Language picker "IN" → "EN" + way back to your account, both ways (2026-12-08, local — not pushed; parent handles the push)

The user said yes to two fixes: (1) the language picker shows "IN" — it should be "EN" for English; (2) when already logged in there was no way back to the account/dashboard from the landing page — tapping his name / "Hi, [name]" or the logo did nothing, and Menu had no link back to the landing page.

**1. "IN" — root cause found.** There is NO "IN" option anywhere in the code: live and local `index.html` already serve `<option value="en">EN</option>` and the language codes are only `en`/`fr`/`pidgin` (`LANGS` in `public/app.js`). What the user saw was almost certainly the E being clipped: the picker was only `max-width: 4.6rem` (4.2rem on phones) with almost no right padding, so on his phone the native dropdown arrow sat on top of the first letter and "EN" read as "IN". Fix: picker widened to `max-width: 5.4rem` (5rem on phones), `min-width: 4.4rem`, `padding: 0.2rem 1.15rem 0.2rem 0.35rem` (room for the arrow), `white-space: nowrap`. Option labels unchanged, exactly as asked: EN / FR / Pidgin — in the top-bar select and "English / Français / Pidgin" in Menu. The slim 48px/44px top bar is untouched.

**2. Way back to your account — both directions, now wired.**
- Landing page, logged in: the HomeWork237 logo (`#brandLink`, was `data-nav="landing"`) now goes to the dashboard when logged in, and to the landing page when logged out. The "Hi, [name]" chip (`#userChip`) is now a real `<button>` (was a plain `<span>` with no handler) and tapping it goes to the dashboard; its tooltip says "Back to your dashboard" (translated EN/FR/Pidgin via `backToDashboard`).
- Dashboard → landing page: Menu / Settings has a new row — LANDING PAGE → VIEW LANDING PAGE (`data-nav="landing"`, same wiring as the other nav links), translated in all three languages (`landingPage` / `viewLandingPage`).
- Both use the existing `goTo('app')` / `goTo('landing')`; `goTo('app')` falls back to the login screen if somehow logged out. Nothing else about navigation changed: HOME / ABOUT / CONTACT still go to the landing page sections, and the new-tab login flow is untouched — after log-in the landing tab stays open and, because the token is shared in localStorage, the "Hi, [name]" chip and logo are live there too.

**Files changed:** `public/index.html` (brand id, userChip button, Menu landing row), `public/app.js` (i18n keys `landingPage`/`viewLandingPage`/`backToDashboard` in EN/FR/Pidgin, brand + chip click handlers, chip tooltip), `public/styles.css` (wider `.lang-select`, `.user-chip` button styling), `test/e2e.js` (+1 check, compact-bar check updated to 5.4rem). `npm test` is **168 passed, 0 failed** (was 167). `node --check` clean on app.js and the test file.

**NOT live yet:** no git repo exists in `homework237-port/` and `gh` is not logged in here, so this pass cannot push itself — the parent must push the text files to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route, as in all previous passes: `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`) and wait for the Render redeploy. No binary files changed in this pass, so no browser upload is needed.

**NOT verified live, and why:** no live-browser check was possible from this subagent (no browser, no headless Chromium). Served-code markers + the full test suite only. The parent should verify live in a real browser after the deploy: (a) log in (dashboard opens in its new tab), switch to the landing tab, confirm the picker shows "EN" clearly and tapping "Hi, [name]" and the logo both return to the dashboard; (b) from the dashboard Menu, tap VIEW LANDING PAGE and confirm it goes back to the landing page. Also worth a glance that the picker still reads EN on the user's phone, since the "IN" was a clipping/misread issue, not a wrong value in the code.

## Find Work photo replaced + log-in now opens the dashboard in a new tab (2026-12-08, local — not pushed; parent handles the push)

The user said the Find Work card photo "is just a workshop that is there" and asked if it could be replaced, and asked whether the separate-tab login feature was actually in place.

**1. Find Work card photo — replaced.** The carpenter-workshop photo is gone from the card. The new photo is `public/images/builder-at-work.jpg` (1200×903, 178 KB, real JPEG): a builder in a white hard hat and yellow hi-vis vest laying red bricks at work on a building site in Cameroon, second worker watching — a worker actually doing a job, not an empty workshop. Real captured photograph, no AI. Source: ACP-EU Development Minerals Programme, https://developmentminerals.org/wp-content/uploads/2026/05/20-CA-1.jpeg (see IMAGE_SOURCES.md — licence not stated as free on the source page; Pexels bricklayer close-up 32913797 is the vetted free-licence fallback if ever needed). Alt text: "A builder laying bricks at work in Cameroon". His three photos and all other cards untouched. The old `carpenter-workshop.jpg` file was deleted from the port; it must also be deleted from the GitHub repo. No Nigeria location labels anywhere — the card has no place name at all.

**2. Separate-tab login — verified live, then extended.** Live check (2026-12-08 ~20:26 WAT, served `/app.js`): sign-up new-tab WAS already live — the register handler opens `about:blank` in a new tab synchronously on submit, navigates it to `/?dashboard=1` on success, and the original tab stays on the landing page with the toast "Your dashboard opened in a new tab — this page stays here."; `?dashboard=1` on load shows seekers the Find Work / Find a Home choice and employers/landlords their dashboard home. But LOG-IN was still same-tab (the original build deliberately left it unchanged). The user asked "when you log in it opens separately", so log-in now uses the exact same pattern: opens the new tab on the submit click, navigates it to `/?dashboard=1` after a successful login, original tab returns to the landing page with the same toast; if the browser blocks the tab it falls back to the same-tab dashboard and says so; a failed login closes the blank tab and shows the error in place. Token lives in localStorage, shared across tabs on the same origin, so the new tab restores the session on load.

**Files changed:** `public/index.html` (Find Work card img), `public/images/builder-at-work.jpg` (new binary), `public/images/carpenter-workshop.jpg` (deleted), `public/app.js` (login new-tab), `test/e2e.js` (+2 checks + `req()` now returns headers), `IMAGE_SOURCES.md` (new entry + carpenter marked removed). `npm test` is **167 passed, 0 failed** (was 164).

**NOT live yet:** no git repo exists in `homework237-port/` and `gh` is not logged in here, so this pass cannot push itself — the parent must push the text files to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route, as in all previous passes), upload `public/images/builder-at-work.jpg` to `public/images/` via the browser, delete `public/images/carpenter-workshop.jpg` from the repo, and wait for the Render redeploy. Live check at the start of this pass: live homepage still served `carpenter-workshop.jpg` and live `/app.js` had the register new-tab code only.

**Also observed live, NOT part of this task (flagging for the parent):** the live homepage still shows "A DUPLEX · LEKKI, LAGOS" and "APARTMENTS · IKEJA, LAGOS" with alt text naming Lekki/Ikeja, Lagos, Nigeria — the local port already has Douala/Yaoundé labels and a test asserting no Nigeria wording anywhere, so the label-cleanup pass is local-only and still needs its own push. Do not tell the user the Nigeria labels are gone until a live check confirms it.

**Not verified live, and why:** no live-browser check was possible from this subagent (no browser, no headless Chromium). The new-tab login flow is verified by served-code markers + the full test suite only — the parent should have the user log in once on the live site and confirm the dashboard opens in a new tab while the landing page stays put. Founder/About photo space still left empty on purpose, waiting for his picture.

## Social feel on EVERY tab + responsive Profile (2026-12-08, local — not pushed; parent handles the push)

The user asked on a voice call whether the social updates had even reached Profile and Messages: "the social media updates should touch the messaging tab the profile tab and all of that." They had only partly done so — Home had Featured + Reel, Messages had ticks/badges, Profile had a creator header + grid, but the Profile tab was dominated by the always-open edit form, Messages had no way to filter unread, the tab bar showed no unread count, the thread header was a bare name, and Menu had no profile shortcut. All of that is now fixed in this pass; Home/Featured/Reel needed no change.

**Profile tab — responsive and easy to view/use.**
- The edit form now folds away behind a prominent "✏️ EDIT PROFILE" button (label switches to "HIDE EDIT FORM" when open); the profile itself — big photo, verified badge, POSTS · RATING · REVIEWS stats, bio, skills chips — is what you see first. Photo upload/remove, skills, bio, saved listings and the ID badge are unchanged underneath.
- New POSTS / REVIEWS / SAVED segments below the header (same creator-profile idea as Instagram, HomeWork237's own styling): the header always stays visible; only the section below it switches. The listings grid now lives in its own `#profilePostsWrap` so the segments can switch it.
- Phone-width CSS: the profile header wraps instead of squeezing (`.profile-head.creator { flex-wrap: wrap }`, text column `flex: 1 1 220px; min-width: 0`, email `overflow-wrap: anywhere`), avatar 80px (72px on ≤480px), stats gap tightened, grid captions smaller on phones, action buttons full-width on phones.
- "👀 VIEW AS OTHERS SEE IT" button opens the public profile view for your own account.
- New i18n keys in EN/FR/Pidgin: `editProfileBtn`, `hideEditForm`, `viewPublicBtn`, `segSaved`.

**Messages tab — WhatsApp-style throughout.**
- ALL / UNREAD filter chips above the conversation list (`state.msgFilter`, same unread count as the badges).
- Unread badge on the bottom tab bar (`#tabMsgBadge`, 9+ cap) driven by the same unread count; it drops the moment a thread is opened and its messages are marked read (`updateTabMsgBadge()`).
- Thread header is now the partner's photo + name + verification line (verified badge or "ID card not yet verified"), instead of a bare name. Ticks, bold unread, unread badges, quick replies and voice notes are unchanged.
- New i18n keys in EN/FR/Pidgin: `msgFilterAll`, `msgFilterUnread`.

**Menu / Settings — same social feel.**
- Profile mini-card at the top: your photo, name, role · city, and a VIEW PROFILE button that jumps to the Profile tab (`fillMenuProfile()`, refreshed every time Menu opens).
- New "ACTIVITY" heading above Notifications/Payments (`activityTitle` in EN/FR/Pidgin). Language buttons, theme toggle, role, sign-in and log out are unchanged.

**Files changed:** `public/index.html`, `public/app.js`, `public/styles.css`, `test/e2e.js`. `npm test` is **163 passed, 0 failed** (was 161; +1 new marker check for this pass + the landing-photo/filter checks it now includes). `node --check` clean on app.js and the test file. The test harness boots the real server and fetches the served files, so the markers were verified against served HTML/JS/CSS, not just the files on disk.

**NOT live yet:** no git repo exists in `homework237-port/` and `gh` is not logged in here, so this pass cannot push itself — the parent must push the text files to GitHub `lilrodx/HOMEWORK237` main (connector snapshot route, as in all previous passes) and wait for the Render redeploy. The live site (checked 2026-12-08 ~20:15 WAT: homepage 200, `/health` ok, `storageConfigured: true`) still runs the previous build and has none of these markers yet.

**NOT verified live, and why:** no live-browser check was possible from this subagent (no browser, no headless Chromium, no jsdom/playwright on this machine). Phone-width rendering is verified by CSS rules + served markers only — the parent should have the user open Profile, Messages, Home and Menu on a phone-sized screen and confirm each looks social, responsive and easy to use, with no squeezing or empty gaps, before telling him it is done. Founder/About photo space still left empty on purpose, waiting for his picture.

## Compact top bar (2026-12-08, local — not pushed; parent handles the push)

The founder said on a voice call that the top bar looked too big with too much space after the language box was added: the Create Account button too big, the bar too tall. So the header is now slim:

- `.topbar`: padding `0.6rem 1rem` → `0.35rem 0.9rem`, `min-height: 48px` (44px on phones), gap `0.75rem` → `0.5rem`.
- Logo `42px` → `32px` (30px on phones), brand name `1.05rem` → `0.95rem`.
- Nav links `0.85rem` → `0.82rem`, gap `1rem` → `0.75rem`.
- Language picker is now a small inline select: padding `0.45rem` → `0.2rem`, font `0.85rem` → `0.78rem`, max-width `4.6rem`, and the option labels are short codes — **EN / FR / Pidgin** instead of English / Français / Pidgin. Values unchanged (`en`/`fr`/`pidgin`), so `setLanguage()` and the Menu / Settings buttons are untouched.
- Top-bar auth buttons are compact: `.topbar .btn` padding `0.35rem 0.7rem`, font `0.8rem` (was the full-size `0.55rem 1rem` button), so Create Account sits in proportion with Log In, the picker and the theme button.
- Phone: same slim bar, collapses behind the ☰ menu as before; brand name already hidden under 480px.

**Files changed:** `public/index.html` (option labels), `public/styles.css` (topbar + lang-select + ≤720px rules), `test/e2e.js` (+1 check: short option labels, 48px min-height, compact top-bar button rule, 4.6rem picker, 32px logo). `npm test` is **164 passed, 0 failed** (was 162; +1 new check, +1 from a parallel pass). One run mid-work crashed with "email already exists" — a parallel test run colliding on the same port 18081, not a code fault; a clean re-run passed 164/164.

**Live verification still needed after push + Render redeploy:** open https://homework237.onrender.com at desktop and phone width and confirm the bar is slim with tight spacing, all of logo / Home / About / Contact / language picker / Log In / Create Account on one bar, and that switching EN → FR → Pidgin still switches the whole page.

## Dashboard subtitle removed (2026-12-08, pushed live — see report)

The founder asked on a voice call about the line under FIND WORK / FIND A HOME — "Near Douala and across Cameroon. Newest first. Is that really necessary?" — then said "Yes, take it off. Take it off. Take it off." So the subtitle is gone completely in all three languages: `updateDashTitle()` in `public/app.js` now always sets `#dashSub` to `''`, the three `dashSubSeeker` dictionary entries (EN/FR/Pidgin) are deleted, and `#dashSub:empty { display: none; }` in `public/styles.css` hides the element so no blank gap is left under the HOME title. The feed stays simple — search + endless scroll. Untouched on purpose: location still shows on each listing card, the "Near me" button/sorting, the popular-job tabs, and the Featured row (which is still newest-first by design).

**Files changed:** `public/app.js`, `public/styles.css`, `test/e2e.js` (+1 check: subtitle strings absent, `#dashSub` emptied, `#dashSub:empty` rule present, Near Me still wired). `npm test` is **162 passed, 0 failed** (was 161).

**Live verification (2026-12-08 ~20:23 WAT, phone UA):** Render redeployed from commit `ceacb994` after ~4.5 min. Live `/app.js` no longer contains `dashSubSeeker` or the "Near {city} and across Cameroon" string, contains `$('#dashSub').textContent = ''`, live `/styles.css` contains `#dashSub:empty`, `/health` 200, and the Near Me button is still served on the page. Row is gone live; no visual check of a logged-in dashboard was possible from here (subtitle only renders after login).

## Loose ID-card validation (2026-12-08, local — not pushed; parent handles the push)

The founder corrected the strict CNI format on a voice call: "For the format of the ID card, just leave it like that. Any number that they put there just let's approve it if it looks like an ID card number because it's not actually a format for it." So there is now NO enforced CNI format.

**Rule now (`hashIdCardNumber` in `server/index.js`).** After stripping spaces/dashes and upper-casing: 6–20 letters/digits, at least 6 digits, not one character repeated. That approves 7/11/12-digit numbers, letters + digits, and dashed numbers that the old strict rule (8/9/10/17 digits or region code + digits) rejected. Still rejected: too short (< 6 digits, e.g. `12345`, `CE123`), digit-free (`abc`), or one repeated character. Error message is now "That does not look like an ID card number. Enter the number printed on your ID card — at least 6 digits; letters, spaces and dashes are fine." (translated in `public/app.js` via `translateServerError` + `idCardFormatError` in EN/FR/Pidgin).

**Unchanged privacy rules.** Full number is SHA-256 hashed server-side; only the last 4 characters are stored/returned; the number and hash are never returned by any API; the Verified ID badge only means "a plausible ID number was provided", never a government check. Hint text on the page (EN/FR/Pidgin) now reads "Any number printed on your ID card works — just enter it as it appears on the card."

**Files changed:** `server/index.js`, `public/app.js`, `public/index.html`, `test/e2e.js`. `npm test` is **159 passed, 0 failed** (was 154; +5 new loose-acceptance checks). **Live verification still needed after push + Render redeploy:** a plausible ID number (e.g. 7 digits, or letters + digits) saves and gives the badge, and the full number is not exposed.

## Site-wide language setting: English / Français / Pidgin (2026-12-08, local — not pushed)

The user asked for a language setting in Settings that switches the WHOLE
website. It is built now in this port (not pushed — parent handles the
push). `npm test` is **154 passed, 0 failed** (was 116; the CNI validation
tests from the parent's pass are included in that count).

**How it works.** One dictionary in `public/app.js` (`I18N`, ~350 keys × 3
languages) and a `t(key, vars)` helper. Static text is translated through
`data-i18n` / `data-i18n-html` / `data-i18n-ph` / `data-i18n-aria`
attributes in `public/index.html` (205 attributes); dynamic strings
(feed cards, reel cards, detail view, applications, messages, toasts,
empty states, `timeAgo`, status badges via `statusLabel()`) call `t()`
directly. `applyI18n()` re-applies everything and re-renders the open
view (feed, landing preview, open dashboard tab, open listing detail)
with no page reload. The page `<title>` and `<html lang>` switch too.

**Where to switch.** A select in the top bar (landing + auth) and three
buttons — English / Français / Pidgin — in Menu / Settings. Both call
the same `setLanguage()`.

**Persistence.** Choice is saved in `localStorage` (`hw237_lang`) and,
for logged-in users, on the profile (`users.language` — new column,
`alter table … add column if not exists language text check (language
in ('en','fr','pidgin')) default 'en'` in `db/schema.sql`, idempotent).
Server: `PATCH /api/profile` accepts `language` (invalid values → 400),
register accepts `language`, `/api/auth/me` returns it via `publicUser`.
Precedence: a language already picked on this device wins; otherwise the
profile value is adopted on login. Ask HomeWork gets `lang: currentLang`
with each question — the answer follows the UI language, but a question
typed in another language still answers in that language (detection
wins when the question itself is clearly French/Pidgin). Voice input for
Ask uses `fr-FR` / `en-NG` (Pidgin has no speech model of its own) /
`en-US` to match the UI language.

**Pidgin** is real Cameroonian Pidgin, short and natural ("Find work" =
"Find wok", "Find a home" = "Find haus", "Messages" = "Message dem",
"Log in" = "Enter", "My profile" = "Ma profile", "Log out" = "Comot").

**CNI form (extra piece, same pass).** The ID-card field now shows the
standard Cameroon CNI forms: placeholder `e.g. 123456789` plus a hint
under the field in both the sign-up and Profile forms — 8, 9 or 10
digits, the 17-digit number on the back of the new card, or a region
code + digits (e.g. CE123456789) are all accepted. The server validation
itself was done by the parent (8/9/10/17 digits or region-prefix +
9–11 digits, spaces/dashes/case normalised); this pass only added the
user-facing side: `idCardHint`, `idCardExample` and `idCardFormatError`
keys in all three languages, `data-i18n-ph` on both ID inputs, and a
`translateServerError()` helper so the server's 400 ("That ID card
number is not in a recognised Cameroon CNI form…") is shown in the
site language instead of English. The badge stays honest — it only
means a number in a recognised form was provided, never a
government-register check (the existing `idCardNote`/`idPrivacy` text
is unchanged).

**Kept intact:** branding, logo, colours, favicon/og tags, portfolio
link, animations, and all existing features. No money spent, no secrets.

**How to verify.** `npm test` in `homework237-port/` (12 new language
checks: invalid language 400, PATCH language to Pidgin, `/api/auth/me`
returns it, register stores `fr`, Ask follows the `lang` hint for `fr`
and `pidgin`, Ask ignores an invalid hint, Ask still answers in the
question's language when it differs, switch back to `en`, plus 3
frontend marker checks for the selectors, the dictionaries and the CNI
hint). In a browser: open the landing page, switch the top-bar select
to Français or Pidgin and watch the whole page switch without a reload;
log in, switch in Menu / Settings, log out and back in — the choice is
kept; type a bad CNI number (e.g. `12345`) in Profile and the error
appears in the current language.

**Not fully translated, and why.**
- Server error messages that come back as data (e.g. "Wrong email or
  password", the forgot-password "If an account exists…" message,
  photo-upload failures) stay in English, except the CNI format error,
  which is translated client-side via `translateServerError()`. Full
  server-side translation would need the API to know the user's
  language per request.
- `<meta name="description">` and the `og:`/`twitter:` tags stay in
  English — they are page metadata for search/social previews, not
  on-screen text.
- User-generated content (listing titles, descriptions, names, chat
  messages, ratings) is never translated — it is shown as written.
- House-type option values (Room/Studio/Apartment/…) and city names in
  the profile/post forms stay in English because they are stored data
  values, not UI labels.
- The admin overview table headers/rows are raw database field names
  and values (owner-only); only its buttons and headings are translated.

## Profile + photo-upload code hardened and verified locally (2026-12-08)

The live photo uploads fail with "signature verification failed" — already
diagnosed as the wrong `SUPABASE_SERVICE_ROLE_KEY` in Render, not a code
bug. This pass checked whether any code bug was hiding behind it, and made
the failure diagnosable. **No code bug in the Supabase upload path itself
was found** (`storePhoto`/`storeAudio`, bucket name from env, content
types, `getPublicUrl` are all correct), but **four real code bugs were
found and fixed around it**, plus the diagnosis was made visible:

1. **Removing a profile photo left a dangling URL (bug).** `PATCH
   /api/profile` deleted the photo file but kept the old `avatar_url` in
   the database, because the UPDATE used `COALESCE($9, avatar_url)` and
   `$9` was null on remove — so Profile, public profiles, listings and
   Messages showed a broken image. Fixed: `avatar_url = $9` (the value is
   already the current URL when nothing changed).
2. **Replacing a listing photo deleted the old one before the new one
   saved (bug).** `PATCH /api/jobs/:id` and `PATCH /api/houses/:id` called
   `deletePhoto()` first, then `processPhoto()` — so a failed upload (e.g.
   the wrong Supabase key live) lost the old photo while the database
   still pointed at it. Fixed the same way the profile route already was:
   upload the new photo first, delete the old one only after it is safely
   stored. `removePhoto` without a new photo still deletes immediately.
3. **Raw Supabase errors leaked to the user (bug).** Only the profile
   route mapped failures to plain words; posting/editing a job or house
   and voice notes returned the raw `"Photo upload failed: signature
   verification failed"`. Now every photo/audio route returns the same
   plain-words message — *"Your photo could not be saved — the site's
   photo storage needs fixing. Try again later."* (voice notes: the same
   wording with "voice note") — via a shared `sendUploadError()` and a
   `photoError` flag set in `server/db.js`. The raw error is still logged
   server-side only. A corrupt/unreadable image now also fails in plain
   words ("That photo could not be read — please try a different image
   (JPG or PNG).") instead of a raw sharp error.
4. **The footer health check never actually checked health (bug).**
   `loadHealth()` called `/api/health`, which does not exist — it got the
   SPA HTML fallback and printed "online" anyway. Fixed to call the real
   `/health`. The endpoint now also reports photo-storage status:
   `{"ok":true,"app":"homework237","storageConfigured":true/false,"storageBucket":"listing-photos"}`
   — bucket name only, never a key. If `storageConfigured` is false, or
   live uploads fail, the service key in Render is wrong.
5. **A missing photo "loaded" as the app page (bug).** `/uploads` fell
   through to the SPA catch-all, so a deleted/missing photo returned the
   HTML page with status 200 and showed as a broken image. Now
   `/uploads` serves with `fallthrough: false` and missing files return a
   real 404.
6. **Upload errors are now JSON + plain words.** The error middleware used
   to return 400 for every error with the raw message; now a file over
   5 MB says "That photo is too big — please pick one under 5 MB.",
   a non-image says "Only image files can be uploaded.", and anything
   unexpected is a generic 500.
7. **Client preview:** the listing form now previews a newly picked photo
   immediately (like the profile photo already did); the profile form,
   post form and voice-note composer all show the plain-words message on
   a storage failure instead of a raw server error.

Checked and found correct (no change needed): multer limits (5 MB,
image-only for photos, audio-only for voice notes), `storePhoto` /
`storeAudio` (bucket from `SUPABASE_STORAGE_BUCKET`, default
`listing-photos`, correct `image/jpeg` / audio content types,
`getPublicUrl`), avatar shown after save (Profile tab reloads from
`GET /api/profile/:id`, public profiles, listing detail and Messages all
read the same `avatar_url`), and `deletePhoto` (Supabase + local
`./uploads` branches, failures never block a delete).

**Local verification:** `npm test` is **135 passed, 0 failed** (was 116;
+19 new checks: health storage flag + bucket name with no key material,
avatar upload file serves 200, avatar on public profile, avatar carried
on Messages (`sender_avatar_url` equals the uploaded URL), avatar remove
clears `avatar_url` to null + file 404s + public profile shows no photo,
house/job photo files serve 200, corrupt-image replacement fails in plain
words and keeps the old photo + file, good replacement saves the new photo
and deletes the old file, `removePhoto` clears + deletes the file,
non-image rejected (400), over-5 MB rejected (400, "too big"), voice-note
file serves 200, client calls the real `/health` and shows the plain-words
error + listing-photo preview). Independent smoke check of the booted
server: `/health` returns
`{"ok":true,"app":"homework237","storageConfigured":false,"storageBucket":"listing-photos"}`
(no Supabase env vars in the test run, so `false` is correct there) and a
missing upload returns a real 404.

**Still NOT fixed — the exact remaining step for the parent:** put the
correct `SUPABASE_SERVICE_ROLE_KEY` for project homework237 (ref
ckboptlbixenzlupnxok) into Render → service homework237 → Environment →
`SUPABASE_SERVICE_ROLE_KEY` (from Supabase Dashboard → Settings → API,
via the secure flow — never in chat), redeploy, then run the live test
below. The code is ready; only the key is missing. Do not claim profile
pictures work until the live upload test passes.

## Social feel: Reel feed, Featured row, likes, creator profiles, chat ticks (2026-12-08, pushed in this commit)

The user wants HomeWork237 to FEEL like a social app — TikTok /
Instagram / WhatsApp — without copying them. Inspiration only, original
to HomeWork237: same two-hands logo, same white light-theme base with a
little Cameroon green/red/yellow, dark theme kept, no copied logos,
layouts, colours or exact UI. `npm test` is **116 passed, 0 failed**
(was 105).

**Reel mode (TikTok-style, HomeWork237's own look).** A LIST / REEL
toggle on the seeker feed. Reel is a full-screen vertical feed:
scroll-snap cards, one listing at a time, photo first, swipe/scroll to
the next, with endless scroll inside the reel (next page loads near
the bottom). Each card keeps the purpose on screen: big pay/rent in
yellow, place, poster name + ✓ VERIFIED ID, requirements (ID card /
clean record), and quick actions on a right-hand rail — ❤️ Like (with
count), ☆ Save, ↗️ Share on WhatsApp — plus APPLY / MESSAGE and SEE
DETAILS buttons. The normal endless list view is untouched and still
the default; Reel is an extra mode, not a replacement.

**Likes.** `likes` table (one like per user per listing),
`POST /api/likes/toggle` (logged-in only) returns `{liked, count}`.
Feed items now carry `like_count` + `liked` (via an optional-auth
`maybeAuth` — public reads still work without a token). ❤️ button on
every list card and every reel card; the count updates in place.

**Featured row (Instagram-style stories row).** `GET /api/featured`
returns the newest 6 jobs + 6 houses (available only). Shown at the
top of the seeker feed as circular photo chips with a green ring,
yellow outline, NEW badge, title and pay/rent underneath — tap one to
open it. Real listings only, newest first.

**Creator-style profiles.** Profile header reworked: big round photo,
name + verified badge, stats row (POSTS · RATING · REVIEWS), bio,
skills chips. Below it, THEIR LISTINGS as a 3-column photo grid
(`GET /api/profile/:id` now returns `listings` — full rows, coordinates
stripped like every public listing); tapping a tile opens the real
listing detail. Applies to your own Profile tab and to public profiles
opened from a listing or application.

**Messages (WhatsApp-style).** Chat list now shows an unread badge
(green count) per conversation, the last message in bold when unread,
and ✓ / ✓✓ ticks on your last message (✓ sent, ✓✓ seen, green when
read). Threads show "✓ Sent" / "✓✓ Seen" under your own bubbles.
`POST /api/messages/read` marks a thread read when the receiver opens
it (`messages.read_at` column). Quick replies and voice notes are
unchanged and still work.

**Kept intact:** accounts, posting, applying, messaging, Ask HomeWork
advisor, ID verification badge, profile picture, endless scroll,
popular-job tabs, Near Me/location, forgot password, new-tab dashboard
on sign-up, light/dark themes, hero side-by-side, favicon/og tags,
portfolio link. Ask still detects English/French/Pidgin from the
question itself — a full site-wide language setting is still not built.

**Live verification of this push (2026-12-08, after Render auto-deploy):**
commit `7057c1e9dab6cb4174d3b8eb6d4b5a94df7c8223`. Homepage 200
(37,911 B), `/health` ok, `/api/stats` jobs 1, houses 0, users 5.
All new markers present in served HTML/JS/CSS (featuredRow, reelFeed,
feedModeList/Reel, toggleLike, /api/likes/toggle, /api/featured,
/api/messages/read, profileGridHtml, convo-unread, setFeedMode,
renderReel, loadFeatured, featured-row, reel-feed, profile-grid,
tick-read). Logged in as the test seeker
(messaging-test-20261208@example.com): like toggle on the live Plumber
job → `{liked:true, count:1}`, feed then showed `like_count 1,
liked true`, then unliked back to 0 (left clean). `/api/featured`
live returns the Plumber job with `like_count`/`liked`. Employer
profile (`/api/profile/26cfffbf…`) returns `listings: [Plumber needed
in Douala, job]`. Employer marked the thread read
(`POST /api/messages/read` → `{read:1}`); the seeker's sent message
now has `read_at` set (✓✓ Seen), the employer's reply correctly still
unread. Ask regression: "plumber in Douala" → search, 1 job. No
regressions in feed/stats.

**Still broken live, as expected:** profile/listing photo uploads
still fail — the Supabase service_role key in Render is still wrong
(see the section below). `/images/builders-plans.jpg` still returns
SPA HTML and the hero is still the old photo — both need the browser
binary upload.
**Not verified live:** reel swiping, featured row tap, profile grid
tap, and chat ticks at phone width in a real browser — no
live-browser check was possible from this build; do not claim them
until a browser check is done.

## Expanded build: Ask advisor + knowledge base, endless scroll + Near me, forgot password, ID card, payments/notifications, UI/UX redesign (2026-12-08, local — pushed in this commit)

The user said "All. All. And more if you can." plus a string of follow-ups
on the same voice call. Everything below is in this push; `npm test` is
**105 passed, 0 failed** (was 58 after the new-tab + Ask commit).

**Ask HomeWork is now a real advisor** (was a search box). Chat-style panel
on the seeker Home tab — conversation kept in the session so follow-ups
work ("what about in Yaoundé?" keeps the plumber topic). It advises from
live listings and a knowledge base (`server/knowledge.js`: 17 job types,
7 house types, 24 locations, each in English/French/Pidgin with what the
work/house/place involves, skills/docs, advantages, disadvantages, what
to check). It recommends matches and says WHY (city, pay/rent, type);
fair-price advice compares a stated pay/rent with real listed figures
for the same type + city and says LOW / FAIR / HIGH, or honestly "cannot
judge" when there are too few listings; scam advice checks pasted
listings/messages for red flags (pay before seeing, upfront agent fees,
no ID, no reviews, price far below market) with the rule "never pay
before you see the house or meet the employer"; help writing (job post,
house listing, application message) in the user's language; guidance on
documents, first job, viewing a house, budgeting rent. Quick prompt
chips + microphone button (browser speech recognition; plain message if
unsupported). **Honestly labelled a smart in-app helper — NOT an external
AI/LLM, no API keys, no paid services.** If a job/house/place is not in
the knowledge base it says "I don't have details on that one yet" and
lists what it does know — never invents facts. Pay/rent figures come only
from live listings; with no live listings it says so plainly.

**Endless scroll + popular tabs + Near me.** `GET /api/jobs` and
`/api/houses` now page server-side (`?limit=` cap 50, `?offset=`,
`?category=`, returning `{items, total, hasMore}`); the client loads
the next page via IntersectionObserver on `#feedSentinel` plus a Load
more button, with a loading indicator and an honest empty state only
when there really are no listings. Search (300ms debounce, EN/FR/Pidgin
terms, title/city/quarter/category) works with paging. `GET /api/popular`
returns real counts only — job categories and house types with ≥1 live
listing. "📍 NEAR ME" toggle uses browser geolocation (permission
prompt; falls back to the city on the profile if declined; saved in
localStorage). Posters get an optional "USE MY CURRENT LOCATION" button
that fills city/quarter from a reverse lookup. Listings can store
`latitude`/`longitude` (validated −90..90 / −180..180); **exact
coordinates are never sent to other users** — public rows carry only a
rounded `distance_km` when the viewer shared a location, otherwise
"in your city" by city match. Listings without coordinates sort normally.

**Forgot password.** "Forgot password?" link under LOG IN. `POST
/api/auth/forgot-password` (same neutral message whether the email
exists or not), `POST /api/auth/reset-password` with a random token
hashed in `password_reset_tokens`, 1-hour expiry, single-use, old
password stops working. **Real email delivery is NOT wired up yet**
(no SMTP sender configured) — interim path: the owner admin
(the owner email) sees pending reset requests in the admin view
and creates a one-use reset link (`POST /api/admin/reset-link`) to send
to the user (e.g. WhatsApp). To make emails arrive for real, an SMTP /
transactional-email account must be configured later — no account
created, no money spent.

**ID-card number for verification.** Optional "ID CARD NUMBER" field on
the Profile form and on sign-up. Stored **hashed (SHA-256) as
`id_card_number_hash` + `id_card_last4`, never in plain text, never
logged**. Only "ID on file ••••1234" is ever shown; the full number is
never shown to anyone (not even the user after saving), never on public
profiles/listings/messages, never in admin CSV/JSON in full (last 4 +
status only). Saving an ID sets `has_id_card` and shows a "✓ VERIFIED
ID" badge on profiles, listings and in Messages, with the honest note
"ID number provided — not checked against a government register".
Validation is only plausibility (6–20 letters/digits); no real
Cameroonian ID format check is claimed.

**Payments, notifications, saved searches, map view, voice messages,
and more.** MTN / Orange Money payment intent flow — clearly labelled
**TEST payment, no real money moves, no real payment API called** —
recorded in the `payments` table, shown on the listing/application and
in Messages; payee confirms, either side cancels. In-app notification
centre (bell + badge, `notifications` table): new messages, applications
received, application accepted/rejected, new job/house in your city.
Verified badges surfaced on profiles/listings/messages, "NEW ACCOUNT —
NO REVIEWS YET" caution, scam-warning banners on listings and in
Messages. Save a search (`saved_searches`) with live `match_count`.
Map view toggle = location-grouped view ("GROUPED BY PLACE — NO GPS
STORED") — no invented coordinates. Voice notes in Messages
(MediaRecorder → `POST /api/messages/voice`, stored like photos, playable
in the thread). Unread-message counts, application status tracking
(applied → accepted/rejected), quick-reply templates in Messages,
"🚩 REPORT THIS LISTING" (flags for owner admin), "💬 SHARE ON
WHATSAPP" on listing detail (`wa.me/?text=` with title + price + site
URL).

**UI/UX redesign + responsive fit.** Stronger hero (gradient panel,
bolder 900-weight headline, trust strip "✓ VERIFIED ID BADGES · 📷 REAL
PHOTOS · 🛡 NO AGENT FEES UPFRONT", photo height `clamp(260px, 32vw,
420px)`), green-gradient primary buttons, bolder cards (18px radius,
−4px hover lift), premium stat cards, polished empty states. Founder
section untouched — text-only, no photo, still waiting for his picture.
Fluid type (`clamp()` headings/body), `overflow-x: hidden`, max-width
100% on media/inputs, 1120px centred container (1rem side padding on
phone, 1.5rem at ≥960px), 1-column cards on phone / 2 at ≥640px / 3 at
≥960px, hero stacks text-above-photo on phone. `prefers-reduced-motion`
kept. **Live-browser width checks (360/768/1280px) were NOT possible
from this build — verification is served HTML/CSS + responsive rules
only; do not claim "fits all screens" until a browser check is done.**

**Profile-picture bug — diagnosed, NOT fixed by code.** Live test:
`PATCH /api/profile` with a real JPEG as the test seeker returns 500
`{"error":"Photo upload failed: signature verification failed"}`, and a
listing photo upload fails the same way — **all photo uploads fail
live**. Cause: the `SUPABASE_SERVICE_ROLE_KEY` in Render is wrong
(likely the anon key, truncated, or from another project). Code changes
in this build: `storePhoto()` logs the Supabase error server-side
(never the key) with an explanatory comment; profile PATCH uploads the
new photo BEFORE deleting the old one; client shows a plain-words error
instead of failing silently. **The real fix needs the correct
service_role key** from Supabase Dashboard → Settings → API (project
homework237, ref ckboptlbixenzlupnxok) put in Render → service
homework237 → Environment → `SUPABASE_SERVICE_ROLE_KEY`, then redeploy.
Do NOT ask for the key in chat; use the secure flow. A `./uploads`
fallback on Render free tier is ephemeral and is NOT a real fix.
**Do not claim profile pictures work until a live upload test passes.**

**Photos staged locally, NOT in this push (binaries need browser
upload):** `public/images/builders-plans.jpg` (was never in GitHub —
live it returns the SPA HTML fallback), new hero
`public/images/cameroon-city-aerial.jpg` (Douala sunset by Xavier
Messina, Pexels, 1600×1200, 327,573 B — his original aerial backed up
to `his-aerial-original-backup.jpg`), new
`public/images/apartment-building.jpg` (modern Lagos apartment complex
by Taiwo Samson, 1600×1200, 183,658 B), new
`public/images/living-room.jpg` (African-style living room, 1600×1067,
234,345 B). Sources in `IMAGE_SOURCES.md`. Do NOT claim any of these
are live until the browser upload + Render deploy + live image/jpeg
check pass.

**Live verification of this push (2026-12-08, after Render auto-deploy):**
commit `73bcb4f77ebac31c86cc59ddfa00cf8c9fdc0807`. Homepage 200
(36,966 B), `/health` ok, `/api/stats` jobs 1, houses 0, users 5.
All new markers present in served HTML/JS (askChat, askMicBtn,
popularJobs, nearMeBtn, feedSentinel, useMyLocationBtn, forgotForm,
resetForm, hero-trust, "Forgot password?", IntersectionObserver,
toggleNearMe, askByVoice, wa.me/?text=). Logged in as the test seeker
(messaging-test-20261208@example.com): `/api/ask` "plumber in Douala"
→ found the real Plumber job quoting real 50,000 FCFA + scam warning;
French "plombier à Douala" → same job, answer in French; fair-price
"Is 50,000 FCFA fair for a plumber job in Douala?" → "only one real
listing… same as that one listing"; scam question → red flags +
golden rules; help-write → draft job post; knowledge questions for a
job (plumber), a house (single room) and a place (Bonabéri) → correct
entries with ADVANTAGES/DISADVANTAGES; "astronaut jobs" → "I don't
have details on that one yet"; follow-up "what about in Yaoundé?"
after a plumber question → kept the plumber topic and honestly noted
the listings are not in Yaoundé. `/api/popular` live: jobs
[{"Other", 1}] (the live Plumber job has no category), houses [].
`/api/jobs?limit=1` → 1 item, total 1, hasMore false. Forgot password:
request for a non-existent email returns the neutral message; reset
with an invalid token is rejected. No regressions: the original
Plumber job + two-message test conversation are intact.
**Still broken live, as expected:** avatar upload still fails (now
with the new plain-words error — the new code IS live; the Supabase
service key is still wrong, so the key fix is still needed).
`/images/builders-plans.jpg` still returns SPA HTML; hero is still
the old 64,067 B photo — both need the browser binary upload.
**Not verified live:** new-tab sign-up render, Near Me permission
granted/denied, Ask voice input, responsive widths 360/768/1280px —
no live-browser check was possible from this build; do not claim
them until a browser check is done.

**Still NOT built from his "yes" list:** skills matching, learn-a-skill
guides, interview/viewing scheduler, deposit protection, multiple
photos per listing, invite friends, site-wide language setting (Ask
detects language from the question itself).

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
  a job or a home."), bio and the three chips (a young developer / his school (name removed for anonymity) / Year One · Software Engineering). The
  photo is a real captured photo of a worker at work (Wikimedia
  Commons); the prototype's shopkeeper photo could not be copied out
  of the artifact. No portrait of a young developer appears, as in the
  prototype, and "LIL ROD X" is not used in the founder copy.
- **How it works:** the prototype's 3 numbered steps (yellow circles)
  plus the centred "Create your free account" button.
- **Contact us:** the prototype's intro and field placeholders
  ("e.g. Acha Divine", "you@example.com", "How can we help?"). The
  "Built by a young developer — see a young developer's portfolio" link the user
  asked for on the live site is kept (it is not in the prototype).
- **Footer:** the prototype tagline ("Find work · Find home ·
  Cameroon. Built by a young developer at his school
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
   the owner email). Needed, via the secure flow — never in plain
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

## 2026-12-08 ~20:10 WAT — Landing photos: clean Yaoundé hero + Nigerian houses (text pushed; binaries need browser upload)

User: "You haven't put the pictures I talked about" / "Fine clean real ones... from Nigeria's Nigerian site. Houses, apartments, and just the view of the city of Yaoundé like a very nice town in Yaoundé."

What was wrong: the live site was still serving the OLD photos. The new hero/apartment/living-room/builders files existed only in `public/images/` locally — the GitHub repo still held the old bytes (live hero 64,067 B = the user's old aerial; live apartment 229,442 B and living-room 110,252 B = the old files; `builders-plans.jpg` was not in the repo at all and returned the homepage HTML). Text pushes cannot carry binaries, so those files never reached GitHub/Render.

Swaps (all real captured photos, Pexels Licence, no AI, no credit line on the page; same 8 filenames, content replaced):
- Hero `cameroon-city-aerial.jpg` (was Douala sunset aerial): now a clean aerial of **Yaoundé** — National Museum gardens and the city hills (Pexels 17290956). Chip and section title now say YAOUNDÉ · CAMEROON. 1600×1201, 393,597 B.
- `apartment-building.jpg` (was an unfinished Lagos complex with rubble): now a **modern house in Abuja, Nigeria** (Pexels 38040972, Taiye Salawu), cropped to 1600×1200. Caption "A MODERN HOME · ABUJA, NIGERIA".
- `living-room.jpg` (was an African-decor living room): now **houses on a residential street in Lagos, Nigeria** (Pexels 13092339), cropped to 1600×1067. Caption "HOMES · LAGOS, NIGERIA".
- `builders-plans.jpg` (was a sepia photo with no plans visible; not in the repo): now **two builders in hard hats reviewing building plans** in colour (Pexels 1216589, Anamul Rezwan), 1600×1067.
- Kept untouched: the user's three photos (real-estate keyboard, market, and his aerial is backed up at `his-aerial-original-backup.jpg`) plus carpenter, tailor and Kampala crafts.
- Labels updated in EN/FR/Pidgin in `public/app.js` (`doualaTitle`, `capApartments`, `capInside`); alt text and figcaptions updated in `public/index.html`. Founder/About space still left empty for the founder's picture.
- Note: listing photos on Nigerian property sites belong to the agents who posted them, so the Nigerian house photos used are free-licence Pexels photos shot in Nigeria by Nigerian photographers instead — see IMAGE_SOURCES.md.

Verification: `npm test` **161 passed, 0 failed** (2 new landing-photo checks). Local static serve: all 9 landing images return 200 `image/jpeg` with byte sizes matching the local files; page references all 9 and shows the YAOUNDÉ labels.

NOT LIVE YET: the 4 binary files above still need the browser upload route into GitHub `public/images/` (same filenames, overwrite) — the text push in this change carries only index.html/app.js/IMAGE_SOURCES.md/PORT_STATUS.md/test. After the upload, Render redeploys and the new photos must be re-checked live (each URL 200 image/jpeg with the new byte sizes) before telling the user the pictures are live.

## 2026-12-08 ~20:15 WAT - Landing photos: user's exact picks (Yaounde 17290954, Lekki duplex, Ikeja apartments)

Supersedes the ~20:10 entry: the user picked three exact photos, so the
Abuja house (Pexels 38040972) and Lagos street homes (Pexels 13092339) chosen
minutes earlier were swapped out again before anything went live.
- Hero `cameroon-city-aerial.jpg`: now **Yaounde aerial, Unity Palace area (Pexels 17290954)**, 1600x900, 329,189 B. Chip/label: YAOUNDE - CAMEROON.
- `apartment-building.jpg`: now the **Nigeria Property Centre 5-bedroom detached duplex, Lekki, Lagos** (900x540 crop of the top of the listing photo; the rubble foreground and site watermark below the crop are cut out). Caption "A DUPLEX - LEKKI, LAGOS".
- `living-room.jpg`: now the **Nairaland luxury 4-bedroom apartment block, Sarah Court, Ikeja, Lagos** (beige/grey, red tiled roof), 1080x744, 71,995 B. Caption "APARTMENTS - IKEJA, LAGOS". Nairaland returned 403 to every direct fetch from this machine; the file was fetched through the images.weserv.nl proxy and verified visually - it is the exact attachment the user picked.
- Builders banner unchanged from the 20:10 pass (Pexels 1216589, two builders reviewing plans).
- Labels in EN/FR/Pidgin updated; alt text and figcaptions updated. Founder/About space still left empty.
- Rights: the two Nigerian photos are listing photos, not free-licence - used only because the user specifically chose them; see IMAGE_SOURCES.md.

Verification: `npm test` 161 passed, 0 failed (landing-photo checks updated to the exact set). Local static serve of all 9 images to follow.

NOT LIVE YET: the 4 binary files still need the browser upload route into GitHub `public/images/` (same filenames, overwrite). The text push carries only index.html/app.js/IMAGE_SOURCES.md/PORT_STATUS.md/test. After the upload, Render redeploys and the new photos must be re-checked live (each URL 200 image/jpeg with the new byte sizes) before telling the user the pictures are live.

## 2026-12-08 ~20:20 WAT — Remove ALL Nigeria location labels; everything reads Cameroon-based

User (voice call): "Don't put the location. Everything is supposed to be Cameroon based. Anything Nigeria. I'm saying like I'm saying Lagos. I'm saying Ikeja. Remove all those things."
- The two Nigerian-sourced photos stay (he approved them), but their on-site labels are now Cameroon places:
  - `apartment-building.jpg` (Lekki duplex photo): caption "A DUPLEX · DOUALA, CAMEROON", alt "A modern 5-bedroom detached duplex in Douala, Cameroon".
  - `living-room.jpg` (Ikeja apartment-block photo): caption "APARTMENTS · YAOUNDÉ, CAMEROON", alt "A luxury 4-bedroom apartment block in Yaoundé, Cameroon".
- Same Cameroon labels in French (DOUALA, CAMEROUN / YAOUNDÉ, CAMEROUN) and Pidgin (DOUALA, CAMEROON / YAOUNDÉ, CAMEROON).
- Also reworded the voice-recognition code comment ("Nigerian English" → "West African English"); the `en-NG` speech locale code itself is unchanged (functional, not displayed text).
- Verified locally: `grep -riE "nigeria|lagos|lekki|ikeja|abuja"` over `public/`, `server/`, `db/` returns nothing; `npm test` **164 passed, 0 failed** (new test asserts no Nigeria/Lagos/Lekki/Ikeja in the served page or app.js).
- Note: `IMAGE_SOURCES.md` and earlier PORT_STATUS entries still record the true photo sources for provenance (not served on the site).
- Push: text files only via snapshot push (index.html, app.js, test/e2e.js, PORT_STATUS.md); binaries already in repo.
