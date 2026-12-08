// HomeWork237 — portable API server (Node + Express + Postgres).
// This is the port of the Muse fullstack app for Render + Supabase.
// Run:  npm install && npm start   (needs DATABASE_URL, see .env.example)
const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const sharp = require('sharp');
const { pool, initDb, storePhoto, deletePhoto, UPLOADS_DIR } = require('./db');

const app = express();
const PORT = process.env.PORT || 10000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-change-me';
const OWNER_EMAIL = (process.env.OWNER_EMAIL || 'marcrodneyxx@gmail.com').toLowerCase();

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// --- Helpers ---------------------------------------------------------------
function sendError(res, status, message) {
  return res.status(status).json({ error: message });
}
function isOwner(user) {
  return user && user.email.toLowerCase() === OWNER_EMAIL;
}
function publicUser(row) {
  if (!row) return null;
  const { password_hash, ...rest } = row;
  return { ...rest, is_owner: row.email.toLowerCase() === OWNER_EMAIL };
}
function signToken(user) {
  return jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '30d' });
}
async function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return sendError(res, 401, 'Please log in first.');
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [payload.id]);
    if (!rows[0]) return sendError(res, 401, 'Account not found. Please log in again.');
    req.user = rows[0];
    next();
  } catch (_) {
    return sendError(res, 401, 'Session expired. Please log in again.');
  }
}
function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) return sendError(res, 403, 'Your account type cannot do that.');
    next();
  };
}
function requireOwner(req, res, next) {
  if (!isOwner(req.user)) return sendError(res, 403, 'Only the founder can do that.');
  next();
}

// Photo upload: image only, max 5 MB in, resized to max 1200px wide, JPEG.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files can be uploaded.'));
  },
});
async function processPhoto(file) {
  if (!file) return null;
  const buf = await sharp(file.buffer).rotate().resize({ width: 1200, withoutEnlargement: true }).jpeg({ quality: 78 }).toBuffer();
  return storePhoto(buf, 'jpg');
}
function listingFields(body, prefix) {
  // Returns {cols, vals} helpers are inline in the routes; this just trims strings.
  const out = {};
  for (const [k, v] of Object.entries(body)) out[k] = typeof v === 'string' ? v.trim() : v;
  return out;
}

// --- Public ----------------------------------------------------------------
app.get('/health', (_req, res) => res.json({ ok: true, app: 'homework237' }));

app.get('/api/stats', async (_req, res) => {
  try {
    const [j, h, u] = await Promise.all([
      pool.query("SELECT COUNT(*)::int AS n FROM jobs WHERE status = 'available'"),
      pool.query("SELECT COUNT(*)::int AS n FROM houses WHERE status = 'available'"),
      pool.query('SELECT COUNT(*)::int AS n FROM users'),
    ]);
    res.json({ jobs: j.rows[0].n, houses: h.rows[0].n, users: u.rows[0].n });
  } catch (e) { sendError(res, 500, e.message); }
});

// --- Ask HomeWork: a smart helper that searches LIVE listings -----------
// No external AI, no API keys, no invented listings. It normalises the
// question (English / French / Pidgin), translates common words to the
// English terms used in listings, searches the real jobs + houses in the
// database, and answers from those real amounts only. Authenticated, so
// only a logged-in user can ask.
const ASK_WORDS = {
  // French -> English
  plombier: 'plumber', plomberie: 'plumbing', chauffeur: 'driver', conducteur: 'driver',
  maison: 'house', chambre: 'room', appartement: 'apartment', studio: 'studio',
  cuisinier: 'cook', cuisine: 'cooking', macon: 'bricklayer', maçon: 'bricklayer',
  peintre: 'painter', peinture: 'painting', electricien: 'electrician', électricien: 'electrician',
  mecanicien: 'mechanic', mécanicien: 'mechanic', jardinier: 'gardener',
  nounou: 'nanny', vendeur: 'seller', serveur: 'waiter', coiffeur: 'hairdresser',
  tailleur: 'tailor', menuisier: 'carpenter', soudeur: 'welder', enseignant: 'teacher',
  infirmier: 'nurse', infirmière: 'nurse', agent: 'agent', securite: 'security', sécurité: 'security',
  salaire: 'pay', loyer: 'rent', travail: 'job', emploi: 'job', logement: 'house',
  // Pidgin -> English
  wok: 'job', haus: 'house', rum: 'room', moni: 'pay', plomba: 'plumber',
  draiva: 'driver', kuk: 'cook', techa: 'teacher', kliner: 'cleaner', sekuriti: 'security',
};
const ASK_STOPWORDS = new Set(['a', 'an', 'the', 'i', 'me', 'my', 'please', 'svp', 'abeg', 'na', 'for', 'in', 'à', 'a', 'de', 'du', 'des', 'le', 'la', 'les', 'un', 'une', 'je', 'cherche', 'veux', 'need', 'want', 'looking', 'find', 'finds', 'finda', 'get', 'gimme', 'give', 'show', 'any', 'some', 'there', 'is', 'are', 'to', 'of', 'with', 'near', 'around', 'dans', 'sur', 'et', 'ou', 'qui', 'quoi', 'comment', 'where', 'when', 'how', 'much', 'combien']);
function askTerms(raw) {
  const norm = String(raw || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ');
  return norm.split(/\s+/).filter(Boolean).map((w) => ASK_WORDS[w] || w).filter((w) => !ASK_STOPWORDS.has(w) && w.length > 1);
}
const ASK_LOCATIONS = new Set(['douala', 'yaounde', 'bafoussam', 'bamenda', 'kribi', 'garoua', 'buea', 'limbe', 'nkongsamba', 'akwa', 'bonaberi', 'deido', 'ndogbong', 'makepe', 'village', 'bonanjo', 'newbell']);
function askScore(row, terms) {
  const hay = { title: String(row.title || '').toLowerCase(), cat: String(row.category || row.house_type || '').toLowerCase(), desc: String(row.description || '').toLowerCase(), loc: String((row.location || '') + ' ' + (row.city || '')).toLowerCase() };
  let score = 0, content = 0;
  for (const t of terms) {
    let s = 0;
    if (hay.title.includes(t)) s += 3;
    if (hay.cat.includes(t)) s += 2;
    if (hay.desc.includes(t)) s += 1;
    if (hay.loc.includes(t)) s += 2;
    score += s;
    if (!ASK_LOCATIONS.has(t)) content += s;
  }
  // A place name alone must not match everything in that town: if the
  // question has a real job/house word, the listing must match that word.
  const hasContentTerm = terms.some((t) => !ASK_LOCATIONS.has(t));
  if (hasContentTerm && content === 0) return 0;
  return score;
}
function askPriceSummary(rows, field) {
  const nums = rows.map((r) => Number(r[field])).filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  if (!nums.length) return null;
  const fmt = (n) => n.toLocaleString('en-US') + ' FCFA';
  const median = nums[Math.floor(nums.length / 2)];
  return nums.length === 1 ? fmt(nums[0]) : 'between ' + fmt(nums[0]) + ' and ' + fmt(nums[nums.length - 1]) + ' (middle: ' + fmt(median) + ')';
}
const ASK_SCAM = 'Stay safe: never pay before you have seen the job or the house in person, and never pay an agent fee upfront. If someone asks for money first, stop and report them.';
app.post('/api/ask', auth, async (req, res) => {
  const q = String((req.body && (req.body.question || req.body.q)) || '').trim();
  if (!q) return sendError(res, 400, 'Ask a question, for example "plumber in Douala".');
  const terms = askTerms(q);
  if (!terms.length) return sendError(res, 400, 'Ask a question, for example "plumber in Douala".');
  try {
    const [jobsRes, housesRes] = await Promise.all([
      pool.query("SELECT j.*, u.name AS employer_name, u.city AS employer_city FROM jobs j JOIN users u ON u.id = j.employer_id WHERE j.status <> 'taken' ORDER BY j.created_at DESC LIMIT 100"),
      pool.query("SELECT h.*, u.name AS landlord_name, u.city AS landlord_city FROM houses h JOIN users u ON u.id = h.landlord_id WHERE h.status <> 'taken' ORDER BY h.created_at DESC LIMIT 100"),
    ]);
    const jobs = jobsRes.rows.map((r) => ({ ...r, _s: askScore(r, terms) })).filter((r) => r._s > 0).sort((a, b) => b._s - a._s).slice(0, 6).map(({ _s, ...r }) => r);
    const houses = housesRes.rows.map((r) => ({ ...r, _s: askScore(r, terms) })).filter((r) => r._s > 0).sort((a, b) => b._s - a._s).slice(0, 6).map(({ _s, ...r }) => r);
    const total = jobs.length + houses.length;
    let answer;
    if (!total) {
      answer = 'I searched the live listings and found no ' + (terms.some((t) => ['house', 'room', 'apartment', 'studio'].includes(t)) ? 'houses' : 'jobs or houses') + ' matching "' + q + '" right now. Try a wider search — for example just "plumber" or just "Douala" — or check back soon, because new posts appear as employers and landlords add them. ' + ASK_SCAM;
    } else {
      const parts = ['I found ' + jobs.length + ' job' + (jobs.length === 1 ? '' : 's') + ' and ' + houses.length + ' house' + (houses.length === 1 ? '' : 's') + ' matching "' + q + '" in the live listings.'];
      if (jobs.length) { const p = askPriceSummary(jobs, 'pay_amount'); if (p) parts.push('The jobs here pay ' + p + ' — these are the real amounts on the listings below, not an estimate.'); }
      if (houses.length) { const p = askPriceSummary(houses, 'price_amount'); if (p) parts.push('The houses here cost ' + p + ' — these are the real rents on the listings below.'); }
      parts.push('Tap a card below to see photos, requirements and the poster\'s ratings, then message them from there. ' + ASK_SCAM);
      answer = parts.join(' ');
    }
    res.json({ answer, query: q, terms, jobs, houses });
  } catch (e) { sendError(res, 500, e.message); }
});

app.post('/api/contact', async (req, res) => {
  const { name, email, message } = req.body || {};
  if (!name || !email || !message) return sendError(res, 400, 'Name, email and message are all required.');
  try {
    const { rows } = await pool.query(
      'INSERT INTO contact_messages (name, email, message) VALUES ($1,$2,$3) RETURNING *',
      [String(name).trim(), String(email).trim(), String(message).trim()]);
    res.status(201).json(rows[0]);
  } catch (e) { sendError(res, 500, e.message); }
});

// --- Auth ------------------------------------------------------------------
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, role, phone, city } = req.body || {};
  if (!name || !email || !password) return sendError(res, 400, 'Name, email and password are required.');
  if (!['seeker', 'employer', 'landlord'].includes(role)) return sendError(res, 400, 'Pick a role: seeker, employer or landlord.');
  if (String(password).length < 6) return sendError(res, 400, 'Password must be at least 6 characters.');
  try {
    const hash = await bcrypt.hash(String(password), 10);
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, phone, city, is_owner)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [String(name).trim(), String(email).trim().toLowerCase(), hash, role,
       phone ? String(phone).trim() : null, city ? String(city).trim() : null,
       String(email).trim().toLowerCase() === OWNER_EMAIL]);
    const user = publicUser(rows[0]);
    res.status(201).json({ user, token: signToken(user) });
  } catch (e) {
    if (e.code === '23505') return sendError(res, 409, 'An account with that email already exists. Try logging in.');
    sendError(res, 500, e.message);
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return sendError(res, 400, 'Email and password are required.');
  try {
    const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [String(email).trim().toLowerCase()]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(String(password), user.password_hash))) {
      return sendError(res, 401, 'Wrong email or password.');
    }
    const pub = publicUser(user);
    res.json({ user: pub, token: signToken(pub) });
  } catch (e) { sendError(res, 500, e.message); }
});

app.get('/api/auth/me', auth, (req, res) => res.json(publicUser(req.user)));

app.patch('/api/profile', auth, upload.single('avatar'), async (req, res) => {
  const { name, phone, city, bio, skills, hasIdCard, has_id_card, removeAvatar } = req.body || {};
  try {
    let avatarUrl;
    if (removeAvatar === 'true' || removeAvatar === true) {
      await deletePhoto(req.user.avatar_url);
      avatarUrl = null;
    }
    if (req.file) {
      await deletePhoto(req.user.avatar_url);
      avatarUrl = await processPhoto(req.file); // gallery photo, stored like listing photos
    }
    const idCard = hasIdCard !== undefined ? hasIdCard : has_id_card;
    const { rows } = await pool.query(
      `UPDATE users SET name = COALESCE($1, name), phone = COALESCE($2, phone),
       city = COALESCE($3, city), bio = COALESCE($4, bio),
       skills = COALESCE($5, skills),
       has_id_card = COALESCE($6, has_id_card),
       avatar_url = COALESCE($7, avatar_url)
       WHERE id = $8 RETURNING *`,
      [name ? String(name).trim() : null, phone ? String(phone).trim() : null,
       city ? String(city).trim() : null, bio ? String(bio).trim() : null,
       skills !== undefined ? String(skills).trim() : null,
       idCard === 'true' || idCard === true ? true : (idCard === 'false' || idCard === false ? false : null),
       avatarUrl === undefined ? req.user.avatar_url : avatarUrl, req.user.id]);
    res.json(publicUser(rows[0]));
  } catch (e) { sendError(res, 500, e.message); }
});

app.get('/api/profile/:id', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [req.params.id]);
    const user = rows[0];
    if (!user) return sendError(res, 404, 'Profile not found.');
    const [jc, hc, r] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS n FROM jobs WHERE employer_id = $1', [user.id]),
      pool.query('SELECT COUNT(*)::int AS n FROM houses WHERE landlord_id = $1', [user.id]),
      pool.query('SELECT COALESCE(AVG(stars),0)::float AS avg, COUNT(*)::int AS n FROM ratings WHERE rated_id = $1', [user.id]),
    ]);
    const reviews = await pool.query(
      `SELECT r.stars, r.comment, r.created_at, u.name AS rater_name, j.title AS job_title
       FROM ratings r JOIN users u ON u.id = r.rater_id
       LEFT JOIN applications a ON a.id = r.application_id
       LEFT JOIN jobs j ON j.id = a.job_id
       WHERE r.rated_id = $1 ORDER BY r.created_at DESC LIMIT 20`, [user.id]);
    res.json({
      id: user.id, name: user.name, role: user.role, city: user.city, bio: user.bio,
      avatar_url: user.avatar_url || null, skills: user.skills || null,
      has_id_card: !!user.has_id_card,
      created_at: user.created_at, jobs_posted: jc.rows[0].n, houses_posted: hc.rows[0].n,
      rating_avg: Number(r.rows[0].avg), rating_count: r.rows[0].n, reviews: reviews.rows,
    });
  } catch (e) { sendError(res, 500, e.message); }
});

app.post('/api/ratings', auth, async (req, res) => {
  const { applicationId, stars, comment } = req.body || {};
  const s = Number(stars);
  if (!applicationId || !(s >= 1 && s <= 5)) return sendError(res, 400, 'Give 1 to 5 stars.');
  try {
    const { rows } = await pool.query('SELECT * FROM applications WHERE id = $1', [applicationId]);
    const appRow = rows[0];
    if (!appRow) return sendError(res, 404, 'Application not found.');
    if (appRow.status !== 'accepted') return sendError(res, 400, 'You can only rate after an application is accepted.');
    const ratedId = appRow.seeker_id === req.user.id ? appRow.employer_id : appRow.employer_id === req.user.id ? appRow.seeker_id : null;
    if (!ratedId) return sendError(res, 403, 'You can only rate people you worked with on this job.');
    const out = await pool.query(
      'INSERT INTO ratings (application_id, rater_id, rated_id, stars, comment) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [applicationId, req.user.id, ratedId, s, comment ? String(comment).trim() : null]);
    res.status(201).json(out.rows[0]);
  } catch (e) { sendError(res, 500, e.message); }
});

// --- Jobs ------------------------------------------------------------------
function listingSearch(req) {
  const q = (req.query.q || '').toString().trim();
  const mine = req.query.mine === 'true';
  return { q, mine };
}
function searchWhere(q, cols) {
  if (!q) return { clause: '', params: [] };
  const like = `%${q}%`;
  return { clause: `(${cols.map((c, i) => `${c} ILIKE $${i + 1}`).join(' OR ')})`, params: cols.map(() => like) };
}

app.get('/api/jobs', async (req, res) => {
  try {
    const { q, mine } = listingSearch(req);
    let rows;
    if (mine) {
      // Own jobs (owner sees taken ones too) — needs a token, checked below.
      const h = req.headers.authorization || '';
      const token = h.startsWith('Bearer ') ? h.slice(7) : null;
      if (!token) return sendError(res, 401, 'Please log in first.');
      const payload = jwt.verify(token, JWT_SECRET);
      const s = searchWhere(q, ['j.title', 'j.description', 'j.location', 'j.city']);
      rows = (await pool.query(
        `SELECT j.*, u.name AS employer_name, u.city AS employer_city FROM jobs j
         JOIN users u ON u.id = j.employer_id WHERE j.employer_id = $${s.params.length + 1}
         ${s.clause ? 'AND ' + s.clause : ''} ORDER BY j.created_at DESC`,
        [...s.params, payload.id])).rows;
    } else {
      const s = searchWhere(q, ['j.title', 'j.description', 'j.location', 'j.city']);
      rows = (await pool.query(
        `SELECT j.*, u.name AS employer_name, u.city AS employer_city FROM jobs j
         JOIN users u ON u.id = j.employer_id WHERE j.status <> 'taken'
         ${s.clause ? 'AND ' + s.clause : ''} ORDER BY j.created_at DESC`, s.params)).rows;
    }
    res.json({ items: rows });
  } catch (e) { sendError(res, 500, e.message); }
});

app.post('/api/jobs', auth, requireRole('employer'), upload.single('photo'), async (req, res) => {
  const b = listingFields(req.body);
  if (!b.title) return sendError(res, 400, 'Give the job a title.');
  try {
    const photoUrl = await processPhoto(req.file);
    const { rows } = await pool.query(
      `INSERT INTO jobs (employer_id, title, description, category, location, city,
        pay_amount, pay_period, requirements, conditions, photo_url,
        company, id_required, clean_record)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [req.user.id, b.title, b.description || null, b.category || null, b.location || null,
       b.city || null, b.pay_amount ? Number(b.pay_amount) : null, b.pay_period || null,
       b.requirements || null, b.conditions || null, photoUrl,
       b.company || null, b.id_required === 'true' || b.id_required === true,
       b.clean_record === 'true' || b.clean_record === true]);
    res.status(201).json(rows[0]);
  } catch (e) { sendError(res, 500, e.message); }
});

app.patch('/api/jobs/:id', auth, requireRole('employer'), upload.single('photo'), async (req, res) => {
  try {
    const cur = await pool.query('SELECT * FROM jobs WHERE id = $1', [req.params.id]);
    const job = cur.rows[0];
    if (!job) return sendError(res, 404, 'Job not found.');
    if (job.employer_id !== req.user.id && !isOwner(req.user)) return sendError(res, 403, 'You can only edit your own posts.');
    const b = listingFields(req.body);
    let photoUrl = job.photo_url;
    if (req.body.removePhoto === 'true' || req.body.removePhoto === true) {
      await deletePhoto(job.photo_url);
      photoUrl = null;
    }
    if (req.file) {
      await deletePhoto(job.photo_url);
      photoUrl = await processPhoto(req.file);
    }
    const { rows } = await pool.query(
      `UPDATE jobs SET title = COALESCE($1,title), description = COALESCE($2,description),
       category = COALESCE($3,category), location = COALESCE($4,location), city = COALESCE($5,city),
       pay_amount = COALESCE($6,pay_amount), pay_period = COALESCE($7,pay_period),
       requirements = COALESCE($8,requirements), conditions = COALESCE($9,conditions),
       photo_url = $10, company = COALESCE($11,company),
       id_required = COALESCE($12,id_required), clean_record = COALESCE($13,clean_record)
       WHERE id = $14 RETURNING *`,
      [b.title || null, b.description || null, b.category || null, b.location || null, b.city || null,
       b.pay_amount ? Number(b.pay_amount) : null, b.pay_period || null, b.requirements || null,
       b.conditions || null, photoUrl, b.company || null,
       b.id_required !== undefined ? (b.id_required === 'true' || b.id_required === true) : null,
       b.clean_record !== undefined ? (b.clean_record === 'true' || b.clean_record === true) : null,
       req.params.id]);
    res.json(rows[0]);
  } catch (e) { sendError(res, 500, e.message); }
});

app.patch('/api/jobs/:id/status', auth, async (req, res) => {
  const { status } = req.body || {};
  if (!['available', 'reserved', 'taken'].includes(status)) return sendError(res, 400, 'Status must be available, reserved or taken.');
  try {
    const cur = await pool.query('SELECT * FROM jobs WHERE id = $1', [req.params.id]);
    const job = cur.rows[0];
    if (!job) return sendError(res, 404, 'Job not found.');
    if (job.employer_id !== req.user.id && !isOwner(req.user)) return sendError(res, 403, 'You can only change your own posts.');
    const { rows } = await pool.query('UPDATE jobs SET status = $1 WHERE id = $2 RETURNING *', [status, req.params.id]);
    res.json(rows[0]);
  } catch (e) { sendError(res, 500, e.message); }
});

// --- Houses ----------------------------------------------------------------
app.get('/api/houses', async (req, res) => {
  try {
    const { q, mine } = listingSearch(req);
    let rows;
    if (mine) {
      const h = req.headers.authorization || '';
      const token = h.startsWith('Bearer ') ? h.slice(7) : null;
      if (!token) return sendError(res, 401, 'Please log in first.');
      const payload = jwt.verify(token, JWT_SECRET);
      const s = searchWhere(q, ['h.title', 'h.description', 'h.location', 'h.city']);
      rows = (await pool.query(
        `SELECT h.*, u.name AS landlord_name, u.city AS landlord_city FROM houses h
         JOIN users u ON u.id = h.landlord_id WHERE h.landlord_id = $${s.params.length + 1}
         ${s.clause ? 'AND ' + s.clause : ''} ORDER BY h.created_at DESC`,
        [...s.params, payload.id])).rows;
    } else {
      const s = searchWhere(q, ['h.title', 'h.description', 'h.location', 'h.city']);
      rows = (await pool.query(
        `SELECT h.*, u.name AS landlord_name, u.city AS landlord_city FROM houses h
         JOIN users u ON u.id = h.landlord_id WHERE h.status <> 'taken'
         ${s.clause ? 'AND ' + s.clause : ''} ORDER BY h.created_at DESC`, s.params)).rows;
    }
    res.json({ items: rows });
  } catch (e) { sendError(res, 500, e.message); }
});

app.post('/api/houses', auth, requireRole('landlord'), upload.single('photo'), async (req, res) => {
  const b = listingFields(req.body);
  if (!b.title) return sendError(res, 400, 'Give the house a title.');
  try {
    const photoUrl = await processPhoto(req.file);
    const { rows } = await pool.query(
      `INSERT INTO houses (landlord_id, title, description, location, city,
        price_amount, price_period, rooms, conditions, requirements, photo_url, house_type)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [req.user.id, b.title, b.description || null, b.location || null, b.city || null,
       b.price_amount ? Number(b.price_amount) : null, b.price_period || 'month',
       b.rooms ? Number(b.rooms) : null, b.conditions || null, b.requirements || null, photoUrl,
       b.house_type || b.type || null]);
    res.status(201).json(rows[0]);
  } catch (e) { sendError(res, 500, e.message); }
});

app.patch('/api/houses/:id', auth, requireRole('landlord'), upload.single('photo'), async (req, res) => {
  try {
    const cur = await pool.query('SELECT * FROM houses WHERE id = $1', [req.params.id]);
    const house = cur.rows[0];
    if (!house) return sendError(res, 404, 'House not found.');
    if (house.landlord_id !== req.user.id && !isOwner(req.user)) return sendError(res, 403, 'You can only edit your own posts.');
    const b = listingFields(req.body);
    let photoUrl = house.photo_url;
    if (req.body.removePhoto === 'true' || req.body.removePhoto === true) {
      await deletePhoto(house.photo_url);
      photoUrl = null;
    }
    if (req.file) {
      await deletePhoto(house.photo_url);
      photoUrl = await processPhoto(req.file);
    }
    const { rows } = await pool.query(
      `UPDATE houses SET title = COALESCE($1,title), description = COALESCE($2,description),
       location = COALESCE($3,location), city = COALESCE($4,city),
       price_amount = COALESCE($5,price_amount), price_period = COALESCE($6,price_period),
       rooms = COALESCE($7,rooms), conditions = COALESCE($8,conditions),
       requirements = COALESCE($9,requirements), photo_url = $10,
       house_type = COALESCE($11,house_type) WHERE id = $12 RETURNING *`,
      [b.title || null, b.description || null, b.location || null, b.city || null,
       b.price_amount ? Number(b.price_amount) : null, b.price_period || null,
       b.rooms ? Number(b.rooms) : null, b.conditions || null, b.requirements || null,
       photoUrl, b.house_type || b.type || null, req.params.id]);
    res.json(rows[0]);
  } catch (e) { sendError(res, 500, e.message); }
});

app.patch('/api/houses/:id/status', auth, async (req, res) => {
  const { status } = req.body || {};
  if (!['available', 'reserved', 'taken'].includes(status)) return sendError(res, 400, 'Status must be available, reserved or taken.');
  try {
    const cur = await pool.query('SELECT * FROM houses WHERE id = $1', [req.params.id]);
    const house = cur.rows[0];
    if (!house) return sendError(res, 404, 'House not found.');
    if (house.landlord_id !== req.user.id && !isOwner(req.user)) return sendError(res, 403, 'You can only change your own posts.');
    const { rows } = await pool.query('UPDATE houses SET status = $1 WHERE id = $2 RETURNING *', [status, req.params.id]);
    res.json(rows[0]);
  } catch (e) { sendError(res, 500, e.message); }
});

// --- Delete a listing (owner or founder admin) -----------------------------
// Deleting a post also removes its applications, ratings on those
// applications, saved copies, listing messages and its photo.
app.delete('/api/listings/:type/:id', auth, async (req, res) => {
  const { type, id } = req.params;
  if (!['job', 'house'].includes(type)) return sendError(res, 400, 'Listing type must be job or house.');
  const table = type === 'job' ? 'jobs' : 'houses';
  const ownerCol = type === 'job' ? 'employer_id' : 'landlord_id';
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const cur = await client.query(`SELECT * FROM ${table} WHERE id = $1`, [id]);
    const row = cur.rows[0];
    if (!row) { await client.query('ROLLBACK'); return sendError(res, 404, 'Listing not found.'); }
    if (row[ownerCol] !== req.user.id && !isOwner(req.user)) {
      await client.query('ROLLBACK');
      return sendError(res, 403, 'You can only delete your own posts.');
    }
    if (type === 'job') {
      await client.query('DELETE FROM ratings WHERE application_id IN (SELECT id FROM applications WHERE job_id = $1)', [id]);
      await client.query('DELETE FROM applications WHERE job_id = $1', [id]);
    }
    await client.query('DELETE FROM saved_listings WHERE listing_type = $1 AND listing_id = $2', [type, id]);
    await client.query('DELETE FROM messages WHERE listing_type = $1 AND listing_id = $2', [type, id]);
    await client.query(`DELETE FROM ${table} WHERE id = $1`, [id]);
    await client.query('COMMIT');
    await deletePhoto(row.photo_url);
    res.json({ deleted: true });
  } catch (e) {
    await client.query('ROLLBACK');
    sendError(res, 500, e.message);
  } finally {
    client.release();
  }
});

// --- Applications ----------------------------------------------------------
app.get('/api/applications', auth, async (req, res) => {
  try {
    const rows = (await pool.query(
      `SELECT a.*, j.title AS job_title, j.employer_id, s.name AS seeker_name, e.name AS employer_name,
        s.city AS seeker_city, s.bio AS seeker_bio, s.has_id_card AS seeker_has_id_card,
        s.avatar_url AS seeker_avatar_url,
        COALESCE(sr.avg, 0)::float AS seeker_rating_avg,
        COALESCE(sr.n, 0)::int AS seeker_rating_count
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       JOIN users s ON s.id = a.seeker_id
       JOIN users e ON e.id = a.employer_id
       LEFT JOIN (SELECT rated_id, AVG(stars) AS avg, COUNT(*) AS n FROM ratings GROUP BY rated_id) sr
         ON sr.rated_id = s.id
       WHERE a.seeker_id = $1 OR a.employer_id = $1 ORDER BY a.created_at DESC`, [req.user.id])).rows;
    res.json({ items: rows });
  } catch (e) { sendError(res, 500, e.message); }
});

app.post('/api/jobs/:id/apply', auth, requireRole('seeker'), async (req, res) => {
  try {
    const job = (await pool.query('SELECT * FROM jobs WHERE id = $1', [req.params.id])).rows[0];
    if (!job) return sendError(res, 404, 'Job not found.');
    if (job.status === 'taken') return sendError(res, 400, 'This job is already taken.');
    const { rows } = await pool.query(
      `INSERT INTO applications (job_id, seeker_id, employer_id, message)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [job.id, req.user.id, job.employer_id, req.body && req.body.message ? String(req.body.message).trim() : null]);
    res.status(201).json(rows[0]);
  } catch (e) {
    if (e.code === '23505') return sendError(res, 409, 'You have already applied to this job.');
    sendError(res, 500, e.message);
  }
});

app.patch('/api/applications/:id/status', auth, async (req, res) => {
  const { status } = req.body || {};
  if (!['accepted', 'rejected'].includes(status)) return sendError(res, 400, 'Status must be accepted or rejected.');
  try {
    const cur = await pool.query('SELECT * FROM applications WHERE id = $1', [req.params.id]);
    const appRow = cur.rows[0];
    if (!appRow) return sendError(res, 404, 'Application not found.');
    if (appRow.employer_id !== req.user.id && !isOwner(req.user)) return sendError(res, 403, 'Only the employer can decide on this application.');
    const { rows } = await pool.query('UPDATE applications SET status = $1 WHERE id = $2 RETURNING *', [status, req.params.id]);
    res.json(rows[0]);
  } catch (e) { sendError(res, 500, e.message); }
});

app.delete('/api/applications/:id', auth, async (req, res) => {
  try {
    const cur = await pool.query('SELECT * FROM applications WHERE id = $1', [req.params.id]);
    const appRow = cur.rows[0];
    if (!appRow) return sendError(res, 404, 'Application not found.');
    if (appRow.seeker_id !== req.user.id && !isOwner(req.user)) return sendError(res, 403, 'You can only withdraw your own applications.');
    await pool.query('DELETE FROM ratings WHERE application_id = $1', [req.params.id]);
    await pool.query('DELETE FROM applications WHERE id = $1', [req.params.id]);
    res.json({ deleted: true });
  } catch (e) { sendError(res, 500, e.message); }
});

// --- Saved listings --------------------------------------------------------
app.get('/api/saved', auth, async (req, res) => {
  try {
    const rows = (await pool.query(
      'SELECT listing_type AS type, listing_id AS id FROM saved_listings WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user.id])).rows;
    res.json({ items: rows });
  } catch (e) { sendError(res, 500, e.message); }
});

app.post('/api/saved/toggle', auth, async (req, res) => {
  const { type, id } = req.body || {};
  if (!['job', 'house'].includes(type) || !id) return sendError(res, 400, 'Give a listing type (job or house) and id.');
  try {
    const exists = await pool.query('SELECT 1 FROM saved_listings WHERE user_id = $1 AND listing_type = $2 AND listing_id = $3', [req.user.id, type, id]);
    if (exists.rows.length) {
      await pool.query('DELETE FROM saved_listings WHERE user_id = $1 AND listing_type = $2 AND listing_id = $3', [req.user.id, type, id]);
      res.json({ saved: false });
    } else {
      await pool.query('INSERT INTO saved_listings (user_id, listing_type, listing_id) VALUES ($1,$2,$3)', [req.user.id, type, id]);
      res.json({ saved: true });
    }
  } catch (e) { sendError(res, 500, e.message); }
});

// --- Messages --------------------------------------------------------------
app.get('/api/messages', auth, async (req, res) => {
  try {
    const rows = (await pool.query(
      `SELECT m.*, s.name AS sender_name, r.name AS receiver_name,
         s.avatar_url AS sender_avatar_url, r.avatar_url AS receiver_avatar_url
       FROM messages m JOIN users s ON s.id = m.sender_id JOIN users r ON r.id = m.receiver_id
       WHERE (m.sender_id = $1 OR m.receiver_id = $1) AND NOT (m.sender_id = $1 AND m.deleted_by_sender = true)
       ORDER BY m.created_at ASC`, [req.user.id])).rows;
    res.json({ items: rows });
  } catch (e) { sendError(res, 500, e.message); }
});

app.post('/api/messages', auth, async (req, res) => {
  const { receiverId, listingType, listingId, body } = req.body || {};
  if (!receiverId || !body) return sendError(res, 400, 'Choose who to message and write something.');
  if (receiverId === req.user.id) return sendError(res, 400, 'You cannot message yourself.');
  try {
    const other = (await pool.query('SELECT id FROM users WHERE id = $1', [receiverId])).rows[0];
    if (!other) return sendError(res, 404, 'That person does not exist.');
    const { rows } = await pool.query(
      `INSERT INTO messages (sender_id, receiver_id, listing_type, listing_id, body)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [req.user.id, receiverId, listingType || null, listingId || null, String(body).trim()]);
    res.status(201).json(rows[0]);
  } catch (e) { sendError(res, 500, e.message); }
});

app.delete('/api/messages/:id', auth, async (req, res) => {
  try {
    const cur = await pool.query('SELECT * FROM messages WHERE id = $1', [req.params.id]);
    const msg = cur.rows[0];
    if (!msg) return sendError(res, 404, 'Message not found.');
    if (msg.sender_id !== req.user.id && !isOwner(req.user)) return sendError(res, 403, 'You can only delete messages you sent.');
    await pool.query('DELETE FROM messages WHERE id = $1', [req.params.id]);
    res.json({ deleted: true });
  } catch (e) { sendError(res, 500, e.message); }
});

// --- Founder admin ---------------------------------------------------------
app.get('/api/admin/overview', auth, requireOwner, async (_req, res) => {
  try {
    const [users, jobs, houses, applications, messages, ratings, contact] = await Promise.all([
      pool.query('SELECT id, name, email, role, phone, city, created_at FROM users ORDER BY created_at DESC'),
      pool.query('SELECT * FROM jobs ORDER BY created_at DESC'),
      pool.query('SELECT * FROM houses ORDER BY created_at DESC'),
      pool.query('SELECT * FROM applications ORDER BY created_at DESC'),
      pool.query('SELECT * FROM messages ORDER BY created_at DESC'),
      pool.query('SELECT * FROM ratings ORDER BY created_at DESC'),
      pool.query('SELECT * FROM contact_messages ORDER BY created_at DESC'),
    ]);
    res.json({
      users: users.rows, jobs: jobs.rows, houses: houses.rows,
      applications: applications.rows, messages: messages.rows,
      ratings: ratings.rows, contact_messages: contact.rows,
    });
  } catch (e) { sendError(res, 500, e.message); }
});

app.delete('/api/contact/:id', auth, requireOwner, async (req, res) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM contact_messages WHERE id = $1', [req.params.id]);
    if (!rowCount) return sendError(res, 404, 'Message not found.');
    res.json({ deleted: true });
  } catch (e) { sendError(res, 500, e.message); }
});

// --- Static frontend -------------------------------------------------------
app.use('/uploads', express.static(UPLOADS_DIR));
app.use(express.static(path.join(__dirname, '..', 'public')));
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));

// Upload errors (e.g. not an image, file too big) come back as JSON, not HTML.
app.use((err, _req, res, _next) => {
  if (err) return sendError(res, 400, err.message || 'Upload failed.');
  res.status(500).json({ error: 'Something went wrong.' });
});

// --- Boot ------------------------------------------------------------------
initDb()
  .then(() => {
    app.listen(PORT, () => console.log(`HomeWork237 listening on port ${PORT}`));
  })
  .catch((e) => {
    console.error('Could not start: database unavailable.', e.message);
    process.exit(1);
  });
