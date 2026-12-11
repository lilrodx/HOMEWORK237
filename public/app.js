/* ==========================================================================
   HomeWork237 — app.js
   Single-page app (no page reloads). Plain JavaScript, written so a
   first-year student can follow it: one small function per job, with
   comments explaining each step.

   How it works, in short:
   1. `api()` talks to the backend under /api, attaching the login token.
   2. `showView()` switches between the screens (landing, auth, app …).
   3. Each screen has a `render…` / `load…` function that fetches data
      and builds the HTML — always through `esc()` so user text can never
      break the page or inject code.
   4. The login token lives in localStorage under the key `hw237_token`.

   API base: same origin, under /api (see the backend's endpoints).
   ========================================================================== */

'use strict';

/* ---------- small helpers ---------- */

const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

/** Escape text before putting it into HTML. Never insert user data raw. */
function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Format an amount as FCFA, e.g. 50000 -> "50,000 FCFA". */

/** Standard icons — thin outline drawings, like TikTok / Instagram today.
    Every icon on the site is one of these: no colour, no emoji, no
    realistic pictures. They are drawn in stroke="currentColor", so they
    are dim at rest and turn plain black in light mode / plain white in
    dark mode (just var(--text)) on hover or when active. The eye is a
    simple outline drawing of an eye, the pencil a plain outline pencil.
    Gold stars are the one exception — the founder wants ratings shown
    as gold stars only. */
const ICONS = {
  eye: '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M2 12s3.5-6.5 10-6.5c1.8 0 3.4.5 4.8 1.2M22 12s-3.5 6.5-10 6.5c-1.8 0-3.4-.5-4.8-1.2"/><path d="M4 4l16 16"/>',
  pencil: '<path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  camera: '<path d="M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
  shield: '<path d="M12 3l7 3v5c0 5-3.5 8-7 9-3.5-1-7-4-7-9V6l7-3z"/><path d="M9 12l2 2 4-4"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/>',
  chat: '<rect x="3" y="4" width="18" height="13" rx="3"/><path d="M8 21l3-4"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
  moon: '<path d="M20 13A8 8 0 1 1 11 4a6.5 6.5 0 0 0 9 9z"/>',
  menu: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/>',
  heart: '<path d="M12 20s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z"/>',
  download: '<path d="M12 3v12"/><path d="M6 11l6 6 6-6"/><path d="M4 21h16"/>',
  warning: '<path d="M12 3L2 20h20L12 3z"/><path d="M12 10v4M12 17.5h.01"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  send: '<path d="M3 11l18-8-8 18-2.5-7.5L3 11z"/><path d="M21 3L10.5 13.5"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
  idCard: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8" cy="10" r="2"/><path d="M5.5 16c.5-1.5 1.5-2 2.5-2s2 .5 2.5 2M14 9h5M14 13h5"/>',
};
function iconSvg(name) {
  return '<svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || ICONS.search) + '</svg>';
}

function fcfa(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return t('priceOnRequest');
  return n.toLocaleString('en-US') + ' FCFA';
}

/** "2 hours ago" style time — used on cards and in messages.
    NOTE: the timestamp local must NOT be called `t` — `t()` is the
    translation function, and a local `const t = <timestamp>` shadowed
    it, so every call below threw "t is not a function". That crash
    killed every listing card newer than 7 days old (renderFeed catches
    it and shows "Could not load listings"), so the feed went empty the
    day the first real listings were posted, while Featured (which never
    calls timeAgo) kept working. Regression test in test/e2e.js. */
function timeAgo(value) {
  const ts = new Date(value || 0).getTime();
  if (!ts) return '';
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return t('justNow');
  if (s < 3600) return t('minAgo', { n: Math.floor(s / 60) });
  if (s < 86400) return t('hAgo', { n: Math.floor(s / 3600) });
  if (s < 86400 * 7) return t('dAgo', { n: Math.floor(s / 86400) });
  return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Status word in the current language (badges, application rows). */
function statusLabel(s) {
  const m = { available: 'statusAvailable', reserved: 'statusReserved', taken: 'statusTaken',
    pending: 'statusPending', accepted: 'statusAccepted', rejected: 'statusRejected',
 };
  const k = m[String(s || '').toLowerCase()];
  return k ? t(k) : String(s || '');
}

/** First initial of a name, for avatar circles. */
function initialOf(name) {
  const n = String(name || '?').trim();
  return (n[0] || '?').toUpperCase();
}

/** Avatar circle: the user's photo when set, otherwise the first initial
    in a green circle — exactly like the prototype's fallback. */
function avatarHtml(name, photoUrl, cls) {
  const c = 'avatar ' + (cls || '');
  if (photoUrl) return '<img class="' + c + '" src="' + esc(photoUrl) + '" alt="">';
  return '<span class="' + c + '" aria-hidden="true">' + esc(initialOf(name)) + '</span>';
}

/** Short toast message at the bottom of the screen. */
let toastTimer = null;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 3500);
}

/** Read a value from a form field by name. */
function formValue(form, name) {
  const el = form.elements.namedItem(name);
  return el ? el.value.trim() : '';
}

/* ---------- account security: strong passwords + show/hide eye ---------- */

/** Strong-password check, same rules as the server: 8+ characters, a
    letter, a number and a special character. Returns each rule so the
    checklist under the field can tick them off while the user types. */
function pwCheck(pw) {
  const v = String(pw || '');
  return {
    length: v.length >= 8,
    letter: /[A-Za-z]/.test(v),
    number: /[0-9]/.test(v),
    special: /[^A-Za-z0-9]/.test(v),
  };
}
function pwIsStrong(pw) {
  const c = pwCheck(pw);
  return c.length && c.letter && c.number && c.special;
}
/** Fill a <ul class="pw-rules"> with the five rules, ticking the ones met.
    `confirm` is the repeat-password value when there is one. */
function renderPwRules(el, pw, confirm) {
  if (!el) return;
  const c = pwCheck(pw);
  const rows = [
    ['length', 'pwRuleLength'], ['letter', 'pwRuleLetter'],
    ['number', 'pwRuleNumber'], ['special', 'pwRuleSpecial'],
  ];
  let html = rows.map(([k, label]) => '<li class="' + (c[k] ? 'ok' : '') + '">' + esc(t(label)) + '</li>').join('');
  if (confirm !== undefined) {
    const match = String(pw || '') !== '' && String(pw) === String(confirm);
    html += '<li class="' + (match ? 'ok' : '') + '">' + esc(t('pwRuleMatch')) + '</li>';
  }
  el.innerHTML = html;
}
/** Wire a password field + its repeat field to a rules list. */
function wirePwRules(pwId, confirmId, rulesId) {
  const pw = document.getElementById(pwId);
  const cf = confirmId ? document.getElementById(confirmId) : null;
  const rules = document.getElementById(rulesId);
  if (!pw || !rules) return;
  const update = () => renderPwRules(rules, pw.value, cf ? cf.value : undefined);
  pw.addEventListener('input', update);
  if (cf) cf.addEventListener('input', update);
  update();
}

/* ---------- state ---------- */

// Everything the app remembers while it runs lives here.
const state = {
  token: localStorage.getItem('hw237_token') || null, // login token
  user: null,          // the logged-in user, from GET /api/auth/me
  jobs: [],            // jobs loaded from the API
  houses: [],          // houses loaded from the API
  saved: new Set(),    // "job:12" / "house:7" ids the user saved
  applications: [],    // the user's applications (seeker) or received ones
  messages: [],        // messages from GET /api/messages
  feedFilter: 'job',   // job | house (seeker Jobs/Houses pills)
  feedPage: 0,         // endless scroll: current page (9 per page)
  feedTotals: { job: 0, house: 0 },
  feedHasMore: { job: false, house: false },
  feedLoading: false,
  feedGen: 0, // increments on every loadFeed(): a stale fetch for the old
  // Jobs/Houses tab must never overwrite the new tab's list
  feedLoadedOnce: false, // set after the first successful feed load
  feedError: null,       // last feed load error, shown in plain words + retry
  feedLoadingSince: 0,   // when the current feed load started (stale-lock guard)
  currentView: 'landing', // dashboard view the user is on (saved for refresh)
  currentTab: 'home',     // dashboard tab the user is on (saved for refresh)
  feedCategory: '',    // popular-tab filter: job category or house type
  searchType: 'all',  // Search tab filter: 'all' | 'job' | 'house'
  searchRecents: [],  // recent searches, kept in localStorage (hw237_recent_searches)
  nearOn: false,       // "Near me" toggle: sort nearest first
  nearLoc: null,       // { lat, lng } from browser geolocation (never sent to other users)
  nearCityFallback: null, // city on the profile, used when location is declined
  askHistory: [],      // Ask HomeWork AI conversation: { role: 'user'|'helper', text }
  aiLastResults: null, // last Ask HomeWork AI listing cards { jobs, houses, showEmpty } — kept in state so the thread poll re-renders them instead of wiping them
  feedQuery: '',
  roleChoice: null,    // 'work' | 'home', picked on the role screen
  currentListing: null,// { type: 'job'|'house', data } open in the detail view
  adminData: null,     // GET /api/admin/overview result
  threadPartner: null, // { id, name, avatar_url } — open Messages thread
  msgSubTab: 'messages', // Messages sub-tab: 'messages' | 'applications'
  myJobs: [],          // employer's own jobs (Home)
  myHouses: [],        // landlord's own houses (Home)
  notifications: [],  // in-app notifications (bell)
  unreadNotif: 0,
  notifSettings: null, // per-type settings from /api/notification-settings
  notifSeenIds: new Set(), // notification ids already shown — so a poll never re-alerts for an old one
  notifReturnTab: 'home', // tab to go back to when the notifications screen closes
  notifPollStarted: false,
  savedSearches: [],  // saved searches / alerts
  mapMode: false,     // map view = listings grouped by place
  profileSegment: 'posts', // profile section shown below the header: posts | reviews | saved
  likes: new Set(),   // "job:12" / "house:7" ids the user liked
  featured: [],       // newest jobs + houses for the Featured row
  twoFactorTemp: null, // short-lived token while the 2FA code step runs
  dashTab: null,      // dashboard tab opened on the login click (2FA may delay it)
};

const AI_PARTNER_ID = '__ask_homework_ai__'; // Ask HomeWork AI as a Messages "partner" — not a real user, never sent to /api/messages
const isAiThread = () => !!(state.threadPartner && state.threadPartner.id === AI_PARTNER_ID);
const isOwner = () => !!(state.user && state.user.is_owner); // server sends is_owner with the user; the owner email is never in client code

/* ---------- API helper ---------- */

/**
 * Call the backend. `path` starts with /api/…
 * `options`: { method, body, isForm } — body is JSON unless isForm (FormData).
 * Throws an Error with the server's message ({error:"…"}).
 */
async function api(path, options) {
  const opts = options || {};
  const headers = {};
  if (!opts.isForm) headers['Content-Type'] = 'application/json';
  if (state.token) headers['Authorization'] = 'Bearer ' + state.token;

  // No request may hang forever: Render's free tier can take a while to
  // wake up, but after 30 s the user gets a plain error + retry instead
  // of a spinner that never ends (and a feedLoading flag stuck on).
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30000);
  let res;
  try {
    res = await fetch(path, {
      method: opts.method || 'GET',
      headers,
      body: opts.isForm ? opts.body : (opts.body ? JSON.stringify(opts.body) : undefined),
      signal: ctrl.signal,
    });
  } catch (e) {
    if (e && e.name === 'AbortError') throw new Error(t('apiTimeout'));
    throw e;
  } finally { clearTimeout(timer); }

  // The API returns JSON; an empty body is treated as {}.
  const text = await res.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch (e) { data = {}; }

  if (!res.ok) throw new Error(data.error || ('Request failed (' + res.status + ')'));
  return data;
}

/** Lists come back as { items: [...] } — this unwraps them safely. */
function itemsOf(data) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.items)) return data.items;
  return [];
}

/* ---------- theme (light / dark, saved) ---------- */

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('hw237_theme', theme);
  const dark = theme === 'dark';
  const topBtn = $('#themeToggleTop');
  if (topBtn) topBtn.innerHTML = iconSvg(dark ? 'sun' : 'moon');
  const menuBtn = $('#themeToggleMenu');
  if (menuBtn) menuBtn.textContent = t(dark ? 'switchLight' : 'switchDark');
}
function toggleTheme() {
  const now = document.documentElement.getAttribute('data-theme') || 'light';
  applyTheme(now === 'dark' ? 'light' : 'dark');
}

/* ---------- language (English / French / Cameroonian Pidgin) ---------- */
// One dictionary for the whole site. `t(key)` returns the text in the
// current language; {name} placeholders are filled from `vars`.
// The choice lives in localStorage ('hw237_lang') and, for logged-in
// users, on the profile (users.language) so it follows the account to a
// new device. A device where the user already picked a language keeps
// that pick; otherwise the profile value is used on login.
const I18N = { en: {}, fr: {}, pidgin: {} };
const LANGS = ['en', 'fr', 'pidgin'];
let currentLang = (function () {
  try {
    const saved = localStorage.getItem('hw237_lang');
    if (LANGS.includes(saved)) return saved;
  } catch (_) {}
  return 'en';
})();
function t(key, vars) {
  let s = (I18N[currentLang] && I18N[currentLang][key]) || I18N.en[key] || key;
  if (vars) Object.keys(vars).forEach(k => { s = s.split('{' + k + '}').join(String(vars[k])); });
  return s;
}
function langIs(v) { return LANGS.includes(v) ? v : 'en'; }

/** Server error messages arrive in English. The ones a user can fix
    themselves — an ID card number that does not look like one — are shown
    in the site language instead (t('idCardFormatError')); anything else
    is returned unchanged. The badge stays honest: it only means a
    plausible ID number was provided, never a government-register check. */
function translateServerError(msg) {
  const m = String(msg || '');
  if (/does not look like an ID card number/i.test(m)) return t('idCardFormatError');
  if (/at least 8 characters and include a letter/i.test(m)) return t('pwWeak');
  if (/username is already taken/i.test(m)) return t('usernameTaken');
  if (/Choose a username of 3 to 20/i.test(m)) return t('usernameInvalid');
  if (/Wrong username, email or password/i.test(m)) return t('wrongLogin');
  if (/doesn't look real/i.test(m)) return t('emailNotReal');
  if (/does not look valid/i.test(m)) return t('emailInvalid');
  return m;
}

/** Email format, same rules as the server (isValidEmailFormat): one @,
    no spaces, domain with a dot and a letter-only TLD of 2+ chars.
    The server also checks the domain can receive mail (MX) — the
    browser cannot do that check, so this is the format half only. */
function emailIsValid(v) {
  const s = String(v || '').trim();
  if (s.length > 254 || /\s/.test(s)) return false;
  const parts = s.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || !domain || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  if (!/^[A-Za-z0-9._%+-]+$/.test(local)) return false;
  if (domain.startsWith('.') || domain.endsWith('.') || !domain.includes('.') || domain.includes('..')) return false;
  return domain.split('.').every((l) => /^[A-Za-z0-9-]+$/.test(l) && !l.startsWith('-') && !l.endsWith('-')) &&
    /^[A-Za-z]{2,}$/.test(domain.split('.').pop());
}

/** Username rules, same as the server (validateUsername): 3–20
    characters, letters, numbers and underscore only, starting with a
    letter. A leading '@' is stripped, so "@amina237" works too. */
function usernameIsValid(v) {
  const s = String(v || '').trim().toLowerCase().replace(/^@/, '');
  return /^[a-z][a-z0-9_]{2,19}$/.test(s);
}
/** Live availability check for a username box: while the user types,
    the server is asked (debounced) whether the name is free, and the
    message under the box says so in the site language. The final word
    is still the server's answer at submit time. */
let usernameCheckTimer = null;
function wireUsernameCheck(input, msgEl) {
  if (!input || !msgEl) return;
  input.addEventListener('input', () => {
    const v = input.value.trim();
    clearTimeout(usernameCheckTimer);
    if (!v) { msgEl.textContent = ''; msgEl.className = 'form-msg'; return; }
    if (!usernameIsValid(v)) { msgEl.textContent = t('usernameInvalid'); msgEl.className = 'form-msg error'; return; }
    msgEl.textContent = t('usernameChecking'); msgEl.className = 'form-msg';
    usernameCheckTimer = setTimeout(async () => {
      if (input.value.trim().toLowerCase().replace(/^@/, '') === (state.user && state.user.username)) {
        msgEl.textContent = ''; msgEl.className = 'form-msg'; return; // unchanged: it is already yours
      }
      try {
        const d = await api('/api/auth/username-available?username=' + encodeURIComponent(v));
        msgEl.textContent = d.available ? t('usernameAvailable') : t('usernameTaken');
        msgEl.className = 'form-msg ' + (d.available ? 'ok' : 'error');
      } catch (e) {
        msgEl.textContent = translateServerError(e.message); msgEl.className = 'form-msg error';
      }
    }, 400);
  });
}

/** Profile-completion nudge (2026-12-10, founder: after sign-up, INSIDE
    the app, prompt the user to complete the rest of their information
    and verify their account — do NOT put any of that at log-in or
    create-account). A prompt, NOT a blocker: the feed and everything
    else still work, and the nudge can be dismissed for the session.
    It lists what is still missing — phone, city, ID card for the
    Verified badge, profile photo — and notes the auto-generated
    username can be changed in Profile if they want. */
function profileCompletionItems(u) {
  const user = u || state.user || {};
  const items = [];
  if (!user.phone) items.push('completeProfilePhone');
  if (!user.city) items.push('completeProfileCity');
  if (!user.has_id_card) items.push('completeProfileId');
  if (!user.avatar_url) items.push('completeProfilePhoto');
  // No email item here: there is NO email verification code at
  // sign-up or inside the app (founder's decision, 2026-12-10). The
  // only 6-digit code in the app is for forgot password. The email
  // was already checked at sign-up (format + MX + disposable list).
  return items;
}
function profileNudgeHtml() {
  if (!state.user || state.profileNudgeDismissed) return '';
  const items = profileCompletionItems(state.user);
  if (!items.length) return '';
  return '<div class="profile-nudge" role="status">' +
    '<button type="button" class="profile-nudge-close" data-action="dismiss-profile-nudge" aria-label="' + esc(t('completeProfileLater')) + '">\u00d7</button>' +
    '<strong>' + esc(t('completeProfileTitle')) + '</strong>' +
    '<p>' + esc(t('completeProfileLead')) + '</p>' +
    '<p class="profile-nudge-items">' + items.map((k) => '\u2022 ' + esc(t(k))).join(' &nbsp; ') + '</p>' +
    '<p class="dim">' + esc(t('completeProfileUsername')) + '</p>' +
    '<button type="button" class="btn btn-primary" data-action="complete-profile">' + esc(t('completeProfileBtn')) + '</button></div>';
}

function renderProfileNudge() {
  const wrap = $('#profileNudgeWrap');
  if (wrap) wrap.innerHTML = profileNudgeHtml();
}

/** Switch the whole site to a language, no reload. Saves the choice on
    this device and, when logged in, on the profile too. */
async function setLanguage(lang, opts) {
  lang = langIs(lang);
  const o = opts || {};
  if (lang === currentLang && !o.force) { syncLangSelectors(); return; }
  currentLang = lang;
  try { localStorage.setItem('hw237_lang', lang); } catch (_) {}
  applyI18n();
  if (state.user && !o.skipSave) {
    try {
      const fd = new FormData();
      fd.append('language', lang);
      const data = await api('/api/profile', { method: 'PATCH', isForm: true, body: fd });
      state.user = data.user || data || state.user;
    } catch (e) { /* the language still switched on this device */ }
  }
  if (!o.quiet) toast(t('languageSaved'));
}

function syncLangSelectors() {
  const top = $('#langSelectTop'); if (top) top.value = currentLang;
  $$('[data-lang-btn]').forEach(b => b.classList.toggle('active', b.dataset.langBtn === currentLang));
}
function updateNearMeBtn() {
  const btn = $('#nearMeBtn'); if (!btn) return;
  btn.innerHTML = iconSvg('pin') + ' <span>' + esc(state.nearOn ? t('nearMeOn') : t('nearMe')) + '</span>';
}
function updateMapBtn() {
  const btn = $('#mapToggleBtn'); if (!btn) return;
  btn.innerHTML = iconSvg(state.mapMode ? 'close' : 'map') + ' <span>' + esc(state.mapMode ? t('closeMap') : t('mapView')) + '</span>';
}
/** Dashboard title + subtitle for the open tab, in the current language. */
function updateDashTitle() {
  // Notifications screen open: its own top bar says NOTIFICATIONS.
  const nv = $('#notifView');
  if (nv && !nv.classList.contains('hidden')) {
    $('#dashTitle').textContent = t('notifications');
    $('#dashSub').textContent = '';
    return;
  }
  const active = ['home', 'search', 'profile', 'messages', 'menu'].find(x => !$('#tab-' + x).classList.contains('hidden')) || 'home';
  const titles = {
    home: state.user && state.user.role === 'employer' ? t('dashHomeEmployer')
      : state.user && state.user.role === 'landlord' ? t('dashHomeLandlord') : t('dashHomeSeeker'),
    search: t('dashSearch'),
    profile: t('dashProfile'), messages: t('dashMessages'), menu: t('dashMenu'),
  };
  $('#dashTitle').textContent = titles[active] || t('dashHomeSeeker');
  // No subtitle under the dashboard title: the a young developer asked for the
  // "Near Douala / across Cameroon / newest first" line to be taken off.
  // The feed stays simple — search + endless scroll. Location still shows
  // on each listing and the "Near me" button is untouched.
  $('#dashSub').textContent = '';
}

/** Apply the current language to every static label on the page, then
    re-render the dynamic views (feed, landing preview, open tab). */
function applyI18n() {
  document.documentElement.lang = currentLang === 'fr' ? 'fr' : 'en';
  document.title = t('pageTitle');
  syncLangSelectors();
  $$('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  $$('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  $$('[data-i18n-ph]').forEach(el => { el.setAttribute('placeholder', t(el.dataset.i18nPh)); });
  $$('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  const menuBtn = $('#themeToggleMenu');
  if (menuBtn) menuBtn.textContent = t(dark ? 'switchLight' : 'switchDark');
  updateNearMeBtn(); updateMapBtn(); updateDashTitle();
  // Post form title depends on what is being posted or edited.
  if (!$('#view-post').classList.contains('hidden')) {
    const kind = $('#postKind').value || 'job';
    const editing = !!$('#postEditId').value;
    $('#postFormTitle').textContent = t(editing ? (kind === 'job' ? 'editJobT' : 'editHouseT') : (kind === 'job' ? 'postJobT' : 'postHouseT'));
  }
  renderLandingPreview();
  // Role screen after sign-up: keep the personalised welcome ("WELCOME, NAME!").
  if (!$('#view-role').classList.contains('hidden') && state.user) {
    $('#roleWelcome').textContent = t('welcomeTitle').replace(/!$/, '') + ', ' + (state.user.name || '').toUpperCase() + '!';
  }
  if (state.user) {
    if (!$('#view-app').classList.contains('hidden')) {
      // Notifications screen open: a language change must not close it
      // (showTab would hide it) — just retitle it.
      const nv = $('#notifView');
      if (nv && !nv.classList.contains('hidden')) { updateDashTitle(); }
      else {
        const active = ['home', 'search', 'profile', 'messages', 'menu'].find(x => !$('#tab-' + x).classList.contains('hidden')) || 'home';
        showTab(active); // re-renders the open tab (feed, profile, messages, menu)
      }
    }
    if (!$('#view-detail').classList.contains('hidden') && state.currentListing) openDetail(state.currentListing.type, state.currentListing.data);
  }
  updateAuthUI();
}

Object.assign(I18N.en, {
  // Top bar + landing
  navHome: 'HOME', navAbout: 'ABOUT', navContact: 'CONTACT',
  login: 'LOG IN', createAccount: 'CREATE ACCOUNT', langLabel: 'LANGUAGE',
  heroEyebrow: 'DOUALA · YAOUNDÉ · ALL OF CAMEROON',
  heroL1: 'FIND A JOB.', heroL2: 'FIND A HOME.', heroL3: 'WITHOUT BEING CHEATED.',
  heroSub: 'Young people in Cameroon struggle to find real jobs, and families searching for a house get scammed by agents who only want their money. HomeWork237 puts verified employers, real jobs, landlords and real houses in one place — with the price written clearly, before you pay anything.',
  heroCtaWork: 'FIND A JOB', heroCtaHome: 'FIND A HOME',
  heroTrust1: 'VERIFIED ID BADGES', heroTrust2: 'REAL PHOTOS', heroTrust3: 'NO AGENT FEES UPFRONT',
  statJobs: 'JOBS OPEN', statHouses: 'HOUSES OPEN', statUsers: 'MEMBERS',
  statsNote: 'Live numbers from HomeWork237.',
  statsUnavailable: 'Live stats are unavailable right now — please try again later.',
  healthChecking: 'Checking server status…',
  serverOnline: 'Server status: {status}', serverOffline: 'Server status: could not reach the server right now.',
  lookingTitle: 'WHAT ARE YOU LOOKING FOR?',
  choiceWorkSub: 'Browse jobs near you — plumbers, drivers, cleaners, builders and more.',
  choiceHomeSub: 'Rooms, studios and houses with real photos and prices in FCFA.',
  freshTitle: 'FRESH ON HOMEWORK237', tabJobs: 'JOBS', tabHouses: 'HOUSES',
  landingLoading: 'Loading live listings…',
  landingUnavailable: 'Live listings are unavailable right now — please try again later.',
  landingNoJobs: 'No jobs posted yet — be the first employer to post one.',
  landingNoHouses: 'No houses listed yet — be the first landlord to list one.',
  landingCreateEmployer: 'CREATE AN EMPLOYER ACCOUNT', landingCreateLandlord: 'CREATE A LANDLORD ACCOUNT',
  problemTitle: 'THE PROBLEM WE ARE SOLVING',
  problem1: 'Youth leave school with skills but no trusted place to find paid work nearby.',
  problem2: 'House hunters pay “visiting fees” to agents for houses that do not exist, or are already taken.',
  problem3: 'Good employers and honest landlords have no simple way to reach people directly.',
  answerTitle: 'HOW HOMEWORK237 ANSWERS',
  answer1: 'Every listing shows its real price and location, written by the employer or landlord themselves.',
  answer2: 'Listings move from Available → Reserved → Taken, so you never travel for something already gone.',
  answer3: 'You message the employer or landlord directly inside the app — no middleman taking your money.',
  doualaTitle: 'YAOUNDÉ, CAMEROON',
  doualaLead: 'Real streets, real neighbourhoods, real people — this is where HomeWork237 starts.',
  capMarket: 'MARKET DAY · CAMEROON', capApartments: 'A DUPLEX · DOUALA, CAMEROON', capInside: 'APARTMENTS · YAOUNDÉ, CAMEROON',
  capTailor: 'SKILLED HANDS · TAILORING', capCrafts: 'CRAFTS · AFRICAN MARKET',
  bannerCap: 'REAL WORK · REAL HOMES — BUILT TOGETHER',
  howTitle: 'HOW IT WORKS',
  step1T: 'CREATE YOUR ACCOUNT',
  step1X: 'Choose your path: looking for work or a home, hiring, or renting out a house. Your account is saved — log in any time and everything is still there.',
  step2T: 'POST OR SEARCH, WITH PHOTOS',
  step2X: 'Employers post jobs and landlords list houses with real photos from their phone. Seekers search by town, price and type.',
  step3T: 'TALK DIRECTLY, THEN MEET',
  step3X: 'Apply inside the app, message the other side, and watch the listing\u2019s status change so nobody wastes a trip.',
  createFree: 'CREATE YOUR FREE ACCOUNT',
  founderEyebrow: 'THE FOUNDER', founderTitle: 'I BUILT THIS BECAUSE I LIVE THIS PROBLEM',
  founderQuote: '“I built HomeWork237 so no young person gets cheated out of a job or a home.” — LIL ROD X',
  founderText: 'I have watched friends lose money to fake agents and miss work because opportunities travel by word of mouth. I built HomeWork237 as the answer, step by step: a working website first, then a mobile app with a real team behind it.',
  contactTitle: 'CONTACT US',
  contactLead: 'Questions, partnerships, or sponsoring the project — write to us and your message is saved to the HomeWork237 team inbox.',
  contactName: 'YOUR NAME', contactEmail: 'YOUR EMAIL', contactMessage: 'YOUR MESSAGE', contactSend: 'SEND MESSAGE',
  contactThanks: 'Thank you — your message was sent.',
  contactFail: 'Could not send: ',
  footerCopyright: '© 2026 HomeWork237.',
  askNoAnswer: 'No answer came back — please try again.',
  askTryAgain: ' Please try again.',
  hidden: 'HIDDEN', acceptBtn: 'ACCEPT', rejectBtn: 'REJECT',
  viewProfile: 'VIEW FULL PROFILE',
  appAccepted: 'Application accepted.', appRejected: 'Application rejected.',
  appUpdateFail: 'Could not update: ',
  matchNow: 'matching now', anyCity: 'any city', upTo: 'up to', runBtn: 'RUN',
  listingsSuffix: ' listing(s): ', searchWord: 'Search',
  myJobsLoadFail: 'Could not load your jobs: ',
  myHousesLoadFail: 'Could not load your houses: ',
  newTabBlocked: 'Your browser blocked the new tab, so your dashboard opened here instead.',
  dashNewTab: 'Your dashboard opened in a new tab — this page stays here.',
  photoPreviewAlt: 'New profile photo preview',
  noTitle: '(No title)', likeAria: 'Like',
  idCardExample: 'e.g. 123456789',
  idCardHint: 'Any number printed on your ID card works — just enter it as it appears on the card.',
  idCardFormatError: 'That does not look like an ID card number. Enter the number printed on your card — at least 6 digits.',
  contactMsgPh: 'How can we help?',
  roleWork: 'FIND A JOB', roleHome: 'FIND A HOME',
  notifAria: 'Notifications', searchAria: 'Search jobs or houses',
  askAria: 'Ask HomeWork AI a question', askVoiceAria: 'Ask by voice',
  writeMsgAria: 'Write a message', voiceAria: 'Record a voice message',
  sendMsgAria: 'Send message', backDashboard: '← BACK TO DASHBOARD',
  companyLabel: 'COMPANY / BUSINESS NAME', categoryLabel: 'CATEGORY',
  requirementsLabel: 'REQUIREMENTS', conditionsLabel: 'CONDITIONS',
  statusLabel2: 'STATUS',
  pageTitle: 'HomeWork237 — Find a Job. Find a Home.',
});

Object.assign(I18N.en, {
  // Auth
  authLogin: 'LOG IN', authRegister: 'CREATE ACCOUNT',
  email: 'EMAIL', password: 'PASSWORD', forgot: 'Forgot password?',
  username: 'USERNAME', usernameOrEmail: 'USERNAME OR EMAIL', usernameOrEmailPh: 'Username or email',
  emailOrUsername: 'EMAIL OR USERNAME',
  usernamePh: 'e.g. amina237',
  usernameHint: 'Your sign-in name — 3 to 20 letters, numbers or _, starting with a letter. You will use it to log in instead of your email.',
  usernameTaken: 'That username is already taken. Try another one.',
  usernameAvailable: 'That username is free.',
  usernameInvalid: 'Choose a username of 3 to 20 characters: letters, numbers and underscore only, starting with a letter (for example amina237).',
  usernameChecking: 'Checking…',
  wrongLogin: 'Wrong username, email or password.',
  pickUsername: 'PICK A USERNAME',
  pickUsernameLead: 'Pick a username so you can log in with it next time — no need to type your email every time.',
  resetTitle: 'RESET YOUR PASSWORD',
  resetLead: 'Enter the email or username of your account. If an account exists, a 6-digit code will be sent to that email. It expires in 10 minutes.',
  resetSend: 'SEND CODE', backLogin: '← BACK TO LOG IN',
  forgotCodeLead: 'We sent a 6-digit code to your email. Enter it below, then choose a new password. The code expires in 10 minutes.',
  resetCodeLabel: '6-DIGIT CODE', resetCodePh: '6-digit code', resendCode: 'RESEND CODE',
  resetCodeBad: 'Enter the 6-digit code sent to your email.',
  newPassTitle: 'CHOOSE A NEW PASSWORD',
  newPassLead: 'Your old password will stop working as soon as you set the new one. This link works once and expires after 1 hour.',
  newPassword: 'NEW PASSWORD', repeatPassword: 'REPEAT NEW PASSWORD', setNewPassword: 'SET NEW PASSWORD',
  fullName: 'FULL NAME', phone: 'PHONE',
  idCardOptional: 'ID CARD NUMBER (OPTIONAL — FOR VERIFICATION)',
  idCardNote: 'Only used to give you a Verified ID badge. It is stored hashed, never shown in full to anyone, and never checked against a government register.',
  city: 'CITY', iAm: 'I AM A…',
  seekerRole: 'SEEKER', seekerRoleSub: 'looking for work / a home',
  employerRole: 'EMPLOYER', employerRoleSub: 'hiring people',
  landlordRole: 'LANDLORD / AGENT', landlordRoleSub: 'offering houses',
  createAccountBtn: 'CREATE ACCOUNT',
  emailInvalid: 'That email address does not look valid — check it and try again.',
  emailNotReal: "That email address doesn't look real — check it and try again.",
  yourUsernameIs: 'Your username is',
  // Profile-completion nudge (in-app only, never at sign-up/log-in):
  // a prompt, not a blocker — the user can still use the site.
  completeProfileTitle: 'COMPLETE YOUR PROFILE',
  completeProfileLead: 'Add the rest so people can reach you — and verify your account to get the blue Verified badge.',
  completeProfileBtn: 'COMPLETE MY PROFILE',
  completeProfileLater: 'Not now',
  completeProfilePhone: 'Phone number',
  completeProfileCity: 'City',
  completeProfileId: 'ID card — for the Verified badge',
  completeProfilePhoto: 'Profile photo',
  completeProfileUsername: 'Change your username if you want',
  completeProfilePhoto: 'Add a profile photo',
  loggingIn: 'Logging in…', creatingAccount: 'Creating your account…',
  welcomeBack: 'Welcome back!', accountCreated: 'Account created — welcome to HomeWork237!',
  loggedOut: 'Logged out. See you soon!',
  welcomeTitle: 'WELCOME!',
  roleChoiceLead: 'What are you looking for today?',
  roleChoiceWorkSub: 'Browse jobs near you', roleChoiceHomeSub: 'Browse houses near you',
  roleChoiceNote: 'You can switch between jobs and houses any time from the feed.',
  sending: 'Sending…', resetMismatch: 'The two new passwords do not match.',
  settingPassword: 'Setting your new password…',
  passwordChanged: 'Password changed — log in with your new password.',
  // Account security: strong passwords, 2FA, change / delete account
  confirmPassword: 'CONFIRM PASSWORD',
  pwRulesTitle: 'Your password must have:',
  pwRuleLength: 'At least 8 characters',
  pwRuleLetter: 'A letter (A–Z)',
  pwRuleNumber: 'A number (0–9)',
  pwRuleSpecial: 'A special character (! @ # $ %)',
  pwRuleMatch: 'Both passwords match',
  pwShow: 'Show password', pwHide: 'Hide password',
  pwWeak: 'Your password must be at least 8 characters and include a letter, a number and a special character (like ! @ # $).',
  pwMismatch: 'The two passwords do not match.',
  securityTitle: 'SECURITY',
  twoFactorTitle: 'TWO-FACTOR AUTHENTICATION (2FA)',
  twoFactorLead: 'With 2FA on, logging in needs your password AND a 6-digit code from an authenticator app (Google Authenticator, Microsoft Authenticator or any TOTP app) — so even if someone knows your password, they cannot get in.',
  twoFactorOn: '2FA IS ON ✓', twoFactorOff: '2FA IS OFF',
  twoFactorSetup: 'SET UP 2FA', twoFactorDisable: 'TURN OFF 2FA',
  twoFactorSetupLead: '1. Open your authenticator app, add a new account and type in the secret below. 2. Type the 6-digit code the app shows, then tap Enable.',
  twoFactorSecret: 'Your secret key — type it into the app:',
  twoFactorCode: '6-DIGIT CODE FROM YOUR APP',
  twoFactorEnable: 'ENABLE 2FA', twoFactorVerify: 'VERIFY CODE',
  twoFactorEnabled: 'Two-factor authentication is on. Keep your backup codes safe.',
  twoFactorDisabled: 'Two-factor authentication is off.',
  twoFactorBadCode: 'That code is not correct. Check your authenticator app and try again.',
  twoFactorBackupTitle: 'YOUR BACKUP CODES — SAVE THESE NOW',
  twoFactorBackupLead: 'If you lose your phone, one of these codes lets you log in once each. They are shown only once — write them down or save them somewhere safe.',
  twoFactorLoginLead: 'This account has two-factor authentication on. Enter the 6-digit code from your authenticator app (or a backup code).',
  twoFactorRequired: 'Enter your 6-digit code',
  twoFactorSetupAtSignup: 'Turn on two-factor authentication after creating my account',
  twoFactorSetupFail: 'Could not set up 2FA: ', twoFactorEnableFail: 'Could not enable 2FA: ',
  twoFactorDisableFail: 'Could not turn off 2FA: ',
  changePasswordTitle: 'CHANGE PASSWORD',
  currentPassword: 'CURRENT PASSWORD',
  changePasswordBtn: 'CHANGE PASSWORD',
  passwordChangedOk: 'Password changed.',
  changePasswordFail: 'Could not change password: ',
  logoutAll: 'LOG OUT EVERYWHERE',
  logoutAllLead: 'Signs this account out on every phone and computer, including this one.',
  logoutAllDone: 'Logged out everywhere. Please log in again.',
  logoutAllFail: 'Could not log out everywhere: ',
  deleteAccountTitle: 'DELETE MY ACCOUNT',
  deleteAccountLead: 'This is permanent. It deletes your account, your jobs and houses, your applications, your messages and your ratings. This cannot be undone.',
  deleteAccountBtn: 'DELETE MY ACCOUNT',
  deleteAccountConfirm: 'Type DELETE to confirm, and enter your password. Your account, posts, applications and messages will be gone for good.',
  deleteAccountType: 'Type DELETE to confirm',
  deleteAccountDone: 'Your account has been deleted.',
  deleteAccountFail: 'Could not delete your account: ',
  deleteAccountOwner: 'The owner account cannot be deleted.',
  twoFactorPending: 'Two-factor authentication: finish the setup in Menu → Security.',
  resetFail: 'Could not reset: ', forgotSendFail: 'Could not send: ',
  hiUser: 'Hi, {name}',
  roleSeekerPill: 'JOB SEEKER', roleEmployerPill: 'EMPLOYER', roleLandlordPill: 'LANDLORD',
  // Dashboard
  dashHomeSeeker: 'FIND A JOB OR FIND A HOME', dashHomeEmployer: 'YOUR JOBS & APPLICATIONS',
  dashHomeLandlord: 'YOUR HOUSES & AVAILABILITY',
  dashProfile: 'MY PROFILE', dashMessages: 'MESSAGES', dashMenu: 'SETTINGS',
  dashSearch: 'SEARCH JOBS & HOUSES',
  tabHome: 'HOME', tabSearch: 'SEARCH', tabProfile: 'PROFILE', tabMessages: 'MESSAGES', tabMenu: 'SETTINGS',
  msgSubMessages: 'MESSAGES', msgSubApplications: 'APPLICATIONS',
  searchRecent: 'RECENT SEARCHES', searchPopularJobs: 'POPULAR JOBS', searchPopularHouses: 'POPULAR HOUSES',
  searchClear: 'CLEAR', searchNoResults: 'No jobs or houses match that search yet.', searchHint: 'Type to search jobs and houses — try “plumber” or “room in Douala”.',
  searchAll: 'ALL', searchJobs: 'JOBS', searchHouses: 'HOUSES',
  searchResults: 'Showing {n} result{s}.',
  // Seeker home
  featuredTitle: 'FEATURED — NEW TODAY',
  featuredEmpty: 'No featured listings yet.', featuredFail: 'Could not load featured listings.',
  searchPh: 'Search jobs and houses…',
  nearMe: 'NEAR ME', nearMeOn: 'NEAR ME ✓', locating: 'LOCATING…',
  saveSearch: '☆ SAVE SEARCH', mapView: 'MAP VIEW', closeMap: 'CLOSE MAP',
  savedSearches: 'MY SAVED SEARCHES',
  askTitle: 'ASK HOMEWORK AI',
  askLead: 'Ask HomeWork AI in English, French or Pidgin — by text or voice. It is an AI advisor in the app: it advises from the real jobs and houses on HomeWork237 and general guidance about jobs, houses and places — and it never invents prices or listings.',
  askChip1: 'Find me a plumber job in Douala',
  askChip2: 'Is 50,000 FCFA fair?',
  askChip3: 'Help me write a job post',
  askChip4: 'How do I avoid scams?',
  askChip5: 'About plumbing jobs',
  askChip6: 'How do I check a house before moving in?',
  askPh: 'Ask the AI about a job or a house…', askBtn: 'ASK AI',
  aiChatSub: 'AI ADVISOR — JOBS & HOUSES', aiChatPreview: 'Ask about jobs, houses, fair prices and scams…', aiChatHello: 'Hello! I\'m Ask HomeWork AI. Ask me about a job or a house.',
  askEmpty: 'Ask something first — for example "plumber in Douala", "plombier à Douala", or tap one of the suggestions above.',
  askThinking: 'Thinking…', askListening: 'Listening… speak now.',
  askNoVoice: 'Voice input is not supported in this browser — please type your question.',
  askNoHear: 'I did not hear anything — please try again or type your question.',
  askVoiceFail: 'Voice input did not work — please type your question.',
  askNoMatch: 'NO MATCHING LISTINGS',
  askNoMatchSub: 'Try a wider search — for example just "plumber" or just "Douala".',
  askFail: 'Ask HomeWork AI could not answer right now: ',
  feedJobs: 'JOBS', feedHouses: 'HOUSES', 
  browseAllJobs: 'BROWSE ALL JOBS', browseAllJobsSub: 'Every job on HomeWork237 — including other people\'s posts.',
  browseAllHouses: 'BROWSE ALL HOUSES', browseAllHousesSub: 'Every house on HomeWork237 — including other people\'s listings.',
  feedLoading: 'Loading listings…', feedLoadingMore: 'Loading more listings…', loadMore: 'LOAD MORE',
  feedShowing: 'Showing {n} of {total} {type}s — keep scrolling for more.',
  feedShowingAll: 'Showing all {n} {type}{s}.',
  feedLoadFail: 'Could not load listings: ',
  apiTimeout: 'The server is taking too long to answer. Check your connection and try again.',
  tryAgain: 'TRY AGAIN',
  feedEmptySearch: 'NO MATCHING {TYPE}S YET',
  feedEmptySearchSub: 'Try a different search — a job, a quarter, or a budget.',
  feedEmpty: 'NO {TYPE}S POSTED YET…',
  feedEmptySub: 'Check back soon — or be the first to post one.',
  myApps: 'MY APPLICATIONS', myAppsEmpty: 'NO APPLICATIONS YET',
  applied: 'APPLIED',
  acceptedNote: ' → ✓ ACCEPTED — message the employer to agree on the start.',
  rejectedNote: ' → NOT ACCEPTED THIS TIME',
  waitingNote: ' → WAITING FOR THE EMPLOYER',
  withdraw: 'WITHDRAW APPLICATION', withdrawConfirm: 'Withdraw this application?',
  withdrawn: 'Application withdrawn.', withdrawFail: 'Could not withdraw: ',
  // Employer / landlord home
  postJob: '+ POST A NEW JOB', postHouse: '+ LIST A NEW HOUSE',
  jobsPosted: 'JOBS YOU POSTED', housesListed: 'HOUSES YOU LISTED',
  myJobsLoading: 'Loading your jobs…', myHousesLoading: 'Loading your houses…',
  myJobsEmpty: 'You have not posted a job yet. Tap “Post a new job” above.',
  myHousesEmpty: 'You have not listed a house yet. Tap “List a new house” above.',
  myJobsCount: '{n} job(s) posted.', myHousesCount: '{n} house(s) listed.',
  appsReceived: 'APPLICATIONS RECEIVED', appsEmpty: 'NO APPLICATIONS RECEIVED YET',
  appsTitle: 'APPLICATIONS', appsReceivedTitle: 'APPLICATIONS RECEIVED',
  backToApps: '← APPLICATIONS', appYourMessage: 'WHAT YOU WROTE IN YOUR APPLICATION', appEditNote: 'You can only change it while the employer has not decided yet.', appEdited: 'Your application was updated.', appEditFail: 'Could not update your application: ',
  takenNote: 'A Taken house disappears from the public feed and comes back when you set it to Available again.',
  editPost: 'EDIT POST', deletePost: 'DELETE POST',
  deleteConfirm: 'Delete this post? This cannot be undone.',
  postDeleted: 'Post deleted.', deleteFail: 'Could not delete: ',
  statusUpdated: 'Status updated to {s}.',
  statusUpdatedTaken: 'Status updated to taken — hidden from the public feed.',
  statusFail: 'Could not update status: ',
  // Listing cards
  badgeJob: 'JOB', badgeHouse: 'HOUSE', verifiedId: '✓ VERIFIED ID',
  priceOnRequest: 'Price on request',
  kmAway: ' · ~{km} km away', inYourCity: ' · in your city',
  rooms: '{n} room(s)',
  saveBtn: '☆ SAVE', savedBtn: '★ SAVED',
  likeFail: 'Could not like: ', saveFail: 'Could not save: ',
  savedToast: 'Saved! Find it under Profile → Saved listings.',
  unsavedToast: 'Removed from saved.',
  statusAvailable: 'Available', statusReserved: 'Reserved', statusTaken: 'Taken',
  statusPending: 'pending', statusAccepted: 'accepted', statusRejected: 'rejected',
  // Detail view
  backFeed: '← BACK TO FEED', backBtn: '← BACK',
  locationL: 'LOCATION:', companyL: 'COMPANY:', categoryL: 'CATEGORY:',
  typeL: 'TYPE:', roomsL: 'ROOMS:',
  reqTitle: 'REQUIREMENTS & CONDITIONS',
  idReqChip: 'ID REQUIRED', cleanChip: '✓ CLEAN RECORD',
  noIdCheck: 'No ID or clean-record check listed for this job.',
  requirementsL: 'Requirements:', conditionsL: 'Conditions:', notSpecified: 'Not specified.',
  jobChecksNote: 'Job posts on HomeWork237 include ID-card and clean-record checks where the employer requires them — see the chips above.',
  postedBy: 'POSTED BY', postedByLoading: 'Loading poster profile…',
  verification: 'Verification: ', idVerified: 'ID card verified',
  notVerified: 'account not yet verified — check ratings and meet in person before paying anything.',
  noRatings: 'No ratings yet.',
  profileLoadFail: 'Profile could not be loaded.',
  checkProfile: 'CHECK {NAME}’S PROFILE & RATINGS',
  managePost: 'MANAGE YOUR POST', editBtn: 'EDIT', deleteBtn: 'DELETE',
  yourPost: 'YOUR POST', appsReceived: '{n} application(s) received', noAppsYet: 'No applications yet',
  feedVisible: 'Showing in the public feed', feedHidden: 'Hidden from the public feed — set it to Available to show it again',
  stepPosted: 'Posted', stepApps: 'Applications', stepReserved: 'Reserved', stepTaken: 'Taken',
  updateStatus: 'UPDATE STATUS', statusTakenHidden: 'Taken (hidden from feed)',
  applyTitle: 'APPLY FOR THIS JOB',
  applyMsgLabel: 'YOUR MESSAGE TO THE EMPLOYER',
  applyPh: 'Tell the employer a little about yourself…',
  sendApplication: 'SEND APPLICATION',
  appSent: 'Application sent! The employer will see it under their Home tab.',
  applyFail: 'Could not apply: ',
  messageTitle: 'MESSAGE {NAME}', yourMessage: 'YOUR MESSAGE',
  sendMessage: 'SEND MESSAGE',
  msgSent: 'Message sent — find the conversation under Messages.',
  msgFail: 'Could not send: ', msgNoPoster: 'Could not find the poster to message.',
  msgPhJob: 'Hello, I am interested in your job: {title}.',
  msgPhHouse: 'Hello, I am interested in your house: {title}.',
  report: 'REPORT THIS LISTING',
  reportPrompt: 'What is wrong with this listing? (scam, wrong information, offensive…)',
  reported: 'Reported — the site owner will review it.', reportFail: 'Could not report: ',
  shareWhatsApp: 'SHARE ON WHATSAPP',
  rateEmployer: 'RATE THIS EMPLOYER',
  rateEmployerLead: 'You applied to this job — leave a rating for the employer.',
  rateWorker: 'RATE THIS WORKER (1–5)',
  stars: 'STARS (1–5)', comment: 'COMMENT', sendRating: 'SEND RATING',
  ratingThanks: 'Thank you — your rating was sent.', ratingFail: 'Could not send rating: ',
  loginToApply: 'LOG IN TO APPLY / MESSAGE',
  scamBanner: 'Stay safe: never pay before you have seen the job or house in person, and never pay an agent fee upfront.',
  // Profile tab
  editProfile: 'EDIT MY PROFILE', changePhoto: 'CHANGE PROFILE PHOTO',
  photoSheetTitle: 'CHANGE YOUR PHOTO',
  removePhoto: 'REMOVE CURRENT PHOTO', changeBanner: 'CHANGE BANNER',
  removeBanner: 'REMOVE CURRENT BANNER', town: 'TOWN', skills: 'SKILLS',
  skillsPh: 'e.g. Plumbing, Driving, Cooking — separate with commas',
  aboutMe: 'ABOUT ME',
  aboutPh: 'Tell people about your skills, your shop, or the house you manage…',
  idCardProfile: 'ID CARD NUMBER (FOR VERIFICATION)',
  idCardPh: 'Enter your ID card number to get the Verified ID badge',
  idOnFile: 'ID on file ••••{last4} — enter a new number only to change it.',
  idPrivacy: 'Your ID number is stored hashed and never shown in full — not even to you after saving, and never to other users. The badge means "ID number provided", not a government-register check.',
  haveIdCard: 'I HAVE A NATIONAL ID CARD', saveProfile: 'SAVE PROFILE',
  profileSaved: 'Profile saved.', profileSaveFail: 'Could not save: ',
  photoFail: 'Your photo could not be saved — the site\u2019s photo storage needs fixing. Try again later.',
  voiceStorageFail: 'Your voice note could not be saved — the site\u2019s photo storage needs fixing. Try again later.',
  myRatings: 'MY RATINGS & REVIEWS', savedListings: 'SAVED LISTINGS',
  editProfileBtn: 'EDIT PROFILE', hideEditForm: 'HIDE EDIT FORM',
  segSaved: 'SAVED',
  nothingSaved: 'NOTHING SAVED YET',
  nothingSavedSub: 'Tap ☆ SAVE on any job or house to keep it here.',
  removeSaved: 'REMOVE FROM SAVED',
  posts: 'POSTS', rating: 'RATING', reviews: 'REVIEWS', applications: 'APPLICATIONS',
  memberSince: 'MEMBER SINCE {date}',
  noBio: 'No bio yet — add one below.',
  idNotVerified: 'ID card not yet verified.',
  idBadgeNote: 'ID number provided — not checked against a government register.',
  newAccountWarn: 'NEW ACCOUNT — NO REVIEWS YET. Meet in person and check their work before paying anything.',
  contactPublic: 'Your phone number and email are shown on your profile so people can reach you.',
  ratingsLoadFail: 'Could not load ratings: ', ratingsFail: 'Could not load ratings.',
  noRatingsYet: 'No ratings yet — ratings appear here after a job or a tenancy.',
  ratedBy: 'Rated by {name}', theirListings: 'THEIR LISTINGS', noListings: 'No listings yet.',
  loadingProfile: 'Loading profile…', profileLoadFail2: 'Could not load this profile: ',
  ratingsReviews: 'RATINGS & REVIEWS',
  // Messages — WhatsApp-style: just MESSAGES, then APPLICATIONS, then
  // the chat list. No lead paragraph, no filters, no extra writing.
  noConvos: 'NO MESSAGES YET',
  convosLoadFail: 'Could not load messages: ',
  allMessages: '← ALL MESSAGES',
  scamBannerShort: 'Never pay before you have seen the job or house in person. Never pay an agent fee upfront.',
  writeMsgPh: 'Write a message…', pickConvo: 'Pick a conversation first.',
  voiceNotSupported: 'Voice notes are not supported in this browser.',
  voiceRecording: 'Recording… tap STOP when done.',
  voiceNothing: 'Nothing was recorded — try again.',
  voiceSending: 'Sending voice note…', voiceSent: 'Voice note sent.',
  voiceFail: 'Could not send voice note: ',
  voiceMicFail: 'Could not start recording: microphone permission is needed.',
  noMessages: 'NO MESSAGES YET', noMessagesSub: 'Write the first message below.',
  sent: '✓ Sent', seen: '✓✓ Seen', deleteMsg: 'Delete',
  deleteMsgConfirm: 'Delete this message? This cannot be undone.',
  msgDeleted: 'Message deleted.', msgDeleteFail: 'Could not delete: ',
  msgLoadFail: 'Could not load messages: ', msgSendFail: 'Could not send: ',
  qrSeeker1: 'Hello, is this still available?', qrSeeker2: 'When can we meet in person?',
  qrSeeker3: 'What is the pay / rent, please?',
  qrOther1: 'Thanks for your message.', qrOther2: 'Can you come tomorrow morning?',
  qrOther3: 'Please share your ID card and experience.',
  // Menu / settings
  notifications: 'NOTIFICATIONS', markAllRead: 'MARK ALL READ', notifBack: 'BACK',
  activityTitle: 'ACTIVITY', menuProfileView: 'VIEW PROFILE',
  landingPage: 'LANDING PAGE', viewLandingPage: 'VIEW LANDING PAGE',
  backToDashboard: 'Back to your dashboard',
  noNotifs: 'NO NOTIFICATIONS YET',
  noNotifsSub: 'New messages, applications and listings in your city will show here.',
  notifReadFail: 'Could not mark read: ',
  notifSettingsTitle: 'NOTIFICATION SETTINGS',
  notifSettingsLead: 'Choose what you want to be told about. New messages, new jobs and houses, and application updates arrive here in the app (bell + badge) as soon as they happen.',
  notifMessages: 'New messages and replies',
  notifListings: 'New jobs and houses in my city',
  notifApplications: 'Application updates (accepted / not accepted)',
  notifSavedSearches: 'Saved-search alerts — new listings that match a search I saved',
  notifBrowserTitle: 'ALERTS ON MY PHONE',
  notifBrowserBtn: 'TURN ON PHONE ALERTS',
  notifBrowserOn: 'Phone alerts are on — you will get a pop-up while HomeWork237 is open.',
  notifBrowserOff: 'Phone alerts are off.',
  notifBrowserGranted: 'Phone alerts turned on.',
  notifBrowserDenied: 'Phone alerts were blocked — allow notifications for this site in your browser settings, then try again.',
  notifBrowserUnsupported: 'This browser cannot show phone alerts — try Chrome on your phone, with the site open.',
  notifPhoneNote: 'Honest note: a website cannot wake your phone when it is closed — real push notifications like that need the mobile app, which comes later. With phone alerts on, you get a pop-up on your phone or computer while HomeWork237 is open, or after you add it to your home screen.',
  notifSaved: 'Notification settings saved.',
  notifSaveFail: 'Could not save notification settings: ',
  cancel: 'CANCEL',
  menuSettings: 'MENU / SETTINGS', theme: 'THEME',
  settingsSearchPh: 'SEARCH SETTINGS', settingsNoMatch: 'NO SETTING MATCHES THAT SEARCH', settingsAccount: 'ACCOUNT', settingsPreferences: 'PREFERENCES', settingsPrivacy: 'PRIVACY & SECURITY', settingsSupport: 'SUPPORT & ABOUT', settingsAboutLead: 'HomeWork237 — find a job, find a home in Cameroon.', settingsVersion: 'VERSION',
  switchDark: 'SWITCH TO DARK', switchLight: 'SWITCH TO LIGHT',
  myRole: 'MY ROLE', signedInAs: 'SIGNED IN AS', ownerAdmin: 'OWNER ADMIN',
  openAdmin: 'OPEN ADMIN', account: 'ACCOUNT', logout: 'LOG OUT',
  languageSetting: 'LANGUAGE',
  installApp: 'INSTALL APP',
  installAppLabel: 'INSTALL APP',
  installIosSteps: 'On iPhone: tap Share (the square with an arrow) at the bottom of Safari, then tap “Add to Home Screen”. HomeWork237 will appear on your home screen like an app.',
  installBrowserSteps: 'In your browser menu, tap “Install app” or “Add to Home screen”. If you do not see it, open this site in Chrome on Android.',
  installAdded: 'Tap INSTALL APP, then confirm — HomeWork237 will be added to your home screen.',
  installDone: 'HomeWork237 is already installed on this phone — open it from your home screen.',
  installShareHint: 'Share sheet opened — tap “Add to Home Screen” there.',
  installSheetTitle: 'INSTALL HOMEWORK237',
  installSheetLead: 'Add it to your home screen — one tap, then it opens like an app.',
  installSheetAdd: 'ADD TO HOME SCREEN',
  languageSaved: 'Language saved.',
  languageSaveFail: 'Could not save language: ',
  // Post form
  postJobT: 'POST A JOB', postHouseT: 'POST A HOUSE',
  editJobT: 'EDIT JOB', editHouseT: 'EDIT HOUSE',
  photoGallery: 'PHOTO (FROM GALLERY)', removeCurrentPhoto: 'REMOVE CURRENT PHOTO',
  titleL: 'TITLE', descriptionL: 'DESCRIPTION',
  companyPh: 'e.g. Akwa Plumbing Services', categoryPh: 'e.g. Plumbing, Cleaning, Driving',
  payAmountL: 'PAY AMOUNT (FCFA)', payPeriodL: 'PAY PERIOD',
  perDay: 'per day', perWeek: 'per week', perMonth: 'per month', perYear: 'per year', once: 'one-time',
  idRequired: 'ID CARD REQUIRED', cleanRecord: 'CLEAN RECORD REQUIRED',
  houseTypeL: 'HOUSE TYPE', chooseType: '— choose a type —',
  priceAmountL: 'PRICE AMOUNT (FCFA)', pricePeriodL: 'PRICE PERIOD',
  roomsLabel: 'ROOMS', locationQuarter: 'LOCATION / QUARTER', locationPh: 'e.g. Bonaberi',
  cityL: 'CITY', useLocation: 'USE MY CURRENT LOCATION',
  locationNote: 'Optional: fills your city and quarter from your location. Only your city and quarter are shown to others — never your exact address or coordinates. You can also type them yourself.',
  requirementsPh: 'For jobs: include ID-card and clean-record checks where needed.',
  publish: 'PUBLISH LISTING', saveChanges: 'SAVE CHANGES',
  publishing: 'Publishing…', saving: 'Saving changes…',
  published: 'Listing published! It is now live in the feed.',
  updated: 'Listing updated.', postSaveFail: 'Could not save: ',
  locFinding: 'Finding your place…',
  locNoSupport: 'Your browser does not support location — please type your quarter and city.',
  locFilled: 'Location filled in — check it and change it if it is wrong.',
  locNoQuarter: 'Location saved, but I could not find your quarter — please type it.',
  locSavedNoName: 'Location saved, but I could not find your quarter name — please type it.',
  locDeclined: 'Location not shared — please type your quarter and city.',
  // Admin
  adminTitle: 'OWNER ADMIN',
  adminLead: 'Only the owner can see this. Data comes from GET /api/admin/overview.',
  downloadCsv: 'DOWNLOAD CSV', downloadJson: 'DOWNLOAD JSON', refresh: 'REFRESH',
  adminOnly: 'Admin is for the owner only.',
  adminLoading: 'Loading overview…', adminLoadFail: 'Could not load admin overview: ',
  adminNoDelete: 'No delete endpoint for {x} in the API yet — nothing was deleted.',
  adminDeleted: 'Deleted.', adminDeleteFail: 'Could not delete: ',
  adminLoadFirst: 'Load the admin overview first.',
  downloaded: 'Downloaded {file}.',
  resetRequests: 'PASSWORD RESET REQUESTS ({n})',
  resetLead: 'Someone asked for a password reset. Create a link and send it to them (e.g. on WhatsApp). Links work once and expire after 1 hour.',
  noResets: 'No pending reset requests.',
  createResetLink: 'CREATE RESET LINK',
  resetLinkMsg: 'Reset link for {email} (valid 1 hour, one use): {link} — copy it and send it to them.',
  resetLinkFail: 'Could not create a reset link: ',
  deleteConfirmAdmin: 'Delete this {x}? This cannot be undone.',
  action: 'ACTION', empty: '(empty)',
  // Misc
  justNow: 'just now', minAgo: '{n} min ago', hAgo: '{n} h ago', dAgo: '{n} d ago',
  nearMeOff: 'Near me is off — newest listings first.',
  nearMeOnToast: 'Showing nearest jobs and houses first.',
  nearNoSupport: 'Your browser does not support location — showing listings in your city first.',
  nearDeclined: 'Location not shared — showing listings in your city ({city}) first.',
  searchSaved: 'Search saved — matching new listings will show under it.',
  searchSaveFail: 'Could not save search: ',
  maxPricePrompt: 'Maximum price in FCFA (leave empty for no limit):',
  mapGrouped: 'PLACES', mapTag: 'GROUPED BY PLACE — NO GPS STORED',
  mapEmpty: 'NO LISTINGS ON THE MAP YET',
  mapEmptySub: 'Places appear here as jobs and houses are posted.',
  all: 'ALL',
  loading: 'Loading…',
});

Object.assign(I18N.fr, {
  navHome: 'ACCUEIL', navAbout: 'À PROPOS', navContact: 'CONTACT',
  login: 'SE CONNECTER', createAccount: 'CRÉER UN COMPTE', langLabel: 'LANGUE',
  heroEyebrow: 'DOUALA · YAOUNDÉ · TOUT LE CAMEROUN',
  heroL1: 'TROUVER UN EMPLOI.', heroL2: 'TROUVER UN LOGEMENT.', heroL3: 'SANS VOUS FAIRE ARNAQUER.',
  heroSub: 'Les jeunes du Cameroun ont du mal à trouver un vrai travail, et les familles qui cherchent un logement se font arnaquer par des agents qui ne veulent que leur argent. HomeWork237 réunit des employeurs vérifiés, de vrais emplois, des propriétaires et de vrais logements en un seul endroit — avec le prix écrit clairement, avant de payer quoi que ce soit.',
  heroCtaWork: 'TROUVER UN EMPLOI', heroCtaHome: 'TROUVER UN LOGEMENT',
  heroTrust1: 'BADGES D’IDENTITÉ VÉRIFIÉE', heroTrust2: 'VRAIES PHOTOS', heroTrust3: 'AUCUN FRAIS D’AGENT À L’AVANCE',
  statJobs: 'EMPLOIS DISPONIBLES', statHouses: 'LOGEMENTS DISPONIBLES', statUsers: 'MEMBRES',
  statsNote: 'Chiffres en direct de HomeWork237.',
  statsUnavailable: 'Les chiffres en direct ne sont pas disponibles pour l’instant — réessayez plus tard.',
  healthChecking: 'Vérification du statut du serveur…',
  serverOnline: 'Statut du serveur : {status}', serverOffline: 'Statut du serveur : impossible de joindre le serveur pour l’instant.',
  lookingTitle: 'QUE CHERCHEZ-VOUS ?',
  choiceWorkSub: 'Parcourez les emplois près de chez vous — plombiers, chauffeurs, femmes de ménage, maçons et plus encore.',
  choiceHomeSub: 'Chambres, studios et maisons avec de vraies photos et des prix en FCFA.',
  freshTitle: 'NOUVEAU SUR HOMEWORK237', tabJobs: 'EMPLOIS', tabHouses: 'LOGEMENTS',
  landingLoading: 'Chargement des annonces en direct…',
  landingUnavailable: 'Les annonces en direct ne sont pas disponibles pour l’instant — réessayez plus tard.',
  landingNoJobs: 'Aucun emploi publié pour l’instant — soyez le premier employeur à en publier un.',
  landingNoHouses: 'Aucun logement proposé pour l’instant — soyez le premier propriétaire à en proposer un.',
  landingCreateEmployer: 'CRÉER UN COMPTE EMPLOYEUR', landingCreateLandlord: 'CRÉER UN COMPTE PROPRIÉTAIRE',
  problemTitle: 'LE PROBLÈME QUE NOUS RÉSOLVONS',
  problem1: 'Les jeunes quittent l’école avec des compétences mais sans endroit fiable pour trouver un emploi payé près de chez eux.',
  problem2: 'Les chercheurs de logement paient des « frais de visite » à des agents pour des maisons qui n’existent pas, ou qui sont déjà prises.',
  problem3: 'Les bons employeurs et les propriétaires honnêtes n’ont aucun moyen simple de joindre directement les gens.',
  answerTitle: 'COMMENT HOMEWORK237 RÉPOND',
  answer1: 'Chaque annonce affiche son vrai prix et son lieu, écrits par l’employeur ou le propriétaire lui-même.',
  answer2: 'Les annonces passent de Disponible → Réservé → Pris, pour ne jamais vous déplacer pour quelque chose de déjà parti.',
  answer3: 'Vous écrivez directement à l’employeur ou au propriétaire dans l’application — aucun intermédiaire qui prend votre argent.',
  doualaTitle: 'YAOUNDÉ, CAMEROUN',
  doualaLead: 'De vraies rues, de vrais quartiers, de vraies personnes — c’est ici que HomeWork237 commence.',
  capMarket: 'JOUR DE MARCHÉ · CAMEROUN', capApartments: 'UN DUPLEX · DOUALA, CAMEROUN', capInside: 'APPARTEMENTS · YAOUNDÉ, CAMEROUN',
  capTailor: 'MAINS HABILES · COUTURE', capCrafts: 'ARTISANAT · MARCHÉ AFRICAIN',
  bannerCap: 'VRAI TRAVAIL · VRAIS LOGEMENTS — CONSTRUITS ENSEMBLE',
  howTitle: 'COMMENT ÇA MARCHE',
  step1T: 'CRÉEZ VOTRE COMPTE',
  step1X: 'Choisissez votre voie : chercher du travail ou un logement, embaucher, ou louer une maison. Votre compte est enregistré — connectez-vous à tout moment et tout est toujours là.',
  step2T: 'PUBLIEZ OU CHERCHEZ, AVEC PHOTOS',
  step2X: 'Les employeurs publient des emplois et les propriétaires proposent des logements avec de vraies photos prises avec leur téléphone. Les chercheurs cherchent par ville, prix et type.',
  step3T: 'PARLEZ DIRECTEMENT, PUIS RENCONTREZ-VOUS',
  step3X: 'Postulez dans l’application, écrivez à l’autre partie, et suivez le changement de statut de l’annonce pour que personne ne perde un déplacement.',
  createFree: 'CRÉEZ VOTRE COMPTE GRATUIT',
  founderEyebrow: 'LE FONDATEUR', founderTitle: 'JE L’AI CONSTRUIT PARCE QUE JE VIS CE PROBLÈME',
  founderQuote: '« J’ai créé HomeWork237 pour qu’aucun jeune ne se fasse arnaquer pour un emploi ou un logement. » — LIL ROD X',
  founderText: 'J’ai vu des amis perdre de l’argent à cause de faux agents et rater du travail parce que les opportunités ne circulent que par le bouche-à-oreille. J’ai construit HomeWork237 comme réponse, étape par étape : d’abord un site web qui fonctionne, puis une application mobile avec une vraie équipe derrière.',
  contactTitle: 'CONTACTEZ-NOUS',
  contactLead: 'Questions, partenariats, ou parrainage du projet — écrivez-nous et votre message sera enregistré dans la boîte de réception de l’équipe HomeWork237.',
  contactName: 'VOTRE NOM', contactEmail: 'VOTRE E-MAIL', contactMessage: 'VOTRE MESSAGE', contactSend: 'ENVOYER LE MESSAGE',
  contactThanks: 'Merci — votre message a été envoyé.',
  contactFail: 'Impossible d’envoyer : ',
  footerCopyright: '© 2026 HomeWork237.',
  authLogin: 'SE CONNECTER', authRegister: 'CRÉER UN COMPTE',
  email: 'E-MAIL', password: 'MOT DE PASSE', forgot: 'Mot de passe oublié ?',
  username: 'NOM D’UTILISATEUR', usernameOrEmail: 'NOM D’UTILISATEUR OU E-MAIL', usernameOrEmailPh: 'Nom d’utilisateur ou e-mail',
  emailOrUsername: 'E-MAIL OU NOM D’UTILISATEUR',
  usernamePh: 'p. ex. amina237',
  usernameHint: 'Votre nom de connexion — 3 à 20 lettres, chiffres ou _, commençant par une lettre. Vous l’utiliserez pour vous connecter au lieu de votre e-mail.',
  usernameTaken: 'Ce nom d’utilisateur est déjà pris. Essayez-en un autre.',
  usernameAvailable: 'Ce nom d’utilisateur est libre.',
  usernameInvalid: 'Choisissez un nom d’utilisateur de 3 à 20 caractères : lettres, chiffres et tiret bas uniquement, commençant par une lettre (par exemple amina237).',
  usernameChecking: 'Vérification…',
  wrongLogin: 'Nom d’utilisateur, e-mail ou mot de passe incorrect.',
  pickUsername: 'CHOISIR UN NOM D’UTILISATEUR',
  pickUsernameLead: 'Choisissez un nom d’utilisateur pour vous connecter avec la prochaine fois — plus besoin de taper votre e-mail à chaque fois.',
  resetTitle: 'RÉINITIALISER VOTRE MOT DE PASSE',
  resetLead: 'Entrez l’e-mail ou le nom d’utilisateur de votre compte. Si un compte existe, un code à 6 chiffres sera envoyé à cet e-mail. Il expire dans 10 minutes.',
  resetSend: 'ENVOYER LE CODE', backLogin: '← RETOUR À LA CONNEXION',
  forgotCodeLead: 'Nous avons envoyé un code à 6 chiffres à votre e-mail. Entrez-le ci-dessous, puis choisissez un nouveau mot de passe. Le code expire dans 10 minutes.',
  resetCodeLabel: 'CODE À 6 CHIFFRES', resetCodePh: 'Code à 6 chiffres', resendCode: 'RENVOYER LE CODE',
  resetCodeBad: 'Entrez le code à 6 chiffres envoyé à votre e-mail.',
  newPassTitle: 'CHOISISSEZ UN NOUVEAU MOT DE PASSE',
  newPassLead: 'Votre ancien mot de passe cessera de fonctionner dès que vous aurez défini le nouveau. Ce lien ne fonctionne qu’une fois et expire après 1 heure.',
  newPassword: 'NOUVEAU MOT DE PASSE', repeatPassword: 'RÉPÉTEZ LE NOUVEAU MOT DE PASSE', setNewPassword: 'DÉFINIR LE NOUVEAU MOT DE PASSE',
  fullName: 'NOM COMPLET', phone: 'TÉLÉPHONE',
  idCardOptional: 'NUMÉRO DE CARTE D’IDENTITÉ (FACULTATIF — POUR VÉRIFICATION)',
  idCardNote: 'Utilisé uniquement pour vous donner un badge d’identité vérifiée. Il est stocké haché, jamais affiché en entier à qui que ce soit, et jamais vérifié auprès d’un registre officiel.',
  city: 'VILLE', iAm: 'JE SUIS…',
  seekerRole: 'CHERCHEUR', seekerRoleSub: 'à la recherche d’un emploi / d’un logement',
  employerRole: 'EMPLOYEUR', employerRoleSub: 'qui embauche',
  landlordRole: 'PROPRIÉTAIRE / AGENT', landlordRoleSub: 'qui propose des logements',
  createAccountBtn: 'CRÉER UN COMPTE',
  emailInvalid: 'Cette adresse e-mail ne semble pas valide — vérifiez-la et réessayez.',
  emailNotReal: 'Cette adresse e-mail ne semble pas réelle — vérifiez-la et réessayez.',
  yourUsernameIs: 'Votre nom d’utilisateur est',
  completeProfileTitle: 'COMPLÉTEZ VOTRE PROFIL',
  completeProfileLead: 'Ajoutez le reste pour que les gens puissent vous joindre — et vérifiez votre compte pour obtenir le badge Vérifié bleu.',
  completeProfileBtn: 'COMPLÉTER MON PROFIL',
  completeProfileLater: 'Pas maintenant',
  completeProfilePhone: 'Numéro de téléphone',
  completeProfileCity: 'Ville',
  completeProfileId: 'Carte d’identité — pour le badge Vérifié',
  completeProfilePhoto: 'Photo de profil',
  completeProfileUsername: 'Changez votre nom d’utilisateur si vous voulez',
  loggingIn: 'Connexion…', creatingAccount: 'Création de votre compte…',
  welcomeBack: 'Bon retour !', accountCreated: 'Compte créé — bienvenue sur HomeWork237 !',
  loggedOut: 'Déconnecté. À bientôt !',
  welcomeTitle: 'BIENVENUE !',
  roleChoiceLead: 'Que cherchez-vous aujourd’hui ?',
  roleChoiceWorkSub: 'Parcourir les emplois près de chez vous', roleChoiceHomeSub: 'Parcourir les logements près de chez vous',
  roleChoiceNote: 'Vous pouvez passer des emplois aux logements à tout moment depuis le fil.',
  sending: 'Envoi…', resetMismatch: 'Les deux nouveaux mots de passe ne correspondent pas.',
  settingPassword: 'Définition de votre nouveau mot de passe…',
  passwordChanged: 'Mot de passe modifié — connectez-vous avec votre nouveau mot de passe.',
  // Account security: strong passwords, 2FA, change / delete account
  confirmPassword: 'CONFIRMER LE MOT DE PASSE',
  pwRulesTitle: 'Votre mot de passe doit contenir :',
  pwRuleLength: 'Au moins 8 caractères',
  pwRuleLetter: 'Une lettre (A–Z)',
  pwRuleNumber: 'Un chiffre (0–9)',
  pwRuleSpecial: 'Un caractère spécial (! @ # $ %)',
  pwRuleMatch: 'Les deux mots de passe correspondent',
  pwShow: 'Afficher le mot de passe', pwHide: 'Masquer le mot de passe',
  pwWeak: 'Votre mot de passe doit contenir au moins 8 caractères, une lettre, un chiffre et un caractère spécial (comme ! @ # $).',
  pwMismatch: 'Les deux mots de passe ne correspondent pas.',
  securityTitle: 'SÉCURITÉ',
  twoFactorTitle: 'AUTHENTIFICATION À DEUX FACTEURS (2FA)',
  twoFactorLead: 'Avec la 2FA, la connexion demande votre mot de passe ET un code à 6 chiffres de votre application d’authentification (Google Authenticator, Microsoft Authenticator ou toute application TOTP) — même si quelqu’un connaît votre mot de passe, il ne peut pas entrer.',
  twoFactorOn: '2FA ACTIVÉE ✓', twoFactorOff: '2FA DÉSACTIVÉE',
  twoFactorSetup: 'CONFIGURER LA 2FA', twoFactorDisable: 'DÉSACTIVER LA 2FA',
  twoFactorSetupLead: '1. Ouvrez votre application d’authentification, ajoutez un compte et tapez la clé secrète ci-dessous. 2. Tapez le code à 6 chiffres affiché, puis touchez Activer.',
  twoFactorSecret: 'Votre clé secrète — tapez-la dans l’application :',
  twoFactorCode: 'CODE À 6 CHIFFRES DE VOTRE APPLICATION',
  twoFactorEnable: 'ACTIVER LA 2FA', twoFactorVerify: 'VÉRIFIER LE CODE',
  twoFactorEnabled: 'L’authentification à deux facteurs est activée. Gardez vos codes de secours en lieu sûr.',
  twoFactorDisabled: 'L’authentification à deux facteurs est désactivée.',
  twoFactorBadCode: 'Ce code n’est pas correct. Vérifiez votre application et réessayez.',
  twoFactorBackupTitle: 'VOS CODES DE SECOURS — ENREGISTREZ-LES MAINTENANT',
  twoFactorBackupLead: 'Si vous perdez votre téléphone, un de ces codes vous permet de vous connecter une fois chacun. Ils ne sont affichés qu’une seule fois — notez-les ou enregistrez-les en lieu sûr.',
  twoFactorLoginLead: 'Ce compte a l’authentification à deux facteurs. Entrez le code à 6 chiffres de votre application (ou un code de secours).',
  twoFactorRequired: 'Entrez votre code à 6 chiffres',
  twoFactorSetupAtSignup: 'Activer l’authentification à deux facteurs après la création de mon compte',
  twoFactorSetupFail: 'Impossible de configurer la 2FA : ', twoFactorEnableFail: 'Impossible d’activer la 2FA : ',
  twoFactorDisableFail: 'Impossible de désactiver la 2FA : ',
  changePasswordTitle: 'CHANGER LE MOT DE PASSE',
  currentPassword: 'MOT DE PASSE ACTUEL',
  changePasswordBtn: 'CHANGER LE MOT DE PASSE',
  passwordChangedOk: 'Mot de passe modifié.',
  changePasswordFail: 'Impossible de changer le mot de passe : ',
  logoutAll: 'SE DÉCONNECTER PARTOUT',
  logoutAllLead: 'Déconnecte ce compte de tous les téléphones et ordinateurs, y compris celui-ci.',
  logoutAllDone: 'Déconnecté partout. Veuillez vous reconnecter.',
  logoutAllFail: 'Impossible de se déconnecter partout : ',
  deleteAccountTitle: 'SUPPRIMER MON COMPTE',
  deleteAccountLead: 'C’est définitif. Cela supprime votre compte, vos emplois et maisons, vos candidatures, vos messages et vos avis. Impossible d’annuler.',
  deleteAccountBtn: 'SUPPRIMER MON COMPTE',
  deleteAccountConfirm: 'Tapez SUPPRIMER pour confirmer, et entrez votre mot de passe. Votre compte, vos annonces, vos candidatures et vos messages disparaîtront pour de bon.',
  deleteAccountType: 'Tapez SUPPRIMER pour confirmer',
  deleteAccountDone: 'Votre compte a été supprimé.',
  deleteAccountFail: 'Impossible de supprimer votre compte : ',
  deleteAccountOwner: 'Le compte du propriétaire ne peut pas être supprimé.',
  twoFactorPending: 'Authentification à deux facteurs : terminez la configuration dans Menu → Sécurité.',
  resetFail: 'Impossible de réinitialiser : ', forgotSendFail: 'Impossible d’envoyer : ',
  hiUser: 'Bonjour, {name}',
  roleSeekerPill: 'CHERCHEUR D’EMPLOI', roleEmployerPill: 'EMPLOYEUR', roleLandlordPill: 'PROPRIÉTAIRE',
  dashHomeSeeker: 'TROUVER UN EMPLOI OU UN LOGEMENT', dashHomeEmployer: 'VOS EMPLOIS ET CANDIDATURES',
  dashHomeLandlord: 'VOS LOGEMENTS ET DISPONIBILITÉS',
  dashProfile: 'MON PROFIL', dashMessages: 'MESSAGES', dashMenu: 'RÉGLAGES',
  dashSearch: 'CHERCHER UN EMPLOI OU UN LOGEMENT',
  tabHome: 'ACCUEIL', tabSearch: 'RECHERCHE', tabProfile: 'PROFIL', tabMessages: 'MESSAGES', tabMenu: 'RÉGLAGES',
  msgSubMessages: 'MESSAGES', msgSubApplications: 'CANDIDATURES',
  searchRecent: 'RECHERCHES RÉCENTES', searchPopularJobs: 'EMPLOIS POPULAIRES', searchPopularHouses: 'LOGEMENTS POPULAIRES',
  searchClear: 'EFFACER', searchNoResults: 'Aucun emploi ni logement ne correspond à cette recherche.', searchHint: 'Tapez pour chercher — essayez « plombier » ou « chambre à Douala ».',
  searchAll: 'TOUT', searchJobs: 'EMPLOIS', searchHouses: 'LOGEMENTS',
  searchResults: 'Affichage de {n} résultat{s}.',
  featuredTitle: 'À LA UNE — NOUVEAU AUJOURD’HUI',
  featuredEmpty: 'Aucune annonce à la une pour l’instant.', featuredFail: 'Impossible de charger les annonces à la une.',
  searchPh: 'Chercher un emploi ou un logement…',
  nearMe: 'PRÈS DE MOI', nearMeOn: 'PRÈS DE MOI ✓', locating: 'LOCALISATION…',
  saveSearch: '☆ ENREGISTRER', mapView: 'VUE CARTE', closeMap: 'FERMER LA CARTE',
  savedSearches: 'MES RECHERCHES ENREGISTRÉES',
  askTitle: 'DEMANDER À HOMEWORK AI',
  askLead: 'Demandez à HomeWork AI en anglais, en français ou en pidgin — par texte ou par voix. C’est un conseiller IA dans l’application : il conseille à partir des vrais emplois et logements sur HomeWork237 et de conseils généraux sur les emplois, les logements et les lieux — et il n’invente jamais de prix ni d’annonces.',
  askChip1: 'Trouve-moi un emploi de plombier à Douala',
  askChip2: '50 000 FCFA, c’est juste ?',
  askChip3: 'Aide-moi à rédiger une annonce d’emploi',
  askChip4: 'Comment éviter les arnaques ?',
  askChip5: 'À propos des emplois de plomberie',
  askChip6: 'Comment vérifier un logement avant d’emménager ?',
  askPh: 'Demandez à l’IA pour un emploi ou un logement…', askBtn: 'DEMANDER À L’IA',
  aiChatSub: 'CONSEILLER IA — EMPLOIS ET LOGEMENTS', aiChatPreview: 'Demandez pour un emploi, un logement, un prix juste ou les arnaques…', aiChatHello: 'Bonjour ! Je suis Ask HomeWork AI. Demandez-moi pour un emploi ou un logement.',
  askEmpty: 'Posez d’abord une question — par exemple « plombier à Douala », « plombier à Douala », ou touchez une des suggestions ci-dessus.',
  askThinking: 'Réflexion…', askListening: 'J’écoute… parlez maintenant.',
  askNoVoice: 'La saisie vocale n’est pas prise en charge par ce navigateur — veuillez taper votre question.',
  askNoHear: 'Je n’ai rien entendu — réessayez ou tapez votre question.',
  askVoiceFail: 'La saisie vocale n’a pas fonctionné — veuillez taper votre question.',
  askNoMatch: 'AUCUNE ANNONCE CORRESPONDANTE',
  askNoMatchSub: 'Essayez une recherche plus large — par exemple juste « plombier » ou juste « Douala ».',
  askFail: 'Ask HomeWork AI n’a pas pu répondre pour l’instant : ',
  feedJobs: 'EMPLOIS', feedHouses: 'LOGEMENTS', 
  browseAllJobs: 'VOIR TOUS LES EMPLOIS', browseAllJobsSub: 'Tous les emplois sur HomeWork237 — y compris ceux des autres.',
  browseAllHouses: 'VOIR TOUS LES LOGEMENTS', browseAllHousesSub: 'Tous les logements sur HomeWork237 — y compris ceux des autres.',
  feedLoading: 'Chargement des annonces…', feedLoadingMore: 'Chargement d’autres annonces…', loadMore: 'CHARGER PLUS',
  feedShowing: 'Affichage de {n} sur {total} {type}s — continuez à défiler pour en voir plus.',
  feedShowingAll: 'Affichage des {n} {type}{s}.',
  feedLoadFail: 'Impossible de charger les annonces : ',
  apiTimeout: 'Le serveur met trop de temps à répondre. Vérifiez votre connexion et réessayez.',
  tryAgain: 'RÉESSAYER',
  feedEmptySearch: 'AUCUN(E) {TYPE} CORRESPONDANT(E) POUR L’INSTANT',
  feedEmptySearchSub: 'Essayez une autre recherche — un emploi, un quartier, ou un budget.',
  feedEmpty: 'AUCUN(E) {TYPE} PUBLIÉ(E) POUR L’INSTANT…',
  feedEmptySub: 'Revenez bientôt — ou soyez le premier à en publier un.',
  myApps: 'MES CANDIDATURES', myAppsEmpty: 'AUCUNE CANDIDATURE POUR L’INSTANT',
  applied: 'CANDIDATURE ENVOYÉE',
  acceptedNote: ' → ✓ ACCEPTÉ — écrivez à l’employeur pour convenir du début.',
  rejectedNote: ' → NON ACCEPTÉ CETTE FOIS-CI',
  waitingNote: ' → EN ATTENTE DE L’EMPLOYEUR',
  withdraw: 'RETIRER LA CANDIDATURE', withdrawConfirm: 'Retirer cette candidature ?',
  withdrawn: 'Candidature retirée.', withdrawFail: 'Impossible de retirer : ',
  postJob: '+ PUBLIER UN NOUVEL EMPLOI', postHouse: '+ PROPOSER UN NOUVEAU LOGEMENT',
  jobsPosted: 'EMPLOIS QUE VOUS AVEZ PUBLIÉS', housesListed: 'LOGEMENTS QUE VOUS AVEZ PROPOSÉS',
  myJobsLoading: 'Chargement de vos emplois…', myHousesLoading: 'Chargement de vos logements…',
  myJobsEmpty: 'Vous n’avez pas encore publié d’emploi. Touchez « Publier un nouvel emploi » ci-dessus.',
  myHousesEmpty: 'Vous n’avez pas encore proposé de logement. Touchez « Proposer un nouveau logement » ci-dessus.',
  myJobsCount: '{n} emploi(s) publié(s).', myHousesCount: '{n} logement(s) proposé(s).',
  appsReceived: 'CANDIDATURES REÇUES', appsEmpty: 'AUCUNE CANDIDATURE REÇUE POUR L’INSTANT',
  appsTitle: 'CANDIDATURES', appsReceivedTitle: 'CANDIDATURES REÇUES',
  backToApps: '← CANDIDATURES', appYourMessage: 'CE QUE VOUS AVEZ ÉCRIT DANS VOTRE CANDIDATURE', appEditNote: 'Vous ne pouvez le modifier que tant que l’employeur n’a pas encore décidé.', appEdited: 'Votre candidature a été mise à jour.', appEditFail: 'Impossible de mettre à jour votre candidature : ',
  takenNote: 'Un logement Pris disparaît du fil public et revient quand vous le remettez à Disponible.',
  editPost: 'MODIFIER L’ANNONCE', deletePost: 'SUPPRIMER L’ANNONCE',
  deleteConfirm: 'Supprimer cette annonce ? Cette action est définitive.',
  postDeleted: 'Annonce supprimée.', deleteFail: 'Impossible de supprimer : ',
  statusUpdated: 'Statut mis à jour : {s}.',
  statusUpdatedTaken: 'Statut mis à jour : pris — masqué du fil public.',
  statusFail: 'Impossible de mettre à jour le statut : ',
  badgeJob: 'EMPLOI', badgeHouse: 'LOGEMENT', verifiedId: '✓ IDENTITÉ VÉRIFIÉE',
  priceOnRequest: 'Prix sur demande',
  kmAway: ' · à environ {km} km', inYourCity: ' · dans votre ville',
  rooms: '{n} pièce(s)',
  saveBtn: '☆ ENREGISTRER', savedBtn: '★ ENREGISTRÉ',
  likeFail: 'Impossible d’aimer : ', saveFail: 'Impossible d’enregistrer : ',
  savedToast: 'Enregistré ! Retrouvez-le sous Profil → Annonces enregistrées.',
  unsavedToast: 'Retiré des enregistrés.',
  statusAvailable: 'Disponible', statusReserved: 'Réservé', statusTaken: 'Pris',
  statusPending: 'en attente', statusAccepted: 'accepté', statusRejected: 'refusé',
  backFeed: '← RETOUR AU FIL', backBtn: '← RETOUR',
  locationL: 'LIEU :', companyL: 'ENTREPRISE :', categoryL: 'CATÉGORIE :',
  typeL: 'TYPE :', roomsL: 'PIÈCES :',
  reqTitle: 'EXIGENCES ET CONDITIONS',
  idReqChip: 'CARTE D’IDENTITÉ REQUISE', cleanChip: '✓ CASIER VIERGE',
  noIdCheck: 'Aucune vérification d’identité ou de casier judiciaire indiquée pour cet emploi.',
  requirementsL: 'Exigences :', conditionsL: 'Conditions :', notSpecified: 'Non précisé.',
  jobChecksNote: 'Les annonces d’emploi sur HomeWork237 incluent des vérifications de carte d’identité et de casier judiciaire quand l’employeur les exige — voir les pastilles ci-dessus.',
  postedBy: 'PUBLIÉ PAR', postedByLoading: 'Chargement du profil de l’auteur…',
  verification: 'Vérification : ', idVerified: 'Carte d’identité vérifiée',
  notVerified: 'compte pas encore vérifié — vérifiez les avis et rencontrez la personne avant de payer quoi que ce soit.',
  noRatings: 'Aucun avis pour l’instant.',
  profileLoadFail: 'Impossible de charger le profil.',
  checkProfile: 'VOIR LE PROFIL ET LES AVIS DE {NAME}',
  managePost: 'GÉRER VOTRE ANNONCE', editBtn: 'MODIFIER', deleteBtn: 'SUPPRIMER',
  yourPost: 'VOTRE ANNONCE', appsReceived: '{n} candidature(s) reçue(s)', noAppsYet: 'Aucune candidature pour l’instant',
  feedVisible: 'Visible dans le fil public', feedHidden: 'Masquée du fil public — remettez-la sur Disponible pour la montrer à nouveau',
  stepPosted: 'Publiée', stepApps: 'Candidatures', stepReserved: 'Réservée', stepTaken: 'Prise',
  updateStatus: 'METTRE À JOUR LE STATUT', statusTakenHidden: 'Pris (masqué du fil)',
  applyTitle: 'POSTULER À CET EMPLOI',
  applyMsgLabel: 'VOTRE MESSAGE À L’EMPLOYEUR',
  applyPh: 'Parlez un peu de vous à l’employeur…',
  sendApplication: 'ENVOYER LA CANDIDATURE',
  appSent: 'Candidature envoyée ! L’employeur la verra sous son onglet Accueil.',
  applyFail: 'Impossible de postuler : ',
  messageTitle: 'MESSAGE À {NAME}', yourMessage: 'VOTRE MESSAGE',
  sendMessage: 'ENVOYER LE MESSAGE',
  msgSent: 'Message envoyé — retrouvez la conversation sous Messages.',
  msgFail: 'Impossible d’envoyer : ', msgNoPoster: 'Impossible de trouver l’auteur à contacter.',
  msgPhJob: 'Bonjour, je suis intéressé(e) par votre emploi : {title}.',
  msgPhHouse: 'Bonjour, je suis intéressé(e) par votre logement : {title}.',
  report: 'SIGNALER CETTE ANNONCE',
  reportPrompt: 'Qu’est-ce qui ne va pas avec cette annonce ? (arnaque, fausse information, offensant…)',
  reported: 'Signalé — le propriétaire du site va l’examiner.', reportFail: 'Impossible de signaler : ',
  shareWhatsApp: 'PARTAGER SUR WHATSAPP',
  rateEmployer: 'NOTER CET EMPLOYEUR',
  rateEmployerLead: 'Vous avez postulé à cet emploi — laissez une note pour l’employeur.',
  rateWorker: 'NOTER CE TRAVAILLEUR (1–5)',
  stars: 'ÉTOILES (1–5)', comment: 'COMMENTAIRE', sendRating: 'ENVOYER LA NOTE',
  ratingThanks: 'Merci — votre note a été envoyée.', ratingFail: 'Impossible d’envoyer la note : ',
  loginToApply: 'CONNECTEZ-VOUS POUR POSTULER / ENVOYER UN MESSAGE',
  scamBanner: 'Restez prudent : ne payez jamais avant d’avoir vu l’emploi ou le logement en personne, et ne payez jamais de frais d’agent à l’avance.',
  editProfile: 'MODIFIER MON PROFIL', changePhoto: 'CHANGER LA PHOTO DE PROFIL',
  photoSheetTitle: 'CHANGER VOTRE PHOTO',
  removePhoto: 'SUPPRIMER LA PHOTO ACTUELLE', changeBanner: 'CHANGER LA BANNIÈRE',
  removeBanner: 'SUPPRIMER LA BANNIÈRE ACTUELLE', town: 'VILLE', skills: 'COMPÉTENCES',
  skillsPh: 'ex. Plomberie, Conduite, Cuisine — séparez par des virgules',
  aboutMe: 'À PROPOS DE MOI',
  aboutPh: 'Parlez aux gens de vos compétences, de votre atelier, ou du logement que vous gérez…',
  idCardProfile: 'NUMÉRO DE CARTE D’IDENTITÉ (POUR VÉRIFICATION)',
  idCardPh: 'Entrez votre numéro de carte d’identité pour obtenir le badge d’identité vérifiée',
  idOnFile: 'Carte enregistrée ••••{last4} — entrez un nouveau numéro uniquement pour le changer.',
  idPrivacy: 'Votre numéro d’identité est stocké haché et jamais affiché en entier — pas même à vous après l’enregistrement, et jamais aux autres utilisateurs. Le badge signifie « numéro d’identité fourni », pas une vérification auprès d’un registre officiel.',
  haveIdCard: 'J’AI UNE CARTE NATIONALE D’IDENTITÉ', saveProfile: 'ENREGISTRER LE PROFIL',
  profileSaved: 'Profil enregistré.', profileSaveFail: 'Impossible d’enregistrer : ',
  photoFail: 'Votre photo n’a pas pu être enregistrée — le stockage des photos du site doit être réparé. Réessayez plus tard.',
  voiceStorageFail: 'Votre note vocale n’a pas pu être enregistrée — le stockage des photos du site doit être réparé. Réessayez plus tard.',
  myRatings: 'MES NOTES ET AVIS', savedListings: 'ANNONCES ENREGISTRÉES',
  editProfileBtn: 'MODIFIER MON PROFIL', hideEditForm: 'MASQUER LE FORMULAIRE',
  segSaved: 'ENREGISTRÉES',
  nothingSaved: 'RIEN D’ENREGISTRÉ POUR L’INSTANT',
  nothingSavedSub: 'Touchez ☆ ENREGISTRER sur n’importe quel emploi ou logement pour le garder ici.',
  removeSaved: 'RETIRER DES ENREGISTRÉS',
  posts: 'ANNONCES', rating: 'NOTE', reviews: 'AVIS', applications: 'CANDIDATURES',
  memberSince: 'MEMBRE DEPUIS LE {date}',
  noBio: 'Pas encore de bio — ajoutez-en une ci-dessous.',
  idNotVerified: 'Carte d’identité pas encore vérifiée.',
  idBadgeNote: 'Numéro d’identité fourni — non vérifié auprès d’un registre officiel.',
  newAccountWarn: 'NOUVEAU COMPTE — AUCUN AVIS POUR L’INSTANT. Rencontrez la personne et vérifiez son travail avant de payer quoi que ce soit.',
  contactPublic: 'Votre numéro de téléphone et votre e-mail sont affichés sur votre profil pour que les gens puissent vous joindre.',
  ratingsLoadFail: 'Impossible de charger les avis : ', ratingsFail: 'Impossible de charger les avis.',
  noRatingsYet: 'Aucun avis pour l’instant — les avis apparaissent ici après un emploi ou une location.',
  ratedBy: 'Noté par {name}', theirListings: 'SES ANNONCES', noListings: 'Aucune annonce pour l’instant.',
  loadingProfile: 'Chargement du profil…', profileLoadFail2: 'Impossible de charger ce profil : ',
  ratingsReviews: 'NOTES ET AVIS',
  noConvos: 'AUCUN MESSAGE POUR L’INSTANT',
  convosLoadFail: 'Impossible de charger les messages : ',
  allMessages: '← TOUS LES MESSAGES',
  scamBannerShort: 'Ne payez jamais avant d’avoir vu l’emploi ou le logement en personne. Ne payez jamais de frais d’agent à l’avance.',
  writeMsgPh: 'Écrivez un message…', pickConvo: 'Choisissez d’abord une conversation.',
  voiceNotSupported: 'Les notes vocales ne sont pas prises en charge par ce navigateur.',
  voiceRecording: 'Enregistrement… touchez ARRÊT quand vous avez terminé.',
  voiceNothing: 'Rien n’a été enregistré — réessayez.',
  voiceSending: 'Envoi de la note vocale…', voiceSent: 'Note vocale envoyée.',
  voiceFail: 'Impossible d’envoyer la note vocale : ',
  voiceMicFail: 'Impossible de démarrer l’enregistrement : l’autorisation du microphone est nécessaire.',
  noMessages: 'AUCUN MESSAGE POUR L’INSTANT', noMessagesSub: 'Écrivez le premier message ci-dessous.',
  sent: '✓ Envoyé', seen: '✓✓ Vu', deleteMsg: 'Supprimer',
  deleteMsgConfirm: 'Supprimer ce message ? Cette action est définitive.',
  msgDeleted: 'Message supprimé.', msgDeleteFail: 'Impossible de supprimer : ',
  msgLoadFail: 'Impossible de charger les messages : ', msgSendFail: 'Impossible d’envoyer : ',
  qrSeeker1: 'Bonjour, est-ce encore disponible ?', qrSeeker2: 'Quand pouvons-nous nous rencontrer en personne ?',
  qrSeeker3: 'Quel est le salaire / le loyer, s’il vous plaît ?',
  qrOther1: 'Merci pour votre message.', qrOther2: 'Pouvez-vous venir demain matin ?',
  qrOther3: 'Veuillez partager votre carte d’identité et votre expérience.',
  notifications: 'NOTIFICATIONS', markAllRead: 'TOUT MARQUER COMME LU', notifBack: 'RETOUR',
  activityTitle: 'ACTIVITÉ', menuProfileView: 'VOIR LE PROFIL',
  landingPage: 'PAGE D’ACCUEIL', viewLandingPage: 'VOIR LA PAGE D’ACCUEIL',
  backToDashboard: 'Retour à votre tableau de bord',
  noNotifs: 'AUCUNE NOTIFICATION POUR L’INSTANT',
  noNotifsSub: 'Les nouveaux messages, candidatures et annonces de votre ville apparaîtront ici.',
  notifReadFail: 'Impossible de marquer comme lu : ',
  notifSettingsTitle: 'RÉGLAGES DES NOTIFICATIONS',
  notifSettingsLead: 'Choisissez ce dont vous voulez être informé. Les nouveaux messages, les nouveaux emplois et logements, et les décisions sur vos candidatures arrivent ici dans l’application (cloche + badge) dès qu’ils se produisent.',
  notifMessages: 'Nouveaux messages et réponses',
  notifListings: 'Nouveaux emplois et logements dans ma ville',
  notifApplications: 'Décisions sur mes candidatures (acceptée / refusée)',
  notifSavedSearches: 'Alertes de mes recherches enregistrées — les nouvelles annonces qui correspondent à une recherche que j’ai enregistrée',
  notifBrowserTitle: 'ALERTES SUR MON TÉLÉPHONE',
  notifBrowserBtn: 'ACTIVER LES ALERTES TÉLÉPHONE',
  notifBrowserOn: 'Les alertes téléphone sont activées — vous recevrez une fenêtre pop-up tant que HomeWork237 est ouvert.',
  notifBrowserOff: 'Les alertes téléphone sont désactivées.',
  notifBrowserGranted: 'Alertes téléphone activées.',
  notifBrowserDenied: 'Les alertes téléphone ont été bloquées — autorisez les notifications pour ce site dans les réglages de votre navigateur, puis réessayez.',
  notifBrowserUnsupported: 'Ce navigateur ne peut pas afficher les alertes téléphone — essayez Chrome sur votre téléphone, avec le site ouvert.',
  notifPhoneNote: 'Pour être honnête : un site web ne peut pas réveiller votre téléphone quand il est fermé — les vraies notifications push comme ça ont besoin de l’application mobile, qui viendra plus tard. Avec les alertes téléphone activées, vous recevez une fenêtre pop-up sur votre téléphone ou votre ordinateur tant que HomeWork237 est ouvert, ou après l’avoir ajouté à votre écran d’accueil.',
  notifSaved: 'Réglages des notifications enregistrés.',
  notifSaveFail: 'Impossible d’enregistrer les réglages des notifications : ',
  cancel: 'ANNULER',
  menuSettings: 'MENU / RÉGLAGES', theme: 'THÈME',
  settingsSearchPh: 'RECHERCHER DANS LES RÉGLAGES', settingsNoMatch: 'AUCUN RÉGLAGE NE CORRESPOND À CETTE RECHERCHE', settingsAccount: 'COMPTE', settingsPreferences: 'PRÉFÉRENCES', settingsPrivacy: 'CONFIDENTIALITÉ ET SÉCURITÉ', settingsSupport: 'AIDE ET À PROPOS', settingsAboutLead: 'HomeWork237 — trouver un emploi, trouver un logement au Cameroun.', settingsVersion: 'VERSION',
  switchDark: 'PASSER AU SOMBRE', switchLight: 'PASSER AU CLAIR',
  myRole: 'MON RÔLE', signedInAs: 'CONNECTÉ(E) EN TANT QUE', ownerAdmin: 'ADMIN PROPRIÉTAIRE',
  openAdmin: 'OUVRIR L’ADMIN', account: 'COMPTE', logout: 'SE DÉCONNECTER',
  languageSetting: 'LANGUE',
  installApp: 'INSTALLER L’APPLI',
  installAppLabel: 'INSTALLER L’APPLI',
  installIosSteps: 'Sur iPhone : touchez Partager (le carré avec une flèche) en bas de Safari, puis « Sur l’écran d’accueil ». HomeWork237 apparaîtra sur votre écran d’accueil comme une appli.',
  installBrowserSteps: 'Dans le menu de votre navigateur, touchez « Installer l’application » ou « Ajouter à l’écran d’accueil ». Si vous ne le voyez pas, ouvrez ce site dans Chrome sur Android.',
  installAdded: 'Touchez INSTALLER L’APPLI, puis confirmez — HomeWork237 sera ajouté à votre écran d’accueil.',
  installDone: 'HomeWork237 est déjà installé sur ce téléphone — ouvrez-le depuis votre écran d’accueil.',
  installShareHint: 'La feuille de partage est ouverte — touchez « Sur l’écran d’accueil ».',
  installSheetTitle: 'INSTALLER HOMEWORK237',
  installSheetLead: 'Ajoutez-la à votre écran d’accueil — une touche, puis elle s’ouvre comme une appli.',
  installSheetAdd: 'AJOUTER À L’ÉCRAN D’ACCUEIL',
  languageSaved: 'Langue enregistrée.',
  languageSaveFail: 'Impossible d’enregistrer la langue : ',
  postJobT: 'PUBLIER UN EMPLOI', postHouseT: 'PROPOSER UN LOGEMENT',
  editJobT: 'MODIFIER L’EMPLOI', editHouseT: 'MODIFIER LE LOGEMENT',
  photoGallery: 'PHOTO (DEPUIS LA GALERIE)', removeCurrentPhoto: 'SUPPRIMER LA PHOTO ACTUELLE',
  titleL: 'TITRE', descriptionL: 'DESCRIPTION',
  companyPh: 'ex. Services de plomberie Akwa', categoryPh: 'ex. Plomberie, Ménage, Conduite',
  payAmountL: 'MONTANT DU SALAIRE (FCFA)', payPeriodL: 'PÉRIODE DE PAIEMENT',
  perDay: 'par jour', perWeek: 'par semaine', perMonth: 'par mois', perYear: 'par an', once: 'une fois',
  idRequired: 'CARTE D’IDENTITÉ REQUISE', cleanRecord: 'CASIER VIERGE REQUIS',
  houseTypeL: 'TYPE DE LOGEMENT', chooseType: '— choisissez un type —',
  priceAmountL: 'PRIX (FCFA)', pricePeriodL: 'PÉRIODE DE PAIEMENT',
  roomsLabel: 'PIÈCES', locationQuarter: 'LIEU / QUARTIER', locationPh: 'ex. Bonabéri',
  cityL: 'VILLE', useLocation: 'UTILISER MA POSITION ACTUELLE',
  locationNote: 'Facultatif : remplit votre ville et votre quartier à partir de votre position. Seuls votre ville et votre quartier sont montrés aux autres — jamais votre adresse exacte ni vos coordonnées. Vous pouvez aussi les taper vous-même.',
  requirementsPh: 'Pour les emplois : incluez les vérifications de carte d’identité et de casier judiciaire si nécessaire.',
  publish: 'PUBLIER L’ANNONCE', saveChanges: 'ENREGISTRER LES MODIFICATIONS',
  publishing: 'Publication…', saving: 'Enregistrement des modifications…',
  published: 'Annonce publiée ! Elle est maintenant visible dans le fil.',
  updated: 'Annonce mise à jour.', postSaveFail: 'Impossible d’enregistrer : ',
  locFinding: 'Recherche de votre position…',
  locNoSupport: 'Votre navigateur ne prend pas en charge la position — veuillez taper votre quartier et votre ville.',
  locFilled: 'Position remplie — vérifiez-la et changez-la si elle est fausse.',
  locNoQuarter: 'Position enregistrée, mais je n’ai pas trouvé votre quartier — veuillez le taper.',
  locSavedNoName: 'Position enregistrée, mais je n’ai pas trouvé le nom de votre quartier — veuillez le taper.',
  locDeclined: 'Position non partagée — veuillez taper votre quartier et votre ville.',
  adminTitle: 'ADMIN PROPRIÉTAIRE',
  adminLead: 'Seul le propriétaire peut voir ceci. Les données viennent de GET /api/admin/overview.',
  downloadCsv: 'TÉLÉCHARGER CSV', downloadJson: 'TÉLÉCHARGER JSON', refresh: 'ACTUALISER',
  adminOnly: 'L’admin est réservé au propriétaire.',
  adminLoading: 'Chargement de l’aperçu…', adminLoadFail: 'Impossible de charger l’aperçu admin : ',
  adminNoDelete: 'Aucun point de suppression pour {x} dans l’API pour l’instant — rien n’a été supprimé.',
  adminDeleted: 'Supprimé.', adminDeleteFail: 'Impossible de supprimer : ',
  adminLoadFirst: 'Chargez d’abord l’aperçu admin.',
  downloaded: '{file} téléchargé.',
  resetRequests: 'DEMANDES DE RÉINITIALISATION DE MOT DE PASSE ({n})',
  resetLead: 'Quelqu’un a demandé une réinitialisation de mot de passe. Créez un lien et envoyez-le-lui (par exemple sur WhatsApp). Les liens ne fonctionnent qu’une fois et expirent après 1 heure.',
  noResets: 'Aucune demande de réinitialisation en attente.',
  createResetLink: 'CRÉER UN LIEN DE RÉINITIALISATION',
  resetLinkMsg: 'Lien de réinitialisation pour {email} (valable 1 heure, une seule utilisation) : {link} — copiez-le et envoyez-le-lui.',
  resetLinkFail: 'Impossible de créer un lien de réinitialisation : ',
  deleteConfirmAdmin: 'Supprimer ce {x} ? Cette action est définitive.',
  action: 'ACTION', empty: '(vide)',
  justNow: 'à l’instant', minAgo: 'il y a {n} min', hAgo: 'il y a {n} h', dAgo: 'il y a {n} j',
  nearMeOff: '« Près de moi » est désactivé — les plus récents d’abord.',
  nearMeOnToast: 'Affichage des emplois et logements les plus proches d’abord.',
  nearNoSupport: 'Votre navigateur ne prend pas en charge la position — affichage des annonces de votre ville d’abord.',
  nearDeclined: 'Position non partagée — affichage des annonces de votre ville ({city}) d’abord.',
  searchSaved: 'Recherche enregistrée — les nouvelles annonces correspondantes apparaîtront dessous.',
  searchSaveFail: 'Impossible d’enregistrer la recherche : ',
  maxPricePrompt: 'Prix maximum en FCFA (laissez vide pour aucune limite) :',
  mapGrouped: 'LIEUX', mapTag: 'GROUPÉS PAR LIEU — AUCUN GPS ENREGISTRÉ',
  mapEmpty: 'AUCUNE ANNONCE SUR LA CARTE POUR L’INSTANT',
  mapEmptySub: 'Les lieux apparaissent ici au fur et à mesure que des emplois et des logements sont publiés.',
  all: 'TOUT',
  loading: 'Chargement…',
  askNoAnswer: 'Aucune réponse n’est revenue — veuillez réessayer.',
  askTryAgain: ' Veuillez réessayer.',
  hidden: 'MASQUÉ', acceptBtn: 'ACCEPTER', rejectBtn: 'REFUSER',
  viewProfile: 'VOIR LE PROFIL COMPLET',
  appAccepted: 'Candidature acceptée.', appRejected: 'Candidature refusée.',
  appUpdateFail: 'Impossible de mettre à jour : ',
  matchNow: 'correspondants maintenant', anyCity: 'n’importe quelle ville', upTo: 'jusqu’à', runBtn: 'LANCER',
  listingsSuffix: ' annonce(s) : ', searchWord: 'Recherche',
  myJobsLoadFail: 'Impossible de charger vos emplois : ',
  myHousesLoadFail: 'Impossible de charger vos logements : ',
  newTabBlocked: 'Votre navigateur a bloqué le nouvel onglet, votre tableau de bord s’est donc ouvert ici.',
  dashNewTab: 'Votre tableau de bord s’est ouvert dans un nouvel onglet — cette page reste ici.',
  photoPreviewAlt: 'Aperçu de la nouvelle photo de profil',
  noTitle: '(Sans titre)', likeAria: 'Aimer',
  idCardExample: 'ex. 123456789',
  idCardHint: 'N’importe quel numéro imprimé sur votre carte d’identité fonctionne — entrez-le tel qu’il apparaît sur la carte.',
  idCardFormatError: 'Ça ne ressemble pas à un numéro de carte d’identité. Entrez le numéro imprimé sur votre carte — au moins 6 chiffres.',
  contactMsgPh: 'Comment pouvons-nous vous aider ?',
  roleWork: 'TROUVER UN EMPLOI', roleHome: 'TROUVER UN LOGEMENT',
  notifAria: 'Notifications', searchAria: 'Chercher des emplois ou des logements',
  askAria: 'Posez une question à Ask HomeWork AI', askVoiceAria: 'Demander par voix',
  writeMsgAria: 'Écrivez un message', voiceAria: 'Enregistrer un message vocal',
  sendMsgAria: 'Envoyer le message', backDashboard: '← RETOUR AU TABLEAU DE BORD',
  companyLabel: 'ENTREPRISE / NOM DE L’ENTREPRISE', categoryLabel: 'CATÉGORIE',
  requirementsLabel: 'EXIGENCES', conditionsLabel: 'CONDITIONS',
  statusLabel2: 'STATUT',
  pageTitle: 'HomeWork237 — Trouver un emploi. Trouver un logement.',
});

Object.assign(I18N.pidgin, {
  navHome: 'HAUS', navAbout: 'ABOUT', navContact: 'CONTACT',
  login: 'ENTER', createAccount: 'MEK ACCOUNT', langLabel: 'LANGUAGE',
  heroEyebrow: 'DOUALA · YAOUNDÉ · ALL CAMEROON',
  heroL1: 'FIND JOB.', heroL2: 'FIND HAUS.', heroL3: 'WITHOUT DEM CHEAT YOU.',
  heroSub: 'Young people for Cameroon dey find real wok, and family wey dey find haus, agent dem dey scam dem — agent dem just want dia moni. HomeWork237 put verified employer dem, real wok dem, landlord dem and real haus dem for one place — with di price write clear, before you pay anything.',
  heroCtaWork: 'FIND JOB', heroCtaHome: 'FIND HAUS',
  heroTrust1: 'VERIFIED ID BADGE DEM', heroTrust2: 'REAL PHOTO DEM', heroTrust3: 'NO AGENT FEE BEFORE',
  statJobs: 'WOK DEM OPEN', statHouses: 'HAUS DEM OPEN', statUsers: 'MEMBER DEM',
  statsNote: 'Live number dem from HomeWork237.',
  statsUnavailable: 'Live stat dem no dey show right now — try again later.',
  healthChecking: 'E dey check server status…',
  serverOnline: 'Server status: {status}', serverOffline: 'Server status: e no fit reach server right now.',
  lookingTitle: 'WETIN YOU DEY FIND?',
  choiceWorkSub: 'Browse wok near you — plomba, draiva, kliner, mason and more.',
  choiceHomeSub: 'Room, studio and haus with real photo and price for FCFA.',
  freshTitle: 'FRESH FOR HOMEWORK237', tabJobs: 'WOK DEM', tabHouses: 'HAUS DEM',
  landingLoading: 'E dey load live listing dem…',
  landingUnavailable: 'Live listing dem no dey show right now — try again later.',
  landingNoJobs: 'No wok post yet — be di first employer to post one.',
  landingNoHouses: 'No haus list yet — be di first landlord to list one.',
  landingCreateEmployer: 'MEK EMPLOYER ACCOUNT', landingCreateLandlord: 'MEK LANDLORD ACCOUNT',
  problemTitle: 'DI PROBLEM WEY WE DEY SOLVE',
  problem1: 'Young people comot school with skill but no get trusted place to find pay wok near dem.',
  problem2: 'People wey dey find haus dey pay “visit fee” to agent for haus wey no exist, or haus wey people don take.',
  problem3: 'Good employer and honest landlord dem no get simple way to reach people direct.',
  answerTitle: 'HOW HOMEWORK237 DEY ANSWER',
  answer1: 'Every listing show e real price and place, write by di employer or landlord demsef.',
  answer2: 'Listing dem dey move from Available → Reserved → Taken, so you no go travel for sometin wey don go.',
  answer3: 'You message di employer or landlord direct inside di app — no middle man to chop your moni.',
  doualaTitle: 'YAOUNDÉ, CAMEROON',
  doualaLead: 'Real street, real quarter, real people — na here HomeWork237 start.',
  capMarket: 'MARKET DAY · CAMEROON', capApartments: 'DUPLEX · DOUALA, CAMEROON', capInside: 'APARTMENT DEM · YAOUNDÉ, CAMEROON',
  capTailor: 'SKILL HAND · TAILOR', capCrafts: 'CRAFT · AFRICAN MARKET',
  bannerCap: 'REAL WOK · REAL HAUS — WE BUILD AM TOGEDA',
  howTitle: 'HOW E DEY WOK',
  step1T: 'MEK YOUR ACCOUNT',
  step1X: 'Choose your road: you dey find wok or haus, you dey hire, or you dey give haus for rent. Your account don save — enter any time, everytin still dey.',
  step2T: 'POST OR SEARCH, WITH PHOTO DEM',
  step2X: 'Employer dem post wok and landlord dem list haus with real photo from dia phone. Seeker dem search by town, price and type.',
  step3T: 'TALK DIRECT, DEN MEET',
  step3X: 'Apply inside di app, message di other side, and watch di listing status change so nobody waste trip.',
  createFree: 'MEK YOUR FREE ACCOUNT',
  founderEyebrow: 'DI FOUNDER', founderTitle: 'I BUILD AM BECAUSE I DEY LIVE DIS PROBLEM',
  founderQuote: '“I build HomeWork237 so no young pesin go lose wok or haus to cheat.” — LIL ROD X',
  founderText: 'I don see my friend dem lose moni to fake agent and miss wok because opportunity dey travel by mouth. I build HomeWork237 as di answer, small small: working website first, den mobile app with real team behind am.',
  contactTitle: 'CONTACT WE',
  contactLead: 'Question, partnership, or sponsor di project — write to we and your message go save for HomeWork237 team inbox.',
  contactName: 'YOUR NAME', contactEmail: 'YOUR EMAIL', contactMessage: 'YOUR MESSAGE', contactSend: 'SEND MESSAGE',
  contactThanks: 'Tank you — your message don go.',
  contactFail: 'E no fit send: ',
  footerCopyright: '© 2026 HomeWork237.',
  authLogin: 'ENTER', authRegister: 'MEK ACCOUNT',
  email: 'EMAIL', password: 'PASSWORD', forgot: 'You forget password?',
  username: 'USERNAME', usernameOrEmail: 'USERNAME OR EMAIL', usernameOrEmailPh: 'Username or email',
  emailOrUsername: 'EMAIL OR USERNAME',
  usernamePh: 'e.g. amina237',
  usernameHint: 'Your sign-in name — 3 to 20 letter, number or _ dem, e must start with letter. You go use am to enter instead of your email.',
  usernameTaken: 'Dat username don take. Try anoda one.',
  usernameAvailable: 'Dat username dey free.',
  usernameInvalid: 'Choose username of 3 to 20 character dem: letter, number and underscore only, e must start with letter (for example amina237).',
  usernameChecking: 'E dey check…',
  wrongLogin: 'Username, email or password no correct.',
  pickUsername: 'PICK USERNAME',
  pickUsernameLead: 'Pick username so you fit enter with am next time — you no go need to type your email every time.',
  resetTitle: 'RESET YOUR PASSWORD',
  resetLead: 'Enter di email or username of your account. If account exist, dem go send 6-digit code to dat email. E go expire in 10 minutes.',
  resetSend: 'SEND CODE', backLogin: '← BACK TO ENTER',
  forgotCodeLead: 'We don send 6-digit code to your email. Enter am below, den choose new password. Di code go expire in 10 minutes.',
  resetCodeLabel: '6-DIGIT CODE', resetCodePh: '6-digit code', resendCode: 'SEND CODE AGAIN',
  resetCodeBad: 'Enter di 6-digit code wey dem send to your email.',
  newPassTitle: 'CHOOSE NEW PASSWORD',
  newPassLead: 'Your old password go stop to wok as soon as you set di new one. Dis link dey wok one time and e go expire after 1 hour.',
  newPassword: 'NEW PASSWORD', repeatPassword: 'REPEAT NEW PASSWORD', setNewPassword: 'SET NEW PASSWORD',
  fullName: 'FULL NAME', phone: 'PHONE',
  idCardOptional: 'ID CARD NUMBER (OPTIONAL — FOR VERIFY)',
  idCardNote: 'Na only for give you Verified ID badge. Dem store am as hash, dem no go show am full to anybody, and dem no check am for government register.',
  city: 'TOWN', iAm: 'I BE…',
  seekerRole: 'SEEKER', seekerRoleSub: 'dey find wok / haus',
  employerRole: 'EMPLOYER', employerRoleSub: 'dey hire people',
  landlordRole: 'LANDLORD / AGENT', landlordRoleSub: 'get haus to give',
  createAccountBtn: 'MEK ACCOUNT',
  emailInvalid: 'Dis email address no look valid — check am and try again.',
  emailNotReal: 'Dis email address no look real — check am and try again.',
  yourUsernameIs: 'Your username na',
  completeProfileTitle: 'COMPLETE YOUR PROFILE',
  completeProfileLead: 'Add di rest so people fit reach you — and verify your account to get di blue Verified badge.',
  completeProfileBtn: 'COMPLETE MA PROFILE',
  completeProfileLater: 'No be now',
  completeProfilePhone: 'Phone number',
  completeProfileCity: 'Town',
  completeProfileId: 'ID card — for di Verified badge',
  completeProfilePhoto: 'Profile photo',
  completeProfileUsername: 'Change your username if you want',
  loggingIn: 'E dey enter…', creatingAccount: 'E dey mek your account…',
  welcomeBack: 'Welcome back!', accountCreated: 'Account don ready — welcome to HomeWork237!',
  loggedOut: 'You don comot. See you soon!',
  welcomeTitle: 'WELCOME!',
  roleChoiceLead: 'Wetin you dey find today?',
  roleChoiceWorkSub: 'Browse wok near you', roleChoiceHomeSub: 'Browse haus near you',
  roleChoiceNote: 'You fit switch between wok and haus any time from di feed.',
  sending: 'E dey send…', resetMismatch: 'Di two new password dem no match.',
  settingPassword: 'E dey set your new password…',
  passwordChanged: 'Password don change — enter with your new password.',
  // Account security: strong passwords, 2FA, change / delete account
  confirmPassword: 'CONFIRM PASSWORD',
  pwRulesTitle: 'Your password must get:',
  pwRuleLength: 'At least 8 character dem',
  pwRuleLetter: 'One letter (A–Z)',
  pwRuleNumber: 'One number (0–9)',
  pwRuleSpecial: 'One special character (! @ # $ %)',
  pwRuleMatch: 'Di two password dem match',
  pwShow: 'Show password', pwHide: 'Hide password',
  pwWeak: 'Your password must get at least 8 character dem, one letter, one number and one special character (like ! @ # $).',
  pwMismatch: 'Di two password dem no match.',
  securityTitle: 'SECURITY',
  twoFactorTitle: 'TWO-FACTOR AUTHENTICATION (2FA)',
  twoFactorLead: 'With 2FA on, to enter you need your password AND 6-digit code from authenticator app (Google Authenticator, Microsoft Authenticator or any TOTP app) — so even if somebody know your password, e no fit enter.',
  twoFactorOn: '2FA DON ON ✓', twoFactorOff: '2FA DON OFF',
  twoFactorSetup: 'SET UP 2FA', twoFactorDisable: 'TURN OFF 2FA',
  twoFactorSetupLead: '1. Open your authenticator app, add new account and type di secret below. 2. Type di 6-digit code wey di app show, den tap Enable.',
  twoFactorSecret: 'Your secret key — type am inside di app:',
  twoFactorCode: '6-DIGIT CODE FROM YOUR APP',
  twoFactorEnable: 'ENABLE 2FA', twoFactorVerify: 'VERIFY CODE',
  twoFactorEnabled: 'Two-factor authentication don on. Keep your backup code dem safe.',
  twoFactorDisabled: 'Two-factor authentication don off.',
  twoFactorBadCode: 'Dat code no correct. Check your authenticator app and try again.',
  twoFactorBackupTitle: 'YOUR BACKUP CODE DEM — SAVE DEM NOW',
  twoFactorBackupLead: 'If you loss your phone, one of dis code dem go let you enter one time each. Dem go show dem only one time — write dem down or save dem for safe place.',
  twoFactorLoginLead: 'Dis account get two-factor authentication. Enter di 6-digit code from your authenticator app (or backup code).',
  twoFactorRequired: 'Enter your 6-digit code',
  twoFactorSetupAtSignup: 'Turn on two-factor authentication after I create my account',
  twoFactorSetupFail: 'E no fit set up 2FA: ', twoFactorEnableFail: 'E no fit enable 2FA: ',
  twoFactorDisableFail: 'E no fit turn off 2FA: ',
  changePasswordTitle: 'CHANGE PASSWORD',
  currentPassword: 'CURRENT PASSWORD',
  changePasswordBtn: 'CHANGE PASSWORD',
  passwordChangedOk: 'Password don change.',
  changePasswordFail: 'E no fit change password: ',
  logoutAll: 'COMOT EVERYWHERE',
  logoutAllLead: 'E go sign dis account out for every phone and computer, including dis one.',
  logoutAllDone: 'You don comot everywhere. Enter again.',
  logoutAllFail: 'E no fit comot everywhere: ',
  deleteAccountTitle: 'DELETE MY ACCOUNT',
  deleteAccountLead: 'Na forever. E go delete your account, your job and haus dem, your application dem, your message dem and your rating dem. You no fit undo am.',
  deleteAccountBtn: 'DELETE MY ACCOUNT',
  deleteAccountConfirm: 'Type DELETE to confirm, and enter your password. Your account, post dem, application dem and message dem go comot for good.',
  deleteAccountType: 'Type DELETE to confirm',
  deleteAccountDone: 'Your account don delete.',
  deleteAccountFail: 'E no fit delete your account: ',
  deleteAccountOwner: 'Owner account no fit delete.',
  twoFactorPending: 'Two-factor authentication: finish di setup for Menu → Security.',
  resetFail: 'E no fit reset: ', forgotSendFail: 'E no fit send: ',
  hiUser: 'Hello, {name}',
  roleSeekerPill: 'WOK SEEKER', roleEmployerPill: 'EMPLOYER', roleLandlordPill: 'LANDLORD',
  dashHomeSeeker: 'FIND JOB OR FIND HAUS', dashHomeEmployer: 'YOUR WOK DEM & APPLICATION DEM',
  dashHomeLandlord: 'YOUR HAUS DEM & WEN DEM FREE',
  dashProfile: 'MA PROFILE', dashMessages: 'MESSAGE DEM', dashMenu: 'SETTING DEM',
  dashSearch: 'FIND WOK & HAUS',
  tabHome: 'HAUS', tabSearch: 'SEARCH', tabProfile: 'PROFILE', tabMessages: 'MESSAGE DEM', tabMenu: 'SETTINGS',
  msgSubMessages: 'MESSAGE DEM', msgSubApplications: 'APPLICATION DEM',
  searchRecent: 'RECENT SEARCH DEM', searchPopularJobs: 'POPULAR WOK DEM', searchPopularHouses: 'POPULAR HAUS DEM',
  searchClear: 'CLEAR AM', searchNoResults: 'No wok or haus match dat search yet.', searchHint: 'Type to find wok or haus — try “plomba” or “room for Douala”.',
  searchAll: 'ALL', searchJobs: 'WOK DEM', searchHouses: 'HAUS DEM',
  searchResults: 'E dey show {n} result{s}.',
  featuredTitle: 'FEATURED — NEW TODAY',
  featuredEmpty: 'No featured listing yet.', featuredFail: 'E no fit load featured listing dem.',
  searchPh: 'Find wok or haus…',
  nearMe: 'NEAR ME', nearMeOn: 'NEAR ME ✓', locating: 'E DEY FIND…',
  saveSearch: '☆ SAVE DIS SEARCH', mapView: 'MAP VIEW', closeMap: 'CLOSE MAP',
  savedSearches: 'MA SAVED SEARCH DEM',
  askTitle: 'ASK HOMEWORK AI',
  askLead: 'Ask HomeWork AI for English, French or Pidgin — by text or voice. Na AI advisor inside di app: e dey advise from di real wok and haus dem for HomeWork237 and general advice about wok, haus and place — and e no dey invent price or listing.',
  askChip1: 'Find plomba wok for me for Douala',
  askChip2: '50,000 FCFA fair?',
  askChip3: 'Help me write wok post',
  askChip4: 'How I fit avoid scam?',
  askChip5: 'About plomba wok',
  askChip6: 'How I fit check haus before I move inside?',
  askPh: 'Ask di AI about wok or haus…', askBtn: 'ASK AI',
  aiChatSub: 'AI ADVISOR — WOK & HAUS', aiChatPreview: 'Ask about wok, haus, fair price and scam…', aiChatHello: 'Hello! Na Ask HomeWork AI. Ask me about wok or haus.',
  askEmpty: 'Ask sometin first — for example "plumber in Douala", "plombier à Douala", or tap one of di suggestion dem above.',
  askThinking: 'E dey tink…', askListening: 'E dey listen… tok now.',
  askNoVoice: 'Voice input no dey wok for dis browser — abeg type your question.',
  askNoHear: 'I no hear anything — try again or type your question.',
  askVoiceFail: 'Voice input no wok — abeg type your question.',
  askNoMatch: 'NO LISTING MATCH',
  askNoMatchSub: 'Try wider search — for example just "plumber" or just "Douala".',
  askFail: 'Ask HomeWork AI no fit answer right now: ',
  feedJobs: 'WOK DEM', feedHouses: 'HAUS DEM', 
  browseAllJobs: 'SEE ALL WOK DEM', browseAllJobsSub: 'Every wok for HomeWork237 — including wok wey other people post.',
  browseAllHouses: 'SEE ALL HAUS DEM', browseAllHousesSub: 'Every haus for HomeWork237 — including haus wey other people list.',
  feedLoading: 'E dey load listing dem…', feedLoadingMore: 'E dey load more listing dem…', loadMore: 'LOAD MORE',
  feedShowing: 'E dey show {n} out of {total} {type}s — keep scroll for more.',
  feedShowingAll: 'E dey show all {n} {type}{s}.',
  feedLoadFail: 'E no fit load listing dem: ',
  apiTimeout: 'Server dey take too long to answer. Check your connection and try again.',
  tryAgain: 'TRY AGAIN',
  feedEmptySearch: 'NO {TYPE} MATCH YET',
  feedEmptySearchSub: 'Try different search — wok, quarter, or budget.',
  feedEmpty: 'NO {TYPE} POST YET…',
  feedEmptySub: 'Check back soon — or be di first to post one.',
  myApps: 'MA APPLICATION DEM', myAppsEmpty: 'NO APPLICATION YET',
  applied: 'YOU DON APPLY',
  acceptedNote: ' → ✓ DEM ACCEPT AM — message di employer to agree wen to start.',
  rejectedNote: ' → DEM NO ACCEPT AM DIS TIME',
  waitingNote: ' → E DEY WAIT FOR DI EMPLOYER',
  withdraw: 'COMOT APPLICATION', withdrawConfirm: 'You wan comot dis application?',
  withdrawn: 'Application don comot.', withdrawFail: 'E no fit comot: ',
  postJob: '+ POST NEW WOK', postHouse: '+ LIST NEW HAUS',
  jobsPosted: 'WOK DEM WEY YOU POST', housesListed: 'HAUS DEM WEY YOU LIST',
  myJobsLoading: 'E dey load your wok dem…', myHousesLoading: 'E dey load your haus dem…',
  myJobsEmpty: 'You never post wok yet. Tap “Post new wok” above.',
  myHousesEmpty: 'You never list haus yet. Tap “List new haus” above.',
  myJobsCount: '{n} wok post.', myHousesCount: '{n} haus list.',
  appsReceived: 'APPLICATION DEM WEY DON COME', appsEmpty: 'NO APPLICATION DON COME YET',
  appsTitle: 'APPLICATION DEM', appsReceivedTitle: 'APPLICATION DEM WEY DON COME',
  backToApps: '← APPLICATION DEM', appYourMessage: 'WETIN YOU WRITE FOR YOUR APPLICATION', appEditNote: 'You fit change am only before di employer don decide.', appEdited: 'Your application don update.', appEditFail: 'E no fit update your application: ',
  takenNote: 'Haus wey dem don Take go disappear for public feed and e go come back wen you set am to Available again.',
  editPost: 'EDIT POST', deletePost: 'DELETE POST',
  deleteConfirm: 'Delete dis post? You no fit undo am.',
  postDeleted: 'Post don delete.', deleteFail: 'E no fit delete: ',
  statusUpdated: 'Status don update to {s}.',
  statusUpdatedTaken: 'Status don update to taken — e hide for public feed.',
  statusFail: 'E no fit update status: ',
  badgeJob: 'WOK', badgeHouse: 'HAUS', verifiedId: '✓ VERIFIED ID',
  priceOnRequest: 'Price on request',
  kmAway: ' · ~{km} km far', inYourCity: ' · for your town',
  rooms: '{n} room(s)',
  saveBtn: '☆ SAVE', savedBtn: '★ SAVED',
  likeFail: 'E no fit like: ', saveFail: 'E no fit save: ',
  savedToast: 'E don save! You go find am for Profile → Saved listing dem.',
  unsavedToast: 'E don comot for saved.',
  statusAvailable: 'Free', statusReserved: 'Reserve', statusTaken: 'Taken',
  statusPending: 'pending', statusAccepted: 'accepted', statusRejected: 'rejected',
  backFeed: '← BACK TO FEED', backBtn: '← BACK',
  locationL: 'PLACE:', companyL: 'COMPANY:', categoryL: 'CATEGORY:',
  typeL: 'TYPE:', roomsL: 'ROOM DEM:',
  reqTitle: 'WETIN YOU NEED & CONDITION DEM',
  idReqChip: 'ID CARD NEED', cleanChip: '✓ CLEAN RECORD',
  noIdCheck: 'No ID or clean-record check for dis wok.',
  requirementsL: 'Wetin you need:', conditionsL: 'Condition dem:', notSpecified: 'Dem no tok.',
  jobChecksNote: 'Wok post for HomeWork237 get ID-card and clean-record check wen di employer need am — see di chip dem above.',
  postedBy: 'NA WHO POST AM', postedByLoading: 'E dey load poster profile…',
  verification: 'Verification: ', idVerified: 'ID card don verify',
  notVerified: 'account never verify yet — check rating dem and meet for person before you pay anything.',
  noRatings: 'No rating yet.',
  profileLoadFail: 'E no fit load profile.',
  checkProfile: 'CHECK {NAME} PROFILE & RATING DEM',
  managePost: 'MANAGE YOUR POST', editBtn: 'EDIT', deleteBtn: 'DELETE',
  yourPost: 'YOUR POST', appsReceived: '{n} application(s) don come', noAppsYet: 'No application yet',
  feedVisible: 'E dey show for public feed', feedHidden: 'E hide for public feed — put am Available again make e show',
  stepPosted: 'Posted', stepApps: 'Applications', stepReserved: 'Reserved', stepTaken: 'Taken',
  updateStatus: 'UPDATE STATUS', statusTakenHidden: 'Taken (e hide for feed)',
  applyTitle: 'APPLY FOR DIS WOK',
  applyMsgLabel: 'YOUR MESSAGE TO DI EMPLOYER',
  applyPh: 'Tell di employer small about yourself…',
  sendApplication: 'SEND APPLICATION',
  appSent: 'Application don go! Di employer go see am for e Home tab.',
  applyFail: 'E no fit apply: ',
  messageTitle: 'MESSAGE {NAME}', yourMessage: 'YOUR MESSAGE',
  sendMessage: 'SEND MESSAGE',
  msgSent: 'Message don go — you go find di chat for Messages.',
  msgFail: 'E no fit send: ', msgNoPoster: 'E no fit find di poster to message.',
  msgPhJob: 'Hello, dis wok interest me: {title}.',
  msgPhHouse: 'Hello, dis haus interest me: {title}.',
  report: 'REPORT DIS LISTING',
  reportPrompt: 'Wetin wrong with dis listing? (scam, wrong tori, bad tin…)',
  reported: 'E don report — di site owner go check am.', reportFail: 'E no fit report: ',
  shareWhatsApp: 'SHARE FOR WHATSAPP',
  rateEmployer: 'RATE DIS EMPLOYER',
  rateEmployerLead: 'You apply for dis wok — leave rating for di employer.',
  rateWorker: 'RATE DIS WORKER (1–5)',
  stars: 'STAR DEM (1–5)', comment: 'COMMENT', sendRating: 'SEND RATING',
  ratingThanks: 'Tank you — your rating don go.', ratingFail: 'E no fit send rating: ',
  loginToApply: 'ENTER TO APPLY / MESSAGE',
  scamBanner: 'Stay sharp: no pay before you see di wok or haus for person, and no pay agent fee before.',
  editProfile: 'EDIT MA PROFILE', changePhoto: 'CHANGE PROFILE PHOTO',
  photoSheetTitle: 'CHANGE YOUR PHOTO',
  removePhoto: 'COMOT DIS PHOTO', changeBanner: 'CHANGE BANNER',
  removeBanner: 'COMOT DIS BANNER', town: 'TOWN', skills: 'SKILL DEM',
  skillsPh: 'e.g. Plumbing, Driving, Cooking — separate with comma',
  aboutMe: 'ABOUT ME',
  aboutPh: 'Tell people about your skill dem, your shop, or di haus wey you dey manage…',
  idCardProfile: 'ID CARD NUMBER (FOR VERIFY)',
  idCardPh: 'Enter your ID card number to get di Verified ID badge',
  idOnFile: 'ID don save ••••{last4} — enter new number only to change am.',
  idPrivacy: 'Your ID number dem store am as hash, dem no go show am full — no be to you after you save, and no be to other user dem. Di badge mean "ID number don give", no be government-register check.',
  haveIdCard: 'I GET NATIONAL ID CARD', saveProfile: 'SAVE PROFILE',
  profileSaved: 'Profile don save.', profileSaveFail: 'E no fit save: ',
  photoFail: 'Your photo no fit save — di photo storage for site need fix. Try again later.',
  voiceStorageFail: 'Your voice note no fit save — di photo storage for site need fix. Try again later.',
  myRatings: 'MA RATING & REVIEW DEM', savedListings: 'SAVED LISTING DEM',
  editProfileBtn: 'CHANGE MA PROFILE', hideEditForm: 'HIDE DIS FORM',
  segSaved: 'SAVE AM',
  nothingSaved: 'NOTIN SAVE YET',
  nothingSavedSub: 'Tap ☆ SAVE for any wok or haus to keep am here.',
  removeSaved: 'COMOT FOR SAVED',
  posts: 'POST DEM', rating: 'RATING', reviews: 'REVIEW DEM', applications: 'APPLICATION DEM',
  memberSince: 'MEMBER SINCE {date}',
  noBio: 'No bio yet — add one below.',
  idNotVerified: 'ID card never verify yet.',
  idBadgeNote: 'ID number don give — dem never check am for government register.',
  newAccountWarn: 'NEW ACCOUNT — NO REVIEW YET. Meet for person and check dia wok before you pay anything.',
  contactPublic: 'Your phone number and email dem dey show for your profile so people fit reach you.',
  ratingsLoadFail: 'E no fit load rating dem: ', ratingsFail: 'E no fit load rating dem.',
  noRatingsYet: 'No rating yet — rating dem go show here after wok or tenancy.',
  ratedBy: '{name} rate am', theirListings: 'DIA LISTING DEM', noListings: 'No listing yet.',
  loadingProfile: 'E dey load profile…', profileLoadFail2: 'E no fit load dis profile: ',
  ratingsReviews: 'RATING & REVIEW DEM',
  noConvos: 'NO MESSAGE YET',
  convosLoadFail: 'E no fit load message dem: ',
  allMessages: '← ALL MESSAGE DEM',
  scamBannerShort: 'No pay before you see di wok or haus for person. No pay agent fee before.',
  writeMsgPh: 'Write message…', pickConvo: 'Pick chat first.',
  voiceNotSupported: 'Voice note no dey wok for dis browser.',
  voiceRecording: 'E dey record… tap STOP wen you done.',
  voiceNothing: 'Notin record — try again.',
  voiceSending: 'E dey send voice note…', voiceSent: 'Voice note don go.',
  voiceFail: 'E no fit send voice note: ',
  voiceMicFail: 'E no fit start to record: microphone permission need.',
  noMessages: 'NO MESSAGE YET', noMessagesSub: 'Write di first message below.',
  sent: '✓ E don go', seen: '✓✓ E don see am', deleteMsg: 'Delete',
  deleteMsgConfirm: 'Delete dis message? You no fit undo am.',
  msgDeleted: 'Message don delete.', msgDeleteFail: 'E no fit delete: ',
  msgLoadFail: 'E no fit load message dem: ', msgSendFail: 'E no fit send: ',
  qrSeeker1: 'Hello, e still dey?', qrSeeker2: 'Wen we fit meet for person?',
  qrSeeker3: 'How much be di pay / rent, abeg?',
  qrOther1: 'Tank you for your message.', qrOther2: 'You fit come tomorrow morning?',
  qrOther3: 'Abeg share your ID card and experience.',
  notifications: 'NOTIFICATION DEM', markAllRead: 'MARK ALL READ', notifBack: 'BACK',
  activityTitle: 'ACTIVITY', menuProfileView: 'SEE PROFILE',
  landingPage: 'LANDING PAGE', viewLandingPage: 'SEE LANDING PAGE',
  backToDashboard: 'Go back to your dashboard',
  noNotifs: 'NO NOTIFICATION YET',
  noNotifsSub: 'New message, application and listing for your town go show here.',
  notifReadFail: 'E no fit mark read: ',
  notifSettingsTitle: 'NOTIFICATION SETTINGS',
  notifSettingsLead: 'Choose wetin you wan make dem tell you about. New message dem, new wok and haus dem, and wetin dem decide for your application go show here for di app (bell + badge) as e happen.',
  notifMessages: 'New message dem and reply dem',
  notifListings: 'New wok and haus dem for my town',
  notifApplications: 'Application update dem (dem accept / dem no accept)',
  notifSavedSearches: 'Saved-search alert dem — new listing wey match search wey I save',
  notifBrowserTitle: 'ALERT DEM FOR MY PHONE',
  notifBrowserBtn: 'ON PHONE ALERT DEM',
  notifBrowserOn: 'Phone alert dem don on — you go get pop-up as HomeWork237 dey open.',
  notifBrowserOff: 'Phone alert dem don off.',
  notifBrowserGranted: 'Phone alert dem don on.',
  notifBrowserDenied: 'Dem block phone alert dem — allow notification dem for dis site for your browser settings, den try again.',
  notifBrowserUnsupported: 'Dis browser no fit show phone alert dem — try Chrome for your phone, with di site open.',
  notifPhoneNote: 'Make I talk true: website no fit wake your phone when e close — real push notification like dat need di mobile app, wey go come later. With phone alert dem on, you go get pop-up for your phone or computer as HomeWork237 dey open, or afta you add am for your home screen.',
  notifSaved: 'Notification settings don save.',
  notifSaveFail: 'E no fit save notification settings: ',
  cancel: 'CANCEL',
  menuSettings: 'MENU / SETTING DEM', theme: 'THEME',
  settingsSearchPh: 'FIND SETTING', settingsNoMatch: 'NO SETTING MATCH DIS SEARCH', settingsAccount: 'ACCOUNT', settingsPreferences: 'PREFERENCE DEM', settingsPrivacy: 'PRIVACY & SECURITY', settingsSupport: 'HELP & ABOUT', settingsAboutLead: 'HomeWork237 — find job, find haus for Cameroon.', settingsVersion: 'VERSION',
  switchDark: 'SWITCH TO DARK', switchLight: 'SWITCH TO LIGHT',
  myRole: 'MA ROLE', signedInAs: 'YOU DON ENTER AS', ownerAdmin: 'OWNER ADMIN',
  openAdmin: 'OPEN ADMIN', account: 'ACCOUNT', logout: 'COMOT',
  languageSetting: 'LANGUAGE',
  installApp: 'INSTALL APP',
  installAppLabel: 'INSTALL APP',
  installIosSteps: 'For iPhone: tap Share (di square with arrow) for bottom of Safari, then tap “Add to Home Screen”. HomeWork237 go show for your home screen like app.',
  installBrowserSteps: 'For your browser menu, tap “Install app” or “Add to Home screen”. If you no see am, open dis site for Chrome for Android.',
  installAdded: 'Tap INSTALL APP, then confirm — dem go add HomeWork237 for your home screen.',
  installDone: 'HomeWork237 don already install for dis phone — open am from your home screen.',
  installShareHint: 'Share sheet don open — tap “Add to Home Screen” for dia.',
  installSheetTitle: 'INSTALL HOMEWORK237',
  installSheetLead: 'Add am for your home screen — one tap, den e go open like app.',
  installSheetAdd: 'ADD TO HOME SCREEN',
  languageSaved: 'Language don save.',
  languageSaveFail: 'E no fit save language: ',
  postJobT: 'POST WOK', postHouseT: 'POST HAUS',
  editJobT: 'EDIT WOK', editHouseT: 'EDIT HAUS',
  photoGallery: 'PHOTO (FROM GALLERY)', removeCurrentPhoto: 'COMOT DIS PHOTO',
  titleL: 'TITLE', descriptionL: 'DESCRIPTION',
  companyPh: 'e.g. Akwa Plumbing Services', categoryPh: 'e.g. Plumbing, Cleaning, Driving',
  payAmountL: 'PAY AMOUNT (FCFA)', payPeriodL: 'PAY PERIOD',
  perDay: 'per day', perWeek: 'per week', perMonth: 'per month', perYear: 'per year', once: 'one time',
  idRequired: 'ID CARD NEED', cleanRecord: 'CLEAN RECORD NEED',
  houseTypeL: 'HAUS TYPE', chooseType: '— choose type —',
  priceAmountL: 'PRICE AMOUNT (FCFA)', pricePeriodL: 'PRICE PERIOD',
  roomsLabel: 'ROOM DEM', locationQuarter: 'PLACE / QUARTER', locationPh: 'e.g. Bonaberi',
  cityL: 'TOWN', useLocation: 'USE MA CURRENT PLACE',
  locationNote: 'Optional: e dey fill your town and quarter from your place. Na only your town and quarter dem go show to other people — never your exact address or coordinate. You fit type am yourself too.',
  requirementsPh: 'For wok: include ID-card and clean-record check wen e need.',
  publish: 'PUBLISH LISTING', saveChanges: 'SAVE CHANGE DEM',
  publishing: 'E dey publish…', saving: 'E dey save change dem…',
  published: 'Listing don publish! E don live for feed.',
  updated: 'Listing don update.', postSaveFail: 'E no fit save: ',
  locFinding: 'E dey find your place…',
  locNoSupport: 'Your browser no support location — abeg type your quarter and town.',
  locFilled: 'Place don fill — check am and change am if e wrong.',
  locNoQuarter: 'Place don save, but I no fit find your quarter — abeg type am.',
  locSavedNoName: 'Place don save, but I no fit find your quarter name — abeg type am.',
  locDeclined: 'Location no share — abeg type your quarter and town.',
  adminTitle: 'OWNER ADMIN',
  adminLead: 'Na only di owner fit see dis. Data come from GET /api/admin/overview.',
  downloadCsv: 'DOWNLOAD CSV', downloadJson: 'DOWNLOAD JSON', refresh: 'REFRESH',
  adminOnly: 'Admin na for owner only.',
  adminLoading: 'E dey load overview…', adminLoadFail: 'E no fit load admin overview: ',
  adminNoDelete: 'No delete endpoint for {x} for API yet — notin delete.',
  adminDeleted: 'E don delete.', adminDeleteFail: 'E no fit delete: ',
  adminLoadFirst: 'Load admin overview first.',
  downloaded: '{file} don download.',
  resetRequests: 'PASSWORD RESET REQUEST DEM ({n})',
  resetLead: 'Somebody ask for password reset. Mek link and send am to dem (e.g. for WhatsApp). Link dem dey wok one time and dem dey expire after 1 hour.',
  noResets: 'No reset request dey.',
  createResetLink: 'MEK RESET LINK',
  resetLinkMsg: 'Reset link for {email} (e dey valid 1 hour, one use): {link} — copy am and send am to dem.',
  resetLinkFail: 'E no fit mek reset link: ',
  deleteConfirmAdmin: 'Delete dis {x}? You no fit undo am.',
  action: 'ACTION', empty: '(empty)',
  justNow: 'just now', minAgo: '{n} min ago', hAgo: '{n} hour ago', dAgo: '{n} day ago',
  nearMeOff: 'Near me don off — new listing dem first.',
  nearMeOnToast: 'E dey show near wok and haus first.',
  nearNoSupport: 'Your browser no support location — e dey show listing for your town first.',
  nearDeclined: 'Location no share — e dey show listing for your town ({city}) first.',
  searchSaved: 'Search don save — new listing wey match go show under am.',
  searchSaveFail: 'E no fit save search: ',
  maxPricePrompt: 'Maximum price for FCFA (leave empty for no limit):',
  mapGrouped: 'PLACE DEM', mapTag: 'GROUP BY PLACE — NO GPS STORE',
  mapEmpty: 'NO LISTING FOR MAP YET',
  mapEmptySub: 'Place dem go show here as wok and haus dem dey post.',
  all: 'ALL',
  loading: 'E dey load…',
  askNoAnswer: 'No answer come back — try again.',
  askTryAgain: ' Try again.',
  hidden: 'HIDE', acceptBtn: 'ACCEPT', rejectBtn: 'REJECT',
  viewProfile: 'SEE FULL PROFILE',
  appAccepted: 'Application don accept.', appRejected: 'Application don reject.',
  appUpdateFail: 'E no fit update: ',
  matchNow: 'match now', anyCity: 'any town', upTo: 'up to', runBtn: 'RUN',
  listingsSuffix: ' listing(s): ', searchWord: 'Search',
  myJobsLoadFail: 'E no fit load your wok dem: ',
  myHousesLoadFail: 'E no fit load your haus dem: ',
  newTabBlocked: 'Your browser block di new tab, so your dashboard open here instead.',
  dashNewTab: 'Your dashboard don open for new tab — dis page still dey here.',
  photoPreviewAlt: 'New profile photo preview',
  noTitle: '(No title)', likeAria: 'Like',
  idCardExample: 'e.g. 123456789',
  idCardHint: 'Any number wey dem print for your ID card go work — just enter am as e dey for di card.',
  idCardFormatError: 'Dis one no look like ID card number. Enter di number wey dem print for your card — at least 6 digit.',
  contactMsgPh: 'How we fit help you?',
  roleWork: 'FIND JOB', roleHome: 'FIND HAUS',
  notifAria: 'Notification dem', searchAria: 'Find wok or haus',
  askAria: 'Ask HomeWork AI question', askVoiceAria: 'Ask by voice',
  writeMsgAria: 'Write message', voiceAria: 'Record voice message',
  sendMsgAria: 'Send message', backDashboard: '← BACK TO DASHBOARD',
  companyLabel: 'COMPANY / BUSINESS NAME', categoryLabel: 'CATEGORY',
  requirementsLabel: 'WETIN YOU NEED', conditionsLabel: 'CONDITION DEM',
  statusLabel2: 'STATUS',
  pageTitle: 'HomeWork237 — Find Job. Find Haus.',
});

/* ---------- view switching (no page reloads) ---------- */

const VIEWS = ['landing', 'auth', 'role', 'app', 'detail', 'userprofile', 'post', 'admin'];
/* ---------- stay where you are after a refresh ---------- */
// The dashboard view/tab, feed filter and the Find Work / Find a
// Home choice are saved in localStorage ('hw237_ui') on every navigation,
// so a refresh returns the user to exactly where they were — never back
// on the Find Work / Find a Home chooser, and never back on the landing
// page while logged in. The login token already lives in 'hw237_token'.
// The ONLY way back to the landing page is a deliberate tap (Menu →
// "View Landing Page"); a refresh, reload or reopened tab is never a
// reason to show it while a login token exists.
function saveUiState() {
  try {
    localStorage.setItem('hw237_ui', JSON.stringify({
      view: state.currentView || 'landing',
      tab: state.currentTab || 'home',
      feedFilter: state.feedFilter,
      roleChoice: state.roleChoice,
    }));
  } catch (_) { /* private mode — the page still works, it just won't remember */ }
}
function readUiState() {
  try { return JSON.parse(localStorage.getItem('hw237_ui') || 'null') || {}; }
  catch (_) { return {}; }
}
function clearDashboardParam() {
  try {
    const u = new URL(window.location.href);
    if (u.searchParams.has('dashboard')) { u.searchParams.delete('dashboard'); window.history.replaceState(null, '', u.pathname + u.search + u.hash); }
  } catch (_) { /* ignore */ }
}

function showView(name) {
  state.currentView = name;
  VIEWS.forEach(v => {
    const el = $('#view-' + v);
    if (el) el.classList.toggle('hidden', v !== name);
  });
  // The top nav and auth buttons only make sense on the landing page.
  const onLanding = name === 'landing';
  $('#topnav').classList.toggle('hidden', !onLanding && !!state.user);
  window.scrollTo({ top: 0 });
  saveUiState();
}

/** Switch the dashboard tab: home | search | profile | messages | menu.
    The switch itself is INSTANT — the new panel is shown and the tab
    marked active synchronously, before any data loads (the per-tab
    loaders render from cached state at once and refresh from the
    server after, so a slow fetch can never hold the switch back).
    The new panel then flicks in with a quick 0.15s slide (see
    .tab-slide-left/right in styles.css) and the glass bubble glides
    to the tab on a quick 0.16s ease-out; the magnifying zoom pop
    (140ms) plays on top in parallel and never blocks anything. */
const TAB_ORDER = ['home', 'search', 'profile', 'messages', 'menu'];
function showTab(tab) {
  const prev = state.currentTab;
  state.currentTab = tab;
  // The notifications screen is not a tab — any tab tap closes it.
  const nv = $('#notifView');
  if (nv) nv.classList.add('hidden');
  ['home', 'search', 'profile', 'messages', 'menu'].forEach(t => {
    const panel = $('#tab-' + t);
    if (panel) panel.classList.toggle('hidden', t !== tab);
  });
  const panel = $('#tab-' + tab);
  if (panel && prev && prev !== tab) {
    panel.classList.remove('tab-slide-left', 'tab-slide-right');
    void panel.offsetWidth; // restart the animation
    panel.classList.add(TAB_ORDER.indexOf(tab) > TAB_ORDER.indexOf(prev) ? 'tab-slide-right' : 'tab-slide-left');
  }
  $$('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  updateDashTitle();
  saveUiState();
  // Glide the floating glass bubble to the tab just switched to.
  positionTabBubble(tab);
  if (tab === 'home') { renderHome(); loadSavedSearches(); }
  if (tab === 'search') renderSearchTab();
  if (tab === 'profile') loadProfileTab();
  // Messages: only reload the conversation list when no thread is
  // open. openThread() sets state.threadPartner first and then calls
  // showTab('messages') — without this guard, loadConversations()
  // would wipe the partner (showConversationsList nulls it) and the
  // thread composer could never send again ("Pick a conversation
  // first"), which is exactly how a chat got stuck after one message.
  if (tab === 'messages' && !state.threadPartner) { setMsgSubTab(state.msgSubTab || 'messages'); loadConversations(); loadApplications(); }
  if (tab === 'menu') { loadNotifSettings(); fillMenuProfile(); loadTwoFaStatus(); }
}

/* ---------- notifications screen (its own screen, not a tab) ----------
   The bell in the top bar opens this, Instagram-style: it is not on
   the bottom action bar, it has its own top action bar up there
   (Back, NOTIFICATIONS, Mark all read), and it shows your
   notifications and activity plus the notification settings. Back
   returns to whatever tab you were on. Tapping any bottom tab closes
   it (showTab hides it), and so does Escape. */
function openNotifications() {
  if (!state.user) return;
  state.notifReturnTab = state.currentTab || 'home';
  ['home', 'search', 'profile', 'messages', 'menu'].forEach(t => {
    const panel = $('#tab-' + t);
    if (panel) panel.classList.add('hidden');
  });
  const view = $('#notifView');
  if (view) view.classList.remove('hidden');
  updateDashTitle();
  loadNotifications();
  loadNotifSettings();
}
function closeNotifications() {
  const view = $('#notifView');
  if (view) view.classList.add('hidden');
  showTab(state.notifReturnTab || 'home');
}

/* ---------- landing: health + live stats ---------- */

/* Floating glass bubble on the tab bar (Muse/iPhone style): a frosted
   pill that hovers around the active tab's icon. positionTabBubble
   glides it to a tab (called from showTab, so a tap glides the bubble
   to the tapped tab); dragTabBubble slides it under your finger while
   you drag it along the bar, and on release showTab glides it the
   rest of the way to the tab you landed on. Magnifying-glass effect:
   when the bubble lands on a tab it pops out — zoomed up around the
   icon — then settles back to resting size after a quick 140ms; while
   you drag it stays zoomed (see .is-dragging in CSS), so it keeps the
   magnified-lens look as it glides between tabs. The pop is pure
   decoration on top of the switch: showTab swaps the panel and marks
   the tab active first, so the zoom never makes the switch wait —
   the old 380ms settle is what made taps feel delayed, like the zoom
   was slowly coming back. Skips quietly when the dashboard is hidden
   (buttons measure 0 wide on the landing page) — the bubble is
   re-placed when the dashboard opens. */
let tabBubbleZoomTimer = null;
function positionTabBubble(tab) {
  const bubble = document.getElementById('tabBubble');
  const btn = document.querySelector('.tab-btn[data-tab="' + tab + '"]');
  const bar = document.querySelector('.tabbar');
  if (!bubble || !btn || !btn.offsetWidth) return;
  bubble.classList.remove('is-dragging');
  bubble.style.width = Math.max(40, btn.offsetWidth - 6) + 'px';
  bubble.style.left = (btn.offsetLeft + btn.offsetWidth / 2) + 'px';
  // Centre the bubble on the ICON, not on the whole button: the
  // button holds only its icon (no text label since 2026-12-10), so
  // the button's middle and the icon's middle agree — but the bubble's
  // top is still the icon's centre measured against the bar, so the
  // icon is exactly in the middle of the bubble at rest, on tap and
  // while dragging.
  const icon = btn.querySelector('svg');
  if (icon && bar) {
    const r = icon.getBoundingClientRect();
    const br = bar.getBoundingClientRect();
    bubble.style.top = (r.top - br.top + r.height / 2) + 'px';
  }
  // Zoom pop on landing: the bubble pops out and the icon rises up
  // into it (is-zooming: translateY(-3px) scale(1.35)), then both
  // settle back exactly centred after a quick 140ms — the pop runs
  // in parallel with the switch and never holds it back.
  bubble.classList.add('is-zoom');
  btn.classList.add('is-zooming');
  if (tabBubbleZoomTimer) clearTimeout(tabBubbleZoomTimer);
  tabBubbleZoomTimer = setTimeout(() => {
    bubble.classList.remove('is-zoom');
    document.querySelectorAll('.tab-btn.is-zooming').forEach(x => x.classList.remove('is-zooming'));
  }, 140);
}
function dragTabBubble(clientX) {
  const bubble = document.getElementById('tabBubble');
  const tabbar = document.querySelector('.tabbar');
  if (!bubble || !tabbar || !bubble.offsetWidth) return;
  const r = tabbar.getBoundingClientRect();
  const half = bubble.offsetWidth / 2;
  const x = Math.max(half + 2, Math.min(r.width - half - 2, clientX - r.left));
  bubble.classList.add('is-dragging');
  bubble.classList.remove('is-zoom');
  bubble.style.left = x + 'px';
}

/* Muse-style hover preview while dragging (2026-12-10): the tab
   under the bubble must show IMMEDIATELY that it is the target —
   without entering it. tabAtPoint finds the tab whose button the
   finger is actually over, by geometry (button centres against the
   finger's x), not by elementFromPoint: the finger's y, the badge
   and the bubble itself made hit-testing unreliable, and midway
   between two tabs there is no target at all. snapTabBubbleTo then
   MAGNETS the bubble onto that tab's icon centre — the bubble sits
   exactly around the hovered icon, the icon zooms to 1.35x and
   turns full colour (see .drag-over), and the old active tab goes
   dim while dragging (see .tabbar.is-dragging in CSS), so there is
   ever only ONE highlighted tab: the one you are hovering. Nothing
   switches yet — showTab runs only when you lift your finger on a
   hovered tab (endTabDrag); drag away without lifting and the
   highlight simply follows the bubble to the next tab. */
function tabAtPoint(clientX) {
  let best = null;
  let bestDist = Infinity;
  $$('.tab-btn').forEach(b => {
    const r = b.getBoundingClientRect();
    if (!r.width) return;
    const d = Math.abs(clientX - (r.left + r.width / 2));
    if (d < bestDist) { bestDist = d; best = b; }
  });
  if (!best) return null;
  const r = best.getBoundingClientRect();
  return (clientX >= r.left && clientX <= r.right) ? best : null;
}
function snapTabBubbleTo(btn) {
  const bubble = document.getElementById('tabBubble');
  const bar = document.querySelector('.tabbar');
  if (!bubble || !btn || !btn.offsetWidth) return;
  bubble.classList.add('is-dragging');
  bubble.classList.remove('is-zoom');
  bubble.style.width = Math.max(40, btn.offsetWidth - 6) + 'px';
  bubble.style.left = (btn.offsetLeft + btn.offsetWidth / 2) + 'px';
  const icon = btn.querySelector('svg');
  if (icon && bar) {
    const r = icon.getBoundingClientRect();
    const br = bar.getBoundingClientRect();
    bubble.style.top = (r.top - br.top + r.height / 2) + 'px';
  }
}

/* Magnifying zoom bubble for EVERY icon button (not just the tab
   bar): the notification bell, the eye that shows a password, the
   search-clear ×, the ASK AI pill, the voice-mic, the theme and nav
   toggles, the thread send button… Tapping one pops a frosted glass
   bubble out around it and magnifies the icon inside, like a zoom
   lens (the same effect as the tab bar bubble), then it settles
   after a quick 140ms. Icons stay colourless outline shapes. */
const ZOOM_SELECTOR = '.icon-btn, .bell-btn, .pw-eye, .search-clear, .ask-ai-btn, #voiceBtn, .thread-send';
let zoomBubbleTimer = null;
function showZoomBubble(el) {
  const bubble = document.getElementById('zoomBubble');
  if (!bubble || !el) return;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return;
  bubble.style.width = Math.max(44, r.width + 10) + 'px';
  bubble.style.height = Math.max(44, r.height + 10) + 'px';
  bubble.style.left = (r.left + r.width / 2) + 'px';
  bubble.style.top = (r.top + r.height / 2) + 'px';
  bubble.classList.add('is-zoom');
  el.classList.add('is-zooming');
  if (zoomBubbleTimer) clearTimeout(zoomBubbleTimer);
  zoomBubbleTimer = setTimeout(() => {
    bubble.classList.remove('is-zoom');
    document.querySelectorAll('.is-zooming').forEach(x => x.classList.remove('is-zooming'));
  }, 140);
}
document.addEventListener('pointerdown', (ev) => {
  const el = ev.target.closest ? ev.target.closest(ZOOM_SELECTOR) : null;
  if (!el || el.disabled) return;
  showZoomBubble(el);
});

async function loadHealth() {
  try {
    // The real health endpoint is /health (not /api/health — that path
    // only returns the app page). It also reports whether photo storage
    // is configured, so a broken photo service is visible, not silent.
    const data = await api('/health'); // GET /health
    const hl = $('#healthLine'); if (hl) hl.textContent = t('serverOnline', { status: data.ok ? 'online' : 'having trouble right now' });
  } catch (e) {
    const hl = $('#healthLine'); if (hl) hl.textContent = t('serverOffline');
  }
}

async function loadStats() {
  try {
    const s = await api('/api/stats'); // GET /api/stats
    // Only numbers the API itself returns are shown — nothing invented.
    $('#statJobs').textContent = s.jobs ?? s.totalJobs ?? s.jobCount ?? '—';
    $('#statHouses').textContent = s.houses ?? s.totalHouses ?? s.houseCount ?? '—';
    $('#statUsers').textContent = s.users ?? s.totalUsers ?? s.userCount ?? '—';
    $('#statsNote').textContent = t('statsNote');
  } catch (e) {
    $('#statsNote').textContent = t('statsUnavailable');
  }
}

/* Scroll reveals: sections fade/slide in when they scroll into view.
   (The old CSS-only animation ran once at page load, so below-fold
   sections had already finished by the time the user scrolled to them.) */
function initScrollReveals() {
  const els = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) { els.forEach(el => el.classList.add('in-view')); return; }
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('in-view'); io.unobserve(entry.target); } });
  }, { threshold: 0.12 });
  els.forEach(el => io.observe(el));
}

/** Landing feed preview ("Fresh on HomeWork237", like the prototype):
    Jobs/Houses pill tabs, newest 6 of the selected type, honest empty
    states when there is nothing to show — listings are never invented.
    Tapping a preview card asks the visitor to create a free account. */
let landingTab = 'jobs';
let landingData = { jobs: null, houses: null };
let landingError = false; // true only when the preview fetch actually failed

function renderLandingPreview() {
  const wrap = $('#landingPreview');
  const status = $('#landingPreviewStatus');
  if (!wrap) return;
  const isJobs = landingTab === 'jobs';
  // Keep the null sentinel: landingData starts null while the preview
  // is loading. (The old code did `... || []` here, which turned the
  // loading state into an empty list, so the preview flashed a false
  // "No jobs posted yet" before the listings had even arrived.)
  const items = isJobs ? landingData.jobs : landingData.houses;
  document.querySelectorAll('[data-landing-tab]').forEach(btn => {
    const active = btn.getAttribute('data-landing-tab') === landingTab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  if (landingError) { status.textContent = t('landingUnavailable'); wrap.innerHTML = ''; return; }
  if (items === null) { status.textContent = t('landingLoading'); wrap.innerHTML = ''; return; }
  if (!items.length) {
    status.textContent = '';
    wrap.innerHTML =
      '<div class="empty-state">' +
        '<div class="empty-icon" aria-hidden="true">' + iconSvg(isJobs ? 'briefcase' : 'home') + '</div>' +
        '<p>' + (isJobs ? t('landingNoJobs') : t('landingNoHouses')) + '</p>' +
        '<button class="btn btn-primary" type="button" data-nav="register">' +
          (isJobs ? t('landingCreateEmployer') : t('landingCreateLandlord')) +
        '</button>' +
      '</div>';
    return;
  }
  status.textContent = '';
  wrap.innerHTML = '';
  items.slice(0, 6).forEach(item => {
    const isJob = landingTab === 'jobs';
    const photo = item.photo_url || item.photoUrl || item.photo || '';
    const price = isJob ? fcfa(item.pay_amount) : fcfa(item.price_amount);
    const period = isJob ? (item.pay_period || '') : (item.price_period || '');
    const location = [item.location, item.city].filter(Boolean).join(', ');
    // Same distance line as listingCard: without this, `distance` below
    // is an undefined variable and the whole landing preview throws
    // "distance is not defined" the moment any listing exists, so the
    // "Fresh on HomeWork237" preview never renders. (Same class of bug
    // as timeAgo's shadowed `t` — see there.)
    const distance = item.distance_km != null
      ? t('kmAway', { km: item.distance_km })
      : (state.nearOn && state.user && item.city && state.user.city && String(item.city).toLowerCase() === String(state.user.city).toLowerCase() ? t('inYourCity') : '');
    const company = isJob ? (item.company || item.employer_name || '') : (item.house_type || item.landlord_name || '');
    const statusTxt = (item.status || 'available').toLowerCase();
    const card = document.createElement('article');
    card.className = 'listing-card';
    card.tabIndex = 0;
    card.innerHTML =
      (photo
        ? '<img src="' + esc(photo) + '" alt="" loading="lazy">'
        : '<div class="listing-photo-placeholder">' + iconSvg(isJob ? 'briefcase' : 'home') + ' ' + esc(isJob ? (item.category || 'JOB') : (item.house_type || 'HOUSE')) + '</div>') +
      '<div class="listing-body">' +
        '<span class="badge badge-' + esc(landingTab === 'jobs' ? 'job' : 'house') + '">' + esc(isJob ? t('badgeJob') : t('badgeHouse')) + '</span> ' +
        '<span class="badge badge-' + esc(statusTxt) + '">' + esc(statusLabel(statusTxt)) + '</span>' +
        '<h3>' + esc(item.title || t('noTitle')) + '</h3>' +
        (company ? '<p class="listing-company">' + esc(company) + '</p>' : '') +
        '<p class="listing-meta">' + esc(location || 'Douala') + esc(distance) + ' · ' + esc(timeAgo(item.created_at)) + '</p>' +
        '<p><span class="price-pill">' + esc(price) + (period ? ' / ' + esc(period) : '') + '</span></p>' +
      '</div>';
    const go = () => openAuth('register');
    card.addEventListener('click', go);
    card.addEventListener('keydown', ev => { if (ev.key === 'Enter') go(); });
    wrap.appendChild(card);
  });
}

async function loadLandingPreview() {
  const wrap = $('#landingPreview');
  if (!wrap) return;
  try {
    const [jobsData, housesData] = await Promise.all([api('/api/jobs'), api('/api/houses')]);
    landingData = { jobs: itemsOf(jobsData), houses: itemsOf(housesData) };
    landingError = false;
  } catch (e) {
    // A failed fetch is NOT an empty feed: keep the data null and flag
    // the error, so the preview shows "unavailable" instead of a false
    // "No jobs posted yet".
    landingError = true;
  }
  renderLandingPreview();
}

/* ---------- auth: register / login / logout ---------- */

function setAuthTab(which) {
  $('#tabLogin').classList.toggle('active', which === 'login');
  $('#tabRegister').classList.toggle('active', which === 'register');
  $('#loginForm').classList.toggle('hidden', which !== 'login');
  $('#registerForm').classList.toggle('hidden', which !== 'register');
  $('#forgotForm').classList.add('hidden');
  $('#resetForm').classList.add('hidden');
}

function openAuth(which) {
  setAuthTab(which || 'login');
  showView('auth');
}

/** After a successful login/register: save the token, load the user. */
async function afterAuth(data, msg) {
  const token = data.token || data.accessToken;
  if (token) {
    state.token = token;
    localStorage.setItem('hw237_token', token);
  }
  await loadMe();
  toast(msg);
}

/** GET /api/auth/me — who is logged in?
    Returns 'ok' | 'invalid' | 'offline'. Only a genuinely bad token
    ('invalid') clears the login: a network failure or a server that is
    still waking up ('offline') keeps the token, so a refresh never drops
    a logged-in user back to the landing page just because the first
    request did not get through. */
async function loadMe() {
  try {
    const data = await api('/api/auth/me');
    state.user = data.user || data; // API returns the user object directly
    // No language picked on this device yet: use the one on the profile.
    if (state.user && state.user.language && !localStorage.getItem('hw237_lang')) {
      currentLang = langIs(state.user.language);
      try { localStorage.setItem('hw237_lang', currentLang); } catch (_) {}
      applyI18n();
    }
    updateAuthUI();
    renderProfileNudge();
    return 'ok';
  } catch (e) {
    // The server only rejects a token with "log in" wording (401:
    // "Please log in first.", "Account not found…", "Session expired…").
    // Anything else is the network/server, not the login — keep the token.
    if (/log in|account not found|session expired/i.test(e.message || '')) {
      state.user = null;
      state.token = null;
      localStorage.removeItem('hw237_token');
      updateAuthUI();
      return 'invalid';
    }
    updateAuthUI();
    return 'offline';
  }
}

function updateAuthUI() {
  const loggedIn = !!state.user;
  $('#authButtons').classList.toggle('hidden', loggedIn);
  const chip = $('#userChip');
  chip.classList.toggle('hidden', !loggedIn);
  if (loggedIn) {
    chip.textContent = t('hiUser', { name: state.user.name || state.user.email });
    chip.title = t('backToDashboard');
    const pill = $('#rolePill');
    const roleLabel = { seeker: t('roleSeekerPill'), employer: t('roleEmployerPill'), landlord: t('roleLandlordPill') }[(state.user.role || 'seeker')] || t('roleSeekerPill');
    pill.textContent = roleLabel;
    pill.classList.remove('hidden');
    $('#menuRole').textContent = (state.user.role || 'seeker').toUpperCase();
    $('#menuEmail').textContent = state.user.email || '';
    $('#adminRow').classList.toggle('hidden', !isOwner());
  } else {
    $('#rolePill').classList.add('hidden');
  }
  if (loggedIn) { loadNotifications(); loadNotifSettings(); startNotifPolling(); }
}

function logout() {
  stopAllMsgPolling(); // no live chat refresh after signing out
  stopNotifPolling();
  state.notifSeenIds.clear();
  state.notifSettings = null;
  state.token = null;
  state.user = null;
  state.twoFactorTemp = null;
  state.dashTab = null;
  state.saved.clear();
  localStorage.removeItem('hw237_token');
  localStorage.removeItem('hw237_ui'); // forget where they were — they chose to leave
  updateAuthUI();
  showView('landing');
  loadStats();
  loadLandingPreview();
  toast(t('loggedOut'));
}

/** After a full login (password + 2FA code, if 2FA is on): send the
    dashboard tab that was opened on the submit click to /?dashboard=1,
    or fall back to the same tab when the browser blocked the new tab. */
function openDashboardTab(dashTab) {
  if (dashTab && !dashTab.closed) {
    try { dashTab.location.href = '/?dashboard=1'; } catch (_) { /* same-origin, should not fail */ }
    showView('landing'); loadStats(); loadLandingPreview();
    toast(t('dashNewTab'));
  } else {
    showView('app'); showTab('home'); loadFeed(); loadApplications();
    if (dashTab === null) toast(t('newTabBlocked'));
  }
}

/* ---------- account security: 2FA status / setup / change / delete ---------- */

/** Menu → Security: show whether 2FA is on, and which button applies.
    If the user ticked "turn on 2FA" at sign-up, start the setup now. */
async function loadTwoFaStatus() {
  if (!state.user) return;
  try {
    const d = await api('/api/auth/2fa/status');
    const st = $('#twoFaStatus');
    if (st) st.textContent = d.enabled ? t('twoFactorOn') : t('twoFactorOff');
    const setupBtn = $('#twoFaSetupBtn'), disBtn = $('#twoFaDisableBtn');
    if (setupBtn) setupBtn.classList.toggle('hidden', !!d.enabled);
    if (disBtn) disBtn.classList.toggle('hidden', !d.enabled);
    if (!d.enabled && localStorage.getItem('hw237_2fa_pending')) {
      localStorage.removeItem('hw237_2fa_pending');
      startTwoFaSetup();
    }
  } catch (e) { /* status is a nice-to-have; the rest of Menu still works */ }
}
async function startTwoFaSetup() {
  const msg = $('#twoFaMsg');
  if (msg) { msg.textContent = t('sending'); msg.className = 'form-msg'; }
  try {
    const d = await api('/api/auth/2fa/setup', { method: 'POST', body: {} });
    const sec = $('#twoFaSecret');
    if (sec) sec.textContent = d.secret || '';
    const box = $('#twoFaSetupBox');
    if (box) box.classList.remove('hidden');
    if (msg) { msg.textContent = ''; msg.className = 'form-msg'; }
  } catch (e) {
    if (msg) { msg.textContent = t('twoFactorSetupFail') + e.message; msg.className = 'form-msg error'; }
  }
}

/* ---------- feed: jobs + houses ---------- */

/** Endless scroll: the feed loads in pages of 9 from the server
    (GET /api/jobs|houses?limit=9&offset=…) and keeps loading as the user
    scrolls — no fixed end. Search, filters, popular tabs and "Near me"
    all work with the same paging: changing any of them resets to page 0. */
const FEED_PAGE_SIZE = 9;
function feedQueryString(type, page) {
  const p = new URLSearchParams();
  if (state.feedQuery) p.set('q', state.feedQuery);
  if (state.feedCategory) p.set('category', state.feedCategory);
  p.set('limit', String(FEED_PAGE_SIZE));
  p.set('offset', String(page * FEED_PAGE_SIZE));
  if (state.nearOn && state.nearLoc) { p.set('lat', String(state.nearLoc.lat)); p.set('lng', String(state.nearLoc.lng)); }
  else if (state.nearCityFallback) p.set('nearCity', state.nearCityFallback);
  return p.toString();
}
/** Load jobs and houses from the API (with the current search text). */
async function loadFeed() {
  state.feedPage = 0;
  state.jobs = [];
  state.houses = [];
  state.feedTotals = { job: 0, house: 0 };
  // Tab switch must replace the list AT ONCE: clear the old tab's cards
  // from the page right now, instead of leaving them visible for the
  // seconds the new fetch takes (the "previous card lingers" bug).
  state.feedGen = (state.feedGen || 0) + 1;
  const gen = state.feedGen;
  const feedEl = $('#feed');
  if (feedEl) feedEl.innerHTML = '';
  const roleFeedEls = [$('#feedEmployer'), $('#feedLandlord')];
  roleFeedEls.forEach(el => { if (el) el.innerHTML = ''; });
  $('#feedStatus').textContent = t('feedLoading');
  await loadFeedPage(false, gen);
  if (gen !== state.feedGen) return; // a newer filter/search already started
  renderMapView();
  await loadSaved(); // refresh the saved markers after the feed loads
  await loadFeatured(); // featured row: newest jobs & houses
}

/** Featured row — newest jobs and houses, stories-style circles at the
    top of the feed. Tap one to open it. Real listings only. */
async function loadFeatured() {
  const row = $('#featuredRow');
  if (!row) return;
  try {
    const data = await api('/api/featured');
    const items = [...itemsOf(data.jobs).map((j) => ({ ...j, _type: 'job' })),
                   ...itemsOf(data.houses).map((h) => ({ ...h, _type: 'house' }))]
      .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
      .slice(0, 10);
    state.featured = items;
    if (!items.length) { row.innerHTML = '<p class="dim">' + esc(t('featuredEmpty')) + '</p>'; return; }
    row.innerHTML = '';
    items.forEach(item => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'featured-chip';
      const photo = item.photo_url || '';
      chip.innerHTML =
        '<span class="featured-photo">' + (photo
          ? '<img src="' + esc(photo) + '" alt="" loading="lazy">'
          : '<span class="featured-initial">' + esc((item.title || '?')[0].toUpperCase()) + '</span>') +
        '<span class="featured-new">' + esc(t('newBadge')) + '</span></span>' +
        '<span class="featured-label">' + esc(item.title || '') + '</span>' +
        '<span class="featured-price">' + esc(item._type === 'job' ? fcfa(item.pay_amount) : fcfa(item.price_amount)) + '</span>';
      chip.addEventListener('click', () => openDetail(item._type, item));
      row.appendChild(chip);
    });
  } catch (e) {
    row.innerHTML = '<p class="dim">' + esc(t('featuredFail')) + '</p>';
  }
}

/** Like / unlike a job or house. Quick outline-heart tap on the card. */
async function toggleLike(type, id, btn) {
  try {
    const data = await api('/api/likes/toggle', { method: 'POST', body: { type, id } });
    const key = type + ':' + id;
    if (data.liked) state.likes.add(key); else state.likes.delete(key);
    // Keep the feed rows in sync so a like survives a re-render.
    [state.jobs, state.houses].forEach(list => {
      const row = list.find((x) => String(x.id) === String(id));
      if (row) { row.liked = data.liked; row.like_count = data.count; }
    });
    if (btn) {
      btn.classList.toggle('liked', !!data.liked);
      const countEl = btn.querySelector('.like-count');
      if (countEl) countEl.textContent = String(data.count || 0);
      btn.setAttribute('aria-pressed', String(!!data.liked));
    }
  } catch (e) {
    toast(t('likeFail') + e.message);
  }
}
/** Load one page of the feed. append=false replaces (new search/filter);
    append=true adds the next page (endless scroll / Load more). */
async function loadFeedPage(append, gen) {
  // A fetch that never settles used to leave feedLoading stuck on true
  // forever, so every later load returned at the guard below and the feed
  // stayed on "Loading listings…" for good. The api() timeout now settles
  // every request, and a stale lock older than the timeout is cleared
  // here as a second safety net — the feed can always try again.
  // `gen` is the loadFeed() generation: if a newer load started while
  // this fetch was in flight (tab switch / new search), this stale
  // result must not overwrite the new tab's list.
  if (gen != null && gen !== state.feedGen) return;
  if (state.feedLoading) {
    if (Date.now() - (state.feedLoadingSince || 0) > 35000) state.feedLoading = false;
    else return;
  }
  state.feedLoading = true;
  state.feedLoadingSince = Date.now();
  $('#feedLoading').classList.remove('hidden');
  const page = append ? state.feedPage + 1 : 0;
  try {
    const [jobsData, housesData] = await Promise.all([
      api('/api/jobs?' + feedQueryString('job', page)),
      api('/api/houses?' + feedQueryString('house', page)),
    ]);
    // A newer tab/search started while this fetch was in flight: drop
    // this stale result instead of painting the old tab's cards.
    if (gen != null && gen !== state.feedGen) { state.feedLoading = false; $('#feedLoading').classList.add('hidden'); return; }
    const jobs = itemsOf(jobsData), houses = itemsOf(housesData);
    if (append) { state.jobs = state.jobs.concat(jobs); state.houses = state.houses.concat(houses); }
    else { state.jobs = jobs; state.houses = houses; }
    state.feedPage = page;
    state.feedTotals.job = typeof jobsData.total === 'number' ? jobsData.total : state.jobs.length;
    state.feedTotals.house = typeof housesData.total === 'number' ? housesData.total : state.houses.length;
    state.feedHasMore.job = jobsData.hasMore === true;
    state.feedHasMore.house = housesData.hasMore === true;
    state.feedLoadedOnce = true;
    state.feedError = null;
  } catch (e) {
    state.feedError = e.message;
    $('#feedStatus').textContent = t('feedLoadFail') + e.message;
  } finally {
    state.feedLoading = false;
    $('#feedLoading').classList.add('hidden');
  }
  // A render crash used to leave the "Loading listings…" text on screen
  // with an empty feed and no way forward — say so in plain words instead.
  try { renderFeed(); }
  catch (e) {
    state.feedError = e.message;
    $('#feedStatus').textContent = t('feedLoadFail') + e.message;
  }
}

/** Is this listing the logged-in user's own post? (The server returns
    employer_id on jobs and landlord_id on houses — posterIdOf checks
    all of those.) */
function isMineListing(item) {
  return !!(state.user && posterIdOf(item) && String(posterIdOf(item)) === String(state.user.id));
}

/** Applications received for one job, from the loaded applications list. */
function appsForListing(type, id) {
  if (type !== 'job') return 0;
  return state.applications.filter(a => String(a.job_id || a.jobId || '') === String(id)).length;
}

/** Progress strip — Posted → Applications → Reserved → Taken — so the
    owner can see how the job is moving, plus a plain-words note. */
function progressStripHtml(item, type) {
  const status = (item.status || 'available').toLowerCase();
  const n = appsForListing(type, item.id);
  const step = (label, cls) => '<span class="progress-step ' + cls + '">' + esc(label) + '</span>';
  const appsState = n > 0 ? 'done' : (status === 'available' ? 'current' : '');
  const resState = status === 'reserved' ? 'current' : (status === 'taken' ? 'done' : '');
  const note = type === 'job'
    ? (n > 0 ? t('appsReceived', { n }) : t('noAppsYet')) + (status === 'taken' ? ' · ' + t('feedHidden') : '')
    : (status === 'taken' ? t('feedHidden') : t('feedVisible'));
  return '<div class="progress-strip">' +
    step(t('stepPosted'), 'done') + step(t('stepApps'), appsState) +
    step(t('stepReserved'), resState) + step(t('stepTaken'), status === 'taken' ? 'done' : '') +
    '</div><p class="progress-note">' + esc(note) + '</p>';
}

/** Edit / Delete (+ status) controls for the owner's own post. Used on
    EVERY card that shows one of your posts — feed, role feed, Ask
    results, saved list, your own-posts section — so the buttons are
    never only on desktop or only in one place. On a phone they are
    full-width and at least 44px tall, and deleting always asks first. */
function ownerControls(item, type, withStatus) {
  const box = document.createElement('div');
  box.className = 'owner-controls';
  const label = document.createElement('div');
  label.className = 'owner-label';
  label.textContent = t('yourPost');
  box.appendChild(label);
  const prog = document.createElement('div');
  prog.innerHTML = progressStripHtml(item, type);
  box.appendChild(prog);
  const row = document.createElement('div');
  row.className = 'card-actions';
  if (withStatus) {
    const status = (item.status || 'available').toLowerCase();
    ['available', 'reserved', 'taken'].forEach(s => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ' + (s === status ? 'btn-primary' : 'btn-outline');
      b.textContent = statusLabel(s) + (s === 'taken' ? ' (' + t('hidden') + ')' : '');
      b.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        try {
          const path = type === 'job' ? '/api/jobs/' + item.id + '/status' : '/api/houses/' + item.id + '/status';
          await api(path, { method: 'PATCH', body: { status: s } });
          toast(s === 'taken' ? t('statusUpdatedTaken') : t('statusUpdated', { s: statusLabel(s) }));
          if (type === 'job') loadMyJobs(); else loadMyHouses();
          loadFeed();
        } catch (e) { toast(t('statusFail') + e.message); }
      });
      row.appendChild(b);
    });
  }
  const editBtn = document.createElement('button');
  editBtn.type = 'button'; editBtn.className = 'btn btn-outline'; editBtn.textContent = t('editPost');
  editBtn.addEventListener('click', (ev) => { ev.stopPropagation(); openPostForm(type, item); });
  const delBtn = document.createElement('button');
  delBtn.type = 'button'; delBtn.className = 'btn btn-danger'; delBtn.textContent = t('deletePost');
  delBtn.addEventListener('click', (ev) => { ev.stopPropagation(); deleteListing(type, item.id); });
  row.appendChild(editBtn);
  row.appendChild(delBtn);
  box.appendChild(row);
  return box;
}

/** One listing card, like the prototype: photo first, title, status badge,
    company, location + time-ago, FCFA pay/rent pill, Save toggle in the
    footer. Tapping the card opens the detail view. */
function listingCard(item, type, opts) {
  const isJob = type === 'job';
  const id = item.id;
  const title = item.title || t('noTitle');
  const price = isJob ? fcfa(item.pay_amount) : fcfa(item.price_amount);
  const period = isJob ? (item.pay_period || '') : (item.price_period || '');
  const location = [item.location, item.city].filter(Boolean).join(', ');
  // "Near me": the server only ever sends a rounded distance_km — never
  // the poster's exact coordinates.
  const distance = item.distance_km != null
    ? t('kmAway', { km: item.distance_km })
    : (state.nearOn && state.user && item.city && state.user.city && String(item.city).toLowerCase() === String(state.user.city).toLowerCase() ? t('inYourCity') : '');
  const status = (item.status || 'available').toLowerCase();
  const photo = item.photo_url || item.photoUrl || item.photo || '';
  const saved = state.saved.has(type + ':' + id);
  const company = isJob ? (item.company || item.employer_name || '') : (item.house_type || item.landlord_name || '');

  const card = document.createElement('article');
  card.className = 'listing-card';
  card.tabIndex = 0;
  card.innerHTML =
    (photo
      ? '<img src="' + esc(photo) + '" alt="" loading="lazy">'
      : '<div class="listing-photo-placeholder">' + iconSvg(isJob ? 'briefcase' : 'home') + ' ' + esc(isJob ? (item.category || 'JOB') : (item.house_type || 'HOUSE')) + '</div>') +
    '<div class="listing-body">' +
      '<span class="badge badge-' + esc(type) + '">' + esc(isJob ? t('badgeJob') : t('badgeHouse')) + '</span> ' +
      '<span class="badge badge-' + esc(status) + '">' + esc(statusLabel(status)) + '</span>' +
      (item.poster_has_id_card ? ' <span class="id-badge">' + esc(t('verifiedId')) + '</span>' : '') +
      '<h3>' + esc(title) + '</h3>' +
      (company ? '<p class="listing-company">' + esc(company) + '</p>' : '') +
      '<p class="listing-meta">' + esc(location || 'Douala') + esc(distance) + ' · ' + esc(timeAgo(item.created_at)) + '</p>' +
      '<p><span class="price-pill">' + esc(price) + (period ? ' / ' + esc(period) : '') + '</span></p>' +
      (item.category && isJob ? '<p class="listing-meta">' + esc(item.category) + '</p>' : '') +
      (item.rooms != null && !isJob ? '<p class="listing-meta">' + esc(t('rooms', { n: item.rooms })) + '</p>' : '') +
    '</div>' +
    '<div class="card-actions">' +
      '<button type="button" class="btn btn-outline btn-like' + ((item.liked || state.likes.has(type + ':' + id)) ? ' liked' : '') + '" aria-pressed="' + ((item.liked || state.likes.has(type + ':' + id)) ? 'true' : 'false') + '"> ' + iconSvg('heart') + ' <span class="like-count">' + esc(String(item.like_count || 0)) + '</span></button>' +
      '<button type="button" class="btn btn-outline btn-save">' + (saved ? t('savedBtn') : t('saveBtn')) + '</button>' +
    '</div>';
  card.querySelector('.btn-like').addEventListener('click', (ev) => {
    ev.stopPropagation();
    toggleLike(type, id, ev.currentTarget);
  });
  card.querySelector('.btn-save').addEventListener('click', (ev) => {
    ev.stopPropagation();
    toggleSave(type, id);
  });
  // Your own post, wherever it shows — feed, role feed, Ask results,
  // saved list — gets Edit / Delete right on the card, plus the
  // progress strip, so you never have to hunt for the buttons.
  if (isMineListing(item) && (!opts || opts.owner !== false)) card.appendChild(ownerControls(item, type, false));
  card.addEventListener('click', () => openDetail(type, item));
  card.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') openDetail(type, item); });
  return card;
}

function renderFeed() {
  const feed = $('#feed');
  feed.innerHTML = '';
  // Seeker Home shows one feed at a time (Jobs or Houses pill), newest first
  // (or nearest first when "Near me" is on — the server already sorted it).
  const list = state.feedFilter === 'house' ? state.houses : state.jobs;
  const type = state.feedFilter === 'house' ? 'house' : 'job';
  const total = state.feedTotals[type] || list.length;
  const hasMore = !!state.feedHasMore[type];
  list.forEach(item => feed.appendChild(listingCard(item, type)));

  if (!list.length) {
    feed.innerHTML = '<div class="empty-state">' +
      (state.feedQuery || state.feedCategory
        ? '<p><strong>' + esc(t('feedEmptySearch', { TYPE: type.toUpperCase() })) + '</strong></p><p>' + esc(t('feedEmptySearchSub')) + '</p>'
        : '<p><strong>' + esc(t('feedEmpty', { TYPE: type.toUpperCase() })) + '</strong></p><p>' + esc(t('feedEmptySub')) + '</p>') +
      '</div>';
    // A failed load is not an empty feed: say why, and offer a retry
    // instead of leaving "Loading listings…" on screen forever.
    if (state.feedError) {
      $('#feedStatus').textContent = t('feedLoadFail') + state.feedError;
      feed.insertAdjacentHTML('beforeend', '<p class="center"><button type="button" class="btn btn-primary" id="feedRetryBtn">' + esc(t('tryAgain')) + '</button></p>');
      const rb = $('#feedRetryBtn');
      if (rb) rb.addEventListener('click', () => loadFeed());
    } else {
      $('#feedStatus').textContent = '';
    }
    $('#loadMoreBtn').classList.add('hidden');
  } else if (hasMore) {
    $('#feedStatus').textContent = t('feedShowing', { n: list.length, total, type }) + (state.feedError ? ' ' + t('feedLoadFail') + state.feedError : '');
    $('#loadMoreBtn').classList.remove('hidden');
  } else {
    $('#feedStatus').textContent = t('feedShowingAll', { n: list.length, type, s: list.length === 1 ? '' : 's' }) + (state.feedError ? ' ' + t('feedLoadFail') + state.feedError : '');
    $('#loadMoreBtn').classList.add('hidden');
  }
  renderRoleFeed();
}

/** Employers and landlords used to see ONLY their own posts on Home —
    the public feed lived only in the seeker Home — so other people's
    listings were invisible to them by design, and they could never see
    their own post live in the feed. That is why "when people post I
    can't see it on my feed" was true for them even though the API
    already returned the jobs. Render the same public listings into
    their Home too, below their own posts. */
function renderRoleFeed() {
  const role = state.user && state.user.role;
  const conf = role === 'employer'
    ? { el: $('#feedEmployer'), status: $('#feedEmployerStatus'), list: state.jobs, type: 'job' }
    : role === 'landlord'
    ? { el: $('#feedLandlord'), status: $('#feedLandlordStatus'), list: state.houses, type: 'house' }
    : null;
  if (!conf || !conf.el) return;
  conf.el.innerHTML = '';
  if (state.feedError) {
    conf.status.textContent = t('feedLoadFail') + state.feedError;
    conf.el.insertAdjacentHTML('beforeend', '<p class="center"><button type="button" class="btn btn-primary" data-role-feed-retry>' + esc(t('tryAgain')) + '</button></p>');
    const rb = conf.el.querySelector('[data-role-feed-retry]');
    if (rb) rb.addEventListener('click', () => loadFeed());
    return;
  }
  if (!conf.list.length) {
    conf.status.textContent = '';
    conf.el.innerHTML = '<div class="empty-state"><p><strong>' + esc(t('feedEmpty', { TYPE: conf.type.toUpperCase() })) + '</strong></p><p>' + esc(t('feedEmptySub')) + '</p></div>';
    return;
  }
  conf.status.textContent = t('feedShowingAll', { n: conf.list.length, type: conf.type, s: conf.list.length === 1 ? '' : 's' });
  conf.list.forEach(item => conf.el.appendChild(listingCard(item, conf.type)));
}

/** Ask HomeWork AI advisor — a chat, not just one answer box. The conversation
    stays in this session (state.askHistory) so follow-ups work ("what about
    in Yaoundé?"). The server is a rules-based helper on live listings +
    general knowledge — labelled "Ask HomeWork AI" on the page, not an LLM. */
function askBubble(role, text) {
  // The AI chat lives in the Ask HomeWork AI thread in Messages
  // (#threadMessages), one shared conversation (state.askHistory).
  // There is no AI box on Home any more — the search bar's ASK AI
  // button opens this thread.
  const chat = $('#threadMessages');
  if (!chat) return null;
  const div = document.createElement('div');
  div.className = 'ask-bubble ask-' + role;
  div.textContent = text;
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  return div;
}
/** Render the shared Ask HomeWork AI history into the Messages thread. */
function renderAiThread() {
  const box = $('#threadMessages');
  if (!box) return;
  const wasNearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
  box.innerHTML = '';
  if (!state.askHistory.length) {
    const div = document.createElement('div');
    div.className = 'ask-bubble ask-helper';
    div.textContent = t('aiChatHello');
    box.appendChild(div);
  } else {
    state.askHistory.forEach(h => {
      const div = document.createElement('div');
      div.className = 'ask-bubble ask-' + (h.role === 'user' ? 'user' : 'helper');
      div.textContent = h.text;
      box.appendChild(div);
    });
  }
  if (wasNearBottom) box.scrollTop = box.scrollHeight;
  state.aiRenderedCount = state.askHistory.length;
  // Re-attach the last answer's listing cards from state: the thread
  // poll calls renderAiThread whenever the history grows, and a plain
  // innerHTML='' used to wipe cards an answer had just put in the thread
  // — they vanished within 5 seconds of appearing. Cards live in state
  // (state.aiLastResults), not only in the DOM, so they survive re-renders.
  const res = state.aiLastResults;
  if (res && (res.jobs.length || res.houses.length)) {
    res.jobs.forEach((item) => box.appendChild(listingCard(item, 'job')));
    res.houses.forEach((item) => box.appendChild(listingCard(item, 'house')));
    box.scrollTop = box.scrollHeight;
  } else if (res && res.showEmpty) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = '<p><strong>' + esc(t('askNoMatch')) + '</strong></p><p>' + esc(t('askNoMatchSub')) + '</p>';
    box.appendChild(empty);
  }
}
async function askHomeWork(prefilled) {
  // The only composer is the Messages AI thread's (#threadInput) —
  // the Home box is gone, so there is no second input any more.
  const input = $('#threadInput');
  const q = (prefilled || (input && input.value) || '').trim();
  if (!q) {
    askBubble('helper', t('askEmpty'));
    return;
  }
  if (input) input.value = '';
  askBubble('user', q);
  state.askHistory.push({ role: 'user', text: q });
  if (state.askHistory.length > 8) state.askHistory = state.askHistory.slice(-8);
  const thinking = askBubble('helper', t('askThinking'));
  state.askInFlight = true; // a Messages poll must not re-render the thread and wipe the "Thinking…" bubble mid-ask
  try {
    const data = await api('/api/ask', { method: 'POST', body: { question: q, history: state.askHistory, lang: currentLang } });
    if (thinking) thinking.textContent = data.answer || t('askNoAnswer');
    state.askHistory.push({ role: 'helper', text: data.answer || '' });
    const jobs = data.jobs || [];
    const houses = data.houses || [];
    // Keep the cards in state as well as the DOM: the thread poll
    // re-renders the thread from state.askHistory, and without this the
    // cards an answer just put in the thread were wiped within 5 seconds.
    state.aiLastResults = { jobs, houses, showEmpty: !jobs.length && !houses.length && data.intent === 'search' };
    const resultsBox = $('#threadMessages');
    if (resultsBox) {
      jobs.forEach((item) => resultsBox.appendChild(listingCard(item, 'job')));
      houses.forEach((item) => resultsBox.appendChild(listingCard(item, 'house')));
      if (state.aiLastResults.showEmpty) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.innerHTML = '<p><strong>' + esc(t('askNoMatch')) + '</strong></p><p>' + esc(t('askNoMatchSub')) + '</p>';
        resultsBox.appendChild(empty);
      }
      resultsBox.scrollTop = resultsBox.scrollHeight;
    }
    state.askInFlight = false;
  } catch (e) {
    state.askInFlight = false;
    if (thinking) thinking.textContent = t('askFail') + e.message + t('askTryAgain');
  }
}
/** SEARCH TAB — Instagram-style Explore/Search, HomeWork237's own look:
    a prominent search bar at the top, recent searches and popular
    jobs/houses underneath, results as you type. It shares the Home
    search (state.feedQuery + loadFeed, jobs + houses) — the Search tab
    is a different view of the same search, not a second search engine.
    Recent searches live only on the device (localStorage), never on
    the server. */
const RECENT_SEARCHES_KEY = 'hw237_recent_searches';
function loadSearchRecents() {
  try { state.searchRecents = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) || '[]') || []; }
  catch (_) { state.searchRecents = []; }
  if (!Array.isArray(state.searchRecents)) state.searchRecents = [];
}
function saveRecentSearch(q) {
  q = String(q || '').trim();
  if (!q) return;
  loadSearchRecents();
  state.searchRecents = [q, ...state.searchRecents.filter(x => String(x).toLowerCase() !== q.toLowerCase())].slice(0, 8);
  try { localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(state.searchRecents)); } catch (_) { /* private mode */ }
}
function renderSearchRecents() {
  const wrap = $('#searchRecents');
  if (!wrap) return;
  loadSearchRecents();
  const box = $('#searchRecentWrap');
  if (box) box.classList.toggle('hidden', !state.searchRecents.length);
  wrap.innerHTML = '';
  state.searchRecents.forEach(q => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip recent-chip'; b.innerHTML = iconSvg('search') + ' ' + esc(q);
    b.addEventListener('click', () => setSearchQuery(q));
    wrap.appendChild(b);
  });
}
/** The search bars must be EMPTY on every load / reload (2026-12-09).
    Root cause: the Home search input had no name and no autocomplete
    attribute, so the browser treated the first bare text input on the
    dashboard as a username/email field and autofilled the saved login
    email into it on every refresh. No code ever put the email there —
    state.feedQuery starts '' and nothing restores a query from storage;
    recent searches are chips only, never written into the input.
    Belt and braces: autocomplete="off" on the inputs (index.html) AND
    this clear, run at boot, on window load (autofill often lands after
    DOMContentLoaded) and on pageshow (back/forward-cache restores). */
function clearSearchInputs() {
  state.feedQuery = '';
  const home = $('#searchInput'), tab = $('#searchTabInput');
  if (home) home.value = '';
  if (tab) tab.value = '';
  syncSearchClearBtn();
}
/** Run a search from either search bar and show it in the Search tab. */
function setSearchQuery(q) {
  state.feedQuery = String(q || '').trim();
  const home = $('#searchInput'), tab = $('#searchTabInput');
  if (home) home.value = state.feedQuery;
  if (tab) tab.value = state.feedQuery;
  syncSearchClearBtn();
  loadFeed().then(renderSearchResults);
}
function syncSearchClearBtn() {
  const c = $('#searchTabClear');
  if (c) c.classList.toggle('hidden', !( $('#searchTabInput') && $('#searchTabInput').value.trim() ));
}
/** Results for the Search tab, from the jobs/houses loadFeed just fetched. */
function renderSearchResults() {
  const results = $('#searchResults'), explore = $('#searchExplore'), status = $('#searchStatus');
  if (!results) return;
  const hasQ = !!(state.feedQuery || '').trim() || !!state.feedCategory;
  if (explore) explore.classList.toggle('hidden', hasQ);
  results.innerHTML = '';
  if (!hasQ) { if (status) status.textContent = ''; return; }
  const jobs = state.searchType === 'house' ? [] : state.jobs;
  const houses = state.searchType === 'job' ? [] : state.houses;
  const total = jobs.length + houses.length;
  jobs.forEach(j => results.appendChild(listingCard(j, 'job')));
  houses.forEach(h => results.appendChild(listingCard(h, 'house')));
  if (status) status.textContent = total === 0 ? t('searchNoResults') : t('searchResults', { n: total, s: total === 1 ? '' : 's' });
}
/** Popular rows inside the Search tab (same /api/popular as Home). */
async function loadSearchPopular() {
  const wj = $('#searchPopularJobs'), wh = $('#searchPopularHouses');
  if (!wj || !wh) return;
  try {
    const data = await api('/api/popular');
    renderSearchPopularRows(wj, data.jobs || [], 'job');
    renderSearchPopularRows(wh, data.houses || [], 'house');
  } catch (_) { /* popular is a bonus — search works without it */ }
}
function renderSearchPopularRows(wrap, rows, type) {
  wrap.innerHTML = '';
  if (!rows.length) { wrap.classList.add('hidden'); return; }
  wrap.classList.remove('hidden');
  rows.forEach((r) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip popular-chip' + (state.feedCategory === r.name ? ' active' : '');
    b.textContent = String(r.name).toUpperCase() + ' (' + r.count + ')';
    b.addEventListener('click', () => {
      state.feedFilter = type;
      state.feedCategory = r.name;
      state.searchType = type;
      $$('[data-search-type]').forEach(c => c.classList.toggle('active', c.dataset.searchType === type));
      setSearchQuery(r.name);
    });
    wrap.appendChild(b);
  });
}
/** Open (or refresh) the Search tab: recents, popular, results. */
function renderSearchTab() {
  const tabInput = $('#searchTabInput');
  if (tabInput) tabInput.value = state.feedQuery || '';
  syncSearchClearBtn();
  renderSearchRecents();
  loadSearchPopular();
  renderSearchResults();
}
/** "Near me": browser geolocation with permission. If the user declines,
    fall back to the city on their profile (city matches first). Privacy:
    the coordinates stay on the device and are only sent to the server to
    sort listings — they are never shown to other users. */
async function toggleNearMe() {
  const btn = $('#nearMeBtn');
  if (state.nearOn) {
    state.nearOn = false; state.nearLoc = null; state.nearCityFallback = null;
    try { localStorage.removeItem('hw237_near'); } catch (_) {}
    btn.classList.remove('active');
    updateNearMeBtn();
    toast(t('nearMeOff'));
    loadFeed();
    return;
  }
  if (!navigator.geolocation) {
    toast(t('nearNoSupport'));
    state.nearCityFallback = state.user && state.user.city ? state.user.city : null;
    state.nearOn = true;
    btn.classList.add('active');
    loadFeed();
    return;
  }
  btn.textContent = t('locating');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      state.nearLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      state.nearOn = true; state.nearCityFallback = null;
      try { localStorage.setItem('hw237_near', JSON.stringify(state.nearLoc)); } catch (_) {}
      btn.classList.add('active');
      updateNearMeBtn();
      toast(t('nearMeOnToast'));
      loadFeed();
    },
    () => {
      state.nearOn = true; state.nearLoc = null;
      state.nearCityFallback = state.user && state.user.city ? state.user.city : null;
      btn.classList.add('active');
      updateNearMeBtn();
      toast(t('nearDeclined', { city: state.nearCityFallback || 'Douala' }));
      loadFeed();
    },
    { timeout: 10000 }
  );
}

/** Home tab, role-specific like the prototype. */
function renderHome() {
  renderProfileNudge();
  const role = state.user && state.user.role ? state.user.role : 'seeker';
  $('#homeSeeker').classList.toggle('hidden', role !== 'seeker');
  $('#homeEmployer').classList.toggle('hidden', role !== 'employer');
  $('#homeLandlord').classList.toggle('hidden', role !== 'landlord');
  if (role === 'seeker') {
    renderFeed();
    // Tapping Home must never show a stale empty feed: if the feed has
    // never loaded successfully, load it now.
    if (!state.feedLoadedOnce && !state.feedLoading) loadFeed();
    // Applications live in the Messages tab now, not on Home.
  } else if (role === 'employer') {
    loadMyJobs();
    // Fresh application counts, so the progress strip on each of your
    // job cards ("N application(s) received") is never stale.
    loadApplications();
    // Employers get the public jobs feed too (below their own posts) —
    // without it they could never see other people's listings.
    if (!state.feedLoadedOnce && !state.feedLoading) loadFeed();
    else renderFeed();
  } else if (role === 'landlord') {
    loadMyHouses();
    // Landlords get the public houses feed too (below their own listings).
    if (!state.feedLoadedOnce && !state.feedLoading) loadFeed();
    else renderFeed();
  }
}

/** Employer's own jobs, with status controls, edit and delete. */
async function loadMyJobs() {
  const list = $('#myJobsList');
  try {
    state.myJobs = itemsOf(await api('/api/jobs?mine=true'));
  } catch (e) {
    $('#myJobsStatus').textContent = t('myJobsLoadFail') + e.message;
    return;
  }
  list.innerHTML = '';
  if (!state.myJobs.length) {
    $('#myJobsStatus').textContent = t('myJobsEmpty');
    return;
  }
  $('#myJobsStatus').textContent = t('myJobsCount', { n: state.myJobs.length });
  state.myJobs.forEach(job => list.appendChild(myListingCard(job, 'job')));
}

/** Landlord's own houses, with their availability status. */
async function loadMyHouses() {
  const list = $('#myHousesList');
  try {
    state.myHouses = itemsOf(await api('/api/houses?mine=true'));
  } catch (e) {
    $('#myHousesStatus').textContent = t('myHousesLoadFail') + e.message;
    return;
  }
  list.innerHTML = '';
  if (!state.myHouses.length) {
    $('#myHousesStatus').textContent = t('myHousesEmpty');
    return;
  }
  $('#myHousesStatus').textContent = t('myHousesCount', { n: state.myHouses.length });
  state.myHouses.forEach(house => list.appendChild(myListingCard(house, 'house')));
}

/** A card for one of the owner's own listings — the same owner controls
    as every other card, plus the status buttons (Available / Reserved /
    Taken). The listingCard call passes { owner: false } so the
    Edit / Delete buttons are not built twice. */
function myListingCard(item, type) {
  const card = listingCard(item, type, { owner: false });
  card.appendChild(ownerControls(item, type, true));
  return card;
}

/* ---------- saved listings ---------- */

async function loadSaved() {
  if (!state.user) return;
  try {
    const data = await api('/api/saved'); // GET /api/saved
    state.saved = new Set(itemsOf(data).map(s => {
      const type = s.type || s.listing_type || s.listingType || 'job';
      const id = s.listing_id || s.listingId || s.id;
      return type + ':' + id;
    }));
  } catch (e) { /* saved list is optional — feed still works without it */ }
  renderFeedSavedOnly();
}

async function toggleSave(type, id) {
  try {
    await api('/api/saved/toggle', { method: 'POST', body: { type, id } }); // POST /api/saved/toggle
    const key = type + ':' + id;
    if (state.saved.has(key)) { state.saved.delete(key); toast(t('unsavedToast')); }
    else { state.saved.add(key); toast(t('savedToast')); }
    renderFeed();
    renderFeedSavedOnly();
  } catch (e) {
    toast(t('saveFail') + e.message);
  }
}

/** Saved listings shown on the Profile tab (matched against loaded feed). */
function renderFeedSavedOnly() {
  const wrap = $('#savedList');
  if (!wrap) return;
  wrap.innerHTML = '';
  const all = [
    ...state.jobs.map(j => ({ type: 'job', data: j })),
    ...state.houses.map(h => ({ type: 'house', data: h })),
  ].filter(e => state.saved.has(e.type + ':' + e.data.id));
  if (!all.length) {
    wrap.innerHTML = '<div class="empty-state"><p><strong>' + esc(t('nothingSaved')) + '</strong></p><p>' + esc(t('nothingSavedSub')) + '</p></div>';
    return;
  }
  all.forEach(e => {
    const card = listingCard(e.data, e.type);
    const remove = document.createElement('button');
    remove.type = 'button'; remove.className = 'btn btn-danger'; remove.textContent = t('removeSaved');
    remove.addEventListener('click', (ev) => { ev.stopPropagation(); toggleSave(e.type, e.data.id); });
    const actions = document.createElement('div');
    actions.className = 'card-actions';
    actions.appendChild(remove);
    card.appendChild(actions);
    wrap.appendChild(card);
  });
}

/* ---------- post detail ---------- */

/** The id of the person who posted a listing (field names differ — check all). */
function posterIdOf(item) {
  return item.owner_id || item.ownerId || item.user_id || item.userId ||
    item.poster_id || item.posterId || item.employer_id || item.landlord_id || null;
}
function posterNameOf(item) {
  return item.owner_name || item.ownerName || item.poster_name || item.user_name ||
    item.employer_name || item.landlord_name || item.posted_by || 'Listing owner';
}

/** Open the detail view for one job or house — like the prototype:
    photo first, title + status, poster name with a "Check profile &
    ratings" button, location/type/time, yellow FCFA pill, a
    green-bordered Requirements & Conditions box (ID-required and
    clean-record chips), description, then Apply / Message, or
    "Manage your post" for the owner. */
async function openDetail(type, item) {
  state.currentListing = { type, data: item };
  const isJob = type === 'job';
  const body = $('#detailBody');
  const posterId = posterIdOf(item);
  const status = (item.status || 'available').toLowerCase();
  const isMine = state.user && posterId && String(posterId) === String(state.user.id);
  const saved = state.saved.has(type + ':' + item.id);
  const idRequired = item.id_required === true || item.id_required === 'true';
  const cleanRecord = item.clean_record === true || item.clean_record === 'true';

  body.innerHTML =
    (item.photo_url
      ? '<img class="detail-photo" src="' + esc(item.photo_url) + '" alt="Photo of ' + esc(item.title || 'listing') + '">'
      : '<div class="listing-photo-placeholder detail-photo-placeholder">' + iconSvg(isJob ? 'briefcase' : 'home') + '</div>') +
    '<div class="detail-body">' +
      '<span class="badge badge-' + esc(type) + '">' + esc(isJob ? t('badgeJob') : t('badgeHouse')) + '</span> ' +
      '<span class="badge badge-' + esc(status) + '">' + esc(statusLabel(status)) + '</span>' +
      '<h2>' + esc(item.title || t('noTitle')) + '</h2>' +
      '<div id="manageBox"></div>' +
      '<p><span class="price-pill">' + esc(isJob ? fcfa(item.pay_amount) : fcfa(item.price_amount)) +
        ' <span class="dim">/ ' + esc(isJob ? (item.pay_period || '') : (item.price_period || '')) + '</span></span></p>' +
      '<p><strong>' + esc(t('locationL')) + '</strong> ' + esc([item.location, item.city].filter(Boolean).join(', ') || 'Douala') + '</p>' +
      (isJob && item.company ? '<p><strong>' + esc(t('companyL')) + '</strong> ' + esc(item.company) + '</p>' : '') +
      (isJob && item.category ? '<p><strong>' + esc(t('categoryL')) + '</strong> ' + esc(item.category) + '</p>' : '') +
      (!isJob && item.house_type ? '<p><strong>' + esc(t('typeL')) + '</strong> ' + esc(item.house_type) + '</p>' : '') +
      (item.rooms != null && !isJob ? '<p><strong>' + esc(t('roomsL')) + '</strong> ' + esc(item.rooms) + '</p>' : '') +
      '<p class="dim">' + esc(timeAgo(item.created_at)) + '</p>' +
      '<p>' + esc(item.description || '') + '</p>' +
      '<div class="requirements-box">' +
        '<h3>' + esc(t('reqTitle')) + '</h3>' +
        (isJob ? '<p>' +
          (idRequired ? '<span class="chip-req">' + esc(t('idReqChip')) + '</span> ' : '') +
          (cleanRecord ? '<span class="chip-req">' + esc(t('cleanChip')) + '</span>' : '') +
          ((!idRequired && !cleanRecord) ? '<span class="dim">' + esc(t('noIdCheck')) + '</span>' : '') +
        '</p>' : '') +
        '<p><strong>' + esc(t('requirementsL')) + '</strong> ' + esc(item.requirements || t('notSpecified')) + '</p>' +
        '<p><strong>' + esc(t('conditionsL')) + '</strong> ' + esc(item.conditions || t('notSpecified')) + '</p>' +
        (isJob ? '<p class="notice">' + esc(t('jobChecksNote')) + '</p>' : '') +
      '</div>' +
      '<div id="posterBox"><p class="dim">' + esc(t('postedByLoading')) + '</p></div>' +
      '<div class="detail-actions" id="detailActions"></div>' +
      '<div id="applyBox"></div>' +
      '<div id="messageBox"></div>' +
      '<div id="rateBox"></div>' +
    '</div>';

  showView('detail');
  const scam = document.createElement('p');
  scam.className = 'scam-banner';
  scam.textContent = t('scamBanner');
  body.prepend(scam);

  // Poster profile + ratings — GET /api/profile/:id. Phone/email are
  // shown on the profile so people can reach the poster.
  if (posterId) {
    try {
      const profile = await api('/api/profile/' + encodeURIComponent(posterId));
      const p = profile.user || profile;
      const ratings = profile.reviews || profile.ratings || p.reviews || p.ratings || [];
      const avg = profile.rating_avg != null ? Number(profile.rating_avg)
        : (ratings.length ? (ratings.reduce((s, r) => s + Number(r.stars || r.rating || 0), 0) / ratings.length) : null);
      const count = profile.rating_count != null ? profile.rating_count : ratings.length;
      $('#posterBox').innerHTML =
        '<h3>' + esc(t('postedBy')) + '</h3>' +
        '<div class="poster-row">' + avatarHtml(p.name, p.avatar_url || profile.avatar_url, 'avatar-md') +
        '<div><p><strong>' + esc(p.name || posterNameOf(item)) + '</strong> · ' + esc(p.city || item.city || 'Douala') + '</p>' +
        (p.bio ? '<p>' + esc(p.bio) + '</p>' : '') +
        '<p class="dim">' + esc(t('verification')) + esc((p.has_id_card || profile.has_id_card) ? t('idVerified') : t('notVerified')) + '</p>' +
        (avg ? '<p>' + avgStarsHtml(avg, count) + '</p>' : '<p class="dim">' + esc(t('noRatings')) + '</p>') +
        '</div></div>' +
        '<button class="btn btn-outline" type="button" id="checkProfileBtn">' + esc(t('checkProfile', { NAME: (p.name || 'POSTER').toUpperCase() })) + '</button>';
      $('#checkProfileBtn').addEventListener('click', () => openUserProfile(posterId));
    } catch (e) {
      $('#posterBox').innerHTML = '<h3>' + esc(t('postedBy')) + '</h3><p><strong>' + esc(posterNameOf(item)) + '</strong></p><p class="dim">' + esc(t('profileLoadFail')) + '</p>';
    }
  } else {
    $('#posterBox').innerHTML = '<h3>' + esc(t('postedBy')) + '</h3><p><strong>' + esc(posterNameOf(item)) + '</strong></p>';
  }

  // Action buttons depend on who is looking.
  const actions = $('#detailActions');
  const addBtn = (label, cls, fn) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn ' + cls; b.textContent = label;
    b.addEventListener('click', fn);
    actions.appendChild(b);
  };

  if (isMine) {
    // Owner: "Manage your post" sits at the TOP of the detail — right
    // under the title — so on a phone you see Edit / Delete and how the
    // post is moving without scrolling past the requirements and the
    // poster box. Same confirmation before deleting as everywhere else.
    const box = $('#manageBox');
    box.className = 'manage-box';
    box.innerHTML = '<h3>' + esc(t('managePost')) + '</h3>' + progressStripHtml(item, type);
    const row = document.createElement('div');
    row.className = 'card-actions';
    const addManageBtn = (label, cls, fn) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn ' + cls; b.textContent = label;
      b.addEventListener('click', fn);
      row.appendChild(b);
    };
    addManageBtn(t('editBtn'), 'btn-outline', () => openPostForm(type, item));
    addManageBtn(t('deleteBtn'), 'btn-danger', () => deleteListing(type, item.id));
    const sel = document.createElement('select');
    sel.setAttribute('aria-label', 'Change listing status');
    ['available', 'reserved', 'taken'].forEach(s => {
      const o = document.createElement('option');
      o.value = s; o.textContent = s === 'taken' ? t('statusTakenHidden') : statusLabel(s);
      if (s === status) o.selected = true;
      sel.appendChild(o);
    });
    row.appendChild(sel);
    addManageBtn(t('updateStatus'), 'btn-primary', async () => {
      try {
        const path = type === 'job' ? '/api/jobs/' + item.id + '/status' : '/api/houses/' + item.id + '/status';
        await api(path, { method: 'PATCH', body: { status: sel.value } });
        toast(t('statusUpdated', { s: statusLabel(sel.value) }));
        await loadFeed();
        openDetail(type, Object.assign({}, item, { status: sel.value }));
      } catch (e) { toast(t('statusFail') + e.message); }
    });
    box.appendChild(row);
  } else if (state.user) {
    addBtn(saved ? t('savedBtn') : t('saveBtn'), 'btn-outline', () => toggleSave(type, item.id).then(() => openDetail(type, item)));
    // Apply — seeker only, with a message box (prototype: textarea + Send).
    if (isJob && state.user.role === 'seeker') {
      $('#applyBox').innerHTML =
        '<h3>' + esc(t('applyTitle')) + '</h3>' +
        '<form id="applyForm" class="form">' +
        '<label>' + esc(t('applyMsgLabel')) + ' <textarea id="applyMessage" rows="3" placeholder="' + esc(t('applyPh')) + '"></textarea></label>' +
        '<button class="btn btn-primary" type="submit">' + esc(t('sendApplication')) + '</button>' +
        '<p class="form-msg" id="applyMsg"></p></form>';
      $('#applyForm').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        try {
          await applyToJob(item.id, $('#applyMessage').value);
          $('#applyMsg').textContent = t('appSent');
          $('#applyMsg').className = 'form-msg ok';
          await loadApplications();
        } catch (e) {
          $('#applyMsg').textContent = t('applyFail') + e.message;
          $('#applyMsg').className = 'form-msg error';
        }
      });
    }
    // Message the poster — textarea + Send, straight from the listing.
    $('#messageBox').innerHTML =
      '<h3>' + esc(t('messageTitle', { NAME: (posterNameOf(item) || 'THE POSTER').toUpperCase() })) + '</h3>' +
      '<form id="detailMsgForm" class="form">' +
      '<label>' + esc(t('yourMessage')) + ' <textarea id="detailMsgBody" rows="3" required placeholder="' + esc(t(isJob ? 'msgPhJob' : 'msgPhHouse', { title: item.title || '' })) + '"></textarea></label>' +
      '<button class="btn btn-primary" type="submit">' + esc(t('sendMessage')) + '</button>' +
      '<p class="form-msg" id="detailMsg"></p></form>';
    $('#detailMsgForm').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const pid = posterIdOf(item);
      if (!pid) { $('#detailMsg').textContent = t('msgNoPoster'); return; }
      try {
        await api('/api/messages', {
          method: 'POST',
          body: { receiverId: pid, listingType: type, listingId: item.id, body: $('#detailMsgBody').value.trim() },
        });
        $('#detailMsg').textContent = t('msgSent');
        $('#detailMsg').className = 'form-msg ok';
        $('#detailMsgBody').value = '';
        await loadMessages();
      } catch (e) {
        $('#detailMsg').textContent = t('msgFail') + e.message;
        $('#detailMsg').className = 'form-msg error';
      }
    });
    // Report this listing for the owner admin.
    addBtn(t('report'), 'btn-outline', async () => {
      const reason = window.prompt(t('reportPrompt'));
      if (!reason) return;
      try {
        await api('/api/reports', { method: 'POST', body: { targetType: 'listing', targetId: item.id, reason } });
        toast(t('reported'));
      } catch (e) { toast(t('reportFail') + e.message); }
    });
    // Share on WhatsApp — sends the title, pay/rent and place with a link
    // back to HomeWork237 (opens WhatsApp; nothing is posted automatically).
    addBtn(t('shareWhatsApp'), 'btn-outline', () => {
      const text = (item.title || 'A listing') + ' — ' + (isJob ? fcfa(item.pay_amount) : fcfa(item.price_amount)) + ' — ' + [item.location, item.city].filter(Boolean).join(', ') + '. See it on HomeWork237: ' + window.location.origin + '/';
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
    });
    // Rating form (needs an application): POST /api/ratings.
    if (isJob) {
      const mine = state.applications.find(a =>
        String(a.job_id || a.jobId || a.listing_id) === String(item.id));
      if (mine) {
        $('#rateBox').innerHTML =
          '<h3>' + esc(t('rateEmployer')) + '</h3>' +
          '<p class="dim">' + esc(t('rateEmployerLead')) + '</p>' +
          '<form id="rateForm" class="form">' +
          '<label>' + esc(t('stars')) + ' ' + starPickerHtml(5) + '</label>' +
          '<label>' + esc(t('comment')) + ' <textarea name="comment" rows="2"></textarea></label>' +
          '<button class="btn btn-primary" type="submit">' + esc(t('sendRating')) + '</button>' +
          '<p class="form-msg" id="rateMsg"></p></form>';
        $('#rateForm').addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const f = ev.target;
          try {
            await api('/api/ratings', {
              method: 'POST',
              body: {
                applicationId: mine.id,
                stars: Number(formValue(f, 'stars')),
                comment: formValue(f, 'comment'),
              },
            });
            $('#rateMsg').textContent = t('ratingThanks');
            $('#rateMsg').className = 'form-msg ok';
          } catch (e) {
            $('#rateMsg').textContent = t('ratingFail') + e.message;
            $('#rateMsg').className = 'form-msg error';
          }
        });
      }
    }
  } else {
    addBtn(t('loginToApply'), 'btn-primary', () => openAuth('login'));
  }
}

/** DELETE /api/listings/:type/:id — always asks first. */
async function deleteListing(type, id) {
  if (!window.confirm(t('deleteConfirm'))) return;
  try {
    await api('/api/listings/' + type + '/' + encodeURIComponent(id), { method: 'DELETE' });
    toast(t('postDeleted'));
    showView('app');
    await loadFeed();
  } catch (e) {
    toast(t('deleteFail') + e.message);
  }
}

/** POST /api/jobs/:id/apply — seekers apply to a job, with a message. */
async function applyToJob(jobId, message) {
  const res = await api('/api/jobs/' + encodeURIComponent(jobId) + '/apply', {
    method: 'POST', body: { message: message || '' },
  });
  toast(t('appSent'));
  await loadApplications();
  return res;
}

/* ---------- post / edit form (multipart photo upload) ---------- */

function openPostForm(kind, existing) {
  const isJob = kind === 'job';
  $('#postKind').value = kind;
  $('#postEditId').value = existing ? existing.id : '';
  $('#postFormTitle').textContent = t(existing
    ? (isJob ? 'editJobT' : 'editHouseT')
    : (isJob ? 'postJobT' : 'postHouseT'));
  $('#jobFields').classList.toggle('hidden', !isJob);
  $('#houseFields').classList.toggle('hidden', isJob);
  $('#statusField').classList.toggle('hidden', !existing);
  $('#postSubmitBtn').textContent = t(existing ? 'saveChanges' : 'publish');
  $('#postMsg').textContent = '';

  // Fill the form when editing; clear it when posting fresh.
  const set = (id, v) => { const el = $(id); if (el) el.value = v == null ? '' : v; };
  set('#postTitle', existing ? existing.title : '');
  set('#postDescription', existing ? existing.description : '');
  set('#postCompany', existing ? existing.company : '');
  set('#postCategory', existing ? existing.category : '');
  set('#postPayAmount', existing ? existing.pay_amount : '');
  set('#postPayPeriod', existing ? existing.pay_period : 'month');
  set('#postHouseType', existing ? (existing.house_type || existing.type || '') : '');
  set('#postPriceAmount', existing ? existing.price_amount : '');
  set('#postPricePeriod', existing ? existing.price_period : 'month');
  set('#postRooms', existing ? existing.rooms : '');
  set('#postLocation', existing ? existing.location : '');
  set('#postCity', existing ? existing.city : 'Douala');
  set('#postRequirements', existing ? existing.requirements : '');
  set('#postConditions', existing ? existing.conditions : '');
  $('#postIdRequired').checked = !!(existing && existing.id_required);
  $('#postCleanRecord').checked = !!(existing && existing.clean_record);
  $('#postPhoto').value = '';
  $('#removePhoto').checked = false;
  const prev = $('#photoPreviewWrap');
  if (existing && existing.photo_url) {
    prev.classList.remove('hidden');
    $('#photoPreview').src = existing.photo_url;
  } else {
    prev.classList.add('hidden');
  }
  showView('post');
}

/** Build the multipart FormData for a job or house post. */
function buildListingFormData(kind) {
  const f = $('#postForm');
  const fd = new FormData();
  fd.append('title', formValue(f, 'title'));
  fd.append('description', formValue(f, 'description'));
  fd.append('location', formValue(f, 'location'));
  fd.append('city', formValue(f, 'city'));
  fd.append('requirements', formValue(f, 'requirements'));
  fd.append('conditions', formValue(f, 'conditions'));
  if (kind === 'job') {
    fd.append('company', formValue(f, 'company'));
    fd.append('category', formValue(f, 'category'));
    fd.append('pay_amount', formValue(f, 'pay_amount'));
    fd.append('pay_period', formValue(f, 'pay_period'));
    fd.append('id_required', $('#postIdRequired').checked ? 'true' : 'false');
    fd.append('clean_record', $('#postCleanRecord').checked ? 'true' : 'false');
  } else {
    fd.append('house_type', formValue(f, 'house_type'));
    fd.append('price_amount', formValue(f, 'price_amount'));
    fd.append('price_period', formValue(f, 'price_period'));
    fd.append('rooms', formValue(f, 'rooms'));
  }
  const photo = $('#postPhoto').files[0];
  if (photo) fd.append('photo', photo); // gallery photo upload (image only, see accept="image/*")
  const postLat = $('#postLat').value, postLng = $('#postLng').value;
  if (postLat && postLng) { fd.append('latitude', postLat); fd.append('longitude', postLng); }
  if ($('#postEditId').value && $('#removePhoto').checked) fd.append('removePhoto', 'true');
  return fd;
}

/* ---------- applications ---------- */

/* ---------- messages / applications sub-tabs ---------- */

// The Messages tab has two sub-tabs at the top, like the Jobs/Houses
// feed chooser: MESSAGES (the chat list) and APPLICATIONS (sent /
// received applications). Each pill carries its real count on it —
// the number of chats on MESSAGES, the number of applications on
// APPLICATIONS — plus the unread-message count on MESSAGES when
// there is one. Tapping a pill shows only that list; the other list
// is hidden, never removed, so the counts and the lists stay live.
function setMsgSubTab(tab) {
  state.msgSubTab = tab === 'applications' ? 'applications' : 'messages';
  $$('.msg-subtab').forEach(b => {
    const on = b.dataset.msgSubtab === state.msgSubTab;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  const apps = $('#appsSection');
  if (apps) apps.classList.toggle('hidden', state.msgSubTab !== 'applications');
  const convos = $('#conversationsList');
  if (convos) convos.classList.toggle('hidden', state.msgSubTab !== 'messages');
  updateMsgSubTabCounts();
}

/** Real counts on the two sub-tab pills, from live state only:
    - MESSAGES: distinct chat partners + 1 for the Ask HomeWork AI
      chat pinned at the top of the list (it is a chat row too).
    - APPLICATIONS: every application the API returned for this user
      (sent for a seeker, received for an employer).
    The unread badge on MESSAGES is the same incoming-unread count
    as the bottom tab-bar badge. */
function updateMsgSubTabCounts() {
  const msgCount = $('#msgSubTabMsgCount');
  const appCount = $('#msgSubTabAppCount');
  const unreadEl = $('#msgSubTabUnread');
  if (!msgCount || !appCount) return;
  const partners = new Set();
  (state.messages || []).forEach(m => {
    const mine = String(m.sender_id || m.senderId) === String(state.user && state.user.id);
    const pid = mine ? (m.receiver_id || m.receiverId) : (m.sender_id || m.senderId);
    if (pid != null) partners.add(String(pid));
  });
  const chats = partners.size + 1; // +1: Ask HomeWork AI, pinned at the top
  msgCount.textContent = String(chats);
  appCount.textContent = String((state.applications || []).length);
  if (unreadEl && state.user) {
    const unread = (state.messages || []).filter(m =>
      String(m.receiver_id || m.receiverId) === String(state.user.id) &&
      String(m.sender_id || m.senderId) !== String(state.user.id) && !m.read_at).length;
    unreadEl.textContent = unread > 9 ? '9+' : String(unread);
    unreadEl.classList.toggle('hidden', !unread);
  }
}

async function loadApplications() {
  if (!state.user) return;
  try {
    state.applications = itemsOf(await api('/api/applications')); // GET /api/applications
  } catch (e) { state.applications = []; }
  renderSeekerApplications();
  renderEmployerApplications();
  // A landlord has neither a sent list nor a received list, so both
  // wraps stay hidden — show the one-line empty state instead.
  const emptyAll = $('#appsEmptyAll');
  if (emptyAll) {
    const anyWrap = ($('#appsMineWrap') && !$('#appsMineWrap').classList.contains('hidden')) ||
      ($('#appsReceivedWrap') && !$('#appsReceivedWrap').classList.contains('hidden'));
    emptyAll.classList.toggle('hidden', anyWrap || (state.applications || []).length > 0);
  }
  updateMsgSubTabCounts();
}

/** Seeker's applications — in the Messages tab, in a clear
    APPLICATIONS section. Compact rows (a young developer: "the application box
    is too big… only shows what you applied for and the status of
    approval"): each row shows just the job title, when it was sent
    and a status pill (PENDING amber / ACCEPTED green / DENIED red).
    Tapping a row opens it like a chat — what you wrote, edit, delete
    and message the employer all live inside that view, so the list
    itself stays one short line per application. */
function renderSeekerApplications() {
  const wrap = $('#appsMineWrap');
  const list = $('#appsMineList');
  if (!wrap || !list) return;
  const isSeeker = state.user && state.user.role === 'seeker';
  wrap.classList.toggle('hidden', !isSeeker);
  if (!isSeeker) return;
  const mine = state.applications.filter(a => String(a.seeker_id || a.seekerId) === String(state.user.id));
  if (!mine.length) { list.innerHTML = '<div class="empty-state"><p><strong>' + esc(t('myAppsEmpty')) + '</strong></p></div>'; return; }
  list.innerHTML = '';
  mine.forEach(a => {
    const status = (a.status || 'pending').toLowerCase();
    const row = document.createElement('div');
    row.className = 'app-row app-compact';
    const head = document.createElement('button');
    head.type = 'button'; head.className = 'app-row-head'; head.setAttribute('aria-expanded', 'false');
    head.innerHTML =
      '<span class="app-row-title">' + esc(a.job_title || a.jobTitle || ('Job #' + esc(a.job_id || a.jobId || ''))) + '</span>' +
      (a.created_at ? '<span class="app-row-meta">' + esc(timeAgo(a.created_at)) + '</span>' : '') +
      ' <span class="badge badge-' + esc(status) + '">' + esc(statusLabel(status)) + '</span>' +
      '<span class="app-row-chev" aria-hidden="true">›</span>';
    head.addEventListener('click', () => openApplication(a, 'mine'));
    row.appendChild(head);
    list.appendChild(row);
  });
}

/** Applications received — in the Messages tab, in the same clear
    APPLICATIONS section. Compact rows, like the seeker's: each row
    shows just the applicant, the job and a status pill (PENDING amber
    / ACCEPTED green / DENIED red). Tapping a row opens it like a
    chat — applicant city, ID badge, rating, bio, what they wrote,
    Accept / Reject, Message, View full profile and the rating form
    all live inside that view, so the list stays one short line. */
function renderEmployerApplications() {
  const wrap = $('#appsReceivedWrap');
  const list = $('#appsReceivedList');
  if (!wrap || !list) return;
  const isEmployer = state.user && state.user.role === 'employer';
  wrap.classList.toggle('hidden', !isEmployer);
  if (!isEmployer) return;
  const received = state.applications.filter(a => String(a.employer_id) === String(state.user.id));
  if (!received.length) { list.innerHTML = '<div class="empty-state"><p><strong>' + esc(t('appsEmpty')) + '</strong></p></div>'; return; }
  list.innerHTML = '';
  received.forEach(a => {
    const status = (a.status || 'pending').toLowerCase();
    const row = document.createElement('div');
    row.className = 'app-row app-compact';
    const head = document.createElement('button');
    head.type = 'button'; head.className = 'app-row-head'; head.setAttribute('aria-expanded', 'false');
    head.innerHTML =
      avatarHtml(a.seeker_name, a.seeker_avatar_url, 'avatar-sm') +
      '<span class="app-row-title">' + esc(a.seeker_name || a.applicant_name || 'Applicant') + ' · ' + esc(a.job_title || '') + '</span>' +
      (a.created_at ? '<span class="app-row-meta">' + esc(timeAgo(a.created_at)) + '</span>' : '') +
      ' <span class="badge badge-' + esc(status) + '">' + esc(statusLabel(status)) + '</span>' +
      '<span class="app-row-chev" aria-hidden="true">›</span>';
    head.addEventListener('click', () => openApplication(a, 'received'));
    row.appendChild(head);
    list.appendChild(row);
  });
}

/** An application opened like a chat (a young developer: "Application can be
    like a chat… when you tap it like enters and shows what you wrote
    in your application where you can edit and delete and do stuffs
    inside"). The compact list stays one short line per application;
    everything else lives in this view:
    - seeker (own application): what you wrote as a chat bubble,
      Edit (while pending), Withdraw/Delete, Message the employer.
    - employer (received): applicant city, ID badge, rating, bio,
      what they wrote, Accept / Reject, Message, View full profile,
      and the 1–5 star rating form once accepted. */
function openApplication(a, kind) {
  const status = (a.status || 'pending').toLowerCase();
  const isMine = kind === 'mine';
  const otherName = isMine ? (a.employer_name || 'Employer') : (a.seeker_name || a.applicant_name || 'Applicant');
  const otherAvatar = isMine ? null : a.seeker_avatar_url;
  const otherId = isMine ? a.employer_id : a.seeker_id;
  $('#conversationsView').classList.add('hidden');
  $('#threadView').classList.add('hidden');
  $('#appDetailView').classList.remove('hidden');
  const avEl = $('#appDetailAvatar');
  if (avEl) avEl.innerHTML = avatarHtml(otherName, otherAvatar, 'avatar-md');
  $('#appDetailTitle').textContent = (a.job_title || '').toUpperCase();
  const subEl = $('#appDetailSub');
  if (subEl) subEl.textContent = (isMine ? otherName : (a.seeker_city || '')) + (a.created_at ? ' · ' + timeAgo(a.created_at) : '');
  const statusEl = $('#appDetailStatus');
  if (statusEl) statusEl.innerHTML = '<span class="badge badge-' + esc(status) + '">' + esc(statusLabel(status)) + '</span>';
  const body = $('#appDetailBody');
  body.innerHTML = '';
  // What was written — shown as a chat bubble, like a message.
  const label = document.createElement('p');
  label.className = 'app-detail-label';
  label.textContent = t('appYourMessage');
  body.appendChild(label);
  const thread = document.createElement('div');
  thread.className = 'thread';
  const bubble = document.createElement('div');
  bubble.className = 'bubble mine';
  bubble.innerHTML = '<p>' + esc(a.message || '') + '</p>' +
    (a.created_at ? '<p class="bubble-time">' + esc(timeAgo(a.created_at)) + '</p>' : '');
  thread.appendChild(bubble);
  body.appendChild(thread);
  // Seeker: the status note under their own message.
  if (isMine) {
    const note = document.createElement('p');
    note.className = 'dim';
    note.textContent = t('applied') + (status === 'accepted' ? t('acceptedNote') : status === 'rejected' ? t('rejectedNote') : t('waitingNote'));
    body.appendChild(note);
  }
  // Employer: applicant city, ID badge, rating and bio.
  if (!isMine) {
    const avg = a.seeker_rating_avg != null ? Number(a.seeker_rating_avg) : null;
    const info = document.createElement('p');
    info.className = 'dim';
    info.innerHTML = esc(a.seeker_city || '') +
      (a.seeker_has_id_card ? ' · <span class="id-badge">' + esc(t('verifiedId')) + '</span>' : '') +
      (avg ? ' · ' + starsHtml(avg) : '');
    body.appendChild(info);
    if (a.seeker_bio) {
      const bio = document.createElement('p');
      bio.textContent = a.seeker_bio;
      body.appendChild(bio);
    }
  }
  const actions = document.createElement('div');
  actions.className = 'row-actions';
  body.appendChild(actions);
  const mkBtn = (labelText, cls, fn) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn ' + cls; b.textContent = labelText;
    b.addEventListener('click', fn);
    actions.appendChild(b);
    return b;
  };
  if (isMine) {
    // Edit what you wrote — only while the employer has not decided.
    if (status === 'pending') {
      mkBtn(t('editBtn'), 'btn-outline', () => {
        const form = document.createElement('form');
        form.className = 'form app-edit-form';
        form.innerHTML =
          '<label><textarea name="message" rows="3">' + esc(a.message || '') + '</textarea></label>' +
          '<p class="dim">' + esc(t('appEditNote')) + '</p>' +
          '<div class="row-actions"><button class="btn btn-primary" type="submit">' + esc(t('saveChanges')) + '</button>' +
          '<button class="btn btn-outline" type="button" data-cancel>' + esc(t('cancel')) + '</button></div>' +
          '<p class="form-msg"></p>';
        form.querySelector('[data-cancel]').addEventListener('click', () => { form.remove(); });
        form.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const msgEl = form.querySelector('.form-msg');
          try {
            const updated = await api('/api/applications/' + encodeURIComponent(a.id), { method: 'PATCH', body: { message: formValue(form, 'message') } });
            a.message = updated.message;
            toast(t('appEdited'));
            await loadApplications();
            openApplication(a, 'mine');
          } catch (e) {
            msgEl.textContent = t('appEditFail') + e.message;
            msgEl.className = 'form-msg error';
          }
        });
        body.appendChild(form);
        form.querySelector('textarea').focus();
      });
    }
    // Withdraw / delete your own application, from inside the chat.
    mkBtn(t('withdraw'), 'btn-danger', async () => {
      if (!window.confirm(t('withdrawConfirm'))) return;
      try {
        await api('/api/applications/' + encodeURIComponent(a.id), { method: 'DELETE' });
        toast(t('withdrawn'));
        closeAppDetail();
        await loadApplications();
      } catch (e) { toast(t('withdrawFail') + e.message); }
    });
    mkBtn(t('sendMessage'), 'btn-primary', () => openThread(otherId, otherName, otherAvatar));
  } else {
    if (status === 'pending') {
      mkBtn(t('acceptBtn'), 'btn-primary', async () => {
        try {
          await api('/api/applications/' + encodeURIComponent(a.id) + '/status', { method: 'PATCH', body: { status: 'accepted' } });
          toast(t('appAccepted'));
          closeAppDetail();
          await loadApplications();
        } catch (e) { toast(t('appUpdateFail') + e.message); }
      });
      mkBtn(t('rejectBtn'), 'btn-outline', async () => {
        try {
          await api('/api/applications/' + encodeURIComponent(a.id) + '/status', { method: 'PATCH', body: { status: 'rejected' } });
          toast(t('appRejected'));
          closeAppDetail();
          await loadApplications();
        } catch (e) { toast(t('appUpdateFail') + e.message); }
      });
    }
    mkBtn(t('sendMessage'), 'btn-outline', () => openThread(otherId, otherName, otherAvatar));
    mkBtn(t('viewProfile'), 'btn-outline', () => openUserProfile(otherId));
    // Rating form once accepted — the employer rates the worker.
    if (status === 'accepted') {
      const form = document.createElement('form');
      form.className = 'form rate-inline';
      form.innerHTML =
        '<label> ' + t('rateWorker') + ' ' + starPickerHtml(5) + '</label>' +
        '<label>' + t('comment') + ' <input type="text" name="comment"></label>' +
        '<button class="btn btn-primary" type="submit">' + t('sendRating') + '</button>' +
        '<p class="form-msg"></p>';
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const msgEl = form.querySelector('.form-msg');
        try {
          await api('/api/ratings', {
            method: 'POST',
            body: { applicationId: a.id, stars: Number(formValue(form, 'stars')), comment: formValue(form, 'comment') },
          });
          msgEl.textContent = t('ratingThanks');
          msgEl.className = 'form-msg ok';
        } catch (e) {
          msgEl.textContent = t('ratingFail') + e.message;
          msgEl.className = 'form-msg error';
        }
      });
      body.appendChild(form);
    }
  }
  const msg = document.createElement('p');
  msg.className = 'form-msg';
  body.appendChild(msg);
}

/** Back from an application chat to the Messages list. */
function closeAppDetail() {
  $('#appDetailView').classList.add('hidden');
  $('#conversationsView').classList.remove('hidden');
  setMsgSubTab('applications'); // an application chat lives under APPLICATIONS
}

/* ---------- profile tab ---------- */

/** Social-profile header (own Profile tab and public profile view):
    wide cover banner (photo, or a default gradient when none is set),
    big round photo overlapping the banner, name + verified tick,
    @handle, role badge, city · member since, a stats row with real
    counts only — employers/landlords: listings · applications ·
    rating · reviews; seekers do not post, so theirs is only
    applications · rating · reviews, no posts/listings count — bio and
    skills chips. Instagram / TikTok style, original to HomeWork237. */
function profileHandle(p) {
  // The real username when the account has one; older accounts
  // without one keep the name-derived handle until they pick one.
  if (p.username) return '@' + String(p.username).toLowerCase();
  const h = (p.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  return '@' + (h || 'user');
}
function profileHeaderHtml(p, opts) {
  const o = opts || {};
  const memberSince = p.created_at ? new Date(p.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const skills = (p.skills || '').split(',').map(s => s.trim()).filter(Boolean);
  const posts = (Number(p.jobs_posted || 0) + Number(p.houses_posted || 0));
  const avg = p.rating_avg != null ? Number(p.rating_avg) : null;
  const reviews = p.rating_count != null ? Number(p.rating_count) : 0;
  const apps = p.applications != null ? Number(p.applications) : null;
  const role = (p.role || 'seeker').toLowerCase();
  return '<div class="profile-social">' +
    '<div class="profile-banner">' +
      (p.banner_url ? '<img src="' + esc(p.banner_url) + '" alt="">'
        : p.avatar_url ? '<img class="profile-banner-blur" src="' + esc(p.avatar_url) + '" alt="" aria-hidden="true">'
        : '<div class="profile-banner-default" aria-hidden="true"></div>') +
      // EDIT is right on the header, top-right of the banner, so it is
      // visible the moment the profile opens — no scrolling down to
      // find the EDIT PROFILE button below. Public profiles (o.editable
      // false) never get it.
      (o.editable ? '<button type="button" class="profile-header-edit-btn" data-action="edit-profile" aria-label="' + esc(t('editProfileBtn')) + '">' + iconSvg('pencil') + ' <span>' + esc(t('editProfileBtn')) + '</span></button>' : '') +
      (o.editable ? '<button type="button" class="banner-edit-btn" data-action="edit-banner" aria-label="' + esc(t('changeBanner')) + '" title="' + esc(t('changeBanner')) + '">' + iconSvg('pencil') + '</button>' : '') +
    '</div>' +
    '<div class="profile-identity">' +
      // Your own avatar is a button: tap it and a small sheet pops up
      // at once — change photo / change banner / remove photo / edit
      // profile — instead of hunting for the edit form below. The
      // little camera badge on the photo is the visible sign it can
      // be tapped. Visitors never get the button, just the photo.
      (o.editable
        ? '<button type="button" class="avatar-edit-btn" data-action="edit-avatar" aria-label="' + esc(t('changePhoto')) + '" title="' + esc(t('changePhoto')) + '">' + avatarHtml(p.name, p.avatar_url, 'avatar-xl') + '<span class="avatar-edit-badge" aria-hidden="true">' + iconSvg('camera') + '</span></button>'
        : avatarHtml(p.name, p.avatar_url, 'avatar-xl')) +
      '<div class="profile-name-block">' +
        '<h3>' + esc((p.name || '').toUpperCase()) +
          (p.has_id_card ? ' <span class="verified-tick" title="' + esc(t('verifiedId')) + '">✓</span>' : '') +
        '</h3>' +
        '<p class="profile-handle">' + esc(profileHandle(p)) + '</p>' +
        '<p><span class="role-badge role-' + esc(role) + '">' + esc((p.role || 'seeker').toUpperCase()) + '</span> ' +
          esc(p.city || 'Douala') +
          (memberSince ? ' · ' + esc(t('memberSince', { date: memberSince })) : '') + '</p>' +
      '</div>' +
    '</div>' +
    '<div class="profile-stats">' +
      (role !== 'seeker' ? '<span><strong>' + esc(posts) + '</strong> ' + esc(t('posts')) + '</span>' : '') +
      (apps !== null ? '<span><strong>' + esc(apps) + '</strong> ' + esc(t('applications')) + '</span>' : '') +
      '<span>' + (avg ? starsHtml(avg) : '<strong>—</strong>') + ' ' + esc(t('rating')) + '</span>' +
      '<span><strong>' + esc(reviews) + '</strong> ' + esc(t('reviews')) + '</span>' +
    '</div>' +
    // Contact details are shown on EVERY profile — own and public — by
    // the founder's decision (2026-12-10): phone and email are public so
    // people can reach each other (tap to call / tap to email). The ID
    // card number is never shown — only the blue verified tick, which
    // appears when the person has provided an ID number.
    ((p.email || p.phone) ? '<p class="profile-contact">' +
      (p.email ? '<a href="mailto:' + esc(p.email) + '">' + iconSvg('mail') + ' ' + esc(p.email) + '</a>' : '') +
      (p.phone ? (p.email ? '<br>' : '') + '<a href="tel:' + esc(String(p.phone).replace(/[^+0-9]/g, '')) + '">' + iconSvg('phone') + ' ' + esc(p.phone) + '</a>' : '') +
    '</p>' : '') +
    (p.has_id_card ? '<p><span class="id-badge">' + esc(t('verifiedId')) + '</span> <span class="dim">' + esc(t('idBadgeNote')) + '</span></p>' : '<p class="dim">' + esc(t('idNotVerified')) + '</p>') +
    ((p.rating_count === 0) ? '<p class="caution">' + esc(t('newAccountWarn')) + '</p>' : '') +
    (skills.length ? '<p class="skills">' + skills.map(s => '<span class="skill-chip">' + esc(s) + '</span>').join(' ') + '</p>' : '') +
    (p.bio ? '<p>' + esc(p.bio) + '</p>' : '<p class="dim">' + esc(t('noBio')) + '</p>') +
  '</div>';
}

/** Photo grid of a person's listings (jobs + houses), like a creator's
    grid of posts. Tap a tile to open the listing. */
function profileGridHtml(listings) {
  const items = Array.isArray(listings) ? listings : [];
  if (!items.length) return '<p class="dim">' + esc(t('noListings')) + '</p>';
  return '<h3>' + esc(t('theirListings')) + '</h3><div class="profile-grid">' + items.map(it => {
    const photo = it.photo_url || '';
    const amount = it.type === 'house' ? it.price_amount : it.pay_amount;
    const period = it.type === 'house' ? it.price_period : it.pay_period;
    return '<button type="button" class="profile-grid-item" data-type="' + esc(it.type || 'job') + '" data-id="' + esc(it.id) + '">' +
      (photo ? '<img src="' + esc(photo) + '" alt="" loading="lazy">' : '<span class="profile-grid-initial">' + esc((it.title || '?')[0].toUpperCase()) + '</span>') +
      '<span class="profile-grid-info"><strong>' + esc(it.title || '') + '</strong><span>' + esc(fcfa(amount)) + (period ? ' / ' + esc(period) : '') + ' · ' + esc(it.status ? statusLabel(it.status) : '') + '</span></span>' +
      '</button>';
  }).join('') + '</div>';
}

/** Star ratings, out of 5.
    starsHtml(avg) renders the average as filled / half / empty stars:
    4.2 -> ★★★★☆, 4.5 -> four full stars and one half-gold star. The
    display is stars ONLY, in gold — no numbers, no "4.2 / 5", no count
    of ratings. Everybody understands stars. The average itself is the
    mean of every star rating the profile ever received, to one decimal,
    computed behind the scenes (server rounds rating_avg to 1 decimal). */
function starsHtml(value) {
  const v = Math.max(0, Math.min(5, Number(value) || 0));
  const rounded = Math.round(v * 2) / 2;
  let out = '';
  for (let i = 1; i <= 5; i++) {
    if (rounded >= i) out += '<span class="star-full">★</span>';
    else if (rounded >= i - 0.5) out += '<span class="star-half" aria-hidden="true">★</span>';
    else out += '<span class="star-empty">☆</span>';
  }
  return '<span class="rating-stars" role="img" aria-label="' + esc(t('rating')) + '">' + out + '</span>';
}
function avgStarsHtml(avg, count) {
  return starsHtml(Number(avg));
}

/** Tap-to-rate star picker: 5 star buttons + a hidden input named
    "stars". Tapping a star fills it and every star before it; the form
    still submits the number, exactly as the old dropdown did. One
    delegated listener (registered once below) serves every picker, since
    the rating forms are built dynamically. */
function starPickerHtml(selected) {
  const sel = Math.max(1, Math.min(5, Number(selected) || 5));
  let buttons = '';
  for (let i = 1; i <= 5; i++) {
    buttons += '<button type="button" class="star-pick' + (i <= sel ? ' on' : '') + '" data-stars="' + i + '" aria-label="' + i + ' / 5" aria-pressed="' + (i === sel) + '">★</button>';
  }
  return '<span class="star-picker" role="radiogroup" aria-label="' + esc(t('stars')) + '">' + buttons + '</span>' +
    '<input type="hidden" name="stars" value="' + sel + '">';
}
document.addEventListener('click', (ev) => {
  const btn = ev.target.closest ? ev.target.closest('.star-picker .star-pick') : null;
  if (!btn) return;
  const picker = btn.closest('.star-picker');
  const val = Number(btn.dataset.stars) || 1;
  picker.querySelectorAll('.star-pick').forEach(b => {
    const on = Number(b.dataset.stars) <= val;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(Number(b.dataset.stars) === val));
  });
  const hidden = picker.parentElement ? picker.parentElement.querySelector('input[name="stars"]') : null;
  if (hidden) hidden.value = String(val);
});

/** Ratings & reviews HTML, from GET /api/profile/:id fields. */
function ratingsHtml(profile) {
  const ratings = profile.reviews || profile.ratings || [];
  const avg = profile.rating_avg != null ? Number(profile.rating_avg)
    : (ratings.length ? ratings.reduce((s, r) => s + Number(r.stars || r.rating || 0), 0) / ratings.length : null);
  const count = profile.rating_count != null ? profile.rating_count : ratings.length;
  let html = avg
    ? '<p>' + avgStarsHtml(avg, count) + '</p>'
    : '<p class="dim">' + esc(t('noRatingsYet')) + '</p>';
  html += ratings.slice(0, 5).map(r =>
    '<div class="review">' + starsHtml(Number(r.stars || r.rating || 0)) + ' ' +
    (r.job_title ? '<strong>' + esc(r.job_title) + '</strong> — ' : '') + esc(r.comment || '') +
    '<br><span class="dim">' + esc(t('ratedBy', { name: r.rater_name || r.raterName || 'someone' })) + '</span></div>'
  ).join('');
  return html;
}

async function loadProfileTab() {
  if (!state.user) return;
  $('#pfName').value = state.user.name || '';
  $('#pfUsername').value = state.user.username || '';
  $('#pfPhone').value = state.user.phone || '';
  $('#pfCity').value = state.user.city || 'Douala';
  $('#pfSkills').value = state.user.skills || '';
  $('#pfBio').value = state.user.bio || '';
  $('#pfIdCard').checked = !!state.user.has_id_card;
  const idNumEl = $('#pfIdNumber');
  if (idNumEl) idNumEl.value = '';
  const idFile = $('#idOnFile');
  if (idFile) idFile.textContent = state.user.id_card_last4 ? t('idOnFile', { last4: state.user.id_card_last4 }) : '';
  $('#avatarPreviewWrap').innerHTML = avatarHtml(state.user.name, state.user.avatar_url, 'avatar-lg');
  const bannerPrev = $('#bannerPreviewWrap');
  if (bannerPrev) bannerPrev.innerHTML = state.user.banner_url
    ? '<img class="profile-banner-preview" src="' + esc(state.user.banner_url) + '" alt="">'
    : state.user.avatar_url
      ? '<img class="profile-banner-preview profile-banner-blur" src="' + esc(state.user.avatar_url) + '" alt="">'
      : '<div class="profile-banner-default profile-banner-preview" aria-hidden="true"></div>';
  renderFeedSavedOnly();
  // My full profile incl. ratings/reviews — GET /api/profile/:id.
  const card = $('#profileCard');
  try {
    const profile = await api('/api/profile/' + encodeURIComponent(state.user.id));
    const p = profile.user || profile;
    const full = Object.assign({}, p, {
      name: p.name || state.user.name, username: profile.username || p.username || state.user.username, role: p.role || state.user.role,
      city: p.city || state.user.city, email: state.user.email, phone: state.user.phone,
      avatar_url: profile.avatar_url || p.avatar_url || state.user.avatar_url,
      banner_url: profile.banner_url || p.banner_url || state.user.banner_url,
      applications: profile.applications != null ? profile.applications : p.applications,
      skills: profile.skills || p.skills || state.user.skills,
      has_id_card: profile.has_id_card || p.has_id_card || state.user.has_id_card,
      bio: profile.bio || p.bio || state.user.bio,
      created_at: profile.created_at || p.created_at || state.user.created_at,
    });
    card.innerHTML = profileHeaderHtml(full, { showContact: true, editable: true }) +
      '<p class="dim">' + esc(t('contactPublic')) + '</p>';
    // No username yet (account created before usernames existed, or a
    // social sign-in): say so right on the profile, with a button that
    // opens Edit Profile at the username box — picking one is how the
    // account signs in with a username next time.
    if (!state.user.username) {
      card.insertAdjacentHTML('afterbegin',
        '<div class="username-prompt"><p>' + esc(t('pickUsernameLead')) + '</p>' +
        '<button type="button" class="btn btn-primary" data-action="pick-username">' + esc(t('pickUsername')) + '</button></div>');
    }
    const nudge = profileNudgeHtml();
    if (nudge) card.insertAdjacentHTML('afterbegin', nudge);
    // The listings grid lives in its own wrap below the header, so the
    // POSTS / REVIEWS / SAVED segments can switch what shows under it.
    const postsWrap = $('#profilePostsWrap');
    if (postsWrap) {
      // A seeker does not post, so a seeker profile has NO posts section
      // at all — no grid, no tab, nothing showing his posts. Employers
      // and landlords keep their listings grid.
      if ((full.role || '').toLowerCase() === 'seeker') postsWrap.innerHTML = '';
      else { postsWrap.innerHTML = profileGridHtml(profile.listings); wireProfileGrid(postsWrap, full); }
    }
    $('#profileRatings').innerHTML = ratingsHtml(profile);
    applyProfileSegment();
    updateProfileEditToggle();
  } catch (e) {
    card.innerHTML = profileHeaderHtml(state.user, { showContact: true, editable: true }) +
      '<p class="dim">' + esc(t('ratingsLoadFail')) + esc(e.message) + '</p>';
    const postsWrap = $('#profilePostsWrap');
    if (postsWrap) postsWrap.innerHTML = '';
    $('#profileRatings').innerHTML = '<p class="dim">' + esc(t('ratingsFail')) + '</p>';
    applyProfileSegment();
    updateProfileEditToggle();
  }
}

/** Profile segments — POSTS / REVIEWS / SAVED switch what shows below
    the profile header (the header itself always stays visible).
    A seeker does not post, so a seeker profile has NO posts section:
    the POSTS tab is hidden for seekers and the profile opens on
    REVIEWS instead — the seeker sees only applications, reviews and
    rating (gold stars, no numbers). Employers and landlords keep POSTS. */
function applyProfileSegment() {
  const isSeeker = state.user && (state.user.role || '').toLowerCase() === 'seeker';
  let seg = state.profileSegment || 'posts';
  if (isSeeker && seg === 'posts') { seg = 'reviews'; state.profileSegment = 'reviews'; }
  $$('.profile-seg').forEach(b => {
    const isPostsBtn = b.dataset.profileSeg === 'posts';
    b.classList.toggle('hidden', isSeeker && isPostsBtn);
    b.classList.toggle('active', b.dataset.profileSeg === seg);
  });
  const posts = $('#profilePostsWrap'), rev = $('#profileRatingsWrap'), sav = $('#profileSavedWrap');
  if (posts) posts.classList.toggle('hidden', isSeeker || seg !== 'posts');
  if (rev) rev.classList.toggle('hidden', seg !== 'reviews');
  if (sav) sav.classList.toggle('hidden', seg !== 'saved');
}

/** The EDIT PROFILE button reads EDIT when the form is folded away and
    HIDE when it is open. (It has no data-i18n, so applyI18n cannot
    fight it — this helper is the single place that sets its label.) */
function updateProfileEditToggle() {
  const btn = $('#profileEditToggle'), form = $('#profileForm');
  if (!btn || !form) return;
  btn.innerHTML = form.classList.contains('hidden') ? iconSvg('pencil') + ' <span>' + esc(t('editProfileBtn')) + '</span>' : esc(t('hideEditForm'));
}

/** Menu tab mini-profile: your photo, name and role, with a shortcut
    back to the full Profile tab. */
function fillMenuProfile() {
  if (!state.user) return;
  const av = $('#menuProfileAvatar');
  if (av) av.innerHTML = avatarHtml(state.user.name, state.user.avatar_url, 'avatar-md');
  const n = $('#menuProfileName');
  if (n) n.textContent = (state.user.name || '').toUpperCase();
  const r = $('#menuProfileRole');
  if (r) r.textContent = (state.user.role || 'seeker').toUpperCase() + ' · ' + (state.user.city || 'Douala');
}

/** Unread-message badge on the bottom tab bar (the same count shown in
    the Messages list). Hidden when there is nothing unread. */
function updateTabMsgBadge() {
  const badge = $('#tabMsgBadge');
  if (!badge || !state.user) return;
  const unread = (state.messages || []).filter(m =>
    String(m.receiver_id || m.receiverId) === String(state.user.id) &&
    String(m.sender_id || m.senderId) !== String(state.user.id) && !m.read_at).length;
  badge.textContent = unread > 9 ? '9+' : String(unread);
  badge.classList.toggle('hidden', !unread);
  updateMsgSubTabCounts(); // the MESSAGES pill shows the same unread count
}

/** Public profile overlay — opened from a listing or an application. */
let userProfileReturn = 'app';
async function openUserProfile(userId, returnTo) {
  userProfileReturn = returnTo || (state.currentListing ? 'detail' : 'app');
  const card = $('#userProfileCard');
  const ratingsEl = $('#userProfileRatings');
  card.innerHTML = '<p class="dim">' + esc(t('loadingProfile')) + '</p>';
  ratingsEl.innerHTML = '';
  showView('userprofile');
  try {
    const profile = await api('/api/profile/' + encodeURIComponent(userId));
    const isSeekerProfile = (profile.role || (profile.user && profile.user.role) || '').toLowerCase() === 'seeker';
    card.innerHTML = profileHeaderHtml(profile, { showContact: true }) +
      (isSeekerProfile ? '' : profileGridHtml(profile.listings));
    if (!isSeekerProfile) wireProfileGrid(card, profile);
    ratingsEl.innerHTML = '<h3>' + esc(t('ratingsReviews')) + '</h3>' + ratingsHtml(profile);
  } catch (e) {
    card.innerHTML = '<p class="dim">' + esc(t('profileLoadFail2')) + esc(e.message) + '</p>';
  }
}

/** Tap a tile in a profile grid to open that listing. */
function wireProfileGrid(scope, profile) {
  const items = Array.isArray(profile.listings) ? profile.listings : [];
  $$('.profile-grid-item', scope).forEach(tile => {
    tile.addEventListener('click', () => {
      const found = items.find((x) => String(x.id) === String(tile.dataset.id));
      if (found) openDetail(found.type || tile.dataset.type || 'job', found);
    });
  });
}

/* ---------- notifications / saved searches / map ---------- */

/* Notifications polling + browser alerts.
   The bell/badge only updated when the user opened Menu — a new message
   sat invisible while they were on another tab. Notifications now
   re-check every 30 s while logged in (never while the page is hidden,
   never overlapping), so the badge updates by itself. A notification
   that arrives during a poll also shows as a browser pop-up, but only
   when the user turned phone alerts on AND granted browser permission —
   a plain website cannot wake a phone when the site is closed; that
   real push needs the mobile app later, and the settings text says so. */
let notifPollTimer = null;
function startNotifPolling() {
  if (notifPollTimer) return;
  notifPollTimer = setInterval(() => {
    if (!state.user || document.hidden) return;
    loadNotifications();
  }, 30000);
}
function stopNotifPolling() {
  if (notifPollTimer) { clearInterval(notifPollTimer); notifPollTimer = null; }
}
function showBrowserNotif(n) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    if (!state.notifSettings || state.notifSettings.browser !== true) return;
    new Notification(n.title || 'HomeWork237', { body: n.body || '', tag: 'hw237-' + n.id });
  } catch (_) { /* a blocked pop-up must never break the page */ }
}

async function loadNotifications() {
  if (!state.user) return;
  try {
    const data = await api('/api/notifications');
    const fresh = itemsOf(data);
    // Anything unread that was not there on the last check is new:
    // pop it up in the browser (if the user turned phone alerts on)
    // and show a small in-app toast for a new message.
    fresh.forEach(n => {
      if (!n.is_read && !state.notifSeenIds.has(n.id)) {
        if (state.notifSeenIds.size) {
          showBrowserNotif(n);
          if (n.kind === 'message') toast(n.title + (n.body ? ' — ' + n.body : ''));
        }
        state.notifSeenIds.add(n.id);
      }
    });
    state.notifications = fresh;
    state.unreadNotif = data.unread || 0;
  } catch (e) { state.notifications = []; state.unreadNotif = 0; }
  const badge = $('#notifBadge');
  badge.textContent = state.unreadNotif;
  badge.classList.toggle('hidden', !state.unreadNotif);
  const list = $('#notifList');
  if (!list) return;
  if (!state.notifications.length) { list.innerHTML = '<div class="empty-state"><p><strong>' + esc(t('noNotifs')) + '</strong></p><p>' + esc(t('noNotifsSub')) + '</p></div>'; return; }
  list.innerHTML = '';
  state.notifications.slice(0, 20).forEach(n => {
    const row = document.createElement('div');
    row.className = 'notif-row' + (n.is_read ? '' : ' unread');
    row.innerHTML = '<strong>' + esc(n.title || '') + '</strong><p class="dim">' + esc(n.body || '') + ' · ' + esc(timeAgo(n.created_at)) + '</p>';
    row.addEventListener('click', async () => {
      try { await api('/api/notifications/' + encodeURIComponent(n.id) + '/read', { method: 'PATCH' }); } catch (_) {}
      await loadNotifications();
      if (n.kind === 'message') { showTab('messages'); }
    });
    list.appendChild(row);
  });
}

/** Notification settings (Menu): which kinds of alerts the user wants.
    Each switch saves straight to the server, so it follows the account
    to another phone; the server checks these before creating any
    notification, so "off" really means off. */
async function loadNotifSettings() {
  if (!state.user) return;
  try {
    const d = await api('/api/notification-settings');
    state.notifSettings = d;
    const map = { notifSetMessages: 'messages', notifSetListings: 'new_listings', notifSetApplications: 'applications', notifSetSaved: 'saved_searches' };
    Object.keys(map).forEach(id => { const el = document.getElementById(id); if (el) el.checked = d[map[id]] !== false; });
    updateNotifBrowserStatus();
  } catch (e) { /* settings stay at their defaults on screen */ }
}
function updateNotifBrowserStatus() {
  const st = $('#notifBrowserStatus');
  if (!st) return;
  const granted = ('Notification' in window) && Notification.permission === 'granted';
  const on = state.notifSettings && state.notifSettings.browser === true && granted;
  st.textContent = t(on ? 'notifBrowserOn' : 'notifBrowserOff');
  const btn = $('#notifBrowserBtn');
  if (btn) btn.textContent = t('notifBrowserBtn');
}
async function saveNotifSettings(patch) {
  const msg = $('#notifSettingsMsg');
  try {
    const d = await api('/api/notification-settings', { method: 'PATCH', body: patch });
    state.notifSettings = d;
    if (msg) msg.textContent = t('notifSaved');
  } catch (e) {
    if (msg) msg.textContent = t('notifSaveFail') + e.message;
    await loadNotifSettings(); // put the switches back to the saved state
  }
}
async function enableBrowserNotifs() {
  const msg = $('#notifSettingsMsg');
  if (!('Notification' in window)) { if (msg) msg.textContent = t('notifBrowserUnsupported'); return; }
  try {
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      await saveNotifSettings({ browser: true });
      updateNotifBrowserStatus();
      if (msg) msg.textContent = t('notifBrowserGranted');
    } else {
      await saveNotifSettings({ browser: false });
      updateNotifBrowserStatus();
      if (msg) msg.textContent = t('notifBrowserDenied');
    }
  } catch (e) { if (msg) msg.textContent = t('notifBrowserDenied'); }
}

async function loadSavedSearches() {
  if (!state.user || state.user.role !== 'seeker') return;
  try { state.savedSearches = itemsOf(await api('/api/saved-searches')); } catch (e) { state.savedSearches = []; }
  const wrap = $('#savedSearchesWrap');
  const list = $('#savedSearchesList');
  if (!wrap || !list) return;
  wrap.classList.toggle('hidden', !state.savedSearches.length);
  list.innerHTML = '';
  state.savedSearches.forEach(sv => {
    const row = document.createElement('div');
    row.className = 'saved-search-row';
    row.innerHTML = '<strong>' + esc(sv.query || sv.city || t('searchWord')) + '</strong>' +
      '<span class="dim"> · ' + esc(sv.city || t('anyCity')) + (sv.max_price ? ' · ' + esc(t('upTo')) + ' ' + esc(Number(sv.max_price).toLocaleString('en-US')) + ' FCFA' : '') + ' · ' + esc(sv.match_count || 0) + ' ' + esc(t('matchNow')) + '</span> ';
    const run = document.createElement('button'); run.type = 'button'; run.className = 'btn btn-outline'; run.textContent = t('runBtn');
    run.addEventListener('click', () => { state.feedQuery = sv.query || ''; const inp = $('#searchInput'); if (inp) inp.value = state.feedQuery; loadFeed(); window.scrollTo({ top: 0 }); });
    const del = document.createElement('button'); del.type = 'button'; del.className = 'btn btn-danger'; del.textContent = t('deleteBtn');
    del.addEventListener('click', async () => { try { await api('/api/saved-searches/' + encodeURIComponent(sv.id), { method: 'DELETE' }); await loadSavedSearches(); } catch (e) { toast(t('deleteFail') + e.message); } });
    row.appendChild(run); row.appendChild(del);
    list.appendChild(row);
  });
}

function renderMapView() {
  const box = $('#mapView');
  if (!box) return;
  box.classList.toggle('hidden', !state.mapMode);
  if (!state.mapMode) return;
  // Map view = listings grouped by the place already stored on each
  // listing (city / quarter). No GPS coordinates are stored or invented.
  const all = [...state.jobs.map(j => ({ ...j, _t: 'job' })), ...state.houses.map(h => ({ ...h, _t: 'house' }))];
  if (!all.length) { box.innerHTML = '<div class="empty-state"><p><strong>' + esc(t('mapEmpty')) + '</strong></p><p>' + esc(t('mapEmptySub')) + '</p></div>'; return; }
  const groups = {};
  all.forEach(it => { const k = [it.location, it.city].filter(Boolean).join(', ') || 'Douala'; (groups[k] = groups[k] || []).push(it); });
  box.innerHTML = '<h3>' + esc(t('mapGrouped')) + ' <span class="helper-tag">' + esc(t('mapTag')) + '</span></h3>';
  Object.keys(groups).sort().forEach(k => {
    const g = document.createElement('button');
    g.type = 'button'; g.className = 'map-group';
    g.innerHTML = '<strong>' + esc(k) + '</strong> <span class="dim">' + groups[k].length + esc(t('listingsSuffix')) + esc(groups[k].map(x => x.title).slice(0, 3).join(' · ')) + '</span>';
    g.addEventListener('click', () => { state.feedQuery = k.split(',')[0]; const inp = $('#searchInput'); if (inp) inp.value = state.feedQuery; loadFeed(); });
    box.appendChild(g);
  });
}

/* ---------- messages ---------- */

/* Live chat: a thread refreshes itself while it is open.
   A young developer was chatting with his friend and the reply never
   arrived: loadMessages() only ran when the thread was opened or
   after your own send, so a reply sat invisible until you left the
   thread and came back. An open thread now re-fetches every 5 s
   (the conversation list every 10 s while it is open), so messages
   keep arriving in both directions — a real endless chat. Polling
   stops the moment you leave the thread, switch tabs or log out,
   and it never runs while the page is hidden, so it costs nothing
   in the background. Overlapping fetches are skipped, so a slow
   connection cannot stack requests. */
let threadPollTimer = null;
let convoPollTimer = null;
let msgLoadInFlight = false;

function startThreadPolling() {
  stopThreadPolling();
  threadPollTimer = setInterval(() => {
    if (!state.threadPartner || document.hidden) return;
    loadMessages();
  }, 5000);
}
function stopThreadPolling() {
  if (threadPollTimer) { clearInterval(threadPollTimer); threadPollTimer = null; }
}
function startConvoPolling() {
  stopConvoPolling();
  convoPollTimer = setInterval(() => {
    if (state.threadPartner || document.hidden) return; // a thread is open — its own poll runs
    if ($('#conversationsView') && $('#conversationsView').classList.contains('hidden')) return;
    loadConversations();
  }, 10000);
}
function stopConvoPolling() {
  if (convoPollTimer) { clearInterval(convoPollTimer); convoPollTimer = null; }
}
function stopAllMsgPolling() { stopThreadPolling(); stopConvoPolling(); }

/** Conversation list — like the prototype: one row per partner, grouped
    by partner, sorted by latest message; avatar (photo or initial),
    bold name, truncated last message, time-ago on the right. */
/** Ask HomeWork AI, pinned at the top of the Messages list: a chat
    with the AI adviser, alongside the real conversations. It is not a
    user and never touches /api/messages — it shares the AI thread's
    conversation (state.askHistory) and the same /api/ask endpoint. */
function aiConvoRow() {
  const lastHelper = [...state.askHistory].reverse().find(h => h.role === 'helper');
  const preview = lastHelper ? lastHelper.text : t('aiChatPreview');
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'convo-row ai-convo';
  row.innerHTML =
    '<span class="avatar avatar-md ai-avatar" aria-hidden="true">' + iconSvg('sparkle') + '</span>' +
    '<span class="convo-text"><strong>' + esc(t('askTitle')) + '<span class="ai-tag">AI</span></strong>' +
    '<span class="convo-last">' + esc(preview.length > 70 ? preview.slice(0, 70) + '…' : preview) + '</span></span>';
  row.addEventListener('click', () => openThread(AI_PARTNER_ID, t('askTitle'), null, false));
  return row;
}

async function loadConversations() {
  // Never render the list over an open thread: openThread() calls
  // showTab('messages'), and the list would wipe the thread partner.
  if (state.threadPartner) return;
  showConversationsList();
  // The list keeps itself fresh too, so a new reply shows up as an
  // unread badge without leaving Messages.
  startConvoPolling();
  const list = $('#conversationsList');
  try {
    state.messages = itemsOf(await api('/api/messages')); // GET /api/messages
  } catch (e) {
    list.innerHTML = '';
    list.appendChild(aiConvoRow());
    list.insertAdjacentHTML('beforeend', '<p class="dim">' + esc(t('convosLoadFail')) + esc(e.message) + '</p>');
    return;
  }
  if (!state.messages.length) {
    updateTabMsgBadge();
    list.innerHTML = '';
    list.appendChild(aiConvoRow());
    list.insertAdjacentHTML('beforeend', '<div class="empty-state"><p><strong>' + esc(t('noConvos')) + '</strong></p></div>');
    return;
  }
  // Group by the other person, newest message last per partner.
  const byPartner = new Map();
  state.messages.forEach(m => {
    const mine = String(m.sender_id || m.senderId) === String(state.user.id);
    const pid = mine ? (m.receiver_id || m.receiverId) : (m.sender_id || m.senderId);
    const pname = mine ? (m.receiver_name || m.receiverName) : (m.sender_name || m.senderName);
    const avatar = mine ? (m.receiver_avatar_url || m.receiverAvatarUrl) : (m.sender_avatar_url || m.senderAvatarUrl);
    const verified = mine ? !!m.receiver_has_id_card : !!m.sender_has_id_card;
    if (!byPartner.has(pid)) byPartner.set(pid, { id: pid, name: pname || 'Someone', avatar_url: avatar || null, verified, last: m });
    else byPartner.get(pid).last = m; // messages arrive oldest first
  });
  const convos = Array.from(byPartner.values())
    .sort((a, b) => new Date(b.last.created_at || 0) - new Date(a.last.created_at || 0));
  // Unread count per conversation, kept on the object so the
  // tab-bar badge uses the same number.
  convos.forEach(c => {
    c.unread = state.messages.filter(m =>
      String(m.sender_id || m.senderId) === String(c.id) &&
      String(m.receiver_id || m.receiverId) === String(state.user.id) && !m.read_at).length;
  });
  updateTabMsgBadge();
  list.innerHTML = '';
  // The AI adviser stays pinned at the top — it is a chat to open,
  // not a person with unread messages.
  list.appendChild(aiConvoRow());
  convos.forEach(c => {
    const unread = c.unread;
    const lastMine = String(c.last.sender_id || c.last.senderId) === String(state.user.id);
    const ticks = lastMine ? (c.last.read_at ? '✓✓' : '✓') : '';
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'convo-row' + (unread ? ' unread' : '');
    // WhatsApp-style row: round photo, name + last message, and on the
    // right a column with the time on top and the unread count below it.
    row.innerHTML =
      avatarHtml(c.name, c.avatar_url, 'avatar-md') +
      '<span class="convo-text"><strong>' + esc(c.name) + '</strong>' +
      '<span class="convo-last">' + (ticks ? '<span class="tick' + (c.last.read_at ? ' tick-read' : '') + '">' + ticks + '</span> ' : '') + esc(c.last.body || c.last.message || '') + '</span></span>' +
      '<span class="convo-meta"><span class="convo-time dim">' + esc(timeAgo(c.last.created_at)) + '</span>' +
      (unread ? '<span class="convo-unread" aria-label="' + unread + ' unread messages">' + unread + '</span>' : '') + '</span>';
    row.addEventListener('click', () => openThread(c.id, c.name, c.avatar_url, c.verified));
    list.appendChild(row);
  });
}

function showConversationsList() {
  state.threadPartner = null;
  stopThreadPolling(); // leaving the thread stops its live refresh
  $('#conversationsView').classList.remove('hidden');
  $('#threadView').classList.add('hidden');
  $('#appDetailView').classList.add('hidden'); // leaving an application chat too
  // Back to a normal thread: restore the voice-note button and the
  // "Write a message…" prompt (the AI thread hides/changes both).
  const voiceBtn = $('#voiceBtn');
  if (voiceBtn) voiceBtn.style.display = '';
  const threadInput = $('#threadInput');
  if (threadInput) threadInput.placeholder = t('writeMsgPh');
}

/** Thread view — bubbles, delete-own-message, reply composer. */
async function openThread(partnerId, partnerName, partnerAvatar, partnerVerified) {
  const isAi = partnerId === AI_PARTNER_ID;
  state.threadPartner = { id: partnerId, name: partnerName || 'Someone', avatar_url: partnerAvatar || null, verified: !!partnerVerified };
  $('#conversationsView').classList.add('hidden');
  $('#appDetailView').classList.add('hidden'); // coming from an application chat: close it
  $('#threadView').classList.remove('hidden');
  // Thread header: the partner's photo, name and verification — the
  // same social header as a profile, not a bare name line. The AI
  // adviser gets a robot avatar and its AI subtitle instead.
  const avEl = $('#threadPartnerAvatar');
  if (avEl) avEl.innerHTML = isAi ? '<span class="avatar avatar-md ai-avatar" aria-hidden="true">' + iconSvg('sparkle') + '</span>' : avatarHtml(state.threadPartner.name, state.threadPartner.avatar_url, 'avatar-md');
  $('#threadPartnerName').textContent = state.threadPartner.name.toUpperCase();
  const subEl = $('#threadPartnerSub');
  if (subEl) subEl.textContent = isAi ? t('aiChatSub') : (state.threadPartner.verified ? t('verifiedId') : t('idNotVerified'));
  // The AI thread's composer asks the AI — short prompt, no explanation.
  // Its mic is speech-to-text (the voice handler branches on the AI
  // thread): the AI is not a person, so there is no voice note to send
  // it — you speak, and the words go in as a question.
  const voiceBtn = $('#voiceBtn');
  if (voiceBtn) voiceBtn.style.display = '';
  const threadInput = $('#threadInput');
  if (threadInput) threadInput.placeholder = isAi ? t('askPh') : t('writeMsgPh');
  const qr = $('#quickReplies');
  if (qr) {
    const templates = isAi
      ? [t('askChip1'), t('askChip3'), t('askChip4')]
      : state.user && state.user.role === 'seeker'
        ? [t('qrSeeker1'), t('qrSeeker2'), t('qrSeeker3')]
        : [t('qrOther1'), t('qrOther2'), t('qrOther3')];
    qr.innerHTML = '';
    templates.forEach(t => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.textContent = t;
      b.addEventListener('click', () => { const inp = $('#threadInput'); if (inp) { inp.value = t; inp.focus(); } });
      qr.appendChild(b);
    });
  }
  showView('app');
  showTab('messages');
  // Make sure the thread view is visible even though showTab re-renders.
  $('#conversationsView').classList.add('hidden');
  $('#threadView').classList.remove('hidden');
  // The AI thread always renders its shared history on open, even when
  // it is empty (that is when the short hello bubble shows).
  if (isAi) renderAiThread();
  await loadMessages();
  // The thread now refreshes itself while it stays open, so the other
  // person's replies arrive without leaving and coming back.
  startThreadPolling();
}

async function loadMessages() {
  if (!state.user || msgLoadInFlight) return; // a poll already fetching — do not stack
  // Ask HomeWork AI thread: no /api/messages fetch — it is not a person.
  // Re-render only when the shared history grew, so a poll never wipes
  // the listing cards an answer just put in the thread, and never while
  // an ask is in flight (that would wipe the "Thinking…" bubble).
  if (isAiThread()) {
    if (!state.askInFlight && state.askHistory.length !== state.aiRenderedCount) renderAiThread();
    return;
  }
  const box = $('#threadMessages');
  // Remember whether the user was already at the bottom (and how many
  // messages were in this thread) so a poll refresh never yanks them
  // away from the history they are reading.
  const wasNearBottom = box ? (box.scrollHeight - box.scrollTop - box.clientHeight < 120) : true;
  const partnerId = state.threadPartner && state.threadPartner.id;
  const prevThreadCount = partnerId
    ? (state.messages || []).filter(m => String(m.sender_id || m.senderId) === String(partnerId) || String(m.receiver_id || m.receiverId) === String(partnerId)).length
    : (state.messages || []).length;
  msgLoadInFlight = true;
  let failed = null;
  try {
    state.messages = itemsOf(await api('/api/messages')); // GET /api/messages
  } catch (e) {
    failed = e;
  } finally {
    msgLoadInFlight = false;
  }
  if (failed) {
    box.innerHTML = '<p class="dim">' + esc(t('msgLoadFail')) + esc(failed.message) + '</p>';
    return;
  }
  const thread = partnerId
    ? state.messages.filter(m => String(m.sender_id || m.senderId) === String(partnerId) || String(m.receiver_id || m.receiverId) === String(partnerId))
    : state.messages;
  if (!thread.length) {
    box.innerHTML = '<div class="empty-state"><p><strong>' + esc(t('noMessages')) + '</strong></p><p>' + esc(t('noMessagesSub')) + '</p></div>';
    return;
  }
  box.innerHTML = '';
  thread.forEach(m => {
    const mine = String(m.sender_id || m.senderId) === String(state.user.id);
    const bubble = document.createElement('div');
    bubble.className = 'bubble' + (mine ? ' mine' : '');
    // WhatsApp-style ticks on my own messages: ✓ sent, ✓✓ seen.
    const ticks = mine ? (m.read_at ? '<span class="tick tick-read">' + esc(t('seen')) + '</span>' : '<span class="tick">' + esc(t('sent')) + '</span>') : '';
    bubble.innerHTML =
      (m.audio_url ? '<audio controls preload="none" src="' + esc(m.audio_url) + '" style="max-width:100%"></audio>' : '<p>' + esc(m.body || m.message || '') + '</p>') +
      '<p class="bubble-time">' + esc(timeAgo(m.created_at || m.createdAt)) + ' ' + ticks + '</p>' +
      (mine ? '<button type="button" class="bubble-delete">' + esc(t('deleteMsg')) + '</button>' : '');
    if (mine) {
      bubble.querySelector('.bubble-delete').addEventListener('click', async () => {
        if (!window.confirm(t('deleteMsgConfirm'))) return;
        try {
          await api('/api/messages/' + encodeURIComponent(m.id), { method: 'DELETE' });
          toast(t('msgDeleted'));
          await loadMessages();
        } catch (e) { toast(t('msgDeleteFail') + e.message); }
      });
    }
    box.appendChild(bubble);
  });
  // Only jump to the bottom when the user was already there or new
  // messages arrived — a poll must not drag them out of old history.
  if (wasNearBottom || thread.length > prevThreadCount) box.scrollTop = box.scrollHeight;
  // Opening a thread marks the partner's messages to me as read, so they
  // see ✓✓ Seen. The list behind refreshes the next time it is opened.
  if (partnerId) {
    try {
      const data = await api('/api/messages/read', { method: 'POST', body: { otherUserId: partnerId } });
      if (data.read > 0) state.messages.forEach(m => {
        if (String(m.receiver_id || m.receiverId) === String(state.user.id) && String(m.sender_id || m.senderId) === String(partnerId) && !m.read_at) m.read_at = new Date().toISOString();
      });
    } catch (_) { /* read marking is best-effort; the chat still works */ }
  }
  // The tab-bar badge drops once the messages are marked read, so it
  // never lies about unread mail.
  updateTabMsgBadge();
}

/* ---------- owner admin ---------- */

async function loadAdmin() {
  if (!isOwner()) { showView('app'); toast(t('adminOnly')); return; }
  const msg = $('#adminMsg');
  msg.textContent = t('adminLoading');
  try {
    state.adminData = await api('/api/admin/overview'); // GET /api/admin/overview
    msg.textContent = '';
    renderAdminTables();
  } catch (e) {
    msg.textContent = t('adminLoadFail') + e.message;
    msg.className = 'form-msg error';
  }
}

/** Admin tables: users, jobs, houses, applications, messages, ratings, contact. */
function renderAdminTables() {
  const wrap = $('#adminTables');
  const d = state.adminData || {};
  const sections = [
    ['USERS', d.users || d.allUsers || []],
    ['JOBS', d.jobs || []],
    ['HOUSES', d.houses || []],
    ['APPLICATIONS', d.applications || []],
    ['MESSAGES', d.messages || []],
    ['RATINGS', d.ratings || d.reviews || []],
    ['CONTACT MESSAGES', d.contact_messages || d.contactMessages || d.contacts || d.contact || []],
  ];
  wrap.innerHTML = '';
  sections.forEach(([title, rows]) => {
    const list = Array.isArray(rows) ? rows : [];
    const box = document.createElement('div');
    const keys = list.length ? Object.keys(list[0]).slice(0, 5) : [t('empty')];
    box.innerHTML = '<h3>' + esc(title) + ' (' + list.length + ')</h3>' +
      '<div class="admin-table-wrap"><table class="admin"><thead><tr>' +
      keys.map(k => '<th>' + esc(k) + '</th>').join('') + '<th>' + esc(t('action')) + '</th></tr></thead>' +
      '<tbody>' + list.map(r =>
        '<tr>' + keys.map(k => '<td>' + esc(typeof r[k] === 'object' ? JSON.stringify(r[k]) : r[k]) + '</td>').join('') +
        '<td><button type="button" class="btn btn-danger admin-del" data-section="' + esc(title) + '" data-id="' + esc(r.id) + '">' + esc(t('deleteBtn')) + '</button></td></tr>'
      ).join('') + '</tbody></table></div>';
    wrap.appendChild(box);
  });
  // One handler for every admin Delete button (confirm first, always).
  $$('.admin-del', wrap).forEach(btn => {
    btn.addEventListener('click', () => adminDelete(btn.dataset.section, btn.dataset.id));
  });
  // Password reset requests (forgot password): the owner creates a fresh
  // reset link for the user and sends it to them directly, because no
  // email sender is configured yet. The raw token is only ever shown here.
  const resets = Array.isArray(d.reset_requests) ? d.reset_requests : [];
  const rbox = document.createElement('div');
  rbox.innerHTML = '<h3>' + esc(t('resetRequests', { n: resets.length })) + '</h3>' +
    '<p class="dim">' + esc(t('resetLead')) + '</p>' +
    (resets.length ? '<div class="admin-table-wrap"><table class="admin"><thead><tr><th>NAME</th><th>EMAIL</th><th>REQUESTED</th><th>EXPIRES</th><th>' + esc(t('action')) + '</th></tr></thead><tbody>' +
      resets.map(r => '<tr><td>' + esc(r.name || '') + '</td><td>' + esc(r.email || '') + '</td><td>' + esc(timeAgo(r.created_at)) + '</td><td>' + esc(timeAgo(r.expires_at)) + '</td><td><button type="button" class="btn btn-outline admin-reset-link" data-user="' + esc(r.user_id) + '" data-email="' + esc(r.email || '') + '">' + esc(t('createResetLink')) + '</button></td></tr>').join('') +
      '</tbody></table></div>' : '<p class="dim">' + esc(t('noResets')) + '</p>') +
    '<p class="form-msg" id="adminResetMsg" role="status"></p>';
  wrap.appendChild(rbox);
  $$('.admin-reset-link', rbox).forEach(btn => {
    btn.addEventListener('click', async () => {
      const msg = $('#adminResetMsg');
      try {
        const data = await api('/api/admin/reset-link', { method: 'POST', body: { userId: btn.dataset.user } });
        const full = window.location.origin + data.resetLink;
        msg.textContent = t('resetLinkMsg', { email: data.email, link: full });
        msg.className = 'form-msg ok';
        if (navigator.clipboard) { try { await navigator.clipboard.writeText(full); } catch (_) {} }
      } catch (e) {
        msg.textContent = t('resetLinkFail') + e.message;
        msg.className = 'form-msg error';
      }
    });
  });
}

/**
 * Admin delete. Jobs/houses, applications, messages and contact messages
 * have real DELETE endpoints; users and ratings do not (accounts are never
 * deleted in this version, ratings go away with their application), so
 * those are reported honestly instead of faked.
 */
async function adminDelete(section, id) {
  if (!window.confirm(t('deleteConfirmAdmin', { x: section.toLowerCase().slice(0, -1) }))) return;
  try {
    if (section === 'JOBS') await api('/api/listings/job/' + encodeURIComponent(id), { method: 'DELETE' });
    else if (section === 'HOUSES') await api('/api/listings/house/' + encodeURIComponent(id), { method: 'DELETE' });
    else if (section === 'APPLICATIONS') await api('/api/applications/' + encodeURIComponent(id), { method: 'DELETE' });
    else if (section === 'MESSAGES') await api('/api/messages/' + encodeURIComponent(id), { method: 'DELETE' });
    else if (section === 'CONTACT MESSAGES') await api('/api/contact/' + encodeURIComponent(id), { method: 'DELETE' });
    else {
      toast(t('adminNoDelete', { x: section.toLowerCase() }));
      return;
    }
    toast(t('adminDeleted'));
    await loadAdmin();
    await loadFeed();
  } catch (e) {
    toast(t('adminDeleteFail') + e.message);
  }
}

/** Download the admin overview client-side as CSV or JSON. */
function downloadAdmin(format) {
  const d = state.adminData;
  if (!d) { toast(t('adminLoadFirst')); return; }
  let blob, filename;
  if (format === 'json') {
    blob = new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' });
    filename = 'homework237-admin.json';
  } else {
    // CSV: one section per block, first row = headers.
    const lines = [];
    Object.entries(d).forEach(([key, value]) => {
      const rows = Array.isArray(value) ? value : [];
      lines.push('# ' + key);
      if (rows.length) {
        const keys = Object.keys(rows[0]);
        lines.push(keys.join(','));
        rows.forEach(r => lines.push(keys.map(k => {
          const v = r[k] == null ? '' : String(typeof r[k] === 'object' ? JSON.stringify(r[k]) : r[k]);
          return '"' + v.replace(/"/g, '""') + '"';
        }).join(',')));
      }
      lines.push('');
    });
    blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    filename = 'homework237-admin.csv';
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
  toast(t('downloaded', { file: filename }));
}

/* ---------- navigation (data-nav buttons/links) ---------- */

function goTo(target) {
  if (target === 'landing') { showView('landing'); loadStats(); loadLandingPreview(); }
  else if (target === 'about') { showView('landing'); setTimeout(() => $('#about').scrollIntoView(), 50); }
  else if (target === 'contact') { showView('landing'); setTimeout(() => $('#contact').scrollIntoView(), 50); }
  else if (target === 'login') openAuth('login');
  else if (target === 'register') openAuth('register');
  else if (target === 'admin') { showView('admin'); loadAdmin(); }
  else if (target === 'app') {
    if (!state.user) { openAuth('login'); return; }
    showView('app');
    showTab('home');
    loadFeed();
    loadApplications();
  }
}

/* ---------- mobile menu + button press feedback (small screens) ---------- */

/** Close the mobile nav menu (and keep its button label/state in sync). */
function closeMobileNav() {
  const nav = $('#topnav');
  const btn = $('#navToggle');
  if (!nav || !btn) return;
  nav.classList.remove('open');
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-label', 'Open menu');
}

function toggleMobileNav() {
  const nav = $('#topnav');
  const btn = $('#navToggle');
  if (!nav || !btn) return;
  const willOpen = !nav.classList.contains('open');
  nav.classList.toggle('open', willOpen);
  btn.setAttribute('aria-expanded', String(willOpen));
  btn.setAttribute('aria-label', willOpen ? 'Close menu' : 'Open menu');
}

/**
 * Responsive behaviour + button feedback, in one place:
 * - ☰ button opens/closes the top nav on phones; a tap on a nav link,
 *   a tap outside the menu, Escape, or growing past 720px closes it.
 * - Buttons, chips, tabs and cards get a press state on pointer down
 *   (touch screens have no hover, so this is their feedback) and lose it
 *   on pointer up / cancel / leaving the element.
 * - Primary buttons get one small ripple at the tap point — subtle,
 *   same colours, removed after the animation.
 */
function initResponsive() {
  const toggle = $('#navToggle');
  const nav = $('#topnav');
  if (toggle && nav) {
    toggle.addEventListener('click', (ev) => { ev.stopPropagation(); toggleMobileNav(); });
    // Tapping a nav link closes the menu (so it never covers the page).
    $$('a', nav).forEach(a => a.addEventListener('click', closeMobileNav));
    document.addEventListener('click', (ev) => {
      if (nav.classList.contains('open') && !nav.contains(ev.target) && ev.target !== toggle) closeMobileNav();
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') closeMobileNav();
    });
    // Growing to desktop closes the mobile menu; shrinking does not open it.
    window.addEventListener('resize', () => {
      if (window.innerWidth > 720) closeMobileNav();
    });
  }

  const PRESS_SELECTOR = '.btn, .chip, .auth-tab, .role-card, .tab-btn, .icon-btn';
  document.addEventListener('pointerdown', (ev) => {
    const el = ev.target.closest ? ev.target.closest(PRESS_SELECTOR) : null;
    if (!el || el.disabled) return;
    el.classList.add('is-pressing');
    // Subtle ripple on primary buttons only, at the tap point.
    if (el.classList.contains('btn-primary') && ev.clientX) {
      const rect = el.getBoundingClientRect();
      const ripple = document.createElement('span');
      ripple.className = 'btn-ripple';
      const size = Math.max(rect.width, rect.height) * 2;
      ripple.style.width = ripple.style.height = size + 'px';
      ripple.style.left = (ev.clientX - rect.left) + 'px';
      ripple.style.top = (ev.clientY - rect.top) + 'px';
      el.appendChild(ripple);
      setTimeout(() => ripple.remove(), 500);
    }
  });
  ['pointerup', 'pointercancel'].forEach(evt =>
    document.addEventListener(evt, () => {
      // Clear every press state, even if the pointer was released outside
      // the button that was pressed — otherwise it can stick on touch.
      $$('.is-pressing').forEach(el => el.classList.remove('is-pressing'));
    })
  );
}

/* ---------- wire everything up ---------- */

/* ---------- installable app (PWA): service worker + Install button ----------
   One tap, same behaviour on EVERY device (founder 2026-12-10: "when
   anyone taps INSTALL APP, on any device, they should immediately see
   the prompt to download / install / add it — one tap, same behaviour
   everywhere, no long procedures"). Tapping INSTALL APP always opens a
   prompt at once — never a wall of instructions:
   - Chrome/Edge on desktop and Android: beforeinstallprompt is captured;
     tapping shows the browser's own install prompt.
   - iPhone/iPad (Chrome and Safari) and macOS Safari: Apple gives no
     install prompt at all, so tapping opens the system's own share sheet
     (navigator.share) at once — "Add to Home Screen" is one tap inside
     it. That is the closest Apple allows; no website can add itself to
     the home screen without the user tapping that row.
   - A browser with neither (e.g. desktop Firefox): our own compact
     install sheet pops up at once — app icon, one big ADD TO HOME
     SCREEN button and one short line — never a procedures page.
   - Already installed (standalone display): the buttons hide and a note
     says the app is already on the home screen. */
let deferredInstallPrompt = null;
function isIosDevice() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent || '') ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
}
function showInstallNote(text) {
  ['#installNoteHero', '#installNoteMenu'].forEach((sel) => {
    const el = $(sel);
    if (el) { el.textContent = text; el.classList.remove('hidden'); }
  });
}
/* Compact install prompt for browsers with no native prompt and no
   share sheet: one big button, one short line, close. The one short
   line is the platform's own steps (iPhone: Share > Add to Home
   Screen; other: browser menu > Install) — never a procedures page. */
function openInstallSheet() {
  const sheet = $('#installSheet');
  if (!sheet) return;
  const steps = $('#installSheetSteps');
  if (steps) steps.textContent = t(isIosDevice() ? 'installIosSteps' : 'installBrowserSteps');
  sheet.classList.remove('hidden');
}
function closeInstallSheet() {
  const sheet = $('#installSheet');
  if (sheet) sheet.classList.add('hidden');
}
async function promptInstall() {
  if (deferredInstallPrompt) {
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    try {
      promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice && choice.outcome === 'accepted') showInstallNote(t('installAdded'));
      updateInstallButtons();
    } catch (_) { openInstallSheet(); }
    return;
  }
  // Same one-tap prompt on iPhone, iPad and any browser with a share
  // sheet: the system's own sheet opens at once, no steps shown first.
  if (navigator.share) {
    try {
      await navigator.share({ title: 'HomeWork237', text: t('installSheetLead'), url: location.origin + '/' });
      showInstallNote(t('installShareHint'));
    } catch (_) { /* user closed the share sheet: nothing to do */ }
    return;
  }
  openInstallSheet();
}
function updateInstallButtons() {
  const hero = $('#installBtnHero');
  const menu = $('#installBtnMenu');
  if (isStandalone()) {
    if (hero) hero.classList.add('hidden');
    if (menu) menu.classList.add('hidden');
    showInstallNote(t('installDone'));
    return;
  }
  // Show the button on every device: tapping it always opens a prompt
  // at once (browser install prompt, share sheet, or the compact sheet).
  if (hero) hero.classList.remove('hidden');
  if (menu) menu.classList.remove('hidden');
}
function initInstallApp() {
  // Service worker: required for Chrome to offer "Install app".
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault();
    deferredInstallPrompt = ev;
    updateInstallButtons();
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    updateInstallButtons();
  });
  const hero = $('#installBtnHero');
  if (hero) hero.addEventListener('click', promptInstall);
  const menu = $('#installBtnMenu');
  if (menu) menu.addEventListener('click', promptInstall);
  // Compact install sheet (fallback prompt): its big button runs the
  // same one-tap flow again; with no prompt and no share sheet there is
  // nothing left to open, so it just closes — the one short line inside
  // the sheet is all that browser needs.
  const sheetAdd = $('#installSheetAdd');
  if (sheetAdd) sheetAdd.addEventListener('click', async () => {
    if (deferredInstallPrompt || navigator.share) { closeInstallSheet(); await promptInstall(); }
    else closeInstallSheet();
  });
  const sheetClose = $('#installSheetClose');
  if (sheetClose) sheetClose.addEventListener('click', closeInstallSheet);
  const sheetBackdrop = $('#installSheetBackdrop');
  if (sheetBackdrop) sheetBackdrop.addEventListener('click', closeInstallSheet);
  updateInstallButtons();
}

function init() {
  applyTheme(localStorage.getItem('hw237_theme') || 'light');
  applyI18n(); // language first, so the first paint is already translated
  // Search bars start empty on every load — see clearSearchInputs().
  // Autofill can land after DOMContentLoaded, and the back/forward
  // cache restores old values, so clear again on load and pageshow.
  clearSearchInputs();
  window.addEventListener('load', clearSearchInputs);
  window.addEventListener('pageshow', clearSearchInputs);
  initResponsive(); // mobile menu, press states, button ripple
  initInstallApp(); // service worker + INSTALL APP buttons (landing + Menu)

  // Language pickers: the top-bar select (landing + auth) and the three
  // buttons in Menu / Settings. Both call the same setLanguage().
  const langTop = $('#langSelectTop');
  if (langTop) langTop.addEventListener('change', () => setLanguage(langTop.value));
  $$('[data-lang-btn]').forEach(b => b.addEventListener('click', () => setLanguage(b.dataset.langBtn)));

  // Theme toggles (top bar + menu).
  $('#themeToggleTop').addEventListener('click', toggleTheme);
  $('#themeToggleMenu').addEventListener('click', toggleTheme);

  // All [data-nav] links/buttons.
  $$('[data-nav]').forEach(el => {
    el.addEventListener('click', (ev) => { ev.preventDefault(); goTo(el.dataset.nav); });
  });

  // Way back to your account: when logged in, tapping the logo or your
  // "Hi, [name]" chip in the top bar takes you back to your dashboard.
  // When logged out the logo just shows the landing page, as before.
  const brandLink = $('#brandLink');
  if (brandLink) brandLink.addEventListener('click', (ev) => {
    ev.preventDefault();
    if (state.user) goTo('app'); else goTo('landing');
  });
  const userChip = $('#userChip');
  if (userChip) userChip.addEventListener('click', (ev) => {
    ev.preventDefault();
    if (state.user) goTo('app');
  });

  // Auth tabs.
  $('#tabLogin').addEventListener('click', () => setAuthTab('login'));
  $('#tabRegister').addEventListener('click', () => setAuthTab('register'));

  // Login — POST /api/auth/login
  // Same as sign-up: the dashboard opens in a NEW tab so the landing
  // page stays open in this tab, separate from the dashboard.
  $('#loginForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const msg = $('#loginMsg');
    msg.textContent = t('loggingIn'); msg.className = 'form-msg';
    // Open the dashboard tab NOW, on the submit click, so the browser
    // does not block it as a popup — the API call comes after.
    let dashTab = null;
    try { dashTab = window.open('about:blank', '_blank'); } catch (_) { dashTab = null; }
    // If the login box holds an email address, it must at least look
    // like a real one (format) before the password step — the server
    // then also checks the domain (MX + disposable list). A username
    // or phone goes straight through, as before.
    const loginId = formValue(ev.target, 'identifier').trim().replace(/^@/, '');
    if (loginId.includes('@') && !emailIsValid(loginId)) {
      if (dashTab && !dashTab.closed) { try { dashTab.close(); } catch (_) { /* ignore */ } }
      msg.textContent = t('emailInvalid'); msg.className = 'form-msg error';
      return;
    }
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        // One box for username, email or phone — typing just the
        // username + password signs the user in, no email needed.
        body: { identifier: formValue(ev.target, 'identifier'), password: formValue(ev.target, 'password') },
      });
      // 2FA is on for this account: the password was right, but no login
      // token yet — ask for the 6-digit code first. The dashboard tab
      // stays open (blank) until the code is verified.
      if (data.twoFactorRequired) {
        state.twoFactorTemp = data.tempToken || null;
        state.dashTab = dashTab;
        const box = $('#twoFactorLoginBox');
        if (box) box.classList.remove('hidden');
        const btn = $('#loginSubmitBtn');
        if (btn) btn.classList.add('hidden');
        msg.textContent = t('twoFactorLoginLead'); msg.className = 'form-msg';
        const codeInput = $('#twoFactorLoginCode');
        if (codeInput) codeInput.focus();
        return;
      }
      await afterAuth(data, t('welcomeBack'));
      openDashboardTab(dashTab);
    } catch (e) {
      if (dashTab && !dashTab.closed) { try { dashTab.close(); } catch (_) { /* ignore */ } }
      msg.textContent = translateServerError(e.message); msg.className = 'form-msg error';
    }
  });

  // Register — POST /api/auth/register. Sign-up asks for ONLY name,
  // email, password, password again and role. No username (the server
  // makes one from the name and shows it after sign-up), no phone, no
  // ID card, no city, no 2FA here — the rest is prompted for later,
  // inside the app, by the profile-completion nudge.
  $('#registerForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const msg = $('#registerMsg');
    msg.textContent = t('creatingAccount'); msg.className = 'form-msg';
    // Open the dashboard tab NOW, on the submit click, so the browser
    // does not block it as a popup — the API call comes after.
    let dashTab = null;
    try { dashTab = window.open('about:blank', '_blank'); } catch (_) { dashTab = null; }
    const closeDashTab = () => { if (dashTab && !dashTab.closed) { try { dashTab.close(); } catch (_) {} } };
    try {
      const f = ev.target;
      // Client-side checks first, so a typo is caught here in plain
      // words, before the server: email format, then the two passwords.
      const emailVal = formValue(f, 'email');
      if (!emailIsValid(emailVal)) { msg.textContent = t('emailInvalid'); msg.className = 'form-msg error'; closeDashTab(); return; }
      const pw1 = formValue(f, 'password'), pw2 = formValue(f, 'passwordConfirm');
      if (pw1 !== pw2) { msg.textContent = t('pwMismatch'); msg.className = 'form-msg error'; closeDashTab(); return; }
      if (!pwIsStrong(pw1)) { msg.textContent = t('pwWeak'); msg.className = 'form-msg error'; closeDashTab(); return; }
      const data = await api('/api/auth/register', {
        method: 'POST',
        body: {
          name: formValue(f, 'name'),
          email: emailVal,
          password: pw1,
          passwordConfirm: pw2,
          role: (f.querySelector('input[name="role"]:checked') || {}).value || 'seeker',
          language: currentLang,
        },
      });
      await afterAuth(data, t('accountCreated'));
      // The server made a username from the name — show it, so the
      // user knows they can log in with it or with their email, and
      // can change it in Profile.
      if (data.user && data.user.username) {
        msg.textContent = t('yourUsernameIs') + ' @' + data.user.username;
        msg.className = 'form-msg ok';
      }
      // A fresh account has nothing else filled in yet: show the
      // in-app profile-completion prompt once they land inside.
      state.profileNudgeDismissed = false;
      if (dashTab && !dashTab.closed) {
        // Dashboard lives in the new tab; this tab stays on the landing page.
        try { dashTab.location.href = '/?dashboard=1'; } catch (_) { /* same-origin, should not fail */ }
        showView('landing'); loadStats(); loadLandingPreview();
        toast(t('dashNewTab'));
      } else {
        // Browser blocked the new tab: fall back to the old same-tab flow.
        $('#roleWelcome').textContent = t('welcomeTitle').replace(/!$/, '') + ', ' + (state.user.name || '').toUpperCase() + '!';
        showView('role'); // role choice: Find Work or Find a Home first
        if (dashTab === null) toast(t('newTabBlocked'));
      }
    } catch (e) {
      closeDashTab();
      msg.textContent = translateServerError(e.message); msg.className = 'form-msg error';
    }
  });

  // Live username check while picking one in Profile: the message
  // under the box says at once whether the name is free, taken, or
  // does not follow the rules. (Sign-up no longer has a username box.)
  wireUsernameCheck($('#pfUsername'), $('#pfUsernameMsg'));

  // Role choice after sign-up — Find Work or Find a Home first.
  $$('[data-role-choice]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.roleChoice = btn.dataset.roleChoice;
      state.feedFilter = btn.dataset.roleChoice === 'home' ? 'house' : 'job';
      $$('[data-feed-filter]').forEach(c => c.classList.toggle('active', c.dataset.feedFilter === state.feedFilter));
      showView('app'); showTab('home'); loadFeed(); loadApplications();
      // Remember the choice and drop ?dashboard=1 from the address bar,
      // so a refresh never throws the user back on this chooser.
      saveUiState();
      clearDashboardParam();
    });
  });

  // Dashboard bottom tabs.
  $$('.tab-btn').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

  // Drag across the tab bar, Muse-style: press and slide your finger
  // along the bar and the bubble magnets onto the tab it hovers — that
  // tab lights up and zooms at once, showing it is the target, but
  // the tab is NOT entered until you lift your finger on it. Drag
  // away and the highlight follows the bubble; lift between tabs and
  // the bubble glides back to the tab you are on. A plain tap still
  // just switches, as before.
  const tabbar = document.querySelector('.tabbar');
  if (tabbar) {
    let tabDrag = null;
    let suppressTabClick = false;
    // 1:1 drag, Muse-style: the bubble must follow the hand exactly,
    // with no lag, no snapping and no jump. pointermove only queues
    // the latest finger position; applyTabDrag (below) writes it to
    // the bubble once per animation frame, so a burst of pointer
    // events never queues up layout work behind the finger. The
    // bubble and the icon under it have no transitions while dragging
    // (see .tabbar.is-dragging in CSS), so nothing lags behind.
    // The dead zone is 3px (not 8px) so the bubble starts moving the
    // moment the hand does. Pointer capture is taken ONLY once that
    // dead zone is crossed and a real drag has begun — it keeps the
    // moves flowing even when the finger slides off the bar.
    // Capturing on pointerdown (the old code) retargeted the whole
    // press to the bar itself, so the click that followed a plain
    // mouse click landed on .tabbar instead of the .tab-btn and the
    // tabs looked dead on web: you had to drag the bubble to switch
    // (founder report 2026-12-11). A plain click/tap must switch at
    // once, with no drag needed.
    const applyTabDrag = () => {
      if (!tabDrag) return;
      tabDrag.raf = 0;
      const x = tabDrag.pendingX;
      const y = tabDrag.pendingY;
      if (x == null || y == null) return;
      // Muse hover preview: the tab the bubble is over shows at
      // once that it is the target — the bubble MAGNETS onto its
      // icon centre (snapTabBubbleTo) and the icon zooms up inside
      // it (.drag-over) — but the tab is NOT entered yet. Between
      // tabs there is no target: the bubble just follows the finger
      // (dragTabBubble) and no tab is highlighted. The switch
      // happens only on release, in endTabDrag.
      const btn = tabAtPoint(x);
      if (btn) snapTabBubbleTo(btn);
      else dragTabBubble(x);
      tabDrag.over = btn;
      $$('.tab-btn').forEach(b => b.classList.toggle('drag-over', b === btn));
    };
    tabbar.addEventListener('pointerdown', (ev) => {
      // Right/middle mouse buttons never start a tab press or drag.
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      // No setPointerCapture here — see the note above: capturing on
      // pointerdown swallows the plain click on web.
      tabDrag = { x: ev.clientX, moved: false, over: null, raf: 0, pendingX: null, pendingY: null };
    });
    tabbar.addEventListener('pointermove', (ev) => {
      if (!tabDrag) return;
      if (!tabDrag.moved && Math.abs(ev.clientX - tabDrag.x) > 3) {
        tabDrag.moved = true;
        // A real drag has begun: NOW capture, so moves keep flowing
        // even if the finger/mouse slides off the bar.
        try { tabbar.setPointerCapture(ev.pointerId); } catch (e) {}
      }
      if (!tabDrag.moved) return;
      tabbar.classList.add('is-dragging');
      tabDrag.pendingX = ev.clientX;
      tabDrag.pendingY = ev.clientY;
      if (!tabDrag.raf) tabDrag.raf = requestAnimationFrame(applyTabDrag);
    });
    const endTabDrag = (ev) => {
      if (!tabDrag) return;
      if (tabDrag.raf) cancelAnimationFrame(tabDrag.raf);
      const d = tabDrag;
      tabDrag = null;
      tabbar.classList.remove('is-dragging');
      $$('.tab-btn').forEach(b => b.classList.remove('drag-over'));
      if (d.moved && d.over) {
        // Drag release on a hovered tab: switch to it (as before).
        suppressTabClick = true;
        setTimeout(() => { suppressTabClick = false; }, 80);
        showTab(d.over.dataset.tab);
      } else if (!d.moved) {
        // Plain click/tap, no drag: switch to the tab under the
        // pointer right away. The click event that follows is
        // swallowed (suppressTabClick) so the tab switches once,
        // not twice. Keyboard activation never comes through here —
        // it still uses the buttons' own click handler above.
        const btn = (ev && ev.target && ev.target.closest && ev.target.closest('.tab-btn'))
          || (ev ? tabAtPoint(ev.clientX) : null);
        if (btn) {
          suppressTabClick = true;
          setTimeout(() => { suppressTabClick = false; }, 80);
          showTab(btn.dataset.tab);
        } else {
          positionTabBubble(state.currentTab);
        }
      } else {
        // A drag that went nowhere: glide the bubble back to the
        // tab we are actually on.
        positionTabBubble(state.currentTab);
      }
    };
    tabbar.addEventListener('pointerup', endTabDrag);
    tabbar.addEventListener('pointercancel', () => {
      if (tabDrag && tabDrag.raf) cancelAnimationFrame(tabDrag.raf);
      tabDrag = null;
      tabbar.classList.remove('is-dragging');
      $$('.tab-btn').forEach(b => b.classList.remove('drag-over'));
      positionTabBubble(state.currentTab);
    });
    // The tap that ends a drag would otherwise also fire a click on
    // the tab you started on — swallow it so a drag switches once.
    tabbar.addEventListener('click', (ev) => {
      if (suppressTabClick) { ev.stopPropagation(); ev.preventDefault(); }
    }, true);
    // Keep the bubble on the active tab when the bar resizes
    // (rotation, phone ↔ desktop width) — it measures the tab button
    // each time, so it never drifts off the icon.
    window.addEventListener('resize', () => positionTabBubble(state.currentTab));
  }

  // Swipe left / right across the dashboard to glide between tabs in
  // order (home → search → profile → messages → menu). Swipes that
  // start in a text field, a select or the sideways Featured row are
  // left alone, so typing and scrolling those never switch tabs.
  const appView = $('#view-app');
  if (appView) {
    let swipeStart = null;
    appView.addEventListener('touchstart', (ev) => {
      if (ev.target.closest && ev.target.closest('input, textarea, select, .featured-row')) return;
      const t = ev.changedTouches[0];
      swipeStart = { x: t.clientX, y: t.clientY };
    }, { passive: true });
    appView.addEventListener('touchend', (ev) => {
      if (!swipeStart) return;
      const t = ev.changedTouches[0];
      const dx = t.clientX - swipeStart.x;
      const dy = t.clientY - swipeStart.y;
      swipeStart = null;
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      const i = TAB_ORDER.indexOf(state.currentTab);
      const next = dx < 0 ? i + 1 : i - 1;
      if (next >= 0 && next < TAB_ORDER.length) showTab(TAB_ORDER[next]);
    }, { passive: true });
  }

  // Feed: live search (the feed filters instantly as you type, like the
  // prototype), Jobs/Houses pills, load more.
  let searchTimer = null;
  $('#searchInput').addEventListener('input', (ev) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.feedQuery = ev.target.value.trim();
      loadFeed();
    }, 300);
  });
  $('#searchInput').addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); clearTimeout(searchTimer); state.feedQuery = ev.target.value.trim(); loadFeed(); }
  });
  // Search tab (Instagram-style): same search, results as you type.
  // Typing here runs the same loadFeed as Home, then paints the tab's
  // own results; Enter saves the search in Recents (device only).
  let searchTabTimer = null;
  const searchTabInput = $('#searchTabInput');
  if (searchTabInput) {
    searchTabInput.addEventListener('input', (ev) => {
      clearTimeout(searchTabTimer);
      syncSearchClearBtn();
      searchTabTimer = setTimeout(() => setSearchQuery(ev.target.value), 300);
    });
    searchTabInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault(); clearTimeout(searchTabTimer);
        saveRecentSearch(ev.target.value);
        renderSearchRecents();
        setSearchQuery(ev.target.value);
      }
    });
  }
  const searchTabClear = $('#searchTabClear');
  if (searchTabClear) searchTabClear.addEventListener('click', () => {
    state.feedQuery = ''; state.feedCategory = '';
    const home = $('#searchInput'), tab = $('#searchTabInput');
    if (home) home.value = ''; if (tab) tab.value = '';
    syncSearchClearBtn();
    loadFeed().then(renderSearchResults);
    if (tab) tab.focus();
  });
  const searchClearRecent = $('#searchClearRecent');
  if (searchClearRecent) searchClearRecent.addEventListener('click', () => {
    try { localStorage.removeItem(RECENT_SEARCHES_KEY); } catch (_) {}
    state.searchRecents = [];
    renderSearchRecents();
  });
  $$('[data-search-type]').forEach(chip => {
    chip.addEventListener('click', () => {
      state.searchType = chip.dataset.searchType;
      $$('[data-search-type]').forEach(c => c.classList.toggle('active', c === chip));
      renderSearchResults();
    });
  });
  $$('[data-feed-filter]').forEach(chip => {
    chip.addEventListener('click', () => {
      state.feedFilter = chip.dataset.feedFilter;
      $$('[data-feed-filter]').forEach(c => c.classList.toggle('active', c === chip));
      // Paging is server-side, so switching Jobs/Houses reloads page 0.
      state.feedCategory = '';
      loadFeed();
      saveUiState();
    });
  });
  $('#loadMoreBtn').addEventListener('click', () => loadFeedPage(true));
  // Endless scroll: when the sentinel at the bottom of the feed comes into
  // view, load the next page (same as Load more, but automatic).
  if ('IntersectionObserver' in window) {
    const sentinel = $('#feedSentinel');
    if (sentinel) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          const type = state.feedFilter;
          if (state.feedHasMore[type] && !state.feedLoading) loadFeedPage(true);
        }
      }, { rootMargin: '400px' });
      io.observe(sentinel);
    }
  }
  $('#nearMeBtn').addEventListener('click', toggleNearMe);
  try {
    const savedNear = JSON.parse(localStorage.getItem('hw237_near') || 'null');
    if (savedNear && Number.isFinite(savedNear.lat) && Number.isFinite(savedNear.lng)) {
      state.nearLoc = savedNear; state.nearOn = true;
      const nb = $('#nearMeBtn');
      nb.classList.add('active'); updateNearMeBtn();
    }
  } catch (_) {}
  // Post form: "use my current location" fills city/quarter from the
  // browser location (reverse lookup). Only city/quarter are stored with
  // the listing; exact coordinates are never shown to other users.
  $('#useMyLocationBtn').addEventListener('click', async () => {
    const msg = $('#postMsg');
    if (!navigator.geolocation) { msg.textContent = t('locNoSupport'); msg.className = 'form-msg error'; return; }
    msg.textContent = t('locFinding'); msg.className = 'form-msg';
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const lat = pos.coords.latitude, lng = pos.coords.longitude;
      $('#postLat').value = String(lat); $('#postLng').value = String(lng);
      try {
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 6000);
        const r = await fetch('https://nominatim.openstreetmap.org/reverse?format=json&lat=' + lat + '&lon=' + lng + '&zoom=14&addressdetails=1', { signal: ctl.signal, headers: { Accept: 'application/json' } });
        clearTimeout(t);
        const j = await r.json();
        const a = j.address || {};
        const quarter = a.suburb || a.neighbourhood || a.quarter || a.village || '';
        const city = a.city || a.town || a.municipality || a.county || '';
        if (quarter) $('#postLocation').value = quarter;
        if (city) $('#postCity').value = city;
        msg.textContent = (quarter || city) ? t('locFilled') : t('locNoQuarter');
        msg.className = 'form-msg ok';
      } catch (_) {
        msg.textContent = t('locSavedNoName');
        msg.className = 'form-msg ok';
      }
    }, () => {
      msg.textContent = t('locDeclined');
      msg.className = 'form-msg error';
    }, { timeout: 10000 });
  });

  // Employer / landlord Home: post buttons.
  $('#postJobBtn').addEventListener('click', () => openPostForm('job'));
  $('#postHouseBtn').addEventListener('click', () => openPostForm('house'));

  // Profile edit — PATCH /api/profile (multipart: photo + fields).
  $('#profileForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const msg = $('#profileMsg');
    try {
      const fd = new FormData();
      fd.append('name', $('#pfName').value.trim());
      // Username: picked here, or changed. Same rules as sign-up, and
      // the server still has the final word on whether it is taken.
      const uname = $('#pfUsername').value.trim();
      if (uname) {
        if (!usernameIsValid(uname)) { msg.textContent = t('usernameInvalid'); msg.className = 'form-msg error'; return; }
        fd.append('username', uname.toLowerCase().replace(/^@/, ''));
      }
      fd.append('phone', $('#pfPhone').value.trim());
      fd.append('city', $('#pfCity').value);
      fd.append('bio', $('#pfBio').value.trim());
      fd.append('skills', $('#pfSkills').value.trim());
      fd.append('hasIdCard', $('#pfIdCard').checked ? 'true' : 'false');
      const idNum = $('#pfIdNumber').value.trim();
      if (idNum) fd.append('idCardNumber', idNum); // hashed server-side, never shown in full
      const avatar = $('#avatarInput').files[0];
      if (avatar) fd.append('avatar', avatar); // gallery photo for the profile picture
      if ($('#removeAvatar').checked) fd.append('removeAvatar', 'true');
      const bannerInput = $('#bannerInput');
      const banner = bannerInput && bannerInput.files[0];
      if (banner) fd.append('banner', banner); // cover photo for the profile banner
      if ($('#removeBanner') && $('#removeBanner').checked) fd.append('removeBanner', 'true');
      const data = await api('/api/profile', { method: 'PATCH', isForm: true, body: fd });
      state.user = data.user || data || state.user;
      updateAuthUI();
      msg.textContent = t('profileSaved'); msg.className = 'form-msg ok';
      $('#avatarInput').value = '';
      $('#removeAvatar').checked = false;
      const bannerInputEl = $('#bannerInput');
      if (bannerInputEl) bannerInputEl.value = '';
      const removeBannerEl = $('#removeBanner');
      if (removeBannerEl) removeBannerEl.checked = false;
      loadProfileTab();
    } catch (e) {
      // Photo-service failures say so in plain words (the server key may
      // be wrong in Render) — never a silent failure, never a raw error.
      const friendly = translateServerError(e.message);
      msg.textContent = /photo could not be (saved|read)|photo upload failed|photo service/i.test(e.message)
        ? t('photoFail')
        : (friendly !== e.message ? friendly : t('profileSaveFail') + e.message);
      msg.className = 'form-msg error';
    }
  });

  // Instant photo save: when a photo is picked from the avatar sheet
  // on your own profile (not from inside the edit form), it is saved
  // straight away — PATCH /api/profile with just that one file, no
  // other fields touched — then the profile reloads with the new photo.
  let instantPhotoKind = null; // 'avatar' | 'banner' | null
  async function instantUploadPhoto(kind, file) {
    const fd = new FormData();
    fd.append(kind, file);
    try {
      const data = await api('/api/profile', { method: 'PATCH', isForm: true, body: fd });
      state.user = data.user || data || state.user;
      updateAuthUI();
      toast(t('profileSaved'));
      loadProfileTab();
    } catch (e) {
      toast(t('photoFail'));
    }
  }

  // Profile photo preview as soon as a picture is picked — unless the
  // pick came from the avatar sheet on your own profile (see below):
  // then the new photo is saved at once, no SAVE PROFILE needed.
  $('#avatarInput').addEventListener('change', (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    if (instantPhotoKind === 'avatar') { instantPhotoKind = null; instantUploadPhoto('avatar', file); return; }
    const url = URL.createObjectURL(file);
    $('#avatarPreviewWrap').innerHTML = '<img class="avatar avatar-lg" src="' + url + '" alt="' + esc(t('photoPreviewAlt')) + '">';
  });

  // Banner preview as soon as a cover photo is picked — same instant
  // save when the pick came from the avatar sheet.
  const bannerInputEl = $('#bannerInput');
  if (bannerInputEl) bannerInputEl.addEventListener('change', (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    if (instantPhotoKind === 'banner') { instantPhotoKind = null; instantUploadPhoto('banner', file); return; }
    const url = URL.createObjectURL(file);
    const wrap = $('#bannerPreviewWrap');
    if (wrap) wrap.innerHTML = '<img class="profile-banner-preview" src="' + url + '" alt="' + esc(t('photoPreviewAlt')) + '">';
  });

  // Profile: the edit form folds away so the profile itself is easy to
  // view; POSTS / REVIEWS / SAVED switch what shows below the header.
  const editToggle = $('#profileEditToggle');
  if (editToggle) editToggle.addEventListener('click', () => {
    const form = $('#profileForm');
    form.classList.toggle('hidden');
    updateProfileEditToggle();
    if (!form.classList.contains('hidden')) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  // (No "view as others see it" button: your profile IS the public
  // view — what you see is exactly what everybody else sees. Edit it
  // with EDIT PROFILE above.)

  // Profile-completion nudge: COMPLETE opens the Profile tab with
  // the Edit Profile form open; the x dismisses it for this session.
  // Nothing is blocked — the nudge is only a prompt.
  document.addEventListener('click', (ev) => {
    const go = ev.target.closest ? ev.target.closest('[data-action="complete-profile"]') : null;
    if (go) {
      state.profileNudgeDismissed = true;
      renderProfileNudge();
      showTab('profile');
      openEditProfileForm();
      return;
    }
    const x = ev.target.closest ? ev.target.closest('[data-action="dismiss-profile-nudge"]') : null;
    if (x) {
      state.profileNudgeDismissed = true;
      renderProfileNudge();
      const card = $('#profileCard');
      if (card) { const n = card.querySelector('.profile-nudge'); if (n) n.remove(); }
    }
  });

  // "Pick a username" on a profile that has none yet: open Edit
  // Profile at once and put the cursor in the username box.
  document.addEventListener('click', (ev) => {
    const btn = ev.target.closest ? ev.target.closest('[data-action="pick-username"]') : null;
    if (!btn) return;
    openEditProfileForm();
    const input = $('#pfUsername');
    if (input) input.focus();
  });

  // Banner pencil on your own profile banner: it is the visible sign
  // the banner can be changed. Tapping it opens the Edit Profile form
  // at the banner section and opens the banner file picker.
  document.addEventListener('click', (ev) => {
    const btn = ev.target.closest ? ev.target.closest('.banner-edit-btn') : null;
    if (!btn) return;
    const form = $('#profileForm');
    if (form) { form.classList.remove('hidden'); updateProfileEditToggle(); }
    const bannerEdit = document.querySelector('.banner-edit');
    if (bannerEdit) bannerEdit.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const input = $('#bannerInput');
    if (input) input.click();
  });

  // Instant profile editing from the profile header itself.
  // - The EDIT button on the banner (top-right, visible the moment the
  //   profile opens) opens the Edit Profile form directly — no scrolling
  //   down to the EDIT PROFILE button below.
  // - Tapping your own avatar opens a small sheet at once: change
  //   profile photo / change banner / remove photo / edit profile.
  //   A pick from the sheet saves immediately (see instantUploadPhoto);
  //   a pick from inside the edit form still just previews, as before.
  function openEditProfileForm() {
    const form = $('#profileForm');
    if (!form) return;
    form.classList.remove('hidden');
    updateProfileEditToggle();
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function openPhotoSheet() {
    const sheet = $('#photoSheet');
    if (!sheet) return;
    const removeRow = sheet.querySelector('[data-action="sheet-remove-photo"]');
    if (removeRow) removeRow.classList.toggle('hidden', !state.user || !state.user.avatar_url);
    sheet.classList.remove('hidden');
  }
  function closePhotoSheet() {
    const sheet = $('#photoSheet');
    if (sheet) sheet.classList.add('hidden');
  }
  document.addEventListener('click', (ev) => {
    const target = ev.target.closest ? ev.target.closest('[data-action]') : null;
    if (!target) return;
    const action = target.dataset.action;
    if (action === 'edit-profile') { openEditProfileForm(); return; }
    if (action === 'edit-avatar') { openPhotoSheet(); return; }
    if (action === 'close-photo-sheet') { closePhotoSheet(); return; }
    if (action === 'sheet-change-photo') {
      closePhotoSheet();
      instantPhotoKind = 'avatar';
      // If the picker is cancelled, no change event fires — clear the
      // flag after two minutes so a later pick from inside the edit
      // form previews again instead of saving at once.
      setTimeout(() => { if (instantPhotoKind === 'avatar') instantPhotoKind = null; }, 120000);
      const input = $('#avatarInput');
      if (input) input.click();
      return;
    }
    if (action === 'sheet-change-banner') {
      closePhotoSheet();
      instantPhotoKind = 'banner';
      setTimeout(() => { if (instantPhotoKind === 'banner') instantPhotoKind = null; }, 120000);
      const input = $('#bannerInput');
      if (input) input.click();
      return;
    }
    if (action === 'sheet-edit-profile') { closePhotoSheet(); openEditProfileForm(); return; }
    if (action === 'sheet-remove-photo') {
      closePhotoSheet();
      (async () => {
        try {
          const fd = new FormData();
          fd.append('removeAvatar', 'true');
          const data = await api('/api/profile', { method: 'PATCH', isForm: true, body: fd });
          state.user = data.user || data || state.user;
          updateAuthUI();
          toast(t('profileSaved'));
          loadProfileTab();
        } catch (e) { toast(t('photoFail')); }
      })();
      return;
    }
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      closePhotoSheet();
      // Escape also backs out of the notifications screen.
      const nv = $('#notifView');
      if (nv && !nv.classList.contains('hidden')) closeNotifications();
    }
  });
  $$('.profile-seg').forEach(b => b.addEventListener('click', () => { state.profileSegment = b.dataset.profileSeg; applyProfileSegment(); }));

  // Menu: the mini-profile card jumps to the full Profile tab.
  const menuViewProfile = $('#menuViewProfileBtn');
  if (menuViewProfile) menuViewProfile.addEventListener('click', () => showTab('profile'));

  // Menu / Settings search: type to filter the grouped settings —
  // rows that do not match hide, whole groups hide when nothing in
  // them matches, and a note shows when nothing matches at all.
  // Clearing the search puts everything back (the owner-admin row
  // stays hidden unless the owner is signed in — it is never
  // unhidden by a search).
  const menuSearch = $('#menuSearch');
  if (menuSearch) menuSearch.addEventListener('input', () => {
    const q = menuSearch.value.trim().toLowerCase();
    const panel = $('#tab-menu');
    if (!panel) return;
    let anyVisible = false;
    $$('.settings-group', panel).forEach(group => {
      const rows = $$('.menu-row, .notif-toggle', group).filter(r => r.id !== 'adminRow');
      const rowMatch = rows.some(r => r.textContent.toLowerCase().includes(q));
      const textMatch = group.textContent.toLowerCase().includes(q);
      if (!q || rowMatch) {
        rows.forEach(r => r.classList.toggle('hidden', !!q && !r.textContent.toLowerCase().includes(q)));
        group.classList.remove('hidden');
        anyVisible = true;
      } else if (textMatch) {
        rows.forEach(r => r.classList.remove('hidden'));
        group.classList.remove('hidden');
        anyVisible = true;
      } else {
        group.classList.add('hidden');
      }
    });
    const card = $('#menuProfileCard');
    if (card) card.classList.toggle('hidden', !!q && !card.textContent.toLowerCase().includes(q));
    if (card && !card.classList.contains('hidden')) anyVisible = true;
    const empty = $('#menuSearchEmpty');
    if (empty) empty.classList.toggle('hidden', !q || anyVisible);
  });

  // Listing photo preview as soon as a picture is picked (new post or
  // replacing the photo on edit) — same idea as the profile preview.
  $('#postPhoto').addEventListener('change', (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    $('#photoPreviewWrap').classList.remove('hidden');
    $('#photoPreview').src = URL.createObjectURL(file);
  });

  // Messages thread: back to the conversation list, and reply composer.
  // Back MUST close the thread first: loadConversations() on its own
  // returns immediately while a thread is open (its guard protects the
  // polling list from wiping an open thread), so tapping Back from the
  // Ask HomeWork AI chat used to do nothing at all. Closing the thread
  // (showConversationsList clears state.threadPartner) and then loading
  // the list makes Back work every time, from the AI thread or any chat.
  $('#threadBackBtn').addEventListener('click', () => { showConversationsList(); setMsgSubTab('messages'); loadConversations(); });
  // Messages / Applications sub-tabs at the top of the Messages tab.
  $$('.msg-subtab').forEach(b => b.addEventListener('click', () => setMsgSubTab(b.dataset.msgSubtab)));
  const appDetailBackBtn = $('#appDetailBackBtn');
  if (appDetailBackBtn) appDetailBackBtn.addEventListener('click', () => closeAppDetail());
  $('#threadForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const msg = $('#threadMsg');
    const input = $('#threadInput');
    const sendBtn = ev.currentTarget.querySelector('button[type="submit"]');
    const partner = state.threadPartner;
    if (!partner) { msg.textContent = t('pickConvo'); return; }
    if (!input.value.trim()) return;
    // Ask HomeWork AI thread: the composer asks the AI, it does not
    // send a message to a person — askHomeWork() reads #threadInput.
    // One ask at a time, so a double-tap cannot send the same question twice.
    if (partner.id === AI_PARTNER_ID) {
      if (state.askInFlight) return;
      await askHomeWork();
      input.focus();
      return;
    }
    // One send at a time: the button stays disabled until the server
    // answers, so a slow connection cannot double-send the same text.
    if (sendBtn) sendBtn.disabled = true;
    const text = input.value.trim();
    try {
      await api('/api/messages', { method: 'POST', body: { receiverId: partner.id, body: text } });
      input.value = '';
      msg.textContent = '';
      await loadMessages();
    } catch (e) {
      msg.textContent = t('msgSendFail') + e.message;
      msg.className = 'form-msg error';
      // The message may still have been saved on the server even when
      // the request timed out (Render waking up): re-fetch so the user
      // sees whether it landed, instead of sending it twice.
      try { await loadMessages(); } catch (_) { /* error already shown */ }
    } finally {
      if (sendBtn) sendBtn.disabled = false;
      input.focus();
    }
  });

  // Coming back to the tab refreshes the chat once, so a reply that
  // arrived while the page was hidden shows up immediately.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !state.user || !state.token) return;
    if (state.threadPartner) loadMessages();
    else if (!$('#tab-messages').classList.contains('hidden') && !$('#conversationsView').classList.contains('hidden')) loadConversations();
  });

  // Voice note in Messages: MediaRecorder -> POST /api/messages/voice.
  let voiceRecorder = null, voiceChunks = [], voiceStream = null;
  const voiceBtn = $('#voiceBtn');
  if (voiceBtn) voiceBtn.addEventListener('click', async () => {
    const vmsg = $('#voiceMsg');
    if (voiceRecorder && voiceRecorder.state === 'recording') {
      voiceRecorder.stop();
      return;
    }
    if (!state.threadPartner) { vmsg.textContent = t('pickConvo'); return; }
    // Ask HomeWork AI thread: voice means speech-to-text, not a voice
    // note — the AI is not a person, so there is nothing to send it.
    // Speak, and the words go into the AI composer as a question.
    if (isAiThread()) {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { vmsg.textContent = t('voiceNotSupported'); return; }
      try {
        const rec = new SR();
        rec.lang = currentLang === 'fr' ? 'fr-FR' : currentLang === 'pidgin' ? 'en-NG' : 'en-US';
        rec.interimResults = false; rec.maxAlternatives = 1;
        vmsg.textContent = t('askListening');
        voiceBtn.innerHTML = iconSvg('stop') + ' STOP';
        rec.onresult = async (ev) => {
          const said = ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
          vmsg.textContent = '';
          const inp = $('#threadInput');
          if (said && inp) { inp.value = said; await askHomeWork(); inp.focus(); }
        };
        rec.onerror = () => { vmsg.textContent = t('voiceMicFail'); voiceBtn.innerHTML = iconSvg('mic'); };
        rec.onend = () => { voiceBtn.innerHTML = iconSvg('mic'); };
        rec.start();
      } catch (e) { vmsg.textContent = t('voiceMicFail'); voiceBtn.innerHTML = iconSvg('mic'); }
      return;
    }
    if (!window.MediaRecorder) { vmsg.textContent = t('voiceNotSupported'); return; }
    try {
      voiceStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceChunks = [];
      voiceRecorder = new MediaRecorder(voiceStream);
      voiceRecorder.ondataavailable = (ev) => { if (ev.data && ev.data.size) voiceChunks.push(ev.data); };
      voiceRecorder.onstop = async () => {
        voiceBtn.innerHTML = iconSvg('mic');
        voiceStream.getTracks().forEach(t => t.stop());
        const blob = new Blob(voiceChunks, { type: voiceRecorder.mimeType || 'audio/webm' });
        if (!blob.size) { vmsg.textContent = t('voiceNothing'); return; }
        vmsg.textContent = t('voiceSending');
        try {
          const fd = new FormData();
          fd.append('audio', blob, 'voice-note.webm');
          fd.append('receiverId', state.threadPartner.id);
          await api('/api/messages/voice', { method: 'POST', isForm: true, body: fd });
          vmsg.textContent = t('voiceSent');
          await loadMessages();
        } catch (e) {
          // A voice-note storage failure is a photo-service failure too —
          // plain words, never the raw server error.
          vmsg.textContent = /voice note could not be saved|voice note upload failed/i.test(e.message)
            ? t('voiceStorageFail')
            : t('voiceFail') + e.message;
        }
      };
      voiceRecorder.start();
      voiceBtn.innerHTML = iconSvg('stop') + ' STOP';
      vmsg.textContent = t('voiceRecording');
    } catch (e) { vmsg.textContent = t('voiceMicFail'); }
  });

  // Notifications bell -> its own screen (not a bottom tab, not Menu).
  const bell = $('#notifBell');
  if (bell) bell.addEventListener('click', () => openNotifications());
  const notifBackBtn = $('#notifBackBtn');
  if (notifBackBtn) notifBackBtn.addEventListener('click', () => closeNotifications());
  const markAll = $('#markAllReadBtn');
  if (markAll) markAll.addEventListener('click', async () => { try { await api('/api/notifications/read-all', { method: 'POST' }); await loadNotifications(); } catch (e) { toast(t('notifReadFail') + e.message); } });

  // Notification settings switches (Menu): each flip saves to the server.
  const notifSwitches = { notifSetMessages: 'messages', notifSetListings: 'new_listings', notifSetApplications: 'applications', notifSetSaved: 'saved_searches' };
  Object.keys(notifSwitches).forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', () => saveNotifSettings({ [notifSwitches[id]]: el.checked }));
  });
  const notifBrowserBtn = $('#notifBrowserBtn');
  if (notifBrowserBtn) notifBrowserBtn.addEventListener('click', enableBrowserNotifs);

  // Save this search (seeker Home).
  const saveSearchBtn = $('#saveSearchBtn');
  if (saveSearchBtn) saveSearchBtn.addEventListener('click', async () => {
    const q = ($('#searchInput') || {}).value ? $('#searchInput').value.trim() : '';
    const city = state.user && state.user.city ? state.user.city : 'Douala';
    const maxPrice = window.prompt(t('maxPricePrompt'));
    try {
      await api('/api/saved-searches', { method: 'POST', body: { query: q || null, city, maxPrice: maxPrice ? Number(maxPrice) : null, listingType: state.feedFilter === 'house' ? 'house' : 'job' } });
      toast(t('searchSaved'));
      await loadSavedSearches();
    } catch (e) { toast(t('searchSaveFail') + e.message); }
  });

  // Map view: listings grouped by place (no GPS stored or invented).
  const mapBtn = $('#mapToggleBtn');
  if (mapBtn) mapBtn.addEventListener('click', () => {
    state.mapMode = !state.mapMode;
    updateMapBtn();
    renderMapView();
  });

  // Public profile overlay: back to where we came from.
  $('#userProfileBackBtn').addEventListener('click', () => {
    if (userProfileReturn === 'detail' && state.currentListing) openDetail(state.currentListing.type, state.currentListing.data);
    else { showView('app'); showTab('home'); }
  });

  // Logout.
  $('#logoutBtn').addEventListener('click', logout);

  // Account security: show/hide password eye on every password field.
  $$('[data-eye]').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.eye);
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.innerHTML = iconSvg(show ? 'eyeOff' : 'eye');
      btn.setAttribute('aria-label', show ? t('pwHide') : t('pwShow'));
    });
  });
  // Live strength checklists under the password fields.
  wirePwRules('registerPassword', 'registerPassword2', 'registerPwRules');
  wirePwRules('resetPassword', 'resetPassword2', 'resetPwRules');
  wirePwRules('changePwNew', 'changePwNew2', 'changePwRules');

  // 2FA code step after log-in (password was right, code still needed).
  const twoFaLoginBtn = $('#twoFactorLoginBtn');
  if (twoFaLoginBtn) twoFaLoginBtn.addEventListener('click', async () => {
    const msg = $('#twoFactorLoginMsg');
    const code = ($('#twoFactorLoginCode') || {}).value || '';
    if (!state.twoFactorTemp) { if (msg) { msg.textContent = t('twoFactorBadCode'); msg.className = 'form-msg error'; } return; }
    if (msg) { msg.textContent = t('sending'); msg.className = 'form-msg'; }
    try {
      const data = await api('/api/auth/2fa/verify', { method: 'POST', body: { tempToken: state.twoFactorTemp, code: code.trim() } });
      state.twoFactorTemp = null;
      const dashTab = state.dashTab; state.dashTab = null;
      await afterAuth(data, t('welcomeBack'));
      openDashboardTab(dashTab);
    } catch (e) {
      if (msg) { msg.textContent = e.message; msg.className = 'form-msg error'; }
    }
  });

  // Menu → Security: 2FA setup / enable / disable.
  const twoFaSetupBtn = $('#twoFaSetupBtn');
  if (twoFaSetupBtn) twoFaSetupBtn.addEventListener('click', startTwoFaSetup);
  const twoFaEnableBtn = $('#twoFaEnableBtn');
  if (twoFaEnableBtn) twoFaEnableBtn.addEventListener('click', async () => {
    const msg = $('#twoFaMsg');
    const code = ($('#twoFaCode') || {}).value || '';
    if (msg) { msg.textContent = t('sending'); msg.className = 'form-msg'; }
    try {
      const d = await api('/api/auth/2fa/enable', { method: 'POST', body: { code: code.trim() } });
      const box = $('#twoFaBackupBox');
      const list = $('#twoFaBackupList');
      if (box && list && Array.isArray(d.backupCodes)) {
        list.textContent = d.backupCodes.join('  ');
        box.classList.remove('hidden');
      }
      const setupBox = $('#twoFaSetupBox');
      if (setupBox) setupBox.classList.add('hidden');
      if (msg) { msg.textContent = t('twoFactorEnabled'); msg.className = 'form-msg ok'; }
      loadTwoFaStatus();
    } catch (e) {
      if (msg) { msg.textContent = t('twoFactorEnableFail') + e.message; msg.className = 'form-msg error'; }
    }
  });
  const twoFaDisableBtn = $('#twoFaDisableBtn');
  if (twoFaDisableBtn) twoFaDisableBtn.addEventListener('click', () => {
    const box = $('#twoFaDisableBox');
    if (box) box.classList.remove('hidden');
  });
  const twoFaDisableConfirm = $('#twoFaDisableConfirmBtn');
  if (twoFaDisableConfirm) twoFaDisableConfirm.addEventListener('click', async () => {
    const msg = $('#twoFaDisableMsg');
    if (msg) { msg.textContent = t('sending'); msg.className = 'form-msg'; }
    try {
      await api('/api/auth/2fa/disable', { method: 'POST', body: {
        password: ($('#twoFaDisablePw') || {}).value || '',
        code: ($('#twoFaDisableCode') || {}).value || '',
      } });
      const box = $('#twoFaDisableBox');
      if (box) box.classList.add('hidden');
      const backup = $('#twoFaBackupBox');
      if (backup) backup.classList.add('hidden');
      if (msg) { msg.textContent = t('twoFactorDisabled'); msg.className = 'form-msg ok'; }
      loadTwoFaStatus();
    } catch (e) {
      if (msg) { msg.textContent = t('twoFactorDisableFail') + e.message; msg.className = 'form-msg error'; }
    }
  });

  // Menu → Security: change password (in Settings, logged in).
  const changePwForm = $('#changePwForm');
  if (changePwForm) changePwForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const msg = $('#changePwMsg');
    const cur = ($('#changePwCurrent') || {}).value || '';
    const p1 = ($('#changePwNew') || {}).value || '';
    const p2 = ($('#changePwNew2') || {}).value || '';
    if (p1 !== p2) { if (msg) { msg.textContent = t('pwMismatch'); msg.className = 'form-msg error'; } return; }
    if (!pwIsStrong(p1)) { if (msg) { msg.textContent = t('pwWeak'); msg.className = 'form-msg error'; } return; }
    if (msg) { msg.textContent = t('sending'); msg.className = 'form-msg'; }
    try {
      const d = await api('/api/auth/change-password', { method: 'POST', body: { currentPassword: cur, newPassword: p1, newPasswordConfirm: p2 } });
      // The server signs other devices out; this device gets a fresh token.
      if (d.token) { state.token = d.token; localStorage.setItem('hw237_token', d.token); }
      changePwForm.reset();
      wirePwRules('changePwNew', 'changePwNew2', 'changePwRules');
      if (msg) { msg.textContent = t('passwordChangedOk'); msg.className = 'form-msg ok'; }
    } catch (e) {
      if (msg) { msg.textContent = t('changePasswordFail') + e.message; msg.className = 'form-msg error'; }
    }
  });

  // Menu → Security: log out everywhere.
  const logoutAllBtn = $('#logoutAllBtn');
  if (logoutAllBtn) logoutAllBtn.addEventListener('click', async () => {
    const msg = $('#logoutAllMsg');
    try {
      await api('/api/auth/logout-all', { method: 'POST', body: {} });
      logout();
      toast(t('logoutAllDone'));
    } catch (e) {
      if (msg) { msg.textContent = t('logoutAllFail') + e.message; msg.className = 'form-msg error'; }
    }
  });

  // Menu → Security: delete account (confirmation panel, then password + DELETE).
  const deleteAccountBtn = $('#deleteAccountBtn');
  if (deleteAccountBtn) deleteAccountBtn.addEventListener('click', () => {
    const box = $('#deleteAccountBox');
    if (box) box.classList.toggle('hidden');
  });
  const deleteAccountConfirmBtn = $('#deleteAccountConfirmBtn');
  if (deleteAccountConfirmBtn) deleteAccountConfirmBtn.addEventListener('click', async () => {
    const msg = $('#deleteMsg');
    if (msg) { msg.textContent = t('sending'); msg.className = 'form-msg'; }
    try {
      await api('/api/auth/account', { method: 'DELETE', body: {
        password: ($('#deletePw') || {}).value || '',
        confirmText: ($('#deleteConfirmText') || {}).value || '',
      } });
      logout();
      toast(t('deleteAccountDone'));
    } catch (e) {
      if (msg) { msg.textContent = t('deleteAccountFail') + e.message; msg.className = 'form-msg error'; }
    }
  });

  // Post / edit form — POST /api/jobs|houses, PATCH /api/jobs|houses/:id (multipart).
  $('#postForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const msg = $('#postMsg');
    const kind = $('#postKind').value;
    const editId = $('#postEditId').value;
    msg.textContent = editId ? t('saving') : t('publishing');
    msg.className = 'form-msg';
    try {
      const fd = buildListingFormData(kind);
      if (editId) {
        await api('/api/' + (kind === 'job' ? 'jobs' : 'houses') + '/' + encodeURIComponent(editId), {
          method: 'PATCH', isForm: true, body: fd,
        });
        toast(t('updated'));
      } else {
        await api('/api/' + (kind === 'job' ? 'jobs' : 'houses'), {
          method: 'POST', isForm: true, body: fd,
        });
        toast(t('published'));
      }
      showView('app'); showTab('home');
      await loadFeed();
    } catch (e) {
      // Photo failures already arrive in plain words from the server —
      // show them as-is, never a raw server error.
      msg.textContent = /photo could not be (saved|read)|photo upload failed|too big|only image files/i.test(e.message)
        ? e.message
        : t('postSaveFail') + e.message;
      msg.className = 'form-msg error';
    }
  });

  // Contact form — POST /api/contact
  $('#contactForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const msg = $('#contactMsg');
    try {
      await api('/api/contact', {
        method: 'POST',
        body: {
          name: formValue(ev.target, 'name'),
          email: formValue(ev.target, 'email'),
          message: formValue(ev.target, 'message'),
        },
      });
      msg.textContent = t('contactThanks'); msg.className = 'form-msg ok';
      ev.target.reset();
    } catch (e) {
      msg.textContent = t('contactFail') + e.message; msg.className = 'form-msg error';
    }
  });

  // Admin: downloads + refresh.
  $('#dlCsvBtn').addEventListener('click', () => downloadAdmin('csv'));
  $('#dlJsonBtn').addEventListener('click', () => downloadAdmin('json'));
  $('#adminRefreshBtn').addEventListener('click', loadAdmin);

  // First paint: health + stats + live preview, then restore a saved login if there is one.
  loadHealth();
  loadStats();
  loadLandingPreview();
  initScrollReveals();

  // Landing feed preview tabs (Jobs / Houses).
  document.querySelectorAll('[data-landing-tab]').forEach(btn => {
    btn.addEventListener('click', () => { landingTab = btn.getAttribute('data-landing-tab'); renderLandingPreview(); });
  });
  // A login token exists: the user is logged in, so a refresh NEVER
  // sends them back to the landing/welcome page, under any circumstance.
  // Restore the dashboard at once from the saved place (tab, feed
  // filter/mode) — even before /api/auth/me answers — then confirm the
  // token. Only a genuinely invalid token ('invalid') sends them to the
  // landing page; a network failure ('offline') keeps them on the
  // dashboard and retries, because the login is still valid.
  // The ONLY way back to the landing page is a deliberate tap
  // (Menu → "View Landing Page").
  if (state.token) {
    const savedUi = readUiState();
    const fromDashboardTab = new URLSearchParams(window.location.search).get('dashboard') === '1';
    const restoreDashboard = (tab) => {
      if (savedUi.feedFilter === 'job' || savedUi.feedFilter === 'house') {
        state.feedFilter = savedUi.feedFilter;
        $$('[data-feed-filter]').forEach(c => c.classList.toggle('active', c.dataset.feedFilter === state.feedFilter));
      }
      if (savedUi.roleChoice) state.roleChoice = savedUi.roleChoice;
      showView('app');
      showTab(['home', 'search', 'profile', 'messages', 'menu'].includes(tab) ? tab : 'home');
      loadFeed(); loadApplications();
    };
    // First time after sign-up/log-in (?dashboard=1, seeker, no choice
    // saved yet): the Find Work / Find a Home chooser, decided once
    // loadMe confirms the role below. Until then the dashboard is
    // already restored above, so the page never flashes the landing
    // page while the token is checked.
    // A refresh always lands straight on the Home feed — never on
    // Menu/Settings (the saved tab is ignored on boot; the tab is
    // still saved for in-session navigation). The strict rule still
    // holds: a refresh never shows the landing/welcome page.
    restoreDashboard('home');
    clearDashboardParam();
    loadMe().then((status) => {
      if (status === 'invalid') { showView('landing'); return; }
      if (status === 'offline') {
        // Still logged in — stay on the dashboard and try once more.
        setTimeout(async () => {
          const retry = await loadMe();
          if (retry === 'ok') { restoreDashboard('home'); }
          else if (retry === 'invalid') showView('landing');
        }, 8000);
        return;
      }
      // Token confirmed. Seekers who have never picked Find Work /
      // Find a Home get the chooser once; everyone else (and seekers who
      // already picked) stays on the dashboard they were restored to.
      if (state.user && state.user.role === 'seeker' && !readUiState().roleChoice && fromDashboardTab) {
        $('#roleWelcome').textContent = t('welcomeTitle').replace(/!$/, '') + ', ' + (state.user.name || '').toUpperCase() + '!';
        showView('role');
        return;
      }
      restoreDashboard('home');
    });
  }

  // Ask HomeWork AI — the Home box is gone; the small ASK AI button at
  // the edge of the sticky Home search bar opens the AI chat thread in
  // Messages. Text question -> POST /api/ask -> answer + live cards.
  // Chat-style: the conversation stays in the session for follow-ups.
  $('#askAiHomeBtn').addEventListener('click', () => openThread(AI_PARTNER_ID, t('askTitle'), null, false));

  // Forgot password — 6-digit code (2026-12-10). "Forgot password?"
  // asks for the code: the site sends a 6-digit code to the account's
  // email, the user enters it here with a new password. The ONLY
  // place a code exists in the app — there is no code at sign-up or
  // log-in. ?reset=TOKEN still works for the one-time reset link the
  // owner shares when email sending is not set up yet.
  $('#forgotLink').addEventListener('click', () => {
    $('#loginForm').classList.add('hidden');
    $('#resetForm').classList.add('hidden');
    $('#forgotForm').classList.remove('hidden');
  });
  $('#forgotBack').addEventListener('click', () => {
    $('#forgotForm').classList.add('hidden');
    $('#loginForm').classList.remove('hidden');
  });
  $('#forgotForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const msg = $('#forgotMsg');
    msg.textContent = t('sending'); msg.className = 'form-msg';
    try {
      const idValue = $('#forgotEmail').value.trim();
      const data = await api('/api/auth/forgot-password', { method: 'POST', body: { email: idValue } });
      // The reply never says whether the account exists. Show the
      // code step anyway — a wrong code simply will not work, and the
      // user can ask for a new one. If email sending is not set up,
      // the reply says so plainly instead of pretending a code went out.
      msg.textContent = data.message || t('forgotCodeLead');
      msg.className = 'form-msg ok';
      state.forgotIdentifier = idValue;
      state.resetToken = null;
      const codeRow = $('#resetCodeRow');
      if (codeRow) codeRow.classList.remove('hidden');
      const resendBtn = $('#resetResendBtn');
      if (resendBtn) resendBtn.classList.remove('hidden');
      const lead = $('#resetLead');
      if (lead) lead.textContent = t('forgotCodeLead');
      $('#forgotForm').classList.add('hidden');
      $('#resetForm').classList.remove('hidden');
      const codeInput = $('#resetCode');
      if (codeInput) codeInput.focus();
    } catch (e) {
      msg.textContent = t('forgotSendFail') + translateServerError(e.message); msg.className = 'form-msg error';
    }
  });
  $('#resetResendBtn').addEventListener('click', async () => {
    const msg = $('#resetMsg');
    if (!state.forgotIdentifier) return;
    msg.textContent = t('sending'); msg.className = 'form-msg';
    try {
      const data = await api('/api/auth/forgot-password', { method: 'POST', body: { email: state.forgotIdentifier } });
      msg.textContent = data.message || t('forgotCodeLead'); msg.className = 'form-msg ok';
    } catch (e) {
      msg.textContent = t('forgotSendFail') + translateServerError(e.message); msg.className = 'form-msg error';
    }
  });
  $('#resetForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const msg = $('#resetMsg');
    const p1 = $('#resetPassword').value, p2 = $('#resetPassword2').value;
    if (p1 !== p2) { msg.textContent = t('resetMismatch'); msg.className = 'form-msg error'; return; }
    if (!pwIsStrong(p1)) { msg.textContent = t('pwWeak'); msg.className = 'form-msg error'; return; }
    msg.textContent = t('settingPassword'); msg.className = 'form-msg';
    try {
      let data;
      if (state.resetToken) {
        // Owner-shared one-time reset link (?reset=TOKEN).
        data = await api('/api/auth/reset-password', { method: 'POST', body: { token: state.resetToken, password: p1 } });
      } else {
        // The normal forgot-password flow: 6-digit code + new password.
        const code = ($('#resetCode').value || '').trim();
        if (!/^\d{6}$/.test(code)) { msg.textContent = t('resetCodeBad'); msg.className = 'form-msg error'; return; }
        data = await api('/api/auth/reset-password-with-code', { method: 'POST', body: { identifier: state.forgotIdentifier, code, password: p1, passwordConfirm: p2 } });
      }
      msg.textContent = data.message || t('passwordChanged'); msg.className = 'form-msg ok';
      setTimeout(() => { $('#resetForm').classList.add('hidden'); $('#loginForm').classList.remove('hidden'); setAuthTab('login'); showView('auth'); toast(t('passwordChanged')); }, 1200);
    } catch (e) {
      msg.textContent = t('resetFail') + translateServerError(e.message); msg.className = 'form-msg error';
    }
  });
  // ?reset=TOKEN — open the reset form straight away (owner-shared link).
  const resetToken = new URLSearchParams(window.location.search).get('reset');
  if (resetToken) {
    state.resetToken = resetToken;
    showView('auth'); setAuthTab('login');
    $('#loginForm').classList.add('hidden');
    $('#forgotForm').classList.add('hidden');
    const codeRow = $('#resetCodeRow');
    if (codeRow) codeRow.classList.add('hidden');
    const resendBtn = $('#resetResendBtn');
    if (resendBtn) resendBtn.classList.add('hidden');
    const lead = $('#resetLead');
    if (lead) lead.textContent = t('newPassLead');
    $('#resetForm').classList.remove('hidden');
  }
  // #oauth-token=<jwt> — Google/Facebook sent the browser back here after
  // sign-in. The token travels in the hash (never sent to the server or
  // logged), so pick it up, save it like a normal login, and strip it.
  const oauthHash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const oauthToken = oauthHash.get('oauth-token');
  const oauth2fa = oauthHash.get('oauth-2fa');
  const oauthErr = oauthHash.get('oauth-error');
  if (oauthToken || oauth2fa || oauthErr) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
    if (oauthToken) {
      state.token = oauthToken;
      localStorage.setItem('hw237_token', oauthToken);
      loadMe().then(() => { restoreDashboard('home'); toast(t('welcomeBack')); });
    } else if (oauth2fa) {
      state.twoFactorTemp = oauth2fa;
      showView('auth'); setAuthTab('login');
      $('#twoFactorLoginBox').classList.remove('hidden');
      toast(t('twoFactorLoginLead'));
    } else {
      showView('auth'); setAuthTab('login');
      $('#loginMsg').textContent = oauthErr;
      $('#loginMsg').className = 'form-msg error';
    }
  }
  // No social sign-in buttons any more (2026-12-10): Google and
  // Facebook sign-in are removed from both forms until they work.
  // The server OAuth routes stay dormant; nothing here wires a
  // [data-oauth] button because none exists.
}

document.addEventListener('DOMContentLoaded', init);
