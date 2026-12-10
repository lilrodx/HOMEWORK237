// HomeWork237 — portable API server (Node + Express + Postgres).
// This is the port of the Muse fullstack app for Render + Supabase.
// Run:  npm install && npm start   (needs DATABASE_URL, see .env.example)
const express = require('express');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const sharp = require('sharp');
const nodemailer = require('nodemailer');
const { pool, initDb, storePhoto, storeAudio, deletePhoto, storageConfigured, storageBucket, UPLOADS_DIR } = require('./db');

const app = express();
const PORT = process.env.PORT || 10000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-change-me';
const OWNER_EMAIL = (process.env.OWNER_EMAIL || '').toLowerCase();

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
  // Never expose the password hash or the ID-card hash. id_card_last4
  // (e.g. "1234") is only ever returned for the logged-in user themselves.
  const { password_hash, id_card_number_hash, two_factor_secret, ...rest } = row;
  return { ...rest, is_owner: row.email.toLowerCase() === OWNER_EMAIL };
}
/** Site-wide language: 'en' | 'fr' | 'pidgin'. Anything else is invalid. */
function validLang(v) {
  return ['en', 'fr', 'pidgin'].includes(v) ? v : null;
}
/** ID-card number for verification: never stored in plain text. Only a
    SHA-256 hash + the last 4 digits are kept. The badge means "this
    person gave an ID number" — it is NOT checked against any government
    register. Plausibility only: 6–20 letters/digits. */
/**
 * Cameroon national ID card (CNI) number — LOOSE check, by the a young developer's
 * decision (2026-12-08): there is NO single official CNI format, so the
 * field does NOT enforce one. Any number that looks plausibly like an ID
 * card number is approved: 6–20 letters/digits after stripping spaces
 * and dashes, with at least 6 digits, and not one character repeated.
 * Anything shorter, digit-free, or obviously gibberish is rejected.
 * The badge only means "a plausible ID number was provided" — it is NOT
 * checked against a government register. Full number is hashed (SHA-256);
 * only the last 4 characters are kept.
 */
function hashIdCardNumber(value) {
  const v = String(value || '').trim().toUpperCase().replace(/[\s-]/g, '');
  const digits = (v.match(/\d/g) || []).length;
  const ok =
    /^[A-Z0-9]{6,20}$/.test(v) &&
    digits >= 6 &&
    !/^(.)\1+$/.test(v);
  if (!ok) return null;
  return { hash: crypto.createHash('sha256').update(v).digest('hex'), last4: v.slice(-4) };
}
/** Strong password (2026-12-08, a young developer's request): at least 8
    characters, with a letter, a number and a special character.
    Returns { ok, missing: [...] } so the client can tick the rules off
    one by one while the user types. */
function strongPassword(pw) {
  const v = String(pw || '');
  const missing = [];
  if (v.length < 8) missing.push('length');
  if (!/[A-Za-z]/.test(v)) missing.push('letter');
  if (!/[0-9]/.test(v)) missing.push('number');
  if (!/[^A-Za-z0-9]/.test(v)) missing.push('special');
  return { ok: missing.length === 0, missing };
}
const STRONG_PASSWORD_MSG = 'Your password must be at least 8 characters and include a letter, a number and a special character (like ! @ # $).';

/** Username (2026-12-10): the easy sign-in name, so nobody has to type
    their email or phone every time. 3–20 characters, letters, numbers
    and underscore only, must start with a letter (so a username can
    never be mistaken for a phone number). Stored lowercase; a leading
    '@' typed by the user is stripped. Returns the normalised username,
    or null when the value does not follow the rules. */
function validateUsername(value) {
  const v = String(value || '').trim().toLowerCase().replace(/^@/, '');
  if (!/^[a-z][a-z0-9_]{2,19}$/.test(v)) return null;
  return v;
}
const USERNAME_RULES_MSG = 'Choose a username of 3 to 20 characters: letters, numbers and underscore only, starting with a letter (for example amina237).';
const USERNAME_TAKEN_MSG = 'That username is already taken. Try another one.';

/** Email address checks (2026-12-10, founder: friends could sign up
    with any made-up email — the form must check the email is real).
    Two layers, and an honest limit on both:
    (1) Format — must look like name@domain.tld: one @, no spaces, a
        domain with at least one dot and a letter-only TLD of 2+ chars.
    (2) MX — the domain must publish MX records, i.e. it can receive
        mail. Checked over DNS-over-HTTPS (https://dns.google/resolve)
        because plain dns.resolveMx is refused by this host's resolver;
        the same call works on Render. A domain that does not exist
        (NXDOMAIN) or has no MX / a null MX ("0 .") fails.
    Honest limit: an MX check proves the DOMAIN can receive mail — it
    does NOT prove that exact mailbox exists. An invented name on a real
    domain (asdfghjkl12345@gmail.com) PASSES the MX check, because
    gmail.com has MX records and Google gives no public way to check
    whether a specific Gmail mailbox exists without sending mail to it.
    Only a verification code sent to the address proves the mailbox —
    see the email-verification endpoints below, which only activate when
    email sending is configured (Gmail App Password in Render). No
    verification step is faked here. If the MX lookup itself fails or
    times out (network blip), it returns null and the sign-up falls back
    to format-only, so a good email is never blocked by a DNS blip. */
const EMAIL_FORMAT_MSG = 'That email address does not look valid — check it and try again.';
const EMAIL_NOT_REAL_MSG = "That email address doesn't look real — check it and try again.";
/** Disposable / throwaway-mail domains (2026-12-10): addresses on
    these are not real, registered mailboxes — they are made to be
    thrown away. The domain itself, and any subdomain of it, is
    rejected. This is the strongest check possible WITHOUT sending mail:
    format + MX + this list still cannot catch an invented name on a
    real domain (see the honest limit above) — only the verification
    code can. */
const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com', 'mailinator.net', 'mailinator.org', 'tempmail.com', 'temp-mail.org',
  '10minutemail.com', '10minutemail.net', 'guerrillamail.com', 'guerrillamail.net',
  'guerrillamail.biz', 'guerrillamail.org', 'yopmail.com', 'yopmail.net', 'yopmail.fr',
  'getnada.com', 'trashmail.com', 'trash-mail.com', 'maildrop.cc', 'fakeinbox.com',
  'throwawaymail.com', 'dispostable.com', 'mailnesia.com', 'mintemail.com',
  'mytemp.email', 'tempail.com', 'tempmailo.com', 'moakt.com', 'emailondeck.com',
  'spamgourmet.com', 'mailcatch.com', 'jetable.org', 'tempinbox.com', 'inboxbear.com',
  'anonymbox.com', 'incognitomail.com', 'mailnull.com', 'spambox.us', 'deadaddress.com',
  'sharklasers.com', 'mailmetrash.com', 'trashmail.net', 'tempmail.net', 'temp-mail.com',
  'guerrillamail.de', 'wegwerfmail.de', 'wegwerfmail.net', 'wegwerfmail.org',
  'mailforspam.com', 'spamfree24.org', 'spamfree24.com', 'mohmal.com', 'mail-tester.com',
  'tempemail.co', 'tempmailaddress.com', 'throwaway.email', 'maildrop.cf', 'maildrop.ga',
  'maildrop.ml', 'maildrop.tk', 'fakemail.net', 'fake-mail.com', 'fakemailgenerator.com',
]);
function isDisposableEmailDomain(domain) {
  const d = String(domain || '').trim().toLowerCase();
  if (DISPOSABLE_EMAIL_DOMAINS.has(d)) return true;
  for (const base of DISPOSABLE_EMAIL_DOMAINS) if (d.endsWith('.' + base)) return true;
  return false;
}
function isValidEmailFormat(email) {
  const v = String(email || '').trim();
  if (v.length > 254 || /\s/.test(v)) return false;
  const parts = v.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || !domain) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  if (!/^[A-Za-z0-9._%+-]+$/.test(local)) return false;
  if (domain.startsWith('.') || domain.endsWith('.') || domain.startsWith('-') || domain.endsWith('-')) return false;
  if (domain.includes('..') || !domain.includes('.')) return false;
  const labels = domain.split('.');
  if (labels.some((l) => !/^[A-Za-z0-9-]+$/.test(l) || l.startsWith('-') || l.endsWith('-') || !l)) return false;
  const tld = labels[labels.length - 1];
  if (!/^[A-Za-z]{2,}$/.test(tld)) return false;
  return true;
}
const mxCache = new Map(); // domain -> true/false (never null: unknowns are retried)
async function emailDomainHasMx(domain) {
  const d = String(domain || '').trim().toLowerCase();
  if (mxCache.has(d)) return mxCache.get(d);
  let result = null; // null = unknown (lookup failed) -> caller falls back to format-only
  try {
    const res = await fetch('https://dns.google/resolve?name=' + encodeURIComponent(d) + '&type=MX', { signal: AbortSignal.timeout(4000) });
    if (res.ok) {
      const j = await res.json();
      if (j.Status === 3) result = false; // NXDOMAIN: the domain does not exist at all
      else if (j.Status === 0) {
        const mx = (j.Answer || []).filter((a) => a.type === 15 && a.data && a.data.trim() !== '0 .');
        result = mx.length > 0; // no MX answer (or a null MX) = cannot receive mail
      }
    }
  } catch (_) { result = null; }
  if (result !== null) mxCache.set(d, result);
  return result;
}
/** Full email check: { ok, reason } with reason 'format' | 'disposable' | 'mx' | null. */
async function validateEmailReal(email) {
  if (!isValidEmailFormat(email)) return { ok: false, reason: 'format' };
  const domain = String(email).trim().split('@')[1];
  if (isDisposableEmailDomain(domain)) return { ok: false, reason: 'disposable' };
  const hasMx = await emailDomainHasMx(domain);
  if (hasMx === false) return { ok: false, reason: 'mx' };
  return { ok: true, reason: null }; // hasMx true, or null (lookup failed -> format-only fallback)
}

/** Auto-username (2026-12-10): sign-up no longer asks for a username —
    one is made from the person's name (lowercase, letters/numbers/_
    only, starting with a letter, max 20 chars). If it is taken, a
    number is appended (amina, amina2, amina3 …); a name with nothing
    usable in it falls back to "user". The user sees it after sign-up
    and can change it in Profile, exactly like before. */
async function generateUsernameFromName(name) {
  let base = String(name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^[^a-z]+/, '');
  if (base.length < 3) base = 'user';
  base = base.slice(0, 17); // leave room for a number suffix inside 20 chars
  for (let n = 0; n < 100; n++) {
    const candidate = n === 0 ? base : (base + (n + 1)).slice(0, 20); // first duplicate is …2, not …1
    if (!validateUsername(candidate)) continue;
    const taken = await pool.query('SELECT id FROM users WHERE username = $1', [candidate]);
    if (!taken.rows[0]) return candidate;
  }
  return 'user' + String(Date.now()).slice(-6);
}

/** Two-factor authentication (TOTP, RFC 6238) — no email sender needed:
    the user adds the secret to any authenticator app (Google
    Authenticator, Microsoft Authenticator, …) and types the 6-digit code
    it shows. Implemented with plain crypto (HMAC-SHA1), no new
    dependency. Codes are valid for 30 s, checked ±1 step for clock skew. */
const TOTP_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function totpSecret() {
  const bytes = crypto.randomBytes(20);
  let out = '';
  for (const b of bytes) out += TOTP_ALPHABET[b % 32];
  return out;
}
function base32Decode(str) {
  const clean = String(str || '').toUpperCase().replace(/=+$/, '');
  let bits = '';
  for (const ch of clean) {
    const v = TOTP_ALPHABET.indexOf(ch);
    if (v < 0) return null;
    bits += v.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}
function totpCode(secret, stepOffset) {
  const key = base32Decode(secret);
  if (!key) return null;
  const counter = Math.floor(Date.now() / 30000) + (stepOffset || 0);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const off = hmac[hmac.length - 1] & 0x0f;
  const code = ((hmac[off] & 0x7f) << 24 | (hmac[off + 1] & 0xff) << 16 | (hmac[off + 2] & 0xff) << 8 | (hmac[off + 3] & 0xff)) % 1000000;
  return String(code).padStart(6, '0');
}
function verifyTotp(secret, code) {
  const c = String(code || '').trim();
  if (!/^\d{6}$/.test(c)) return false;
  return [-1, 0, 1].some((off) => totpCode(secret, off) === c);
}
function backupCodeHash(code) {
  return crypto.createHash('sha256').update(String(code || '').trim().toUpperCase()).digest('hex');
}
function makeBackupCodes() {
  const codes = [];
  for (let i = 0; i < 8; i++) codes.push(crypto.randomBytes(5).toString('hex').toUpperCase());
  return codes;
}
async function consumeBackupCode(userId, code) {
  const hash = backupCodeHash(code);
  const { rows } = await pool.query(
    "SELECT id FROM two_factor_backup_codes WHERE user_id = $1 AND code_hash = $2 AND used_at IS NULL",
    [userId, hash]);
  if (!rows[0]) return false;
  await pool.query("UPDATE two_factor_backup_codes SET used_at = now() WHERE id = $1", [rows[0].id]);
  return true;
}
const ID_CARD_FORMAT_HINT =
  'Enter the number printed on your ID card — at least 6 digits; letters, spaces and dashes are fine.';
/** Notification kinds map to the user's per-type setting; a type the
    user turned off never creates a notification. No settings row yet
    means "everything on" (the default for every account). */
const NOTIF_PREF = {
  message: 'messages',
  new_job: 'new_listings', new_house: 'new_listings',
  saved_search: 'saved_searches',
  application: 'applications', application_accepted: 'applications', application_rejected: 'applications',
};
async function notifAllowed(userId, kind) {
  try {
    const { rows } = await pool.query('SELECT * FROM notification_settings WHERE user_id = $1', [userId]);
    if (!rows[0]) return true;
    const key = NOTIF_PREF[kind];
    return key ? rows[0][key] !== false : true;
  } catch (_) { return true; }
}
/** In-app notification (best-effort: a failed insert must never break
    the action that triggered it). */
async function notify(userId, kind, title, body, linkType, linkId) {
  if (!userId) return;
  try {
    if (!(await notifAllowed(userId, kind))) return;
    await pool.query(
      'INSERT INTO notifications (user_id, kind, title, body, link_type, link_id) VALUES ($1,$2,$3,$4,$5,$6)',
      [userId, kind, title, body || null, linkType || null, linkId || null]);
  } catch (e) { console.error('notify failed:', e.message); }
}
/** Saved-search alerts: when a new job/house is posted, tell every
    seeker whose saved search actually matches it (same words, same
    city, within their max price) — not just everyone in that city.
    The city-wide 'new_job'/'new_house' alert still goes out as well;
    this one is the precise match, kind 'saved_search'. */
async function notifySavedSearchMatches(listing, type) {
  try {
    const { rows } = await pool.query("SELECT * FROM saved_searches WHERE listing_type IN ($1, 'both')", [type]);
    const price = Number(type === 'house' ? listing.price_amount : listing.pay_amount);
    for (const s of rows) {
      if (s.user_id === listing.employer_id || s.user_id === listing.landlord_id) continue;
      if (s.city && String(listing.city || '').toLowerCase() !== String(s.city).toLowerCase()) continue;
      if (s.max_price != null && Number.isFinite(price) && price > Number(s.max_price)) continue;
      const terms = askTerms(s.query || '');
      if (terms.length && askScore(listing, terms, type) <= 0) continue;
      await notify(s.user_id, 'saved_search',
        type === 'house' ? 'A house matches your saved search' : 'A job matches your saved search',
        listing.title, type, listing.id);
    }
  } catch (e) { console.error('notifySavedSearchMatches failed:', e.message); }
}
async function notifySeekersInCity(city, kind, title, body, linkType, linkId, exceptId) {
  if (!city) return;
  try {
    const { rows } = await pool.query("SELECT id FROM users WHERE role = 'seeker' AND city ILIKE $1 AND id <> $2", [city, exceptId || '00000000-0000-0000-0000-000000000000']);
    for (const r of rows) await notify(r.id, kind, title, body, linkType, linkId);
  } catch (e) { console.error('notifySeekersInCity failed:', e.message); }
}
function signToken(user) {
  // v = token version: "log out everywhere" / a password change bumps it,
  // and every old token stops working. Tokens issued before this field
  // existed carry no v and are still accepted while v is 0.
  return jwt.sign({ id: user.id, email: user.email, role: user.role, v: user.token_version || 0 }, JWT_SECRET, { expiresIn: '30d' });
}
async function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return sendError(res, 401, 'Please log in first.');
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [payload.id]);
    if (!rows[0]) return sendError(res, 401, 'Account not found. Please log in again.');
    if (payload.v !== undefined && payload.v !== (rows[0].token_version || 0)) {
      return sendError(res, 401, 'Session expired. Please log in again.');
    }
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
// Optional auth for public reads (feed, featured): if a valid token is
// present, req.user is set (so the response can mark "liked by me"); if
// not, the request still succeeds as a public read.
async function maybeAuth(req, _res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next();
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [payload.id]);
    if (rows[0]) req.user = rows[0];
  } catch (_) { /* bad token on a public read: just stay anonymous */ }
  next();
}
function requireOwner(req, res, next) {
  if (!isOwner(req.user)) return sendError(res, 403, 'Only the owner can do that.');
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
  let buf;
  try {
    buf = await sharp(file.buffer).rotate().resize({ width: 1200, withoutEnlargement: true }).jpeg({ quality: 78 }).toBuffer();
  } catch (_) {
    // A file with an image mimetype that is not really an image (or is
    // corrupt) fails here — say so in plain words, never the raw error.
    const err = new Error('Photo could not be read.');
    err.photoError = true;
    err.userMessage = 'That photo could not be read — please try a different image (JPG or PNG).';
    throw err;
  }
  return storePhoto(buf, 'jpg');
}
/** Photo/audio upload failure: send the plain-words message (never the
    raw Supabase error) so the user sees "Your photo could not be saved
    — the site's photo storage needs fixing. Try again later." Any other
    error is sent as-is. */
function sendUploadError(res, e) {
  if (e && e.photoError) return sendError(res, 500, e.userMessage || 'Your photo could not be saved — the site\u2019s photo storage needs fixing. Try again later.');
  return sendError(res, 500, e.message);
}
function listingFields(body, prefix) {
  // Returns {cols, vals} helpers are inline in the routes; this just trims strings.
  const out = {};
  for (const [k, v] of Object.entries(body)) out[k] = typeof v === 'string' ? v.trim() : v;
  return out;
}

// --- Public ----------------------------------------------------------------
// storageConfigured / storageBucket tell anyone checking the site
// whether photo storage is wired up — the bucket NAME only, never a
// key. If storageConfigured is false, or live uploads fail with
// "signature verification failed", the SUPABASE_SERVICE_ROLE_KEY in
// Render is wrong (see PORT_STATUS.md) — that is a config fix, not a
// code bug.
app.get('/health', (_req, res) => res.json({ ok: true, app: 'homework237', storageConfigured: storageConfigured(), storageBucket, emailConfigured: emailConfigured(), llmConfigured: llmConfigured() }));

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

// --- Ask HomeWork AI: a smart helper that searches LIVE listings --------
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
const ASK_STOPWORDS = new Set(['a', 'an', 'the', 'i', 'me', 'my', 'please', 'svp', 'abeg', 'na', 'for', 'in', 'à', 'a', 'de', 'du', 'des', 'le', 'la', 'les', 'un', 'une', 'je', 'cherche', 'veux', 'need', 'want', 'looking', 'find', 'finds', 'finda', 'get', 'gimme', 'give', 'show', 'any', 'some', 'there', 'is', 'are', 'to', 'of', 'with', 'near', 'around', 'dans', 'sur', 'et', 'ou', 'qui', 'quoi', 'comment', 'where', 'when', 'how', 'much', 'combien', 'what', 'which', 'list', 'lists', 'all', 'here']);
function askTerms(raw) {
  const norm = String(raw || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ');
  return norm.split(/\s+/).filter(Boolean).map((w) => ASK_WORDS[w] || w).filter((w) => !ASK_STOPWORDS.has(w) && w.length > 1);
}
const ASK_LOCATIONS = new Set(['douala', 'yaounde', 'bafoussam', 'bamenda', 'kribi', 'garoua', 'buea', 'limbe', 'nkongsamba', 'akwa', 'bonaberi', 'deido', 'ndogbong', 'makepe', 'village', 'bonanjo', 'newbell']);
// Generic kind words ("jobs", "houses") match no listing field on their
// own, so "what jobs are in Douala?" used to find nothing at all. They now
// score for listings of that kind, and do not count as content terms.
const ASK_KIND_JOB = new Set(['job', 'jobs', 'work', 'wok', 'emploi', 'travail']);
const ASK_KIND_HOUSE = new Set(['house', 'houses', 'haus', 'home', 'logement', 'maison']);
// Accent-insensitive compare, so a listing in "Yaoundé" matches the term
// "yaounde" (and the "not in Yaoundé" note is not wrongly shown).
function askNorm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function cityMatches(row, city) {
  if (!city) return true;
  return askNorm(row.city || '').includes(city) || askNorm(row.location || '').includes(city);
}
function askScore(row, terms, kind) {
  const hay = { title: askNorm(row.title), cat: askNorm(row.category || row.house_type || ''), desc: askNorm(row.description), loc: askNorm((row.location || '') + ' ' + (row.city || '')) };
  let score = 0, content = 0;
  for (const t of terms) {
    let s = 0;
    if (kind === 'job' && ASK_KIND_JOB.has(t)) s += 2;
    if (kind === 'house' && ASK_KIND_HOUSE.has(t)) s += 2;
    if (hay.title.includes(t)) s += 3;
    if (hay.cat.includes(t)) s += 2;
    if (hay.desc.includes(t)) s += 1;
    if (hay.loc.includes(t)) s += 2;
    score += s;
    if (!ASK_LOCATIONS.has(t) && !ASK_KIND_JOB.has(t) && !ASK_KIND_HOUSE.has(t)) content += s;
  }
  // A place name alone must not match everything in that town: if the
  // question has a real job/house word, the listing must match that word.
  const hasContentTerm = terms.some((t) => !ASK_LOCATIONS.has(t) && !ASK_KIND_JOB.has(t) && !ASK_KIND_HOUSE.has(t));
  if (hasContentTerm && content === 0) return 0;
  // And a question made only of a kind word + a place ("house in
  // Yaoundé?") must only match listings in that place — a Douala house
  // is not an answer to a Yaoundé question. (A follow-up with a real
  // content word, like "what about in Yaoundé?" after plumbing, keeps
  // the old behaviour: the nearest match returns with a plain note
  // saying it is not in that town.)
  if (!hasContentTerm) {
    const locTerms = terms.filter((t) => ASK_LOCATIONS.has(t));
    if (locTerms.length && !locTerms.some((t) => hay.loc.includes(t))) return 0;
  }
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
// --- Ask HomeWork AI advisor ---------------------------------------------
// A rules-based in-app advisor about jobs and houses — NOT an external AI
// model, NOT ChatGPT, no API keys. It answers from (a) the knowledge base
// in server/knowledge.js (general facts about jobs, house types, places)
// and (b) the LIVE listings in the database (real pay/rent, real counts).
// It never invents listings, people or prices. If it does not know
// something, it says so. Answers in the language the user asked in
// (English / French / Pidgin), and follows the conversation: history
// messages carry the topic (job type / city) into follow-ups like
// "what about in Yaoundé?".
const KB = require('./knowledge');
const { llmConfigured, askLlm } = require('./llm');

function detectAskLang(raw) {
  // Punctuation is stripped first, so "how you dey?" still matches " dey "
  // and "est-ce que" still matches as " est ce ".
  const t = ' ' + String(raw || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ') + ' ';
  const frWords = [' je ', ' cherche ', ' veux ', ' combien ', ' salaire ', ' loyer ', ' maison ', ' chambre ', ' appartement ', ' travail ', ' emploi ', ' logement ', ' est ce ', ' comment ', ' pourquoi ', ' pour ', ' dans ', ' avec ', ' quel ', ' quelle ', ' pouvez ', ' aide ', ' moi ', ' ecris ', ' redige ', ' arnaque ', ' avantages ', ' inconvenients ', ' plombier ', ' chauffeur ', ' cuisinier ', ' macon ', ' tailleur ', ' menage ', ' bonjour ', ' salut ', ' coucou ', ' bonsoir ', ' bonne nuit ', ' bon apres midi '];
  // "how much" is plain English too, so it must not force Pidgin: a
  // question like "how much is a house in Yaoundé?" is English.
  const piWords = [' abeg ', ' na ', ' dey ', ' wok ', ' haus ', ' moni ', ' plomba ', ' draiva ', ' kuk ', ' techa ', ' kliner ', ' sekuriti ', ' finda ', ' gimme ', ' wey ', ' fit ', ' small ', ' tori ', ' weti '];
  const fr = frWords.filter((w) => t.includes(w)).length;
  const pi = piWords.filter((w) => t.includes(w)).length;
  if (fr > pi && fr > 0) return 'fr';
  if (pi > 0) return 'pidgin';
  return 'en';
}
const ASK_L = {
  en: {
    adv: 'ADVANTAGES', dis: 'DISADVANTAGES', check: 'WHAT TO CHECK',
    liveNow: 'Live on HomeWork237 right now', noLive: 'No live listings for this right now',
    dontKnow: "I don't have details on that one yet",
    scamRule: 'Never pay before you have seen the house or met the employer in person, and never pay an agent fee upfront.',
    adviceTag: 'Advice from Ask HomeWork AI — it searches live listings and general guidance, it is an AI advisor, not a person.',
  },
  fr: {
    adv: 'AVANTAGES', dis: 'INCONVÉNIENTS', check: 'À VÉRIFIER',
    liveNow: 'En direct sur HomeWork237 en ce moment', noLive: 'Aucune annonce en direct pour ceci en ce moment',
    dontKnow: "Je n'ai pas encore de détails sur celui-ci",
    scamRule: 'Ne payez jamais avant d’avoir vu la maison ou rencontré l’employeur en personne, et ne payez jamais de frais d’agent à l’avance.',
    adviceTag: 'Conseil de Ask HomeWork AI — il cherche dans les annonces en direct et dans des conseils généraux, c’est un conseiller IA, pas une personne.',
  },
  pidgin: {
    adv: 'GOOD SIDE', dis: 'BAD SIDE', check: 'WETIN TO CHECK',
    liveNow: 'Live for HomeWork237 right now', noLive: 'No live listing for dis one right now',
    dontKnow: 'I never get detail for dat one yet',
    scamRule: 'No pay before you see di haus or meet di employer for person, and no pay agent fee before.',
    adviceTag: 'Advice from Ask HomeWork AI — e dey search live listing and general advice, na AI advisor, e no be pesin.',
  },
};
function kbText(entry, lang) { return entry[lang] || entry.en; }
function fmtList(items, bullet) { return items.map((i) => (bullet || '• ') + i).join('\n'); }
function extractAmount(raw) {
  const m = String(raw || '').replace(/[\u00a0 ]/g, ' ').match(/(\d[\d ,]{2,}\d|\d{3,})/);
  if (!m) return null;
  const n = Number(m[1].replace(/[ ,]/g, ''));
  return Number.isFinite(n) && n >= 1000 ? n : null;
}
function questionCity(terms) {
  for (const t of terms) if (ASK_LOCATIONS.has(t)) return t;
  return null;
}
// Topic carried from the conversation history: the last job/house type
// and city the user asked about, so "what about in Yaoundé?" still means
// the plumber job from before.
function historyTopic(history) {
  const topic = { jobKey: null, houseKey: null, city: null, jobLabel: null, houseLabel: null, budget: null, budgetKind: null };
  for (const h of (history || [])) {
    if (!h || h.role !== 'user' || !h.text) continue;
    const j = KB.findJob(h.text); if (j) { topic.jobKey = j.key; topic.jobLabel = j.entry.label; }
    const hh = KB.findHouse(h.text); if (hh) { topic.houseKey = hh.key; topic.houseLabel = hh.entry.label; }
    const c = questionCity(askTerms(h.text)); if (c) topic.city = c;
    // Remember the budget the user stated, and what it was for, so a
    // later "show me houses" still means "houses within that budget".
    const amt = extractAmount(h.text);
    if (amt) {
      const isH = /house|room|apartment|studio|flat|maison|chambre|appartement|haus|rum|logement/i.test(h.text);
      const isJ = /job|work|wok|emploi|travail|pay|salary|salaire/i.test(h.text);
      if (isH && !isJ) { topic.budget = amt; topic.budgetKind = 'house'; }
      else if (isJ && !isH) { topic.budget = amt; topic.budgetKind = 'job'; }
      else if (isH) { topic.budget = amt; topic.budgetKind = 'house'; }
      // A bare "my budget is 40000" names no kind — keep the amount and
      // let the next question's kind (house or job) decide what it is for.
      else { topic.budget = amt; topic.budgetKind = topic.budgetKind || null; }
    }
  }
  return topic;
}
const ASK_SCAM_PATTERNS = [
  { re: /pay (before|first)|send (money|moni) (first|before)|payer avant|payez avant|avant de voir|before (you )?see|pay now|paye(z)? maintenant/i, flag: 'pay-before' },
  { re: /upfront|agent fee|frais d.agence|frais de dossier|avance|advance fee|commission/i, flag: 'upfront-fee' },
  { re: /no id|sans (pi[eè]ce|carte)|no identity|no document/i, flag: 'no-id' },
  { re: /urgent|today or never|pay today|vite|quick quick/i, flag: 'pressure' },
  { re: /send.*(mtn|orange|money|moni).*first|momo.*first/i, flag: 'momo-first' },
];
function scamFlags(text, lang) {
  const flags = ASK_SCAM_PATTERNS.filter((p) => p.re.test(text)).map((p) => p.flag);
  const F = {
    en: {
      'pay-before': 'They ask for money BEFORE you see the house or meet the employer.',
      'upfront-fee': 'They ask for an upfront fee or "agent fee" before anything is shown.',
      'no-id': 'The person has no ID or refuses to show one.',
      pressure: 'They pressure you to decide and pay right now.',
      'momo-first': 'They ask you to send MTN/Orange Money first.',
    },
    fr: {
      'pay-before': 'On vous demande de l’argent AVANT de voir la maison ou de rencontrer l’employeur.',
      'upfront-fee': 'On vous demande des frais à l’avance ou des « frais d’agent » avant de montrer quoi que ce soit.',
      'no-id': 'La personne n’a pas de pièce d’identité ou refuse de la montrer.',
      pressure: 'On vous met la pression pour décider et payer tout de suite.',
      'momo-first': 'On vous demande d’envoyer de l’argent MTN/Orange Money d’abord.',
    },
    pidgin: {
      'pay-before': 'Dem dey ask moni BEFORE you see di haus or meet di employer.',
      'upfront-fee': 'Dem dey ask upfront fee or "agent fee" before dem show anytin.',
      'no-id': 'Di pesin no get ID or refuse to show am.',
      pressure: 'Dem dey pressure you to decide and pay right now.',
      'momo-first': 'Dem dey ask you to send MTN/Orange Money first.',
    },
  };
  return flags.map((f) => '• ' + F[lang][f]);
}
function liveSummary(rows, field, lang, kindLabel) {
  const nums = rows.map((r) => Number(r[field])).filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  if (!rows.length) return null;
  const fmt = (n) => n.toLocaleString('en-US') + ' FCFA';
  const price = nums.length ? (nums.length === 1 ? fmt(nums[0]) : 'between ' + fmt(nums[0]) + ' and ' + fmt(nums[nums.length - 1]) + ' (middle: ' + fmt(nums[Math.floor(nums.length / 2)]) + ')') : 'no price shown';
  const L = ASK_L[lang];
  return L.liveNow + ': ' + rows.length + ' ' + kindLabel + ' — ' + price + '.';
}
function renderKnowledge(entry, kind, lang, liveLine) {
  const t = kbText(entry, lang);
  const L = ASK_L[lang];
  const parts = ['**' + (kind === 'job' ? 'JOB' : kind === 'house' ? 'HOUSE' : 'PLACE') + ': ' + entry.label.toUpperCase() + '**', t.what];
  if (t.skills) parts.push(t.skills);
  if (t.docs) parts.push((lang === 'fr' ? 'Documents : ' : lang === 'pidgin' ? 'Document dem: ' : 'Documents: ') + t.docs);
  if (t.suits) parts.push((lang === 'fr' ? 'Pour qui : ' : lang === 'pidgin' ? 'E good for: ' : 'Who it suits: ') + t.suits);
  parts.push('\n' + L.adv + ':\n' + fmtList(t.pros));
  parts.push('\n' + L.dis + ':\n' + fmtList(t.cons));
  parts.push('\n' + L.check + ':\n' + fmtList(t.check));
  if (liveLine) parts.push('\n' + liveLine);
  return parts.join('\n');
}
function draftText(kind, topic, city, amount, lang) {
  const place = city ? (city.charAt(0).toUpperCase() + city.slice(1)) : '[town]';
  const pay = amount ? amount.toLocaleString('en-US') + ' FCFA' : '[pay]';
  if (lang === 'fr') {
    if (kind === 'house') return 'Annonce de maison :\n« Chambre / appartement à louer à ' + place + '. Loyer : ' + pay + ' par mois. Eau et lumière à vérifier sur place. Pièce d’identité demandée. Contactez-moi pour visiter avant de payer quoi que ce soit. »\nRemplacez les [crochets] par vos vraies informations avant de publier.';
    if (kind === 'application') return 'Message de candidature :\n« Bonjour, je m’appelle [votre nom]. Je suis intéressé(e) par votre annonce à ' + place + '. J’ai ma carte d’identité et je peux commencer [quand]. Pouvons-nous nous rencontrer pour en parler ? Merci. »';
    return 'Annonce d’emploi :\n« Nous cherchons un(e) ' + (topic || '[métier]') + ' à ' + place + '. Salaire : ' + pay + '. Pièce d’identité et casier vierge demandés. Contactez-nous pour postuler. »\nRemplacez les [crochets] par vos vraies informations avant de publier.';
  }
  if (lang === 'pidgin') {
    if (kind === 'house') return 'Haus listing:\n"Room / apartment for rent for ' + place + '. Rent: ' + pay + ' per month. Check water and light for ground. ID card dem go ask. Contact me to visit before you pay anytin."\nChange di [bracket] to your real tins before you post am.';
    if (kind === 'application') return 'Application message:\n"Hello, my name na [your name]. I dey interested for your post for ' + place + '. I get my ID card and I fit start [when]. We fit meet to talk? Thank you."';
    return 'Job post:\n"We dey find ' + (topic || '[work]') + ' for ' + place + '. Pay: ' + pay + '. ID card and clean record dem go ask. Contact us to apply."\nChange di [bracket] to your real tins before you post am.';
  }
  if (kind === 'house') return 'House listing:\n"Room / apartment for rent in ' + place + '. Rent: ' + pay + ' per month. Water and light to be checked on site. ID card required. Contact me to view it before you pay anything."\nReplace the [brackets] with your real details before you publish.';
  if (kind === 'application') return 'Application message:\n"Hello, my name is [your name]. I am interested in your listing in ' + place + '. I have my ID card and I can start [when]. Can we meet to talk about it? Thank you."';
  return 'Job post:\n"We are looking for a ' + (topic || '[trade]') + ' in ' + place + '. Pay: ' + pay + '. ID card and clean record required. Contact us to apply."\nReplace the [brackets] with your real details before you publish.';
}
function guidanceText(kind, lang) {
  const G = {
    documents: {
      en: 'Documents you usually need for a job or a house in Cameroon:\n• National ID card — almost always asked.\n• Clean-record check — many employers and landlords ask for it.\n• For a job: photos of your past work, and a reference (name + phone) from a former boss.\n• For a house: your ID, and the advance payment — always get a receipt.\nThese are what people on HomeWork237 usually ask for. The ID badge on a profile means the person gave an ID number — it is not a government check.',
      fr: 'Documents habituellement demandés pour un emploi ou une maison au Cameroun :\n• Carte nationale d’identité — presque toujours demandée.\n• Casier judiciaire vierge — beaucoup d’employeurs et de bailleurs le demandent.\n• Pour un emploi : photos de vos travaux passés, et une référence (nom + téléphone) d’un ancien patron.\n• Pour une maison : votre pièce d’identité, et l’avance — prenez toujours un reçu.\nCe sont les documents habituellement demandés sur HomeWork237. Le badge ID sur un profil veut dire que la personne a donné un numéro de pièce — ce n’est pas une vérification de l’État.',
      pidgin: 'Document wey dem mostly dey ask for work or haus for Cameroon:\n• National ID card — dem almost always dey ask am.\n• Clean record — plenty employer and landlord dey ask am.\n• For work: photo of work wey you don do before, and reference (name + phone) from old boss.\n• For haus: your ID, and advance pay — always collect receipt.\nNa wetin people for HomeWork237 mostly dey ask. ID badge for profile mean say di pesin give ID number — e no be government check.',
    },
    firstjob: {
      en: 'Getting ready for a first job:\n• Carry your ID card and, if you have one, your clean-record paper.\n• Dress clean and be on time — employers notice.\n• Know the pay before you start, and agree it in writing (even a WhatsApp message).\n• Ask what the work is, the hours, and who pays for transport or tools.\n• Start with one skill you do well, get a good review, and the next job comes easier.',
      fr: 'Se préparer pour un premier emploi :\n• Apportez votre carte d’identité et, si vous en avez un, votre casier vierge.\n• Habillez-vous proprement et soyez à l’heure — les employeurs le remarquent.\n• Connaissez le salaire avant de commencer, et fixez-le par écrit (même un message WhatsApp).\n• Demandez en quoi consiste le travail, les horaires, et qui paie le transport ou les outils.\n• Commencez par une compétence que vous maîtrisez bien, obtenez un bon avis, et le prochain emploi viendra plus facilement.',
      pidgin: 'How to ready for first work:\n• Carry your ID card and, if you get am, your clean-record paper.\n• Dress clean and come on time — employer dey notice.\n• Know di pay before you start, and agree am for writing (even WhatsApp message).\n• Ask wetin di work be, di hour, and who go pay transport or tools.\n• Start with one skill wey you sabi well, get good review, and next work go come easy.',
    },
    viewing: {
      en: 'Before you pay for a house, check it in person:\n• Water — does the tap run? Toilet — does it flush? Light — do the bulbs work?\n• Door locks and windows — can you lock up safely at night?\n• The road in the rainy season — can a taxi or bike reach the house?\n• The landlord’s rules — visitors, noise, animals, and who repairs what.\n• The advance — how many months, and get a receipt for every payment.\nAnd the golden rule: never pay before you have seen the house.',
      fr: 'Avant de payer pour une maison, vérifiez-la en personne :\n• L’eau — le robinet coule-t-il ? Les toilettes — la chasse fonctionne-t-elle ? La lumière — les ampoules marchent-elles ?\n• Serrures et fenêtres — pouvez-vous fermer en sécurité la nuit ?\n• La route en saison des pluies — un taxi ou une moto peut-il arriver jusqu’à la maison ?\n• Les règles du bailleur — visiteurs, bruit, animaux, et qui répare quoi.\n• L’avance — combien de mois, et prenez un reçu pour chaque paiement.\nEt la règle d’or : ne payez jamais avant d’avoir vu la maison.',
      pidgin: 'Before you pay for haus, check am for person:\n• Water — tap dey run? Toilet — e dey flush? Light — bulb dey work?\n• Door lock and window — you fit lock safe for night?\n• Road for rainy season — taxi or bike fit reach di haus?\n• Landlord rule — visitor, noise, animal, and who go repair wetin.\n• Advance — how many month, and collect receipt for every pay.\nAnd di golden rule: no pay before you see di haus.',
    },
    budget: {
      en: 'Budgeting rent against pay (general guidance, not a rule from listings):\n• Try to keep rent around one third of your monthly pay or less — so you still have money for food, transport and savings.\n• Count the full cost, not just the rent: water, light, security and transport to work.\n• Keep the advance in mind: several months upfront is a lot — ask the landlord if it can be split.\n• If the rent is more than half your pay, it will be hard every month — look for a cheaper quarter or share a house.',
      fr: 'Prévoir le loyer par rapport au salaire (conseil général, pas une règle tirée des annonces) :\n• Essayez de garder le loyer autour d’un tiers de votre salaire mensuel ou moins — pour garder de l’argent pour la nourriture, le transport et l’épargne.\n• Comptez le coût complet, pas seulement le loyer : eau, lumière, sécurité et transport au travail.\n• Pensez à l’avance : plusieurs mois d’avance, c’est beaucoup — demandez au bailleur si on peut la diviser.\n• Si le loyer dépasse la moitié de votre salaire, ce sera difficile chaque mois — cherchez un quartier moins cher ou partagez une maison.',
      pidgin: 'How to budget rent against pay (general advice, no be rule from listing):\n• Try keep rent around one third of your monthly pay or less — so you still get moni for food, transport and save.\n• Count full cost, no be just rent: water, light, security and transport go work.\n• Remember advance: plenty month for front na plenty — ask landlord if e fit split am.\n• If rent pass half your pay, e go hard every month — look for cheap quarter or share haus.',
    },
  };
  return G[kind][lang] || G[kind].en;
}

// --- Ask HomeWork AI: conversation, not just search -----------------------
// The a young developer's complaint (2026-12-08): the advisor "just gives the same
// response every time" and does not answer basic things like "how are you?".
// Before this, any greeting fell through to the no-listings search answer.
// Now it talks first: greetings and small talk get real, varied answers;
// the chat remembers the topic AND the user's name from the conversation
// history; "yes" follows through on the last topic, and "no"/"ok" are
// answered instead of re-running a search; and when a search finds nothing
// it asks a clarifying question instead of only repeating "try a wider
// search". The job/house advice itself is unchanged: prices still come
// only from live listings, never invented, and it always says it is
// Ask HomeWork AI, never a person.
function chatNorm(s) {
  return ' ' + String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
}
const CHAT = {
  en: {
    greeting: [
      "Hello! I'm Ask HomeWork AI — your helper for jobs and houses on HomeWork237. What are you looking for today, a job or a home?",
      "Hi there! Good to see you. I'm Ask HomeWork AI. Tell me — are you looking for a job, a house, or just some advice?",
      "Hey! I'm Ask HomeWork AI, here to help with jobs and houses in Cameroon. What can I do for you today?",
      "Hello again! Still Ask HomeWork AI, still here to help. A job, a house, or some advice — what do you need?",
      "Hey there! I'm Ask HomeWork AI. Good to see you — are you hunting for a job, a house, or just browsing today?",
      "Hi! Ask HomeWork AI here. Tell me what you need and I'll search the real jobs and houses for you — what are you looking for?",
    ],
    // Time-of-day greetings get a matching reply back, so "good morning"
    // does not come back as a plain "hello".
    greetingMorning: [
      "Good morning! I'm Ask HomeWork AI. Hope your day is starting well — are you looking for a job or a house today?",
      "Morning! Good to see you. I'm Ask HomeWork AI — tell me, what are you looking for: work or a home?",
      "Good morning! Ask HomeWork AI here, ready to help. A job, a house, or some advice — what do you need?",
    ],
    greetingAfternoon: [
      "Good afternoon! I'm Ask HomeWork AI. How's your day going — are you looking for a job or a house?",
      "Afternoon! Ask HomeWork AI here. What can I find for you today — work or a home?",
    ],
    greetingEvening: [
      "Good evening! I'm Ask HomeWork AI. Hope your day went well — are you looking for a job or a house tonight?",
      "Evening! Good to see you. I'm Ask HomeWork AI — what are you looking for, a job or a home?",
    ],
    greetingNight: [
      "Good night! Sleep well — and whenever you're ready, I'll be here to help you find a job or a house.",
      "Good night! Rest well. Come back tomorrow and tell me what you're looking for — a job, a house, or some advice.",
    ],
    // When the advisor does not understand a message at all, it says so
    // like a person would and asks what the user needs — it never dumps
    // a "no listings" search answer for a chat message.
    fallback: [
      "Hmm, I didn't quite catch that — I'm Ask HomeWork AI, and I help with jobs and houses on HomeWork237. I can find live jobs and houses for you, check if a pay or rent looks fair, warn you about scams, explain a job or a house type, or help you write a post or a message. What would you like — a job or a house, and in which town?",
      "I'm not sure I understood — could you say it another way? For example, try 'plumber in Douala', 'room in Bonabéri', or 'is 30,000 fair for a room?' I'm here to help with jobs and houses.",
      "That one went over my head! I'm an AI advisor for jobs and houses — I search the real listings on HomeWork237, never inventing prices. Tell me what you're looking for: what kind of work or house, and where?",
      "Sorry, I don't follow — I'm still learning how people talk to me! I can help you find a job or a house, check a price, spot a scam, or write a post. What do you need today?",
    ],
    howAreYou: [
      "I'm doing well, thank you — ready to help! I don't get tired, I just keep searching jobs and houses. How are you doing? And what are you looking for today?",
      "All good on my side — I'm an AI, so no bad days for me! How about you? Tell me what you need: a job, a house, or some advice.",
      "I'm great, thanks for asking! Busy as always, checking the latest jobs and houses. How are you — and what can I find for you?",
      "Doing great, thanks — every day I get to help someone find a job or a home. How are you doing today?",
    ],
    dayHow: [
      "My day is going well, thank you — lots of jobs and houses to keep track of! How is yours going? And what are you looking for today?",
      "Busy as always — I'm an AI, so my day is one long search through jobs and houses! How about your day? What can I find for you?",
    ],
    compliment: [
      "Thank you, that's very kind! I try my best — now tell me, what job or house can I find for you?",
      "Aw, thank you! You made my day — well, as much as an AI can have one. What are you looking for today?",
    ],
    feeling: [
      "I'm sorry to hear that. Whatever is going on, I hope it gets better — and if a job or a house would help, tell me what you need and I'll look for it.",
      "I hear you. I can't feel things the way you do — I'm an AI — but I'm here, and I'm listening. Would finding work or a home help right now?",
    ],
    age: [
      "I don't really have an age — I'm a program, not a person! I was built for HomeWork237 in 2026. How old are you, if you don't mind me asking — and what are you looking for?",
      "Ha! I'm brand new — I was built for HomeWork237. I don't have birthdays, just updates. What can I find for you today?",
    ],
    whereFrom: [
      "I live inside HomeWork237 — I don't have a town of my own! I help people find jobs and houses all over Cameroon: Douala, Yaoundé, Bafoussam, Bamenda and more. Where are you, and what are you looking for?",
      "I'm from HomeWork237 itself — no street, no quarter, just the app! I know Douala, Yaoundé, Bafoussam and Bamenda best. Which town are you in?",
    ],
    laugh: [
      "Ha! Glad I could make you smile. Now — a job, a house, or some advice?",
      "Hehe! Okay, back to business — what are you looking for today?",
    ],
    help: [
      "Of course — that's what I'm here for! I can find live jobs and houses, check if a pay or rent is fair, warn you about scams, explain a job or a house type, or help you write a post. Just tell me what you need — for example 'plumber in Douala'.",
      "Happy to help! Tell me what you need: a job, a house, a price to check, or help writing something. Try 'room in Bonabéri'.",
    ],
    niceToMeet: [
      "Nice to meet you too! I'm Ask HomeWork AI — what are you looking for today, a job or a house?",
      "The pleasure is mine! Tell me what you need and I'll search the real listings for you.",
    ],
    whoAreYou: [
      "I'm Ask HomeWork AI — an AI advisor built into HomeWork237. I'm not a person: I'm a program that searches the real jobs and houses posted here and gives general advice about work, houses and places in Cameroon. I never invent prices or listings.",
      "Good question! I'm Ask HomeWork AI. I live inside the HomeWork237 app and I help you find a job and find a home — I search live listings, explain fair pay and rent, warn about scams, and help you write posts. I'm an AI, not a human.",
    ],
    creator: [
      "I was built for HomeWork237 by LIL ROD X. He built this app so no young person gets cheated out of a job or a home.",
      "LIL ROD X built me, as part of HomeWork237 — he made this app so young people in Cameroon can find a job and a home without being cheated.",
    ],
    capabilities: [
      "Here's what I can do: find live jobs and houses for you — try 'plumber in Douala' or 'room in Bonabéri'. I can tell you if a price looks fair, using only real listings; warn you about scams; explain a job or a house type, with advantages and disadvantages; and help you write a job post, a house listing or an application message. Try one!",
      "I help with jobs and houses: I search the live listings, I judge prices against real posts, I check messages for scam signs, I explain what a job or a house involves, and I draft posts and messages for you. Just ask — for example 'what jobs are in Douala?'",
      "Think of me as your jobs-and-houses advisor: ask me to find a job or a home, check if a pay or rent is fair, explain a trade, or write a post for you. Everything I say about prices comes from real listings on HomeWork237 — I never make prices up.",
    ],
    name: [
      "My name is Ask HomeWork AI — I'm the AI advisor inside HomeWork237. I'm not a person, just the helper that searches jobs and houses for you. And you — what's your name, and what are you looking for?",
      "I'm Ask HomeWork AI. I don't have a human name — I'm the AI that helps you find a job and find a home here. What can I find for you today?",
    ],
    thanks: [
      "You're welcome! Happy to help. Anything else — a job, a house, or some advice?",
      "Anytime! That's what I'm here for. What else can I find for you?",
      "My pleasure! If you need a job, a house, or a second opinion on a price, just ask.",
    ],
    bye: [
      "Goodbye! Good luck with the job or house hunt — I'll be here whenever you need me.",
      "Bye for now! Come back anytime you need a job, a house, or some advice.",
      "See you soon! And remember: never pay before you have seen the house or met the employer. Good luck!",
    ],
    userFine: [
      "Glad to hear it! Now, what can I find for you — a job, a house, or some advice?",
      "Good, good! I'm doing well too. Tell me what you're looking for today.",
      "Nice — let's use that good mood! A job, a house, or a price to check?",
    ],
    joke: [
      "Okay, one for you: why did the plumber bring a ladder to the interview? Because he wanted to climb the career ladder! Now — are you looking for plumbing work, or something else?",
      "Here's one: a landlord told his tenant the rent was going up because the house had 'a great view'. The tenant said, 'of the landlord's new car?' Jokes aside — are you looking for a house, or for work?",
    ],
    sorry: [
      "No need to apologise at all! What would you like to ask — a job, a house, or some advice?",
      "Don't worry about it! I'm here whenever you're ready. What can I help with?",
    ],
    whatsUp: [
      "Not much here — just keeping an eye on the latest jobs and houses for you! What are you looking for today?",
      "Same as always: searching jobs and houses on HomeWork237. What do you need — work, a home, or some advice?",
    ],
    ok: [
      "Okay! I'm here whenever you're ready — just tell me what you need: a job, a house, or some advice.",
      "Got it. Anything else I can find for you?",
    ],
    yesNoTopic: [
      "Great! What would you like — a job or a house, and in which town?",
      "Perfect — tell me what you're looking for: a job or a house, and where?",
    ],
    noTopic: [
      "Okay, no problem. I'm here whenever you need a job, a house or some advice.",
      "No worries at all. Come back anytime — I'll be here.",
    ],
    noWithTopic: [
      "No problem — tell me what you are looking for instead: a job or a house, and in which town?",
      "Okay, forget that one then. What would you like instead?",
    ],
  },
  fr: {
    greeting: [
      "Bonjour ! Je suis Ask HomeWork AI, votre conseiller pour les emplois et les logements sur HomeWork237. Vous cherchez un emploi ou une maison aujourd'hui ?",
      "Salut ! Ravi de vous voir. Je suis Ask HomeWork AI. Dites-moi — un emploi, une maison, ou juste un conseil ?",
      "Bonjour ! C'est Ask HomeWork AI. Je peux vous aider à trouver un emploi ou un logement au Cameroun. Que puis-je faire pour vous ?",
      "Bonjour ! C'est Ask HomeWork AI. Ravi de vous voir — cherchez-vous un emploi, une maison, ou juste un conseil ?",
      "Coucou ! Je suis Ask HomeWork AI, votre conseiller pour les emplois et les logements. Que puis-je faire pour vous aujourd'hui ?",
    ],
    greetingMorning: [
      "Bonjour ! Je suis Ask HomeWork AI. J'espère que votre journée commence bien — cherchez-vous un emploi ou une maison aujourd'hui ?",
      "Bonjour ! Ask HomeWork AI est là, prêt à aider. Un emploi, une maison, ou un conseil — que vous faut-il ?",
    ],
    greetingAfternoon: [
      "Bon après-midi ! Je suis Ask HomeWork AI. Comment se passe votre journée — cherchez-vous un emploi ou une maison ?",
      "Bonjour ! Ask HomeWork AI est là. Que puis-je trouver pour vous aujourd'hui — un emploi ou une maison ?",
    ],
    greetingEvening: [
      "Bonsoir ! Je suis Ask HomeWork AI. J'espère que votre journée s'est bien passée — cherchez-vous un emploi ou une maison ce soir ?",
      "Bonsoir ! Ravi de vous voir. Je suis Ask HomeWork AI — que cherchez-vous, un emploi ou une maison ?",
    ],
    greetingNight: [
      "Bonne nuit ! Dormez bien — et quand vous serez prêt, je serai là pour vous aider à trouver un emploi ou une maison.",
      "Bonne nuit ! Reposez-vous bien. Revenez demain me dire ce que vous cherchez — un emploi, une maison, ou un conseil.",
    ],
    fallback: [
      "Hmm, je n'ai pas bien compris — je suis Ask HomeWork AI, et j'aide pour les emplois et les logements sur HomeWork237. Je peux trouver des emplois et des logements en direct, vérifier si un salaire ou un loyer semble juste, vous avertir des arnaques, expliquer un métier ou un logement, ou vous aider à rédiger une annonce. Que voulez-vous — un emploi ou une maison, et dans quelle ville ?",
      "Je ne suis pas sûr d'avoir compris — pouvez-vous le dire autrement ? Par exemple, essayez « plombier à Douala », « chambre à Bonabéri », ou « est-ce que 30 000 est juste pour une chambre ? » Je suis là pour les emplois et les logements.",
      "Ça m'a échappé ! Je suis un conseiller IA pour les emplois et les logements — je cherche dans les vraies annonces de HomeWork237, sans jamais inventer de prix. Dites-moi ce que vous cherchez : quel type de travail ou de logement, et où ?",
    ],
    howAreYou: [
      "Ça va très bien, merci — et je suis prêt à vous aider ! Je ne me fatigue jamais, je cherche des emplois et des logements sans arrêt. Et vous, comment allez-vous ?",
      "Tout va bien de mon côté — je suis une IA, donc pas de mauvaise journée pour moi ! Et vous ? Que cherchez-vous : un emploi, une maison, ou un conseil ?",
      "Je vais très bien, merci de demander ! Toujours occupé à vérifier les dernières annonces. Et vous — que puis-je trouver pour vous ?",
      "Je vais très bien, merci — chaque jour j'aide quelqu'un à trouver un emploi ou une maison. Et vous, comment allez-vous ?",
    ],
    dayHow: [
      "Ma journée se passe bien, merci — beaucoup d'emplois et de logements à suivre ! Et la vôtre ? Que cherchez-vous aujourd'hui ?",
      "Toujours occupé — je suis une IA, ma journée est une longue recherche d'emplois et de logements ! Et votre journée ? Que puis-je trouver pour vous ?",
    ],
    compliment: [
      "Merci, c'est très gentil ! Je fais de mon mieux — dites-moi, quel emploi ou quelle maison puis-je trouver pour vous ?",
      "Merci beaucoup ! Vous m'avez fait plaisir. Que cherchez-vous aujourd'hui ?",
    ],
    feeling: [
      "Je suis désolé de l'entendre. Quoi qu'il arrive, j'espère que ça ira mieux — et si un emploi ou une maison peut aider, dites-moi ce qu'il vous faut et je cherche.",
      "Je vous comprends. Je ne ressens pas les choses comme vous — je suis une IA — mais je suis là et je vous écoute. Trouver un emploi ou un logement aiderait-il en ce moment ?",
    ],
    age: [
      "Je n'ai pas vraiment d'âge — je suis un programme, pas une personne ! J'ai été créé pour HomeWork237 en 2026. Et vous, quel âge avez-vous — et que cherchez-vous ?",
      "Je suis tout nouveau — j'ai été créé pour HomeWork237. Pas d'anniversaire pour moi, juste des mises à jour. Que puis-je trouver pour vous ?",
    ],
    whereFrom: [
      "Je vis dans HomeWork237 — je n'ai pas de ville à moi ! J'aide les gens à trouver un emploi et un logement partout au Cameroun : Douala, Yaoundé, Bafoussam, Bamenda et plus. Où êtes-vous, et que cherchez-vous ?",
      "Je viens de HomeWork237 même — pas de rue, pas de quartier, juste l'application ! Je connais surtout Douala, Yaoundé, Bafoussam et Bamenda. Dans quelle ville êtes-vous ?",
    ],
    laugh: [
      "Ha ! Ravi de vous avoir fait sourire. Alors — un emploi, une maison, ou un conseil ?",
      "Haha ! Bon, revenons aux choses sérieuses — que cherchez-vous aujourd'hui ?",
    ],
    help: [
      "Bien sûr — je suis là pour ça ! Je peux trouver des emplois et des logements en direct, vérifier si un salaire ou un loyer est juste, vous avertir des arnaques, expliquer un métier ou un logement, ou vous aider à rédiger une annonce. Dites-moi ce qu'il vous faut — par exemple « plombier à Douala ».",
      "Avec plaisir ! Dites-moi ce qu'il vous faut : un emploi, une maison, un prix à vérifier, ou de l'aide pour écrire. Essayez « chambre à Bonabéri ».",
    ],
    niceToMeet: [
      "Ravi de vous rencontrer aussi ! Je suis Ask HomeWork AI — que cherchez-vous aujourd'hui, un emploi ou une maison ?",
      "Le plaisir est pour moi ! Dites-moi ce qu'il vous faut et je cherche dans les vraies annonces pour vous.",
    ],
    whoAreYou: [
      "Je suis Ask HomeWork AI — un conseiller IA intégré à HomeWork237. Je ne suis pas une personne : je suis un programme qui cherche les vrais emplois et logements publiés ici et donne des conseils généraux sur le travail, les maisons et les lieux au Cameroun. Je n'invente jamais de prix ni d'annonces.",
      "Bonne question ! Je suis Ask HomeWork AI. Je vis dans l'application HomeWork237 et je vous aide à trouver un emploi et un logement — je cherche les annonces en direct, j'explique les salaires et loyers justes, je vous avertis des arnaques, et je vous aide à rédiger des annonces. Je suis une IA, pas un humain.",
    ],
    creator: [
      "J'ai été créé pour HomeWork237 par LIL ROD X. Il a créé cette application pour qu'aucun jeune ne se fasse arnaquer pour un emploi ou un logement.",
    ],
    capabilities: [
      "Voici ce que je peux faire : trouver des emplois et des logements en direct — essayez « plombier à Douala » ou « chambre à Bonabéri ». Je peux vous dire si un prix semble juste, en utilisant uniquement les annonces réelles ; vous avertir des arnaques ; expliquer un métier ou un type de logement, avec avantages et inconvénients ; et vous aider à rédiger une annonce ou un message de candidature. Essayez !",
      "Je vous aide pour les emplois et les logements : je cherche les annonces en direct, je compare les prix aux vraies annonces, je vérifie les messages pour détecter les arnaques, j'explique ce qu'un métier ou un logement implique, et je rédige des annonces pour vous. Demandez-moi, par exemple : « quels emplois y a-t-il à Douala ? »",
    ],
    name: [
      "Je m'appelle Ask HomeWork AI — je suis le conseiller IA de HomeWork237. Je ne suis pas une personne, juste l'assistant qui cherche des emplois et des logements pour vous. Et vous — comment vous appelez-vous, et que cherchez-vous ?",
      "Je suis Ask HomeWork AI. Je n'ai pas de nom humain — je suis l'IA qui vous aide à trouver un emploi et un logement ici. Que puis-je trouver pour vous aujourd'hui ?",
    ],
    thanks: [
      "De rien ! Avec plaisir. Autre chose — un emploi, une maison, ou un conseil ?",
      "À votre service ! C'est pour ça que je suis là. Que puis-je trouver d'autre pour vous ?",
    ],
    bye: [
      "Au revoir ! Bonne chance pour votre recherche d'emploi ou de logement — je serai là quand vous aurez besoin de moi.",
      "À bientôt ! Revenez quand vous voulez, pour un emploi, une maison ou un conseil.",
    ],
    userFine: [
      "Ravi de l'entendre ! Alors, que puis-je trouver pour vous — un emploi, une maison, ou un conseil ?",
      "Très bien ! Moi aussi, je vais bien. Dites-moi ce que vous cherchez aujourd'hui.",
    ],
    joke: [
      "Une petite blague : pourquoi le plombier a-t-il apporté une échelle à son entretien ? Parce qu'il voulait gravir les échelons ! Plus sérieusement — cherchez-vous un travail de plomberie, ou autre chose ?",
    ],
    sorry: [
      "Pas besoin de vous excuser ! Que voulez-vous demander — un emploi, une maison, ou un conseil ?",
    ],
    whatsUp: [
      "Pas grand-chose ici — je surveille juste les dernières annonces d'emploi et de logement pour vous ! Que cherchez-vous aujourd'hui ?",
    ],
    ok: [
      "D'accord ! Je suis là quand vous êtes prêt — dites-moi juste ce qu'il vous faut : un emploi, une maison, ou un conseil.",
    ],
    yesNoTopic: [
      "Parfait ! Que voulez-vous — un emploi ou une maison, et dans quelle ville ?",
    ],
    noTopic: [
      "D'accord, pas de problème. Je suis là quand vous aurez besoin d'un emploi, d'une maison ou d'un conseil.",
    ],
    noWithTopic: [
      "Pas de problème — dites-moi plutôt ce que vous cherchez : un emploi ou une maison, et dans quelle ville ?",
    ],
  },
  pidgin: {
    greeting: [
      "Hello! Na Ask HomeWork AI be dis — your helper for wok and haus for HomeWork237. Wetin you dey find today, wok or haus?",
      "How far! Good to see you. Na Ask HomeWork AI. Tell me — you dey find wok, haus, or you just dey look around?",
      "Hey! Na Ask HomeWork AI, I dey here to help with wok and haus for Cameroon. Wetin I fit do for you today?",
      "How far! Na Ask HomeWork AI be dis. Good to see you — you dey find wok, haus, or you just dey look around?",
      "Hello! Na Ask HomeWork AI. Tell me wetin you need and I go search di real wok and haus for you — wetin you dey find?",
    ],
    greetingMorning: [
      "Good morning! Na Ask HomeWork AI be dis. Hope your day dey start well — you dey find wok or haus today?",
      "Morning! Good to see you. Na Ask HomeWork AI — tell me, wetin you dey find: wok or haus?",
    ],
    greetingAfternoon: [
      "Good afternoon! Na Ask HomeWork AI. How your day dey go — you dey find wok or haus?",
      "Afternoon! Ask HomeWork AI dey here. Wetin I fit find for you today — wok or haus?",
    ],
    greetingEvening: [
      "Good evening! Na Ask HomeWork AI. Hope your day go well — you dey find wok or haus tonight?",
      "Evening! Good to see you. Na Ask HomeWork AI — wetin you dey find, wok or haus?",
    ],
    greetingNight: [
      "Good night! Sleep well — anytime you ready, I go dey here to help you find wok or haus.",
      "Good night! Rest well. Come back tomorrow tell me wetin you dey find — wok, haus, or advice.",
    ],
    fallback: [
      "Hmm, I no really catch dat — Na Ask HomeWork AI be dis, and I dey help with wok and haus for HomeWork237. I fit find live wok and haus for you, check if pay or rent look fair, warn you about scam, explain wok or haus type, or help you write post or message. Wetin you wan — wok or haus, and which town?",
      "I no sure say I understand — you fit talk am another way? For example, try 'plomba for Douala', 'rum for Bonabéri', or '30,000 fair for rum?' I dey here to help with wok and haus.",
      "Dat one pass my head! I be AI advisor for wok and haus — I dey search di real listing for HomeWork237, I no dey invent price. Tell me wetin you dey find: which kind of wok or haus, and where?",
    ],
    howAreYou: [
      "I dey fine, thank you — I ready to help! I be AI, so I no dey tire, I just dey search wok and haus. How you dey? Wetin you dey find today?",
      "All good for my side — I be AI, so no bad day for me! How about you? Tell me wetin you need: wok, haus, or advice.",
      "I dey great, thanks for asking! Busy as always, dey check di latest wok and haus. How you dey — and wetin I fit find for you?",
      "I dey do great, thanks — every day I dey help somebody find wok or haus. How you dey do today?",
    ],
    dayHow: [
      "My day dey go well, thank you — plenty wok and haus to track! How your own dey go? And wetin you dey find today?",
      "Busy as always — I be AI, so my day na one long search for wok and haus! How about your day? Wetin I fit find for you?",
    ],
    compliment: [
      "Thank you, you too kind! I dey try my best — now tell me, which wok or haus I fit find for you?",
      "Ah, thank you! You don make my day. Wetin you dey find today?",
    ],
    feeling: [
      "Sorry to hear dat. Wetin dey happen, I hope e go better — and if wok or haus go help, tell me wetin you need and I go look for am.",
      "I hear you. I no fit feel tins di way you dey feel am — I be AI — but I dey here, and I dey listen. Finding wok or haus go help right now?",
    ],
    age: [
      "I no really get age — I be program, I no be pesin! Dem build me for HomeWork237 for 2026. How old you be, if you no mind — and wetin you dey find?",
      "Ha! I be brand new — dem build me for HomeWork237. I no get birthday, just update. Wetin I fit find for you today?",
    ],
    whereFrom: [
      "I dey live inside HomeWork237 — I no get my own town! I dey help people find wok and haus all over Cameroon: Douala, Yaoundé, Bafoussam, Bamenda and more. Where you dey, and wetin you dey find?",
      "I come from HomeWork237 itself — no street, no quarter, just di app! I know Douala, Yaoundé, Bafoussam and Bamenda well well. Which town you dey?",
    ],
    laugh: [
      "Ha! Glad I fit make you smile. Now — wok, haus, or advice?",
      "Hehe! Okay, back to business — wetin you dey find today?",
    ],
    help: [
      "Of course — na wetin I dey here for! I fit find live wok and haus, check if pay or rent fair, warn you about scam, explain wok or haus type, or help you write post. Just tell me wetin you need — for example 'plomba for Douala'.",
      "Happy to help! Tell me wetin you need: wok, haus, price to check, or help to write sometin. Try 'rum for Bonabéri'.",
    ],
    niceToMeet: [
      "Nice to meet you too! Na Ask HomeWork AI be dis — wetin you dey find today, wok or haus?",
      "Di pleasure na mine! Tell me wetin you need and I go search di real listing for you.",
    ],
    whoAreYou: [
      "Na Ask HomeWork AI be me — AI advisor wey dey inside HomeWork237. I no be pesin: na program I be, wey dey search di real wok and haus wey people post here, and dey give general advice about wok, haus and place for Cameroon. I no dey invent price or listing.",
      "Good question! Na Ask HomeWork AI. I dey live inside HomeWork237 app and I dey help you find wok and find haus — I dey search live listing, explain fair pay and rent, warn about scam, and help you write post. I be AI, I no be human.",
    ],
    creator: [
      "Na LIL ROD X build me, for HomeWork237 — e build dis app so no young pesin go get cheat for wok or haus.",
    ],
    capabilities: [
      "Here na wetin I fit do: find live wok and haus for you — try 'plomba for Douala' or 'rum for Bonabéri'. I fit tell you if price fair, using only real listing; warn you about scam; explain wok or haus type, with good side and bad side; and help you write wok post, haus listing or application message. Try one!",
      "I dey help with wok and haus: I dey search di live listing, I dey judge price against real post, I dey check message for scam sign, I dey explain wetin wok or haus involve, and I dey draft post and message for you. Just ask — for example 'which wok dey for Douala?'",
    ],
    name: [
      "My name na Ask HomeWork AI — na di AI advisor inside HomeWork237 be me. I no be pesin, just di helper wey dey search wok and haus for you. And you — wetin be your name, and wetin you dey find?",
      "Na Ask HomeWork AI be me. I no get human name — na di AI wey dey help you find wok and find haus for here. Wetin I fit find for you today?",
    ],
    thanks: [
      "You welcome! Happy to help. Anything else — wok, haus, or advice?",
      "Anytime! Na wetin I dey here for. Wetin else I fit find for you?",
    ],
    bye: [
      "Bye bye! Good luck with di wok or haus hunt — I go dey here anytime you need me.",
      "Bye for now! Come back anytime you need wok, haus, or advice.",
    ],
    userFine: [
      "Glad to hear am! Now, wetin I fit find for you — wok, haus, or advice?",
      "Good, good! I dey fine too. Tell me wetin you dey find today.",
    ],
    joke: [
      "Okay, one for you: why plomba carry ladder go interview? Because e wan climb career ladder! Now — you dey find plomba wok, or sometin else?",
    ],
    sorry: [
      "No need to apologise at all! Wetin you wan ask — wok, haus, or advice?",
    ],
    whatsUp: [
      "Not much here — just dey watch di latest wok and haus for you! Wetin you dey find today?",
    ],
    ok: [
      "Okay! I dey here anytime you ready — just tell me wetin you need: wok, haus, or advice.",
    ],
    yesNoTopic: [
      "Great! Wetin you wan — wok or haus, and for which town?",
    ],
    noTopic: [
      "Okay, no problem. I dey here anytime you need wok, haus or advice.",
    ],
    noWithTopic: [
      "No problem — tell me wetin you dey find instead: wok or haus, and for which town?",
    ],
  },
};
// Honest note: this advisor is NOT a large language model — it is a
// rules/pattern matcher running in this server, with no external AI and
// no API keys. That is exactly why it used to miss greetings it had not
// been taught word for word. It cannot truly understand any sentence
// the way an LLM would; what this version does is recognise greetings
// and small talk as far as pattern matching can go: every common
// greeting word in English, French and Pidgin, in any position a
// greeting normally appears, with typos, repeated letters, caps and
// punctuation all normalised away first, plus greetings combined with
// a question ("hello, I need a house" still searches). A greeting that
// carries a real job/house question falls through to the search below;
// a greeting on its own, and any small talk, is answered here.
const GREET_WORDS = new Set(['hi', 'hey', 'hello', 'hallo', 'hiya', 'heya', 'heyya', 'helo', 'coucou', 'cc', 'bonjour', 'bonsoir', 'salut', 'salue', 'salam', 'salaam', 'hola', 'jambo', 'morning', 'mornin', 'afternoon', 'evening', 'yo', 'sup', 'wassup', 'watsup', 'whatsup', 'howfar', 'wuna', 'greetings', 'peace']);
function isGreetToken(t) {
  if (GREET_WORDS.has(t)) return true;
  // Repeated letters and common typos: heyyy, hiiii, yooo, helloo, helo.
  return /^he+y+$/.test(t) || /^h+i+$/.test(t) || /^yo+$/.test(t) || /^hel+o+$/.test(t) || /^helo+$/.test(t) || /^hiya+$/.test(t) || /^heya+$/.test(t) || /^hey+a+$/.test(t) || /^wass+up$/.test(t) || /^mornin+g?$/.test(t) || /^bonjou+r$/.test(t) || /^salu+t$/.test(t);
}
// A greeting, wherever it normally appears: at the start (or just after
// "oh"/"well"), or anywhere in a short message. Returns the greeting
// kind so the reply can match the time of day ("good morning" gets a
// "Good morning!" back, not a plain "hello").
function detectGreeting(n) {
  const tokens = n.trim().split(' ').filter(Boolean);
  const phrase = (p) => n.includes(' ' + p + ' ');
  let kind = null;
  if (phrase('good morning') || tokens[0] === 'morning' || tokens[0] === 'mornin') kind = 'morning';
  else if (phrase('good afternoon') || tokens[0] === 'afternoon') kind = 'afternoon';
  else if (phrase('good evening') || tokens[0] === 'evening') kind = 'evening';
  else if (phrase('good night')) kind = 'night';
  const first = tokens[0], second = tokens[1];
  const atStart = isGreetToken(first) || ((first === 'oh' || first === 'well') && isGreetToken(second)) || phrase('good day') || phrase('how far') || phrase('hey there') || phrase('hello there') || phrase('hi there');
  const shortMsg = tokens.length <= 4 && tokens.some(isGreetToken);
  if (kind || atStart || shortMsg) return { intent: 'greeting', greetKind: kind || 'generic' };
  return null;
}
// The reply pool a greeting belongs to, so the round-robin variety
// counts "good morning" replies separately from plain "hello" ones.
function chatKey(d) {
  if (!d) return null;
  if (d.intent === 'greeting' && d.greetKind) return 'greeting' + d.greetKind.charAt(0).toUpperCase() + d.greetKind.slice(1);
  return d.intent;
}
function detectChatIntent(raw) {
  const n = chatNorm(raw);
  const has = (re) => re.test(n);
  const tokens = n.trim().split(' ').filter(Boolean);
  const shortHas = (w) => tokens.length <= 2 && tokens.includes(w);
  let m = n.match(/ my name is ([a-z]{2,20}) /) || n.match(/ je m appelle ([a-z]{2,20}) /) || n.match(/ my name na ([a-z]{2,20}) /) || n.match(/ call me ([a-z]{2,20}) /);
  if (m) return { intent: 'myName', name: m[1].charAt(0).toUpperCase() + m[1].slice(1) };
  if (has(/ i am (fine|good|ok|okay|great|well|happy|excited|doing (well|good|fine|great)) | i m (fine|good|great|well|happy|ok) | i dey (fine|ok|good|happy) | je vais bien | ca va bien | je vais tres bien | i feel (good|great|fine|happy) | i am (happy|excited) /)) return { intent: 'userFine' };
  if (has(/ how are you | how r u | how are u | how s it going | how is it going | how s life | how is life | how you dey | how body | comment ca va | ca va | comment tu vas | tu vas bien | how you do | how e dey | how things | how is everything | how s everything | how are you doing | how u doing | how do you do | comment allez vous | how e dey go /)) return { intent: 'howAreYou' };
  if (has(/ how is your day | how was your day | how s your day | how is your week | comment se passe (ta|ton|votre) journee | how your day (is )?going /)) return { intent: 'dayHow' };
  if (has(/ who are you | what are you | are you (a )?(human|person|real|robot|bot) | tu es qui | qui es tu | who be you | na who you be | are you ai /)) return { intent: 'whoAreYou' };
  if (has(/ who (made|created|built|develop) (you|this) | who is your (creator|maker|owner|boss) | qui t a (cree|fait) | who own you /)) return { intent: 'creator' };
  if (has(/ what can you do | what do you do | how can you help | que peux tu faire | qu est ce que tu peux | wetin you fit do | wetin you fit help | how do you work /)) return { intent: 'capabilities' };
  if (has(/ what is your name | what s your name | your name is | comment tu t appelles | wetin be your name | what do they call you /)) return { intent: 'name' };
  if (has(/ how old are you | how old are u | quel age (as tu|avez vous) | what is your age | what s your age /)) return { intent: 'age' };
  if (has(/ where are you from | where do you live | where do you stay | tu viens d ou | d ou viens tu | you dey stay where | where you dey /)) return { intent: 'whereFrom' };
  if (has(/ tell me a joke | joke | blague | make me laugh | tell me something funny /)) return { intent: 'joke' };
  if (has(/ thank you | thanks | thank u | merci | tenk you | tank you | thx | thanks a lot | thank you so much | merci beaucoup | tenks /)) return { intent: 'thanks' };
  if (has(/ you are (very |really |so |truly )?(nice|smart|great|good|helpful|amazing|the best|cool|awesome) | you re (very |really |so )?(nice|smart|great|good|helpful|awesome|the best|amazing) | i love you | good job | well done | you did (great|well) | tu es (genial|super|sympa|incroyable) | i like you /)) return { intent: 'compliment' };
  if (has(/ i am (sad|tired|bored|stressed|angry|hungry|sick|unhappy|down|depressed|worried|not (fine|good|ok|okay)) | i m (sad|tired|bored|stressed|angry|hungry|sick|down|not (fine|good|ok)) | i feel (sad|tired|bored|stressed|angry|sick|down|bad|unhappy) | je suis (triste|fatigue|ennuye|malade) | i dey (tire|sad|hungry) | i am not (fine|good|ok|okay|happy) /)) return { intent: 'feeling' };
  if (has(/ nice to meet you | pleased to meet you | enchante | ravi de vous rencontrer | nice to meet u /)) return { intent: 'niceToMeet' };
  if (tokens.some((t) => t === 'lol' || t === 'lmao' || /^ha(ha)+$/.test(t) || /^he(he)+$/.test(t))) return { intent: 'laugh' };
  if (has(/ bye | goodbye | bye bye | see you | see ya | au revoir | a plus | a bientot | ciao | take care /) || (tokens.length <= 2 && tokens.includes('later'))) return { intent: 'bye' };
  if (has(/ sorry | pardon | desole | excuse me /)) return { intent: 'sorry' };
  if (has(/ what s up | what is up | whats up | wassup | watsup | sup | wetin dey | wetin dey happen | quoi de neuf | what s happening | wetin happen /)) return { intent: 'whatsUp' };
  const greet = detectGreeting(n);
  if (greet) return greet;
  if (has(/^( help| help me| i need help| aide moi| aidez moi| abeg help)/) || (tokens.length <= 3 && tokens.includes('help'))) return { intent: 'help' };
  if (has(/^ (yes|yeah|yep|yup|oui|yea|sure|definitely) /)) return { intent: 'yes' };
  if (has(/^ (no|nope|non|never) /)) return { intent: 'no' };
  // A bare short answer — "ok", "fine", "good", "great" — is a reply to
  // the advisor's last question, not a search.
  if (shortHas('ok') || shortHas('okay') || shortHas('alright')) return { intent: 'ok' };
  if (shortHas('fine') || shortHas('good') || shortHas('great') || shortHas('cool') || (tokens.length <= 2 && tokens[0] === 'all' && tokens[1] === 'good')) return { intent: 'userFine' };
  return null;
}
// Round-robin variety: in one conversation the same small-talk intent
// gets a different reply each time it comes up, instead of the same
// canned line. The count comes from the conversation history, so it
// needs no server state and works the same on every device.
function chatVariant(pool, history, key) {
  if (!pool || !pool.length) return '';
  let n = 0;
  for (const h of (history || [])) {
    if (h && h.role === 'user' && h.text) {
      const d = detectChatIntent(h.text);
      if (d && chatKey(d) === key) n++;
    }
  }
  return pool[n % pool.length];
}
function chatNameFrom(history, q) {
  let name = null;
  for (const h of [...(history || []), { role: 'user', text: q }]) {
    if (!h || h.role !== 'user' || !h.text) continue;
    const d = detectChatIntent(h.text);
    if (d && d.intent === 'myName' && d.name) name = d.name;
  }
  return name;
}
// When a search finds nothing, ask a clarifying question instead of only
// repeating "try a wider search" — a real conversation asks what it missed.
function clarifyNoMatch(lang, city, hasJobHouse) {
  const place = city ? city.charAt(0).toUpperCase() + city.slice(1) : null;
  if (lang === 'fr') {
    if (place && hasJobHouse) return 'Aucune annonce correspondante à ' + place + ' pour le moment. Voulez-vous que je vérifie une autre ville — Douala, Yaoundé ou Bafoussam — ou un autre type de travail ou de logement ? Dites-moi la ville ou le métier et je cherche à nouveau.';
    if (place) return 'Quel type de travail ou de logement cherchez-vous à ' + place + ' ? Par exemple : plombier, chauffeur, cuisinier — ou une chambre, un studio, un appartement.';
    if (hasJobHouse) return 'Dans quelle ville dois-je vérifier — Douala, Yaoundé, Bafoussam, Bamenda, ou ailleurs ?';
    return "Quel type d'emploi ou de logement cherchez-vous, et dans quelle ville ? Par exemple : « plombier à Douala » ou « chambre à Bonabéri ».";
  }
  if (lang === 'pidgin') {
    if (place && hasJobHouse) return 'No matching listing for ' + place + ' right now. You want make I check another town — Douala, Yaoundé or Bafoussam — or another kind of wok or haus? Tell me di town or di trade and I go look again.';
    if (place) return 'Which kind of wok or haus you dey find for ' + place + '? For example: plomba, draiva, kuk — or rum, studio, apartment.';
    if (hasJobHouse) return 'Which town I go check — Douala, Yaoundé, Bafoussam, Bamenda, or somewhere else?';
    return 'Which kind of wok or haus you dey find, and for which town? For example: "plomba for Douala" or "rum for Bonabéri".';
  }
  if (place && hasJobHouse) return 'No matching listings in ' + place + ' right now. Would you like me to check another town — Douala, Yaoundé or Bafoussam — or another kind of work or house? Tell me the town or the trade and I will look again.';
  if (place) return 'What kind of work or house are you looking for in ' + place + '? For example: plumber, driver, cook — or a room, a studio, an apartment.';
  if (hasJobHouse) return 'Which town should I check — Douala, Yaoundé, Bafoussam, Bamenda, or somewhere else?';
  return 'What kind of job or house are you looking for, and in which town? For example: "plumber in Douala" or "room in Bonabéri".';
}


app.post('/api/ask', auth, async (req, res) => {
  const q = String((req.body && (req.body.question || req.body.q)) || '').trim();
  if (!q) return sendError(res, 400, 'Ask a question, for example "plumber in Douala".');
  const history = Array.isArray(req.body.history) ? req.body.history.slice(-8) : [];
  // The site-wide language setting is the default answer language; but a
  // question asked in another language still answers in that language
  // (detectAskLang), so typing in French on an English UI still works.
  const detected = detectAskLang(q);
  const lang = detected !== 'en' ? detected : (validLang(req.body && req.body.lang) || 'en');
  const L = ASK_L[lang];
  const terms = askTerms(q);
  if (!terms.length && !history.length) return sendError(res, 400, 'Ask a question, for example "plumber in Douala".');
  const topic = historyTopic(history);
  const city = questionCity(terms) || topic.city || null;
  // A follow-up with no job/house word of its own ("what about in
  // Yaoundé?") keeps the previous topic.
  const effTerms = terms.slice();
  if (topic.jobLabel && !terms.some((t) => KB.findJob(t))) effTerms.push(...askTerms(topic.jobLabel));
  if (topic.houseLabel && !terms.some((t) => KB.findHouse(t))) effTerms.push(...askTerms(topic.houseLabel));
  if (city && !terms.includes(city)) effTerms.push(city);

  const qLower = q.toLowerCase();
  const isScam = /scam|arnaqu|fraud|fake|escroc|419|cheat|tromp|voleur|thief|avoid scam|eviter.*arnaque|is this.*(safe|real|true)|c.est.*(une arnaque|sur)|dangereux|dangerous/i.test(q);
  const amount = extractAmount(q);
  const isFair = !!amount && /(fair|juste|worth|combien|how much|too much|too little|trop cher|pas cher|cher|bon prix|good price|pay.*enough|enough)/i.test(q);
  const isWrite = /write|draft|r[eé]dig|ecris|écris|compose|help me write|aide.*(ecrire|rédiger)|write (a |an |me )?(job|house|application|post|message|reply)|rediger/i.test(q);
  const isGuide = /(document|id card|carte d.identit|first job|premier emploi|prepare|interview|entretien|viewing|visit.*(house|room|flat)|budget|how do i (start|find|prepare|become)|comment (trouver|preparer|devenir))/i.test(q);
  const isKnowledge = /(tell me about|about|avantage|disadvantage|inconv[eé]nient|pros|cons|what is|what does|qu.est|explique|parle|good side|bad side|what.*involve|risks?|que fait|comment.*(marche|fonctionne))/i.test(q);

  // --- Budget: a number the user gives is a budget to match against, not
  // a search word. "My budget is 50,000, show me houses" must return the
  // real houses at or under 50,000 — never the generic budgeting advice
  // and never houses above it. The budget is remembered from earlier in
  // the conversation, so "show me houses" after stating it still applies.
  // (Fair-price questions are answered before this; writing requests and
  // scam checks are not budget searches.)
  const hasHouseWord = /house|room|apartment|studio|flat|maison|chambre|appartement|haus|rum|logement/i.test(q) || !!KB.findHouse(q) || effTerms.some((t) => ASK_KIND_HOUSE.has(t));
  const hasJobWord = /job|work|wok|emploi|travail|pay|salary|salaire/i.test(q) || !!KB.findJob(q) || effTerms.some((t) => ASK_KIND_JOB.has(t));
  const budgetKindNow = hasHouseWord && !hasJobWord ? 'house' : hasJobWord && !hasHouseWord ? 'job' : hasHouseWord ? 'house' : hasJobWord ? 'job' : null;
  let effBudget = amount || null, effBudgetKind = budgetKindNow;
  if (!effBudget && topic.budget) {
    // Remembered budget, but only when the user now wants that same kind
    // of thing — a house budget must never filter a plumber question.
    // A budget stated with no kind ("my budget is 40000") takes the kind
    // of the question that follows it.
    const wantsKind = topic.budgetKind === 'house' ? hasHouseWord : topic.budgetKind === 'job' ? hasJobWord : (hasHouseWord || hasJobWord);
    const bareFollow = /^(show|give|find|list|more|any|yes|ok)\b/i.test(q.trim());
    if (wantsKind || bareFollow) { effBudget = topic.budget; effBudgetKind = topic.budgetKind || budgetKindNow; }
  }
  const budgetMention = /budget|afford|i have|i get|under|below|less than|at most|maximum|up to|pas plus|moins de|no more than|my money|j ai/i.test(q);
  const isBudget = !!effBudget && !isWrite && (budgetMention || hasHouseWord || hasJobWord || /^(show|give|find|list|more|any|yes|ok)\b/i.test(q.trim()));

  // --- Conversation first ---------------------------------------------------
  // Greetings and small talk are answered here, before any listing search,
  // so "how are you?" never falls through to the canned no-listings line.
  // A greeting WITH a real question ("hello, I need a plumber in Douala")
  // is not small talk — it falls through to the normal search below.
  const chat = detectChatIntent(q);
  // Only THIS question's words count as content: the topic city saved
  // from history must not leak in, or "thank you" after a Yaoundé
  // question would come back with a Yaoundé house listing instead of
  // a chat reply. A plain job/house word counts too, so "hello, I need
  // a house" falls through to the search instead of just getting a
  // greeting back. (hasJobWord/hasHouseWord above include the history
  // topic via effTerms, so they must NOT be used here — only this
  // question's own words, via `terms`, count.)
  const qHasHouseWord = /house|room|apartment|studio|flat|maison|chambre|appartement|haus|rum|logement/i.test(q) || terms.some((t) => ASK_KIND_HOUSE.has(t) || !!KB.findHouse(t));
  const qHasJobWord = /job|work|wok|emploi|travail|pay|salary|salaire/i.test(q) || terms.some((t) => ASK_KIND_JOB.has(t) || (t !== 'help' && t !== 'aide' && !!KB.findJob(t)));
  // A bare "help" is a request for help using the app — not a question
  // about "house help" work. The knowledge base matches "help" as a
  // substring of "househelp", so that match must not count as content
  // when the user is just asking for help (a real house-help question
  // with more words still falls through: it names a town, a job word,
  // or "house help" itself).
  const kbContent = chat && chat.intent === 'help' ? false : !!(KB.findJob(q) || KB.findHouse(q) || KB.findLocation(q));
  const chatContent = !!amount || !!questionCity(terms) || isScam || isFair || isWrite || isGuide || kbContent || qHasJobWord || qHasHouseWord;
  if (chat && !chatContent) {
    const chatLang = CHAT[lang] || CHAT.en;
    const pick = (key) => chatVariant(chatLang[key] || CHAT.en[key], history, key);
    const chatReply = (text) => res.json({ answer: text, intent: 'chat', lang, query: q, jobs: [], houses: [] });
    if (chat.intent === 'myName') {
      const nm = chat.name;
      const msg = lang === 'fr'
        ? 'Enchanté, ' + nm + ' ! Moi, c’est Ask HomeWork AI — votre conseiller pour les emplois et les logements sur HomeWork237. Que cherchez-vous aujourd’hui, un emploi ou une maison ?'
        : lang === 'pidgin'
          ? 'Nice to meet you, ' + nm + '! Na Ask HomeWork AI be dis — your helper for wok and haus for HomeWork237. Wetin you dey find today, wok or haus?'
          : 'Nice to meet you, ' + nm + '! I’m Ask HomeWork AI — your helper for jobs and houses on HomeWork237. What are you looking for today, a job or a house?';
      return chatReply(msg);
    }
    if (chat.intent === 'yes') {
      // "Yes" to the last thing the advisor offered: run the search for
      // that topic instead of answering the word "yes" on its own.
      // Falls through to the normal search below.
      if (!(topic.jobKey || topic.houseKey || topic.city)) return chatReply(pick('yesNoTopic'));
    } else if (chat.intent === 'no') {
      return chatReply(pick(topic.jobKey || topic.houseKey || topic.city ? 'noWithTopic' : 'noTopic'));
    } else if (chat.intent === 'greeting' || chat.intent === 'howAreYou') {
      // Use the name if the user told us earlier in this conversation.
      // A time-of-day greeting gets its matching reply pool, so the
      // answer varies with what the user actually said.
      const nm = chatNameFrom(history, q);
      let text;
      if (chat.intent === 'greeting' && chat.greetKind && chat.greetKind !== 'generic') {
        const subKey = chatKey(chat);
        text = chatVariant(chatLang[subKey] || chatLang.greeting || CHAT.en.greeting, history, subKey);
      } else {
        text = pick(chat.intent);
      }
      if (nm) text = text.replace(/^(Hello|Hi there|Hey|Bonjour|Salut|Coucou|Good morning|Good afternoon|Good evening|Good night|Morning|Afternoon|Evening|How far)/, '$1, ' + nm);
      return chatReply(text);
    } else {
      return chatReply(pick(chat.intent));
    }
  }

  try {
    const [jobsRes, housesRes] = await Promise.all([
      pool.query("SELECT j.*, u.name AS employer_name, u.city AS employer_city, u.has_id_card AS poster_has_id_card FROM jobs j JOIN users u ON u.id = j.employer_id WHERE j.status <> 'taken' ORDER BY j.created_at DESC LIMIT 100"),
      pool.query("SELECT h.*, u.name AS landlord_name, u.city AS landlord_city, u.has_id_card AS poster_has_id_card FROM houses h JOIN users u ON u.id = h.landlord_id WHERE h.status <> 'taken' ORDER BY h.created_at DESC LIMIT 100"),
    ]);
    const allJobs = jobsRes.rows, allHouses = housesRes.rows;
    const matchJobs = allJobs.map((r) => ({ ...r, _s: askScore(r, effTerms, 'job') })).filter((r) => r._s > 0).sort((a, b) => b._s - a._s);
    const matchHouses = allHouses.map((r) => ({ ...r, _s: askScore(r, effTerms, 'house') })).filter((r) => r._s > 0).sort((a, b) => b._s - a._s);
    const strip = (rows) => rows.slice(0, 6).map(({ _s, ...r }) => r);

    // --- Real AI model (Gemini) -------------------------------------------
    // When LLM_API_KEY is set in Render, a real model answers instead of
    // the rules below: it gets this question + the conversation + the
    // REAL live listings (real prices only, never invented) and replies
    // in the user's language. Greetings and small talk never reach here
    // — the chat handler above answers those at once, free and instant,
    // so the model is only called for real questions.
    // When no key is set, or the model call fails, askLlm returns null
    // and execution falls through to the rule-based advisor below, so
    // the site keeps working exactly as before.
    if (llmConfigured()) {
      const llmAnswer = await askLlm({ question: q, lang, history, jobs: allJobs, houses: allHouses, budget: effBudget, budgetKind: effBudgetKind, city });
      if (llmAnswer) {
        let cardJobs = matchJobs, cardHouses = matchHouses;
        if (isBudget && effBudgetKind) {
          const fieldB = effBudgetKind === 'house' ? 'price_amount' : 'pay_amount';
          const poolB = (effBudgetKind === 'house' ? allHouses : allJobs).map((r) => ({ ...r, _p: Number(r[fieldB]) })).filter((r) => Number.isFinite(r._p) && r._p > 0);
          const within = effBudgetKind === 'house'
            ? poolB.filter((r) => r._p <= effBudget).sort((a, b) => b._p - a._p)
            : poolB.filter((r) => r._p >= effBudget).sort((a, b) => a._p - b._p);
          const stripB = (rows) => rows.slice(0, 6).map(({ _p, _s, ...r }) => r);
          if (effBudgetKind === 'house') { cardJobs = []; cardHouses = stripB(within); }
          else { cardJobs = stripB(within); cardHouses = []; }
        } else {
          cardJobs = strip(matchJobs); cardHouses = strip(matchHouses);
        }
        return res.json({ answer: llmAnswer + '\n\n' + L.adviceTag, intent: 'llm', lang, query: q, jobs: cardJobs, houses: cardHouses });
      }
    }

    // --- Scam advice ------------------------------------------------------
    if (isScam) {
      const flags = scamFlags(q, lang);
      const jobHit = KB.findJob(q), houseHit = KB.findHouse(q);
      let priceFlag = '';
      if (amount && (jobHit || houseHit)) {
        const rows = jobHit ? matchJobs : matchHouses;
        const nums = rows.map((r) => Number(jobHit ? r.pay_amount : r.price_amount)).filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
        if (nums.length >= 2) {
          const med = nums[Math.floor(nums.length / 2)];
          if (amount < med * 0.5) priceFlag = (lang === 'fr' ? '• Ce prix est très en dessous des annonces réelles ici (médiane : ' + med.toLocaleString('en-US') + ' FCFA) — un prix trop beau pour être vrai est un signal d’alarme.' : lang === 'pidgin' ? '• Dis price very low pass real listing for here (middle: ' + med.toLocaleString('en-US') + ' FCFA) — price wey too good to be true na red flag.' : '• That price is far below the real listings here (middle: ' + med.toLocaleString('en-US') + ' FCFA) — a price too good to be true is a warning sign.');
        }
      }
      const head = lang === 'fr' ? 'Vérification d’arnaque — signaux d’alarme à chercher :' : lang === 'pidgin' ? 'Scam check — red flag to look for:' : 'Scam check — red flags to look for:';
      const rules = lang === 'fr'
        ? 'Règles d’or :\n• Ne payez jamais avant d’avoir vu la maison ou rencontré l’employeur.\n• Ne payez jamais de frais d’agent à l’avance.\n• Vérifiez la pièce d’identité et les avis du profil sur HomeWork237.\n• Si on vous met la pression, arrêtez et signalez l’annonce (bouton « Signaler »).'
        : lang === 'pidgin'
          ? 'Golden rule:\n• No pay before you see di haus or meet di employer.\n• No pay agent fee before.\n• Check ID and review for di profile for HomeWork237.\n• If dem dey pressure you, stop and report di listing (Report button).'
          : 'Golden rules:\n• Never pay before you have seen the house or met the employer.\n• Never pay an agent fee upfront.\n• Check the ID and the reviews on the profile on HomeWork237.\n• If someone pressures you, stop and report the listing (Report button).';
      const found = flags.length || priceFlag ? (flags.join('\n') + (priceFlag ? '\n' + priceFlag : '')) : (lang === 'fr' ? 'Je ne vois pas de signal précis dans votre message — mais restez prudent :' : lang === 'pidgin' ? 'I no see clear red flag for your message — but stay sharp:' : 'I see no specific red flag in your message — but stay careful:');
      return res.json({ answer: head + '\n' + found + '\n\n' + rules + '\n\n' + L.adviceTag, intent: 'scam', lang, query: q, jobs: [], houses: [] });
    }

    // --- Fair-price advice --------------------------------------------------
    if (isFair) {
      const jobHit = KB.findJob(q), houseHit = KB.findHouse(q);
      const isHouseQ = !!houseHit && !jobHit;
      const rows = (isHouseQ ? matchHouses : matchJobs).filter((r) => cityMatches(r, city));
      const field = isHouseQ ? 'price_amount' : 'pay_amount';
      const nums = rows.map((r) => Number(r[field])).filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
      const label = (jobHit && jobHit.entry.label) || (houseHit && houseHit.entry.label) || (isHouseQ ? 'house' : 'job');
      const where = city ? ' in ' + city.charAt(0).toUpperCase() + city.slice(1) : '';
      const fmt = (n) => n.toLocaleString('en-US') + ' FCFA';
      let verdict;
      if (!nums.length) {
        verdict = lang === 'fr'
          ? 'Je ne peux pas juger ce prix : il n’y a aucune annonce réelle pour ' + label + where + ' sur HomeWork237 en ce moment. Je ne veux pas inventer un prix — vérifiez quand de nouvelles annonces arrivent, ou demandez à plusieurs employeurs/bailleurs.'
          : lang === 'pidgin'
            ? 'I no fit judge dis price: no real listing for ' + label + where + ' for HomeWork237 right now. I no go invent price — check when new post come, or ask plenty employer/landlord.'
            : 'I cannot judge that price: there are no real listings for ' + label + where + ' on HomeWork237 right now. I will not invent a price — check again when new posts arrive, or ask several employers/landlords.';
      } else if (nums.length === 1) {
        verdict = lang === 'fr'
          ? 'Il n’y a qu’une seule annonce réelle pour ' + label + where + ' (' + fmt(nums[0]) + '), donc je ne peux pas vraiment comparer. Votre prix de ' + fmt(amount) + ' est ' + (amount < nums[0] ? 'en dessous' : amount > nums[0] ? 'au-dessus' : 'égal à') + ' cette seule annonce.'
          : lang === 'pidgin'
            ? 'Na only one real listing for ' + label + where + ' (' + fmt(nums[0]) + '), so I no fit really compare. Your price of ' + fmt(amount) + ' dey ' + (amount < nums[0] ? 'below' : amount > nums[0] ? 'above' : 'same as') + ' dat one listing.'
            : 'There is only one real listing for ' + label + where + ' (' + fmt(nums[0]) + '), so I cannot really compare. Your price of ' + fmt(amount) + ' is ' + (amount < nums[0] ? 'below' : amount > nums[0] ? 'above' : 'the same as') + ' that one listing.';
      } else {
        const med = nums[Math.floor(nums.length / 2)];
        const ratio = amount / med;
        const word = ratio < 0.7 ? (lang === 'fr' ? 'BAS' : lang === 'pidgin' ? 'LOW' : 'LOW') : ratio > 1.3 ? (lang === 'fr' ? 'ÉLEVÉ' : lang === 'pidgin' ? 'HIGH' : 'HIGH') : (lang === 'fr' ? 'JUSTE' : lang === 'pidgin' ? 'FAIR' : 'FAIR');
        verdict = lang === 'fr'
          ? 'Pour ' + label + where + ', les annonces réelles sur HomeWork237 vont de ' + fmt(nums[0]) + ' à ' + fmt(nums[nums.length - 1]) + ' (médiane : ' + fmt(med) + ', sur ' + nums.length + ' annonces). Votre prix de ' + fmt(amount) + ' semble ' + word + ' par rapport à ces annonces réelles.'
          : lang === 'pidgin'
            ? 'For ' + label + where + ', real listing for HomeWork237 dey from ' + fmt(nums[0]) + ' go ' + fmt(nums[nums.length - 1]) + ' (middle: ' + fmt(med) + ', from ' + nums.length + ' listing). Your price of ' + fmt(amount) + ' look ' + word + ' compare to dis real listing.'
            : 'For ' + label + where + ', the real listings on HomeWork237 run from ' + fmt(nums[0]) + ' to ' + fmt(nums[nums.length - 1]) + ' (middle: ' + fmt(med) + ', from ' + nums.length + ' listings). Your price of ' + fmt(amount) + ' looks ' + word + ' against those real listings.';
      }
      return res.json({ answer: verdict + '\n\n' + L.scamRule + '\n\n' + L.adviceTag, intent: 'fair-price', lang, query: q, jobs: strip(isHouseQ ? [] : matchJobs), houses: strip(isHouseQ ? matchHouses : []) });
    }

    // --- Budget: match real listings against the user's budget ----------
    // Houses: rent at or under the budget, best (closest to the budget)
    // first. Jobs: pay at or above the amount, closest above it first.
    // Only real listings, only real prices — never invented. If nothing
    // fits, say so honestly and show the closest real option instead.
    if (isBudget) {
      const fmtB = (n) => n.toLocaleString('en-US') + ' FCFA';
      const whereB = city ? ' in ' + city.charAt(0).toUpperCase() + city.slice(1) : '';
      const kindB = effBudgetKind || null;
      if (!kindB) {
        const askKind = lang === 'fr'
          ? 'Vous avez ' + fmtB(effBudget) + ' — c’est pour une maison ou pour un emploi ? Dites-moi « maison » ou « emploi », et la ville si vous en avez une, et je cherche les vraies annonces dans ce budget.'
          : lang === 'pidgin'
            ? 'You get ' + fmtB(effBudget) + ' — na for haus or for wok? Tell me "haus" or "wok", and di town if you get one, and I go find di real listing inside dat budget.'
            : 'You have ' + fmtB(effBudget) + ' — is that for a house or for a job? Tell me "house" or "job", and the town if you have one in mind, and I will find the real listings inside that budget.';
        return res.json({ answer: askKind + '\n\n' + L.adviceTag, intent: 'budget', lang, query: q, jobs: [], houses: [] });
      }
      const fieldB = kindB === 'house' ? 'price_amount' : 'pay_amount';
      const poolB = (kindB === 'house' ? allHouses : allJobs).filter((r) => cityMatches(r, city));
      const pricedB = poolB.map((r) => ({ ...r, _p: Number(r[fieldB]) })).filter((r) => Number.isFinite(r._p) && r._p > 0);
      let within, closest = [];
      if (kindB === 'house') {
        within = pricedB.filter((r) => r._p <= effBudget).sort((a, b) => b._p - a._p);
        // One closest option only — the answer names exactly this one.
        closest = pricedB.slice().sort((a, b) => a._p - b._p).slice(0, 1);
      } else {
        within = pricedB.filter((r) => r._p >= effBudget).sort((a, b) => a._p - b._p);
        closest = pricedB.slice().sort((a, b) => b._p - a._p).slice(0, 1);
      }
      const stripB = (rows) => rows.slice(0, 6).map(({ _p, _s, ...r }) => r);
      if (within.length) {
        const rangeB = within.length === 1 ? fmtB(within[0]._p) : fmtB(within[within.length - 1]._p) + ' – ' + fmtB(within[0]._p);
        const headB = lang === 'fr'
          ? 'Parfait — avec un budget de ' + fmtB(effBudget) + ', voici ' + (kindB === 'house' ? 'les maisons que vous pouvez vous permettre' : 'les emplois qui paient au moins cela') + whereB + ' en ce moment : ' + within.length + ' annonce(s), de ' + rangeB + '. Ce sont les vrais prix des annonces ci-dessous, pas des estimations.'
          : lang === 'pidgin'
            ? 'Good — with budget of ' + fmtB(effBudget) + ', here na di ' + (kindB === 'house' ? 'haus dem wey you fit afford' : 'wok dem wey dey pay at least dat') + whereB + ' right now: ' + within.length + ' listing, from ' + rangeB + '. Na di real price for di listing below, no be guess.'
            : 'Good — with a budget of ' + fmtB(effBudget) + ', here are the ' + (kindB === 'house' ? 'houses you can afford' : 'jobs that pay at least that') + whereB + ' right now: ' + within.length + ' listing' + (within.length === 1 ? '' : 's') + ', from ' + rangeB + '. These are the real prices on the listings below, not estimates.';
        const tipB = kindB === 'house'
          ? (lang === 'fr' ? 'Conseil : visitez avant de payer quoi que ce soit, vérifiez l’eau et la lumière, et demandez combien de mois d’avance. ' : lang === 'pidgin' ? 'Tip: visit before you pay anytin, check water and light, and ask how many month advance. ' : 'Tip: visit before you pay anything, check the water and light, and ask how many months of advance. ')
          : (lang === 'fr' ? 'Conseil : confirmez le salaire et les horaires par écrit avant de commencer. ' : lang === 'pidgin' ? 'Tip: confirm pay and hour for writing before you start. ' : 'Tip: confirm the pay and the hours in writing before you start. ');
        const followB = lang === 'fr' ? 'Vous voulez que je vérifie une autre ville, ou un autre type ? Dites-moi la ville ou le type et je cherche à nouveau.' : lang === 'pidgin' ? 'You want make I check another town, or another type? Tell me di town or di type and I go look again.' : 'Want me to check another town, or a different type? Tell me the town or the type and I will look again.';
        return res.json({ answer: headB + ' ' + tipB + followB + '\n\n' + L.scamRule + '\n\n' + L.adviceTag, intent: 'budget', lang, query: q, jobs: stripB(kindB === 'house' ? [] : within), houses: stripB(kindB === 'house' ? within : []) });
      }
      // Nothing fits the budget: be honest, and show the closest real
      // option (cheapest house / best-paying job) instead of nothing.
      if (closest.length) {
        const c = closest[0];
        const overBy = kindB === 'house' ? c._p - effBudget : effBudget - c._p;
        const headB = kindB === 'house'
          ? (lang === 'fr'
            ? 'Honnêtement, je ne trouve aucune maison' + whereB + ' dans un budget de ' + fmtB(effBudget) + ' en ce moment — les annonces réelles commencent plus haut. La moins chère que je vois est « ' + c.title + ' » à ' + fmtB(c._p) + ', soit ' + fmtB(overBy) + ' au-dessus de votre budget. C’est le vrai prix de l’annonce ci-dessous.'
            : lang === 'pidgin'
              ? 'Honestly, I no find any haus' + whereB + ' inside budget of ' + fmtB(effBudget) + ' right now — real listing start higher. Di cheapest I see na "' + c.title + '" for ' + fmtB(c._p) + ', na ' + fmtB(overBy) + ' pass your budget. Na di real price for di listing below.'
              : 'Honestly, I cannot find any house' + whereB + ' within a budget of ' + fmtB(effBudget) + ' right now — the real listings start higher. The cheapest one I see is "' + c.title + '" at ' + fmtB(c._p) + ', which is ' + fmtB(overBy) + ' above your budget. That is the real price on the listing below.')
          : (lang === 'fr'
            ? 'Honnêtement, je ne trouve aucun emploi' + whereB + ' qui paie au moins ' + fmtB(effBudget) + ' en ce moment. Le mieux payé que je vois est « ' + c.title + ' » à ' + fmtB(c._p) + ', soit ' + fmtB(overBy) + ' en dessous de ce que vous cherchez. C’est le vrai salaire de l’annonce ci-dessous.'
            : lang === 'pidgin'
              ? 'Honestly, I no find any wok' + whereB + ' wey dey pay at least ' + fmtB(effBudget) + ' right now. Di best pay I see na "' + c.title + '" for ' + fmtB(c._p) + ', na ' + fmtB(overBy) + ' below wetin you dey find. Na di real pay for di listing below.'
              : 'Honestly, I cannot find any job' + whereB + ' that pays at least ' + fmtB(effBudget) + ' right now. The best-paying one I see is "' + c.title + '" at ' + fmtB(c._p) + ', which is ' + fmtB(overBy) + ' below what you are looking for. That is the real pay on the listing below.');
        const followB = lang === 'fr' ? 'Voulez-vous augmenter un peu votre budget, essayer une autre ville, ou un type moins cher ? Dites-moi et je cherche à nouveau.' : lang === 'pidgin' ? 'You want raise your budget small, try another town, or cheap type? Tell me and I go look again.' : 'Do you want to raise your budget a little, try another town, or a cheaper type? Tell me and I will look again.';
        return res.json({ answer: headB + ' ' + followB + '\n\n' + L.scamRule + '\n\n' + L.adviceTag, intent: 'budget', lang, query: q, jobs: stripB(kindB === 'house' ? [] : closest), houses: stripB(kindB === 'house' ? closest : []) });
      }
      const noneB = lang === 'fr'
        ? 'Je ne trouve aucune annonce réelle ' + (kindB === 'house' ? 'de maison' : 'd’emploi') + whereB + ' en ce moment, donc je ne peux pas vous donner une réponse dans votre budget de ' + fmtB(effBudget) + ' — je ne veux pas inventer un prix. Revenez quand de nouvelles annonces arrivent, ou essayez une autre ville.'
        : lang === 'pidgin'
          ? 'I no find any real ' + (kindB === 'house' ? 'haus' : 'wok') + ' listing' + whereB + ' right now, so I no fit give you answer inside your budget of ' + fmtB(effBudget) + ' — I no go invent price. Check back when new post come, or try another town.'
          : 'I cannot find any real ' + (kindB === 'house' ? 'house' : 'job') + ' listings' + whereB + ' right now, so I cannot give you an answer inside your budget of ' + fmtB(effBudget) + ' — I will not invent a price. Check back when new posts arrive, or try another town.';
      return res.json({ answer: noneB + '\n\n' + L.adviceTag, intent: 'budget', lang, query: q, jobs: [], houses: [] });
    }

    // --- Help writing ---------------------------------------------------------
    if (isWrite) {
      const jobHit = KB.findJob(q), houseHit = KB.findHouse(q);
      const kind = /house|room|apartment|studio|maison|chambre|haus|rum/i.test(q) ? 'house' : /application|apply|postuler|candidature/i.test(q) ? 'application' : 'job';
      const topicLabel = (jobHit && jobHit.entry.label) || (houseHit && houseHit.entry.label) || null;
      const draft = draftText(kind, topicLabel, city, amount, lang);
      const intro = lang === 'fr' ? 'Voici un brouillon — modifiez-le avec vos vraies informations :' : lang === 'pidgin' ? 'Here na draft — change am with your real tins:' : 'Here is a draft — change it to your real details:';
      return res.json({ answer: intro + '\n\n' + draft + '\n\n' + L.adviceTag, intent: 'write', lang, query: q, jobs: [], houses: [] });
    }

    // --- Guidance ---------------------------------------------------------------
    if (isGuide) {
      let kind = 'documents';
      if (/first job|premier emploi|prepare|interview|entretien/i.test(q)) kind = 'firstjob';
      else if (/viewing|visit.*(house|room|flat)|visite|voir.*maison/i.test(q)) kind = 'viewing';
      else if (/budget/i.test(q)) kind = 'budget';
      return res.json({ answer: guidanceText(kind, lang) + '\n\n' + L.adviceTag, intent: 'guidance', lang, query: q, jobs: [], houses: [] });
    }

    // --- Knowledge: jobs, houses, places --------------------------------------
    // A short follow-up ("what about in Yaoundé?") keeps the topic of the
    // conversation instead of becoming a lesson about the new place.
    const isFollowUp = !!(topic.jobKey || topic.houseKey) && /(what about|and (in|there)|there|also|same|that one|et là|et à)/i.test(q);
    const jobHit = KB.findJob(q), houseHit = KB.findHouse(q), locHit = KB.findLocation(q);
    const asksAbout = isKnowledge || /(tell me|about|avantage|disadvantage|inconv|pros|cons|good side|bad side|what is|what does|explique|parle)/i.test(q);
    if (asksAbout && !isFollowUp && (jobHit || houseHit || locHit)) {
      // A job or house word wins: "plumbing jobs in Bonabéri" is about
      // the job, with Bonabéri as the place filter. A place wins only
      // when the question names no job or house type.
      const pick = jobHit ? { kind: 'job', hit: jobHit } : houseHit ? { kind: 'house', hit: houseHit } : { kind: 'location', hit: locHit };
      const { kind, hit } = pick;
      const keyTerms = askTerms(hit.entry.label + ' ' + (hit.entry.aliases || []).slice(0, 2).join(' '));
      const liveRows = (kind === 'house' ? matchHouses : matchJobs).filter((r) => cityMatches(r, city));
      const liveLine = liveRows.length
        ? liveSummary(liveRows, kind === 'house' ? 'price_amount' : 'pay_amount', lang, kind === 'house' ? 'houses' : 'jobs')
        : (lang === 'fr' ? L.noLive + ' — ' + hit.entry.label + (city ? ' à ' + city : '') + '. Je donne seulement la partie générale ci-dessus, sans inventer de prix.' : lang === 'pidgin' ? L.noLive + ' — ' + hit.entry.label + (city ? ' for ' + city : '') + '. I give only di general part above, I no invent price.' : L.noLive + ' — ' + hit.entry.label + (city ? ' in ' + city : '') + '. I give only the general part above, with no invented prices.');
      const answer = renderKnowledge(hit.entry, kind, lang, liveLine);
      return res.json({ answer, intent: 'knowledge', lang, query: q, jobs: strip(kind === 'house' ? [] : liveRows), houses: strip(kind === 'house' ? liveRows : []), knowledge: { kind, key: hit.key, label: hit.entry.label } });
    }
    if (asksAbout && !isFollowUp && /(tell me about|about|avantage|disadvantage|inconv|what is|what does|explique|parle)/i.test(q)) {
      // Asked about something the knowledge base does not cover: say so.
      const known = lang === 'fr'
        ? 'Je connais : ' + KB.knownJobs() + ' ; maisons : ' + KB.knownHouses() + ' ; lieux : ' + KB.knownLocations() + '.'
        : lang === 'pidgin'
          ? 'Wetin I know: ' + KB.knownJobs() + ' ; haus: ' + KB.knownHouses() + ' ; place: ' + KB.knownLocations() + '.'
          : 'What I know: ' + KB.knownJobs() + ' ; houses: ' + KB.knownHouses() + ' ; places: ' + KB.knownLocations() + '.';
      const msg = lang === 'fr'
        ? L.dontKnow + ' — je ne veux pas inventer des faits sur un métier, une maison ou un endroit que je ne connais pas.\n\n' + known + '\nEssayez l’un de ceux-là, ou cherchez dans les annonces en direct.'
        : lang === 'pidgin'
          ? L.dontKnow + ' — I no go invent fact about work, haus or place wey I no know.\n\n' + known + '\nTry one of dem, or search di live listing.'
          : L.dontKnow + ' — I will not invent facts about a job, house or place I do not know.\n\n' + known + '\nTry one of those, or search the live listings.';
      return res.json({ answer: msg, intent: 'knowledge-unknown', lang, query: q, jobs: [], houses: [] });
    }

    // --- Advice: "what type of house / job should I look for?" ------------
    // Not a search — the user wants advice. Answer with the real price
    // ranges of each type from the live listings, then ask their budget,
    // town and who it is for, so the next answer can be exact.
    const isTypeAdvice = /(what|which) (type|kind|sort) of (house|room|job|work)|what.*(house|job).*(should i|do i|best|choose|pick|look for)|quel.*type.*(maison|logement|emploi|travail)|what (house|job) is (best|good) for|which (house|job) (should|is best)/i.test(q);
    if (isTypeAdvice) {
      const fmtT = (n) => n.toLocaleString('en-US') + ' FCFA';
      const adviceHouse = /house|room|apartment|studio|flat|maison|chambre|haus|rum|logement/i.test(q) && !/job|work|wok|emploi|travail/i.test(q);
      if (adviceHouse) {
        const byType = {};
        allHouses.forEach((r) => {
          const p = Number(r.price_amount); if (!Number.isFinite(p) || p <= 0) return;
          const label = (r.house_type || (/studio/i.test(r.title) ? 'Studio' : /apartment/i.test(r.title) ? 'Apartment' : /room/i.test(r.title) ? 'Single room' : 'House'));
          (byType[label] = byType[label] || []).push(p);
        });
        const lines = Object.keys(byType).sort().map((k) => {
          const nums = byType[k].sort((a, b) => a - b);
          return '• ' + k + ': ' + (nums.length === 1 ? fmtT(nums[0]) : fmtT(nums[0]) + ' – ' + fmtT(nums[nums.length - 1])) + ' per month';
        });
        const rangePart = lines.length
          ? (lang === 'fr' ? 'Voici ce que coûtent vraiment les types de logement en ce moment sur HomeWork237 :\n' + lines.join('\n') : lang === 'pidgin' ? 'Here na wetin each haus type really dey cost right now for HomeWork237:\n' + lines.join('\n') : 'Here is what each house type really costs right now on HomeWork237:\n' + lines.join('\n'))
          : (lang === 'fr' ? 'Il n’y a aucune annonce de maison en direct en ce moment, donc je ne peux pas vous donner de prix réels — je ne veux pas en inventer.' : lang === 'pidgin' ? 'No live haus listing right now, so I no fit give you real price — I no go invent one.' : 'There are no live house listings right now, so I cannot give you real prices — I will not invent any.');
        const tips = lang === 'fr'
          ? '\n\nComment choisir : une chambre seule est la moins chère et suffit pour une personne ; un studio donne plus d’espace et d’intimité ; un appartement convient à une famille. Dans tous les cas, visitez avant de payer, vérifiez l’eau et la lumière, et demandez les mois d’avance.\n\nDites-moi maintenant : quel est votre budget par mois, dans quelle ville, et c’est pour combien de personnes ? Avec ça, je vous montre les maisons exactes qui vous conviennent.'
          : lang === 'pidgin'
            ? '\n\nHow to choose: single rum na di cheapest and e good for one pesin; studio give you more space and privacy; apartment good for family. For all of dem, visit before you pay, check water and light, and ask how many month advance.\n\nTell me now: wetin be your budget per month, which town, and na for how many people? With dat, I go show you di exact haus dem wey fit you.'
            : '\n\nHow to choose: a single room is the cheapest and suits one person; a studio gives you more space and privacy; an apartment suits a family. In every case, visit before you pay, check the water and light, and ask how many months of advance.\n\nNow tell me: what is your budget per month, which town, and how many people is it for? With that, I will show you the exact houses that fit you.';
        const cheap = allHouses.slice().sort((a, b) => Number(a.price_amount) - Number(b.price_amount)).slice(0, 3);
        return res.json({ answer: rangePart + tips + '\n\n' + L.adviceTag, intent: 'advice-house', lang, query: q, jobs: [], houses: strip(cheap) });
      }
      const byCat = {};
      allJobs.forEach((r) => {
        const p = Number(r.pay_amount); if (!Number.isFinite(p) || p <= 0) return;
        const label = r.category || 'Other';
        (byCat[label] = byCat[label] || []).push(p);
      });
      const lines = Object.keys(byCat).sort().map((k) => {
        const nums = byCat[k].sort((a, b) => a - b);
        return '• ' + k + ': ' + (nums.length === 1 ? fmtT(nums[0]) : fmtT(nums[0]) + ' – ' + fmtT(nums[nums.length - 1]));
      });
      const rangePart = lines.length
        ? (lang === 'fr' ? 'Voici ce que paient vraiment les métiers en ce moment sur HomeWork237 :\n' + lines.join('\n') : lang === 'pidgin' ? 'Here na wetin each wok really dey pay right now for HomeWork237:\n' + lines.join('\n') : 'Here is what each kind of work really pays right now on HomeWork237:\n' + lines.join('\n'))
        : (lang === 'fr' ? 'Il n’y a aucune annonce d’emploi en direct en ce moment, donc je ne peux pas vous donner de salaires réels — je ne veux pas en inventer.' : lang === 'pidgin' ? 'No live wok listing right now, so I no fit give you real pay — I no go invent one.' : 'There are no live job listings right now, so I cannot give you real pay figures — I will not invent any.');
      const tips = lang === 'fr'
        ? '\n\nComment choisir : prenez un métier que vous savez déjà faire — un bon avis sur un premier travail amène le suivant. Vérifiez le salaire et les horaires par écrit avant de commencer, et ne payez jamais pour obtenir un emploi.\n\nDites-moi maintenant : que savez-vous faire, et dans quelle ville cherchez-vous ? Avec ça, je vous montre les emplois exacts qui vous conviennent.'
        : lang === 'pidgin'
          ? '\n\nHow to choose: pick wok wey you sabi already — good review for first wok go bring di next one. Confirm pay and hour for writing before you start, and no pay to get wok.\n\nTell me now: wetin you sabi do, and which town you dey find? With dat, I go show you di exact wok dem wey fit you.'
          : '\n\nHow to choose: pick work you already know how to do — a good review on a first job brings the next one. Confirm the pay and the hours in writing before you start, and never pay to get a job.\n\nNow tell me: what can you do, and in which town are you looking? With that, I will show you the exact jobs that fit you.';
      const topJobs = allJobs.slice().sort((a, b) => Number(b.pay_amount) - Number(a.pay_amount)).slice(0, 3);
      return res.json({ answer: rangePart + tips + '\n\n' + L.adviceTag, intent: 'advice-job', lang, query: q, jobs: strip(topJobs), houses: [] });
    }

    // --- Default: search live listings ------------------------------------------
    // A bare "house" / "job" with no town, type or budget is not a search
    // yet — it is the start of a conversation. Ask what matters (town,
    // budget, type) instead of dumping the whole list like a search bar.
    // Greeting filler ("hello", "good morning") is not a search term:
    // "hello, I need a house" is a bare-kind question, not a search for
    // the word "hello" — ask town/budget/type like a bare "house" does.
    const GREET_FILLER = new Set(['hello', 'hi', 'hey', 'yo', 'bonjour', 'salut', 'bonsoir', 'coucou', 'hiya', 'heya', 'good', 'morning', 'afternoon', 'evening', 'night', 'day', 'how', 'far', 'sup', 'wassup', 'watsup', 'wuna', 'salam', 'please', 'pls']);
    const onlyKindTerms = effTerms.filter((t) => !GREET_FILLER.has(t));
    const onlyKind = onlyKindTerms.length > 0 && onlyKindTerms.every((t) => ASK_KIND_JOB.has(t) || ASK_KIND_HOUSE.has(t)) && !city && !amount;
    if (onlyKind) {
      const kindOnly = onlyKindTerms.some((t) => ASK_KIND_HOUSE.has(t)) && !onlyKindTerms.some((t) => ASK_KIND_JOB.has(t)) ? 'house' : onlyKindTerms.some((t) => ASK_KIND_JOB.has(t)) && !onlyKindTerms.some((t) => ASK_KIND_HOUSE.has(t)) ? 'job' : 'both';
      const sampleHouses = allHouses.slice().sort((a, b) => Number(a.price_amount) - Number(b.price_amount)).slice(0, 3);
      const sampleJobs = allJobs.slice().sort((a, b) => Number(a.pay_amount) - Number(b.pay_amount)).slice(0, 3);
      const askQ = kindOnly === 'house'
        ? (lang === 'fr' ? 'Bonne question — avant de vous montrer des maisons, dites-moi trois choses et je trouve les bonnes pour vous : dans quelle ville ? Quel est votre budget par mois ? Et quel type — une chambre seule, un studio, ou un appartement ? Voici quelques-unes des moins chères en direct pour vous donner une idée.' : lang === 'pidgin' ? 'Good question — before I show you haus, tell me three tins and I go find di right ones for you: which town? Wetin be your budget per month? And which type — single rum, studio, or apartment? Here na some of di cheapest live ones to give you idea.' : 'Good question — before I show you houses, tell me three things and I will find the right ones for you: which town? What is your budget per month? And what type — a single room, a studio, or an apartment? Here are a few of the cheapest ones live right now to give you an idea.')
        : kindOnly === 'job'
          ? (lang === 'fr' ? 'Bonne question — avant de vous montrer des emplois, dites-moi trois choses et je trouve les bons pour vous : dans quelle ville ? Quel salaire cherchez-vous ? Et quel métier savez-vous faire ? Voici quelques-uns des derniers en direct pour vous donner une idée.' : lang === 'pidgin' ? 'Good question — before I show you wok, tell me three tins and I go find di right ones for you: which town? How much pay you dey find? And which wok you sabi do? Here na some of di latest live ones to give you idea.' : 'Good question — before I show you jobs, tell me three things and I will find the right ones for you: which town? How much pay are you looking for? And what work can you do? Here are a few of the latest ones live right now to give you an idea.')
          : (lang === 'fr' ? 'Bonne question — dites-moi : vous cherchez un emploi ou une maison ? Dans quelle ville, et avec quel budget ou salaire ? Avec ça, je trouve les bonnes annonces pour vous.' : lang === 'pidgin' ? 'Good question — tell me: you dey find wok or haus? Which town, and with which budget or pay? With dat, I go find di right listing for you.' : 'Good question — tell me: are you looking for a job or a house? In which town, and with what budget or pay? With that, I will find the right listings for you.');
      return res.json({ answer: askQ + '\n\n' + L.adviceTag, intent: 'clarify', lang, query: q, jobs: strip(kindOnly === 'house' ? [] : sampleJobs), houses: strip(kindOnly === 'job' ? [] : sampleHouses) });
    }
    const jobs = matchJobs, houses = matchHouses;
    const total = jobs.length + houses.length;
    let answer;
    if (!total) {
      // No job, house, place, price or known topic in THIS message at
      // all: this is not a search, it is a chat message the advisor
      // does not understand. Answer conversationally and ask what the
      // user needs — never dump a "no listings" search answer for it.
      // (A message that does name a place or a trade keeps the honest
      // no-match search answer below, with its clarifying question.)
      const recognisable = !!city || !!amount || !!KB.findJob(q) || !!KB.findHouse(q) || !!KB.findLocation(q) || terms.some((t) => ASK_KIND_JOB.has(t) || ASK_KIND_HOUSE.has(t) || ASK_LOCATIONS.has(t));
      if (!recognisable) {
        return res.json({ answer: chatVariant(CHAT[lang].fallback || CHAT.en.fallback, history, 'fallback'), intent: 'chat', lang, query: q, jobs: [], houses: [] });
      }
      const hasJobHouse = !!(topic.jobKey || topic.houseKey || KB.findJob(q) || KB.findHouse(q));
      const clarify = clarifyNoMatch(lang, city, hasJobHouse);
      answer = lang === 'fr'
        ? 'J’ai cherché dans les annonces en direct et je n’ai rien trouvé pour « ' + q + ' » en ce moment. Essayez une recherche plus large — par exemple juste « plombier » ou juste « Douala » — ou revenez bientôt, car de nouvelles annonces arrivent quand les employeurs et bailleurs publient. ' + L.scamRule + '\n\n' + clarify
        : lang === 'pidgin'
          ? 'I search di live listing and I find notin for "' + q + '" right now. Try wide search — for example just "plomba" or just "Douala" — or check back soon, because new post dey come as employer and landlord dey add dem. ' + L.scamRule + '\n\n' + clarify
          : 'I searched the live listings and found no ' + (effTerms.some((t) => ['house', 'room', 'apartment', 'studio'].includes(t)) ? 'houses' : 'jobs or houses') + ' matching "' + q + '" right now. Try a wider search — for example just "plumber" or just "Douala" — or check back soon, because new posts appear as employers and landlords add them. ' + L.scamRule + '\n\n' + clarify;
    } else {
      const parts = [lang === 'fr'
        ? 'J’ai trouvé ' + jobs.length + ' emploi(s) et ' + houses.length + ' maison(s) pour « ' + q + ' » dans les annonces en direct.'
        : lang === 'pidgin'
          ? 'I find ' + jobs.length + ' job and ' + houses.length + ' haus for "' + q + '" for di live listing.'
          : 'I found ' + jobs.length + ' job' + (jobs.length === 1 ? '' : 's') + ' and ' + houses.length + ' house' + (houses.length === 1 ? '' : 's') + ' matching "' + q + '" in the live listings.'];
      if (jobs.length) { const p = askPriceSummary(jobs, 'pay_amount'); if (p) parts.push((lang === 'fr' ? 'Ces emplois paient ' : lang === 'pidgin' ? 'Dis work dem dey pay ' : 'The jobs here pay ') + p + (lang === 'fr' ? ' — ce sont les vrais montants des annonces ci-dessous, pas une estimation.' : lang === 'pidgin' ? ' — na di real moni for di listing below, no be guess.' : ' — these are the real amounts on the listings below, not an estimate.')); }
      if (houses.length) { const p = askPriceSummary(houses, 'price_amount'); if (p) parts.push((lang === 'fr' ? 'Ces maisons coûtent ' : lang === 'pidgin' ? 'Dis haus dem cost ' : 'The houses here cost ') + p + (lang === 'fr' ? ' — ce sont les vrais loyers des annonces ci-dessous.' : lang === 'pidgin' ? ' — na di real rent for di listing below.' : ' — these are the real rents on the listings below.')); }
      // Honest city note: a follow-up like "what about in Yaoundé?" may
      // match listings from another city — say so plainly.
      if (city) {
        const inCity = [...jobs, ...houses].some((r) => cityMatches(r, city));
        if (!inCity) parts.push(lang === 'fr' ? 'Note : ces annonces ne sont pas à ' + city + ' — aucune annonce correspondante n’est publiée à ' + city + ' pour le moment.' : lang === 'pidgin' ? 'Note: dis listing no dey for ' + city + ' — no matching post dey for ' + city + ' right now.' : 'Note: these listings are not in ' + city + ' — no matching listings are posted in ' + city + ' right now.');
      }
      parts.push((lang === 'fr' ? 'Touchez une carte ci-dessous pour voir les photos, les conditions et les avis de l’annonceur, puis envoyez-lui un message. ' : lang === 'pidgin' ? 'Tap one card below to see photo, condition and poster review, then message dem from there. ' : 'Tap a card below to see photos, requirements and the poster\'s ratings, then message them from there. ') + L.scamRule);
      answer = parts.join(' ');
    }
    res.json({ answer, intent: 'search', lang, query: q, terms: effTerms, jobs: strip(jobs), houses: strip(houses) });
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
// Sign-up asks for ONLY name, email, password, password again and role
// (2026-12-10, founder: the form asked for too much). No username, no
// phone, no ID card, no city, no 2FA at sign-up — a username is
// auto-generated from the name (below), and the rest is asked for later
// INSIDE the app, as a profile-completion prompt, never at sign-up.
// Phone / city / ID card sent by an old client are ignored, not stored.
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, passwordConfirm, role, language, username } = req.body || {};
  if (!name || !email || !password) return sendError(res, 400, 'Name, email and password are required.');
  if (!['seeker', 'employer', 'landlord'].includes(role)) return sendError(res, 400, 'Pick a role: seeker, employer or landlord.');
  if (passwordConfirm !== undefined && String(passwordConfirm) !== String(password)) return sendError(res, 400, 'The two passwords do not match.');
  if (!strongPassword(password).ok) return sendError(res, 400, STRONG_PASSWORD_MSG);
  // Email must be a real, valid address: proper format, not a
  // disposable domain, AND a domain that can receive mail (MX check —
  // see validateEmailReal above for the honest limit: MX proves the
  // domain, not the exact mailbox — Google gives no public way to
  // check one specific Gmail mailbox without sending mail to it. The
  // only place a code proves the exact mailbox is forgot password.)
  const emailCheck = await validateEmailReal(email);
  if (!emailCheck.ok) return sendError(res, 400, emailCheck.reason === 'format' ? EMAIL_FORMAT_MSG : EMAIL_NOT_REAL_MSG);
  // Username: the sign-up form no longer asks for one. An older client
  // may still send one — honour it if it follows the rules and is free.
  // Otherwise one is auto-generated from the name, so every account can
  // still sign in with a username (or its email) and change it in Profile.
  let normUsername = null;
  if (username !== undefined && String(username).trim() !== '') {
    normUsername = validateUsername(username);
    if (!normUsername) return sendError(res, 400, USERNAME_RULES_MSG);
  }
  if (language !== undefined && !validLang(language)) return sendError(res, 400, 'Language must be en, fr or pidgin.');
  try {
    if (normUsername) {
      const taken = await pool.query('SELECT id FROM users WHERE username = $1', [normUsername]);
      if (taken.rows[0]) return sendError(res, 409, USERNAME_TAKEN_MSG);
    } else {
      normUsername = await generateUsernameFromName(name);
    }
    const hash = await bcrypt.hash(String(password), 10);
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, phone, city, is_owner, has_id_card, id_card_number_hash, id_card_last4, language, username)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [String(name).trim(), String(email).trim().toLowerCase(), hash, role,
       null, null,
       String(email).trim().toLowerCase() === OWNER_EMAIL,
       false, null, null,
       validLang(language) || 'en', normUsername]);
    const user = publicUser(rows[0]);
    // No verification code at sign-up (founder's decision, 2026-12-10):
    // the account is created at once. The email was already checked
    // above (format + MX + disposable list — see validateEmailReal for
    // the honest limit: that check proves the domain, not the exact
    // mailbox). The only 6-digit code in the app lives in forgot
    // password, where it proves the mailbox before a new password is
    // set. After sign-up, the profile-completion nudge inside the app
    // prompts the user to add the rest (phone, city, ID card).
    res.status(201).json({ user, token: signToken(user) });
  } catch (e) {
    if (e.code === '23505') {
      // A race lost to another sign-up, or the pre-check above missed
      // it: name the field that is taken instead of guessing.
      if (/username/i.test(e.constraint || '') || (normUsername && (await pool.query('SELECT id FROM users WHERE username = $1', [normUsername])).rows[0])) {
        return sendError(res, 409, USERNAME_TAKEN_MSG);
      }
      return sendError(res, 409, 'An account with that email already exists. Try logging in.');
    }
    sendError(res, 500, e.message);
  }
});

// Username availability, for the live check while signing up (and
// while picking one in Profile): { available: true/false }. A badly
// formed username is a 400 with the rules, so the form can say why.
app.get('/api/auth/username-available', async (req, res) => {
  const norm = validateUsername((req.query && req.query.username) || '');
  if (!norm) return sendError(res, 400, USERNAME_RULES_MSG);
  try {
    const { rows } = await pool.query('SELECT id FROM users WHERE username = $1', [norm]);
    res.json({ available: !rows[0], username: norm });
  } catch (e) { sendError(res, 500, e.message); }
});

/** Find an account by whatever the user typed in the login box: a
    username, an email, or a phone number. Email wins when the text
    contains '@'; otherwise the username is tried first (usernames
    always start with a letter, so they can never be a phone number),
    then the phone — compared digits-only, so spaces, dashes and a
    leading + do not matter. Returns the user row or null. */
async function findUserByIdentifier(identifier) {
  const raw = String(identifier || '').trim();
  if (!raw) return null;
  // A leading '@' is just how people type a username — strip it
  // first, so '@serge237' is a username, not a broken email.
  const noAt = raw.replace(/^@/, '');
  if (noAt.includes('@')) {
    const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [noAt.toLowerCase()]);
    return rows[0] || null;
  }
  const norm = validateUsername(raw);
  if (norm) {
    const { rows } = await pool.query('SELECT * FROM users WHERE username = $1', [norm]);
    if (rows[0]) return rows[0];
  }
  const digits = noAt.replace(/\D/g, '');
  if (digits.length >= 6) {
    const { rows } = await pool.query('SELECT * FROM users WHERE phone IS NOT NULL');
    const hit = rows.find((u) => String(u.phone || '').replace(/\D/g, '') === digits);
    if (hit) return hit;
  }
  return null;
}

app.post('/api/auth/login', async (req, res) => {
  // `identifier` is the login box: username, email or phone. `email`
  // is kept so older clients still work.
  const { email, identifier, username, password } = req.body || {};
  const idValue = identifier || username || email;
  if (!idValue || !password) return sendError(res, 400, 'Username or email and password are required.');
  // Log-in also checks the email BEFORE the password step: when the
  // login box holds an email address, it must be a real, valid one
  // (strict format + a domain that can receive mail + not a disposable
  // domain). A username or phone is checked as before. Same honest
  // limit as sign-up: this proves the domain, not that one specific
  // Gmail mailbox exists — Google gives no public way to check that
  // without sending mail to it.
  const noAt = String(idValue).trim().replace(/^@/, '');
  if (noAt.includes('@')) {
    const emailCheck = await validateEmailReal(noAt);
    if (!emailCheck.ok) return sendError(res, 400, emailCheck.reason === 'format' ? EMAIL_FORMAT_MSG : EMAIL_NOT_REAL_MSG);
  }
  try {
    const user = await findUserByIdentifier(idValue);
    if (!user || !(await bcrypt.compare(String(password), user.password_hash))) {
      return sendError(res, 401, 'Wrong username, email or password.');
    }
    const pub = publicUser(user);
    if (user.two_factor_enabled) {
      // Password is right, but 2FA is on: do NOT issue a login token yet.
      // The temp token (5 min, purpose '2fa') only lets the user finish
      // the code step — it cannot open the dashboard on its own.
      const tempToken = jwt.sign({ id: user.id, purpose: '2fa' }, JWT_SECRET, { expiresIn: '5m' });
      return res.json({ twoFactorRequired: true, tempToken, user: pub });
    }
    res.json({ user: pub, token: signToken(pub) });
  } catch (e) { sendError(res, 500, e.message); }
});

app.get('/api/auth/me', auth, (req, res) => res.json(publicUser(req.user)));

// --- Two-factor authentication (TOTP authenticator app) -----------------
// Setup returns the secret ONCE so the user can add it to their app;
// enable only works with a correct 6-digit code. Backup codes (8, shown
// once at enable time, stored hashed) let the user back in if the phone
// is lost — each works once.
app.get('/api/auth/2fa/status', auth, (req, res) => {
  res.json({ enabled: !!req.user.two_factor_enabled, hasSecret: !!req.user.two_factor_secret });
});
app.post('/api/auth/2fa/setup', auth, async (req, res) => {
  try {
    if (req.user.two_factor_enabled) return sendError(res, 400, 'Two-factor authentication is already on for this account.');
    const secret = totpSecret();
    await pool.query('UPDATE users SET two_factor_secret = $1 WHERE id = $2', [secret, req.user.id]);
    const label = encodeURIComponent('HomeWork237:' + req.user.email);
    res.json({ secret, otpauthUrl: `otpauth://totp/${label}?secret=${secret}&issuer=HomeWork237` });
  } catch (e) { sendError(res, 500, e.message); }
});
app.post('/api/auth/2fa/enable', auth, async (req, res) => {
  const { code } = req.body || {};
  try {
    if (req.user.two_factor_enabled) return sendError(res, 400, 'Two-factor authentication is already on for this account.');
    if (!req.user.two_factor_secret) return sendError(res, 400, 'Set up two-factor authentication first, then enter the code from your app.');
    if (!verifyTotp(req.user.two_factor_secret, code)) return sendError(res, 400, 'That code is not correct. Check your authenticator app and try again.');
    const codes = makeBackupCodes();
    await pool.query('UPDATE users SET two_factor_enabled = true WHERE id = $1', [req.user.id]);
    await pool.query('DELETE FROM two_factor_backup_codes WHERE user_id = $1', [req.user.id]);
    for (const c of codes) {
      await pool.query('INSERT INTO two_factor_backup_codes (user_id, code_hash) VALUES ($1, $2)', [req.user.id, backupCodeHash(c)]);
    }
    res.json({ enabled: true, backupCodes: codes });
  } catch (e) { sendError(res, 500, e.message); }
});
app.post('/api/auth/2fa/disable', auth, async (req, res) => {
  const { password, code } = req.body || {};
  try {
    if (!req.user.two_factor_enabled) return sendError(res, 400, 'Two-factor authentication is not on for this account.');
    if (!password || !(await bcrypt.compare(String(password), req.user.password_hash))) {
      return sendError(res, 401, 'Wrong password.');
    }
    const okCode = verifyTotp(req.user.two_factor_secret, code) || await consumeBackupCode(req.user.id, code);
    if (!okCode) return sendError(res, 400, 'That code is not correct. Check your authenticator app and try again.');
    await pool.query('UPDATE users SET two_factor_enabled = false, two_factor_secret = NULL WHERE id = $1', [req.user.id]);
    await pool.query('DELETE FROM two_factor_backup_codes WHERE user_id = $1', [req.user.id]);
    res.json({ enabled: false });
  } catch (e) { sendError(res, 500, e.message); }
});
app.post('/api/auth/2fa/verify', async (req, res) => {
  const { tempToken, code } = req.body || {};
  if (!tempToken || !code) return sendError(res, 400, 'Enter the 6-digit code from your authenticator app.');
  try {
    const payload = jwt.verify(tempToken, JWT_SECRET);
    if (payload.purpose !== '2fa') return sendError(res, 401, 'That login step has expired. Log in again.');
    const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [payload.id]);
    const user = rows[0];
    if (!user || !user.two_factor_enabled) return sendError(res, 401, 'That login step has expired. Log in again.');
    const okCode = verifyTotp(user.two_factor_secret, code) || await consumeBackupCode(user.id, code);
    if (!okCode) return sendError(res, 401, 'That code is not correct. Check your authenticator app and try again.');
    const pub = publicUser(user);
    res.json({ user: pub, token: signToken(pub) });
  } catch (_) {
    return sendError(res, 401, 'That login step has expired. Log in again.');
  }
});

// Owner-only recovery: if a user loses their phone AND their backup
// codes, the a young developer can turn 2FA off for them (after checking who they
// are, e.g. on WhatsApp) so they are not locked out for good.
app.post('/api/admin/2fa-reset', auth, requireOwner, async (req, res) => {
  const { userId, email } = req.body || {};
  try {
    let user = null;
    if (userId) user = (await pool.query('SELECT id, email FROM users WHERE id = $1', [userId])).rows[0];
    else if (email) user = (await pool.query('SELECT id, email FROM users WHERE email = $1', [String(email).trim().toLowerCase()])).rows[0];
    if (!user) return sendError(res, 404, 'No account with that email.');
    await pool.query('UPDATE users SET two_factor_enabled = false, two_factor_secret = NULL WHERE id = $1', [user.id]);
    await pool.query('DELETE FROM two_factor_backup_codes WHERE user_id = $1', [user.id]);
    res.json({ ok: true, email: user.email, message: 'Two-factor authentication has been turned off for this account.' });
  } catch (e) { sendError(res, 500, e.message); }
});

// --- Change password / log out everywhere / delete account --------------
app.post('/api/auth/change-password', auth, async (req, res) => {
  const { currentPassword, newPassword, newPasswordConfirm } = req.body || {};
  try {
    if (!currentPassword || !(await bcrypt.compare(String(currentPassword), req.user.password_hash))) {
      return sendError(res, 401, 'Your current password is not correct.');
    }
    if (newPasswordConfirm !== undefined && String(newPasswordConfirm) !== String(newPassword)) {
      return sendError(res, 400, 'The two new passwords do not match.');
    }
    if (!strongPassword(newPassword).ok) return sendError(res, 400, STRONG_PASSWORD_MSG);
    const hash = await bcrypt.hash(String(newPassword), 10);
    // Bumping token_version signs every other device out; a fresh token
    // is returned so this device stays logged in.
    const { rows } = await pool.query(
      'UPDATE users SET password_hash = $1, token_version = COALESCE(token_version, 0) + 1 WHERE id = $2 RETURNING *',
      [hash, req.user.id]);
    res.json({ ok: true, token: signToken(rows[0]), message: 'Password changed.' });
  } catch (e) { sendError(res, 500, e.message); }
});
app.post('/api/auth/logout-all', auth, async (req, res) => {
  try {
    await pool.query('UPDATE users SET token_version = COALESCE(token_version, 0) + 1 WHERE id = $1', [req.user.id]);
    res.json({ ok: true, message: 'Logged out everywhere.' });
  } catch (e) { sendError(res, 500, e.message); }
});
app.delete('/api/auth/account', auth, async (req, res) => {
  const { password, confirmText } = req.body || {};
  try {
    if (isOwner(req.user)) return sendError(res, 403, 'The owner account cannot be deleted.');
    if (!password || !(await bcrypt.compare(String(password), req.user.password_hash))) {
      return sendError(res, 401, 'Wrong password.');
    }
    if (String(confirmText || '').trim().toUpperCase() !== 'DELETE') {
      return sendError(res, 400, 'Type DELETE to confirm that you want to delete your account for good.');
    }
    const uid = req.user.id;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM password_reset_tokens WHERE user_id = $1', [uid]);
      await client.query('DELETE FROM two_factor_backup_codes WHERE user_id = $1', [uid]);
      await client.query('DELETE FROM likes WHERE user_id = $1', [uid]);
      await client.query('DELETE FROM saved_listings WHERE user_id = $1', [uid]);
      await client.query('DELETE FROM saved_searches WHERE user_id = $1', [uid]);
      await client.query('DELETE FROM notifications WHERE user_id = $1', [uid]);
      await client.query('DELETE FROM notification_settings WHERE user_id = $1', [uid]);
      await client.query('DELETE FROM reports WHERE reporter_id = $1', [uid]);
      await client.query('DELETE FROM ratings WHERE rater_id = $1 OR rated_id = $1', [uid]);
      await client.query('DELETE FROM messages WHERE sender_id = $1 OR receiver_id = $1', [uid]);
      await client.query('DELETE FROM applications WHERE seeker_id = $1 OR employer_id = $1', [uid]);
      await client.query('DELETE FROM applications WHERE job_id IN (SELECT id FROM jobs WHERE employer_id = $1)', [uid]);
      await client.query('DELETE FROM jobs WHERE employer_id = $1', [uid]);
      await client.query('DELETE FROM houses WHERE landlord_id = $1', [uid]);
      await client.query('DELETE FROM users WHERE id = $1', [uid]);
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
    // Best-effort photo cleanup; a missing file must never block the delete.
    try { await deletePhoto(req.user.avatar_url); } catch (_) {}
    res.json({ ok: true, message: 'Your account has been deleted.' });
  } catch (e) { sendError(res, 500, e.message); }
});


// --- Google / Facebook sign-in (OAuth 2.0, authorization-code flow) -------
// Env vars (Render -> Environment, never in chat or in git):
//   GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET
//   FACEBOOK_APP_ID / FACEBOOK_APP_SECRET
//   APP_URL - the live site URL. The redirect URI registered in each
//     provider console is {APP_URL}/api/auth/google/callback (and
//     .../facebook/callback). Until a provider is configured, its start
//     endpoint answers 400 "not set up yet" and the sign-up page says so.
// Phone/SMS login is NOT built: it needs a paid SMS provider (Twilio or
// similar) and the a young developer has not chosen one - see PORT_STATUS.md.
// How it works: the browser goes to /api/auth/google?role=seeker, Google
// sends it back with a code, the server swaps the code for the profile,
// finds or creates the account (linked by google_id, or by email), and
// redirects to /#oauth-token=<jwt> - the token travels in the URL hash,
// so it is never sent to the server or written to logs. If the account
// has 2FA on, the redirect carries a 5-minute temp token instead
// (/#oauth-2fa=<temp>) and the client shows the code box.
function oauthBase() {
  return (process.env.APP_URL || '').replace(/\/$/, '') || 'https://homework237.onrender.com';
}
function oauthRole(req) {
  const r = String((req.query && req.query.role) || 'seeker');
  return ['seeker', 'employer', 'landlord'].includes(r) ? r : 'seeker';
}
function oauthNotConfigured(res, provider) {
  return sendError(res, 400, provider + ' sign-in is not set up yet. The owner needs to add the ' + provider + ' app keys in Render first — accounts are email + password for now.');
}
async function findOrCreateSocial(provider, profile, role) {
  const col = provider === 'google' ? 'google_id' : 'facebook_id';
  const pid = String(profile.id);
  let rows = (await pool.query('SELECT * FROM users WHERE ' + col + ' = $1', [pid])).rows;
  if (!rows[0] && profile.email) rows = (await pool.query('SELECT * FROM users WHERE email = $1', [String(profile.email).trim().toLowerCase()])).rows;
  if (rows[0]) {
    const u = rows[0];
    if (!u[col]) await pool.query('UPDATE users SET ' + col + ' = $1 WHERE id = $2', [pid, u.id]);
    if (profile.picture && !u.avatar_url) await pool.query('UPDATE users SET avatar_url = $1 WHERE id = $2', [profile.picture, u.id]);
    return (await pool.query('SELECT * FROM users WHERE id = $1', [u.id])).rows[0];
  }
  if (!profile.email) throw new Error('No email address was shared by ' + provider + '. Please sign up with email + password instead.');
  // Social accounts have no password to type: store a random unusable hash.
  const hash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
  // Give the account a username from the email name when it fits the
  // rules and is free (e.g. amina from amina@example.com) — the user
  // can change it in Profile, and one is suggested, never forced.
  let socialUsername = null;
  const guess = String(profile.email.split('@')[0] || '').toLowerCase().replace(/[^a-z0-9_]/g, '');
  if (validateUsername(guess)) {
    const taken = await pool.query('SELECT id FROM users WHERE username = $1', [guess]);
    if (!taken.rows[0]) socialUsername = guess;
  }
  const ins = await pool.query(
    `INSERT INTO users (name, email, password_hash, role, avatar_url, ${col}, username)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [String(profile.name || 'HomeWork237 user').trim(), String(profile.email).trim().toLowerCase(), hash, role, profile.picture || null, pid, socialUsername]);
  return ins.rows[0];
}
function oauthFinish(res, user) {
  const pub = publicUser(user);
  if (user.two_factor_enabled) {
    const tempToken = jwt.sign({ id: user.id, purpose: '2fa' }, JWT_SECRET, { expiresIn: '5m' });
    return res.redirect(oauthBase() + '/#oauth-2fa=' + tempToken);
  }
  return res.redirect(oauthBase() + '/#oauth-token=' + signToken(pub));
}
function oauthFail(res, message) {
  return res.redirect(oauthBase() + '/#oauth-error=' + encodeURIComponent(message));
}
app.get('/api/auth/google', (req, res) => {
  if (!process.env.GOOGLE_OAUTH_CLIENT_ID) return oauthNotConfigured(res, 'Google');
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_OAUTH_CLIENT_ID,
    redirect_uri: oauthBase() + '/api/auth/google/callback',
    response_type: 'code', scope: 'openid email profile',
    access_type: 'offline', prompt: 'select_account',
    state: oauthRole(req),
  });
  res.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + q.toString());
});
app.get('/api/auth/google/callback', async (req, res) => {
  if (req.query.error) return oauthFail(res, 'Google sign-in was cancelled.');
  const { code, state } = req.query || {};
  if (!code) return oauthFail(res, 'Google did not return a code.');
  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code), client_id: process.env.GOOGLE_OAUTH_CLIENT_ID,
        client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET || '',
        redirect_uri: oauthBase() + '/api/auth/google/callback', grant_type: 'authorization_code',
      }),
    });
    const tok = await tokenRes.json();
    if (!tok.access_token) throw new Error('Google would not swap the code for a token.');
    const meRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: 'Bearer ' + tok.access_token } });
    const me = await meRes.json();
    if (!me.sub) throw new Error('Google would not share your profile.');
    const user = await findOrCreateSocial('google', { id: me.sub, email: me.email, name: me.name, picture: me.picture }, oauthRole({ query: { role: state } }));
    return oauthFinish(res, user);
  } catch (e) { return oauthFail(res, 'Google sign-in failed: ' + e.message); }
});
app.get('/api/auth/facebook', (req, res) => {
  if (!process.env.FACEBOOK_APP_ID) return oauthNotConfigured(res, 'Facebook');
  const q = new URLSearchParams({
    client_id: process.env.FACEBOOK_APP_ID,
    redirect_uri: oauthBase() + '/api/auth/facebook/callback',
    response_type: 'code', scope: 'email,public_profile',
    state: oauthRole(req),
  });
  res.redirect('https://www.facebook.com/v27.0/dialog/oauth?' + q.toString());
});
app.get('/api/auth/facebook/callback', async (req, res) => {
  if (req.query.error) return oauthFail(res, 'Facebook sign-in was cancelled.');
  const { code, state } = req.query || {};
  if (!code) return oauthFail(res, 'Facebook did not return a code.');
  try {
    const tokRes = await fetch('https://graph.facebook.com/v27.0/oauth/access_token?' + new URLSearchParams({
      client_id: process.env.FACEBOOK_APP_ID, redirect_uri: oauthBase() + '/api/auth/facebook/callback',
      client_secret: process.env.FACEBOOK_APP_SECRET || '', code: String(code),
    }).toString());
    const tok = await tokRes.json();
    if (!tok.access_token) throw new Error('Facebook would not swap the code for a token.');
    const meRes = await fetch('https://graph.facebook.com/v27.0/me?fields=id,name,email,picture.type(large)&access_token=' + encodeURIComponent(tok.access_token));
    const me = await meRes.json();
    if (!me.id) throw new Error('Facebook would not share your profile.');
    const user = await findOrCreateSocial('facebook', { id: me.id, email: me.email, name: me.name, picture: me.picture && me.picture.data && me.picture.data.url }, oauthRole({ query: { role: state } }));
    return oauthFinish(res, user);
  } catch (e) { return oauthFail(res, 'Facebook sign-in failed: ' + e.message); }
});

// --- Forgot password -------------------------------------------------------
// One-time reset tokens: random, SHA-256 hashed in the database, expire
// after 1 hour, single-use (deleted after use). The response NEVER reveals
// whether the email has an account — the same message either way.
// EMAIL DELIVERY: Gmail SMTP via Nodemailer, free, no domain needed.
// Env vars (Render -> Environment, never in chat or in git):
//   GMAIL_USER - the Gmail address to send from (the owner email)
//   GMAIL_APP_PASSWORD - a 16-character Gmail App Password (NOT the Gmail
//     password; needs 2-Step Verification on first). The owner creates it
//     in Google Account -> Security -> App passwords.
//   APP_URL - the site URL, e.g. https://homework237.onrender.com
// Until those are set, emailConfigured() is false and no email is sent:
// the owner admin still sees pending requests in GET /api/admin/overview
// and can create a reset link (POST /api/admin/reset-link, owner only)
// and send it directly (e.g. WhatsApp). When a domain is bought later,
// swap this for Resend (RESEND_API_KEY) - same sendResetEmail shape.
let mailTransporter = null;
// Last mail "sent" in test mode only — so e2e tests can read a
// verification code out of the message body. Never set in production.
let lastTestMail = null;
function emailConfigured() {
  // MAIL_TRANSPORT=stream is the test mode: mail is captured in
  // memory instead of going to Gmail, and no real credentials exist.
  return !!(process.env.MAIL_TRANSPORT === 'stream' || (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD));
}
function mailer() {
  if (!emailConfigured()) return null;
  if (!mailTransporter) {
    if (process.env.MAIL_TRANSPORT === 'stream') {
      mailTransporter = nodemailer.createTransport({
        streamTransport: true, newline: 'unix', buffer: true,
      });
      const realSend = mailTransporter.sendMail.bind(mailTransporter);
      mailTransporter.sendMail = async (opts) => {
        const info = await realSend(opts);
        lastTestMail = { to: opts.to, subject: opts.subject, text: opts.text, html: opts.html, date: new Date().toISOString() };
        return info;
      };
    } else {
      mailTransporter = nodemailer.createTransport({
        host: 'smtp.gmail.com', port: 587, secure: false,
        auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
      });
    }
  }
  return mailTransporter;
}
// Test-only: read the last mail the stream transport captured. Only
// exists when MAIL_TRANSPORT=stream — Render never sets that flag.
app.get('/api/__test__/last-email', (req, res) => {
  if (process.env.MAIL_TRANSPORT !== 'stream') return sendError(res, 404, 'Not found.');
  if (!lastTestMail) return res.json({ sent: false });
  res.json({ sent: true, ...lastTestMail });
});
async function sendResetEmail(to, token) {
  const transport = mailer();
  if (!transport) return false;
  const base = (process.env.APP_URL || '').replace(/\/$/, '') || 'https://homework237.onrender.com';
  const link = base + '/?reset=' + token;
  await transport.sendMail({
    from: process.env.EMAIL_FROM || ('HomeWork237 <' + process.env.GMAIL_USER + '>'),
    to,
    subject: 'Reset your HomeWork237 password',
    text: 'Hello,\n\nSomeone asked to reset the password for this HomeWork237 account.\n\nReset your password here (works once, expires in 1 hour):\n' + link + '\n\nIf you did not ask for this, just ignore this email - your password will not change.\n\n- HomeWork237',
    html: '<p>Hello,</p><p>Someone asked to reset the password for this HomeWork237 account.</p><p><a href="' + link + '">Reset your password</a> (works once, expires in 1 hour).</p><p>If you did not ask for this, just ignore this email - your password will not change.</p><p>- HomeWork237</p>',
  });
  return true;
}
function resetTokenHash(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

// --- Forgot password: 6-digit code (2026-12-10) -------------------------
// This is the ONLY place a verification code exists in the app —
// founder's decision: NO code at sign-up or log-in (sign-up stays
// Name + Email + Password x2 + Role). When someone forgets their
// password they ask for a code, the site sends a 6-digit code to
// their email, they enter it, then they set a new password.
// The honest limit, stated plainly: format + MX + the disposable
// list (used at sign-up and log-in) catch invented DOMAINS, but they
// CANNOT catch an invented NAME on a real domain (asdfghjkl12345@
// gmail.com passes MX — Google gives no public way to check whether
// a specific Gmail mailbox exists without sending mail to it). Only
// this code proves the exact mailbox exists, because it is sent to
// it. It only runs when email sending is configured (Gmail App
// Password in Render, /health emailConfigured: true); until then no
// code is sent and none is faked — the user is told plainly that the
// code could not be sent, and the owner can still share a one-time
// reset link from the admin (POST /api/admin/reset-link).
//
// Code rules: 6 digits, only the SHA-256 hash is stored (never the
// code itself, never in logs), expires after 10 minutes, single-use,
// max 5 wrong attempts per code. Resends: at least 60 seconds
// between codes, max 5 codes per hour per account. All four knobs
// are env-overridable so tests can use short values.
function resetCodeConfig() {
  const n = (key, dflt) => {
    const v = Number(process.env[key]);
    return Number.isFinite(v) && v > 0 ? v : dflt;
  };
  return {
    expirySeconds: n('EMAIL_CODE_EXPIRY_SECONDS', 600),
    resendSeconds: n('EMAIL_CODE_RESEND_SECONDS', 60),
    maxPerHour: n('EMAIL_CODE_MAX_PER_HOUR', 5),
    maxAttempts: n('EMAIL_CODE_MAX_ATTEMPTS', 5),
  };
}
function newResetCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}
function resetCodeHash(code) {
  return crypto.createHash('sha256').update(String(code)).digest('hex');
}
async function sendPasswordResetCode(to, code) {
  const transport = mailer();
  if (!transport) return false;
  await transport.sendMail({
    from: process.env.EMAIL_FROM || ('HomeWork237 <' + process.env.GMAIL_USER + '>'),
    to,
    subject: 'Your HomeWork237 password reset code',
    text: 'Hello,\n\nYour HomeWork237 password reset code is: ' + code + '\n\nEnter it in the app to set a new password. It expires in 10 minutes and works only once.\n\nNever share this code with anyone. If you did not ask to reset your password, just ignore this email - your password will not change.\n\n- HomeWork237',
    html: '<p>Hello,</p><p>Your HomeWork237 password reset code is: <strong>' + code + '</strong></p><p>Enter it in the app to set a new password. It expires in 10 minutes and works only once.</p><p>Never share this code with anyone. If you did not ask to reset your password, just ignore this email - your password will not change.</p><p>- HomeWork237</p>',
  });
  return true;
}
app.post('/api/auth/forgot-password', async (req, res) => {
  // The box takes an email OR a username — the code still goes to the
  // account's email, so nobody has to type their email here.
  const idValue = String((req.body && (req.body.email || req.body.identifier || req.body.username)) || '').trim();
  const cfg = resetCodeConfig();
  const neutralSent = 'If an account exists for that email or username, a 6-digit code has been sent to that email. It expires in 10 minutes.';
  const neutralNotConfigured = 'We could not send the code — email sending is not set up yet. Ask the site owner for your reset link.';
  if (!idValue) return res.json({ message: emailConfigured() ? neutralSent : neutralNotConfigured });
  try {
    const user = await findUserByIdentifier(idValue);
    // Nobody exists for this: stay neutral, reveal nothing.
    if (!user) return res.json({ message: emailConfigured() ? neutralSent : neutralNotConfigured });
    // Email sending is off: say so plainly, send nothing, create no
    // code and never bypass it. The owner admin creates a one-time
    // reset link for the user instead (see /api/admin/reset-link).
    if (!emailConfigured()) return res.json({ message: neutralNotConfigured });
    // Resend rate limits, per account, counted on ALL codes sent in
    // the last hour (used and expired ones included — a spent code
    // must not reset the count): at least resendSeconds since the
    // last code, and at most maxPerHour codes in a rolling hour.
    // A 429 here is the honest answer — the user asked too soon and
    // must wait.
    const { rows: recent } = await pool.query(
      "SELECT created_at FROM password_reset_codes WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1",
      [user.id]);
    const last = recent[0];
    const now = Date.now();
    if (last) {
      const waitLeft = Math.ceil(cfg.resendSeconds - (now - new Date(last.created_at).getTime()) / 1000);
      if (waitLeft > 0) return sendError(res, 429, 'Please wait ' + waitLeft + ' second' + (waitLeft === 1 ? '' : 's') + ' before asking for a new code.');
      const { rows: hourRows } = await pool.query(
        "SELECT COUNT(*)::int AS n FROM password_reset_codes WHERE user_id = $1 AND created_at > now() - interval '1 hour'",
        [user.id]);
      if (hourRows[0].n >= cfg.maxPerHour) {
        return sendError(res, 429, 'Too many codes sent to this account in the last hour. Try again later.');
      }
    }
    const code = newResetCode();
    let sent = false;
    try { sent = await sendPasswordResetCode(user.email, code); } catch (e) { console.error('reset code email failed:', e.message); }
    if (!sent) return res.json({ message: neutralNotConfigured });
    // Clean up only history older than an hour: the hourly cap counts
    // every code sent in the last hour, so recent rows must stay.
    await pool.query("DELETE FROM password_reset_codes WHERE user_id = $1 AND created_at < now() - interval '1 hour'", [user.id]);
    await pool.query(
      "INSERT INTO password_reset_codes (user_id, code_hash, expires_at) VALUES ($1, $2, now() + ($3 || ' seconds')::interval)",
      [user.id, resetCodeHash(code), String(cfg.expirySeconds)]);
    res.json({ message: neutralSent });
  } catch (e) { sendError(res, 500, e.message); }
});
// Reset with the 6-digit code (the forgot-password flow). The old
// token route below stays for the owner-shared reset links only.
app.post('/api/auth/reset-password-with-code', async (req, res) => {
  const cfg = resetCodeConfig();
  const identifier = String((req.body && (req.body.identifier || req.body.email || req.body.username)) || '').trim();
  const code = String((req.body && req.body.code) || '').trim();
  const password = String((req.body && (req.body.password || req.body.newPassword)) || '');
  const passwordConfirm = (req.body && req.body.passwordConfirm !== undefined) ? String(req.body.passwordConfirm) : password;
  if (!identifier || !/^\d{6}$/.test(code)) return sendError(res, 400, 'Enter the 6-digit code sent to your email.');
  if (password !== passwordConfirm) return sendError(res, 400, 'The two passwords do not match.');
  if (!strongPassword(password).ok) return sendError(res, 400, STRONG_PASSWORD_MSG);
  try {
    const user = await findUserByIdentifier(identifier);
    // Same generic message whether the account, the code or the expiry
    // is the problem — nothing about the account is revealed.
    const bad = () => sendError(res, 400, 'That code is not correct or has expired. Ask for a new code.');
    if (!user) return bad();
    const { rows } = await pool.query(
      "SELECT * FROM password_reset_codes WHERE user_id = $1 AND used_at IS NULL AND expires_at > now() ORDER BY created_at DESC LIMIT 1",
      [user.id]);
    const row = rows[0];
    if (!row) return bad();
    if ((row.attempts || 0) >= cfg.maxAttempts) return sendError(res, 400, 'Too many wrong attempts. Ask for a new code.');
    if (resetCodeHash(code) !== row.code_hash) {
      await pool.query("UPDATE password_reset_codes SET attempts = COALESCE(attempts, 0) + 1 WHERE id = $1", [row.id]);
      if ((row.attempts || 0) + 1 >= cfg.maxAttempts) return sendError(res, 400, 'Too many wrong attempts. Ask for a new code.');
      return bad();
    }
    const hash = await bcrypt.hash(password, 10);
    await pool.query('UPDATE users SET password_hash = $1, token_version = COALESCE(token_version, 0) + 1 WHERE id = $2', [hash, user.id]);
    await pool.query("UPDATE password_reset_codes SET used_at = now() WHERE id = $1", [row.id]);
    await pool.query("DELETE FROM password_reset_tokens WHERE user_id = $1", [user.id]);
    res.json({ ok: true, message: 'Password changed — log in with your new password.' });
  } catch (e) { sendError(res, 500, e.message); }
});
app.post('/api/auth/reset-password', async (req, res) => {
  const token = String((req.body && req.body.token) || '').trim();
  const password = String((req.body && (req.body.password || req.body.newPassword)) || '');
  if (!token || !strongPassword(password).ok) return sendError(res, 400, 'This reset link is invalid or has expired. ' + STRONG_PASSWORD_MSG);
  try {
    const { rows } = await pool.query(
      "SELECT * FROM password_reset_tokens WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()",
      [resetTokenHash(token)]);
    const row = rows[0];
    if (!row) return sendError(res, 400, 'This reset link is invalid or has expired. Ask for a new one.');
    const hash = await bcrypt.hash(password, 10);
    await pool.query('UPDATE users SET password_hash = $1, token_version = COALESCE(token_version, 0) + 1 WHERE id = $2', [hash, row.user_id]);
    await pool.query('DELETE FROM password_reset_tokens WHERE user_id = $1', [row.user_id]);
    res.json({ ok: true, message: 'Your password has been changed. Log in with your new password.' });
  } catch (e) { sendError(res, 500, e.message); }
});
// Owner-only interim path: create a fresh reset link for a user and show
// it to the owner (who sends it to the user directly). The raw token is
// only ever shown here, to the owner, once.
app.post('/api/admin/reset-link', auth, requireOwner, async (req, res) => {
  const { userId, email, username } = req.body || {};
  try {
    let user = null;
    if (userId) user = (await pool.query('SELECT id, email FROM users WHERE id = $1', [userId])).rows[0];
    else if (email) user = (await pool.query('SELECT id, email FROM users WHERE email = $1', [String(email).trim().toLowerCase()])).rows[0];
    else if (username) user = (await findUserByIdentifier(username)) || null;
    if (!user) return sendError(res, 404, 'No account with that email.');
    const token = crypto.randomBytes(32).toString('hex');
    await pool.query("DELETE FROM password_reset_tokens WHERE user_id = $1 AND (expires_at < now() OR used_at IS NOT NULL)", [user.id]);
    await pool.query(
      "INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '1 hour')",
      [user.id, resetTokenHash(token)]);
    res.json({ email: user.email, resetLink: '/?reset=' + token, expiresIn: '1 hour' });
  } catch (e) { sendError(res, 500, e.message); }
});

app.patch('/api/profile', auth, upload.fields([{ name: 'avatar', maxCount: 1 }, { name: 'banner', maxCount: 1 }]), async (req, res) => {
  const { name, phone, city, bio, skills, hasIdCard, has_id_card, removeAvatar, removeBanner, idCardNumber, id_card_number, language, username } = req.body || {};
  if (language !== undefined && !validLang(language)) return sendError(res, 400, 'Language must be en, fr or pidgin.');
  // Username: pick one here (or change it) — this is how accounts
  // created before usernames existed get one, so they can sign in
  // with it next time. Same rules as sign-up; a taken name is a 409
  // that names the username. An empty value leaves the current
  // username alone (it can never be wiped by accident).
  let newUsername = null; // null = leave unchanged
  if (username !== undefined && String(username).trim() !== '') {
    newUsername = validateUsername(username);
    if (!newUsername) return sendError(res, 400, USERNAME_RULES_MSG);
  }
  try {
    // Taken-name check lives inside the try: a database error here is
    // a 500, never an unhandled rejection.
    if (newUsername) {
      const taken = await pool.query('SELECT id FROM users WHERE username = $1 AND id <> $2', [newUsername, req.user.id]);
      if (taken.rows[0]) return sendError(res, 409, USERNAME_TAKEN_MSG);
    }
    const files = req.files || {};
    const avatarFile = files.avatar && files.avatar[0];
    const bannerFile = files.banner && files.banner[0];
    let avatarUrl;
    if (removeAvatar === 'true' || removeAvatar === true) {
      await deletePhoto(req.user.avatar_url);
      avatarUrl = null;
    }
    if (avatarFile) {
      // Upload the new photo FIRST; only delete the old one once the new
      // one is safely stored, so a failed upload never loses the photo.
      const newUrl = await processPhoto(avatarFile); // gallery photo, stored like listing photos
      await deletePhoto(req.user.avatar_url);
      avatarUrl = newUrl;
    }
    // Profile banner (cover photo): same storage as the avatar, same
    // upload-first-then-delete-old rule.
    let bannerUrl;
    if (removeBanner === 'true' || removeBanner === true) {
      await deletePhoto(req.user.banner_url);
      bannerUrl = null;
    }
    if (bannerFile) {
      const newBannerUrl = await processPhoto(bannerFile);
      await deletePhoto(req.user.banner_url);
      bannerUrl = newBannerUrl;
    }
    const idCard = hasIdCard !== undefined ? hasIdCard : has_id_card;
    // ID-card number: hashed, never stored or returned in plain text.
    // Saving one marks the user ID-verified (badge = "ID number provided",
    // not a government-register check).
    const idNum = hashIdCardNumber(idCardNumber || id_card_number);
    if ((idCardNumber || id_card_number) && !idNum) return sendError(res, 400, 'That does not look like an ID card number. ' + ID_CARD_FORMAT_HINT);
    const verified = idNum ? true : (idCard === 'true' || idCard === true ? true : (idCard === 'false' || idCard === false ? false : null));
    // avatar_url = $9 directly (NOT COALESCE): $9 is null when the photo
    // was removed, and COALESCE would swallow that null and keep the old
    // URL — pointing at a file that was just deleted. $9 already holds
    // the current URL when nothing changed, so setting it is safe.
    // banner_url = $10 works the same way.
    const { rows } = await pool.query(
      `UPDATE users SET name = COALESCE($1, name), phone = COALESCE($2, phone),
       city = COALESCE($3, city), bio = COALESCE($4, bio),
       skills = COALESCE($5, skills),
       has_id_card = COALESCE($6, has_id_card),
       id_card_number_hash = COALESCE($7, id_card_number_hash),
       id_card_last4 = COALESCE($8, id_card_last4),
       avatar_url = $9,
       banner_url = $10,
       language = COALESCE($11, language),
       username = COALESCE($12, username)
       WHERE id = $13 RETURNING *`,
      [name ? String(name).trim() : null, phone ? String(phone).trim() : null,
       city ? String(city).trim() : null, bio ? String(bio).trim() : null,
       skills !== undefined ? String(skills).trim() : null,
       verified,
       idNum ? idNum.hash : null, idNum ? idNum.last4 : null,
       avatarUrl === undefined ? req.user.avatar_url : avatarUrl,
       bannerUrl === undefined ? req.user.banner_url : bannerUrl,
       language !== undefined ? language : null, newUsername, req.user.id]);
    res.json(publicUser(rows[0]));
  } catch (e) {
    // A photo-service failure (e.g. the Supabase service key in Render is
    // wrong) must say so in plain words, not fail silently and never with
    // the raw server error.
    if (e && e.photoError) return sendUploadError(res, e);
    sendError(res, 500, e.message);
  }
});

app.get('/api/profile/:id', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [req.params.id]);
    const user = rows[0];
    if (!user) return sendError(res, 404, 'Profile not found.');
    const [jc, hc, r, ac] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS n FROM jobs WHERE employer_id = $1', [user.id]),
      pool.query('SELECT COUNT(*)::int AS n FROM houses WHERE landlord_id = $1', [user.id]),
      pool.query('SELECT COALESCE(AVG(stars),0)::float AS avg, COUNT(*)::int AS n FROM ratings WHERE rated_id = $1', [user.id]),
      // Applications sent (seeker) or received on their jobs (employer /
      // landlord) — a real count for the profile stats row, never invented.
      pool.query(`SELECT COUNT(*)::int AS n FROM applications a LEFT JOIN jobs j ON j.id = a.job_id WHERE a.seeker_id = $1 OR j.employer_id = $1`, [user.id]),
    ]);
    const reviews = await pool.query(
      `SELECT r.stars, r.comment, r.created_at, u.name AS rater_name, j.title AS job_title
       FROM ratings r JOIN users u ON u.id = r.rater_id
       LEFT JOIN applications a ON a.id = r.application_id
       LEFT JOIN jobs j ON j.id = a.job_id
       WHERE r.rated_id = $1 ORDER BY r.created_at DESC LIMIT 20`, [user.id]);
    // Their listings, for the creator-style profile grid: newest first,
    // available first, full rows (so tapping a tile opens the real
    // detail) with coordinates stripped, like every public listing.
    const postedJobs = (await pool.query(
      "SELECT j.*, u.name AS employer_name, u.city AS employer_city FROM jobs j JOIN users u ON u.id = j.employer_id WHERE j.employer_id = $1 ORDER BY (j.status = 'taken'), j.created_at DESC LIMIT 12", [user.id])).rows
      .map((r) => ({ ...publicListing(r, null), type: 'job', poster_has_id_card: !!user.has_id_card }));
    const postedHouses = (await pool.query(
      "SELECT h.*, u.name AS landlord_name, u.city AS landlord_city FROM houses h JOIN users u ON u.id = h.landlord_id WHERE h.landlord_id = $1 ORDER BY (h.status = 'taken'), h.created_at DESC LIMIT 12", [user.id])).rows
      .map((r) => ({ ...publicListing(r, null), type: 'house', poster_has_id_card: !!user.has_id_card }));
    const listings = [...postedJobs, ...postedHouses].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    res.json({
      id: user.id, name: user.name, username: user.username || null, role: user.role, city: user.city, bio: user.bio,
      // Contact details are public on the profile, by the founder's
      // decision (2026-12-10): phone and email are shown to everybody
      // visiting the profile, so people can reach each other. The ID
      // card number itself is never returned — only has_id_card.
      email: user.email, phone: user.phone || null,
      avatar_url: user.avatar_url || null, banner_url: user.banner_url || null, skills: user.skills || null,
      has_id_card: !!user.has_id_card,
      created_at: user.created_at, jobs_posted: jc.rows[0].n, houses_posted: hc.rows[0].n,
      applications: ac.rows[0].n,
      rating_avg: Math.round(Number(r.rows[0].avg) * 10) / 10, rating_count: r.rows[0].n, reviews: reviews.rows,
      listings,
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
    // One rating per rater per profile: rating the same person again
    // updates your earlier stars/comment instead of stacking a second
    // one, so the profile average is never inflated by repeat ratings.
    const existing = await pool.query('SELECT * FROM ratings WHERE rater_id = $1 AND rated_id = $2', [req.user.id, ratedId]);
    if (existing.rows.length) {
      const out = await pool.query(
        'UPDATE ratings SET stars = $1, comment = $2, application_id = $3 WHERE id = $4 RETURNING *',
        [s, comment ? String(comment).trim() : null, applicationId, existing.rows[0].id]);
      return res.json(out.rows[0]);
    }
    const out = await pool.query(
      'INSERT INTO ratings (application_id, rater_id, rated_id, stars, comment) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [applicationId, req.user.id, ratedId, s, comment ? String(comment).trim() : null]);
    res.status(201).json(out.rows[0]);
  } catch (e) { sendError(res, 500, e.message); }
});

// --- Likes (social feed) --------------------------------------------------
// Attach like_count + liked (by the viewer, when known) to feed rows.
// Placeholders are built one per id so the query works on real Postgres
// and on the in-memory test database.
async function enrichLikes(items, type, viewerId) {
  if (!items.length) return items;
  const ids = items.map((i) => i.id);
  const inList = (first) => ids.map((_, i) => '$' + (first + i)).join(', ');
  const counts = (await pool.query(
    `SELECT listing_id, COUNT(*)::int AS n FROM likes WHERE listing_type = $1 AND listing_id IN (${inList(2)}) GROUP BY listing_id`,
    [type, ...ids])).rows;
  const map = {};
  counts.forEach((r) => { map[r.listing_id] = r.n; });
  const liked = {};
  if (viewerId) {
    const mine = (await pool.query(
      `SELECT listing_id FROM likes WHERE user_id = $1 AND listing_type = $2 AND listing_id IN (${inList(3)})`,
      [viewerId, type, ...ids])).rows;
    mine.forEach((r) => { liked[r.listing_id] = true; });
  }
  return items.map((i) => ({ ...i, like_count: map[i.id] || 0, liked: !!liked[i.id] }));
}

// Toggle a like on a job or house. One like per user per listing.
app.post('/api/likes/toggle', auth, async (req, res) => {
  const { type, id } = req.body || {};
  if (!['job', 'house'].includes(type) || !id) return sendError(res, 400, 'Choose a job or house to like.');
  try {
    const table = type === 'job' ? 'jobs' : 'houses';
    const found = (await pool.query(`SELECT id FROM ${table} WHERE id = $1`, [id])).rows[0];
    if (!found) return sendError(res, 404, 'Listing not found.');
    const existing = (await pool.query('SELECT 1 FROM likes WHERE user_id = $1 AND listing_type = $2 AND listing_id = $3', [req.user.id, type, id])).rows[0];
    if (existing) await pool.query('DELETE FROM likes WHERE user_id = $1 AND listing_type = $2 AND listing_id = $3', [req.user.id, type, id]);
    else await pool.query('INSERT INTO likes (user_id, listing_type, listing_id) VALUES ($1,$2,$3)', [req.user.id, type, id]);
    const count = (await pool.query('SELECT COUNT(*)::int AS n FROM likes WHERE listing_type = $1 AND listing_id = $2', [type, id])).rows[0].n;
    res.json({ liked: !existing, count });
  } catch (e) { sendError(res, 500, e.message); }
});

// Featured row: the newest jobs and houses, photo-first, for the
// stories-style row at the top of the feed. Newest first, available only.
app.get('/api/featured', maybeAuth, async (req, res) => {
  try {
    const jobs = (await pool.query(
      "SELECT j.*, u.name AS employer_name, u.city AS employer_city, u.has_id_card AS poster_has_id_card FROM jobs j JOIN users u ON u.id = j.employer_id WHERE j.status <> 'taken' ORDER BY j.created_at DESC LIMIT 6")).rows;
    const houses = (await pool.query(
      "SELECT h.*, u.name AS landlord_name, u.city AS landlord_city, u.has_id_card AS poster_has_id_card FROM houses h JOIN users u ON u.id = h.landlord_id WHERE h.status <> 'taken' ORDER BY h.created_at DESC LIMIT 6")).rows;
    res.json({
      jobs: await enrichLikes(jobs.map((r) => publicListing(r, null)), 'job', req.user ? req.user.id : null),
      houses: await enrichLikes(houses.map((r) => publicListing(r, null)), 'house', req.user ? req.user.id : null),
    });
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

// --- Feed paging + "near me" ------------------------------------------------
// Server-side paging: GET /api/jobs and /api/houses accept ?limit=&offset=
// and return { items, total, hasMore }. Coordinates stored with a listing
// are NEVER returned to other users — only a rounded distance_km, and only
// when the viewer shared their own location (?lat=&lng=).
function pageParams(req) {
  const limit = Math.min(Math.max(parseInt(req.query.limit || '0', 10) || 0, 0), 50);
  const offset = Math.max(parseInt(req.query.offset || '0', 10) || 0, 0);
  return { limit, offset };
}
function nearParams(req) {
  const lat = parseFloat(req.query.lat), lng = parseFloat(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371, dLa = (lat2 - lat1) * Math.PI / 180, dLo = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLa / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
// Strip stored coordinates from a public row; attach a rounded distance
// only when the viewer shared a location.
function publicListing(row, near) {
  const { latitude, longitude, ...rest } = row;
  if (near && Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude))) {
    rest.distance_km = Math.round(haversineKm(near.lat, near.lng, Number(latitude), Number(longitude)) * 10) / 10;
  }
  return rest;
}
function pageRows(rows, near, nearCity, limit, offset) {
  let out = rows.slice();
  if (near) {
    out.sort((a, b) => {
      const da = Number.isFinite(Number(a.latitude)) && Number.isFinite(Number(a.longitude)) ? haversineKm(near.lat, near.lng, Number(a.latitude), Number(a.longitude)) : Infinity;
      const db = Number.isFinite(Number(b.latitude)) && Number.isFinite(Number(b.longitude)) ? haversineKm(near.lat, near.lng, Number(b.latitude), Number(b.longitude)) : Infinity;
      return da - db || new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });
  } else if (nearCity) {
    const c = String(nearCity).toLowerCase();
    out.sort((a, b) => ((String(b.city || '').toLowerCase() === c) - (String(a.city || '').toLowerCase() === c)) || new Date(b.created_at || 0) - new Date(a.created_at || 0));
  }
  const total = out.length;
  const page = limit > 0 ? out.slice(offset, offset + limit) : out.slice(offset);
  return { items: page.map((r) => publicListing(r, near)), total, hasMore: limit > 0 ? offset + page.length < total : false };
}
// One page of listings. Normal path: SQL COUNT + LIMIT/OFFSET. When the
// viewer asked for distance/city-first ordering, the rows must be sorted
// before the page is cut, so that path fetches the matches and slices
// them in memory instead.
async function pagedListings({ base, countBase, where, params, orderBy, limit, offset, near, nearCity }) {
  if (near || nearCity) {
    const rows = (await pool.query(base + where + ' ' + orderBy, params)).rows;
    return pageRows(rows, near, nearCity, limit, offset);
  }
  const total = (await pool.query(countBase + where, params)).rows[0].n;
  const lp = params.length;
  const rows = (await pool.query(base + where + ' ' + orderBy + ` LIMIT $${lp + 1} OFFSET $${lp + 2}`, [...params, limit > 0 ? limit : 1000000, offset])).rows;
  return { items: rows.map((r) => publicListing(r, null)), total, hasMore: limit > 0 ? offset + rows.length < total : false };
}
// Optional coordinates from a post form: validated, never trusted blindly.
function listingCoords(b) {
  const lat = b.latitude !== undefined && b.latitude !== '' && b.latitude !== null ? Number(b.latitude) : null;
  const lng = b.longitude !== undefined && b.longitude !== '' && b.longitude !== null ? Number(b.longitude) : null;
  if ((lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) || (lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180))) return { error: 'Location coordinates are not valid.' };
  return { latitude: lat, longitude: lng };
}

app.get('/api/jobs', maybeAuth, async (req, res) => {
  try {
    const { q, mine } = listingSearch(req);
    const { limit, offset } = pageParams(req);
    const near = nearParams(req);
    const nearCity = (req.query.nearCity || '').toString().trim() || null;
    const category = (req.query.category || '').toString().trim() || null;
    const base = 'SELECT j.*, u.name AS employer_name, u.city AS employer_city, u.has_id_card AS poster_has_id_card FROM jobs j JOIN users u ON u.id = j.employer_id';
    const countBase = 'SELECT COUNT(*)::int AS n FROM jobs j JOIN users u ON u.id = j.employer_id';
    let where, params;
    if (mine) {
      const h = req.headers.authorization || '';
      const token = h.startsWith('Bearer ') ? h.slice(7) : null;
      if (!token) return sendError(res, 401, 'Please log in first.');
      const payload = jwt.verify(token, JWT_SECRET);
      const s = searchWhere(q, ['j.title', 'j.description', 'j.location', 'j.city']);
      params = [...s.params, payload.id];
      where = ` WHERE j.employer_id = $${s.params.length + 1}` + (s.clause ? ' AND ' + s.clause : '');
    } else {
      const s = searchWhere(q, ['j.title', 'j.description', 'j.location', 'j.city']);
      params = [...s.params];
      where = " WHERE j.status <> 'taken'" + (s.clause ? ' AND ' + s.clause : '');
    }
    if (category) { where += ` AND j.category ILIKE $${params.length + 1}`; params.push(category); }
    const out = await pagedListings({ base, countBase, where, params, orderBy: 'ORDER BY j.created_at DESC', limit, offset, near, nearCity });
    out.items = await enrichLikes(out.items, 'job', req.user ? req.user.id : null);
    res.json(out);
  } catch (e) { sendError(res, 500, e.message); }
});

app.post('/api/jobs', auth, requireRole('employer'), upload.single('photo'), async (req, res) => {
  const b = listingFields(req.body);
  if (!b.title) return sendError(res, 400, 'Give the job a title.');
  try {
    const coords = listingCoords(b);
    if (coords.error) return sendError(res, 400, coords.error);
    const photoUrl = await processPhoto(req.file);
    const { rows } = await pool.query(
      `INSERT INTO jobs (employer_id, title, description, category, location, city,
        pay_amount, pay_period, requirements, conditions, photo_url,
        company, id_required, clean_record, latitude, longitude)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
      [req.user.id, b.title, b.description || null, b.category || null, b.location || null,
       b.city || null, b.pay_amount ? Number(b.pay_amount) : null, b.pay_period || null,
       b.requirements || null, b.conditions || null, photoUrl,
       b.company || null, b.id_required === 'true' || b.id_required === true,
       b.clean_record === 'true' || b.clean_record === true, coords.latitude, coords.longitude]);
    await notifySeekersInCity(rows[0].city, 'new_job', 'New job in ' + (rows[0].city || 'Cameroon'), rows[0].title, 'job', rows[0].id, req.user.id);
    await notifySavedSearchMatches(rows[0], 'job');
    res.status(201).json(rows[0]);
  } catch (e) { sendUploadError(res, e); }
});

app.patch('/api/jobs/:id', auth, requireRole('employer'), upload.single('photo'), async (req, res) => {
  try {
    const cur = await pool.query('SELECT * FROM jobs WHERE id = $1', [req.params.id]);
    const job = cur.rows[0];
    if (!job) return sendError(res, 404, 'Job not found.');
    if (job.employer_id !== req.user.id && !isOwner(req.user)) return sendError(res, 403, 'You can only edit your own posts.');
    const b = listingFields(req.body);
    const coords = listingCoords(b);
    if (coords.error) return sendError(res, 400, coords.error);
    let photoUrl = job.photo_url;
    if (req.file) {
      // Upload the new photo FIRST; only delete the old one once the new
      // one is safely stored, so a failed upload never loses the photo.
      const newUrl = await processPhoto(req.file);
      await deletePhoto(job.photo_url);
      photoUrl = newUrl;
    } else if (req.body.removePhoto === 'true' || req.body.removePhoto === true) {
      await deletePhoto(job.photo_url);
      photoUrl = null;
    }
    const { rows } = await pool.query(
      `UPDATE jobs SET title = COALESCE($1,title), description = COALESCE($2,description),
       category = COALESCE($3,category), location = COALESCE($4,location), city = COALESCE($5,city),
       pay_amount = COALESCE($6,pay_amount), pay_period = COALESCE($7,pay_period),
       requirements = COALESCE($8,requirements), conditions = COALESCE($9,conditions),
       photo_url = $10, company = COALESCE($11,company),
       id_required = COALESCE($12,id_required), clean_record = COALESCE($13,clean_record),
       latitude = COALESCE($14,latitude), longitude = COALESCE($15,longitude)
       WHERE id = $16 RETURNING *`,
      [b.title || null, b.description || null, b.category || null, b.location || null, b.city || null,
       b.pay_amount ? Number(b.pay_amount) : null, b.pay_period || null, b.requirements || null,
       b.conditions || null, photoUrl, b.company || null,
       b.id_required !== undefined ? (b.id_required === 'true' || b.id_required === true) : null,
       b.clean_record !== undefined ? (b.clean_record === 'true' || b.clean_record === true) : null,
       coords.latitude, coords.longitude,
       req.params.id]);
    res.json(rows[0]);
  } catch (e) { sendUploadError(res, e); }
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
app.get('/api/houses', maybeAuth, async (req, res) => {
  try {
    const { q, mine } = listingSearch(req);
    const { limit, offset } = pageParams(req);
    const near = nearParams(req);
    const nearCity = (req.query.nearCity || '').toString().trim() || null;
    const category = (req.query.category || '').toString().trim() || null;
    const base = 'SELECT h.*, u.name AS landlord_name, u.city AS landlord_city, u.has_id_card AS poster_has_id_card FROM houses h JOIN users u ON u.id = h.landlord_id';
    const countBase = 'SELECT COUNT(*)::int AS n FROM houses h JOIN users u ON u.id = h.landlord_id';
    let where, params;
    if (mine) {
      const h = req.headers.authorization || '';
      const token = h.startsWith('Bearer ') ? h.slice(7) : null;
      if (!token) return sendError(res, 401, 'Please log in first.');
      const payload = jwt.verify(token, JWT_SECRET);
      const s = searchWhere(q, ['h.title', 'h.description', 'h.location', 'h.city']);
      params = [...s.params, payload.id];
      where = ` WHERE h.landlord_id = $${s.params.length + 1}` + (s.clause ? ' AND ' + s.clause : '');
    } else {
      const s = searchWhere(q, ['h.title', 'h.description', 'h.location', 'h.city']);
      params = [...s.params];
      where = " WHERE h.status <> 'taken'" + (s.clause ? ' AND ' + s.clause : '');
    }
    if (category) { where += ` AND h.house_type ILIKE $${params.length + 1}`; params.push(category); }
    const out = await pagedListings({ base, countBase, where, params, orderBy: 'ORDER BY h.created_at DESC', limit, offset, near, nearCity });
    out.items = await enrichLikes(out.items, 'house', req.user ? req.user.id : null);
    res.json(out);
  } catch (e) { sendError(res, 500, e.message); }
});

// --- Popular tabs ----------------------------------------------------------
// Real counts from the database only: the most-posted job categories and
// house types. A tab only exists when at least one listing uses it —
// nothing is invented.
app.get('/api/popular', async (_req, res) => {
  try {
    const [j, h] = await Promise.all([
      pool.query("SELECT category, COUNT(*)::int AS count FROM jobs WHERE status <> 'taken' GROUP BY category ORDER BY count DESC, category ASC LIMIT 8"),
      pool.query("SELECT house_type, COUNT(*)::int AS count FROM houses WHERE status <> 'taken' GROUP BY house_type ORDER BY count DESC, house_type ASC LIMIT 8"),
    ]);
    // Normalise missing/blank labels to "Other" in JS (not SQL, so the
    // query works on real Postgres and on the in-memory test database).
    const norm = (rows, key) => {
      const out = {};
      for (const r of rows) {
        const name = String(r[key] || '').trim() || 'Other';
        out[name] = (out[name] || 0) + (r.count || 0);
      }
      return Object.entries(out).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    };
    res.json({ jobs: norm(j.rows, 'category'), houses: norm(h.rows, 'house_type') });
  } catch (e) { sendError(res, 500, e.message); }
});

app.post('/api/houses', auth, requireRole('landlord'), upload.single('photo'), async (req, res) => {
  const b = listingFields(req.body);
  if (!b.title) return sendError(res, 400, 'Give the house a title.');
  try {
    const coords = listingCoords(b);
    if (coords.error) return sendError(res, 400, coords.error);
    const photoUrl = await processPhoto(req.file);
    const { rows } = await pool.query(
      `INSERT INTO houses (landlord_id, title, description, location, city,
        price_amount, price_period, rooms, conditions, requirements, photo_url, house_type, latitude, longitude)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [req.user.id, b.title, b.description || null, b.location || null, b.city || null,
       b.price_amount ? Number(b.price_amount) : null, b.price_period || 'month',
       b.rooms ? Number(b.rooms) : null, b.conditions || null, b.requirements || null, photoUrl,
       b.house_type || b.type || null, coords.latitude, coords.longitude]);
    await notifySeekersInCity(rows[0].city, 'new_house', 'New house in ' + (rows[0].city || 'Cameroon'), rows[0].title, 'house', rows[0].id, req.user.id);
    await notifySavedSearchMatches(rows[0], 'house');
    res.status(201).json(rows[0]);
  } catch (e) { sendUploadError(res, e); }
});

app.patch('/api/houses/:id', auth, requireRole('landlord'), upload.single('photo'), async (req, res) => {
  try {
    const cur = await pool.query('SELECT * FROM houses WHERE id = $1', [req.params.id]);
    const house = cur.rows[0];
    if (!house) return sendError(res, 404, 'House not found.');
    if (house.landlord_id !== req.user.id && !isOwner(req.user)) return sendError(res, 403, 'You can only edit your own posts.');
    const b = listingFields(req.body);
    const coords = listingCoords(b);
    if (coords.error) return sendError(res, 400, coords.error);
    let photoUrl = house.photo_url;
    if (req.file) {
      // Upload the new photo FIRST; only delete the old one once the new
      // one is safely stored, so a failed upload never loses the photo.
      const newUrl = await processPhoto(req.file);
      await deletePhoto(house.photo_url);
      photoUrl = newUrl;
    } else if (req.body.removePhoto === 'true' || req.body.removePhoto === true) {
      await deletePhoto(house.photo_url);
      photoUrl = null;
    }
    const { rows } = await pool.query(
      `UPDATE houses SET title = COALESCE($1,title), description = COALESCE($2,description),
       location = COALESCE($3,location), city = COALESCE($4,city),
       price_amount = COALESCE($5,price_amount), price_period = COALESCE($6,price_period),
       rooms = COALESCE($7,rooms), conditions = COALESCE($8,conditions),
       requirements = COALESCE($9,requirements), photo_url = $10,
       house_type = COALESCE($11,house_type),
       latitude = COALESCE($12,latitude), longitude = COALESCE($13,longitude) WHERE id = $14 RETURNING *`,
      [b.title || null, b.description || null, b.location || null, b.city || null,
       b.price_amount ? Number(b.price_amount) : null, b.price_period || null,
       b.rooms ? Number(b.rooms) : null, b.conditions || null, b.requirements || null,
       photoUrl, b.house_type || b.type || null, coords.latitude, coords.longitude, req.params.id]);
    res.json(rows[0]);
  } catch (e) { sendUploadError(res, e); }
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

// --- Delete a listing (owner admin) -----------------------------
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
    await notify(job.employer_id, 'application', 'New application for ' + job.title, (req.user.name || 'A seeker') + ' applied for your job.', 'job', job.id);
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
    const jobTitle = (await pool.query('SELECT title FROM jobs WHERE id = $1', [appRow.job_id])).rows[0];
    await notify(appRow.seeker_id, 'application_' + status, 'Application ' + status + (jobTitle ? ' — ' + jobTitle.title : ''), status === 'accepted' ? 'Good news — your application was accepted. Message the employer to agree on the start.' : 'Your application was not accepted this time. Keep looking — new jobs appear every day.', 'job', appRow.job_id);
    res.json(rows[0]);
  } catch (e) { sendError(res, 500, e.message); }
});

// Edit the message you wrote in your own application — seeker only, and
// only while the employer has not decided yet (a young developer: an application
// opens like a chat where you can edit what you wrote). The employer
// decides via /status; the message is the only thing the seeker edits.
app.patch('/api/applications/:id', auth, async (req, res) => {
  const message = req.body && req.body.message != null ? String(req.body.message).trim() : '';
  if (!message) return sendError(res, 400, 'Write something in your application first.');
  if (message.length > 2000) return sendError(res, 400, 'Your application message is too long.');
  try {
    const cur = await pool.query('SELECT * FROM applications WHERE id = $1', [req.params.id]);
    const appRow = cur.rows[0];
    if (!appRow) return sendError(res, 404, 'Application not found.');
    if (appRow.seeker_id !== req.user.id && !isOwner(req.user)) return sendError(res, 403, 'You can only edit your own application.');
    if (appRow.status !== 'pending') return sendError(res, 400, 'You can only edit your application while the employer has not decided yet.');
    const { rows } = await pool.query('UPDATE applications SET message = $1 WHERE id = $2 RETURNING *', [message, req.params.id]);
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
         s.avatar_url AS sender_avatar_url, r.avatar_url AS receiver_avatar_url,
         s.has_id_card AS sender_has_id_card, r.has_id_card AS receiver_has_id_card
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
    await notify(receiverId, 'message', 'New message from ' + (req.user.name || 'someone'), String(body).trim().slice(0, 120), listingType || null, listingId || null);
    res.status(201).json(rows[0]);
  } catch (e) { sendError(res, 500, e.message); }
});

// Mark a thread as read: every unread message from that person to me gets
// read_at set, so the sender sees ✓✓ Seen (WhatsApp-style ticks).
app.post('/api/messages/read', auth, async (req, res) => {
  const { otherUserId } = req.body || {};
  if (!otherUserId) return sendError(res, 400, 'Choose whose messages to mark as read.');
  try {
    const out = await pool.query(
      'UPDATE messages SET read_at = now() WHERE receiver_id = $1 AND sender_id = $2 AND read_at IS NULL',
      [req.user.id, otherUserId]);
    res.json({ read: out.rowCount || 0 });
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

// Voice note in Messages: browser MediaRecorder audio, stored like a
// photo (Supabase bucket when configured, ./uploads otherwise), playable
// in the thread. Body is just the label "Voice message".
const voiceUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('audio/')) cb(null, true);
    else cb(new Error('Only audio files can be sent as voice notes.'));
  },
});
app.post('/api/messages/voice', auth, voiceUpload.single('audio'), async (req, res) => {
  const { receiverId, listingType, listingId } = req.body || {};
  if (!receiverId) return sendError(res, 400, 'Choose who to message.');
  if (receiverId === req.user.id) return sendError(res, 400, 'You cannot message yourself.');
  if (!req.file) return sendError(res, 400, 'No voice recording received.');
  try {
    const other = (await pool.query('SELECT id FROM users WHERE id = $1', [receiverId])).rows[0];
    if (!other) return sendError(res, 404, 'That person does not exist.');
    const ext = (req.file.mimetype.split('/')[1] || 'webm').split(';')[0].replace(/[^a-z0-9]/g, '') || 'webm';
    const audioUrl = await storeAudio(req.file.buffer, ext, req.file.mimetype);
    const { rows } = await pool.query(
      `INSERT INTO messages (sender_id, receiver_id, listing_type, listing_id, body, audio_url)
       VALUES ($1,$2,$3,$4,'Voice message',$5) RETURNING *`,
      [req.user.id, receiverId, listingType || null, listingId || null, audioUrl]);
    await notify(receiverId, 'message', 'New voice message from ' + (req.user.name || 'someone'), 'Tap to listen.', listingType || null, listingId || null);
    res.status(201).json(rows[0]);
  } catch (e) { sendUploadError(res, e); }
});

// --- Notifications ---------------------------------------------------------
app.get('/api/notifications', auth, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50', [req.user.id]);
    const unread = (await pool.query('SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND is_read = false', [req.user.id])).rows[0].n;
    res.json({ items: rows, unread });
  } catch (e) { sendError(res, 500, e.message); }
});
app.patch('/api/notifications/:id/read', auth, async (req, res) => {
  try {
    const { rows } = await pool.query('UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2 RETURNING *', [req.params.id, req.user.id]);
    if (!rows[0]) return sendError(res, 404, 'Notification not found.');
    res.json(rows[0]);
  } catch (e) { sendError(res, 500, e.message); }
});
app.post('/api/notifications/read-all', auth, async (req, res) => {
  try {
    await pool.query('UPDATE notifications SET is_read = true WHERE user_id = $1', [req.user.id]);
    res.json({ read: true });
  } catch (e) { sendError(res, 500, e.message); }
});

// --- Notification settings -------------------------------------------------
// One row per user; missing row = every type on, browser alerts off.
// GET returns the row (defaults when none exists yet); PATCH updates
// only the boolean fields sent, so the client can flip one switch.
const NOTIF_SETTING_FIELDS = ['messages', 'new_listings', 'applications', 'saved_searches', 'browser'];
app.get('/api/notification-settings', auth, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM notification_settings WHERE user_id = $1', [req.user.id]);
    res.json(rows[0] || { user_id: req.user.id, messages: true, new_listings: true, applications: true, saved_searches: true, browser: false });
  } catch (e) { sendError(res, 500, e.message); }
});
app.patch('/api/notification-settings', auth, async (req, res) => {
  try {
    const cur = (await pool.query('SELECT * FROM notification_settings WHERE user_id = $1', [req.user.id])).rows[0]
      || { messages: true, new_listings: true, applications: true, saved_searches: true, browser: false };
    const next = { ...cur };
    for (const f of NOTIF_SETTING_FIELDS) {
      if (req.body && typeof req.body[f] === 'boolean') next[f] = req.body[f];
    }
    if (cur.user_id) {
      await pool.query('UPDATE notification_settings SET messages = $2, new_listings = $3, applications = $4, saved_searches = $5, browser = $6 WHERE user_id = $1',
        [req.user.id, next.messages, next.new_listings, next.applications, next.saved_searches, next.browser]);
    } else {
      await pool.query('INSERT INTO notification_settings (user_id, messages, new_listings, applications, saved_searches, browser) VALUES ($1,$2,$3,$4,$5,$6)',
        [req.user.id, next.messages, next.new_listings, next.applications, next.saved_searches, next.browser]);
    }
    res.json({ user_id: req.user.id, messages: next.messages, new_listings: next.new_listings, applications: next.applications, saved_searches: next.saved_searches, browser: next.browser });
  } catch (e) { sendError(res, 500, e.message); }
});

// --- Saved searches / alerts -----------------------------------------------
app.get('/api/saved-searches', auth, async (req, res) => {
  try {
    const saved = (await pool.query('SELECT * FROM saved_searches WHERE user_id = $1 ORDER BY created_at DESC', [req.user.id])).rows;
    const [jobsRes, housesRes] = await Promise.all([
      pool.query("SELECT * FROM jobs WHERE status <> 'taken' ORDER BY created_at DESC LIMIT 100"),
      pool.query("SELECT * FROM houses WHERE status <> 'taken' ORDER BY created_at DESC LIMIT 100"),
    ]);
    const withCounts = saved.map((s) => {
      const terms = askTerms(s.query || '');
      const poolRows = s.listing_type === 'house' ? housesRes.rows : s.listing_type === 'job' ? jobsRes.rows : [...jobsRes.rows, ...housesRes.rows];
      const matches = poolRows.filter((r) => {
        if (s.city && String(r.city || '').toLowerCase() !== String(s.city).toLowerCase()) return false;
        const price = Number(s.listing_type === 'house' || r.price_amount != null ? r.price_amount : r.pay_amount);
        if (s.max_price != null && Number.isFinite(price) && price > Number(s.max_price)) return false;
        return !terms.length || askScore(r, terms) > 0;
      }).length;
      return { ...s, match_count: matches };
    });
    res.json({ items: withCounts });
  } catch (e) { sendError(res, 500, e.message); }
});
app.post('/api/saved-searches', auth, async (req, res) => {
  const { query, city, maxPrice, listingType } = req.body || {};
  if (!query && !city) return sendError(res, 400, 'Save a search with a word or a city.');
  try {
    const { rows } = await pool.query(
      'INSERT INTO saved_searches (user_id, query, city, max_price, listing_type) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [req.user.id, query ? String(query).trim() : null, city ? String(city).trim() : null,
       maxPrice ? Number(maxPrice) : null, ['job', 'house', 'both'].includes(listingType) ? listingType : 'both']);
    res.status(201).json(rows[0]);
  } catch (e) { sendError(res, 500, e.message); }
});
app.delete('/api/saved-searches/:id', auth, async (req, res) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM saved_searches WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    if (!rowCount) return sendError(res, 404, 'Saved search not found.');
    res.json({ deleted: true });
  } catch (e) { sendError(res, 500, e.message); }
});

// --- Reports (flag a listing or a user for the owner admin) -----------------
app.post('/api/reports', auth, async (req, res) => {
  const { targetType, targetId, reason } = req.body || {};
  if (!['listing', 'user'].includes(targetType) || !targetId || !reason) return sendError(res, 400, 'Say what you are reporting and why.');
  try {
    const { rows } = await pool.query(
      'INSERT INTO reports (reporter_id, target_type, target_id, reason) VALUES ($1,$2,$3,$4) RETURNING *',
      [req.user.id, targetType, targetId, String(reason).trim()]);
    res.status(201).json(rows[0]);
  } catch (e) { sendError(res, 500, e.message); }
});

// --- Owner admin ---------------------------------------------------------
app.get('/api/admin/overview', auth, requireOwner, async (_req, res) => {
  try {
    const [users, jobs, houses, applications, messages, ratings, contact, reports, resetRequests] = await Promise.all([
      pool.query('SELECT id, name, username, email, role, phone, city, has_id_card, id_card_last4, created_at FROM users ORDER BY created_at DESC'),
      pool.query('SELECT * FROM jobs ORDER BY created_at DESC'),
      pool.query('SELECT * FROM houses ORDER BY created_at DESC'),
      pool.query('SELECT * FROM applications ORDER BY created_at DESC'),
      pool.query('SELECT * FROM messages ORDER BY created_at DESC'),
      pool.query('SELECT * FROM ratings ORDER BY created_at DESC'),
      pool.query('SELECT * FROM contact_messages ORDER BY created_at DESC'),
      pool.query('SELECT * FROM reports ORDER BY created_at DESC'),
      // Pending password resets: both kinds — a 6-digit code asked for
      // from forgot password, and a one-time link the owner created.
      // Wrapped in a subquery so the ORDER BY works the same in
      // Postgres and in pg-mem (the test database).
      pool.query("SELECT * FROM (SELECT prt.id, prt.created_at, prt.expires_at, u.id AS user_id, u.name, u.email, 'link' AS kind FROM password_reset_tokens prt JOIN users u ON u.id = prt.user_id WHERE prt.used_at IS NULL AND prt.expires_at > now() UNION ALL SELECT prc.id, prc.created_at, prc.expires_at, u.id AS user_id, u.name, u.email, 'code' AS kind FROM password_reset_codes prc JOIN users u ON u.id = prc.user_id WHERE prc.used_at IS NULL AND prc.expires_at > now()) AS reset_requests ORDER BY created_at DESC"),
    ]);
    res.json({
      users: users.rows, jobs: jobs.rows, houses: houses.rows,
      applications: applications.rows, messages: messages.rows,
      ratings: ratings.rows, contact_messages: contact.rows,
      reports: reports.rows,
      reset_requests: resetRequests.rows,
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
// Missing files under /uploads must 404 — never fall through to the SPA
// page, or a deleted/missing photo would "load" as HTML and show as a
// broken image with no useful error.
app.use('/uploads', express.static(UPLOADS_DIR, { fallthrough: false }));
app.use(express.static(path.join(__dirname, '..', 'public')));
// The sitemap is served from public/sitemap.xml by express.static above
// (the site is now indexable) — never serve the SPA page for it, or
// crawlers would read the homepage as a sitemap.
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));

// Upload errors (e.g. not an image, file too big) come back as JSON, not HTML.
// Plain words only: a too-big file says so, a wrong file type says so,
// and anything unexpected is a generic 500 (never a raw server message).
app.use((err, _req, res, _next) => {
  if (!err) return res.status(500).json({ error: 'Something went wrong.' });
  if (err.status === 404) return sendError(res, 404, 'Not found.');
  if (err.code === 'LIMIT_FILE_SIZE') return sendError(res, 400, 'That photo is too big — please pick one under 5 MB.');
  if (err.message && /only (image|audio) files/i.test(err.message)) return sendError(res, 400, err.message);
  console.error('Upload error:', err.message);
  return sendError(res, 500, 'Something went wrong. Please try again.');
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
