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
  feedFilter: 'all',   // all | job | house
  feedShown: 9,        // how many feed cards are visible (Load more)
  feedQuery: '',
  roleChoice: null,    // 'work' | 'home', picked on the role screen
  currentListing: null,// { type: 'job'|'house', data } open in the detail view
  adminData: null,     // GET /api/admin/overview result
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

const VIEWS = ['landing', 'auth', 'role', 'app', 'detail', 'post', 'admin'];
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
  const titles = { home: 'HOME', profile: 'MY PROFILE', messages: 'MESSAGES', menu: 'MENU / SETTINGS' };
  $('#dashTitle').textContent = titles[tab] || 'HOME';
  if (tab === 'profile') loadProfileTab();
  if (tab === 'messages') loadMessages();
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
    $('#statApps').textContent = s.applications ?? s.totalApplications ?? s.applicationCount ?? '—';
    $('#statsNote').textContent = 'Live numbers from HomeWork237.';
  } catch (e) {
    $('#statsNote').textContent = 'Live stats are unavailable right now — please try again later.';
  }
}

/* ---------- auth: register / login / logout ---------- */

function setAuthTab(which) {
  $('#tabLogin').classList.toggle('active', which === 'login');
  $('#tabRegister').classList.toggle('active', which === 'register');
  $('#loginForm').classList.toggle('hidden', which !== 'login');
  $('#registerForm').classList.toggle('hidden', which !== 'register');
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
    $('#menuRole').textContent = (state.user.role || 'seeker').toUpperCase();
    $('#menuEmail').textContent = state.user.email || '';
    $('#adminRow').classList.toggle('hidden', !isOwner());
  }
}

function logout() {
  state.token = null;
  state.user = null;
  state.saved.clear();
  localStorage.removeItem('hw237_token');
  updateAuthUI();
  showView('landing');
  loadStats();
  toast('Logged out. See you soon!');
}

/* ---------- feed: jobs + houses ---------- */

/** Load jobs and houses from the API (with the current search text). */
async function loadFeed() {
  const q = state.feedQuery ? '?q=' + encodeURIComponent(state.feedQuery) : '';
  $('#feedStatus').textContent = 'Loading listings…';
  try {
    const [jobsData, housesData] = await Promise.all([
      api('/api/jobs' + q),    // GET /api/jobs?q=
      api('/api/houses' + q),  // GET /api/houses?q=
    ]);
    state.jobs = itemsOf(jobsData);
    state.houses = itemsOf(housesData);
  } catch (e) {
    $('#feedStatus').textContent = 'Could not load listings: ' + e.message;
    return;
  }
  state.feedShown = 9;
  renderFeed();
  await loadSaved(); // refresh the saved markers after the feed loads
}

/** One listing card. Photo first, then title, pay/price, location, badge. */
function listingCard(item, type) {
  const isJob = type === 'job';
  const id = item.id;
  const title = item.title || '(No title)';
  const price = isJob ? fcfa(item.pay_amount) : fcfa(item.price_amount);
  const period = isJob ? (item.pay_period || '') : (item.price_period || '');
  const location = [item.location, item.city].filter(Boolean).join(', ');
  const status = (item.status || 'available').toLowerCase();
  const photo = item.photo_url || item.photoUrl || item.photo || '';
  const saved = state.saved.has(type + ':' + id);

  const card = document.createElement('article');
  card.className = 'listing-card';
  card.innerHTML =
    (photo
      ? '<img src="' + esc(photo) + '" alt="" loading="lazy">'
      : '<div class="listing-photo-placeholder">NO PHOTO YET</div>') +
    '<div class="listing-body">' +
      '<span class="badge badge-' + esc(type) + '">' + esc(isJob ? 'JOB' : 'HOUSE') + '</span> ' +
      '<span class="badge badge-' + esc(status) + '">' + esc(status) + '</span>' +
      '<h3>' + esc(title) + '</h3>' +
      '<p class="listing-price">' + esc(price) + (period ? ' <span class="dim">/ ' + esc(period) + '</span>' : '') + '</p>' +
      '<p class="listing-meta">' + esc(location || 'Douala') + '</p>' +
      (item.category ? '<p class="listing-meta">' + esc(item.category) + '</p>' : '') +
      (item.rooms != null && !isJob ? '<p class="listing-meta">' + esc(item.rooms) + ' room(s)</p>' : '') +
    '</div>' +
    '<div class="card-actions">' +
      '<button type="button" class="btn btn-primary btn-view">VIEW</button>' +
      '<button type="button" class="btn btn-outline btn-save">' + (saved ? '★ SAVED' : '☆ SAVE') + '</button>' +
    '</div>';
  card.querySelector('.btn-view').addEventListener('click', () => openDetail(type, item));
  card.querySelector('.btn-save').addEventListener('click', (ev) => {
    ev.stopPropagation();
    toggleSave(type, id);
  });
  card.addEventListener('click', () => openDetail(type, item));
  return card;
}

function renderFeed() {
  const feed = $('#feed');
  feed.innerHTML = '';
  let all = [];
  if (state.feedFilter !== 'house') state.jobs.forEach(j => all.push({ type: 'job', data: j }));
  if (state.feedFilter !== 'job') state.houses.forEach(h => all.push({ type: 'house', data: h }));
  // Newest first when the API gives us a date.
  all.sort((a, b) => new Date(b.data.created_at || 0) - new Date(a.data.created_at || 0));

  // Seekers see everything; employers/landlords also see the public feed,
  // plus their own posts at the top of their Home tab (see renderOwnerHome).
  const visible = all.slice(0, state.feedShown);
  visible.forEach(entry => feed.appendChild(listingCard(entry.data, entry.type)));

  if (!all.length) {
    $('#feedStatus').textContent = state.feedQuery
      ? 'No listings match "' + state.feedQuery + '" yet. Try a different search.'
      : 'No listings yet — be the first to post one!';
  } else if (all.length > state.feedShown) {
    $('#feedStatus').textContent = 'Showing ' + visible.length + ' of ' + all.length + ' listings.';
    $('#loadMoreBtn').classList.remove('hidden');
  } else {
    $('#feedStatus').textContent = 'Showing all ' + all.length + ' listings.';
    $('#loadMoreBtn').classList.add('hidden');
  }
  renderOwnerHome();
}

/** Employer Home shows their jobs + applications; landlord Home shows houses. */
function renderOwnerHome() {
  const role = state.user && state.user.role;
  const bar = $('#ownerPostBar');
  if (role === 'employer' || role === 'landlord') {
    bar.classList.remove('hidden');
    const kind = role === 'employer' ? 'job' : 'house';
    $('#newPostBtn').textContent = '+ POST A NEW ' + kind.toUpperCase();
    $('#ownerPostNote').textContent = role === 'employer'
      ? 'Your posted jobs appear below. Seekers apply; you accept or reject.'
      : 'Your houses appear below, with their availability status.';
    $('#newPostBtn').onclick = () => openPostForm(kind);
  } else {
    bar.classList.add('hidden');
  }
  // Applications received (employers) live under the feed.
  const appsWrap = $('#employerApps');
  if (role === 'employer') {
    appsWrap.classList.remove('hidden');
    renderEmployerApplications();
  } else {
    appsWrap.classList.add('hidden');
  }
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
    wrap.innerHTML = '<p class="dim">Nothing saved yet. Tap ☆ SAVE on any listing.</p>';
    return;
  }
  all.forEach(e => wrap.appendChild(listingCard(e.data, e.type)));
}

/* ---------- Ask HomeWork — simple keyword helper (NOT a real AI model) ---------- */

const ASK_GUIDANCE = [
  { keys: ['apply', 'postuler', 'comment postuler', 'how do i apply', 'how to apply'],
    answer: 'To apply: open a job, tap APPLY, write a short message about yourself, and send it. The employer will see your application and can accept or reject it. You never pay to apply — if anyone asks you for money to get a job, do not pay and report it.' },
  { keys: ['pay', 'payment', 'mtn', 'orange money', 'payer', 'paiement'],
    answer: 'Payments by MTN / Orange Money are coming later. Right now HomeWork237 does not take any payment — do not send money to anyone through the app. Agree on pay face to face and only after you have seen the job or the house.' },
  { keys: ['scam', 'arnaque', 'fraud', 'cheat', 'cheated', 'safe', 'sécurité'],
    answer: 'Stay safe: never pay before you have seen the house or met the employer. Check the poster\u2019s ratings and reviews, meet in a public place, and ask for the ID-card and clean-record checks listed on job posts. If a listing looks fake, do not apply — tell us through the Contact form.' },
  { keys: ['account', 'compte', 'sign up', 'register', 'inscription', 'create account'],
    answer: 'Create an account with your name, email and password, then pick your role: seeker, employer or landlord. Google and Facebook sign-in are not available yet — accounts are email + password for now.' },
  { keys: ['house', 'maison', 'chambre', 'room', 'appartement', 'apartment', 'logement', 'louer'],
    answer: 'To find a house: use the search bar with the quarter (e.g. Bonaberi) and your budget, e.g. “room under 50000 in Bonaberi”. Open a listing to see the photo first, then the price, conditions and the landlord\u2019s ratings.' },
  { keys: ['job', 'work', 'travail', 'emploi', 'boulot'],
    answer: 'To find work: search by the kind of work (e.g. plumber, driver, cleaner) and the quarter, e.g. “plumber in Douala”. Open a job to see the pay, the requirements and the employer\u2019s ratings, then apply.' },
];

function askHomeWork() {
  const raw = $('#askInput').value.trim();
  const box = $('#askAnswer');
  if (!raw) { box.textContent = 'Type a question first — e.g. “plumber in Douala”.'; return; }
  const q = raw.toLowerCase();

  // 1) Price limit: "under 50000" / "moins de 50000" / "below 50000".
  let maxPrice = null;
  const priceMatch = q.match(/(?:under|below|moins de|<)\s*(\d+)/);
  if (priceMatch) maxPrice = Number(priceMatch[1]);

  // 2) Location words: match against the listing's location/city.
  const all = [
    ...state.jobs.map(j => ({ type: 'job', data: j })),
    ...state.houses.map(h => ({ type: 'house', data: h })),
  ];
  const words = q.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2);
  const stopwords = new Set(['under', 'below', 'room', 'house', 'maison', 'chambre', 'with', 'pour', 'dans', 'find', 'trouver', 'need', 'want', 'veux', 'cherche']);
  const keywords = words.filter(w => !stopwords.has(w) && !/^\d+$/.test(w));

  const matches = all.filter(entry => {
    const d = entry.data;
    const hay = [d.title, d.description, d.category, d.location, d.city].join(' ').toLowerCase();
    const amount = entry.type === 'job' ? Number(d.pay_amount) : Number(d.price_amount);
    if (maxPrice != null && Number.isFinite(amount) && amount > maxPrice) return false;
    if (!keywords.length) return maxPrice != null; // price-only search
    return keywords.some(k => hay.includes(k));
  }).slice(0, 5);

  let answer = '';
  if (matches.length) {
    answer = 'Here is what I found for “' + raw + '”:\n' +
      matches.map(m => {
        const d = m.data;
        const price = m.type === 'job' ? fcfa(d.pay_amount) : fcfa(d.price_amount);
        return '• ' + (d.title || 'Untitled') + ' — ' + price + ' — ' + [d.location, d.city].filter(Boolean).join(', ');
      }).join('\n') +
      '\nTap a listing in the feed to see its photo, requirements and ratings.';
  } else {
    const guide = ASK_GUIDANCE.find(g => g.keys.some(k => q.includes(k)));
    answer = guide ? guide.answer
      : 'I could not find a listing for “' + raw + '” right now. Try a simpler search — a job (plumber, driver, cleaner), a place (Bonaberi, Akwa, Douala) or a budget (“room under 50000”). You can also ask how to apply, or how to stay safe from scams.';
  }
  box.textContent = answer;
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

/** Open the detail view for one job or house. */
async function openDetail(type, item) {
  state.currentListing = { type, data: item };
  const isJob = type === 'job';
  const body = $('#detailBody');
  const posterId = posterIdOf(item);
  const status = (item.status || 'available').toLowerCase();
  const isMine = state.user && posterId && String(posterId) === String(state.user.id);
  const saved = state.saved.has(type + ':' + item.id);

  body.innerHTML =
    (item.photo_url
      ? '<img class="detail-photo" src="' + esc(item.photo_url) + '" alt="Photo of ' + esc(item.title || 'listing') + '">'
      : '<div class="listing-photo-placeholder">NO PHOTO YET</div>') +
    '<div class="detail-body">' +
      '<span class="badge badge-' + esc(type) + '">' + esc(isJob ? 'JOB' : 'HOUSE') + '</span> ' +
      '<span class="badge badge-' + esc(status) + '">' + esc(status) + '</span>' +
      '<h2>' + esc(item.title || '(No title)') + '</h2>' +
      '<p class="listing-price">' + esc(isJob ? fcfa(item.pay_amount) : fcfa(item.price_amount)) +
        ' <span class="dim">/ ' + esc(isJob ? (item.pay_period || '') : (item.price_period || '')) + '</span></p>' +
      '<p><strong>LOCATION:</strong> ' + esc([item.location, item.city].filter(Boolean).join(', ') || 'Douala') + '</p>' +
      (item.category ? '<p><strong>CATEGORY:</strong> ' + esc(item.category) + '</p>' : '') +
      (item.rooms != null && !isJob ? '<p><strong>ROOMS:</strong> ' + esc(item.rooms) + '</p>' : '') +
      '<p>' + esc(item.description || '') + '</p>' +
      '<h3>REQUIREMENTS &amp; CONDITIONS</h3>' +
      '<p><strong>Requirements:</strong> ' + esc(item.requirements || 'Not specified.') + '</p>' +
      '<p><strong>Conditions:</strong> ' + esc(item.conditions || 'Not specified.') + '</p>' +
      (isJob ? '<p class="notice">Job posts on HomeWork237 include ID-card and clean-record checks where the employer requires them — see the requirements above.</p>' : '') +
      '<div id="posterBox"><p class="dim">Loading poster profile…</p></div>' +
      '<div class="detail-actions" id="detailActions"></div>' +
      '<div id="rateBox"></div>' +
    '</div>';

  showView('detail');

  // Poster profile + ratings — GET /api/profile/:id. Phone/email are never shown.
  if (posterId) {
    try {
      const profile = await api('/api/profile/' + encodeURIComponent(posterId));
      const p = profile.user || profile;
      const ratings = profile.ratings || profile.reviews || p.ratings || p.reviews || [];
      const stars = ratings.length
        ? (ratings.reduce((s, r) => s + Number(r.stars || r.rating || 0), 0) / ratings.length).toFixed(1)
        : null;
      $('#posterBox').innerHTML =
        '<h3>POSTED BY</h3>' +
        '<p><strong>' + esc(p.name || posterNameOf(item)) + '</strong> · ' + esc(p.city || item.city || 'Douala') + '</p>' +
        (p.bio ? '<p>' + esc(p.bio) + '</p>' : '') +
        '<p class="dim">Verification: ' + esc(p.verified ? 'verified account' : 'account not yet verified — check ratings and meet in person before paying anything.') + '</p>' +
        (stars ? '<p><span class="rating-stars">' + '★'.repeat(Math.round(Number(stars))) + '</span> ' + esc(stars) + ' / 5 from ' + ratings.length + ' review(s)</p>' : '<p class="dim">No ratings yet.</p>') +
        ratings.slice(0, 3).map(r =>
          '<div class="review"><span class="rating-stars">' + '★'.repeat(Number(r.stars || r.rating || 0)) + '</span> ' + esc(r.comment || '') + '</div>'
        ).join('');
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
    // Owner: edit, delete, change status.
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
        await api(path, { method: 'PATCH', body: { status: sel.value } }); // PATCH /api/jobs|houses/:id/status
        toast('Status updated to ' + sel.value + '.');
        await loadFeed();
        openDetail(type, Object.assign({}, item, { status: sel.value }));
      } catch (e) { toast('Could not update status: ' + e.message); }
    });
  } else if (state.user) {
    addBtn(saved ? '★ SAVED' : '☆ SAVE', 'btn-outline', () => toggleSave(type, item.id).then(() => openDetail(type, item)));
    if (isJob && state.user.role === 'seeker') {
      addBtn('APPLY', 'btn-primary', () => applyToJob(item.id));
    }
    addBtn('MESSAGE', 'btn-primary', () => {
      // Prefill the Messages tab with this poster, then switch to it.
      const pid = posterIdOf(item);
      if (pid) $('#msgReceiverId').value = pid;
      $('#msgBody').value = 'Hello, I am interested in your ' + (isJob ? 'job' : 'house') + ': ' + (item.title || '') + '.';
      $('#msgBody').dataset.listingType = type;
      $('#msgBody').dataset.listingId = item.id;
      showView('app');
      showTab('messages');
      $('#msgBody').focus();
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
            await api('/api/ratings', { // POST /api/ratings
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

/** POST /api/jobs/:id/apply — seekers apply to a job. */
async function applyToJob(jobId) {
  const message = window.prompt('Write a short message to the employer (optional):', '') || '';
  try {
    await api('/api/jobs/' + encodeURIComponent(jobId) + '/apply', {
      method: 'POST', body: { message },
    });
    toast('Application sent! The employer will see it under their Home tab.');
    await loadApplications();
  } catch (e) {
    toast('Could not apply: ' + e.message);
  }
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
  set('#postCategory', existing ? existing.category : '');
  set('#postPayAmount', existing ? existing.pay_amount : '');
  set('#postPayPeriod', existing ? existing.pay_period : 'month');
  set('#postPriceAmount', existing ? existing.price_amount : '');
  set('#postPricePeriod', existing ? existing.price_period : 'month');
  set('#postRooms', existing ? existing.rooms : '');
  set('#postLocation', existing ? existing.location : '');
  set('#postCity', existing ? existing.city : 'Douala');
  set('#postRequirements', existing ? existing.requirements : '');
  set('#postConditions', existing ? existing.conditions : '');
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
    fd.append('category', formValue(f, 'category'));
    fd.append('pay_amount', formValue(f, 'pay_amount'));
    fd.append('pay_period', formValue(f, 'pay_period'));
  } else {
    fd.append('price_amount', formValue(f, 'price_amount'));
    fd.append('price_period', formValue(f, 'price_period'));
    fd.append('rooms', formValue(f, 'rooms'));
  }
  const photo = $('#postPhoto').files[0];
  if (photo) fd.append('photo', photo); // gallery photo upload (image only, see accept="image/*")
  if ($('#postEditId').value && $('#removePhoto').checked) fd.append('removePhoto', 'true');
  return fd;
}

/* ---------- applications ---------- */

async function loadApplications() {
  if (!state.user) return;
  try {
    state.applications = itemsOf(await api('/api/applications')); // GET /api/applications
  } catch (e) { state.applications = []; }
  renderSeekerApplications();
  renderEmployerApplications();
}

function renderSeekerApplications() {
  const wrap = $('#seekerAppsWrap');
  const list = $('#seekerAppsList');
  if (!wrap || !list) return;
  const isSeeker = state.user && state.user.role === 'seeker';
  wrap.classList.toggle('hidden', !isSeeker);
  if (!isSeeker) return;
  const mine = state.applications.filter(a =>
    String(a.applicant_id || a.applicantId || a.user_id) === String(state.user.id) ||
    !a.applicant_id); // when the API returns only my applications, show them all
  if (!mine.length) { list.innerHTML = '<p class="dim">You have not applied to any job yet.</p>'; return; }
  list.innerHTML = '';
  mine.forEach(a => {
    const row = document.createElement('div');
    row.className = 'app-row';
    row.innerHTML =
      '<strong>' + esc(a.job_title || a.jobTitle || ('Job #' + esc(a.job_id || a.jobId || ''))) + '</strong>' +
      ' <span class="badge badge-' + esc((a.status || 'pending').toLowerCase()) + '">' + esc(a.status || 'pending') + '</span>' +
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

function renderEmployerApplications() {
  const list = $('#employerAppsList');
  if (!list) return;
  const isEmployer = state.user && state.user.role === 'employer';
  if (!isEmployer) { list.innerHTML = ''; return; }
  // Applications received = applications on my jobs.
  const myJobIds = new Set(state.jobs
    .filter(j => String(posterIdOf(j)) === String(state.user.id))
    .map(j => String(j.id)));
  const received = state.applications.filter(a => myJobIds.has(String(a.job_id || a.jobId || a.listing_id)));
  const show = received.length ? received : []; // only show applications to my jobs
  if (!show.length) { list.innerHTML = '<p class="dim">No applications received yet.</p>'; return; }
  list.innerHTML = '';
  show.forEach(a => {
    const row = document.createElement('div');
    row.className = 'app-row';
    row.innerHTML =
      '<strong>' + esc(a.applicant_name || a.applicantName || 'Applicant') + '</strong>' +
      ' <span class="badge badge-' + esc((a.status || 'pending').toLowerCase()) + '">' + esc(a.status || 'pending') + '</span>' +
      '<p class="dim">' + esc(a.message || '') + '</p>' +
      '<div class="row-actions"></div>';
    const actions = row.querySelector('.row-actions');
    [['ACCEPT', 'accepted', 'btn-primary'], ['REJECT', 'rejected', 'btn-outline']].forEach(([label, status, cls]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn ' + cls; b.textContent = label;
      b.addEventListener('click', async () => {
        try {
          await api('/api/applications/' + encodeURIComponent(a.id) + '/status', { // PATCH /api/applications/:id/status
            method: 'PATCH', body: { status },
          });
          toast('Application ' + status + '.');
          await loadApplications();
        } catch (e) { toast('Could not update: ' + e.message); }
      });
      actions.appendChild(b);
    });
    list.appendChild(row);
  });
}

/* ---------- profile tab ---------- */

async function loadProfileTab() {
  if (!state.user) return;
  $('#pfName').value = state.user.name || '';
  $('#pfPhone').value = state.user.phone || '';
  $('#pfCity').value = state.user.city || '';
  $('#pfBio').value = state.user.bio || '';
  renderFeedSavedOnly();
  // My full profile incl. ratings/reviews — GET /api/profile/:id.
  const card = $('#profileCard');
  try {
    const profile = await api('/api/profile/' + encodeURIComponent(state.user.id));
    const p = profile.user || profile;
    const ratings = profile.ratings || profile.reviews || p.ratings || p.reviews || [];
    const avg = ratings.length
      ? (ratings.reduce((s, r) => s + Number(r.stars || r.rating || 0), 0) / ratings.length).toFixed(1)
      : null;
    card.innerHTML =
      '<h3>' + esc(p.name || state.user.name || '') + '</h3>' +
      '<p><strong>ROLE:</strong> ' + esc((p.role || state.user.role || 'seeker').toUpperCase()) + ' · <strong>CITY:</strong> ' + esc(p.city || state.user.city || 'Douala') + '</p>' +
      (p.bio ? '<p>' + esc(p.bio) + '</p>' : '<p class="dim">No bio yet — add one below.</p>') +
      '<p class="dim">Verification: ' + esc(p.verified ? 'verified account' : 'not yet verified') + ' · Your phone number is private and never shown to other users.</p>' +
      (avg ? '<p><span class="rating-stars">' + '★'.repeat(Math.round(Number(avg))) + '</span> ' + esc(avg) + ' / 5 from ' + ratings.length + ' review(s)</p>' : '<p class="dim">No ratings yet.</p>') +
      ratings.slice(0, 5).map(r =>
        '<div class="review"><span class="rating-stars">' + '★'.repeat(Number(r.stars || r.rating || 0)) + '</span> ' + esc(r.comment || '') + '</div>'
      ).join('');
  } catch (e) {
    card.innerHTML = '<h3>' + esc(state.user.name || '') + '</h3><p class="dim">Could not load ratings: ' + esc(e.message) + '</p>';
  }
}

/* ---------- messages ---------- */

async function loadMessages() {
  if (!state.user) return;
  const list = $('#messagesList');
  try {
    state.messages = itemsOf(await api('/api/messages')); // GET /api/messages
  } catch (e) {
    list.innerHTML = '<p class="dim">Could not load messages: ' + esc(e.message) + '</p>';
    return;
  }
  if (!state.messages.length) {
    list.innerHTML = '<p class="dim">No messages yet. Open a listing and tap MESSAGE to start one.</p>';
    return;
  }
  list.innerHTML = '';
  state.messages.forEach(m => {
    const mine = String(m.sender_id || m.senderId) === String(state.user.id);
    const row = document.createElement('div');
    row.className = 'msg' + (mine ? ' mine' : '');
    row.innerHTML =
      '<p>' + esc(m.body || m.message || '') + '</p>' +
      '<p class="msg-meta">' + esc(mine ? 'You' : (m.sender_name || m.senderName || 'Them')) +
      ' · ' + esc(m.created_at || m.createdAt || '') + '</p>' +
      (mine ? '<div class="msg-actions"></div>' : '');
    if (mine) {
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'btn btn-danger'; del.textContent = 'DELETE MY MESSAGE';
      del.addEventListener('click', async () => {
        if (!window.confirm('Delete this message? This cannot be undone.')) return;
        try {
          await api('/api/messages/' + encodeURIComponent(m.id), { method: 'DELETE' }); // DELETE /api/messages/:id
          toast('Message deleted.');
          await loadMessages();
        } catch (e) { toast('Could not delete: ' + e.message); }
      });
      row.querySelector('.msg-actions').appendChild(del);
    }
    list.appendChild(row);
  });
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
  if (target === 'landing') { showView('landing'); loadStats(); }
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
        },
      });
      await afterAuth(data, 'Account created — welcome to HomeWork237!');
      $('#roleWelcome').textContent = 'WELCOME, ' + (state.user.name || '').toUpperCase() + '!';
      showView('role'); // role choice: Find Work or Find a Home first
    } catch (e) {
      msg.textContent = e.message; msg.className = 'form-msg error';
    }
  });

  // Role choice after sign-up.
  $$('[data-role-choice]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.roleChoice = btn.dataset.roleChoice;
      state.feedFilter = 'all';
      $$('.chip').forEach(c => c.classList.toggle('active', c.dataset.feedFilter === 'all'));
      showView('app'); showTab('home'); loadFeed(); loadApplications();
    });
  });

  // Dashboard bottom tabs.
  $$('.tab-btn').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

  // Feed: search, filter, load more (client-side paging = endless scroll feel).
  $('#searchBtn').addEventListener('click', () => {
    state.feedQuery = $('#searchInput').value.trim();
    loadFeed();
  });
  $('#searchInput').addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); state.feedQuery = ev.target.value.trim(); loadFeed(); }
  });
  $$('[data-feed-filter]').forEach(chip => {
    chip.addEventListener('click', () => {
      state.feedFilter = chip.dataset.feedFilter;
      $$('[data-feed-filter]').forEach(c => c.classList.toggle('active', c === chip));
      renderFeed();
    });
  });
  $('#loadMoreBtn').addEventListener('click', () => {
    state.feedShown += 9;
    renderFeed();
  });

  // Ask HomeWork helper.
  $('#askBtn').addEventListener('click', askHomeWork);
  $('#askInput').addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); askHomeWork(); }
  });

  // Profile edit — PATCH /api/profile
  $('#profileForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const msg = $('#profileMsg');
    try {
      const data = await api('/api/profile', {
        method: 'PATCH',
        body: {
          name: $('#pfName').value.trim(),
          phone: $('#pfPhone').value.trim(),
          city: $('#pfCity').value.trim(),
          bio: $('#pfBio').value.trim(),
        },
      });
      state.user = data.user || data || state.user;
      updateAuthUI();
      msg.textContent = 'Profile saved.'; msg.className = 'form-msg ok';
      loadProfileTab();
    } catch (e) {
      msg.textContent = 'Could not save: ' + e.message; msg.className = 'form-msg error';
    }
  });

  // Send a message — POST /api/messages
  $('#messageForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const msg = $('#messageMsg');
    const bodyEl = $('#msgBody');
    try {
      const payload = {
        receiverId: $('#msgReceiverId').value.trim(),
        body: bodyEl.value.trim(),
      };
      // Include the listing context when the message started from a listing.
      if (bodyEl.dataset.listingType) payload.listingType = bodyEl.dataset.listingType;
      if (bodyEl.dataset.listingId) payload.listingId = bodyEl.dataset.listingId;
      await api('/api/messages', { method: 'POST', body: payload });
      msg.textContent = 'Message sent.'; msg.className = 'form-msg ok';
      bodyEl.value = '';
      delete bodyEl.dataset.listingType; delete bodyEl.dataset.listingId;
      await loadMessages();
    } catch (e) {
      msg.textContent = 'Could not send: ' + e.message; msg.className = 'form-msg error';
    }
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

  // First paint: health + stats, then restore a saved login if there is one.
  loadHealth();
  loadStats();
  if (state.token) {
    loadMe().then(() => {
      if (state.user) { showView('app'); showTab('home'); loadFeed(); loadApplications(); }
    });
  }
}

document.addEventListener('DOMContentLoaded', init);
