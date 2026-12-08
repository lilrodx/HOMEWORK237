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
function fcfa(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return 'Price on request';
  return n.toLocaleString('en-US') + ' FCFA';
}

/** "2 hours ago" style time — used on cards and in messages. */
function timeAgo(value) {
  const t = new Date(value || 0).getTime();
  if (!t) return '';
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + ' min ago';
  if (s < 86400) return Math.floor(s / 3600) + ' h ago';
  if (s < 86400 * 7) return Math.floor(s / 86400) + ' d ago';
  return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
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
  feedCategory: '',    // popular-tab filter: job category or house type
  nearOn: false,       // "Near me" toggle: sort nearest first
  nearLoc: null,       // { lat, lng } from browser geolocation (never sent to other users)
  nearCityFallback: null, // city on the profile, used when location is declined
  askHistory: [],      // Ask HomeWork conversation: { role: 'user'|'helper', text }
  feedQuery: '',
  roleChoice: null,    // 'work' | 'home', picked on the role screen
  currentListing: null,// { type: 'job'|'house', data } open in the detail view
  adminData: null,     // GET /api/admin/overview result
  threadPartner: null, // { id, name, avatar_url } — open Messages thread
  myJobs: [],          // employer's own jobs (Home)
  myHouses: [],        // landlord's own houses (Home)
  notifications: [],  // in-app notifications (bell)
  unreadNotif: 0,
  payments: [],       // MTN/Orange test payment intents
  savedSearches: [],  // saved searches / alerts
  mapMode: false,     // map view = listings grouped by place
  feedMode: 'list',   // 'list' (cards) or 'reel' (full-screen swipe, one by one)
  reelCount: 0,       // reel cards already rendered for the current filter
  likes: new Set(),   // "job:12" / "house:7" ids the user liked
  featured: [],       // newest jobs + houses for the Featured row
};

const OWNER_EMAIL = 'marcrodneyxx@gmail.com';
const isOwner = () => state.user && state.user.email === OWNER_EMAIL;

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

  const res = await fetch(path, {
    method: opts.method || 'GET',
    headers,
    body: opts.isForm ? opts.body : (opts.body ? JSON.stringify(opts.body) : undefined),
  });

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
  if (topBtn) topBtn.textContent = dark ? '☀️' : '🌙';
  const menuBtn = $('#themeToggleMenu');
  if (menuBtn) menuBtn.textContent = dark ? 'SWITCH TO LIGHT' : 'SWITCH TO DARK';
}
function toggleTheme() {
  const now = document.documentElement.getAttribute('data-theme') || 'light';
  applyTheme(now === 'dark' ? 'light' : 'dark');
}

/* ---------- view switching (no page reloads) ---------- */

const VIEWS = ['landing', 'auth', 'role', 'app', 'detail', 'userprofile', 'post', 'admin'];
function showView(name) {
  VIEWS.forEach(v => {
    const el = $('#view-' + v);
    if (el) el.classList.toggle('hidden', v !== name);
  });
  // The top nav and auth buttons only make sense on the landing page.
  const onLanding = name === 'landing';
  $('#topnav').classList.toggle('hidden', !onLanding && !!state.user);
  window.scrollTo({ top: 0 });
}

/** Switch the dashboard tab: home | profile | messages | menu. */
function showTab(tab) {
  ['home', 'profile', 'messages', 'menu'].forEach(t => {
    const panel = $('#tab-' + t);
    if (panel) panel.classList.toggle('hidden', t !== tab);
  });
  $$('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  const titles = {
    home: state.user && state.user.role === 'employer' ? 'YOUR JOBS & APPLICATIONS'
      : state.user && state.user.role === 'landlord' ? 'YOUR HOUSES & AVAILABILITY'
      : 'FIND WORK OR FIND A HOME',
    profile: 'MY PROFILE', messages: 'MESSAGES', menu: 'MENU / SETTINGS',
  };
  $('#dashTitle').textContent = titles[tab] || 'HOME';
  $('#dashSub').textContent = tab === 'home' && (!state.user || state.user.role === 'seeker')
    ? 'Near ' + (state.user && state.user.city ? state.user.city : 'Douala') + ' and across Cameroon — newest first'
    : '';
  if (tab === 'home') { renderHome(); loadSavedSearches(); }
  if (tab === 'profile') loadProfileTab();
  if (tab === 'messages') loadConversations();
  if (tab === 'menu') { loadNotifications(); loadPayments(); }
}

/* ---------- landing: health + live stats ---------- */

async function loadHealth() {
  try {
    const data = await api('/api/health'); // GET /api/health
    $('#healthLine').textContent = 'Server status: ' + esc(data.status || data.message || 'online');
  } catch (e) {
    $('#healthLine').textContent = 'Server status: could not reach the server right now.';
  }
}

async function loadStats() {
  try {
    const s = await api('/api/stats'); // GET /api/stats
    // Only numbers the API itself returns are shown — nothing invented.
    $('#statJobs').textContent = s.jobs ?? s.totalJobs ?? s.jobCount ?? '—';
    $('#statHouses').textContent = s.houses ?? s.totalHouses ?? s.houseCount ?? '—';
    $('#statUsers').textContent = s.users ?? s.totalUsers ?? s.userCount ?? '—';
    $('#statsNote').textContent = 'Live numbers from HomeWork237.';
  } catch (e) {
    $('#statsNote').textContent = 'Live stats are unavailable right now — please try again later.';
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

function renderLandingPreview() {
  const wrap = $('#landingPreview');
  const status = $('#landingPreviewStatus');
  if (!wrap) return;
  const isJobs = landingTab === 'jobs';
  const items = (isJobs ? landingData.jobs : landingData.houses) || [];
  document.querySelectorAll('[data-landing-tab]').forEach(btn => {
    const active = btn.getAttribute('data-landing-tab') === landingTab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  if (items === null) { status.textContent = 'Loading live listings…'; return; }
  if (!items.length) {
    status.textContent = '';
    wrap.innerHTML =
      '<div class="empty-state">' +
        '<div class="empty-icon" aria-hidden="true">' + (isJobs ? '💼' : '🏠') + '</div>' +
        '<p>' + (isJobs
          ? 'No jobs posted yet — be the first employer to post one.'
          : 'No houses listed yet — be the first landlord to list one.') + '</p>' +
        '<button class="btn btn-primary" type="button" data-nav="register">' +
          (isJobs ? 'CREATE AN EMPLOYER ACCOUNT' : 'CREATE A LANDLORD ACCOUNT') +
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
    const company = isJob ? (item.company || item.employer_name || '') : (item.house_type || item.landlord_name || '');
    const statusTxt = (item.status || 'available').toLowerCase();
    const card = document.createElement('article');
    card.className = 'listing-card';
    card.tabIndex = 0;
    card.innerHTML =
      (photo
        ? '<img src="' + esc(photo) + '" alt="" loading="lazy">'
        : '<div class="listing-photo-placeholder">' + (isJob ? '💼' : '🏠') + ' ' + esc(isJob ? (item.category || 'JOB') : (item.house_type || 'HOUSE')) + '</div>') +
      '<div class="listing-body">' +
        '<span class="badge badge-' + esc(landingTab === 'jobs' ? 'job' : 'house') + '">' + esc(isJob ? 'JOB' : 'HOUSE') + '</span> ' +
        '<span class="badge badge-' + esc(statusTxt) + '">' + esc(statusTxt) + '</span>' +
        '<h3>' + esc(item.title || '(No title)') + '</h3>' +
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
  } catch (e) {
    landingData = { jobs: [], houses: [] };
    $('#landingPreviewStatus').textContent = 'Live listings are unavailable right now — please try again later.';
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

/** GET /api/auth/me — who is logged in? */
async function loadMe() {
  try {
    const data = await api('/api/auth/me');
    state.user = data.user || data; // API returns the user object directly
  } catch (e) {
    state.user = null;
    state.token = null;
    localStorage.removeItem('hw237_token');
  }
  updateAuthUI();
}

function updateAuthUI() {
  const loggedIn = !!state.user;
  $('#authButtons').classList.toggle('hidden', loggedIn);
  const chip = $('#userChip');
  chip.classList.toggle('hidden', !loggedIn);
  if (loggedIn) {
    chip.textContent = 'Hi, ' + (state.user.name || state.user.email);
    const pill = $('#rolePill');
    const roleLabel = { seeker: 'JOB SEEKER', employer: 'EMPLOYER', landlord: 'LANDLORD' }[(state.user.role || 'seeker')] || 'JOB SEEKER';
    pill.textContent = roleLabel;
    pill.classList.remove('hidden');
    $('#menuRole').textContent = (state.user.role || 'seeker').toUpperCase();
    $('#menuEmail').textContent = state.user.email || '';
    $('#adminRow').classList.toggle('hidden', !isOwner());
  } else {
    $('#rolePill').classList.add('hidden');
  }
  if (loggedIn) loadNotifications();
}

function logout() {
  state.token = null;
  state.user = null;
  state.saved.clear();
  localStorage.removeItem('hw237_token');
  updateAuthUI();
  showView('landing');
  loadStats();
  loadLandingPreview();
  toast('Logged out. See you soon!');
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
  state.reelCount = 0;
  state.feedTotals = { job: 0, house: 0 };
  $('#feedStatus').textContent = 'Loading listings…';
  await loadFeedPage(false);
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
    if (!items.length) { row.innerHTML = '<p class="dim">No featured listings yet.</p>'; return; }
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
        '<span class="featured-new">NEW</span></span>' +
        '<span class="featured-label">' + esc(item.title || '') + '</span>' +
        '<span class="featured-price">' + esc(item._type === 'job' ? fcfa(item.pay_amount) : fcfa(item.price_amount)) + '</span>';
      chip.addEventListener('click', () => openDetail(item._type, item));
      row.appendChild(chip);
    });
  } catch (e) {
    row.innerHTML = '<p class="dim">Could not load featured listings.</p>';
  }
}

/** Like / unlike a job or house. Quick ❤️ on the card and in the reel. */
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
    toast('Could not like: ' + e.message);
  }
}
/** Load one page of the feed. append=false replaces (new search/filter);
    append=true adds the next page (endless scroll / Load more). */
async function loadFeedPage(append) {
  if (state.feedLoading) return;
  state.feedLoading = true;
  $('#feedLoading').classList.remove('hidden');
  const page = append ? state.feedPage + 1 : 0;
  try {
    const [jobsData, housesData] = await Promise.all([
      api('/api/jobs?' + feedQueryString('job', page)),
      api('/api/houses?' + feedQueryString('house', page)),
    ]);
    const jobs = itemsOf(jobsData), houses = itemsOf(housesData);
    if (append) { state.jobs = state.jobs.concat(jobs); state.houses = state.houses.concat(houses); }
    else { state.jobs = jobs; state.houses = houses; }
    state.feedPage = page;
    state.feedTotals.job = typeof jobsData.total === 'number' ? jobsData.total : state.jobs.length;
    state.feedTotals.house = typeof housesData.total === 'number' ? housesData.total : state.houses.length;
    state.feedHasMore.job = jobsData.hasMore === true;
    state.feedHasMore.house = housesData.hasMore === true;
  } catch (e) {
    $('#feedStatus').textContent = 'Could not load listings: ' + e.message;
  } finally {
    state.feedLoading = false;
    $('#feedLoading').classList.add('hidden');
  }
  renderFeed();
}

/** One listing card, like the prototype: photo first, title, status badge,
    company, location + time-ago, FCFA pay/rent pill, Save toggle in the
    footer. Tapping the card opens the detail view. */
function listingCard(item, type) {
  const isJob = type === 'job';
  const id = item.id;
  const title = item.title || '(No title)';
  const price = isJob ? fcfa(item.pay_amount) : fcfa(item.price_amount);
  const period = isJob ? (item.pay_period || '') : (item.price_period || '');
  const location = [item.location, item.city].filter(Boolean).join(', ');
  // "Near me": the server only ever sends a rounded distance_km — never
  // the poster's exact coordinates.
  const distance = item.distance_km != null
    ? ' · ~' + esc(String(item.distance_km)) + ' km away'
    : (state.nearOn && state.user && item.city && state.user.city && String(item.city).toLowerCase() === String(state.user.city).toLowerCase() ? ' · in your city' : '');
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
      : '<div class="listing-photo-placeholder">' + (isJob ? '💼' : '🏠') + ' ' + esc(isJob ? (item.category || 'JOB') : (item.house_type || 'HOUSE')) + '</div>') +
    '<div class="listing-body">' +
      '<span class="badge badge-' + esc(type) + '">' + esc(isJob ? 'JOB' : 'HOUSE') + '</span> ' +
      '<span class="badge badge-' + esc(status) + '">' + esc(status) + '</span>' +
      (item.poster_has_id_card ? ' <span class="id-badge">✓ VERIFIED ID</span>' : '') +
      '<h3>' + esc(title) + '</h3>' +
      (company ? '<p class="listing-company">' + esc(company) + '</p>' : '') +
      '<p class="listing-meta">' + esc(location || 'Douala') + esc(distance) + ' · ' + esc(timeAgo(item.created_at)) + '</p>' +
      '<p><span class="price-pill">' + esc(price) + (period ? ' / ' + esc(period) : '') + '</span></p>' +
      (item.category && isJob ? '<p class="listing-meta">' + esc(item.category) + '</p>' : '') +
      (item.rooms != null && !isJob ? '<p class="listing-meta">' + esc(item.rooms) + ' room(s)</p>' : '') +
    '</div>' +
    '<div class="card-actions">' +
      '<button type="button" class="btn btn-outline btn-like' + ((item.liked || state.likes.has(type + ':' + id)) ? ' liked' : '') + '" aria-pressed="' + ((item.liked || state.likes.has(type + ':' + id)) ? 'true' : 'false') + '">❤️ <span class="like-count">' + esc(String(item.like_count || 0)) + '</span></button>' +
      '<button type="button" class="btn btn-outline btn-save">' + (saved ? '★ SAVED' : '☆ SAVE') + '</button>' +
    '</div>';
  card.querySelector('.btn-like').addEventListener('click', (ev) => {
    ev.stopPropagation();
    toggleLike(type, id, ev.currentTarget);
  });
  card.querySelector('.btn-save').addEventListener('click', (ev) => {
    ev.stopPropagation();
    toggleSave(type, id);
  });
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
        ? '<p><strong>NO MATCHING ' + esc(type.toUpperCase()) + 'S YET</strong></p><p>Try a different search — a job, a quarter, or a budget.</p>'
        : '<p><strong>NO ' + esc(type.toUpperCase()) + 'S POSTED YET…</strong></p><p>Check back soon — or be the first to post one.</p>') +
      '</div>';
    $('#feedStatus').textContent = '';
    $('#loadMoreBtn').classList.add('hidden');
  } else if (hasMore) {
    $('#feedStatus').textContent = 'Showing ' + list.length + ' of ' + total + ' ' + type + 's — keep scrolling for more.';
    $('#loadMoreBtn').classList.remove('hidden');
  } else {
    $('#feedStatus').textContent = 'Showing all ' + list.length + ' ' + type + (list.length === 1 ? '' : 's') + '.';
    $('#loadMoreBtn').classList.add('hidden');
  }
  // Popular tabs follow the Jobs/Houses pill.
  const pj = $('#popularJobs'), ph = $('#popularHouses');
  if (pj && ph) {
    pj.classList.toggle('hidden', type !== 'job');
    ph.classList.toggle('hidden', type !== 'house');
  }
  renderReel();
}

/** Reel mode (TikTok-style, but HomeWork237's own look): full-screen
    vertical cards, one listing at a time, photo first, swipe/scroll to
    the next. Same listings as the list — the purpose stays on the card:
    pay/rent, place, requirements, and quick Like / Save / Apply. */
function setFeedMode(mode) {
  state.feedMode = mode;
  $('#feedModeList').classList.toggle('active', mode === 'list');
  $('#feedModeReel').classList.toggle('active', mode === 'reel');
  state.reelCount = 0;
  renderFeed();
}

function reelCard(item, type) {
  const isJob = type === 'job';
  const id = item.id;
  const title = item.title || '(No title)';
  const price = isJob ? fcfa(item.pay_amount) : fcfa(item.price_amount);
  const period = isJob ? (item.pay_period || '') : (item.price_period || '');
  const location = [item.location, item.city].filter(Boolean).join(', ');
  const photo = item.photo_url || '';
  const saved = state.saved.has(type + ':' + id);
  const liked = item.liked || state.likes.has(type + ':' + id);
  const poster = isJob ? (item.employer_name || '') : (item.landlord_name || '');

  const card = document.createElement('article');
  card.className = 'reel-card';
  card.innerHTML =
    (photo
      ? '<img class="reel-photo" src="' + esc(photo) + '" alt="" loading="lazy">'
      : '<div class="reel-photo-placeholder"><span>' + (isJob ? '💼' : '🏠') + '</span><strong>' + esc(isJob ? (item.category || 'JOB') : (item.house_type || 'HOUSE')) + '</strong></div>') +
    '<div class="reel-overlay">' +
      '<span class="badge badge-' + esc(type) + '">' + esc(isJob ? 'JOB' : 'HOUSE') + '</span> ' +
      (item.poster_has_id_card ? '<span class="id-badge">✓ VERIFIED ID</span>' : '') +
      '<h3>' + esc(title) + '</h3>' +
      '<p class="reel-price">' + esc(price) + (period ? ' / ' + esc(period) : '') + '</p>' +
      '<p class="reel-meta">📍 ' + esc(location || 'Douala') + ' · ' + esc(timeAgo(item.created_at)) + '</p>' +
      (poster ? '<p class="reel-meta">By ' + esc(poster) + '</p>' : '') +
      (item.requirements ? '<p class="reel-meta">Needs: ' + esc(item.requirements) + '</p>' : '') +
      (item.id_required || item.clean_record ? '<p class="reel-meta">🪪 ID card' + (item.clean_record ? ' · clean record' : '') + ' required</p>' : '') +
      '<div class="reel-cta">' +
        (isJob ? '<button type="button" class="btn btn-primary reel-apply">APPLY</button>' : '<button type="button" class="btn btn-primary reel-apply">MESSAGE</button>') +
        '<button type="button" class="btn btn-outline reel-open">SEE DETAILS</button>' +
      '</div>' +
    '</div>' +
    '<div class="reel-rail">' +
      '<button type="button" class="reel-action reel-like' + (liked ? ' liked' : '') + '" aria-pressed="' + (liked ? 'true' : 'false') + '" aria-label="Like">❤️<span class="like-count">' + esc(String(item.like_count || 0)) + '</span></button>' +
      '<button type="button" class="reel-action reel-save" aria-label="Save">' + (saved ? '★' : '☆') + '<span>Save</span></button>' +
      '<button type="button" class="reel-action reel-share" aria-label="Share on WhatsApp">↗️<span>Share</span></button>' +
    '</div>';
  card.querySelector('.reel-like').addEventListener('click', (ev) => { ev.stopPropagation(); toggleLike(type, id, ev.currentTarget); });
  card.querySelector('.reel-save').addEventListener('click', (ev) => { ev.stopPropagation(); toggleSave(type, id); renderReel(); });
  card.querySelector('.reel-share').addEventListener('click', (ev) => {
    ev.stopPropagation();
    const text = title + ' — ' + price + ' — ' + location + '. See it on HomeWork237: ' + window.location.origin + '/';
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
  });
  card.querySelector('.reel-apply').addEventListener('click', (ev) => { ev.stopPropagation(); openDetail(type, item); });
  card.querySelector('.reel-open').addEventListener('click', (ev) => { ev.stopPropagation(); openDetail(type, item); });
  return card;
}

function renderReel() {
  const reel = $('#reelFeed');
  const feed = $('#feed');
  if (!reel || !feed) return;
  const isReel = state.feedMode === 'reel';
  reel.classList.toggle('hidden', !isReel);
  feed.classList.toggle('hidden', isReel);
  $('#loadMoreBtn').classList.toggle('hidden', isReel);
  if (!isReel) return;
  const type = state.feedFilter === 'house' ? 'house' : 'job';
  const list = state.feedFilter === 'house' ? state.houses : state.jobs;
  // A fresh load (new search, filter or mode) starts from an empty reel.
  if (state.reelCount === 0) reel.innerHTML = '';
  // Append only the cards that are not rendered yet (endless scroll keeps
  // adding pages without losing the user's place).
  for (let i = state.reelCount; i < list.length; i++) reel.appendChild(reelCard(list[i], type));
  state.reelCount = list.length;
  if (!list.length) {
    reel.innerHTML = '<div class="empty-state"><p><strong>NO ' + esc(type.toUpperCase()) + 'S POSTED YET…</strong></p><p>Check back soon — or be the first to post one.</p></div>';
  }
}

/** Ask HomeWork advisor — a chat, not just one answer box. The conversation
    stays in this session (state.askHistory) so follow-ups work ("what about
    in Yaoundé?"). The server is a rules-based helper on live listings +
    general knowledge — honestly labelled on the page, not an LLM. */
function askBubble(role, text) {
  const chat = $('#askChat');
  const div = document.createElement('div');
  div.className = 'ask-bubble ask-' + role;
  div.textContent = text;
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  return div;
}
async function askHomeWork(prefilled) {
  const input = $('#askInput');
  const resEl = $('#askResults');
  const q = (prefilled || input.value || '').trim();
  if (!q) {
    askBubble('helper', 'Ask something first — for example "plumber in Douala", "plombier à Douala", or tap one of the suggestions above.');
    return;
  }
  input.value = '';
  askBubble('user', q);
  state.askHistory.push({ role: 'user', text: q });
  if (state.askHistory.length > 8) state.askHistory = state.askHistory.slice(-8);
  const thinking = askBubble('helper', 'Thinking…');
  resEl.innerHTML = '';
  try {
    const data = await api('/api/ask', { method: 'POST', body: { question: q, history: state.askHistory } });
    thinking.textContent = data.answer || 'No answer came back — please try again.';
    state.askHistory.push({ role: 'helper', text: data.answer || '' });
    const jobs = data.jobs || [];
    const houses = data.houses || [];
    jobs.forEach((item) => resEl.appendChild(listingCard(item, 'job')));
    houses.forEach((item) => resEl.appendChild(listingCard(item, 'house')));
    if (!jobs.length && !houses.length && data.intent === 'search') {
      resEl.innerHTML = '<div class="empty-state"><p><strong>NO MATCHING LISTINGS</strong></p><p>Try a wider search — for example just "plumber" or just "Douala".</p></div>';
    }
  } catch (e) {
    thinking.textContent = 'Ask HomeWork could not answer right now: ' + e.message + ' Please try again.';
  }
}
/** Voice input for Ask HomeWork: browser speech recognition where it
    exists; otherwise a plain message — never a silent failure. */
function askByVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    askBubble('helper', 'Voice input is not supported in this browser — please type your question.');
    return;
  }
  const rec = new SR();
  rec.lang = 'en-US';
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  askBubble('helper', 'Listening… speak now.');
  rec.onresult = (ev) => {
    const text = ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
    if (text) askHomeWork(text);
    else askBubble('helper', 'I did not hear anything — please try again or type your question.');
  };
  rec.onerror = () => askBubble('helper', 'Voice input did not work — please type your question.');
  try { rec.start(); } catch (_) { askBubble('helper', 'Voice input did not work — please type your question.'); }
}

/** Popular tabs: real counts from GET /api/popular only. Tapping a tab
    filters the endless feed to that job type / house type. */
async function loadPopular() {
  const wrapJ = $('#popularJobs'), wrapH = $('#popularHouses');
  if (!wrapJ || !wrapH) return;
  try {
    const data = await api('/api/popular');
    renderPopular(wrapJ, data.jobs || [], 'job');
    renderPopular(wrapH, data.houses || [], 'house');
  } catch (_) { /* popular tabs are a bonus — the feed works without them */ }
}
function renderPopular(wrap, rows, type) {
  wrap.innerHTML = '';
  if (!rows.length) { wrap.classList.add('hidden'); return; }
  wrap.classList.remove('hidden');
  const all = document.createElement('button');
  all.type = 'button';
  all.className = 'chip popular-chip' + (state.feedCategory === '' ? ' active' : '');
  all.textContent = 'ALL';
  all.addEventListener('click', () => { state.feedCategory = ''; loadFeed(); loadPopular(); });
  wrap.appendChild(all);
  rows.forEach((r) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip popular-chip' + (state.feedCategory === r.name ? ' active' : '');
    b.textContent = String(r.name).toUpperCase() + ' (' + r.count + ')';
    b.addEventListener('click', () => {
      state.feedFilter = type;
      $$('[data-feed-filter]').forEach(c => c.classList.toggle('active', c.dataset.feedFilter === type));
      state.feedCategory = r.name;
      loadFeed();
      loadPopular();
    });
    wrap.appendChild(b);
  });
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
    btn.textContent = '📍 NEAR ME';
    toast('Near me is off — newest listings first.');
    loadFeed();
    return;
  }
  if (!navigator.geolocation) {
    toast('Your browser does not support location — showing listings in your city first.');
    state.nearCityFallback = state.user && state.user.city ? state.user.city : null;
    state.nearOn = true;
    btn.classList.add('active');
    loadFeed();
    return;
  }
  btn.textContent = '📍 LOCATING…';
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      state.nearLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      state.nearOn = true; state.nearCityFallback = null;
      try { localStorage.setItem('hw237_near', JSON.stringify(state.nearLoc)); } catch (_) {}
      btn.classList.add('active');
      btn.textContent = '📍 NEAR ME ✓';
      toast('Showing nearest jobs and houses first.');
      loadFeed();
    },
    () => {
      state.nearOn = true; state.nearLoc = null;
      state.nearCityFallback = state.user && state.user.city ? state.user.city : null;
      btn.classList.add('active');
      btn.textContent = '📍 NEAR ME ✓';
      toast('Location not shared — showing listings in your city (' + (state.nearCityFallback || 'Douala') + ') first.');
      loadFeed();
    },
    { timeout: 10000 }
  );
}

/** Home tab, role-specific like the prototype. */
function renderHome() {
  const role = state.user && state.user.role ? state.user.role : 'seeker';
  $('#homeSeeker').classList.toggle('hidden', role !== 'seeker');
  $('#homeEmployer').classList.toggle('hidden', role !== 'employer');
  $('#homeLandlord').classList.toggle('hidden', role !== 'landlord');
  if (role === 'seeker') {
    renderFeed();
    loadPopular();
    renderSeekerApplicationsHome();
  } else if (role === 'employer') {
    loadMyJobs();
    renderEmployerApplications();
  } else if (role === 'landlord') {
    loadMyHouses();
  }
}

/** Employer's own jobs, with status controls, edit and delete. */
async function loadMyJobs() {
  const list = $('#myJobsList');
  try {
    state.myJobs = itemsOf(await api('/api/jobs?mine=true'));
  } catch (e) {
    $('#myJobsStatus').textContent = 'Could not load your jobs: ' + e.message;
    return;
  }
  list.innerHTML = '';
  if (!state.myJobs.length) {
    $('#myJobsStatus').textContent = 'You have not posted a job yet. Tap “Post a new job” above.';
    return;
  }
  $('#myJobsStatus').textContent = state.myJobs.length + ' job(s) posted.';
  state.myJobs.forEach(job => list.appendChild(myListingCard(job, 'job')));
}

/** Landlord's own houses, with their availability status. */
async function loadMyHouses() {
  const list = $('#myHousesList');
  try {
    state.myHouses = itemsOf(await api('/api/houses?mine=true'));
  } catch (e) {
    $('#myHousesStatus').textContent = 'Could not load your houses: ' + e.message;
    return;
  }
  list.innerHTML = '';
  if (!state.myHouses.length) {
    $('#myHousesStatus').textContent = 'You have not listed a house yet. Tap “List a new house” above.';
    return;
  }
  $('#myHousesStatus').textContent = state.myHouses.length + ' house(s) listed.';
  state.myHouses.forEach(house => list.appendChild(myListingCard(house, 'house')));
}

/** A card for one of the owner's own listings, with status controls. */
function myListingCard(item, type) {
  const card = listingCard(item, type);
  const controls = document.createElement('div');
  controls.className = 'card-actions owner-controls';
  const status = (item.status || 'available').toLowerCase();
  ['available', 'reserved', 'taken'].forEach(s => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn ' + (s === status ? 'btn-primary' : 'btn-outline');
    b.textContent = s.toUpperCase() + (s === 'taken' ? ' (HIDDEN)' : '');
    b.addEventListener('click', async (ev) => {
      ev.stopPropagation();
      try {
        const path = type === 'job' ? '/api/jobs/' + item.id + '/status' : '/api/houses/' + item.id + '/status';
        await api(path, { method: 'PATCH', body: { status: s } });
        toast('Status updated to ' + s + (s === 'taken' ? ' — hidden from the public feed.' : '.'));
        if (type === 'job') loadMyJobs(); else loadMyHouses();
        loadFeed();
      } catch (e) { toast('Could not update status: ' + e.message); }
    });
    controls.appendChild(b);
  });
  const editBtn = document.createElement('button');
  editBtn.type = 'button'; editBtn.className = 'btn btn-outline'; editBtn.textContent = 'EDIT POST';
  editBtn.addEventListener('click', (ev) => { ev.stopPropagation(); openPostForm(type, item); });
  const delBtn = document.createElement('button');
  delBtn.type = 'button'; delBtn.className = 'btn btn-danger'; delBtn.textContent = 'DELETE POST';
  delBtn.addEventListener('click', (ev) => { ev.stopPropagation(); deleteListing(type, item.id); });
  controls.appendChild(editBtn);
  controls.appendChild(delBtn);
  card.appendChild(controls);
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
    if (state.saved.has(key)) { state.saved.delete(key); toast('Removed from saved.'); }
    else { state.saved.add(key); toast('Saved! Find it under Profile → Saved listings.'); }
    renderFeed();
    renderFeedSavedOnly();
  } catch (e) {
    toast('Could not save: ' + e.message);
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
    wrap.innerHTML = '<div class="empty-state"><p><strong>NOTHING SAVED YET</strong></p><p>Tap ☆ SAVE on any job or house to keep it here.</p></div>';
    return;
  }
  all.forEach(e => {
    const card = listingCard(e.data, e.type);
    const remove = document.createElement('button');
    remove.type = 'button'; remove.className = 'btn btn-danger'; remove.textContent = 'REMOVE FROM SAVED';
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
      : '<div class="listing-photo-placeholder detail-photo-placeholder">' + (isJob ? '💼' : '🏠') + '</div>') +
    '<div class="detail-body">' +
      '<span class="badge badge-' + esc(type) + '">' + esc(isJob ? 'JOB' : 'HOUSE') + '</span> ' +
      '<span class="badge badge-' + esc(status) + '">' + esc(status) + '</span>' +
      '<h2>' + esc(item.title || '(No title)') + '</h2>' +
      '<p><span class="price-pill">' + esc(isJob ? fcfa(item.pay_amount) : fcfa(item.price_amount)) +
        ' <span class="dim">/ ' + esc(isJob ? (item.pay_period || '') : (item.price_period || '')) + '</span></span></p>' +
      '<p><strong>LOCATION:</strong> ' + esc([item.location, item.city].filter(Boolean).join(', ') || 'Douala') + '</p>' +
      (isJob && item.company ? '<p><strong>COMPANY:</strong> ' + esc(item.company) + '</p>' : '') +
      (isJob && item.category ? '<p><strong>CATEGORY:</strong> ' + esc(item.category) + '</p>' : '') +
      (!isJob && item.house_type ? '<p><strong>TYPE:</strong> ' + esc(item.house_type) + '</p>' : '') +
      (item.rooms != null && !isJob ? '<p><strong>ROOMS:</strong> ' + esc(item.rooms) + '</p>' : '') +
      '<p class="dim">' + esc(timeAgo(item.created_at)) + '</p>' +
      '<p>' + esc(item.description || '') + '</p>' +
      '<div class="requirements-box">' +
        '<h3>REQUIREMENTS &amp; CONDITIONS</h3>' +
        (isJob ? '<p>' +
          (idRequired ? '<span class="chip-req">🪪 ID REQUIRED</span> ' : '') +
          (cleanRecord ? '<span class="chip-req">✔ CLEAN RECORD</span>' : '') +
          ((!idRequired && !cleanRecord) ? '<span class="dim">No ID or clean-record check listed for this job.</span>' : '') +
        '</p>' : '') +
        '<p><strong>Requirements:</strong> ' + esc(item.requirements || 'Not specified.') + '</p>' +
        '<p><strong>Conditions:</strong> ' + esc(item.conditions || 'Not specified.') + '</p>' +
        (isJob ? '<p class="notice">Job posts on HomeWork237 include ID-card and clean-record checks where the employer requires them — see the chips above.</p>' : '') +
      '</div>' +
      '<div id="posterBox"><p class="dim">Loading poster profile…</p></div>' +
      '<div class="detail-actions" id="detailActions"></div>' +
      '<div id="applyBox"></div>' +
      '<div id="messageBox"></div>' +
      '<div id="rateBox"></div>' +
    '</div>';

  showView('detail');
  const scam = document.createElement('p');
  scam.className = 'scam-banner';
  scam.textContent = '⚠️ Stay safe: never pay before you have seen the job or house in person, and never pay an agent fee upfront.';
  body.prepend(scam);

  // Poster profile + ratings — GET /api/profile/:id. Phone/email are never shown.
  if (posterId) {
    try {
      const profile = await api('/api/profile/' + encodeURIComponent(posterId));
      const p = profile.user || profile;
      const ratings = profile.reviews || profile.ratings || p.reviews || p.ratings || [];
      const avg = profile.rating_avg != null ? Number(profile.rating_avg)
        : (ratings.length ? (ratings.reduce((s, r) => s + Number(r.stars || r.rating || 0), 0) / ratings.length) : null);
      const count = profile.rating_count != null ? profile.rating_count : ratings.length;
      $('#posterBox').innerHTML =
        '<h3>POSTED BY</h3>' +
        '<div class="poster-row">' + avatarHtml(p.name, p.avatar_url || profile.avatar_url, 'avatar-md') +
        '<div><p><strong>' + esc(p.name || posterNameOf(item)) + '</strong> · ' + esc(p.city || item.city || 'Douala') + '</p>' +
        (p.bio ? '<p>' + esc(p.bio) + '</p>' : '') +
        '<p class="dim">Verification: ' + esc(p.has_id_card || profile.has_id_card ? 'ID card verified' : 'account not yet verified — check ratings and meet in person before paying anything.') + '</p>' +
        (avg ? '<p><span class="rating-stars">' + '★'.repeat(Math.round(avg)) + '</span> ' + avg.toFixed(1) + ' / 5 from ' + count + ' review(s)</p>' : '<p class="dim">No ratings yet.</p>') +
        '</div></div>' +
        '<button class="btn btn-outline" type="button" id="checkProfileBtn">CHECK ' + esc((p.name || 'POSTER').toUpperCase()) + '’S PROFILE &amp; RATINGS</button>';
      $('#checkProfileBtn').addEventListener('click', () => openUserProfile(posterId));
    } catch (e) {
      $('#posterBox').innerHTML = '<h3>POSTED BY</h3><p><strong>' + esc(posterNameOf(item)) + '</strong></p><p class="dim">Profile could not be loaded.</p>';
    }
  } else {
    $('#posterBox').innerHTML = '<h3>POSTED BY</h3><p><strong>' + esc(posterNameOf(item)) + '</strong></p>';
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
    // Owner: "Manage your post" — edit, delete, change status.
    const h = document.createElement('h3');
    h.textContent = 'MANAGE YOUR POST';
    actions.before(h);
    addBtn('EDIT', 'btn-outline', () => openPostForm(type, item));
    addBtn('DELETE', 'btn-danger', () => deleteListing(type, item.id));
    const sel = document.createElement('select');
    sel.setAttribute('aria-label', 'Change listing status');
    ['available', 'reserved', 'taken'].forEach(s => {
      const o = document.createElement('option');
      o.value = s; o.textContent = s.charAt(0).toUpperCase() + s.slice(1) + (s === 'taken' ? ' (hidden from feed)' : '');
      if (s === status) o.selected = true;
      sel.appendChild(o);
    });
    actions.appendChild(sel);
    addBtn('UPDATE STATUS', 'btn-primary', async () => {
      try {
        const path = type === 'job' ? '/api/jobs/' + item.id + '/status' : '/api/houses/' + item.id + '/status';
        await api(path, { method: 'PATCH', body: { status: sel.value } });
        toast('Status updated to ' + sel.value + '.');
        await loadFeed();
        openDetail(type, Object.assign({}, item, { status: sel.value }));
      } catch (e) { toast('Could not update status: ' + e.message); }
    });
  } else if (state.user) {
    addBtn(saved ? '★ SAVED' : '☆ SAVE', 'btn-outline', () => toggleSave(type, item.id).then(() => openDetail(type, item)));
    // Apply — seeker only, with a message box (prototype: textarea + Send).
    if (isJob && state.user.role === 'seeker') {
      $('#applyBox').innerHTML =
        '<h3>APPLY FOR THIS JOB</h3>' +
        '<form id="applyForm" class="form">' +
        '<label>YOUR MESSAGE TO THE EMPLOYER <textarea id="applyMessage" rows="3" placeholder="Tell the employer a little about yourself…"></textarea></label>' +
        '<button class="btn btn-primary" type="submit">SEND APPLICATION</button>' +
        '<p class="form-msg" id="applyMsg"></p></form>';
      $('#applyForm').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        try {
          await applyToJob(item.id, $('#applyMessage').value);
          $('#applyMsg').textContent = 'Application sent! The employer will see it under their Home tab.';
          $('#applyMsg').className = 'form-msg ok';
          await loadApplications();
        } catch (e) {
          $('#applyMsg').textContent = 'Could not apply: ' + e.message;
          $('#applyMsg').className = 'form-msg error';
        }
      });
    }
    // Message the poster — textarea + Send, straight from the listing.
    $('#messageBox').innerHTML =
      '<h3>MESSAGE ' + esc((posterNameOf(item) || 'THE POSTER').toUpperCase()) + '</h3>' +
      '<form id="detailMsgForm" class="form">' +
      '<label>YOUR MESSAGE <textarea id="detailMsgBody" rows="3" required placeholder="Hello, I am interested in your ' + (isJob ? 'job' : 'house') + ': ' + esc(item.title || '') + '."></textarea></label>' +
      '<button class="btn btn-primary" type="submit">SEND MESSAGE</button>' +
      '<p class="form-msg" id="detailMsg"></p></form>';
    $('#detailMsgForm').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const pid = posterIdOf(item);
      if (!pid) { $('#detailMsg').textContent = 'Could not find the poster to message.'; return; }
      try {
        await api('/api/messages', {
          method: 'POST',
          body: { receiverId: pid, listingType: type, listingId: item.id, body: $('#detailMsgBody').value.trim() },
        });
        $('#detailMsg').textContent = 'Message sent — find the conversation under Messages.';
        $('#detailMsg').className = 'form-msg ok';
        $('#detailMsgBody').value = '';
        await loadMessages();
      } catch (e) {
        $('#detailMsg').textContent = 'Could not send: ' + e.message;
        $('#detailMsg').className = 'form-msg error';
      }
    });
    // Test payment (MTN / Orange Money) — intent only, no real money moves.
    const payBox = document.createElement('div');
    payBox.innerHTML =
      '<h3>PAY / RESERVE — TEST <span class="helper-tag">MTN / ORANGE MONEY · TEST FLOW</span></h3>' +
      '<p class="dim">This only records a payment intent. No real money moves until a real merchant account is connected — agree the amount with the poster in Messages first.</p>' +
      '<form id="payForm" class="form">' +
      '<label>AMOUNT (FCFA) <input type="number" id="payAmount" min="1" required value="' + esc(isJob ? (item.pay_amount || '') : (item.price_amount || '')) + '"></label>' +
      '<label>METHOD <select id="payMethod"><option value="MTN">MTN Mobile Money</option><option value="Orange">Orange Money</option></select></label>' +
      '<label>YOUR MTN / ORANGE NUMBER <input type="tel" id="payPhone" placeholder="e.g. 6XX XXX XXX"></label>' +
      '<button class="btn btn-primary" type="submit">START TEST PAYMENT</button>' +
      '<p class="form-msg" id="payMsg"></p></form>';
    actions.after(payBox);
    payBox.querySelector('#payForm').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        await api('/api/payments', { method: 'POST', body: { listingType: type, listingId: item.id, amount: Number(payBox.querySelector('#payAmount').value), method: payBox.querySelector('#payMethod').value, phone: payBox.querySelector('#payPhone').value } });
        payBox.querySelector('#payMsg').textContent = 'Test payment recorded (pending). The poster was notified and a message was added to your chat. No real money moved.';
        payBox.querySelector('#payMsg').className = 'form-msg ok';
        await loadPayments();
      } catch (e) {
        payBox.querySelector('#payMsg').textContent = 'Could not start payment: ' + e.message;
        payBox.querySelector('#payMsg').className = 'form-msg error';
      }
    });
    // Report this listing for the owner admin.
    addBtn('🚩 REPORT THIS LISTING', 'btn-outline', async () => {
      const reason = window.prompt('What is wrong with this listing? (scam, wrong information, offensive…)');
      if (!reason) return;
      try {
        await api('/api/reports', { method: 'POST', body: { targetType: 'listing', targetId: item.id, reason } });
        toast('Reported — the founder will review it.');
      } catch (e) { toast('Could not report: ' + e.message); }
    });
    // Share on WhatsApp — sends the title, pay/rent and place with a link
    // back to HomeWork237 (opens WhatsApp; nothing is posted automatically).
    addBtn('💬 SHARE ON WHATSAPP', 'btn-outline', () => {
      const text = (item.title || 'A listing') + ' — ' + (isJob ? fcfa(item.pay_amount) : fcfa(item.price_amount)) + ' — ' + [item.location, item.city].filter(Boolean).join(', ') + '. See it on HomeWork237: ' + window.location.origin + '/';
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
    });
    // Rating form (needs an application): POST /api/ratings.
    if (isJob) {
      const mine = state.applications.find(a =>
        String(a.job_id || a.jobId || a.listing_id) === String(item.id));
      if (mine) {
        $('#rateBox').innerHTML =
          '<h3>RATE THIS EMPLOYER</h3>' +
          '<p class="dim">You applied to this job — leave a rating for the employer.</p>' +
          '<form id="rateForm" class="form">' +
          '<label>STARS (1–5) <select name="stars"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></label>' +
          '<label>COMMENT <textarea name="comment" rows="2"></textarea></label>' +
          '<button class="btn btn-primary" type="submit">SEND RATING</button>' +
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
            $('#rateMsg').textContent = 'Thank you — your rating was sent.';
            $('#rateMsg').className = 'form-msg ok';
          } catch (e) {
            $('#rateMsg').textContent = 'Could not send rating: ' + e.message;
            $('#rateMsg').className = 'form-msg error';
          }
        });
      }
    }
  } else {
    addBtn('LOG IN TO APPLY / MESSAGE', 'btn-primary', () => openAuth('login'));
  }
}

/** DELETE /api/listings/:type/:id — always asks first. */
async function deleteListing(type, id) {
  if (!window.confirm('Delete this post? This cannot be undone.')) return;
  try {
    await api('/api/listings/' + type + '/' + encodeURIComponent(id), { method: 'DELETE' });
    toast('Post deleted.');
    showView('app');
    await loadFeed();
  } catch (e) {
    toast('Could not delete: ' + e.message);
  }
}

/** POST /api/jobs/:id/apply — seekers apply to a job, with a message. */
async function applyToJob(jobId, message) {
  const res = await api('/api/jobs/' + encodeURIComponent(jobId) + '/apply', {
    method: 'POST', body: { message: message || '' },
  });
  toast('Application sent! The employer will see it under their Home tab.');
  await loadApplications();
  return res;
}

/* ---------- post / edit form (multipart photo upload) ---------- */

function openPostForm(kind, existing) {
  const isJob = kind === 'job';
  $('#postKind').value = kind;
  $('#postEditId').value = existing ? existing.id : '';
  $('#postFormTitle').textContent = existing
    ? 'EDIT ' + (isJob ? 'JOB' : 'HOUSE')
    : 'POST A ' + (isJob ? 'JOB' : 'HOUSE');
  $('#jobFields').classList.toggle('hidden', !isJob);
  $('#houseFields').classList.toggle('hidden', isJob);
  $('#statusField').classList.toggle('hidden', !existing);
  $('#postSubmitBtn').textContent = existing ? 'SAVE CHANGES' : 'PUBLISH LISTING';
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

async function loadApplications() {
  if (!state.user) return;
  try {
    state.applications = itemsOf(await api('/api/applications')); // GET /api/applications
  } catch (e) { state.applications = []; }
  renderSeekerApplicationsHome();
  renderEmployerApplications();
}

/** Seeker's applications, on Home below the feed — like the prototype. */
function renderSeekerApplicationsHome() {
  const wrap = $('#seekerAppsHome');
  const list = $('#seekerAppsHomeList');
  if (!wrap || !list) return;
  const isSeeker = state.user && state.user.role === 'seeker';
  wrap.classList.toggle('hidden', !isSeeker);
  if (!isSeeker) return;
  const mine = state.applications.filter(a => String(a.seeker_id || a.seekerId) === String(state.user.id));
  if (!mine.length) { list.innerHTML = '<div class="empty-state"><p><strong>NO APPLICATIONS YET</strong></p><p>Apply to a job and it will show here, with its status.</p></div>'; return; }
  list.innerHTML = '';
  mine.forEach(a => {
    const row = document.createElement('div');
    row.className = 'app-row';
    row.innerHTML =
      '<strong>' + esc(a.job_title || a.jobTitle || ('Job #' + esc(a.job_id || a.jobId || ''))) + '</strong>' +
      ' <span class="badge badge-' + esc((a.status || 'pending').toLowerCase()) + '">' + esc(a.status || 'pending') + '</span>' +
      '<p class="dim">APPLIED' + (a.status === 'accepted' ? ' → ✓ ACCEPTED — message the employer to agree on the start.' : a.status === 'rejected' ? ' → ✕ NOT ACCEPTED THIS TIME' : ' → WAITING FOR THE EMPLOYER') + '</p>' +
      '<p class="dim">' + esc(a.message || '') + '</p>' +
      '<div class="row-actions"></div>';
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn btn-danger'; btn.textContent = 'WITHDRAW APPLICATION';
    btn.addEventListener('click', async () => {
      if (!window.confirm('Withdraw this application?')) return;
      try {
        await api('/api/applications/' + encodeURIComponent(a.id), { method: 'DELETE' }); // DELETE /api/applications/:id
        toast('Application withdrawn.');
        await loadApplications();
      } catch (e) { toast('Could not withdraw: ' + e.message); }
    });
    row.querySelector('.row-actions').appendChild(btn);
    list.appendChild(row);
  });
}

/** Applications received, on the employer Home — like the prototype:
    applicant city, ID badge, average rating, bio, application message,
    Accept/Reject, Message, View full profile, and a 1–5 star rating
    form once the application is accepted. */
function renderEmployerApplications() {
  const list = $('#employerAppsList');
  if (!list) return;
  const isEmployer = state.user && state.user.role === 'employer';
  if (!isEmployer) { list.innerHTML = ''; return; }
  const received = state.applications.filter(a => String(a.employer_id) === String(state.user.id));
  if (!received.length) { list.innerHTML = '<div class="empty-state"><p><strong>NO APPLICATIONS RECEIVED YET</strong></p><p>When a seeker applies to one of your jobs, their application shows here.</p></div>'; return; }
  list.innerHTML = '';
  received.forEach(a => {
    const row = document.createElement('div');
    row.className = 'app-row';
    const avg = a.seeker_rating_avg != null ? Number(a.seeker_rating_avg) : null;
    row.innerHTML =
      '<div class="poster-row">' + avatarHtml(a.seeker_name, a.seeker_avatar_url, 'avatar-md') +
      '<div><strong>' + esc(a.seeker_name || a.applicant_name || 'Applicant') + '</strong>' +
      ' <span class="badge badge-' + esc((a.status || 'pending').toLowerCase()) + '">' + esc(a.status || 'pending') + '</span>' +
      '<p class="dim">' + esc(a.job_title || '') + ' · ' + esc(a.seeker_city || '') +
      (a.seeker_has_id_card ? ' · <span class="id-badge">🪪 ID VERIFIED</span>' : '') +
      (avg ? ' · <span class="rating-stars">' + '★'.repeat(Math.round(avg)) + '</span> ' + avg.toFixed(1) + ' / 5' : '') + '</p>' +
      (a.seeker_bio ? '<p>' + esc(a.seeker_bio) + '</p>' : '') +
      '<p>' + esc(a.message || '') + '</p></div></div>' +
      '<div class="row-actions"></div>';
    const actions = row.querySelector('.row-actions');
    const mkBtn = (label, cls, fn) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn ' + cls; b.textContent = label;
      b.addEventListener('click', fn);
      actions.appendChild(b);
    };
    if (a.status === 'pending') {
      mkBtn('ACCEPT', 'btn-primary', async () => {
        try {
          await api('/api/applications/' + encodeURIComponent(a.id) + '/status', { method: 'PATCH', body: { status: 'accepted' } });
          toast('Application accepted.');
          await loadApplications();
        } catch (e) { toast('Could not update: ' + e.message); }
      });
      mkBtn('REJECT', 'btn-outline', async () => {
        try {
          await api('/api/applications/' + encodeURIComponent(a.id) + '/status', { method: 'PATCH', body: { status: 'rejected' } });
          toast('Application rejected.');
          await loadApplications();
        } catch (e) { toast('Could not update: ' + e.message); }
      });
    }
    mkBtn('MESSAGE', 'btn-outline', () => openThread(a.seeker_id, a.seeker_name, a.seeker_avatar_url));
    mkBtn('VIEW FULL PROFILE', 'btn-outline', () => openUserProfile(a.seeker_id));
    // Rating form once accepted — the employer rates the worker.
    if (a.status === 'accepted') {
      const form = document.createElement('form');
      form.className = 'form rate-inline';
      form.innerHTML =
        '<label> RATE THIS WORKER (1–5) <select name="stars"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></label>' +
        '<label>COMMENT <input type="text" name="comment"></label>' +
        '<button class="btn btn-primary" type="submit">SEND RATING</button>' +
        '<p class="form-msg"></p>';
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const msgEl = form.querySelector('.form-msg');
        try {
          await api('/api/ratings', {
            method: 'POST',
            body: { applicationId: a.id, stars: Number(formValue(form, 'stars')), comment: formValue(form, 'comment') },
          });
          msgEl.textContent = 'Thank you — your rating was sent.';
          msgEl.className = 'form-msg ok';
        } catch (e) {
          msgEl.textContent = 'Could not send rating: ' + e.message;
          msgEl.className = 'form-msg error';
        }
      });
      row.appendChild(form);
    }
    list.appendChild(row);
  });
}

/* ---------- profile tab ---------- */

/** Shared profile header HTML (own Profile tab and public profile view):
    photo (or first-initial circle), name in caps, role · city · member
    since, email and phone, skills chips, ID badge. */
/** Creator-style profile header: big photo, name + verified badge, stats
    row (posts · stars · reviews), bio, skills. Original to HomeWork237 —
    no copied social-app layout. */
function profileHeaderHtml(p, opts) {
  const o = opts || {};
  const memberSince = p.created_at ? new Date(p.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const skills = (p.skills || '').split(',').map(s => s.trim()).filter(Boolean);
  const posts = (Number(p.jobs_posted || 0) + Number(p.houses_posted || 0));
  const avg = p.rating_avg != null ? Number(p.rating_avg) : null;
  const reviews = p.rating_count != null ? Number(p.rating_count) : 0;
  return '<div class="profile-head creator">' +
    avatarHtml(p.name, p.avatar_url, 'avatar-lg') +
    '<div><h3>' + esc((p.name || '').toUpperCase()) + '</h3>' +
    '<p>' + esc((p.role || 'seeker').toUpperCase()) + ' · ' + esc(p.city || 'Douala') +
    (memberSince ? ' · MEMBER SINCE ' + esc(memberSince) : '') + '</p>' +
    '<div class="profile-stats">' +
      '<span><strong>' + esc(posts) + '</strong> POSTS</span>' +
      '<span><strong>' + (avg ? avg.toFixed(1) + ' ★' : '—') + '</strong> RATING</span>' +
      '<span><strong>' + esc(reviews) + '</strong> REVIEWS</span>' +
    '</div>' +
    (o.showContact ? '<p>✉️ ' + esc(p.email || '') + (p.phone ? '<br>📞 ' + esc(p.phone) : '') + '</p>' : '') +
    (p.has_id_card ? '<p><span class="id-badge">✓ VERIFIED ID</span> <span class="dim">ID number provided — not checked against a government register.</span></p>' : '<p class="dim">ID card not yet verified.</p>') +
    ((p.rating_count === 0) ? '<p class="caution">⚠️ NEW ACCOUNT — NO REVIEWS YET. Meet in person and check their work before paying anything.</p>' : '') +
    (skills.length ? '<p class="skills">' + skills.map(s => '<span class="skill-chip">' + esc(s) + '</span>').join(' ') + '</p>' : '') +
    (p.bio ? '<p>' + esc(p.bio) + '</p>' : '<p class="dim">No bio yet — add one below.</p>') +
    '</div></div>';
}

/** Photo grid of a person's listings (jobs + houses), like a creator's
    grid of posts. Tap a tile to open the listing. */
function profileGridHtml(listings) {
  const items = Array.isArray(listings) ? listings : [];
  if (!items.length) return '<p class="dim">No listings yet.</p>';
  return '<h3>THEIR LISTINGS</h3><div class="profile-grid">' + items.map(it => {
    const photo = it.photo_url || '';
    const amount = it.type === 'house' ? it.price_amount : it.pay_amount;
    const period = it.type === 'house' ? it.price_period : it.pay_period;
    return '<button type="button" class="profile-grid-item" data-type="' + esc(it.type || 'job') + '" data-id="' + esc(it.id) + '">' +
      (photo ? '<img src="' + esc(photo) + '" alt="" loading="lazy">' : '<span class="profile-grid-initial">' + esc((it.title || '?')[0].toUpperCase()) + '</span>') +
      '<span class="profile-grid-info"><strong>' + esc(it.title || '') + '</strong><span>' + esc(fcfa(amount)) + (period ? ' / ' + esc(period) : '') + ' · ' + esc(it.status || '') + '</span></span>' +
      '</button>';
  }).join('') + '</div>';
}

/** Ratings & reviews HTML, from GET /api/profile/:id fields. */
function ratingsHtml(profile) {
  const ratings = profile.reviews || profile.ratings || [];
  const avg = profile.rating_avg != null ? Number(profile.rating_avg)
    : (ratings.length ? ratings.reduce((s, r) => s + Number(r.stars || r.rating || 0), 0) / ratings.length : null);
  const count = profile.rating_count != null ? profile.rating_count : ratings.length;
  let html = avg
    ? '<p><span class="rating-stars">' + '★'.repeat(Math.round(avg)) + '</span> ' + avg.toFixed(1) + ' / 5 from ' + count + ' review(s)</p>'
    : '<p class="dim">No ratings yet — ratings appear here after a job or a tenancy.</p>';
  html += ratings.slice(0, 5).map(r =>
    '<div class="review"><span class="rating-stars">' + '★'.repeat(Number(r.stars || r.rating || 0)) + '</span> ' +
    (r.job_title ? '<strong>' + esc(r.job_title) + '</strong> — ' : '') + esc(r.comment || '') +
    '<br><span class="dim">Rated by ' + esc(r.rater_name || r.raterName || 'someone') + '</span></div>'
  ).join('');
  return html;
}

async function loadProfileTab() {
  if (!state.user) return;
  $('#pfName').value = state.user.name || '';
  $('#pfPhone').value = state.user.phone || '';
  $('#pfCity').value = state.user.city || 'Douala';
  $('#pfSkills').value = state.user.skills || '';
  $('#pfBio').value = state.user.bio || '';
  $('#pfIdCard').checked = !!state.user.has_id_card;
  const idNumEl = $('#pfIdNumber');
  if (idNumEl) idNumEl.value = '';
  const idFile = $('#idOnFile');
  if (idFile) idFile.textContent = state.user.id_card_last4 ? 'ID on file ••••' + state.user.id_card_last4 + ' — enter a new number only to change it.' : '';
  $('#avatarPreviewWrap').innerHTML = avatarHtml(state.user.name, state.user.avatar_url, 'avatar-lg');
  renderFeedSavedOnly();
  // My full profile incl. ratings/reviews — GET /api/profile/:id.
  const card = $('#profileCard');
  try {
    const profile = await api('/api/profile/' + encodeURIComponent(state.user.id));
    const p = profile.user || profile;
    const full = Object.assign({}, p, {
      name: p.name || state.user.name, role: p.role || state.user.role,
      city: p.city || state.user.city, email: state.user.email, phone: state.user.phone,
      avatar_url: profile.avatar_url || p.avatar_url || state.user.avatar_url,
      skills: profile.skills || p.skills || state.user.skills,
      has_id_card: profile.has_id_card || p.has_id_card || state.user.has_id_card,
      bio: profile.bio || p.bio || state.user.bio,
      created_at: profile.created_at || p.created_at || state.user.created_at,
    });
    card.innerHTML = profileHeaderHtml(full, { showContact: true }) +
      '<p class="dim">Your phone number is private and never shown to other users.</p>' +
      profileGridHtml(profile.listings);
    wireProfileGrid(card, full);
    $('#profileRatings').innerHTML = ratingsHtml(profile);
  } catch (e) {
    card.innerHTML = profileHeaderHtml(state.user, { showContact: true }) +
      '<p class="dim">Could not load ratings: ' + esc(e.message) + '</p>';
    $('#profileRatings').innerHTML = '<p class="dim">Could not load ratings.</p>';
  }
}

/** Public profile overlay — opened from a listing or an application. */
let userProfileReturn = 'app';
async function openUserProfile(userId, returnTo) {
  userProfileReturn = returnTo || (state.currentListing ? 'detail' : 'app');
  const card = $('#userProfileCard');
  const ratingsEl = $('#userProfileRatings');
  card.innerHTML = '<p class="dim">Loading profile…</p>';
  ratingsEl.innerHTML = '';
  showView('userprofile');
  try {
    const profile = await api('/api/profile/' + encodeURIComponent(userId));
    card.innerHTML = profileHeaderHtml(profile, { showContact: false }) +
      profileGridHtml(profile.listings);
    wireProfileGrid(card, profile);
    ratingsEl.innerHTML = '<h3>RATINGS &amp; REVIEWS</h3>' + ratingsHtml(profile);
  } catch (e) {
    card.innerHTML = '<p class="dim">Could not load this profile: ' + esc(e.message) + '</p>';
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

/* ---------- notifications / payments / saved searches / map ---------- */

async function loadNotifications() {
  if (!state.user) return;
  try {
    const data = await api('/api/notifications');
    state.notifications = itemsOf(data);
    state.unreadNotif = data.unread || 0;
  } catch (e) { state.notifications = []; state.unreadNotif = 0; }
  const badge = $('#notifBadge');
  badge.textContent = state.unreadNotif;
  badge.classList.toggle('hidden', !state.unreadNotif);
  const list = $('#notifList');
  if (!list) return;
  if (!state.notifications.length) { list.innerHTML = '<div class="empty-state"><p><strong>NO NOTIFICATIONS YET</strong></p><p>New messages, applications and listings in your city will show here.</p></div>'; return; }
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

async function loadPayments() {
  if (!state.user) return;
  try { state.payments = itemsOf(await api('/api/payments')); } catch (e) { state.payments = []; }
  const list = $('#paymentsList');
  if (!list) return;
  if (!state.payments.length) { list.innerHTML = '<p class="dim">No payments yet. Start one from a job or house — it is a test flow, no real money moves.</p>'; return; }
  list.innerHTML = '';
  state.payments.forEach(pay => {
    const row = document.createElement('div');
    row.className = 'pay-row';
    const isPayer = String(pay.payer_id) === String(state.user.id);
    row.innerHTML = '<strong>' + esc(pay.job_title || pay.house_title || (pay.listing_type + ' payment')) + '</strong> ' +
      '<span class="badge badge-' + esc(pay.status) + '">' + esc(pay.status) + '</span>' +
      '<p class="dim">' + esc(pay.method) + ' Money · ' + esc(Number(pay.amount).toLocaleString('en-US')) + ' FCFA · ' + (isPayer ? 'you paid ' + esc(pay.payee_name || '') : esc(pay.payer_name || '') + ' paid you') + ' · ' + esc(timeAgo(pay.created_at)) + '</p>' +
      '<p class="dim">TEST — no real money has moved.</p><div class="row-actions"></div>';
    const acts = row.querySelector('.row-actions');
    if (pay.status === 'pending' && !isPayer) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-primary'; b.textContent = 'CONFIRM RECEIVED';
      b.addEventListener('click', async () => { try { await api('/api/payments/' + encodeURIComponent(pay.id), { method: 'PATCH', body: { status: 'confirmed' } }); toast('Payment confirmed.'); await loadPayments(); } catch (e) { toast('Could not confirm: ' + e.message); } });
      acts.appendChild(b);
    }
    if (pay.status === 'pending') {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-outline'; b.textContent = 'CANCEL';
      b.addEventListener('click', async () => { try { await api('/api/payments/' + encodeURIComponent(pay.id), { method: 'PATCH', body: { status: 'cancelled' } }); toast('Payment cancelled.'); await loadPayments(); } catch (e) { toast('Could not cancel: ' + e.message); } });
      acts.appendChild(b);
    }
    list.appendChild(row);
  });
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
    row.innerHTML = '<strong>' + esc(sv.query || sv.city || 'Search') + '</strong>' +
      '<span class="dim"> · ' + esc(sv.city || 'any city') + (sv.max_price ? ' · up to ' + esc(Number(sv.max_price).toLocaleString('en-US')) + ' FCFA' : '') + ' · ' + esc(sv.match_count || 0) + ' matching now</span> ';
    const run = document.createElement('button'); run.type = 'button'; run.className = 'btn btn-outline'; run.textContent = 'RUN';
    run.addEventListener('click', () => { state.feedQuery = sv.query || ''; const inp = $('#searchInput'); if (inp) inp.value = state.feedQuery; loadFeed(); window.scrollTo({ top: 0 }); });
    const del = document.createElement('button'); del.type = 'button'; del.className = 'btn btn-danger'; del.textContent = 'DELETE';
    del.addEventListener('click', async () => { try { await api('/api/saved-searches/' + encodeURIComponent(sv.id), { method: 'DELETE' }); await loadSavedSearches(); } catch (e) { toast('Could not delete: ' + e.message); } });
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
  if (!all.length) { box.innerHTML = '<div class="empty-state"><p><strong>NO LISTINGS ON THE MAP YET</strong></p><p>Places appear here as jobs and houses are posted.</p></div>'; return; }
  const groups = {};
  all.forEach(it => { const k = [it.location, it.city].filter(Boolean).join(', ') || 'Douala'; (groups[k] = groups[k] || []).push(it); });
  box.innerHTML = '<h3>PLACES <span class="helper-tag">GROUPED BY PLACE — NO GPS STORED</span></h3>';
  Object.keys(groups).sort().forEach(k => {
    const g = document.createElement('button');
    g.type = 'button'; g.className = 'map-group';
    g.innerHTML = '<strong>' + esc(k) + '</strong> <span class="dim">' + groups[k].length + ' listing(s): ' + esc(groups[k].map(x => x.title).slice(0, 3).join(' · ')) + '</span>';
    g.addEventListener('click', () => { state.feedQuery = k.split(',')[0]; const inp = $('#searchInput'); if (inp) inp.value = state.feedQuery; loadFeed(); });
    box.appendChild(g);
  });
}

/* ---------- messages ---------- */

/** Conversation list — like the prototype: one row per partner, grouped
    by partner, sorted by latest message; avatar (photo or initial),
    bold name, truncated last message, time-ago on the right. */
async function loadConversations() {
  showConversationsList();
  const list = $('#conversationsList');
  try {
    state.messages = itemsOf(await api('/api/messages')); // GET /api/messages
  } catch (e) {
    list.innerHTML = '<p class="dim">Could not load messages: ' + esc(e.message) + '</p>';
    return;
  }
  if (!state.messages.length) {
    list.innerHTML = '<div class="empty-state"><p><strong>NO CONVERSATIONS YET</strong></p><p>Open any job or house and tap Message to start one.</p></div>';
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
  list.innerHTML = '';
  convos.forEach(c => {
    // Unread = messages from this partner to me that I have not opened yet.
    const unread = state.messages.filter(m =>
      String(m.sender_id || m.senderId) === String(c.id) &&
      String(m.receiver_id || m.receiverId) === String(state.user.id) && !m.read_at).length;
    const lastMine = String(c.last.sender_id || c.last.senderId) === String(state.user.id);
    const ticks = lastMine ? (c.last.read_at ? '✓✓' : '✓') : '';
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'convo-row' + (unread ? ' unread' : '');
    row.innerHTML =
      avatarHtml(c.name, c.avatar_url, 'avatar-md') +
      '<span class="convo-text"><strong>' + esc(c.name) + '</strong>' +
      '<span class="convo-last">' + (ticks ? '<span class="tick' + (c.last.read_at ? ' tick-read' : '') + '">' + ticks + '</span> ' : '') + esc(c.last.body || c.last.message || '') + '</span></span>' +
      (unread ? '<span class="convo-unread" aria-label="' + unread + ' unread messages">' + unread + '</span>' : '') +
      '<span class="convo-time dim">' + esc(timeAgo(c.last.created_at)) + '</span>';
    row.addEventListener('click', () => openThread(c.id, c.name, c.avatar_url, c.verified));
    list.appendChild(row);
  });
}

function showConversationsList() {
  state.threadPartner = null;
  $('#conversationsView').classList.remove('hidden');
  $('#threadView').classList.add('hidden');
}

/** Thread view — bubbles, delete-own-message, reply composer. */
async function openThread(partnerId, partnerName, partnerAvatar, partnerVerified) {
  state.threadPartner = { id: partnerId, name: partnerName || 'Someone', avatar_url: partnerAvatar || null, verified: !!partnerVerified };
  $('#conversationsView').classList.add('hidden');
  $('#threadView').classList.remove('hidden');
  $('#threadPartnerName').textContent = state.threadPartner.name.toUpperCase() + (state.threadPartner.verified ? '  ✓ VERIFIED ID' : '');
  const qr = $('#quickReplies');
  if (qr) {
    const templates = state.user && state.user.role === 'seeker'
      ? ['Hello, is this still available?', 'When can we meet in person?', 'What is the pay / rent, please?']
      : ['Thanks for your message.', 'Can you come tomorrow morning?', 'Please share your ID card and experience.'];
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
  await loadMessages();
}

async function loadMessages() {
  if (!state.user) return;
  const box = $('#threadMessages');
  try {
    state.messages = itemsOf(await api('/api/messages')); // GET /api/messages
  } catch (e) {
    box.innerHTML = '<p class="dim">Could not load messages: ' + esc(e.message) + '</p>';
    return;
  }
  const partnerId = state.threadPartner && state.threadPartner.id;
  const thread = partnerId
    ? state.messages.filter(m => String(m.sender_id || m.senderId) === String(partnerId) || String(m.receiver_id || m.receiverId) === String(partnerId))
    : state.messages;
  if (!thread.length) {
    box.innerHTML = '<div class="empty-state"><p><strong>NO MESSAGES YET</strong></p><p>Write the first message below.</p></div>';
    return;
  }
  box.innerHTML = '';
  thread.forEach(m => {
    const mine = String(m.sender_id || m.senderId) === String(state.user.id);
    const bubble = document.createElement('div');
    bubble.className = 'bubble' + (mine ? ' mine' : '');
    // WhatsApp-style ticks on my own messages: ✓ sent, ✓✓ seen.
    const ticks = mine ? (m.read_at ? '<span class="tick tick-read">✓✓ Seen</span>' : '<span class="tick">✓ Sent</span>') : '';
    bubble.innerHTML =
      (m.audio_url ? '<audio controls preload="none" src="' + esc(m.audio_url) + '" style="max-width:100%"></audio>' : '<p>' + esc(m.body || m.message || '') + '</p>') +
      '<p class="bubble-time">' + esc(timeAgo(m.created_at || m.createdAt)) + ' ' + ticks + '</p>' +
      (mine ? '<button type="button" class="bubble-delete">Delete</button>' : '');
    if (mine) {
      bubble.querySelector('.bubble-delete').addEventListener('click', async () => {
        if (!window.confirm('Delete this message? This cannot be undone.')) return;
        try {
          await api('/api/messages/' + encodeURIComponent(m.id), { method: 'DELETE' });
          toast('Message deleted.');
          await loadMessages();
        } catch (e) { toast('Could not delete: ' + e.message); }
      });
    }
    box.appendChild(bubble);
  });
  box.scrollTop = box.scrollHeight;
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
}

/* ---------- owner admin ---------- */

async function loadAdmin() {
  if (!isOwner()) { showView('app'); toast('Admin is for the owner only.'); return; }
  const msg = $('#adminMsg');
  msg.textContent = 'Loading overview…';
  try {
    state.adminData = await api('/api/admin/overview'); // GET /api/admin/overview
    msg.textContent = '';
    renderAdminTables();
  } catch (e) {
    msg.textContent = 'Could not load admin overview: ' + e.message;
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
    const keys = list.length ? Object.keys(list[0]).slice(0, 5) : ['(empty)'];
    box.innerHTML = '<h3>' + esc(title) + ' (' + list.length + ')</h3>' +
      '<div class="admin-table-wrap"><table class="admin"><thead><tr>' +
      keys.map(k => '<th>' + esc(k) + '</th>').join('') + '<th>ACTION</th></tr></thead>' +
      '<tbody>' + list.map(r =>
        '<tr>' + keys.map(k => '<td>' + esc(typeof r[k] === 'object' ? JSON.stringify(r[k]) : r[k]) + '</td>').join('') +
        '<td><button type="button" class="btn btn-danger admin-del" data-section="' + esc(title) + '" data-id="' + esc(r.id) + '">DELETE</button></td></tr>'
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
  rbox.innerHTML = '<h3>PASSWORD RESET REQUESTS (' + resets.length + ')</h3>' +
    '<p class="dim">Someone asked for a password reset. Create a link and send it to them (e.g. on WhatsApp). Links work once and expire after 1 hour.</p>' +
    (resets.length ? '<div class="admin-table-wrap"><table class="admin"><thead><tr><th>NAME</th><th>EMAIL</th><th>REQUESTED</th><th>EXPIRES</th><th>ACTION</th></tr></thead><tbody>' +
      resets.map(r => '<tr><td>' + esc(r.name || '') + '</td><td>' + esc(r.email || '') + '</td><td>' + esc(timeAgo(r.created_at)) + '</td><td>' + esc(timeAgo(r.expires_at)) + '</td><td><button type="button" class="btn btn-outline admin-reset-link" data-user="' + esc(r.user_id) + '" data-email="' + esc(r.email || '') + '">CREATE RESET LINK</button></td></tr>').join('') +
      '</tbody></table></div>' : '<p class="dim">No pending reset requests.</p>') +
    '<p class="form-msg" id="adminResetMsg" role="status"></p>';
  wrap.appendChild(rbox);
  $$('.admin-reset-link', rbox).forEach(btn => {
    btn.addEventListener('click', async () => {
      const msg = $('#adminResetMsg');
      try {
        const data = await api('/api/admin/reset-link', { method: 'POST', body: { userId: btn.dataset.user } });
        const full = window.location.origin + data.resetLink;
        msg.textContent = 'Reset link for ' + data.email + ' (valid 1 hour, one use): ' + full + ' — copy it and send it to them.';
        msg.className = 'form-msg ok';
        if (navigator.clipboard) { try { await navigator.clipboard.writeText(full); } catch (_) {} }
      } catch (e) {
        msg.textContent = 'Could not create a reset link: ' + e.message;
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
  if (!window.confirm('Delete this ' + section.toLowerCase().slice(0, -1) + '? This cannot be undone.')) return;
  try {
    if (section === 'JOBS') await api('/api/listings/job/' + encodeURIComponent(id), { method: 'DELETE' });
    else if (section === 'HOUSES') await api('/api/listings/house/' + encodeURIComponent(id), { method: 'DELETE' });
    else if (section === 'APPLICATIONS') await api('/api/applications/' + encodeURIComponent(id), { method: 'DELETE' });
    else if (section === 'MESSAGES') await api('/api/messages/' + encodeURIComponent(id), { method: 'DELETE' });
    else if (section === 'CONTACT MESSAGES') await api('/api/contact/' + encodeURIComponent(id), { method: 'DELETE' });
    else {
      toast('No delete endpoint for ' + section.toLowerCase() + ' in the API yet — nothing was deleted.');
      return;
    }
    toast('Deleted.');
    await loadAdmin();
    await loadFeed();
  } catch (e) {
    toast('Could not delete: ' + e.message);
  }
}

/** Download the admin overview client-side as CSV or JSON. */
function downloadAdmin(format) {
  const d = state.adminData;
  if (!d) { toast('Load the admin overview first.'); return; }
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
  toast('Downloaded ' + filename + '.');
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

function init() {
  applyTheme(localStorage.getItem('hw237_theme') || 'light');
  initResponsive(); // mobile menu, press states, button ripple

  // Theme toggles (top bar + menu).
  $('#themeToggleTop').addEventListener('click', toggleTheme);
  $('#themeToggleMenu').addEventListener('click', toggleTheme);

  // All [data-nav] links/buttons.
  $$('[data-nav]').forEach(el => {
    el.addEventListener('click', (ev) => { ev.preventDefault(); goTo(el.dataset.nav); });
  });

  // Auth tabs.
  $('#tabLogin').addEventListener('click', () => setAuthTab('login'));
  $('#tabRegister').addEventListener('click', () => setAuthTab('register'));

  // Login — POST /api/auth/login
  $('#loginForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const msg = $('#loginMsg');
    msg.textContent = 'Logging in…'; msg.className = 'form-msg';
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: { email: formValue(ev.target, 'email'), password: formValue(ev.target, 'password') },
      });
      await afterAuth(data, 'Welcome back!');
      showView('app'); showTab('home'); loadFeed(); loadApplications();
    } catch (e) {
      msg.textContent = e.message; msg.className = 'form-msg error';
    }
  });

  // Register — POST /api/auth/register
  $('#registerForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const msg = $('#registerMsg');
    msg.textContent = 'Creating your account…'; msg.className = 'form-msg';
    // Open the dashboard tab NOW, on the submit click, so the browser
    // does not block it as a popup — the API call comes after.
    let dashTab = null;
    try { dashTab = window.open('about:blank', '_blank'); } catch (_) { dashTab = null; }
    try {
      const f = ev.target;
      const data = await api('/api/auth/register', {
        method: 'POST',
        body: {
          name: formValue(f, 'name'),
          email: formValue(f, 'email'),
          password: formValue(f, 'password'),
          role: (f.querySelector('input[name="role"]:checked') || {}).value || 'seeker',
          phone: formValue(f, 'phone'),
          city: formValue(f, 'city'),
          idCardNumber: formValue(f, 'idCardNumber'),
        },
      });
      await afterAuth(data, 'Account created — welcome to HomeWork237!');
      if (dashTab && !dashTab.closed) {
        // Dashboard lives in the new tab; this tab stays on the landing page.
        try { dashTab.location.href = '/?dashboard=1'; } catch (_) { /* same-origin, should not fail */ }
        showView('landing'); loadStats(); loadLandingPreview();
        toast('Your dashboard opened in a new tab — this page stays here.');
      } else {
        // Browser blocked the new tab: fall back to the old same-tab flow.
        $('#roleWelcome').textContent = 'WELCOME, ' + (state.user.name || '').toUpperCase() + '!';
        showView('role'); // role choice: Find Work or Find a Home first
        if (dashTab === null) toast('Your browser blocked the new tab, so your dashboard opened here instead.');
      }
    } catch (e) {
      if (dashTab && !dashTab.closed) { try { dashTab.close(); } catch (_) { /* ignore */ } }
      msg.textContent = e.message; msg.className = 'form-msg error';
    }
  });

  // Role choice after sign-up — Find Work or Find a Home first.
  $$('[data-role-choice]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.roleChoice = btn.dataset.roleChoice;
      state.feedFilter = btn.dataset.roleChoice === 'home' ? 'house' : 'job';
      $$('[data-feed-filter]').forEach(c => c.classList.toggle('active', c.dataset.feedFilter === state.feedFilter));
      showView('app'); showTab('home'); loadFeed(); loadApplications();
    });
  });

  // Dashboard bottom tabs.
  $$('.tab-btn').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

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
  $$('[data-feed-filter]').forEach(chip => {
    chip.addEventListener('click', () => {
      state.feedFilter = chip.dataset.feedFilter;
      $$('[data-feed-filter]').forEach(c => c.classList.toggle('active', c === chip));
      // Paging is server-side, so switching Jobs/Houses reloads page 0.
      state.feedCategory = '';
      loadFeed();
      loadPopular();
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
  // Feed style: List or Reel (full-screen swipe, one by one).
  $('#feedModeList').addEventListener('click', () => setFeedMode('list'));
  $('#feedModeReel').addEventListener('click', () => setFeedMode('reel'));
  // Reel endless scroll: near the bottom of the reel, load the next page.
  $('#reelFeed').addEventListener('scroll', () => {
    const reel = $('#reelFeed');
    const type = state.feedFilter;
    if (state.feedMode !== 'reel') return;
    if (reel.scrollTop + reel.clientHeight > reel.scrollHeight - 400 && state.feedHasMore[type] && !state.feedLoading) loadFeedPage(true);
  });
  $('#nearMeBtn').addEventListener('click', toggleNearMe);
  try {
    const savedNear = JSON.parse(localStorage.getItem('hw237_near') || 'null');
    if (savedNear && Number.isFinite(savedNear.lat) && Number.isFinite(savedNear.lng)) {
      state.nearLoc = savedNear; state.nearOn = true;
      const nb = $('#nearMeBtn');
      nb.classList.add('active'); nb.textContent = '📍 NEAR ME ✓';
    }
  } catch (_) {}
  // Post form: "use my current location" fills city/quarter from the
  // browser location (reverse lookup). Only city/quarter are stored with
  // the listing; exact coordinates are never shown to other users.
  $('#useMyLocationBtn').addEventListener('click', async () => {
    const msg = $('#postMsg');
    if (!navigator.geolocation) { msg.textContent = 'Your browser does not support location — please type your quarter and city.'; msg.className = 'form-msg error'; return; }
    msg.textContent = 'Finding your place…'; msg.className = 'form-msg';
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
        msg.textContent = (quarter || city) ? 'Location filled in — check it and change it if it is wrong.' : 'Location saved, but I could not find your quarter — please type it.';
        msg.className = 'form-msg ok';
      } catch (_) {
        msg.textContent = 'Location saved, but I could not find your quarter name — please type it.';
        msg.className = 'form-msg ok';
      }
    }, () => {
      msg.textContent = 'Location not shared — please type your quarter and city.';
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
      const data = await api('/api/profile', { method: 'PATCH', isForm: true, body: fd });
      state.user = data.user || data || state.user;
      updateAuthUI();
      msg.textContent = 'Profile saved.'; msg.className = 'form-msg ok';
      $('#avatarInput').value = '';
      $('#removeAvatar').checked = false;
      loadProfileTab();
    } catch (e) {
      // Photo-service failures say so in plain words (the server key may
      // be wrong in Render) — never a silent failure.
      msg.textContent = /photo upload failed/i.test(e.message)
        ? 'Could not save: the photo could not be uploaded — the photo service on the server is not set up correctly. Try again later, or save without a new photo.'
        : 'Could not save: ' + e.message;
      msg.className = 'form-msg error';
    }
  });

  // Profile photo preview as soon as a picture is picked.
  $('#avatarInput').addEventListener('change', (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    $('#avatarPreviewWrap').innerHTML = '<img class="avatar avatar-lg" src="' + url + '" alt="New profile photo preview">';
  });

  // Messages thread: back to the conversation list, and reply composer.
  $('#threadBackBtn').addEventListener('click', () => loadConversations());
  $('#threadForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const msg = $('#threadMsg');
    const input = $('#threadInput');
    const partner = state.threadPartner;
    if (!partner) { msg.textContent = 'Pick a conversation first.'; return; }
    if (!input.value.trim()) return;
    try {
      await api('/api/messages', { method: 'POST', body: { receiverId: partner.id, body: input.value.trim() } });
      input.value = '';
      msg.textContent = '';
      await loadMessages();
    } catch (e) {
      msg.textContent = 'Could not send: ' + e.message;
      msg.className = 'form-msg error';
    }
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
    if (!state.threadPartner) { vmsg.textContent = 'Pick a conversation first.'; return; }
    if (!window.MediaRecorder) { vmsg.textContent = 'Voice notes are not supported in this browser.'; return; }
    try {
      voiceStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceChunks = [];
      voiceRecorder = new MediaRecorder(voiceStream);
      voiceRecorder.ondataavailable = (ev) => { if (ev.data && ev.data.size) voiceChunks.push(ev.data); };
      voiceRecorder.onstop = async () => {
        voiceBtn.textContent = '🎤';
        voiceStream.getTracks().forEach(t => t.stop());
        const blob = new Blob(voiceChunks, { type: voiceRecorder.mimeType || 'audio/webm' });
        if (!blob.size) { vmsg.textContent = 'Nothing was recorded — try again.'; return; }
        vmsg.textContent = 'Sending voice note…';
        try {
          const fd = new FormData();
          fd.append('audio', blob, 'voice-note.webm');
          fd.append('receiverId', state.threadPartner.id);
          await api('/api/messages/voice', { method: 'POST', isForm: true, body: fd });
          vmsg.textContent = 'Voice note sent.';
          await loadMessages();
        } catch (e) { vmsg.textContent = 'Could not send voice note: ' + e.message; }
      };
      voiceRecorder.start();
      voiceBtn.textContent = '⏹ STOP';
      vmsg.textContent = 'Recording… tap STOP when done.';
    } catch (e) { vmsg.textContent = 'Could not start recording: microphone permission is needed.'; }
  });

  // Notifications bell -> Menu tab (notifications live there).
  const bell = $('#notifBell');
  if (bell) bell.addEventListener('click', () => { showTab('menu'); loadNotifications(); });
  const markAll = $('#markAllReadBtn');
  if (markAll) markAll.addEventListener('click', async () => { try { await api('/api/notifications/read-all', { method: 'POST' }); await loadNotifications(); } catch (e) { toast('Could not mark read: ' + e.message); } });

  // Save this search (seeker Home).
  const saveSearchBtn = $('#saveSearchBtn');
  if (saveSearchBtn) saveSearchBtn.addEventListener('click', async () => {
    const q = ($('#searchInput') || {}).value ? $('#searchInput').value.trim() : '';
    const city = state.user && state.user.city ? state.user.city : 'Douala';
    const maxPrice = window.prompt('Maximum price in FCFA (leave empty for no limit):');
    try {
      await api('/api/saved-searches', { method: 'POST', body: { query: q || null, city, maxPrice: maxPrice ? Number(maxPrice) : null, listingType: state.feedFilter === 'house' ? 'house' : 'job' } });
      toast('Search saved — matching new listings will show under it.');
      await loadSavedSearches();
    } catch (e) { toast('Could not save search: ' + e.message); }
  });

  // Map view: listings grouped by place (no GPS stored or invented).
  const mapBtn = $('#mapToggleBtn');
  if (mapBtn) mapBtn.addEventListener('click', () => {
    state.mapMode = !state.mapMode;
    mapBtn.textContent = state.mapMode ? '✕ CLOSE MAP' : '🗺 MAP VIEW';
    renderMapView();
  });

  // Public profile overlay: back to where we came from.
  $('#userProfileBackBtn').addEventListener('click', () => {
    if (userProfileReturn === 'detail' && state.currentListing) openDetail(state.currentListing.type, state.currentListing.data);
    else { showView('app'); showTab('home'); }
  });

  // Logout.
  $('#logoutBtn').addEventListener('click', logout);

  // Post / edit form — POST /api/jobs|houses, PATCH /api/jobs|houses/:id (multipart).
  $('#postForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const msg = $('#postMsg');
    const kind = $('#postKind').value;
    const editId = $('#postEditId').value;
    msg.textContent = editId ? 'Saving changes…' : 'Publishing…';
    msg.className = 'form-msg';
    try {
      const fd = buildListingFormData(kind);
      if (editId) {
        await api('/api/' + (kind === 'job' ? 'jobs' : 'houses') + '/' + encodeURIComponent(editId), {
          method: 'PATCH', isForm: true, body: fd,
        });
        toast('Listing updated.');
      } else {
        await api('/api/' + (kind === 'job' ? 'jobs' : 'houses'), {
          method: 'POST', isForm: true, body: fd,
        });
        toast('Listing published! It is now live in the feed.');
      }
      showView('app'); showTab('home');
      await loadFeed();
    } catch (e) {
      msg.textContent = 'Could not save: ' + e.message; msg.className = 'form-msg error';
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
      msg.textContent = 'Thank you — your message was sent.'; msg.className = 'form-msg ok';
      ev.target.reset();
    } catch (e) {
      msg.textContent = 'Could not send: ' + e.message; msg.className = 'form-msg error';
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
  if (state.token) {
    loadMe().then(() => {
      if (!state.user) return;
      // ?dashboard=1 — opened in a new tab after creating an account:
      // seekers still pick Find Work / Find a Home first; employers and
      // landlords go straight to their dashboard home.
      if (new URLSearchParams(window.location.search).get('dashboard') === '1') {
        if (state.user.role === 'seeker') {
          $('#roleWelcome').textContent = 'WELCOME, ' + (state.user.name || '').toUpperCase() + '!';
          showView('role');
        } else {
          showView('app'); showTab('home'); loadFeed(); loadApplications();
        }
        return;
      }
      showView('app'); showTab('home'); loadFeed(); loadApplications();
    });
  }

  // Ask HomeWork — text question -> POST /api/ask -> answer + live cards.
  // Chat-style: the conversation stays in the session for follow-ups.
  $('#askBtn').addEventListener('click', () => askHomeWork());
  $('#askInput').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); askHomeWork(); } });
  $('#askMicBtn').addEventListener('click', askByVoice);
  $$('#askChips .ask-chip').forEach(chip => {
    chip.addEventListener('click', () => askHomeWork(chip.dataset.askQ || chip.textContent));
  });

  // Forgot password — "Forgot password?" under LOG IN, reset link from
  // ?reset=TOKEN (the owner shares the link until email delivery exists).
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
    msg.textContent = 'Sending…'; msg.className = 'form-msg';
    try {
      const data = await api('/api/auth/forgot-password', { method: 'POST', body: { email: $('#forgotEmail').value.trim() } });
      msg.textContent = data.message || 'If an account exists for that email, a reset link has been sent.';
      msg.className = 'form-msg ok';
    } catch (e) {
      msg.textContent = 'Could not send: ' + e.message; msg.className = 'form-msg error';
    }
  });
  $('#resetForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const msg = $('#resetMsg');
    const p1 = $('#resetPassword').value, p2 = $('#resetPassword2').value;
    if (p1 !== p2) { msg.textContent = 'The two new passwords do not match.'; msg.className = 'form-msg error'; return; }
    msg.textContent = 'Setting your new password…'; msg.className = 'form-msg';
    try {
      const data = await api('/api/auth/reset-password', { method: 'POST', body: { token: state.resetToken, password: p1 } });
      msg.textContent = data.message || 'Your password has been changed.'; msg.className = 'form-msg ok';
      setTimeout(() => { $('#resetForm').classList.add('hidden'); $('#loginForm').classList.remove('hidden'); setAuthTab('login'); showView('auth'); toast('Password changed — log in with your new password.'); }, 1200);
    } catch (e) {
      msg.textContent = 'Could not reset: ' + e.message; msg.className = 'form-msg error';
    }
  });
  // ?reset=TOKEN — open the reset form straight away.
  const resetToken = new URLSearchParams(window.location.search).get('reset');
  if (resetToken) {
    state.resetToken = resetToken;
    showView('auth'); setAuthTab('login');
    $('#loginForm').classList.add('hidden');
    $('#forgotForm').classList.add('hidden');
    $('#resetForm').classList.remove('hidden');
  }
}

document.addEventListener('DOMContentLoaded', init);
