// HomeWork237 — end-to-end smoke test.
// Boots the real server against in-memory Postgres (DATABASE_URL=pgmem)
// and exercises every flow. Run:  npm test
// Usage: node test/e2e.js   (exit 0 = all checks passed)
const { spawn } = require('child_process');
const path = require('path');

const PORT = 18081;
const BASE = `http://127.0.0.1:${PORT}`;
let passed = 0;
let failed = 0;

function check(name, ok, extra = '') {
  if (ok) { passed++; console.log(`  ok   ${name}`); }
  else { failed++; console.log(`  FAIL ${name} ${extra}`); }
}

async function req(method, url, { token, body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const opts = { method, headers };
  if (form) opts.body = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
  const res = await fetch(BASE + url, opts);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch (_) { /* HTML page */ }
  return { status: res.status, json, text, headers: res.headers };
}


// TOTP (RFC 6238) helper, so the test can compute the code the server
// expects from a 2FA setup secret — mirrors server/index.js exactly.
const crypto = require('crypto');
const TOTP_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function testTotp(secret) {
  const clean = String(secret).toUpperCase().replace(/=+$/, '');
  let bits = '';
  for (const ch of clean) bits += TOTP_ALPHABET.indexOf(ch).toString(2).padStart(5, '0');
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  const key = Buffer.from(bytes);
  const counter = Math.floor(Date.now() / 30000);
  const buf = Buffer.alloc(8); buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const off = hmac[hmac.length - 1] & 0x0f;
  const code = ((hmac[off] & 0x7f) << 24 | (hmac[off + 1] & 0xff) << 16 | (hmac[off + 2] & 0xff) << 8 | (hmac[off + 3] & 0xff)) % 1000000;
  return String(code).padStart(6, '0');
}

// A valid 16x16 PNG, generated with sharp inside main(), so the server
// accepts it as a gallery photo.
const sharp = require('sharp');
let PNG;

function photoForm(fields) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  fd.append('photo', new Blob([PNG], { type: 'image/png' }), 'photo.png');
  return fd;
}

async function main() {
  PNG = await sharp({ create: { width: 16, height: 16, channels: 3, background: { r: 200, g: 30, b: 30 } } }).png().toBuffer();
  const server = spawn('node', [path.join(__dirname, '..', 'server', 'index.js')], {
    cwd: path.join(__dirname, '..'),
    // MAIL_TRANSPORT=stream: mail is captured in memory (never sent to
    // Gmail) so the forgot-password code can be read back from
    // GET /api/__test__/last-email. Resend is 1 s and the hourly cap
    // is 50 here so the suite's many forgot calls do not trip the
    // production limits (60 s / 5 per hour) — those limits are tested
    // on the dedicated short-limit server near the end of the suite.
    env: { ...process.env, DATABASE_URL: 'pgmem', JWT_SECRET: 'test-secret', PORT: String(PORT), OWNER_EMAIL: 'owner-test@gmail.com', LLM_API_KEY: '', MAIL_TRANSPORT: 'stream', EMAIL_CODE_RESEND_SECONDS: '1', EMAIL_CODE_MAX_PER_HOUR: '50' },
    stdio: 'pipe',
  });
  let serverLog = '';
  server.stdout.on('data', (d) => { serverLog += d; });
  server.stderr.on('data', (d) => { serverLog += d; });

  // Wait for the server to answer /health (up to 30 s).
  let up = false;
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(BASE + '/health'); if (r.ok) { up = true; break; } } catch (_) { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  check('server boots and answers /health', up);
  if (!up) { console.log(serverLog); process.exit(1); }

  // --- Health: photo-storage status is visible, never a key --------------
  const health = await req('GET', '/health');
  check('health reports photo-storage status (flag + bucket name, never a key)', health.status === 200 && health.json.ok === true && typeof health.json.storageConfigured === 'boolean' && health.json.storageBucket === 'listing-photos' && !/service_role|SUPABASE_.*KEY/i.test(JSON.stringify(health.json)), JSON.stringify(health.json));

  try {
    // --- Auth -------------------------------------------------------------
    const emp = await req('POST', '/api/auth/register', { body: { name: 'Amina', username: 'amina237', email: 'amina@gmail.com', password: 'Secret123!', role: 'employer', phone: '690000001', city: 'Douala' } });
    check('employer registers', emp.status === 201 && !!emp.json.token, JSON.stringify(emp.json));
    const empToken = emp.json.token; const empId = emp.json.user.id;

    const land = await req('POST', '/api/auth/register', { body: { name: 'Jean', username: 'jean237', email: 'jean@gmail.com', password: 'Secret123!', role: 'landlord', city: 'Douala' } });
    check('landlord registers', land.status === 201);
    const landToken = land.json.token; const landId = land.json.user.id;

    const seek = await req('POST', '/api/auth/register', { body: { name: 'Serge', username: 'serge237', email: 'serge@gmail.com', password: 'Secret123!', role: 'seeker', city: 'Douala' } });
    check('seeker registers', seek.status === 201);
    let seekToken = seek.json.token; const seekId = seek.json.user.id;

    const owner = await req('POST', '/api/auth/register', { body: { name: 'Site Owner', username: 'siteowner', email: 'owner-test@gmail.com', password: 'Secret123!', role: 'seeker', city: 'Douala' } });
    check('owner registers and is owner', owner.status === 201 && owner.json.user.is_owner === true, JSON.stringify(owner.json.user));
    const ownerToken = owner.json.token;

    const bad = await req('POST', '/api/auth/login', { body: { email: 'serge@gmail.com', password: 'wrong' } });
    check('wrong password is rejected (401)', bad.status === 401);
    const me = await req('GET', '/api/auth/me', { token: seekToken });
    check('me returns the logged-in seeker', me.status === 200 && me.json.email === 'serge@gmail.com');

    const dup = await req('POST', '/api/auth/register', { body: { name: 'Serge 2', email: 'serge@gmail.com', password: 'Secret123!', role: 'seeker' } });
    check('duplicate email is rejected (409)', dup.status === 409);

    const stats0 = await req('GET', '/api/stats');
    check('stats start at zero users/jobs/houses', stats0.json.users === 4 && stats0.json.jobs === 0, JSON.stringify(stats0.json));

    // --- Username login (2026-12-10, founder: "add an option where
    // you can enter your account with your username so you don't need
    // to put your email every time or your phone number every time")
    check('register returns the chosen username', seek.json.user.username === 'serge237', JSON.stringify(seek.json.user));
    const dupUser = await req('POST', '/api/auth/register', { body: { name: 'Serge Copy', username: 'serge237', email: 'sergecopy@gmail.com', password: 'Secret123!', role: 'seeker' } });
    check('duplicate username is rejected (409)', dupUser.status === 409 && /already taken/i.test(dupUser.json.error || ''), JSON.stringify(dupUser.json));
    for (const [label, uname] of [['too short', 'ab'], ['space in it', 'bad name'], ['starts with a digit', '1abc'], ['dash in it', 'bad-name']]) {
      const w = await req('POST', '/api/auth/register', { body: { name: 'Bad User', username: uname, email: 'baduser-' + label.replace(/\W/g, '') + '@gmail.com', password: 'Secret123!', role: 'seeker' } });
      check('invalid username is rejected (' + label + ')', w.status === 400 && /3 to 20/i.test(w.json.error || ''), JSON.stringify(w.json));
    }
    const availFree = await req('GET', '/api/auth/username-available?username=freeuser237');
    check('username-available says a free name is available', availFree.status === 200 && availFree.json.available === true && availFree.json.username === 'freeuser237', JSON.stringify(availFree.json));
    const availTaken = await req('GET', '/api/auth/username-available?username=serge237');
    check('username-available says a taken name is not available', availTaken.status === 200 && availTaken.json.available === false, JSON.stringify(availTaken.json));
    const availBad = await req('GET', '/api/auth/username-available?username=ab');
    check('username-available rejects a badly formed name (400)', availBad.status === 400);
    const loginUser = await req('POST', '/api/auth/login', { body: { identifier: 'serge237', password: 'Secret123!' } });
    check('login works with username + password alone (no email)', loginUser.status === 200 && !!loginUser.json.token, JSON.stringify(loginUser.json));
    const loginUserCaps = await req('POST', '/api/auth/login', { body: { identifier: '@SERGE237', password: 'Secret123!' } });
    check('username login is case-insensitive and tolerates a leading @', loginUserCaps.status === 200 && !!loginUserCaps.json.token, JSON.stringify(loginUserCaps.json));
    const loginEmail = await req('POST', '/api/auth/login', { body: { email: 'serge@gmail.com', password: 'Secret123!' } });
    check('login still works with email + password', loginEmail.status === 200 && !!loginEmail.json.token, JSON.stringify(loginEmail.json));
    // Phone is no longer asked at sign-up — the employer adds it later
    // in Profile (the in-app completion prompt), and phone login still
    // works for an account that has one on file.
    const setPhone = await req('PATCH', '/api/profile', { token: empToken, form: (() => { const fd = new FormData(); fd.append('phone', '690000001'); return fd; })() });
    check('employer adds a phone later in Profile', setPhone.status === 200 && setPhone.json.phone === '690000001', JSON.stringify(setPhone.json));
    const loginPhone = await req('POST', '/api/auth/login', { body: { identifier: '690000001', password: 'Secret123!' } });
    check('login works with phone + password (employer account has a phone)', loginPhone.status === 200 && !!loginPhone.json.token && loginPhone.json.user.email === 'amina@gmail.com', JSON.stringify(loginPhone.json));
    const loginWrongUser = await req('POST', '/api/auth/login', { body: { identifier: 'serge237', password: 'wrong' } });
    check('username login rejects a wrong password (401)', loginWrongUser.status === 401);
    const loginNoUser = await req('POST', '/api/auth/login', { body: { identifier: 'nosuchuser237', password: 'Secret123!' } });
    check('login rejects an unknown username (401)', loginNoUser.status === 401);
    // An account created before usernames existed (no username on it)
    // still signs in with email, then picks a username in Profile and
    // signs in with it next time.
    const legacy = await req('POST', '/api/auth/register', { body: { name: 'Legacy User', email: 'legacy@gmail.com', password: 'Secret123!', role: 'seeker', city: 'Douala' } });
    check('an account without a username in the form still registers — the server auto-generates one from the name', legacy.status === 201 && legacy.json.user.username === 'legacy_user', JSON.stringify(legacy.json));
    const legacyLogin = await req('POST', '/api/auth/login', { body: { email: 'legacy@gmail.com', password: 'Secret123!' } });
    check('legacy account signs in with email', legacyLogin.status === 200 && !!legacyLogin.json.token, JSON.stringify(legacyLogin.json));
    const legacyToken = legacyLogin.json.token;
    const pickTaken = await req('PATCH', '/api/profile', { token: legacyToken, form: (() => { const fd = new FormData(); fd.append('username', 'serge237'); return fd; })() });
    check('picking a taken username in Profile is rejected (409)', pickTaken.status === 409, JSON.stringify(pickTaken.json));
    const pickBad = await req('PATCH', '/api/profile', { token: legacyToken, form: (() => { const fd = new FormData(); fd.append('username', 'bad name'); return fd; })() });
    check('picking an invalid username in Profile is rejected (400)', pickBad.status === 400, JSON.stringify(pickBad.json));
    const pickOk = await req('PATCH', '/api/profile', { token: legacyToken, form: (() => { const fd = new FormData(); fd.append('username', 'legacy237'); return fd; })() });
    check('picking a username in Profile works', pickOk.status === 200 && pickOk.json.username === 'legacy237', JSON.stringify(pickOk.json));
    const legacyProfile = await req('GET', `/api/profile/${legacy.json.user.id}`);
    check('public profile shows the picked @username', legacyProfile.status === 200 && legacyProfile.json.username === 'legacy237', JSON.stringify(legacyProfile.json));
    const legacyLoginUser = await req('POST', '/api/auth/login', { body: { identifier: 'legacy237', password: 'Secret123!' } });
    check('legacy account now signs in with its new username alone', legacyLoginUser.status === 200 && !!legacyLoginUser.json.token, JSON.stringify(legacyLoginUser.json));
    const forgotUser = await req('POST', '/api/auth/forgot-password', { body: { email: 'serge237' } });
    check('forgot password accepts a username (reset still goes to the account email)', forgotUser.status === 200 && /email or username/i.test(forgotUser.json.message || ''), JSON.stringify(forgotUser.json));

    // --- Email validation (2026-12-10, founder: friends could sign
    // up with any made-up email). Format is checked client + server;
    // the server also checks the domain can receive mail (MX records
    // over DNS-over-HTTPS). An MX check proves the DOMAIN, not the exact
    // mailbox — only a verification email would prove that, and email
    // sending is still off, so none is faked here.
    for (const [label, badEmail] of [['no @', 'notanemail'], ['no domain', 'someone@'], ['no dot in domain', 'someone@localhost'], ['space in it', 'some one@gmail.com'], ['double @', 'a@@gmail.com'], ['no TLD', 'someone@gmail.']]) {
      const w = await req('POST', '/api/auth/register', { body: { name: 'Bad Email', email: badEmail, password: 'Secret123!', role: 'seeker' } });
      check('bad email is rejected (' + label + ': ' + badEmail + ')', w.status === 400 && /does not look valid/i.test(w.json.error || ''), JSON.stringify(w.json));
    }
    for (const badEmail of ['someone@nonexistent-domain-xyz123.invalid', 'someone@fake-domain-xyz12345.invalid']) {
      const w = await req('POST', '/api/auth/register', { body: { name: 'Fake Domain', email: badEmail, password: 'Secret123!', role: 'seeker' } });
      check('email on a domain with no MX records is rejected (' + badEmail + ')', w.status === 400 && /doesn't look real/i.test(w.json.error || ''), JSON.stringify(w.json));
    }
    // Disposable / throwaway-mail domains are rejected — they are not
    // real, registered mailboxes. A subdomain of one is rejected too.
    for (const badEmail of ['someone@mailinator.com', 'someone@10minutemail.com', 'someone@yopmail.com', 'someone@sub.mailinator.com']) {
      const w = await req('POST', '/api/auth/register', { body: { name: 'Disposable', email: badEmail, password: 'Secret123!', role: 'seeker' } });
      check('disposable email domain is rejected (' + badEmail + ')', w.status === 400 && /doesn't look real/i.test(w.json.error || ''), JSON.stringify(w.json));
    }
    // HONEST LIMIT, stated plainly: an invented NAME on a real domain
    // PASSES format + MX (gmail.com has MX records, and Google gives no
    // public way to check whether a specific Gmail mailbox exists
    // without sending mail to it). Only the forgot-password code proves
    // that mailbox — and only when the owner asks for a reset. There
    // is NO code at sign-up or log-in.
    const invented = await req('POST', '/api/auth/register', { body: { name: 'Invented Name', email: 'asdfghjkl12345@gmail.com', password: 'Secret123!', role: 'seeker' } });
    check('invented name on a real domain passes MX (honest limit — only a code sent to it can catch it)', invented.status === 201, JSON.stringify(invented.json));
    check('sign-up creates the account at once — no code step, no emailVerificationSent field', invented.status === 201 && !!invented.json.token && invented.json.emailVerificationSent === undefined && invented.json.user.email_verified === undefined, JSON.stringify(invented.json));
    // A good email registers, with NO username sent — the server makes
    // one from the name, and two people with the same name get different
    // ones (a number is appended to the second).
    const auto1 = await req('POST', '/api/auth/register', { body: { name: 'Auto User', email: 'autouser1@gmail.com', password: 'Secret123!', role: 'seeker' } });
    check('good email registers without a username in the form', auto1.status === 201 && auto1.json.user.username === 'auto_user', JSON.stringify(auto1.json));
    const auto2 = await req('POST', '/api/auth/register', { body: { name: 'Auto User', email: 'autouser2@gmail.com', password: 'Secret123!', role: 'seeker' } });
    check('second person with the same name gets a numbered username', auto2.status === 201 && auto2.json.user.username === 'auto_user2', JSON.stringify(auto2.json));
    const autoLogin = await req('POST', '/api/auth/login', { body: { identifier: 'auto_user', password: 'Secret123!' } });
    check('auto-generated username signs in with no email', autoLogin.status === 200 && !!autoLogin.json.token, JSON.stringify(autoLogin.json));
    // Log-in checks the EMAIL before the password step, exactly like
    // sign-up: a bad format, a domain with no MX, or a disposable
    // domain is a 400 — a username still goes straight through.
    const loginBadFormat = await req('POST', '/api/auth/login', { body: { identifier: 'notanemail@', password: 'Secret123!' } });
    check('log-in with a malformed email is rejected before the password step (400)', loginBadFormat.status === 400 && /does not look valid/i.test(loginBadFormat.json.error || ''), JSON.stringify(loginBadFormat.json));
    const loginBadMx = await req('POST', '/api/auth/login', { body: { identifier: 'x@nonexistent-domain-xyz123.invalid', password: 'Secret123!' } });
    check('log-in with a domain that has no MX is rejected before the password step (400)', loginBadMx.status === 400 && /doesn't look real/i.test(loginBadMx.json.error || ''), JSON.stringify(loginBadMx.json));
    const loginDisposable = await req('POST', '/api/auth/login', { body: { identifier: 'x@mailinator.com', password: 'Secret123!' } });
    check('log-in with a disposable email domain is rejected (400)', loginDisposable.status === 400 && /doesn't look real/i.test(loginDisposable.json.error || ''), JSON.stringify(loginDisposable.json));
    const loginUsernameOk = await req('POST', '/api/auth/login', { body: { identifier: 'serge237', password: 'Secret123!' } });
    check('log-in with a username is not held up by the email check', loginUsernameOk.status === 200 && !!loginUsernameOk.json.token, JSON.stringify(loginUsernameOk.json));
    // An old client that still sends phone/city/ID at sign-up: those
    // fields are ignored, not stored, and sign-up still succeeds.
    const oldClient = await req('POST', '/api/auth/register', { body: { name: 'Old Client', email: 'oldclient@gmail.com', password: 'Secret123!', role: 'seeker', phone: '690000099', city: 'Yaounde', idCardNumber: '123456789' } });
    check('old client sending phone/city/ID at sign-up still registers, and those fields are ignored', oldClient.status === 201 && oldClient.json.user.phone == null && oldClient.json.user.city == null && oldClient.json.user.has_id_card === false, JSON.stringify(oldClient.json));

    // --- Account security: strong passwords, 2FA, change / logout-all / delete
    for (const [label, pw] of [['too short', 'Ab1!'], ['no number', 'Password!'], ['no letter', '12345678!'], ['no special character', 'Secret123']]) {
      const w = await req('POST', '/api/auth/register', { body: { name: 'Weak', email: 'weak-' + label.replace(/\W/g, '') + '@gmail.com', password: pw, role: 'seeker' } });
      check('weak password is rejected (' + label + ')', w.status === 400 && /8 characters/i.test(w.json.error || ''), JSON.stringify(w.json));
    }
    const mismatch = await req('POST', '/api/auth/register', { body: { name: 'Mismatch', email: 'mismatch@gmail.com', password: 'Strong123!', passwordConfirm: 'Strong123?', role: 'seeker' } });
    check('register rejects mismatched confirm password', mismatch.status === 400 && /do not match/i.test(mismatch.json.error || ''), JSON.stringify(mismatch.json));

    const tfa = await req('POST', '/api/auth/register', { body: { name: 'Tfa User', username: 'tfauser', email: 'tfa@gmail.com', password: 'Strong123!', passwordConfirm: 'Strong123!', role: 'seeker', city: 'Douala' } });
    check('register accepts a strong password with matching confirmation', tfa.status === 201 && !!tfa.json.token, JSON.stringify(tfa.json));
    const tfaToken = tfa.json.token;

    const setup = await req('POST', '/api/auth/2fa/setup', { token: tfaToken, body: {} });
    check('2FA setup returns a secret + otpauth URL', setup.status === 200 && !!setup.json.secret && /otpauth:\/\/totp\//.test(setup.json.otpauthUrl || ''), JSON.stringify(setup.json));
    const statusOff = await req('GET', '/api/auth/2fa/status', { token: tfaToken });
    check('2FA status is off before enabling', statusOff.status === 200 && statusOff.json.enabled === false);
    const enableBad = await req('POST', '/api/auth/2fa/enable', { token: tfaToken, body: { code: '000000' } });
    check('2FA enable rejects a wrong code', enableBad.status === 400);
    const enable = await req('POST', '/api/auth/2fa/enable', { token: tfaToken, body: { code: testTotp(setup.json.secret) } });
    check('2FA enable accepts the authenticator code and returns 8 backup codes', enable.status === 200 && enable.json.enabled === true && Array.isArray(enable.json.backupCodes) && enable.json.backupCodes.length === 8, JSON.stringify(enable.json));
    const backupCodes = enable.json.backupCodes;
    const statusOn = await req('GET', '/api/auth/2fa/status', { token: tfaToken });
    check('2FA status is on after enabling', statusOn.status === 200 && statusOn.json.enabled === true);

    const login2fa = await req('POST', '/api/auth/login', { body: { email: 'tfa@gmail.com', password: 'Strong123!' } });
    check('login with 2FA on returns a temp token, not a login token', login2fa.status === 200 && login2fa.json.twoFactorRequired === true && !!login2fa.json.tempToken && !login2fa.json.token, JSON.stringify(login2fa.json));
    const verifyBad = await req('POST', '/api/auth/2fa/verify', { body: { tempToken: login2fa.json.tempToken, code: '000000' } });
    check('2FA verify rejects a wrong code', verifyBad.status === 401);
    const verify = await req('POST', '/api/auth/2fa/verify', { body: { tempToken: login2fa.json.tempToken, code: testTotp(setup.json.secret) } });
    check('2FA verify with the authenticator code logs the user in', verify.status === 200 && !!verify.json.token, JSON.stringify(verify.json));
    const tfaToken2 = verify.json.token;
    const me2fa = await req('GET', '/api/auth/me', { token: tfaToken2 });
    check('token from 2FA login works', me2fa.status === 200 && me2fa.json.email === 'tfa@gmail.com');

    const loginBackup = await req('POST', '/api/auth/login', { body: { email: 'tfa@gmail.com', password: 'Strong123!' } });
    const verifyBackup = await req('POST', '/api/auth/2fa/verify', { body: { tempToken: loginBackup.json.tempToken, code: backupCodes[0] } });
    check('a backup code logs the user in once', verifyBackup.status === 200 && !!verifyBackup.json.token, JSON.stringify(verifyBackup.json));
    const loginBackup2 = await req('POST', '/api/auth/login', { body: { email: 'tfa@gmail.com', password: 'Strong123!' } });
    const verifyBackupAgain = await req('POST', '/api/auth/2fa/verify', { body: { tempToken: loginBackup2.json.tempToken, code: backupCodes[0] } });
    check('a used backup code is rejected the second time', verifyBackupAgain.status === 401);

    const chgWrong = await req('POST', '/api/auth/change-password', { token: tfaToken2, body: { currentPassword: 'Wrong123!', newPassword: 'NewStrong123!' } });
    check('change password rejects a wrong current password', chgWrong.status === 401);
    const chgWeak = await req('POST', '/api/auth/change-password', { token: tfaToken2, body: { currentPassword: 'Strong123!', newPassword: 'weak' } });
    check('change password rejects a weak new password', chgWeak.status === 400);
    const chgMismatch = await req('POST', '/api/auth/change-password', { token: tfaToken2, body: { currentPassword: 'Strong123!', newPassword: 'NewStrong123!', newPasswordConfirm: 'NewStrong123?' } });
    check('change password rejects a mismatched confirmation', chgMismatch.status === 400);
    const chg = await req('POST', '/api/auth/change-password', { token: tfaToken2, body: { currentPassword: 'Strong123!', newPassword: 'NewStrong123!', newPasswordConfirm: 'NewStrong123!' } });
    check('change password works and returns a fresh token', chg.status === 200 && !!chg.json.token, JSON.stringify(chg.json));
    const meOld = await req('GET', '/api/auth/me', { token: tfaToken2 });
    check('old token stops working after a password change', meOld.status === 401, JSON.stringify(meOld.json));
    const meNew = await req('GET', '/api/auth/me', { token: chg.json.token });
    check('fresh token from change password works', meNew.status === 200);
    const logoutAll = await req('POST', '/api/auth/logout-all', { token: chg.json.token, body: {} });
    check('log out everywhere succeeds', logoutAll.status === 200 && logoutAll.json.ok === true, JSON.stringify(logoutAll.json));
    const meAfterLogoutAll = await req('GET', '/api/auth/me', { token: chg.json.token });
    check('token stops working after log out everywhere', meAfterLogoutAll.status === 401);

    const del = await req('POST', '/api/auth/register', { body: { name: 'Dele Te', username: 'dele237', email: 'dele@gmail.com', password: 'Strong123!', role: 'seeker', city: 'Douala' } });
    check('delete-test account registers', del.status === 201);
    const delWrongPw = await req('DELETE', '/api/auth/account', { token: del.json.token, body: { password: 'Wrong123!', confirmText: 'DELETE' } });
    check('delete account rejects a wrong password', delWrongPw.status === 401);
    const delNoConfirm = await req('DELETE', '/api/auth/account', { token: del.json.token, body: { password: 'Strong123!', confirmText: 'NO' } });
    check('delete account rejects without typing DELETE', delNoConfirm.status === 400);
    const delOk = await req('DELETE', '/api/auth/account', { token: del.json.token, body: { password: 'Strong123!', confirmText: 'DELETE' } });
    check('delete account works with password + DELETE', delOk.status === 200 && delOk.json.ok === true, JSON.stringify(delOk.json));
    const loginDeleted = await req('POST', '/api/auth/login', { body: { email: 'dele@gmail.com', password: 'Strong123!' } });
    check('deleted account cannot log in', loginDeleted.status === 401);
    const admin2fa = await req('POST', '/api/admin/2fa-reset', { token: ownerToken, body: { email: 'tfa@gmail.com' } });
    check('founder can turn off 2FA for a user who lost their phone + backup codes', admin2fa.status === 200 && admin2fa.json.ok === true, JSON.stringify(admin2fa.json));
    const statusAfterReset = await req('GET', '/api/auth/2fa/status', { token: chg.json.token });
    check('2FA is off again after the founder reset (token was invalidated by logout-all, so this is a fresh login check below)', statusAfterReset.status === 401);
    const loginAfterReset = await req('POST', '/api/auth/login', { body: { email: 'tfa@gmail.com', password: 'NewStrong123!' } });
    check('user logs in with password only after the founder turns 2FA off', loginAfterReset.status === 200 && !!loginAfterReset.json.token && !loginAfterReset.json.twoFactorRequired, JSON.stringify(loginAfterReset.json));
    const ownerDel = await req('DELETE', '/api/auth/account', { token: ownerToken, body: { password: 'Secret123!', confirmText: 'DELETE' } });
    check('founder account cannot be deleted', ownerDel.status === 403, JSON.stringify(ownerDel.json));

    const secPage = await req('GET', '/');
    check('served page has eye toggles, confirm password, strength rules and the Security section', secPage.text.includes('pw-eye') && secPage.text.includes('registerPassword2') && secPage.text.includes('pw-rules') && secPage.text.includes('securitySection') && secPage.text.includes('changePwForm') && secPage.text.includes('deleteAccountBox') && secPage.text.includes('twoFaSetupBtn') && secPage.text.includes('twoFactorLoginBox') && !secPage.text.includes('reg2fa'));
    const secJs = await req('GET', '/app.js');
    check('app.js wires 2FA, change password, logout-all and delete account', secJs.text.includes('/api/auth/2fa/verify') && secJs.text.includes('/api/auth/2fa/enable') && secJs.text.includes('pwIsStrong') && secJs.text.includes('/api/auth/change-password') && secJs.text.includes('/api/auth/logout-all') && secJs.text.includes('/api/auth/account'));


    // --- Posting with photos ----------------------------------------------
    const job = await req('POST', '/api/jobs', { token: empToken, form: photoForm({ title: 'Plumber needed in Akwa', description: 'Fix leaking pipes.', category: 'Plumbing', location: 'Akwa', city: 'Douala', pay_amount: '25000', pay_period: 'per job', requirements: 'ID card required. Clean record required.', conditions: 'Agree the amount in Messages before you start.' }) });
    check('employer posts a job with a photo', job.status === 201 && !!job.json.photo_url, JSON.stringify(job.json));
    const jobId = job.json.id;

    const house = await req('POST', '/api/houses', { token: landToken, form: photoForm({ title: 'Room in Bonabéri', description: 'Single room, water and light included.', location: 'Bonabéri', city: 'Douala', price_amount: '30000', price_period: 'month', rooms: '1', conditions: 'One month deposit.', requirements: 'ID card required.' }) });
    check('landlord posts a house with a photo', house.status === 201 && !!house.json.photo_url, JSON.stringify(house.json));
    const houseId = house.json.id;
    const housePhotoPath = house.json.photo_url.startsWith('http') ? new URL(house.json.photo_url).pathname : house.json.photo_url;
    const housePhotoServes = await req('GET', housePhotoPath);
    check('house photo file serves (200)', housePhotoServes.status === 200, house.json.photo_url);

    const seekerPost = await req('POST', '/api/jobs', { token: seekToken, form: photoForm({ title: 'Should fail' }) });
    check('seeker cannot post a job (403)', seekerPost.status === 403);

    // --- Upload validation: type + size, in plain words -------------------
    const badTypeForm = new FormData();
    badTypeForm.append('title', 'Bad photo job');
    badTypeForm.append('photo', new Blob(['hello'], { type: 'text/plain' }), 'note.txt');
    const badType = await req('POST', '/api/jobs', { token: empToken, form: badTypeForm });
    check('a non-image file is rejected as a listing photo (400, plain words)', badType.status === 400 && /only image files/i.test(badType.json.error || ''), JSON.stringify(badType.json));
    const bigForm = new FormData();
    bigForm.append('title', 'Big photo job');
    bigForm.append('photo', new Blob([Buffer.alloc(6 * 1024 * 1024)], { type: 'image/png' }), 'big.png');
    const bigPhoto = await req('POST', '/api/jobs', { token: empToken, form: bigForm });
    check('a photo over 5 MB is rejected in plain words (400)', bigPhoto.status === 400 && /too big/i.test(bigPhoto.json.error || ''), JSON.stringify(bigPhoto.json));

    // --- Feed, search, save -----------------------------------------------
    const feed = await req('GET', '/api/jobs');
    check('public feed lists the job', feed.json.items.length === 1 && feed.json.items[0].title.includes('Plumber'));
    const search = await req('GET', '/api/jobs?q=plumber');
    check('search finds the job', search.json.items.length === 1);
    const searchMiss = await req('GET', '/api/jobs?q=astronaut');
    check('search with no match is empty', searchMiss.json.items.length === 0);

    // --- Ask HomeWork -------------------------------------------------------
    const askNoAuth = await req('POST', '/api/ask', { body: { question: 'plumber in Douala' } });
    check('Ask HomeWork needs a login (401)', askNoAuth.status === 401);
    const askEmpty = await req('POST', '/api/ask', { token: seekToken, body: { question: '' } });
    check('Ask HomeWork rejects an empty question (400)', askEmpty.status === 400);
    const ask = await req('POST', '/api/ask', { token: seekToken, body: { question: 'plumber in Douala' } });
    check('Ask HomeWork finds the live plumber job', ask.status === 200 && ask.json.jobs.length === 1 && ask.json.jobs[0].title.includes('Plumber'), JSON.stringify(ask.json));
    check('Ask HomeWork answer quotes the real listed pay, not an invented one', ask.json.answer.includes('25,000'), ask.json.answer);
    const askFr = await req('POST', '/api/ask', { token: seekToken, body: { question: 'plombier à Douala' } });
    check('Ask HomeWork understands French (plombier à Douala)', askFr.status === 200 && askFr.json.jobs.length === 1, JSON.stringify(askFr.json));
    const askHouse = await req('POST', '/api/ask', { token: seekToken, body: { question: 'room in Bonabéri' } });
    check('Ask HomeWork finds the live house', askHouse.status === 200 && askHouse.json.houses.length === 1, JSON.stringify(askHouse.json));
    const askMiss = await req('POST', '/api/ask', { token: seekToken, body: { question: 'astronaut in Douala' } });
    check('Ask HomeWork is honest when nothing matches', askMiss.status === 200 && askMiss.json.jobs.length === 0 && askMiss.json.houses.length === 0 && /no .* matching|found no/i.test(askMiss.json.answer), JSON.stringify(askMiss.json));

    // --- Ask advisor: fair price, scam, write, knowledge, follow-ups ------
    const askFair = await req('POST', '/api/ask', { token: seekToken, body: { question: 'Is 25,000 FCFA fair for a plumber job in Douala?' } });
    check('Ask advisor judges a fair price from real listings only', askFair.json.intent === 'fair-price' && askFair.json.answer.includes('25,000') && /only one/i.test(askFair.json.answer), JSON.stringify(askFair.json));
    const askScam = await req('POST', '/api/ask', { token: seekToken, body: { question: 'Is this a scam? Someone asks me to pay 50,000 before seeing the house.' } });
    check('Ask advisor warns about paying before seeing', askScam.json.intent === 'scam' && /never pay/i.test(askScam.json.answer), JSON.stringify(askScam.json));
    const askWrite = await req('POST', '/api/ask', { token: seekToken, body: { question: 'Help me write a job post for a driver in Douala' } });
    check('Ask advisor drafts a job post in the user language', askWrite.json.intent === 'write' && /job post/i.test(askWrite.json.answer) && askWrite.json.answer.includes('Douala'), JSON.stringify(askWrite.json));
    const askKnowJob = await req('POST', '/api/ask', { token: seekToken, body: { question: 'Tell me about plumbing jobs, advantages and disadvantages' } });
    check('Ask advisor explains a job with advantages and disadvantages', askKnowJob.json.intent === 'knowledge' && /ADVANTAGES/i.test(askKnowJob.json.answer) && /DISADVANTAGES/i.test(askKnowJob.json.answer), JSON.stringify(askKnowJob.json));
    const askKnowHouse = await req('POST', '/api/ask', { token: seekToken, body: { question: 'What are the disadvantages of a single room?' } });
    check('Ask advisor explains a house type with disadvantages', askKnowHouse.json.intent === 'knowledge' && /DISADVANTAGES/i.test(askKnowHouse.json.answer), JSON.stringify(askKnowHouse.json));
    const askKnowPlace = await req('POST', '/api/ask', { token: seekToken, body: { question: 'Tell me about Bonabéri' } });
    check('Ask advisor explains a location with advantages', askKnowPlace.json.intent === 'knowledge' && /ADVANTAGES/i.test(askKnowPlace.json.answer), JSON.stringify(askKnowPlace.json));
    const askUnknown = await req('POST', '/api/ask', { token: seekToken, body: { question: 'Tell me about astronaut jobs' } });
    check('Ask advisor admits it does not know instead of inventing', askUnknown.json.intent === 'knowledge-unknown' && /don\'t have details/i.test(askUnknown.json.answer), JSON.stringify(askUnknown.json));
    const askFollow = await req('POST', '/api/ask', { token: seekToken, body: { question: 'what about in Yaoundé?', history: [{ role: 'user', text: 'plumber in Douala' }, { role: 'assistant', text: 'Found the plumber job.' }] } });
    check('Ask follow-up keeps the previous topic', askFollow.json.jobs.length === 1 && askFollow.json.jobs[0].title.includes('Plumber'), JSON.stringify(askFollow.json));
    const askFairFr = await req('POST', '/api/ask', { token: seekToken, body: { question: "Est-ce que 25 000 FCFA c'est juste pour un plombier à Douala ?" } });
    check('Ask advisor judges a fair price in French', askFairFr.json.intent === 'fair-price' && askFairFr.json.answer.includes('25,000'), JSON.stringify(askFairFr.json));

    // --- Ask HomeWork AI talks like a real AI, not a canned prompt bot ---
    // Founder's complaint (2026-12-08): it "just gives the same response
    // every time" and does not answer basic things like "how are you?".
    const askHi = await req('POST', '/api/ask', { token: seekToken, body: { question: 'hello' } });
    check('Ask AI answers a greeting naturally, not with a no-listings line', askHi.json.intent === 'chat' && /Ask HomeWork AI/i.test(askHi.json.answer) && !/found no|no .* matching/i.test(askHi.json.answer), JSON.stringify(askHi.json));
    const askHow = await req('POST', '/api/ask', { token: seekToken, body: { question: 'how are you?' } });
    check('Ask AI answers "how are you?" like a conversation', askHow.json.intent === 'chat' && /doing well|all good|great/i.test(askHow.json.answer) && !/found no/i.test(askHow.json.answer), JSON.stringify(askHow.json));
    const askHow2 = await req('POST', '/api/ask', { token: seekToken, body: { question: 'how are you?', history: [{ role: 'user', text: 'how are you?' }, { role: 'assistant', text: 'I am doing well.' }] } });
    check('Ask AI varies its replies in one conversation (not the same line twice)', askHow2.json.intent === 'chat' && askHow2.json.answer !== askHow.json.answer, JSON.stringify(askHow2.json));
    const askWho = await req('POST', '/api/ask', { token: seekToken, body: { question: 'who are you?' } });
    check('Ask AI says it is an AI, not a person', askWho.json.intent === 'chat' && /not a (person|human)|AI advisor/i.test(askWho.json.answer), JSON.stringify(askWho.json));
    const askDo = await req('POST', '/api/ask', { token: seekToken, body: { question: 'what can you do?' } });
    check('Ask AI explains what it can do', askDo.json.intent === 'chat' && /live (jobs|listings)/i.test(askDo.json.answer), JSON.stringify(askDo.json));
    const askThanks = await req('POST', '/api/ask', { token: seekToken, body: { question: 'thank you' } });
    check('Ask AI answers "thank you" naturally', askThanks.json.intent === 'chat' && /welcome|anytime|pleasure/i.test(askThanks.json.answer), JSON.stringify(askThanks.json));
    const askBye = await req('POST', '/api/ask', { token: seekToken, body: { question: 'bye' } });
    check('Ask AI says goodbye naturally', askBye.json.intent === 'chat' && /goodbye|bye|see you/i.test(askBye.json.answer), JSON.stringify(askBye.json));
    const askFrHi = await req('POST', '/api/ask', { token: seekToken, body: { question: 'bonjour' } });
    check('Ask AI greets in French', askFrHi.json.intent === 'chat' && askFrHi.json.lang === 'fr' && /Bonjour|Salut/i.test(askFrHi.json.answer), JSON.stringify(askFrHi.json));
    const askPiHow = await req('POST', '/api/ask', { token: seekToken, body: { question: 'how you dey?' } });
    check('Ask AI answers "how you dey?" in Pidgin', askPiHow.json.intent === 'chat' && askPiHow.json.lang === 'pidgin', JSON.stringify(askPiHow.json));
    const askName = await req('POST', '/api/ask', { token: seekToken, body: { question: 'my name is Daniel' } });
    check('Ask AI remembers and uses your name', askName.json.intent === 'chat' && /Daniel/.test(askName.json.answer), JSON.stringify(askName.json));
    const askJoke = await req('POST', '/api/ask', { token: seekToken, body: { question: 'tell me a joke' } });
    check('Ask AI tells a joke', askJoke.json.intent === 'chat' && /plumber|landlord/i.test(askJoke.json.answer), JSON.stringify(askJoke.json));
    const askHelloJob = await req('POST', '/api/ask', { token: seekToken, body: { question: 'hello, I need a plumber in Douala' } });
    check('greeting + a real question still finds the live job', askHelloJob.json.jobs.length === 1 && askHelloJob.json.jobs[0].title.includes('Plumber'), JSON.stringify(askHelloJob.json));
    const askYes = await req('POST', '/api/ask', { token: seekToken, body: { question: 'yes', history: [{ role: 'user', text: 'plumber in Douala' }, { role: 'assistant', text: 'Found the plumber job.' }] } });
    check('"yes" after a topic follows through to that topic', askYes.json.jobs.length === 1 && askYes.json.jobs[0].title.includes('Plumber'), JSON.stringify(askYes.json));
    const askClarify = await req('POST', '/api/ask', { token: seekToken, body: { question: 'driver in Kribi' } });
    check('no match asks a clarifying question instead of only repeating itself', askClarify.json.intent === 'search' && askClarify.json.jobs.length === 0 && /\?/.test(askClarify.json.answer) && /another town/i.test(askClarify.json.answer), JSON.stringify(askClarify.json));
    const askHouseQ = await req('POST', '/api/ask', { token: seekToken, body: { question: 'how much is a house in Yaoundé?' } });
    check('Ask AI answers a house-price question from live listings only (no invented Yaoundé price)', askHouseQ.json.intent === 'search' && !/120,000/.test(askHouseQ.json.answer) && /another town/i.test(askHouseQ.json.answer), JSON.stringify(askHouseQ.json));
    check('"how much is a house in Yaoundé?" is answered in English, not Pidgin', askHouseQ.json.lang === 'en', JSON.stringify(askHouseQ.json));
    // --- Ask AI budget + interactive fixes (2026-12-10): a budget is a
    // match, not generic advice; the budget is remembered; bare questions
    // get a conversation, not a search dump. Seeded live data at this
    // point: 1 job (Plumber, 25,000) and 1 house (Room in Bonabéri, 30,000).
    const askBudget = await req('POST', '/api/ask', { token: seekToken, body: { question: 'my budget is 50000, show me houses' } });
    check('Ask AI matches houses to a stated budget (real listings only)', askBudget.json.intent === 'budget' && askBudget.json.houses.length === 1 && Number(askBudget.json.houses[0].price_amount) <= 50000 && askBudget.json.answer.includes('50,000') && !/Budgeting rent against pay/i.test(askBudget.json.answer), JSON.stringify(askBudget.json));
    const askUnder = await req('POST', '/api/ask', { token: seekToken, body: { question: 'houses under 40000' } });
    check('Ask AI finds houses under a budget cap', askUnder.json.intent === 'budget' && askUnder.json.houses.length === 1 && Number(askUnder.json.houses[0].price_amount) <= 40000, JSON.stringify(askUnder.json));
    const askBudgetNone = await req('POST', '/api/ask', { token: seekToken, body: { question: 'I have 20000 for a house' } });
    check('Ask AI is honest when nothing fits the budget and shows the closest real house', askBudgetNone.json.intent === 'budget' && askBudgetNone.json.houses.length === 1 && askBudgetNone.json.answer.includes('30,000') && /above your budget|cheapest/i.test(askBudgetNone.json.answer), JSON.stringify(askBudgetNone.json));
    const askJobBudget = await req('POST', '/api/ask', { token: seekToken, body: { question: 'I want a job paying at least 20000' } });
    check('Ask AI matches jobs paying at least the stated amount', askJobBudget.json.intent === 'budget' && askJobBudget.json.jobs.length === 1 && Number(askJobBudget.json.jobs[0].pay_amount) >= 20000, JSON.stringify(askJobBudget.json));
    const askBudgetFollow = await req('POST', '/api/ask', { token: seekToken, body: { question: 'show me houses', history: [{ role: 'user', text: 'my budget is 40000' }, { role: 'helper', text: 'Okay.' }, { role: 'user', text: 'show me houses' }] } });
    check('Ask AI remembers the budget from earlier in the conversation', askBudgetFollow.json.intent === 'budget' && askBudgetFollow.json.houses.length === 1 && Number(askBudgetFollow.json.houses[0].price_amount) <= 40000 && askBudgetFollow.json.answer.includes('40,000'), JSON.stringify(askBudgetFollow.json));
    const askBare = await req('POST', '/api/ask', { token: seekToken, body: { question: 'house' } });
    check('Ask AI asks clarifying questions for a bare "house" instead of dumping search results', askBare.json.intent === 'clarify' && /\?/.test(askBare.json.answer) && /budget/i.test(askBare.json.answer) && askBare.json.houses.length >= 1, JSON.stringify(askBare.json));
    const askType = await req('POST', '/api/ask', { token: seekToken, body: { question: 'what type of house should I look for' } });
    check('Ask AI advises on house types with real live prices, not invented ones', askType.json.intent === 'advice-house' && askType.json.answer.includes('30,000') && /budget/i.test(askType.json.answer), JSON.stringify(askType.json));
    const askBudgetGuide = await req('POST', '/api/ask', { token: seekToken, body: { question: 'how do I budget my rent?' } });
    check('Ask AI still gives budgeting guidance when no amount or listing is asked for', askBudgetGuide.json.intent === 'guidance' && /one third/i.test(askBudgetGuide.json.answer), JSON.stringify(askBudgetGuide.json));
    const askJobsDouala = await req('POST', '/api/ask', { token: seekToken, body: { question: 'what jobs are in Douala?' } });
    check('"what jobs are in Douala?" finds the live jobs (generic kind words match)', askJobsDouala.json.jobs.length === 1 && askJobsDouala.json.jobs[0].title.includes('Plumber'), JSON.stringify(askJobsDouala.json));
    const askThanksAfterCity = await req('POST', '/api/ask', { token: seekToken, body: { question: 'thank you', history: [{ role: 'user', text: 'how much is a house in Yaoundé?' }, { role: 'assistant', text: 'No matching listings in Yaoundé.' }] } });
    check('small talk after a place question is still chat, not a listing from that place', askThanksAfterCity.json.intent === 'chat' && askThanksAfterCity.json.jobs.length === 0 && askThanksAfterCity.json.houses.length === 0, JSON.stringify(askThanksAfterCity.json));
    const askWhoAfterCity = await req('POST', '/api/ask', { token: seekToken, body: { question: 'who are you?', history: [{ role: 'user', text: 'room in Bonabéri' }, { role: 'assistant', text: 'Found the room.' }] } });
    check('"who are you?" after a listing question still answers as the AI', askWhoAfterCity.json.intent === 'chat' && /not a (person|human)/i.test(askWhoAfterCity.json.answer), JSON.stringify(askWhoAfterCity.json));

    // --- Ask AI recognises ALL greetings + small talk (2026-12-10) --------
    // Founder: "The AI should be able to recognize all forms of greetings
    // hey hello good morning all forms of greetings it should act like an
    // AI". Every common greeting in EN/FR/Pidgin, with typos, caps and
    // punctuation, in any position a greeting appears — plus greetings
    // combined with a question, and a conversational fallback (never a
    // "no listings" dump) for messages with no job/house/place in them.
    const greetForms = [
      ['hey', /hey|hello|hi there/i], ['hello', /hello/i], ['hi', /hi there|hello/i],
      ['hiya', /hi there|hello|hey/i], ['hey there', /hey|hello/i], ['yo', /hey|hello|hi there/i],
      ['HELLO!!!', /hello/i], ['helo', /hello/i], ['heyyy', /hey|hello/i],
      ['good morning', /good morning/i], ['good afternoon', /good afternoon/i],
      ['good evening', /good evening/i], ['good night', /good night/i],
      ['morning', /morning/i], ['bonjour', /bonjour/i], ['salut', /salut|bonjour/i],
      ['coucou', /coucou|bonjour|salut/i], ['bonsoir', /bonsoir|bonjour/i],
      ['how far', /how far|hello/i], ['how far na', /how far|hello/i],
    ];
    for (const [form, want] of greetForms) {
      const r = await req('POST', '/api/ask', { token: seekToken, body: { question: form } });
      check('Ask AI recognises the greeting "' + form + '" (chat, asks job or house)', r.json.intent === 'chat' && want.test(r.json.answer) && /job|house|wok|haus|emploi|maison/i.test(r.json.answer) && r.json.jobs.length === 0 && r.json.houses.length === 0, JSON.stringify(r.json));
    }
    const askSup = await req('POST', '/api/ask', { token: seekToken, body: { question: 'sup' } });
    check('Ask AI recognises "sup" (whats up, chat)', askSup.json.intent === 'chat' && /job|house|wok|haus/i.test(askSup.json.answer), JSON.stringify(askSup.json));
    const askWassup = await req('POST', '/api/ask', { token: seekToken, body: { question: "wassup, how are you?" } });
    check('Ask AI recognises "wassup, how are you?" (chat, not a search)', askWassup.json.intent === 'chat' && askWassup.json.jobs.length === 0 && askWassup.json.houses.length === 0, JSON.stringify(askWassup.json));
    const askHelloHow = await req('POST', '/api/ask', { token: seekToken, body: { question: 'hello, how are you?' } });
    check('"hello, how are you?" is answered as small talk', askHelloHow.json.intent === 'chat' && /doing well|all good|great/i.test(askHelloHow.json.answer), JSON.stringify(askHelloHow.json));
    const askHelloHouse = await req('POST', '/api/ask', { token: seekToken, body: { question: 'hello, I need a house' } });
    check('"hello, I need a house" still asks town/budget/type (clarify, not just a greeting)', askHelloHouse.json.intent === 'clarify' && /\?/.test(askHelloHouse.json.answer), JSON.stringify(askHelloHouse.json));
    const askMorningHow = await req('POST', '/api/ask', { token: seekToken, body: { question: 'good morning, how are you doing?' } });
    check('"good morning, how are you doing?" is small talk, not a search', askMorningHow.json.intent === 'chat' && askMorningHow.json.jobs.length === 0, JSON.stringify(askMorningHow.json));
    const askDay = await req('POST', '/api/ask', { token: seekToken, body: { question: 'how is your day?' } });
    check('Ask AI answers "how is your day?" conversationally', askDay.json.intent === 'chat' && /day/i.test(askDay.json.answer), JSON.stringify(askDay.json));
    const askCompliment = await req('POST', '/api/ask', { token: seekToken, body: { question: 'you are very helpful' } });
    check('Ask AI takes a compliment graciously', askCompliment.json.intent === 'chat' && /thank you|thanks/i.test(askCompliment.json.answer), JSON.stringify(askCompliment.json));
    const askFeeling = await req('POST', '/api/ask', { token: seekToken, body: { question: 'I am tired today' } });
    check('Ask AI responds to "I am tired" with empathy, not a search', askFeeling.json.intent === 'chat' && askFeeling.json.jobs.length === 0 && /sorry|hear you|hope/i.test(askFeeling.json.answer), JSON.stringify(askFeeling.json));
    const askAge = await req('POST', '/api/ask', { token: seekToken, body: { question: 'how old are you?' } });
    check('Ask AI answers "how old are you?" without claiming to be human', askAge.json.intent === 'chat' && /program|not a person/i.test(askAge.json.answer), JSON.stringify(askAge.json));
    const askFrom = await req('POST', '/api/ask', { token: seekToken, body: { question: 'where are you from?' } });
    check('Ask AI answers "where are you from?" (lives in the app, knows the towns)', askFrom.json.intent === 'chat' && /HomeWork237|Douala/i.test(askFrom.json.answer), JSON.stringify(askFrom.json));
    const askHelp = await req('POST', '/api/ask', { token: seekToken, body: { question: 'help' } });
    check('bare "help" explains what the AI can do', askHelp.json.intent === 'chat' && /find.*job|live/i.test(askHelp.json.answer), JSON.stringify(askHelp.json));
    const askGood = await req('POST', '/api/ask', { token: seekToken, body: { question: 'good' } });
    check('bare "good" is a chat reply, not a search', askGood.json.intent === 'chat' && askGood.json.jobs.length === 0, JSON.stringify(askGood.json));
    const askThanksAfterHouse = await req('POST', '/api/ask', { token: seekToken, body: { question: 'thank you', history: [{ role: 'user', text: 'room in Bonabéri' }, { role: 'assistant', text: 'Found the room.' }] } });
    check('"thank you" after a house question stays a chat reply (history topic must not leak into small talk)', askThanksAfterHouse.json.intent === 'chat' && askThanksAfterHouse.json.jobs.length === 0 && askThanksAfterHouse.json.houses.length === 0 && /welcome|anytime|pleasure/i.test(askThanksAfterHouse.json.answer), JSON.stringify(askThanksAfterHouse.json));
    const askUnknownMsg = await req('POST', '/api/ask', { token: seekToken, body: { question: 'I like football' } });
    check('unknown message ("I like football") gets a conversational fallback, not search results', askUnknownMsg.json.intent === 'chat' && /\?/.test(askUnknownMsg.json.answer) && /job|house/i.test(askUnknownMsg.json.answer) && askUnknownMsg.json.jobs.length === 0 && askUnknownMsg.json.houses.length === 0 && !/found no|no .* matching/i.test(askUnknownMsg.json.answer), JSON.stringify(askUnknownMsg.json));
    const askGibberish = await req('POST', '/api/ask', { token: seekToken, body: { question: 'asdfghjkl' } });
    check('gibberish gets the conversational fallback too', askGibberish.json.intent === 'chat' && /\?/.test(askGibberish.json.answer) && askGibberish.json.jobs.length === 0 && askGibberish.json.houses.length === 0, JSON.stringify(askGibberish.json));
    const askNight = await req('POST', '/api/ask', { token: seekToken, body: { question: 'good night, see you tomorrow' } });
    check('"good night, see you tomorrow" is a warm farewell, not a search', askNight.json.intent === 'chat' && askNight.json.jobs.length === 0, JSON.stringify(askNight.json));

    // --- Ask HomeWork AI: real LLM (Gemini), with rule-based fallback ----
    // Founder approved (2026-12-10): plug in a real AI model. server/llm.js
    // calls Gemini server-side only when LLM_API_KEY is set; otherwise the
    // rule-based advisor answers — every Ask check above runs with no key
    // set, so they ARE the no-key fallback test. The key never appears in
    // client code or in /health, only a boolean flag.
    const fs = require('fs');
    const llmSrc = fs.readFileSync(path.join(__dirname, '..', 'server', 'llm.js'), 'utf8');
    const indexSrc = fs.readFileSync(path.join(__dirname, '..', 'server', 'index.js'), 'utf8');
    const clientAppJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
    const clientIndex = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
    check('real LLM is server-side only (Gemini via LLM_API_KEY env, key as a header never in a URL, never in client code)', llmSrc.includes('LLM_API_KEY') && llmSrc.includes('x-goog-api-key') && llmSrc.includes('generativelanguage.googleapis.com') && llmSrc.includes('NEVER invent a listing') && llmSrc.includes('never claim to be human') && llmSrc.includes("|| 'gemini-3.5-flash'") && !llmSrc.includes('gemini-2.5-flash') && !clientAppJs.includes('LLM_API_KEY') && !clientIndex.includes('LLM_API_KEY') && indexSrc.includes("require('./llm')") && indexSrc.includes('llmConfigured()') && indexSrc.includes("intent: 'llm'"), llmSrc.slice(0, 200));
    check('health reports whether the LLM is configured, never the key', health.json.llmConfigured === false && !/LLM_API_KEY|AIza/i.test(JSON.stringify(health.json)), JSON.stringify(health.json));
    // Unit checks on the LLM module itself (in-process, stub fetch, no network).
    const llm = require('../server/llm');
    check('LLM module reports not configured with no key', llm.llmConfigured() === false);
    process.env.LLM_API_KEY = 'test-key-for-unit-check';
    const mockFetch = async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'Mock model answer about the plumber job.' }] } }] }) });
    const mockAnswer = await llm.askLlm({ question: 'plumber in Douala', lang: 'en', history: [], jobs: [{ title: 'Plumber needed in Douala', category: 'Plumbing', city: 'Douala', pay_amount: 25000 }], houses: [] }, mockFetch);
    check('mocked model returns its answer text', mockAnswer === 'Mock model answer about the plumber job.', String(mockAnswer));
    const llmPrompt = JSON.stringify(llm.buildLlmContents({ question: 'my budget is 50000, show me houses', lang: 'en', history: [{ role: 'user', text: 'hello' }], jobs: [], houses: [{ title: 'House for rent', house_type: 'Apartment', city: 'Yaoundé', price_amount: 120000 }], budget: 50000, budgetKind: 'house', city: null }));
    check('model prompt carries the real live listings, real prices and the stated budget', llmPrompt.includes('House for rent') && llmPrompt.includes('120,000') && llmPrompt.includes('50,000') && llmPrompt.includes('hello'), llmPrompt.slice(0, 300));
    const failAnswer = await llm.askLlm({ question: 'plumber in Douala', lang: 'en', history: [], jobs: [], houses: [] }, async () => { throw new Error('model down'); });
    check('model failure returns null so the caller falls back to the rule-based advisor', failAnswer === null);
    const badAnswer = await llm.askLlm({ question: 'plumber in Douala', lang: 'en', history: [], jobs: [], houses: [] }, async () => ({ ok: false, json: async () => ({}) }));
    check('non-200 model reply returns null (fallback, not an error to the user)', badAnswer === null);
    delete process.env.LLM_API_KEY;
    // End-to-end: a second server with a key + a mock Gemini endpoint
    // answers via the model (intent 'llm'); when the mock dies, the same
    // server falls back to the rule-based advisor instead of erroring.
    const http = require('http');
    const mockLlm = http.createServer((mq, mr) => { let b = ''; mq.on('data', (c) => { b += c; }); mq.on('end', () => { mr.writeHead(200, { 'Content-Type': 'application/json' }); mr.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'MOCK MODEL: the plumber job in Douala pays 25,000 FCFA.' }] } }] })); }); });
    await new Promise((r) => mockLlm.listen(0, '127.0.0.1', r));
    const mockPort = mockLlm.address().port;
    const LLM_PORT = 18082; const LLM_BASE = `http://127.0.0.1:${LLM_PORT}`;
    const llmServer = spawn('node', [path.join(__dirname, '..', 'server', 'index.js')], { cwd: path.join(__dirname, '..'), env: { ...process.env, DATABASE_URL: 'pgmem', JWT_SECRET: 'test-secret', PORT: String(LLM_PORT), OWNER_EMAIL: 'owner-test@gmail.com', LLM_API_KEY: 'test-key', LLM_API_BASE: `http://127.0.0.1:${mockPort}/v1beta` }, stdio: 'pipe' });
    let llmUp = false;
    for (let i = 0; i < 60; i++) { try { const r = await fetch(LLM_BASE + '/health'); if (r.ok) { llmUp = true; break; } } catch (_) { /* not up yet */ } await new Promise((r) => setTimeout(r, 500)); }
    check('second server boots with a (mock) LLM key', llmUp);
    if (llmUp) {
      const llmHealth = await (await fetch(LLM_BASE + '/health')).json();
      check('mock-key server reports llmConfigured true', llmHealth.llmConfigured === true, JSON.stringify(llmHealth));
      const regLlm = await fetch(LLM_BASE + '/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Llm Test', username: 'llmtest', email: 'llm@gmail.com', password: 'Secret123!', role: 'seeker', city: 'Douala' }) });
      const regLlmJson = await regLlm.json();
      check('mock-LLM server registers a seeker', regLlm.status === 201 && !!regLlmJson.token, JSON.stringify(regLlmJson));
      const askLlmRes = await fetch(LLM_BASE + '/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + regLlmJson.token }, body: JSON.stringify({ question: 'plumber in Douala' }) });
      const askLlmJson = await askLlmRes.json();
      check('with a key, a real question is answered by the model (intent llm, mock text)', askLlmRes.status === 200 && askLlmJson.intent === 'llm' && askLlmJson.answer.includes('MOCK MODEL'), JSON.stringify(askLlmJson));
      await new Promise((r) => mockLlm.close(r));
      const askLlmDown = await fetch(LLM_BASE + '/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + regLlmJson.token }, body: JSON.stringify({ question: 'plumber in Douala' }) });
      const askLlmDownJson = await askLlmDown.json();
      check('when the model is down, /api/ask falls back to the rule-based advisor instead of erroring', askLlmDown.status === 200 && askLlmDownJson.intent === 'search' && /no .* matching|found no/i.test(askLlmDownJson.answer), JSON.stringify(askLlmDownJson));
    }
    llmServer.kill();

    // --- ID-card number: hashed, last-4 only, never in plain text --------
    // LOOSE check, by the founder's decision (2026-12-08): there is no
    // single CNI format, so any number that looks plausibly like an ID
    // card number is approved (6–20 chars, at least 6 digits); only
    // too-short, digit-free or gibberish values are rejected.
    const idBad = await req('PATCH', '/api/profile', { token: seekToken, form: (() => { const fd = new FormData(); fd.append('idCardNumber', 'abc'); return fd; })() });
    check('too-short ID number is rejected (400)', idBad.status === 400);
    const idBad2 = await req('PATCH', '/api/profile', { token: seekToken, form: (() => { const fd = new FormData(); fd.append('idCardNumber', '12345'); return fd; })() });
    check('5-digit ID number is rejected (400)', idBad2.status === 400);
    const idBad3 = await req('PATCH', '/api/profile', { token: seekToken, form: (() => { const fd = new FormData(); fd.append('idCardNumber', 'CE123'); return fd; })() });
    check('region code with too few digits is rejected (400)', idBad3.status === 400);
    for (const [label, num, last4] of [['8-digit CNI', '12345678', '5678'], ['9-digit CNI', '123456789', '6789'], ['10-digit CNI', '1234567890', '7890'], ['17-digit 2025 CNI', '12345678901234567', '4567'], ['lowercase + spaces', 'ce 123 456 789', '6789'], ['7-digit (loose: any plausible length)', '1234567', '4567'], ['11-digit (loose)', '12345678901', '8901'], ['12-digit (loose)', '123456789012', '9012'], ['letters + digits (loose)', 'AB1234567', '4567'], ['dashes (loose)', '1234-5678-90', '7890']]) {
      const f = new FormData(); f.append('idCardNumber', num);
      const r = await req('PATCH', '/api/profile', { token: seekToken, form: f });
      check('CNI form accepted: ' + label, r.status === 200 && r.json.has_id_card === true && r.json.id_card_last4 === last4, JSON.stringify(r.json));
    }
    const idForm = new FormData(); idForm.append('idCardNumber', 'CE123456789');
    const idOk = await req('PATCH', '/api/profile', { token: seekToken, form: idForm });
    check('ID number gives the verified badge + last 4 only', idOk.status === 200 && idOk.json.has_id_card === true && idOk.json.id_card_last4 === '6789', JSON.stringify(idOk.json));
    check('full ID number and hash are never returned', !JSON.stringify(idOk.json).includes('CE123456789') && !('id_card_number_hash' in idOk.json), JSON.stringify(idOk.json));
    const idProfile = await req('GET', `/api/profile/${seekId}`);
    check('public profile shows the badge, never the number', idProfile.json.has_id_card === true && !JSON.stringify(idProfile.json).includes('CE123456789'), JSON.stringify(idProfile.json));

    // --- Payments REMOVED (founder decision 2026-12-08) ----------------------
    // Listings offer only APPLY and SEND MESSAGE. The /api/payments endpoints
    // are gone (404), and no MTN / Orange Money text may remain in the served
    // client files.
    const payGone1 = await req('POST', '/api/payments', { token: seekToken, body: { listingType: 'job', listingId: jobId, amount: 5000, method: 'MTN', phone: '690000002' } });
    check('POST /api/payments is gone (404)', payGone1.status === 404, JSON.stringify(payGone1.json));
    const payGone2 = await req('GET', '/api/payments', { token: empToken });
    check('GET /api/payments returns no payment list', payGone2.status === 404 || !(payGone2.json && Array.isArray(payGone2.json.items)), 'status=' + payGone2.status);
    const payGone3 = await req('PATCH', '/api/payments/00000000-0000-0000-0000-000000000000', { token: empToken, body: { status: 'confirmed' } });
    check('PATCH /api/payments/:id is gone (404)', payGone3.status === 404, JSON.stringify(payGone3.json));
    const servedPage = await req('GET', '/');
    const servedAppJs = await req('GET', '/app.js');
    check('served app.js has no payment flow (no MTN / Orange Money / /api/payments / payForm / loadPayments)',
      servedAppJs.status === 200 && !servedAppJs.text.includes('MTN') && !servedAppJs.text.includes('Orange Money') && !servedAppJs.text.includes('/api/payments') && !servedAppJs.text.includes('payForm') && !servedAppJs.text.includes('payBox') && !servedAppJs.text.includes('loadPayments') && !servedAppJs.text.includes('myPayments') && !servedAppJs.text.includes('payTitle'),
      servedAppJs.text.slice(0, 200));
    check('served index.html has no payment section (no MY PAYMENTS / paymentsList / MTN)',
      servedPage.status === 200 && !servedPage.text.includes('MY PAYMENTS') && !servedPage.text.includes('paymentsList') && !servedPage.text.includes('MTN') && !servedPage.text.includes('Orange Money'),
      servedPage.text.slice(0, 200));
    check('listing detail still offers Apply and Send Message',
      servedAppJs.text.includes("t('sendMessage')") && servedAppJs.text.includes("t('applyTitle')") && !servedAppJs.text.includes('reelApply'),
      'apply/message markers missing');

    // --- Saved searches ------------------------------------------------------
    const ss = await req('POST', '/api/saved-searches', { token: seekToken, body: { query: 'plumber', city: 'Douala', listingType: 'job' } });
    check('seeker saves a search', ss.status === 201);
    const ssList = await req('GET', '/api/saved-searches', { token: seekToken });
    check('saved search counts live matches', ssList.json.items.length === 1 && ssList.json.items[0].match_count >= 1, JSON.stringify(ssList.json));
    const ssDel = await req('DELETE', `/api/saved-searches/${ss.json.id}`, { token: seekToken });
    check('seeker deletes a saved search', ssDel.json.deleted === true);

    // --- Reports -------------------------------------------------------------
    const rep1 = await req('POST', '/api/reports', { token: seekToken, body: { targetType: 'listing', targetId: jobId, reason: 'Test report — not a real problem.' } });
    check('seeker can report a listing', rep1.status === 201);

    const save = await req('POST', '/api/saved/toggle', { token: seekToken, body: { type: 'job', id: jobId } });
    check('seeker saves the job', save.json.saved === true);
    const saved = await req('GET', '/api/saved', { token: seekToken });
    check('saved list contains the job', saved.json.items.length === 1);

    // --- Applications + ratings -------------------------------------------
    const apply = await req('POST', `/api/jobs/${jobId}/apply`, { token: seekToken, body: { message: 'I can start tomorrow.' } });
    check('seeker applies to the job', apply.status === 201);
    const appId = apply.json.id;
    const applyDup = await req('POST', `/api/jobs/${jobId}/apply`, { token: seekToken, body: { message: 'Again' } });
    check('duplicate application is rejected (409)', applyDup.status === 409);

    // Edit what you wrote — the application chat lets the seeker change
    // their message while the employer has not decided yet.
    const editApp = await req('PATCH', `/api/applications/${appId}`, { token: seekToken, body: { message: 'I can start tomorrow, and I have my own tools.' } });
    check('seeker edits their own pending application message', editApp.status === 200 && editApp.json.message === 'I can start tomorrow, and I have my own tools.');
    const editAppOther = await req('PATCH', `/api/applications/${appId}`, { token: empToken, body: { message: 'Hacked' } });
    check('employer cannot edit the seeker application (403)', editAppOther.status === 403);
    const editAppEmpty = await req('PATCH', `/api/applications/${appId}`, { token: seekToken, body: { message: '   ' } });
    check('empty application message is rejected (400)', editAppEmpty.status === 400);

    const rateEarly = await req('POST', '/api/ratings', { token: seekToken, body: { applicationId: appId, stars: 5, comment: 'Too early' } });
    check('cannot rate before acceptance (400)', rateEarly.status === 400);

    const accept = await req('PATCH', `/api/applications/${appId}/status`, { token: empToken, body: { status: 'accepted' } });
    check('employer accepts the application', accept.json.status === 'accepted');
    const editAfterDecision = await req('PATCH', `/api/applications/${appId}`, { token: seekToken, body: { message: 'Too late to change' } });
    check('application message cannot be edited after the employer decided (400)', editAfterDecision.status === 400);
    const rate = await req('POST', '/api/ratings', { token: seekToken, body: { applicationId: appId, stars: 5, comment: 'Paid on time, fair boss.' } });
    check('seeker rates the employer after acceptance', rate.status === 201);
    const profile = await req('GET', `/api/profile/${empId}`);
    check('employer profile shows the rating', profile.json.rating_avg === 5 && profile.json.rating_count === 1, JSON.stringify(profile.json));
    check('public profile shows phone + email so people can reach them (founder decision 2026-12-10)', profile.json.email === 'amina@gmail.com' && profile.json.phone === '690000001', JSON.stringify(profile.json));

    // --- Star ratings: one rating per rater, average out of 5 -----------
    // Rating the same person again updates your earlier rating instead of
    // stacking a second one, so the average is never inflated by repeats.
    const rateAgain = await req('POST', '/api/ratings', { token: seekToken, body: { applicationId: appId, stars: 3, comment: 'Changed my mind.' } });
    check('rating the same person again updates instead of stacking (200)', rateAgain.status === 200 && rateAgain.json.stars === 3, JSON.stringify(rateAgain.json));
    const profileUpdated = await req('GET', `/api/profile/${empId}`);
    check('profile average follows the updated rating, count stays 1', profileUpdated.json.rating_avg === 3 && profileUpdated.json.rating_count === 1, JSON.stringify(profileUpdated.json));
    // A second rater: the average is the mean of every rating received.
    // (3 + 5) / 2 = 4.0 — the same mean rule as (4 + 5 + 2 + 1) / 4 = 3.0.
    const seek2 = await req('POST', '/api/auth/register', { body: { name: 'Marie', email: 'marie@gmail.com', password: 'Secret123!', role: 'seeker', city: 'Douala' } });
    check('second seeker registers', seek2.status === 201);
    const seek2Token = seek2.json.token;
    // City is no longer asked at sign-up — Marie adds it later in
    // Profile (the in-app completion prompt), so her application still
    // carries her city for the employer.
    const seek2City = await req('PATCH', '/api/profile', { token: seek2Token, form: (() => { const fd = new FormData(); fd.append('city', 'Douala'); return fd; })() });
    check('second seeker adds a city later in Profile', seek2City.status === 200 && seek2City.json.city === 'Douala', JSON.stringify(seek2City.json));
    const applySecond = await req('POST', `/api/jobs/${jobId}/apply`, { token: seek2Token, body: { message: 'I can do this job too.' } });
    check('second seeker applies to the same job', applySecond.status === 201);
    const acceptSecond = await req('PATCH', `/api/applications/${applySecond.json.id}/status`, { token: empToken, body: { status: 'accepted' } });
    check('employer accepts the second application', acceptSecond.json.status === 'accepted');
    const rateSecond = await req('POST', '/api/ratings', { token: seek2Token, body: { applicationId: applySecond.json.id, stars: 5, comment: 'Great boss.' } });
    check('second seeker rates the employer', rateSecond.status === 201);
    const profileAvg = await req('GET', `/api/profile/${empId}`);
    check('profile average is the mean of all ratings (3 and 5 -> 4.0, 2 ratings)', profileAvg.json.rating_avg === 4 && profileAvg.json.rating_count === 2, JSON.stringify(profileAvg.json));

    // --- Profile picture, skills, ID badge (prototype parity) --------------
    const avatarForm = new FormData();
    avatarForm.append('skills', 'Plumbing, Driving');
    avatarForm.append('hasIdCard', 'true');
    avatarForm.append('avatar', new Blob([PNG], { type: 'image/png' }), 'avatar.png');
    const avatar = await req('PATCH', '/api/profile', { token: seekToken, form: avatarForm });
    check('seeker uploads a profile picture + skills + ID badge', avatar.status === 200 && !!avatar.json.avatar_url && avatar.json.skills === 'Plumbing, Driving' && avatar.json.has_id_card === true, JSON.stringify(avatar.json));
    let avatarUrl = avatar.json.avatar_url;
    const avatarPath = avatarUrl.startsWith('http') ? new URL(avatarUrl).pathname : avatarUrl;
    const avatarServes = await req('GET', avatarPath);
    check('uploaded profile photo file serves (200)', avatarServes.status === 200, avatarUrl);
    const seekProfilePublic = await req('GET', `/api/profile/${seekId}`);
    check('public profile returns the photo, skills and ID badge', seekProfilePublic.json.avatar_url === avatarUrl && seekProfilePublic.json.skills === 'Plumbing, Driving' && seekProfilePublic.json.has_id_card === true, JSON.stringify(seekProfilePublic.json));

    // --- Social profile: cover banner upload + applications stat --------
    const bannerForm = new FormData();
    bannerForm.append('banner', new Blob([PNG], { type: 'image/png' }), 'banner.png');
    const banner = await req('PATCH', '/api/profile', { token: seekToken, form: bannerForm });
    check('seeker uploads a profile banner', banner.status === 200 && !!banner.json.banner_url, JSON.stringify(banner.json));
    const bannerUrl = banner.json.banner_url;
    const bannerPath = bannerUrl.startsWith('http') ? new URL(bannerUrl).pathname : bannerUrl;
    const bannerServes = await req('GET', bannerPath);
    check('uploaded banner file serves (200)', bannerServes.status === 200, bannerUrl);
    const seekProfile2 = await req('GET', `/api/profile/${seekId}`);
    check('public profile returns the banner + applications count', seekProfile2.json.banner_url === bannerUrl && typeof seekProfile2.json.applications === 'number', JSON.stringify(seekProfile2.json));
    const bannerRemoveForm = new FormData();
    bannerRemoveForm.append('removeBanner', 'true');
    const bannerRemove = await req('PATCH', '/api/profile', { token: seekToken, form: bannerRemoveForm });
    check('seeker removes their banner — banner_url clears to null', bannerRemove.status === 200 && bannerRemove.json.banner_url === null, JSON.stringify(bannerRemove.json));
    const seekProfile3 = await req('GET', `/api/profile/${seekId}`);
    check('public profile shows no banner after removal', seekProfile3.json.banner_url === null, JSON.stringify(seekProfile3.json));
    // INSTANT PHOTO SAVE (2026-12-10, founder: "when you tap your
    // profile it should just give you the prompt immediately to enter
    // your photos… it shows edit… without actually going down to tap
    // direct edit profile"). A pick from the avatar sheet saves at
    // once — PATCH with JUST the avatar file, no other fields — so the
    // server must accept a photo-only update and keep everything else.
    const instantForm = new FormData();
    instantForm.append('avatar', new Blob([PNG], { type: 'image/png' }), 'avatar2.png');
    const instant = await req('PATCH', '/api/profile', { token: seekToken, form: instantForm });
    check('avatar-only PATCH saves at once and keeps name + skills (instant photo save)', instant.status === 200 && !!instant.json.avatar_url && instant.json.skills === 'Plumbing, Driving' && instant.json.name === 'Serge', JSON.stringify(instant.json));
    avatarUrl = instant.json.avatar_url; // the instant save replaced the photo — later checks use the new URL

    // --- Job with company + ID/clean-record flags, house with type ---------
    const jobFlags = await req('POST', '/api/jobs', { token: empToken, form: photoForm({ title: 'Driver needed', description: 'Drive a delivery van.', company: 'Akwa Logistics', location: 'Akwa', city: 'Douala', pay_amount: '30000', pay_period: 'day', id_required: 'true', clean_record: 'true' }) });
    check('job stores company + ID/clean-record flags', jobFlags.status === 201 && jobFlags.json.company === 'Akwa Logistics' && jobFlags.json.id_required === true && jobFlags.json.clean_record === true, JSON.stringify(jobFlags.json));
    const houseType = await req('POST', '/api/houses', { token: landToken, form: photoForm({ title: 'Studio in Akwa', description: 'Small studio.', location: 'Akwa', city: 'Douala', price_amount: '45000', price_period: 'month', rooms: '1', house_type: 'Studio' }) });
    check('house stores its type', houseType.status === 201 && houseType.json.house_type === 'Studio', JSON.stringify(houseType.json));

    // --- Listing photo replace/remove: a failed swap must not lose the old photo
    const driverJobId = jobFlags.json.id;
    const driverPhoto = jobFlags.json.photo_url;
    const driverPhotoPath = driverPhoto.startsWith('http') ? new URL(driverPhoto).pathname : driverPhoto;
    const driverPhotoServes = await req('GET', driverPhotoPath);
    check('job photo file serves (200)', driverPhotoServes.status === 200, driverPhoto);
    const corruptForm = new FormData();
    corruptForm.append('photo', new Blob([Buffer.from('this is not an image at all')], { type: 'image/png' }), 'bad.png');
    const corruptReplace = await req('PATCH', `/api/jobs/${driverJobId}`, { token: empToken, form: corruptForm });
    check('replacing a photo with an unreadable image fails in plain words (500)', corruptReplace.status === 500 && /could not be read/i.test(corruptReplace.json.error || ''), JSON.stringify(corruptReplace.json));
    const driverAfterBad = (await req('GET', '/api/jobs?mine=true', { token: empToken })).json.items.find((j) => j.id === driverJobId);
    check('a failed photo replacement keeps the old photo', !!driverAfterBad && driverAfterBad.photo_url === driverPhoto, JSON.stringify(driverAfterBad));
    const oldStillServes = await req('GET', driverPhotoPath);
    check('old photo file still serves after a failed replacement', oldStillServes.status === 200);
    const replaceForm = photoForm({ title: 'Driver needed' });
    const replace = await req('PATCH', `/api/jobs/${driverJobId}`, { token: empToken, form: replaceForm });
    check('employer replaces the job photo', replace.status === 200 && !!replace.json.photo_url && replace.json.photo_url !== driverPhoto, JSON.stringify(replace.json));
    const newPhotoPath = replace.json.photo_url.startsWith('http') ? new URL(replace.json.photo_url).pathname : replace.json.photo_url;
    const newServes = await req('GET', newPhotoPath);
    check('replacement photo file serves (200)', newServes.status === 200, replace.json.photo_url);
    const oldGone = await req('GET', driverPhotoPath);
    check('old photo file is deleted after a successful replacement', oldGone.status === 404);
    const removeJobPhoto = await req('PATCH', `/api/jobs/${driverJobId}`, { token: empToken, form: (() => { const fd = new FormData(); fd.append('removePhoto', 'true'); return fd; })() });
    check('employer removes the job photo on edit', removeJobPhoto.status === 200 && removeJobPhoto.json.photo_url === null, JSON.stringify(removeJobPhoto.json));
    const replacedGone = await req('GET', newPhotoPath);
    check('removed job photo file is gone from storage (404)', replacedGone.status === 404);

    // --- Endless scroll: paging, popular tabs, near me ---------------------
    const coordJob = await req('POST', '/api/jobs', { token: empToken, form: photoForm({ title: 'Plumber needed in Bonabéri', description: 'Fix a kitchen sink.', category: 'Plumbing', location: 'Bonabéri', city: 'Douala', pay_amount: '35000', pay_period: 'per job', latitude: '4.05', longitude: '9.70' }) });
    check('job stores its location coordinates', coordJob.status === 201 && Number(coordJob.json.latitude) === 4.05 && Number(coordJob.json.longitude) === 9.70, JSON.stringify(coordJob.json));
    const page1 = await req('GET', '/api/jobs?limit=1&offset=0');
    check('feed paging: first page returns 1 of 3 with hasMore', page1.json.items.length === 1 && page1.json.total === 3 && page1.json.hasMore === true, JSON.stringify(page1.json));
    const page2 = await req('GET', '/api/jobs?limit=1&offset=1');
    check('feed paging: second page returns a different listing', page2.json.items.length === 1 && page2.json.items[0].id !== page1.json.items[0].id && page2.json.hasMore === true, JSON.stringify(page2.json));
    const page3 = await req('GET', '/api/jobs?limit=1&offset=2');
    check('feed paging: last page has no more', page3.json.items.length === 1 && page3.json.hasMore === false, JSON.stringify(page3.json));
    const catJobs = await req('GET', '/api/jobs?category=Plumbing');
    check('category filter returns only plumber jobs', catJobs.json.items.length === 2 && catJobs.json.items.every(j => j.title.includes('Plumber')), JSON.stringify(catJobs.json));
    const popular = await req('GET', '/api/popular');
    check('popular jobs are built from real listings', popular.json.jobs.some(j => j.name === 'Plumbing' && j.count === 2), JSON.stringify(popular.json));
    const near = await req('GET', '/api/jobs?lat=4.05&lng=9.7');
    check('near me: closest job first with a distance, never coordinates', near.json.items.length >= 1 && near.json.items[0].id === coordJob.json.id && typeof near.json.items[0].distance_km === 'number' && !JSON.stringify(near.json).includes('"latitude"'), JSON.stringify(near.json));
    const badCoords = await req('POST', '/api/jobs', { token: empToken, form: photoForm({ title: 'Bad coords job', description: 'x', location: 'Akwa', city: 'Douala', pay_amount: '1000', latitude: '999', longitude: '9.7' }) });
    check('invalid coordinates are rejected (400)', badCoords.status === 400);

    // --- Social: likes, featured row, profile listings grid --------------
    const likeNoAuth = await req('POST', '/api/likes/toggle', { body: { type: 'job', id: jobId } });
    check('liking needs a login (401)', likeNoAuth.status === 401);
    const likeBad = await req('POST', '/api/likes/toggle', { token: seekToken, body: { type: 'job', id: '00000000-0000-0000-0000-000000000000' } });
    check('liking a missing listing is rejected (404)', likeBad.status === 404);
    const like1 = await req('POST', '/api/likes/toggle', { token: seekToken, body: { type: 'job', id: jobId } });
    check('seeker likes the job', like1.json.liked === true && like1.json.count === 1, JSON.stringify(like1.json));
    const feedLiked = await req('GET', '/api/jobs', { token: seekToken });
    check('feed shows the like count + liked by me', feedLiked.json.items.some(j => j.id === jobId && j.like_count === 1 && j.liked === true), JSON.stringify(feedLiked.json.items.map(j => [j.id, j.like_count, j.liked])));
    const like2 = await req('POST', '/api/likes/toggle', { token: seekToken, body: { type: 'job', id: jobId } });
    check('seeker unlikes the job', like2.json.liked === false && like2.json.count === 0, JSON.stringify(like2.json));
    const featured = await req('GET', '/api/featured');
    check('featured row returns the newest jobs and houses', featured.json.jobs.length >= 2 && featured.json.houses.length >= 1 && featured.json.jobs[0].title && !JSON.stringify(featured.json).includes('"latitude"'), JSON.stringify(featured.json));
    const empProfile = await req('GET', `/api/profile/${empId}`);
    check('employer profile lists their jobs in the grid', Array.isArray(empProfile.json.listings) && empProfile.json.listings.some(l => l.type === 'job' && l.title.includes('Plumber') && l.pay_amount), JSON.stringify(empProfile.json.listings));
    const landProfile = await req('GET', `/api/profile/${landId}`);
    check('landlord profile lists their houses in the grid', Array.isArray(landProfile.json.listings) && landProfile.json.listings.some(l => l.type === 'house' && l.title.includes('Studio')), JSON.stringify(landProfile.json.listings));

    // --- Messages + delete rules ------------------------------------------
    const msg = await req('POST', '/api/messages', { token: seekToken, body: { receiverId: empId, listingType: 'job', listingId: jobId, body: 'Hello, I applied for the plumbing job.' } });
    check('seeker messages the employer', msg.status === 201);
    const msgId = msg.json.id;
    const empInbox = await req('GET', '/api/messages', { token: empToken });
    check('employer sees the message', empInbox.json.items.length >= 1 && empInbox.json.items.some(m => (m.body || '').includes('plumbing job')));
    // --- Read ticks: employer opens the thread, seeker sees ✓✓ Seen ------
    const markRead = await req('POST', '/api/messages/read', { token: empToken, body: { otherUserId: seekId } });
    check('employer marks the thread as read', markRead.json.read >= 1, JSON.stringify(markRead.json));
    const seekInbox = await req('GET', '/api/messages', { token: seekToken });
    check('seeker sees the message marked as read', seekInbox.json.items.some(m => m.id === msgId && m.read_at), JSON.stringify(seekInbox.json.items.map(m => [m.id, m.read_at])));
    // ENDLESS CHAT (2026-12-08): the founder could only send one message —
    // the thread composer broke after the first send and replies never
    // arrived. The server must let both sides send many messages in a
    // row in the same thread, and both must see all of them in order.
    const chatBackAndForth = [
      [empToken, seekId, 'Yes, it is still available. When can you start?'],
      [seekToken, empId, 'I can start on Monday morning.'],
      [empToken, seekId, 'Perfect, see you Monday at 8am in Bonaberi.'],
      [seekToken, empId, 'Great, thank you! I will bring my tools.'],
      [empToken, seekId, 'You are welcome. See you then!'],
    ];
    for (const [tok, rid, body] of chatBackAndForth) {
      const r = await req('POST', '/api/messages', { token: tok, body: { receiverId: rid, body } });
      check(`chat message sends (201): "${body.slice(0, 30)}…"`, r.status === 201, JSON.stringify(r.json));
    }
    const seekThread = await req('GET', '/api/messages', { token: seekToken });
    const empThread = await req('GET', '/api/messages', { token: empToken });
    const threadBodies = seekThread.json.items.map(m => m.body || '');
    check('endless chat: seeker sees all 6 messages in order, both directions', seekThread.json.items.length >= 6 && threadBodies[0].includes('plumbing job') && threadBodies[threadBodies.length - 1].includes('See you then'), JSON.stringify(threadBodies));
    check('endless chat: employer sees the same 6 messages in order', empThread.json.items.length >= 6 && empThread.json.items.map(m => m.body || '').join(' | ') === threadBodies.join(' | '), JSON.stringify(empThread.json.items.map(m => m.body)));
    const notifs = await req('GET', '/api/notifications', { token: empToken });
    check('employer has notifications (message + application + payment)', notifs.json.unread >= 2 && notifs.json.items.length >= 2, JSON.stringify(notifs.json));
    const notifRead = await req('POST', '/api/notifications/read-all', { token: empToken });
    check('notifications can be marked all read', notifRead.json.read === true);
    const notifs2 = await req('GET', '/api/notifications', { token: empToken });
    check('unread count is zero after marking read', notifs2.json.unread === 0);

    // --- Notification settings + saved-search alerts (2026-12-08) --------
    // The founder asked for phone-style notifications. A plain website
    // cannot push to a closed phone — that needs the mobile app later —
    // so the website version is: in-app bell + badge, a 30 s live poll,
    // browser pop-ups while the site is open (with permission), per-type
    // on/off settings, and alerts when a new listing matches a saved
    // search. Turning a type off must really stop that kind of alert.
    const nsDefaults = await req('GET', '/api/notification-settings', { token: seekToken });
    check('notification settings default to all types on, browser alerts off',
      nsDefaults.status === 200 && nsDefaults.json.messages === true && nsDefaults.json.new_listings === true && nsDefaults.json.applications === true && nsDefaults.json.saved_searches === true && nsDefaults.json.browser === false, JSON.stringify(nsDefaults.json));
    await req('POST', '/api/notifications/read-all', { token: seekToken });
    const nsOff = await req('PATCH', '/api/notification-settings', { token: seekToken, body: { messages: false, saved_searches: false } });
    check('seeker turns off message + saved-search alerts (other types stay on)',
      nsOff.json.messages === false && nsOff.json.saved_searches === false && nsOff.json.new_listings === true, JSON.stringify(nsOff.json));
    const ss2 = await req('POST', '/api/saved-searches', { token: seekToken, body: { query: 'plumber', city: 'Douala', listingType: 'job' } });
    check('seeker saves a plumber search in Douala', ss2.status === 201);
    const quietJob = await req('POST', '/api/jobs', { token: empToken, form: photoForm({ title: 'Plumber needed in Deido', description: 'Fix taps.', location: 'Deido', city: 'Douala', pay_amount: '25000', pay_period: 'per job' }) });
    check('employer posts a matching plumber job', quietJob.status === 201);
    const seekNotifsOff = await req('GET', '/api/notifications', { token: seekToken });
    check('with saved-search alerts off, the matching job creates no saved_search notification',
      !seekNotifsOff.json.items.some(n => n.kind === 'saved_search'), JSON.stringify(seekNotifsOff.json.items.map(n => n.kind)));
    const nsOn = await req('PATCH', '/api/notification-settings', { token: seekToken, body: { saved_searches: true } });
    check('seeker turns saved-search alerts back on', nsOn.json.saved_searches === true, JSON.stringify(nsOn.json));
    const loudJob = await req('POST', '/api/jobs', { token: empToken, form: photoForm({ title: 'Plumber needed in Akwa', description: 'Fix a leaking pipe.', location: 'Akwa', city: 'Douala', pay_amount: '30000', pay_period: 'per job' }) });
    check('employer posts a second matching plumber job', loudJob.status === 201);
    const seekNotifsOn = await req('GET', '/api/notifications', { token: seekToken });
    check('with saved-search alerts on, the matching job creates a saved_search notification',
      seekNotifsOn.json.items.some(n => n.kind === 'saved_search' && (n.body || '').includes('Plumber needed in Akwa')), JSON.stringify(seekNotifsOn.json.items.map(n => [n.kind, n.body])));
    await req('POST', '/api/notifications/read-all', { token: seekToken });
    const quietMsg = await req('POST', '/api/messages', { token: empToken, body: { receiverId: seekId, body: 'Notification test — messages off.' } });
    check('employer sends a message while message alerts are off', quietMsg.status === 201);
    const seekNotifsMsgOff = await req('GET', '/api/notifications', { token: seekToken });
    check('with message alerts off, the message creates no notification',
      !seekNotifsMsgOff.json.items.some(n => n.kind === 'message' && (n.body || '').includes('messages off')), JSON.stringify(seekNotifsMsgOff.json.items.map(n => [n.kind, n.body])));
    const nsMsgOn = await req('PATCH', '/api/notification-settings', { token: seekToken, body: { messages: true, browser: true } });
    check('seeker turns message alerts + browser alerts back on', nsMsgOn.json.messages === true && nsMsgOn.json.browser === true, JSON.stringify(nsMsgOn.json));
    const loudMsg = await req('POST', '/api/messages', { token: empToken, body: { receiverId: seekId, body: 'Notification test — messages on.' } });
    check('employer sends a message while message alerts are on', loudMsg.status === 201);
    const seekNotifsMsgOn = await req('GET', '/api/notifications', { token: seekToken });
    check('with message alerts on, the message creates a notification',
      seekNotifsMsgOn.json.items.some(n => n.kind === 'message' && (n.body || '').includes('messages on')), JSON.stringify(seekNotifsMsgOn.json.items.map(n => [n.kind, n.body])));
    const notifPage = await req('GET', '/');
    check('notification settings UI is on the page (settings box, 4 switches, phone-alerts button, honest closed-phone note, PWA manifest)',
      notifPage.text.includes('id="notifSettingsBox"') && notifPage.text.includes('id="notifSetMessages"') && notifPage.text.includes('id="notifSetListings"') && notifPage.text.includes('id="notifSetApplications"') && notifPage.text.includes('id="notifSetSaved"') && notifPage.text.includes('id="notifBrowserBtn"') && notifPage.text.includes('data-i18n="notifPhoneNote"') && notifPage.text.includes('rel="manifest"') && notifPage.text.includes('manifest.webmanifest'),
      notifPage.text.slice(0, 200));
    const notifManifest = await req('GET', '/manifest.webmanifest');
    check('PWA manifest serves (installable, for home-screen alerts later)', notifManifest.status === 200 && /HomeWork237/.test(notifManifest.text), notifManifest.text.slice(0, 120));
    const sitemap = await req('GET', '/sitemap.xml');
    check('sitemap.xml serves a urlset with the homepage', sitemap.status === 200 && /<urlset/.test(sitemap.text) && /homework237\.onrender\.com\//.test(sitemap.text) && !/<!DOCTYPE html>/.test(sitemap.text), sitemap.text.slice(0, 200));
    const robots = await req('GET', '/robots.txt');
    check('robots.txt allows all crawling and names the sitemap', robots.status === 200 && /User-agent: \*/.test(robots.text) && /Allow: \//.test(robots.text) && /Sitemap: https:\/\/homework237\.onrender\.com\/sitemap\.xml/.test(robots.text) && !/Disallow: \//.test(robots.text) && !/<!DOCTYPE html>/.test(robots.text), robots.text.slice(0, 200));
    check('homepage carries meta (canonical, keywords, robots index/follow, OG/Twitter, no Search Console tag)',
      notifPage.text.includes('rel="canonical" href="https://homework237.onrender.com/"') && notifPage.text.includes('name="keywords"') && notifPage.text.includes('name="robots" content="index, follow"') && !notifPage.text.includes('google-site-verification') && notifPage.text.includes('property="og:title"') && notifPage.text.includes('name="twitter:card"'),
      notifPage.text.slice(0, 200));
    check('message carries the sender avatar + name', empInbox.json.items[0].sender_name === 'Serge' && empInbox.json.items[0].sender_avatar_url === avatarUrl, JSON.stringify(empInbox.json.items[0]));
    const empApps = await req('GET', '/api/applications', { token: empToken });
    check('employer applications carry seeker city + ID badge', empApps.json.items.length >= 1 && empApps.json.items[0].seeker_city === 'Douala' && 'seeker_has_id_card' in empApps.json.items[0], JSON.stringify(empApps.json.items[0]));
    const empDeleteMsg = await req('DELETE', `/api/messages/${msgId}`, { token: empToken });
    check('employer cannot delete the seeker’s message (403)', empDeleteMsg.status === 403);
    const seekDeleteMsg = await req('DELETE', `/api/messages/${msgId}`, { token: seekToken });
    check('seeker deletes their own message', seekDeleteMsg.json.deleted === true);

    // --- Voice note in Messages ------------------------------------------------
    const wav = (() => { // minimal silent WAV (44-byte header + 160 bytes of silence)
      const buf = Buffer.alloc(204);
      buf.write('RIFF', 0); buf.writeUInt32LE(196, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
      buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(8000, 24);
      buf.writeUInt32LE(8000, 28); buf.writeUInt16LE(1, 32); buf.writeUInt16LE(8, 34); buf.write('data', 36);
      buf.writeUInt32LE(160, 40); return buf;
    })();
    const voiceForm = new FormData();
    voiceForm.append('audio', new Blob([wav], { type: 'audio/wav' }), 'voice.wav');
    voiceForm.append('receiverId', empId);
    voiceForm.append('listingType', 'job');
    voiceForm.append('listingId', jobId);
    const voice = await req('POST', '/api/messages/voice', { token: seekToken, form: voiceForm });
    check('seeker sends a voice note', voice.status === 201 && !!voice.json.audio_url, JSON.stringify(voice.json));
    const voicePath = voice.json.audio_url.startsWith('http') ? new URL(voice.json.audio_url).pathname : voice.json.audio_url;
    const voiceServes = await req('GET', voicePath);
    check('voice note file serves (200)', voiceServes.status === 200, voice.json.audio_url);
    const empInbox2 = await req('GET', '/api/messages', { token: empToken });
    check('employer receives the voice note with an audio URL', empInbox2.json.items.some(m => m.audio_url), JSON.stringify(empInbox2.json.items.map(m => m.audio_url)));

    // --- Profile photo removal: the URL must clear, not dangle -----------
    const avatarRemoveForm = new FormData(); avatarRemoveForm.append('removeAvatar', 'true');
    const avatarRemove = await req('PATCH', '/api/profile', { token: seekToken, form: avatarRemoveForm });
    check('seeker removes their profile photo — avatar_url clears to null', avatarRemove.status === 200 && avatarRemove.json.avatar_url === null, JSON.stringify(avatarRemove.json));
    const avatarGone = await req('GET', avatarPath);
    check('removed profile photo file is gone from storage (404)', avatarGone.status === 404);
    const seekProfileAfterRemove = await req('GET', `/api/profile/${seekId}`);
    check('public profile shows no photo after removal', seekProfileAfterRemove.json.avatar_url === null, JSON.stringify(seekProfileAfterRemove.json));

    // --- Status flow: taken listings disappear -----------------------------
    const taken = await req('PATCH', `/api/houses/${houseId}/status`, { token: landToken, body: { status: 'taken' } });
    check('landlord marks house taken', taken.json.status === 'taken');
    const houseFeed = await req('GET', '/api/houses');
    check('taken house is hidden from the public feed', !houseFeed.json.items.some(h => h.id === houseId));
    const myHouses = await req('GET', '/api/houses?mine=true', { token: landToken });
    check('landlord still sees their own taken house', myHouses.json.items.some(h => h.id === houseId));

    // Photo remove on edit.
    const noPhoto = await req('PATCH', `/api/houses/${houseId}`, { token: landToken, form: (() => { const fd = new FormData(); fd.append('removePhoto', 'true'); return fd; })() });
    check('landlord removes the house photo on edit', noPhoto.status === 200 && noPhoto.json.photo_url === null, JSON.stringify(noPhoto.json));

    // --- Delete cascade ----------------------------------------------------
    const seekDeleteJob = await req('DELETE', `/api/listings/job/${jobId}`, { token: seekToken });
    check('seeker cannot delete the employer’s job (403)', seekDeleteJob.status === 403);
    const delJob = await req('DELETE', `/api/listings/job/${jobId}`, { token: empToken });
    check('employer deletes their own job', delJob.json.deleted === true);
    const appsAfter = await req('GET', '/api/applications', { token: empToken });
    check('deleting the job removed its applications', appsAfter.json.items.length === 0);
    const savedAfter = await req('GET', '/api/saved', { token: seekToken });
    check('deleting the job removed its saved copies', savedAfter.json.items.length === 0);
    const feedAfter = await req('GET', '/api/jobs');
    check('deleted job is gone from the feed', !feedAfter.json.items.some(j => j.id === jobId));
    const mineAfter = await req('GET', '/api/jobs?mine=true', { token: empToken });
    check('deleted job is gone from the owner’s own-posts list too', !mineAfter.json.items.some(j => j.id === jobId));

    // Seeker withdraws an application (second job, to test the path).
    const job2 = await req('POST', '/api/jobs', { token: empToken, form: photoForm({ title: 'Painter needed', description: 'Paint two rooms.', location: 'Deïdo', city: 'Douala', pay_amount: '20000', pay_period: 'per job' }) });
    const job2Id = job2.json.id;
    const apply2 = await req('POST', `/api/jobs/${job2Id}/apply`, { token: seekToken, body: { message: 'I paint well.' } });
    const withdraw = await req('DELETE', `/api/applications/${apply2.json.id}`, { token: seekToken });
    check('seeker withdraws their own application', withdraw.json.deleted === true);

    // --- Admin + contact ----------------------------------------------------
    const adminNo = await req('GET', '/api/admin/overview', { token: seekToken });
    check('non-founder cannot open admin (403)', adminNo.status === 403);
    const admin = await req('GET', '/api/admin/overview', { token: ownerToken });
    check('founder admin sees users, jobs, houses', admin.status === 200 && admin.json.users.length >= 5 && admin.json.users.some(u => u.email === 'tfa@gmail.com') && admin.json.houses.length >= 1, JSON.stringify(Object.keys(admin.json)));
    check('founder admin sees reports (no payments field), and ID last-4 only (no hash)', admin.json.reports.length >= 1 && !('payments' in admin.json) && !JSON.stringify(admin.json.users).includes('id_card_number_hash'), JSON.stringify(admin.json));
    const contact = await req('POST', '/api/contact', { body: { name: 'Visitor', email: 'v@gmail.com', message: 'How do I join?' } });
    check('contact form saves a message', contact.status === 201);
    const delContact = await req('DELETE', `/api/contact/${contact.json.id}`, { token: ownerToken });
    check('founder deletes a contact message', delContact.json.deleted === true);

    // --- Forgot password: token flow, owner reset link, no email leak -----
    const forgotNoUser = await req('POST', '/api/auth/forgot-password', { body: { email: 'nobody@gmail.com' } });
    check('forgot password never reveals whether an email exists', forgotNoUser.status === 200 && /if an account exists/i.test(forgotNoUser.json.message), JSON.stringify(forgotNoUser.json));
    const forgot = await req('POST', '/api/auth/forgot-password', { body: { email: 'serge@gmail.com' } });
    check('forgot password returns the same message for a real account', forgot.status === 200 && /if an account exists/i.test(forgot.json.message), JSON.stringify(forgot.json));
    const adminAfterForgot = await req('GET', '/api/admin/overview', { token: ownerToken });
    check('founder admin sees the pending reset request', adminAfterForgot.json.reset_requests.length >= 1 && adminAfterForgot.json.reset_requests.some(r => r.email === 'serge@gmail.com'), JSON.stringify(adminAfterForgot.json.reset_requests));
    const resetLink = await req('POST', '/api/admin/reset-link', { token: ownerToken, body: { email: 'serge@gmail.com' } });
    check('owner creates a one-use reset link', resetLink.status === 200 && resetLink.json.resetLink.startsWith('/?reset='), JSON.stringify(resetLink.json));
    const token = resetLink.json.resetLink.replace('/?reset=', '');
    const reset = await req('POST', '/api/auth/reset-password', { body: { token, password: 'Newpass123!' } });
    check('reset with a valid token sets the new password', reset.status === 200 && reset.json.ok === true, JSON.stringify(reset.json));
    const loginNew = await req('POST', '/api/auth/login', { body: { email: 'serge@gmail.com', password: 'Newpass123!' } });
    check('login works with the new password', loginNew.status === 200 && !!loginNew.json.token, JSON.stringify(loginNew.json));
    // The reset bumped the token version, so the pre-reset token is
    // now invalid by design — later tests use the fresh token.
    seekToken = loginNew.json.token;
    const loginOld = await req('POST', '/api/auth/login', { body: { email: 'serge@gmail.com', password: 'Secret123!' } });
    check('old password stops working after reset', loginOld.status === 401, JSON.stringify(loginOld.json));
    const resetReuse = await req('POST', '/api/auth/reset-password', { body: { token, password: 'Another123!' } });
    check('a used reset token is rejected', resetReuse.status === 400, JSON.stringify(resetReuse.json));
    const resetBad = await req('POST', '/api/auth/reset-password', { body: { token: 'deadbeef', password: 'Another123!' } });
    check('an invalid reset token is rejected', resetBad.status === 400, JSON.stringify(resetBad.json));

    // --- Forgot password: 6-digit code (the ONLY code in the app) --------
    // No code at sign-up or log-in — this flow is forgot password only.
    // The test mailer (MAIL_TRANSPORT=stream) captures the mail in
    // memory, so the code is read back from /api/__test__/last-email.
    const readLastCode = async () => {
      const m = await req('GET', '/api/__test__/last-email');
      const text = (m.json && m.json.text) || '';
      const hit = text.match(/(\d{6})/);
      return { sent: !!(m.json && m.json.sent), subject: (m.json && m.json.subject) || '', code: hit ? hit[1] : null, text };
    };
    // The token-flow forgot call just above created a code for serge
    // less than a second ago — wait out the resend gap first.
    await new Promise((r) => setTimeout(r, 1200));
    const forgotCode = await req('POST', '/api/auth/forgot-password', { body: { email: 'serge@gmail.com' } });
    check('forgot password sends a 6-digit code (neutral message, no account leak)', forgotCode.status === 200 && /6-digit code/i.test(forgotCode.json.message || ''), JSON.stringify(forgotCode.json));
    const mail1 = await readLastCode();
    check('the code email is plain and clear: code, what it is for, 10-minute expiry, never share it', mail1.sent === true && !!mail1.code && /password reset code/i.test(mail1.subject || '') && /expires in 10 minutes/i.test(mail1.text) && /never share/i.test(mail1.text), JSON.stringify({ subject: mail1.subject, code: mail1.code ? 'present' : null }));
    const resetWrongCode = await req('POST', '/api/auth/reset-password-with-code', { body: { identifier: 'serge@gmail.com', code: mail1.code === '000000' ? '111111' : '000000', password: 'Codepass123!', passwordConfirm: 'Codepass123!' } });
    check('a wrong code is rejected (400) and sets no new password', resetWrongCode.status === 400, JSON.stringify(resetWrongCode.json));
    const resetWithCode = await req('POST', '/api/auth/reset-password-with-code', { body: { identifier: 'serge@gmail.com', code: mail1.code, password: 'Codepass123!', passwordConfirm: 'Codepass123!' } });
    check('the correct code sets the new password', resetWithCode.status === 200 && resetWithCode.json.ok === true, JSON.stringify(resetWithCode.json));
    const loginCodePass = await req('POST', '/api/auth/login', { body: { email: 'serge@gmail.com', password: 'Codepass123!' } });
    check('log-in works with the code-reset password', loginCodePass.status === 200 && !!loginCodePass.json.token, JSON.stringify(loginCodePass.json));
    seekToken = loginCodePass.json.token;
    const loginPreCodePass = await req('POST', '/api/auth/login', { body: { email: 'serge@gmail.com', password: 'Newpass123!' } });
    check('the pre-code password stops working after the code reset', loginPreCodePass.status === 401, JSON.stringify(loginPreCodePass.json));
    const resetReuseCode = await req('POST', '/api/auth/reset-password-with-code', { body: { identifier: 'serge@gmail.com', code: mail1.code, password: 'Another123!', passwordConfirm: 'Another123!' } });
    check('a used code cannot be reused (single-use)', resetReuseCode.status === 400, JSON.stringify(resetReuseCode.json));
    const resetUnknown = await req('POST', '/api/auth/reset-password-with-code', { body: { identifier: 'nobody@gmail.com', code: '123456', password: 'Another123!', passwordConfirm: 'Another123!' } });
    check('code reset for an unknown account is a generic 400 (no leak)', resetUnknown.status === 400 && /not correct or has expired/i.test(resetUnknown.json.error || ''), JSON.stringify(resetUnknown.json));
    // Resend rate limit: a fresh code, then an immediate second ask is
    // a 429; after the resend gap (1 s in tests) a new code arrives.
    // (Wait out the gap first: the code above was sent <1 s ago.)
    await new Promise((r) => setTimeout(r, 1200));
    const forgotAgain = await req('POST', '/api/auth/forgot-password', { body: { email: 'serge@gmail.com' } });
    check('a second forgot ask creates a fresh code', forgotAgain.status === 200, JSON.stringify(forgotAgain.json));
    const forgotTooSoon = await req('POST', '/api/auth/forgot-password', { body: { email: 'serge@gmail.com' } });
    check('asking for another code too soon is rate-limited (429)', forgotTooSoon.status === 429 && /wait/i.test(forgotTooSoon.json.error || ''), JSON.stringify(forgotTooSoon.json));
    await new Promise((r) => setTimeout(r, 1200));
    const forgotAfterWait = await req('POST', '/api/auth/forgot-password', { body: { email: 'serge@gmail.com' } });
    check('after the resend gap a new code is sent', forgotAfterWait.status === 200, JSON.stringify(forgotAfterWait.json));
    const mail2 = await readLastCode();
    const resetAfterResend = await req('POST', '/api/auth/reset-password-with-code', { body: { identifier: 'serge@gmail.com', code: mail2.code, password: 'Resendpass123!', passwordConfirm: 'Resendpass123!' } });
    check('the resent code works', resetAfterResend.status === 200 && resetAfterResend.json.ok === true, JSON.stringify(resetAfterResend.json));
    const loginResendPass = await req('POST', '/api/auth/login', { body: { email: 'serge@gmail.com', password: 'Resendpass123!' } });
    check('log-in works with the resent-code password', loginResendPass.status === 200 && !!loginResendPass.json.token, JSON.stringify(loginResendPass.json));
    seekToken = loginResendPass.json.token;
    // Wrong-code attempts: 5 wrong tries burn the code — even the
    // right code afterwards is refused. (Wait out the resend gap
    // first: the previous code was sent less than a second ago.)
    await new Promise((r) => setTimeout(r, 1200));
    await req('POST', '/api/auth/forgot-password', { body: { email: 'serge@gmail.com' } });
    await new Promise((r) => setTimeout(r, 1200));
    const mail3 = await readLastCode();
    const wrongCode = mail3.code === '111111' ? '222222' : '111111';
    for (let i = 0; i < 5; i++) {
      const w = await req('POST', '/api/auth/reset-password-with-code', { body: { identifier: 'serge@gmail.com', code: wrongCode, password: 'Another123!', passwordConfirm: 'Another123!' } });
      check('wrong code attempt ' + (i + 1) + ' of 5 is rejected', w.status === 400, JSON.stringify(w.json));
    }
    const resetAfterBurn = await req('POST', '/api/auth/reset-password-with-code', { body: { identifier: 'serge@gmail.com', code: mail3.code, password: 'Another123!', passwordConfirm: 'Another123!' } });
    check('after 5 wrong attempts even the right code is refused', resetAfterBurn.status === 400 && /too many wrong attempts/i.test(resetAfterBurn.json.error || ''), JSON.stringify(resetAfterBurn.json));

    // --- Site-wide language setting -----------------------------------------
    // Language lives on the profile (users.language) and in localStorage
    // ('hw237_lang'); the client sends it with Ask so answers follow the
    // UI language, and a question in another language still answers in
    // that language (detection wins over the hint when they disagree).
    const langBad = await req('PATCH', '/api/profile', { token: seekToken, form: (() => { const fd = new FormData(); fd.append('language', 'xx'); return fd; })() });
    check('invalid language is rejected (400)', langBad.status === 400, JSON.stringify(langBad.json));
    const langPidgin = await req('PATCH', '/api/profile', { token: seekToken, form: (() => { const fd = new FormData(); fd.append('language', 'pidgin'); return fd; })() });
    check('seeker sets language to Pidgin on the profile', langPidgin.status === 200 && langPidgin.json.language === 'pidgin', JSON.stringify(langPidgin.json));
    const mePidgin = await req('GET', '/api/auth/me', { token: seekToken });
    check('me returns the saved language', mePidgin.json.language === 'pidgin', JSON.stringify(mePidgin.json));
    const frUser = await req('POST', '/api/auth/register', { body: { name: 'Fatou', email: 'fatou@gmail.com', password: 'Secret123!', role: 'seeker', city: 'Douala', language: 'fr' } });
    check('register stores the chosen language', frUser.status === 201 && frUser.json.user.language === 'fr', JSON.stringify(frUser.json));
    const askLangFr = await req('POST', '/api/ask', { token: seekToken, body: { question: 'painter in Douala', lang: 'fr' } });
    check('Ask follows the UI language hint (fr)', askLangFr.status === 200 && askLangFr.json.lang === 'fr', JSON.stringify(askLangFr.json));
    const askLangPi = await req('POST', '/api/ask', { token: seekToken, body: { question: 'painter in Douala', lang: 'pidgin' } });
    check('Ask follows the UI language hint (pidgin)', askLangPi.status === 200 && askLangPi.json.lang === 'pidgin', JSON.stringify(askLangPi.json));
    const askLangBad = await req('POST', '/api/ask', { token: seekToken, body: { question: 'painter in Douala', lang: 'xx' } });
    check('Ask ignores an invalid language hint', askLangBad.status === 200 && askLangBad.json.lang === 'en', JSON.stringify(askLangBad.json));
    const askLangDetect = await req('POST', '/api/ask', { token: seekToken, body: { question: 'plombier à Douala', lang: 'en' } });
    check('Ask still answers in the question language when it differs from the UI', askLangDetect.status === 200 && askLangDetect.json.lang === 'fr', JSON.stringify(askLangDetect.json));
    const langBack = await req('PATCH', '/api/profile', { token: seekToken, form: (() => { const fd = new FormData(); fd.append('language', 'en'); return fd; })() });
    check('language can be switched back to English', langBack.status === 200 && langBack.json.language === 'en');

    // --- Frontend is served -------------------------------------------------
    const page = await req('GET', '/');
    check('landing page serves (HTML, mentions HomeWork237)', page.status === 200 && page.text.includes('HomeWork237'));
    check('Home has no Ask AI box — a small ASK AI button sits at the edge of the sticky search bar', !page.text.includes('askBox') && !page.text.includes('askInput') && !page.text.includes('askChat') && page.text.includes('askAiHomeBtn') && page.text.includes('ASK AI'));
    // AI OFF HOME (2026-12-09, founder: "the AI feature on the homepage
    // should go too — it can just appear at the edge of the search bar
    // with 'Ask AI' which now opens the chat with AI"). No askBox /
    // askInput / askChat / askChips on Home any more; a small ASK AI
    // pill sits at the edge of the sticky search bar and opens the AI
    // thread in Messages, where the adviser still works (same /api/ask,
    // same 40px thread composer).
    const stylesCssCompact = await req('GET', '/styles.css');
    const appJsAsk = await req('GET', '/app.js');
    check('Ask AI is a small button on the search bar, not a box on Home: no askBox/askInput/askChat/askChips, compact ASK AI pill, AI thread still in Messages', !page.text.includes('id="askBox"') && !page.text.includes('askInput') && !page.text.includes('askChat') && !page.text.includes('askChips') && page.text.includes('askAiHomeBtn') && stylesCssCompact.text.includes('.ask-ai-btn') && stylesCssCompact.text.includes('height: 30px') && appJsAsk.text.includes("$('#askAiHomeBtn').addEventListener('click'") && appJsAsk.text.includes('openThread(AI_PARTNER_ID') && stylesCssCompact.text.includes('.thread-send { width: 40px; height: 40px; min-height: 40px;'));
    // COMPACT POST CARDS + NO REEL + APPLICATIONS IN MESSAGES
    // (2026-12-09, same build — founder: "the posts too should not be
    // that big… make the homepage a little less crowded", "the reel
    // feature is useless remove it too", "my applications should go
    // to the messages tab… remove applications from the homepages").
    check('Post cards are compact: 140px photo, tight body, small type, 14px radius, 0.6rem feed gap', stylesCssCompact.text.includes('.listing-card img { width: 100%; height: 140px;') && stylesCssCompact.text.includes('.listing-body { padding: 0.6rem 0.75rem 0.7rem; }') && stylesCssCompact.text.includes('.listing-card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px;') && stylesCssCompact.text.includes('.feed { display: grid; gap: 0.6rem; }'));
    check('Reel is gone entirely: no reel tab, reel feed, reel cards or reel mode in page, app.js or CSS', !page.text.includes('reelFeed') && !page.text.includes('feedModeReel') && !page.text.includes('REEL') && !appJsAsk.text.includes('renderReel') && !appJsAsk.text.includes('reelCard') && !appJsAsk.text.includes('setFeedMode') && !appJsAsk.text.includes('feedMode') && !stylesCssCompact.text.includes('.reel-feed') && !stylesCssCompact.text.includes('.reel-card'));
    check('Applications live in the Messages tab, not on the homepages: clear APPLICATIONS section with sent + received lists, withdraw/accept/reject/message still wired', page.text.includes('appsSection') && page.text.includes('appsMineList') && page.text.includes('appsReceivedList') && page.text.includes('data-i18n="appsTitle"') && !page.text.includes('seekerAppsHome') && !page.text.includes('employerApps') && appJsAsk.text.includes('renderSeekerApplications') && appJsAsk.text.includes('renderEmployerApplications') && appJsAsk.text.includes("t('withdraw')") && appJsAsk.text.includes("t('acceptBtn')") && appJsAsk.text.includes("t('rejectBtn')"));
    check('cache-buster is v=20261208at so phones pick up this build', page.text.includes('v=20261208at'));
    check('"Find Work" is now "Find a Job" everywhere user-visible (founder 2026-12-10): hero, CTA, role card, dashboard heading, title/meta/og/twitter, manifests and settings lead say Find a Job in EN, Trouver un emploi in FR, Find Job in Pidgin — and no user-visible Find Work remains', page.text.includes('FIND A JOB.') && page.text.includes('FIND A JOB') && !page.text.includes('FIND WORK') && page.text.includes('<title>HomeWork237 — Find a Job. Find a Home.</title>') && page.text.includes('Find a job. Find a home. Without being cheated.') && page.text.includes('find a job Douala') && appJsAsk.text.includes("heroL1: 'FIND A JOB.'") && appJsAsk.text.includes("heroCtaWork: 'FIND A JOB'") && appJsAsk.text.includes("roleWork: 'FIND A JOB'") && appJsAsk.text.includes("dashHomeSeeker: 'FIND A JOB OR FIND A HOME'") && appJsAsk.text.includes("pageTitle: 'HomeWork237 — Find a Job. Find a Home.'") && appJsAsk.text.includes("settingsAboutLead: 'HomeWork237 — find a job, find a home in Cameroon.'") && appJsAsk.text.includes("heroL1: 'TROUVER UN EMPLOI.'") && appJsAsk.text.includes("heroCtaWork: 'TROUVER UN EMPLOI'") && appJsAsk.text.includes("dashHomeSeeker: 'TROUVER UN EMPLOI OU UN LOGEMENT'") && appJsAsk.text.includes("heroL1: 'FIND JOB.'") && appJsAsk.text.includes("heroCtaWork: 'FIND JOB'") && !/FIND WORK|Find Work|find work/i.test(page.text) && !/'FIND WORK/.test(appJsAsk.text) && !/trouver un travail|TROUVER DU TRAVAIL/i.test(appJsAsk.text));
    // PROFILE — NO "VIEW AS OTHERS SEE IT" + NAME UNDER THE BANNER
    // (2026-12-10, founder: "I don't think you need to put the option
    // for see view as others see it… your profile should just come out
    // the way others see it" and "the banner is covering the name…
    // the name has to be either under the banner or on top of the
    // banner"). The preview button, its handler and its i18n keys are
    // gone entirely — the profile IS the public view, with EDIT PROFILE
    // to change it. The name block is stacked UNDER the banner (only
    // the round avatar overlaps the banner edge), so the name, handle,
    // role badge and blue tick can never be covered by the banner.
    check('profile has no view-as-others preview + name sits under the banner, never covered by it', !page.text.includes('profileViewPublicBtn') && !page.text.includes('VIEW AS OTHERS SEE IT') && !appJsAsk.text.includes('viewPublicBtn') && !appJsAsk.text.includes('profileViewPublicBtn') && page.text.includes('profileEditToggle') && appJsAsk.text.includes('profileHeaderHtml') && stylesCssCompact.text.includes('.profile-identity { display: flex; flex-direction: column;') && stylesCssCompact.text.includes('.profile-name-block { padding-bottom: 0; min-width: 0; width: 100%; }') && stylesCssCompact.text.includes('.banner-edit-btn {'));
    // MESSAGES — SINGLE HEADING + COMPACT APPLICATIONS (2026-12-09,
    // founder: "Messages should not appear twice… the application box
    // is too big… only shows what you applied for and the status of
    // approval"). The dashboard header (#dashTitle) already says
    // MESSAGES, so the second in-panel <h3> is gone (same fix on the
    // Menu tab, which had the same double heading); the Applications
    // lead line is gone too. Application rows are one compact line —
    // title, date, status pill (PENDING amber / ACCEPTED green /
    // DENIED red) — and tap to expand for the details (message,
    // withdraw / accept / reject / rate).
    check('Messages tab has one heading only and compact application rows with status pills', !page.text.includes('<h3 data-i18n="dashMessages">') && !page.text.includes('<h3 data-i18n="menuSettings">') && !page.text.includes('data-i18n="appsLead"') && page.text.includes('id="appsSection"') && page.text.includes('id="conversationsList"') && appJsAsk.text.includes('app-row-head') && stylesCssCompact.text.includes('.app-row-head') && stylesCssCompact.text.includes('.badge-pending') && stylesCssCompact.text.includes('.badge-accepted') && stylesCssCompact.text.includes('.badge-rejected') && stylesCssCompact.text.includes('.app-row.app-compact'));
    // APPLICATION AS A CHAT (2026-12-09 follow-up, founder: "Application
    // can be like a chat… when you tap it like enters and shows what
    // you wrote in your application where you can edit and delete and
    // do stuffs inside"). Tapping a compact row opens #appDetailView:
    // what was written as a chat bubble, Edit (PATCH /api/applications/:id,
    // seeker, pending only) + Withdraw/Delete + Message inside; employer
    // gets Accept / Reject / Message / View profile / rating inside.
    // The list itself stays one short line per application.
    check('Application opens like a chat: detail view, edit endpoint, withdraw/message inside', page.text.includes('id="appDetailView"') && page.text.includes('id="appDetailBackBtn"') && page.text.includes('data-i18n="backToApps"') && appJsAsk.text.includes('function openApplication(') && appJsAsk.text.includes('function closeAppDetail(') && appJsAsk.text.includes("openApplication(a, 'mine')") && appJsAsk.text.includes("openApplication(a, 'received')") && appJsAsk.text.includes("'/api/applications/' + encodeURIComponent(a.id), { method: 'PATCH'") && appJsAsk.text.includes("t('appYourMessage')") && stylesCssCompact.text.includes('.app-detail-head') && stylesCssCompact.text.includes('.app-edit-form'));
    // FILTER CONTROLS PRESENTABLE (2026-12-09, same pass — founder:
    // "this too"): NEAR ME / SAVE SEARCH / MAP VIEW were big chunky
    // blocks and the category pills were big and crowded. They are
    // now small neat pills (32px buttons, 0.72rem category pills,
    // 0.75rem feed pills) — same buttons, same handlers, same filters.
    const appJsFilter = await req('GET', '/app.js');
    check('Filter controls are small and presentable: compact NEAR ME / SAVE / MAP buttons and small feed pills, and the feed category pill rows are GONE', stylesCssCompact.text.includes('.search-actions .btn { padding: 0.3rem 0.65rem; font-size: 0.78rem;') && stylesCssCompact.text.includes('.feed-filter .chip { font-size: 0.75rem;') && page.text.includes('nearMeBtn') && page.text.includes('saveSearchBtn') && page.text.includes('mapToggleBtn') && appJsFilter.text.includes("saveSearch: '☆ SAVE SEARCH'") && appJsFilter.text.includes('toggleNearMe') && !page.text.includes('popularJobs') && !page.text.includes('popularHouses') && !page.text.includes('id="popularWrap"') && !appJsFilter.text.includes('renderPopular(') && page.text.includes('searchPopularJobs'));
    // STICKY SEARCH (2026-12-09, same build — founder: "make the
    // search bar more evident… suspend it at the top so you dont need
    // to scroll back up to search… but it should not be too large").
    // Slim sticky pill under the top bar, clear green border + shadow,
    // 34px input, "Search jobs and houses…" placeholder. No dedicated
    // Search tab was added — the four-tab structure (Home / Profile /
    // Messages / Menu) stays as agreed; the sticky bar does that job.
    check('Home search is a slim sticky bar at the top of the feed', stylesCssCompact.text.includes('.search-row { display: flex; gap: 0.5rem; align-items: center; position: sticky; top: 52px;') && stylesCssCompact.text.includes('#searchInput { border: 0; background: transparent; height: 34px;') && page.text.includes('Search jobs and houses') && appJsFilter.text.includes("searchPh: 'Search jobs and houses…") && page.text.includes('searchInput'));
    // EMPTY SEARCH ON EVERY RELOAD (2026-12-09, founder: "every time
    // I refresh it does this" — the search bar was filled with his
    // login email). Root cause: the Home search input had no name and
    // no autocomplete attribute, so the browser autofilled the saved
    // login email into it. Fix: autocomplete="off" on both search
    // inputs + clearSearchInputs() at boot, on load and on pageshow.
    // Recents stay as chips only, never written into the input value.
    check('Search bars are empty on every reload: autocomplete off on both search inputs, clearSearchInputs on boot/load/pageshow, no query restored from storage', page.text.includes('id="searchInput" name="search"') && page.text.includes('autocomplete="off"') && page.text.includes('id="searchTabInput" name="search"') && appJsFilter.text.includes('function clearSearchInputs()') && appJsFilter.text.includes("window.addEventListener('load', clearSearchInputs)") && appJsFilter.text.includes("window.addEventListener('pageshow', clearSearchInputs)") && appJsFilter.text.includes("state.feedQuery = ''") && !appJsFilter.text.includes("localStorage.getItem('hw237_feedQuery')") && !appJsFilter.text.includes("localStorage.getItem('hw237_search')"));
    // SEARCH TAB (2026-12-09, founder: "the search tab can resemble
    // that of instagram"): a 5th bottom tab 🔍 SEARCH with its own
    // panel — prominent search bar, recent searches + popular jobs /
    // houses underneath, results as you type from the same Home search
    // (state.feedQuery + loadFeed). Recents live only on the device.
    check('Search tab exists: 🔍 SEARCH bottom tab + Instagram-style panel (recents, popular, live results)', page.text.includes('data-tab="search"') && page.text.includes('tab-search') && page.text.includes('searchTabInput') && page.text.includes('searchRecents') && page.text.includes('searchPopularJobs') && page.text.includes('searchPopularHouses') && page.text.includes('searchResults') && appJsFilter.text.includes('renderSearchTab') && appJsFilter.text.includes('renderSearchResults') && appJsFilter.text.includes('RECENT_SEARCHES_KEY') && appJsFilter.text.includes('loadSearchPopular') && appJsFilter.text.includes("tabSearch: 'SEARCH'") && appJsFilter.text.includes("dashSearch: 'SEARCH JOBS & HOUSES'") && stylesCssCompact.text.includes('.search-tab-bar'));
    // AI ADVISER IN MESSAGES (2026-12-09): Ask HomeWork AI is pinned at
    // the top of the Messages list as a chat (not a person — it never
    // touches /api/messages) and opens a thread that shares the AI
    // thread's conversation and /api/ask. The thread composer asks the AI.
    const appJsAi = await req('GET', '/app.js');
    check('Ask HomeWork AI is in the Messages tab too: pinned AI chat row, shared history thread, composer asks the AI', appJsAi.text.includes('AI_PARTNER_ID') && appJsAi.text.includes('aiConvoRow') && appJsAi.text.includes('renderAiThread') && appJsAi.text.includes('isAiThread') && appJsAi.text.includes("partner.id === AI_PARTNER_ID") && appJsAi.text.includes("aiChatSub: 'AI ADVISOR") && appJsAi.text.includes("aiChatHello: 'Hello!") && appJsAi.text.includes('askHistory.length !== state.aiRenderedCount'));
    // AI fixes (2026-12-10): Back from the AI thread closes the thread
    // first (loadConversations alone returned early while a thread was
    // open, so Back did nothing); AI listing cards are kept in state so
    // the 5 s thread poll re-renders them instead of wiping them within
    // 5 seconds; the AI thread mic is speech-to-text, not a voice note.
    check('Back from the AI thread returns to the Messages list (thread closed first, then the list loads)', appJsAi.text.includes("showConversationsList(); setMsgSubTab('messages'); loadConversations();"));
    check('AI listing cards survive the thread poll (kept in state.aiLastResults and re-rendered)', appJsAi.text.includes('aiLastResults') && appJsAi.text.includes('state.aiLastResults = { jobs, houses') && appJsAi.text.includes('state.aiLastResults') && appJsAi.text.includes('Re-attach the last answer'));
    check('AI thread has voice input (speech-to-text for the AI, not a voice note to a person)', appJsAi.text.includes('SpeechRecognition') && appJsAi.text.includes('isAiThread()') && appJsAi.text.includes('askListening'));
    check('Ask chip 6 fallback no longer mentions paying for a house', !page.text.includes('Before paying for a house'));
    check('Ask is labelled Ask HomeWork AI (ASK AI button on the search bar, ASK HOMEWORK AI + AI ADVISOR in the Messages AI thread)', page.text.includes('ASK AI') && appJsAi.text.includes("askTitle: 'ASK HOMEWORK AI'") && appJsAi.text.includes("aiChatSub: 'AI ADVISOR"));
    check('Ask AI button + near me + endless scroll markers are on the page', page.text.includes('askAiHomeBtn') && page.text.includes('nearMeBtn') && page.text.includes('feedSentinel') && page.text.includes('useMyLocationBtn'));
    check('forgot password + reset forms are on the page (code step: 6-digit code input + resend button, no reset link text)', page.text.includes('forgotForm') && page.text.includes('resetForm') && page.text.includes('Forgot password?') && page.text.includes('id="resetCode"') && page.text.includes('id="resetResendBtn"') && page.text.includes('SEND CODE') && !page.text.includes('SEND RESET LINK'));
    const appJs = await req('GET', '/app.js');
    const seekProfileNoPosts = await req('GET', '/api/profile/' + encodeURIComponent(seekId), { token: seekToken });
    check('seeker profile has NO posts section: the seeker does not post, so his profile shows no listings at all — the client renders no posts tab/grid for a seeker (own tab lands on REVIEWS, public view shows no grid), only applications, reviews and gold-star rating', seekProfileNoPosts.status === 200 && seekProfileNoPosts.json.role === 'seeker' && Array.isArray(seekProfileNoPosts.json.listings) && seekProfileNoPosts.json.listings.length === 0 && appJs.text.includes("if ((full.role || '').toLowerCase() === 'seeker') postsWrap.innerHTML = ''") && appJs.text.includes("if (isSeeker && seg === 'posts') { seg = 'reviews'; state.profileSegment = 'reviews'; }") && appJs.text.includes("b.classList.toggle('hidden', isSeeker && isPostsBtn)") && appJs.text.includes("if (posts) posts.classList.toggle('hidden', isSeeker || seg !== 'posts')") && appJs.text.includes("(isSeekerProfile ? '' : profileGridHtml(profile.listings))") && appJs.text.includes("(role !== 'seeker' ? '<span><strong>' + esc(posts)"));
    check('Ask is labelled Ask HomeWork AI in all three languages (EN/FR/Pidgin titles, fail messages, no SMART HELPER or askTag left)', appJs.text.includes("askTitle: 'ASK HOMEWORK AI'") && appJs.text.includes("askTitle: 'DEMANDER À HOMEWORK AI'") && appJs.text.includes("askFail: 'Ask HomeWork AI could not answer") && appJs.text.includes("askFail: 'Ask HomeWork AI n’a pas pu") && !appJs.text.includes('SMART HELPER') && !appJs.text.includes('askTag'));
    check('app.js serves and handles ?dashboard=1 + new-tab register', appJs.status === 200 && appJs.text.includes('dashboard') && appJs.text.includes("window.open('about:blank'") && appJs.text.includes('/api/ask'));
    check('log-in also opens the dashboard in a new tab (register + login both window.open about:blank, both go to /?dashboard=1)', (appJs.text.match(/window\.open\('about:blank'/g) || []).length >= 2 && appJs.text.includes("dashTab.location.href = '/?dashboard=1'") && appJs.text.includes("Login — POST /api/auth/login"));
    check('app.js wires endless scroll + near me + Ask AI button + forgot password code step', appJs.text.includes('IntersectionObserver') && appJs.text.includes('toggleNearMe') && appJs.text.includes('askAiHomeBtn') && appJs.text.includes('/api/auth/forgot-password') && appJs.text.includes('/api/auth/reset-password-with-code') && appJs.text.includes("t('forgotCodeLead')") && appJs.text.includes('wa.me/?text='));
    check('notifications poll live + browser alerts + per-type settings in all three languages (30 s poll, Notification API, settings endpoints, no fake closed-phone push)',
      appJs.text.includes('startNotifPolling') && appJs.text.includes('30000') && appJs.text.includes('showBrowserNotif') && appJs.text.includes("new Notification(") && appJs.text.includes("Notification.requestPermission") && appJs.text.includes('/api/notification-settings') && appJs.text.includes('loadNotifSettings') && appJs.text.includes('saveNotifSettings') && appJs.text.includes('enableBrowserNotifs') && appJs.text.includes("notifSettingsTitle: 'NOTIFICATION SETTINGS'") && appJs.text.includes("notifSettingsTitle: 'RÉGLAGES DES NOTIFICATIONS'") && appJs.text.includes("notifBrowserBtn: 'TURN ON PHONE ALERTS'") && appJs.text.includes("notifBrowserBtn: 'ACTIVER LES ALERTES TÉLÉPHONE'") && appJs.text.includes("notifBrowserBtn: 'ON PHONE ALERT DEM'") && appJs.text.includes('cannot wake your phone when it is closed'));
    check('app.js calls the real /health endpoint and shows plain-words photo errors + a listing-photo preview', appJs.text.includes("api('/health')") && appJs.text.includes('Your photo could not be saved') && appJs.text.includes("postPhoto').addEventListener('change'"));
    check('social feed markers are on the page (featured row, profile grid, ticks — no reel)', page.text.includes('featuredRow') && !page.text.includes('reelFeed') && !page.text.includes('feedModeReel') && appJs.text.includes('profileGridHtml') && appJs.text.includes('toggleLike') && appJs.text.includes('/api/likes/toggle') && appJs.text.includes('/api/featured') && appJs.text.includes('/api/messages/read') && appJs.text.includes('convo-unread'));
    check('language setting is on the page (top-bar select + menu buttons + dictionary)', page.text.includes('langSelectTop') && page.text.includes('data-lang-btn="fr"') && page.text.includes('data-lang-btn="pidgin"') && page.text.includes('data-i18n="languageSetting"') && appJs.text.includes('const I18N') && appJs.text.includes('setLanguage') && appJs.text.includes("localStorage.getItem('hw237_lang')") && appJs.text.includes("lang: currentLang"));
    check('language dictionaries cover French and Pidgin (hero + menu + save)', appJs.text.includes('TROUVER UN EMPLOI') && appJs.text.includes('FIND JOB') && appJs.text.includes('FIND HAUS') && appJs.text.includes('MESSAGE DEM') && appJs.text.includes('MA PROFILE') && appJs.text.includes('LANGUE'));
    check('loose ID hint is on the page (any plausible number, translated) — in Profile, not at sign-up', page.text.includes('data-i18n="idCardHint"') && page.text.includes('Any number printed on your ID card works') && page.text.includes('id="pfIdNumber"') && appJs.text.includes('idCardFormatError') && appJs.text.includes('translateServerError') && appJs.text.includes('does not look like an ID card number') && appJs.text.includes('N’importe quel numéro imprimé sur votre carte') && appJs.text.includes('Any number wey dem print for your ID card'));
    check('landing photos are the exact set the user picked (Yaoundé hero, Douala duplex, Yaoundé apartments, builders with plans)', page.text.includes('YAOUNDÉ · CAMEROON') && page.text.includes('Aerial view of Yaoundé, Cameroon') && page.text.includes('A modern 5-bedroom detached duplex in Douala, Cameroon') && page.text.includes('A luxury 4-bedroom apartment block in Yaoundé, Cameroon') && page.text.includes('Two builders in hard hats reviewing building plans on site') && !page.text.includes('Aerial view of Douala at sunset') && !page.text.includes('modern apartment complex in Lagos') && !page.text.includes('bright living room with African-style decor') && !page.text.includes('studying building plans on site') && !page.text.includes('A modern house in Abuja, Nigeria') && !page.text.includes('Houses on a residential street in Lagos, Nigeria'));
    check('landing photo labels name Cameroon places in EN/FR/Pidgin, with no Nigeria/Lagos/Lekki/Ikeja anywhere on the page or in app.js', appJs.text.includes("doualaTitle: 'YAOUNDÉ, CAMEROON'") && appJs.text.includes("doualaTitle: 'YAOUNDÉ, CAMEROUN'") && appJs.text.includes('DOUALA, CAMEROON') && appJs.text.includes('YAOUNDÉ, CAMEROON') && !page.text.includes('Nigeria') && !page.text.includes('Lagos') && !page.text.includes('Lekki') && !page.text.includes('Ikeja') && !appJs.text.includes('Nigeria') && !appJs.text.includes('Lagos') && !appJs.text.includes('Lekki') && !appJs.text.includes('Ikeja'));
    const stylesCss = await req('GET', '/styles.css');
    check('dashboard subtitle line is gone (no Near Douala / across Cameroon / newest-first row)', !appJs.text.includes('dashSubSeeker') && !appJs.text.includes('Near {city} and across Cameroon') && !appJs.text.includes('Près de {city} et partout au Cameroun') && !appJs.text.includes('Near {city} and for all Cameroon') && appJs.text.includes("$('#dashSub').textContent = ''") && appJs.text.includes('toggleNearMe') && stylesCss.status === 200 && stylesCss.text.includes('#dashSub:empty'));
    check('top bar is compact (slim padding, small logo, small language picker EN/FR/Pidgin, small top-bar buttons)', page.text.includes('<option value="en">EN</option>') && page.text.includes('<option value="fr">FR</option>') && page.text.includes('<option value="pidgin">Pidgin</option>') && stylesCss.text.includes('min-height: 48px') && stylesCss.text.includes('.topbar .btn { padding: 0.35rem 0.7rem; font-size: 0.8rem;') && stylesCss.text.includes('max-width: 5.4rem') && stylesCss.text.includes('.brand-logo { width: 32px; height: 32px;'));
    check('language picker reads EN not IN (wide picker with room for the arrow, no IN option anywhere) + way back to your account both ways (logo + Hi-name chip go to the dashboard when logged in, Menu has a VIEW LANDING PAGE link)', page.text.includes('<option value="en">EN</option>') && !page.text.includes('<option value="en">IN</option>') && !page.text.includes('>IN</option>') && stylesCss.text.includes('min-width: 4.4rem') && stylesCss.text.includes('max-width: 5.4rem') && stylesCss.text.includes('padding: 0.2rem 1.15rem 0.2rem 0.35rem') && page.text.includes('id="brandLink"') && !page.text.includes('class="brand" href="#" data-nav="landing"') && page.text.includes('<button class="user-chip hidden" type="button" id="userChip"') && page.text.includes('data-i18n="viewLandingPage"') && page.text.includes('data-nav="landing" data-i18n="viewLandingPage"') && appJs.text.includes("brandLink.addEventListener('click'") && appJs.text.includes("userChip.addEventListener('click'") && appJs.text.includes("if (state.user) goTo('app')") && appJs.text.includes('backToDashboard') && appJs.text.includes("viewLandingPage: 'VIEW LANDING PAGE'") && appJs.text.includes("viewLandingPage: 'VOIR LA PAGE D’ACCUEIL'") && appJs.text.includes("viewLandingPage: 'SEE LANDING PAGE'"));
    check('feed can never stick on "Loading listings…" (api() 30 s timeout, stale feedLoading lock cleared, render crash shows plain error + TRY AGAIN)', appJs.text.includes('AbortController') && appJs.text.includes('30000') && appJs.text.includes("t('apiTimeout')") && appJs.text.includes('feedLoadingSince') && appJs.text.includes('feedRetryBtn') && appJs.text.includes("t('tryAgain')") && appJs.text.includes('feedLoadedOnce'));
    // ENDLESS CHAT (2026-12-08): two client bugs made a chat stop after
    // one message. (1) openThread() set state.threadPartner, then
    // showTab('messages') called loadConversations(), whose
    // showConversationsList() nulled the partner — so the thread
    // composer always hit "Pick a conversation first" and could never
    // send again, and the thread showed ALL messages unfiltered.
    // (2) Nothing ever re-fetched the thread, so a reply sat invisible
    // until the thread was closed and reopened. Fixed: showTab and
    // loadConversations never touch an open thread; the thread polls
    // every 5 s and the list every 10 s (stopped on leave/logout,
    // skipped while hidden); the send button locks while sending and a
    // failed send re-fetches instead of losing the message.
    check('chat is endless in the client (open thread survives showTab, thread polls every 5 s, list polls every 10 s, send locks while sending, failed send re-fetches)', appJs.text.includes("if (tab === 'messages' && !state.threadPartner) { setMsgSubTab(state.msgSubTab || 'messages'); loadConversations(); loadApplications(); }") && appJs.text.includes('if (state.threadPartner) return;') && appJs.text.includes('startThreadPolling') && appJs.text.includes('setInterval(() => {') && appJs.text.includes('}, 5000)') && appJs.text.includes('}, 10000)') && appJs.text.includes('stopAllMsgPolling') && appJs.text.includes('sendBtn.disabled = true') && appJs.text.includes('msgLoadInFlight') && appJs.text.includes('visibilitychange'));
    // REGRESSION (2026-12-08): timeAgo() had a local `const t = <timestamp>`
    // shadowing the translator `t()`, so every listing newer than 7 days
    // threw "t is not a function" inside listingCard, renderFeed caught it
    // and showed "Could not load listings" with an empty feed — while
    // Featured (which never calls timeAgo) kept updating. The feed only
    // broke the day the first real listings were posted. Evaluate the real
    // function from the served app.js against fresh timestamps.
    {
      const m = appJs.text.match(/function timeAgo\(value\) \{[\s\S]*?\n\}/);
      let timeAgoOk = !!m;
      if (m) {
        const stubT = (key, vars) => key + (vars && vars.n != null ? ':' + vars.n : '');
        const fn = new Function('t', m[0] + '; return timeAgo;')(stubT);
        const now = Date.now();
        const outs = [fn(new Date(now - 30 * 1000).toISOString()), fn(new Date(now - 5 * 60 * 1000).toISOString()), fn(new Date(now - 2 * 3600 * 1000).toISOString()), fn(new Date(now - 3 * 86400 * 1000).toISOString()), fn(new Date(now - 10 * 86400 * 1000).toISOString())];
        timeAgoOk = outs[0] === 'justNow' && outs[1] === 'minAgo:5' && outs[2] === 'hAgo:2' && outs[3] === 'dAgo:3' && typeof outs[4] === 'string' && outs[4].length > 0;
      }
      check('REGRESSION timeAgo works for fresh listings (no shadowed t): just now / 5 min / 2 h / 3 d / old date all return text', timeAgoOk);
      check('REGRESSION landing preview defines distance before using it (no "distance is not defined" crash when listings exist)', /function renderLandingPreview\(\) \{[\s\S]*?const distance = item\.distance_km[\s\S]*?esc\(distance\)/.test(appJs.text));
    }
    check('refresh never drops a logged-in user to the landing page or the chooser (ui state saved in hw237_ui, ?dashboard=1 stripped, dashboard restored before loadMe, only an invalid token shows landing)', appJs.text.includes("localStorage.setItem('hw237_ui'") && appJs.text.includes('clearDashboardParam') && appJs.text.includes('restoreDashboard') && appJs.text.includes("return 'offline'") && appJs.text.includes("return 'invalid'") && appJs.text.includes("if (status === 'invalid') { showView('landing'); return; }") && appJs.text.includes('saveUiState'));
    check('tab switch replaces the list at once: loadFeed clears the feed DOM immediately and a stale fetch (feedGen) cannot paint the old tab', appJs.text.includes('state.feedGen = (state.feedGen || 0) + 1') && appJs.text.includes("if (feedEl) feedEl.innerHTML = ''") && appJs.text.includes('if (gen != null && gen !== state.feedGen) return;') && appJs.text.includes('await loadFeedPage(false, gen)'));
    check('landing preview never flashes a false empty state while loading (null sentinel kept, landingError shows unavailable instead)', appJs.text.includes('const items = isJobs ? landingData.jobs : landingData.houses;') && appJs.text.includes('let landingError = false') && appJs.text.includes("if (landingError) { status.textContent = t('landingUnavailable'); wrap.innerHTML = ''; return; }") && appJs.text.includes("if (items === null) { status.textContent = t('landingLoading'); wrap.innerHTML = ''; return; }") && !appJs.text.includes('(isJobs ? landingData.jobs : landingData.houses) || []'));
    check('refresh always lands straight on the Home feed, never on Menu/Settings (boot restores home, saved tab ignored on boot)', (appJs.text.match(/restoreDashboard\('home'\)/g) || []).length >= 3 && !appJs.text.includes("restoreDashboard(readUiState().tab") && !appJs.text.includes("restoreDashboard(savedUi.tab"));
    const googleNoSetup = await req('GET', '/api/auth/google');
    const fbNoSetup = await req('GET', '/api/auth/facebook');
    check('Google/Facebook sign-in answer "not set up yet" while no app keys are configured (no crash, email + password still works)', googleNoSetup.status === 400 && fbNoSetup.status === 400 && String(googleNoSetup.json && googleNoSetup.json.error || '').includes('not set up yet') && String(fbNoSetup.json && fbNoSetup.json.error || '').includes('not set up yet'));
    check('Google/Facebook buttons are REMOVED from the login + register forms (they did not work without app keys — email + password only now)', !page.text.includes('data-oauth="google"') && !page.text.includes('data-oauth="facebook"') && !page.text.includes('CONTINUE WITH GOOGLE') && !page.text.includes('CONTINUE WITH FACEBOOK') && !page.text.includes('OR CONTINUE WITH') && appJs.text.includes('oauth-token') && appJs.text.includes('oauth-2fa'));
    const forgotNoSender = await req('POST', '/api/auth/forgot-password', { body: { email: 'messaging-test-20261208@example.com' } });
    check('forgot-password email wired: /health reports emailConfigured, endpoint answers (stream test mailer configured here; on live it is false until the Gmail App Password is set)', typeof health.json.emailConfigured === 'boolean' && health.json.emailConfigured === true && forgotNoSender.status === 200 && /6-digit code/i.test(forgotNoSender.json.message || ''));
    check('Home tab reloads the feed if it never loaded', appJs.text.includes("if (!state.feedLoadedOnce && !state.feedLoading) loadFeed();"));
    check('employer/landlord Home shows the public feed too, not only their own posts (feedEmployer + feedLandlord, renderRoleFeed, browse-all labels in EN/FR/Pidgin)', page.text.includes('id="feedEmployer"') && page.text.includes('id="feedLandlord"') && page.text.includes('data-i18n="browseAllJobs"') && page.text.includes('data-i18n="browseAllHouses"') && page.text.includes('BROWSE ALL JOBS') && page.text.includes('BROWSE ALL HOUSES') && appJs.text.includes('function renderRoleFeed()') && appJs.text.includes("browseAllJobs: 'BROWSE ALL JOBS'") && appJs.text.includes("browseAllJobs: 'VOIR TOUS LES EMPLOIS'") && appJs.text.includes("browseAllJobs: 'SEE ALL WOK DEM'") && appJs.text.includes("browseAllHouses: 'BROWSE ALL HOUSES'") && appJs.text.includes("browseAllHouses: 'VOIR TOUS LES LOGEMENTS'") && appJs.text.includes("browseAllHouses: 'SEE ALL HAUS DEM'") && !page.text.includes('no public feed'));
    check('app.js/js is cache-busted so a phone cannot keep serving the pre-timeout build (app.js?v= + styles.css?v=)', page.text.includes('app.js?v=') && page.text.includes('styles.css?v=') && appJs.text.includes('renderRoleFeed()'));
    check('social feel reaches every tab (profile segments + folded edit form, WhatsApp chat list + tab badge, thread header, menu profile card)', page.text.includes('profile-segments') && page.text.includes('profileEditToggle') && page.text.includes('profilePostsWrap') && page.text.includes('profileRatingsWrap') && page.text.includes('profileSavedWrap') && page.text.includes('tabMsgBadge') && appJs.text.includes('convo-meta') && page.text.includes('threadPartnerAvatar') && page.text.includes('menuProfileCard') && page.text.includes('activityTitle') && appJs.text.includes('applyProfileSegment') && appJs.text.includes('updateTabMsgBadge') && appJs.text.includes('fillMenuProfile') && appJs.text.includes("profileSegment: 'posts'") && appJs.text.includes('MODIFIER MON PROFIL') && appJs.text.includes('CHANGE MA PROFILE') && stylesCss.text.includes('.profile-segments') && stylesCss.text.includes('.tab-badge') && stylesCss.text.includes('.thread-head'));
    check('Find Work card shows a builder at work in Cameroon, not the empty workshop (builder-at-work.jpg, carpenter-workshop gone)', page.text.includes('/images/builder-at-work.jpg') && page.text.includes('A builder laying bricks at work in Cameroon') && !page.text.includes('carpenter-workshop') && !page.text.includes("A carpenter's workshop"));
    const findWorkPhoto = await req('GET', '/images/builder-at-work.jpg');
    check('Find Work photo file serves as a real JPEG', findWorkPhoto.status === 200 && (findWorkPhoto.headers.get('content-type') || '').includes('image/jpeg'));
    // Anonymity guard: banned identity strings are built from char codes at
    // runtime so the public repo never contains them as searchable literals.
    const __BANNED_IDENTITY = [
      [78,74,79,68,90,69,75,65,32,77,65,82,67,45,82,79,68,78,69,89],
      [83,97,105,110,116,32,76,111,117,105,115,32,85,110,105,118,101,114,115,105,116,121,32,73,110,115,116,105,116,117,116,101],
      [109,97,114,99,114,111,100,110,101,121,120,120]
    ].map((codes) => String.fromCharCode(...codes));
    check('founder section is in first person (I) in EN/FR/Pidgin — title + bio, no third-person He/Il/E don see — and names LIL ROD X once (quote attribution), young developer nowhere', page.text.includes('I BUILT THIS BECAUSE I LIVE THIS PROBLEM') && page.text.includes('I have watched friends lose money') && appJs.text.includes("founderTitle: 'JE L’AI CONSTRUIT PARCE QUE JE VIS CE PROBLÈME'") && appJs.text.includes("founderText: 'J’ai vu des amis") && appJs.text.includes("founderTitle: 'I BUILD AM BECAUSE I DEY LIVE DIS PROBLEM'") && appJs.text.includes("founderText: 'I don see my friend dem") && !appJs.text.includes('He has watched friends') && !appJs.text.includes("founderText: 'Il a vu") && !appJs.text.includes("founderText: 'E don see") && page.text.includes('/images/founder.jpg') && page.text.includes('Working on HomeWork237 at night') && page.text.includes('LIL ROD X') && ((page.text.replace(/<!--[\s\S]*?-->/g, '').match(/young developer/gi) || []).length === 0) && ((page.text.replace(/<!--[\s\S]*?-->/g, '').match(/jeune développeur/gi) || []).length === 0) && !page.text.includes(__BANNED_IDENTITY[0]) && !page.text.includes(__BANNED_IDENTITY[1]) && !page.text.includes(__BANNED_IDENTITY[2]) && !page.text.includes('founder--no-photo') && __BANNED_IDENTITY.every((b) => !appJs.text.includes(b)));
    check('footer is just the copyright line (© 2026 HomeWork237, no Pilot City Douala Cameroon, no tagline, health check null-safe without its line)', (() => { const f = (page.text.match(/<footer[\s\S]*?<\/footer>/) || [''])[0]; return page.text.includes('© 2026 HomeWork237') && f.includes('data-i18n="footerCopyright"') && !/pilot city/i.test(f) && !/ville pilote/i.test(f) && !/find work/i.test(f) && !appJs.text.includes('footerPilot') && !appJs.text.includes('footerTag') && (appJs.text.match(/footerCopyright: '© 2026 HomeWork237\.'/g) || []).length === 3 && appJs.text.includes("const hl = $('#healthLine'); if (hl)"); })());
    check('no pilot-city mention anywhere on the site (Menu note removed in EN/FR/Pidgin, no menuNote key)', !/pilot city/i.test(page.text) && !/ville pilote/i.test(page.text) && !/pilot town/i.test(page.text) && !/pilot city/i.test(appJs.text) && !/ville pilote/i.test(appJs.text) && !/pilot town/i.test(appJs.text) && !page.text.includes('menuNote') && !appJs.text.includes('menuNote'));
    const founderPhoto = await req('GET', '/images/founder.jpg');
    check('founder photo file serves as a real JPEG', founderPhoto.status === 200 && (founderPhoto.headers.get('content-type') || '').includes('image/jpeg'));
    const logo = await req('GET', '/logo.webp');
    check('logo file serves', logo.status === 200);
    check('delete/edit is on every own-post card on a phone (owner controls + progress strip on feed cards and the detail top, in EN/FR/Pidgin)', appJs.text.includes('function ownerControls(item, type, withStatus)') && appJs.text.includes('function progressStripHtml(item, type)') && appJs.text.includes('function isMineListing(item)') && appJs.text.includes("if (isMineListing(item) && (!opts || opts.owner !== false)) card.appendChild(ownerControls(item, type, false))") && appJs.text.includes("card.appendChild(ownerControls(item, type, true))") && appJs.text.includes("yourPost: 'YOUR POST'") && appJs.text.includes("yourPost: 'VOTRE ANNONCE'") && appJs.text.includes("appsReceived: '{n} application(s) received'") && appJs.text.includes("appsReceived: '{n} candidature(s) reçue(s)'") && appJs.text.includes("appsReceived: '{n} application(s) don come'") && appJs.text.includes("stepTaken: 'Taken'") && appJs.text.includes("stepTaken: 'Prise'"));
    check('detail Manage-your-post box is at the top under the title (manageBox, progress strip, edit/delete/status there — not buried below the poster box)', appJs.text.includes('<div id="manageBox"></div>') && appJs.text.includes("box.className = 'manage-box'") && appJs.text.includes("box.innerHTML = '<h3>' + esc(t('managePost')) + '</h3>' + progressStripHtml(item, type)") && !appJs.text.includes('actions.before(h)'));
    check('phone tap targets: owner/manage buttons are 44px, message delete is a real 36px button (not a tiny text link)', stylesCss.text.includes('.owner-controls .btn, .manage-box .btn { min-height: 44px; }') && stylesCss.text.includes('.owner-controls .btn { flex: 1 1 40%; min-height: 44px; }') && stylesCss.text.includes('.bubble-delete { display: inline-block;') && stylesCss.text.includes('min-height: 36px') && stylesCss.text.includes('.progress-step.done') && stylesCss.text.includes('.manage-box {'));
    check('frosted glass bars everywhere (Muse-style): translucent glass vars in both themes, backdrop blur on top bar, tab bar, search bars, thread header + composer, notification/menu rows and toast; icons are monochrome outline SVGs (no colour, dim at rest, plain text colour on hover/active), bell is round glass, tabs slide + swipe/drag fluently', stylesCss.text.includes('--glass-bg: rgba(255, 255, 255, 0.62)') && stylesCss.text.includes('--glass-bg: rgba(22, 33, 27, 0.55)') && stylesCss.text.includes('.topbar {') && stylesCss.text.includes('.tabbar {') && stylesCss.text.includes('.search-row {') && stylesCss.text.includes('.thread-composer {') && stylesCss.text.includes('.thread-head {') && stylesCss.text.includes('backdrop-filter: blur(18px)') && stylesCss.text.includes('backdrop-filter: blur(16px)') && stylesCss.text.includes('.tab-btn { color: var(--dim); opacity: 0.75; position: relative; z-index: 1; }') && stylesCss.text.includes('.tab-btn svg {') && stylesCss.text.includes('stroke: currentColor;') && stylesCss.text.includes('.tab-btn.active { color: var(--text); opacity: 1; }') && stylesCss.text.includes('.tab-badge, .bell-badge { background: var(--text); color: var(--bg); }') && stylesCss.text.includes('.notif-row, .menu-row, .menu-profile,') && stylesCss.text.includes('position: sticky; bottom: calc(74px + env(safe-area-inset-bottom, 0px));') && stylesCss.text.includes('.bell-btn {') && stylesCss.text.includes('border-radius: 50%;') && stylesCss.text.includes('.tab-slide-right { animation: tabSlideRight 0.15s ease-out; }') && stylesCss.text.includes('.tab-btn.drag-over {') && page.text.includes('<svg viewBox="0 0 24 24"') && !page.text.includes('class="tab-btn active" data-tab="home">🏠') && !page.text.includes('>🔔 <span class="bell-badge') && appJs.text.includes('const TAB_ORDER = [') && appJs.text.includes("panel.classList.add(TAB_ORDER.indexOf(tab) > TAB_ORDER.indexOf(prev) ? 'tab-slide-right' : 'tab-slide-left')") && appJs.text.includes("appView.addEventListener('touchend'") && appJs.text.includes("tabbar.addEventListener('pointermove'") && page.text.includes('v=20261208at'));
    check('draggable glass bubble on the tab bar (the missing piece of the glassy build): a frosted pill element sits in the tab bar behind the buttons, glides to the tapped tab on showTab, follows the finger while you drag it along the bar and switches tabs when you lift on one — and it magnifies like a zoom lens: the bubble pops out to 1.22x around the icon on tap then settles, stays zoomed at 1.14x while you drag it, and the icon inside zooms to 1.35x on the active / dragged-over tab', page.text.includes('<span class="tab-bubble" id="tabBubble" aria-hidden="true"></span>') && stylesCss.text.includes('.tab-bubble {') && stylesCss.text.includes('background: var(--glass-bg-strong);') && stylesCss.text.includes('backdrop-filter: blur(16px) saturate(1.4);') && stylesCss.text.includes('border-radius: 999px;') && stylesCss.text.includes('pointer-events: none;') && stylesCss.text.includes('touch-action: pan-y;') && appJs.text.includes('function positionTabBubble(tab)') && appJs.text.includes('function dragTabBubble(clientX)') && appJs.text.includes('positionTabBubble(tab);') && appJs.text.includes('dragTabBubble(x)') && appJs.text.includes("window.addEventListener('resize', () => positionTabBubble(state.currentTab))") && appJs.text.includes("positionTabBubble(state.currentTab);") && appJs.text.includes('showTab(d.over.dataset.tab)') && stylesCss.text.includes('.tab-bubble.is-zoom { transform: translate(-50%, -50%) scale(1.22); }') && stylesCss.text.includes('.tab-bubble.is-dragging { transition: none; transform: translate(-50%, -50%) scale(1.14); }') && stylesCss.text.includes('transition: left 0.16s ease-out, top 0.16s ease-out, width 0.14s ease, transform 0.14s ease;') && stylesCss.text.includes('.tab-btn.active svg, .tab-btn.drag-over svg { transform: scale(1.35); }') && stylesCss.text.includes('transition: transform 0.12s ease-out;') && appJs.text.includes("bubble.classList.add('is-zoom')") && appJs.text.includes('tabBubbleZoomTimer = setTimeout(() => {') && stylesCss.text.includes('transform-box: fill-box;') && stylesCss.text.includes('transform-origin: center;') && stylesCss.text.includes('.tab-btn.is-zooming svg { transform: translateY(-3px) scale(1.35); }') && stylesCss.text.includes('.tabbar.is-dragging .tab-btn svg { transition: none; }') && stylesCss.text.includes('.tab-btn:active, .tab-btn.is-pressing { transform: none; }') && !stylesCss.text.includes('.tab-btn::after') && !stylesCss.text.includes('.tab-btn.active::after') && appJs.text.includes("const icon = btn.querySelector('svg');") && appJs.text.includes('icon.getBoundingClientRect()') && appJs.text.includes('bubble.style.top = (r.top - br.top + r.height / 2)') && appJs.text.includes("btn.classList.add('is-zooming')") && appJs.text.includes('requestAnimationFrame(applyTabDrag)') && appJs.text.includes('setPointerCapture(ev.pointerId)') && appJs.text.includes("tabbar.classList.add('is-dragging')") && appJs.text.includes('cancelAnimationFrame(tabDrag.raf)'));
    // INSTANT TAB SWITCHING (2026-12-10, founder: "there's a little bit
    // delay when you're switching from those action tabs and those icons
    // down... it should just swipe immediately when i open the other part").
    // Tapping a tab swaps the panel and marks it active at once — the zoom
    // pop and the bubble glide play on top in parallel and never hold the
    // switch back: quick 0.15s panel flick, quick 0.16s bubble glide with
    // no spring overshoot, icon snaps in 0.12s, both zoom pops settle after
    // a quick 140ms. Data still loads after the switch, from cached state.
    check('instant tab switching: the panel swaps and the tab goes active the moment you tap — no waiting on the zoom pop (140ms, in parallel) or the bubble glide (quick 0.16s ease-out, no spring overshoot); panel flicks in on a quick 0.15s slide, icon snaps in 0.12s, and the old slow timings (0.32s spring glide, 0.28s slide, 0.25s icon, 380ms settle) are gone', appJs.text.includes('The switch itself is INSTANT') && stylesCss.text.includes('.tab-slide-right { animation: tabSlideRight 0.15s ease-out; }') && stylesCss.text.includes('transition: left 0.16s ease-out, top 0.16s ease-out, width 0.14s ease, transform 0.14s ease;') && stylesCss.text.includes('transition: transform 0.12s ease-out;') && appJs.text.includes('}, 140);') && !appJs.text.includes('}, 380);') && !stylesCss.text.includes('cubic-bezier(0.22, 1.4, 0.36, 1)') && !stylesCss.text.includes('tabSlideRight 0.28s') && !stylesCss.text.includes('left 0.32s') && stylesCss.text.includes('.tab-bubble.is-zoom { transform: translate(-50%, -50%) scale(1.22); }') && stylesCss.text.includes('.tab-btn.active svg, .tab-btn.drag-over svg { transform: scale(1.35); }') && stylesCss.text.includes('.tab-bubble.is-dragging { transition: none; transform: translate(-50%, -50%) scale(1.14); }'));
    // MUSE-STYLE HOVER PREVIEW WHILE DRAGGING THE BUBBLE (2026-12-10,
    // founder: "when you're dragging it when you hover with the bubble
    // on top of another place it immediately shows that it is on that
    // place without actually entering it... take the same action the
    // way the bubble moves on Muse"). While dragging, the tab the
    // bubble hovers shows at once that it is the target — the bubble
    // magnets onto its icon centre, the icon zooms to 1.35x and turns
    // full colour, and the tab you are leaving goes dim — but the
    // panel does NOT switch until you lift your finger on the hovered
    // tab. Hover is found by geometry (button centres vs finger x),
    // not hit-testing, and midway between two tabs there is no target.
    check('Muse-style bubble hover preview while dragging: hovering the dragged bubble over a tab immediately shows it as the target (bubble magnets onto its icon centre, icon zooms, old tab dims) without entering it — the switch still happens only on release', appJs.text.includes('function tabAtPoint(clientX)') && appJs.text.includes('function snapTabBubbleTo(btn)') && appJs.text.includes('const btn = tabAtPoint(x);') && appJs.text.includes('if (btn) snapTabBubbleTo(btn);') && appJs.text.includes('else dragTabBubble(x);') && !appJs.text.includes("document.elementFromPoint(x, y)") && appJs.text.includes("bubble.style.left = (btn.offsetLeft + btn.offsetWidth / 2) + 'px';") && appJs.text.includes("showTab(d.over.dataset.tab)") && stylesCss.text.includes('.tabbar.is-dragging .tab-btn.active { color: var(--dim); opacity: 0.75; }') && stylesCss.text.includes('.tabbar.is-dragging .tab-btn.active svg { transform: none; }') && stylesCss.text.includes('.tabbar.is-dragging .tab-btn.drag-over { color: var(--text); opacity: 1; }') && stylesCss.text.includes('.tabbar.is-dragging .tab-btn.drag-over svg { transform: scale(1.35); }') && stylesCss.text.includes('.tab-btn.drag-over { color: var(--text); opacity: 1; }') && page.text.includes('v=20261208at'));
    // ICON-ONLY BOTTOM TAB BAR (2026-12-10, founder: "the action bar
    // should not have text… the icon already says what it is… when
    // you put the names like search and home and messages it overlaps
    // the bubble"). No visible label under any tab icon — the five
    // buttons hold only their SVG (plus the unread-count badge on
    // Messages); each tab's name lives only in its aria-label, kept
    // translated in all three languages via data-i18n-aria, so screen
    // readers still announce it. The bar is centred icon-only, the
    // bubble still centres on the icon, and the instant-switch timings
    // (140ms pop, 0.16s glide, 0.15s slide, 0.12s icon) are unchanged.
    check('bottom tab bar is icon-only: no text label under any tab icon (nothing for the bubble to overlap), each tab keeps its translated name only as an aria-label', !page.text.includes('data-i18n=\"tabHome\"') && !page.text.includes('data-i18n=\"tabSearch\"') && !page.text.includes('data-i18n=\"tabProfile\"') && !page.text.includes('data-i18n=\"tabMessages\"') && !page.text.includes('data-i18n=\"tabMenu\"') && page.text.includes('data-i18n-aria=\"tabHome\"') && page.text.includes('data-i18n-aria=\"tabSearch\"') && page.text.includes('data-i18n-aria=\"tabProfile\"') && page.text.includes('data-i18n-aria=\"tabMessages\"') && page.text.includes('data-i18n-aria=\"tabMenu\"') && page.text.includes('aria-label=\"Home\"') && page.text.includes('aria-label=\"Search\"') && page.text.includes('aria-label=\"Profile\"') && page.text.includes('aria-label=\"Messages\"') && page.text.includes('aria-label=\"Settings\"') && page.text.includes('id=\"tabMsgBadge\"') && appJs.text.includes("tabHome: 'HOME'") && appJs.text.includes("tabSearch: 'SEARCH'") && appJs.text.includes("tabProfile: 'PROFILE'") && appJs.text.includes("tabMessages: 'MESSAGES'") && appJs.text.includes("tabMenu: 'SETTINGS'") && appJs.text.includes("tabHome: 'ACCUEIL'") && appJs.text.includes("tabMenu: 'RÉGLAGES'") && appJs.text.includes("tabHome: 'HAUS'") && stylesCss.text.includes('.tab-btn { flex: 1; font: inherit; background: none; border: none; cursor: pointer; color: var(--dim); padding: 0.7rem 0; display: flex; align-items: center; justify-content: center;') && !stylesCss.text.includes('.tab-btn span { font-size: 0.65rem;') && stylesCss.text.includes('width: 24px; height: 24px;') && stylesCss.text.includes('.tab-bubble {') && appJs.text.includes('function positionTabBubble(tab)') && appJs.text.includes("const icon = btn.querySelector('svg');") && page.text.includes('v=20261208at'));
    check('bottom action bar is one big floating bubble (founder 2026-12-10): the whole bar is a fully rounded frosted pill floating above the page, centred, capped at 560px, with 12px margins on the left, right and bottom (plus safe-area) so its edges never touch the screen edges; the message composer and toast clear it from above', stylesCss.text.includes('bottom: calc(12px + env(safe-area-inset-bottom, 0px));') && stylesCss.text.includes('width: calc(100% - 24px); max-width: 560px;') && stylesCss.text.includes('border-radius: 999px;') && stylesCss.text.includes('left: 50%; transform: translateX(-50%);') && !stylesCss.text.includes('border-radius: 16px 16px 0 0') && !stylesCss.text.includes('.tabbar {\n  position: fixed; left: 0; right: 0; bottom: 0;') && stylesCss.text.includes('position: sticky; bottom: calc(74px + env(safe-area-inset-bottom, 0px));') && stylesCss.text.includes('bottom: calc(6.5rem + env(safe-area-inset-bottom, 0px));') && stylesCss.text.includes('.tab-bubble {') && appJs.text.includes('function positionTabBubble(tab)') && appJs.text.includes('function tabAtPoint(clientX)') && appJs.text.includes('function snapTabBubbleTo(btn)') && appJs.text.includes('showTab(d.over.dataset.tab)') && page.text.includes('v=20261208at'));
    check('action bar tabs are clickable on web, no drag needed (founder 2026-12-11): pointer capture is taken only once a real drag crosses the 3px dead zone — capturing on pointerdown retargeted the click to the bar and swallowed plain mouse clicks — and a plain click/tap (pointerup with no movement) switches to the tab under the pointer at once, swallowing the trailing click so it switches once; drag release on a hovered tab still switches, right/middle mouse buttons never start a press', appJs.text.includes('Capturing on pointerdown (the old code) retargeted') && appJs.text.includes("if (ev.pointerType === 'mouse' && ev.button !== 0) return;") && appJs.text.includes('A real drag has begun: NOW capture') && appJs.text.includes('Plain click/tap, no drag: switch to the tab under the') && appJs.text.includes("ev.target.closest('.tab-btn')") && appJs.text.includes('showTab(btn.dataset.tab)') && appJs.text.includes('showTab(d.over.dataset.tab)') && page.text.includes('v=20261208at'));
    check('Menu tab is SETTINGS only + Notifications is its own screen (founder 2026-12-10): Menu has grouped sections ACCOUNT / PREFERENCES / PRIVACY & SECURITY / SUPPORT & ABOUT and NO notifications group, no activity list and no notification settings in it; the bell opens a separate notifications screen (not a bottom tab) with its own sticky top bar (Back, NOTIFICATIONS, Mark all read), the activity list and the notification settings; Back returns to the tab you were on; Settings is compact (smaller rows/text/spacing) and the settings tab name lives only in its aria-label (SETTINGS)', !page.text.includes('data-settings-group=\"notifications\"') && page.text.includes('data-settings-group=\"account\"') && page.text.includes('data-settings-group=\"preferences\"') && page.text.includes('data-settings-group=\"privacy\"') && page.text.includes('data-settings-group=\"support\"') && page.text.includes('id=\"notifView\"') && page.text.includes('id=\"notifBackBtn\"') && page.text.includes('class=\"notif-topbar\"') && page.text.includes('id=\"notifList\"') && page.text.includes('id=\"markAllReadBtn\"') && page.text.includes('notifSettingsBox') && page.text.includes('menuProfileCard') && page.text.includes('securitySection') && page.text.includes('changePwForm') && page.text.includes('deleteAccountBox') && page.text.includes('themeToggleMenu') && page.text.includes('installBtnMenu') && page.text.includes('adminRow') && page.text.includes('logoutBtn') && page.text.includes('activityTitle') && stylesCss.text.includes('.notif-topbar {') && stylesCss.text.includes('.notif-topbar h3 {') && stylesCss.text.includes('#tab-menu .settings-card .menu-row { padding: 0.55rem 0.8rem;') && stylesCss.text.includes('#tab-menu .settings-group-title { font-size: 0.7rem;') && stylesCss.text.includes('#notifView .notif-row {') && appJs.text.includes('function openNotifications()') && appJs.text.includes('function closeNotifications()') && appJs.text.includes("bell.addEventListener('click', () => openNotifications())") && appJs.text.includes("notifBackBtn.addEventListener('click', () => closeNotifications())") && appJs.text.includes("notifReturnTab") && appJs.text.includes("tabMenu: 'SETTINGS'") && appJs.text.includes("tabMenu: 'RÉGLAGES'") && appJs.text.includes("dashMenu: 'SETTINGS'") && appJs.text.includes("dashMenu: 'RÉGLAGES'") && appJs.text.includes("notifBack: 'BACK'") && appJs.text.includes("notifBack: 'RETOUR'") && page.text.includes('v=20261208at'));
    check('social profile: banner + overlapping avatar + @handle + role badge + verified tick + real stats (posts · applications · rating · reviews), and a banner upload in Edit Profile', stylesCss.text.includes('.profile-banner {') && stylesCss.text.includes('.profile-banner-default {') && stylesCss.text.includes('.avatar-xl {') && stylesCss.text.includes('.profile-handle {') && stylesCss.text.includes('.role-badge {') && stylesCss.text.includes('.verified-tick {') && stylesCss.text.includes('.profile-stats {') && page.text.includes('id="bannerInput" name="banner"') && page.text.includes('id="bannerPreviewWrap"') && page.text.includes('id="removeBanner"') && appJs.text.includes('profile-banner') && appJs.text.includes('function profileHandle(p)') && appJs.text.includes("t('applications')") && appJs.text.includes("fd.append('banner', banner)") && appJs.text.includes("changeBanner: 'CHANGE BANNER'") && appJs.text.includes("changeBanner: 'CHANGER LA BANNIÈRE'") && appJs.text.includes("changeBanner: 'CHANGE BANNER'"));
    check('profile banner default is a blurred profile photo + pencil edit button on your own banner: no banner set → blurred avatar (not the gradient), glassy outline-pencil button bottom-right of the banner (own profile only), tapping it opens Edit Profile at the banner picker; Edit Profile preview shows the same blurred avatar', stylesCss.text.includes('.profile-banner { position: relative;') && stylesCss.text.includes('.profile-banner img.profile-banner-blur {') && stylesCss.text.includes('filter: blur(18px)') && stylesCss.text.includes('.banner-edit-btn {') && stylesCss.text.includes('.banner-edit-btn .icon-svg {') && appJs.text.includes('profile-banner-blur') && appJs.text.includes('banner-edit-btn') && appJs.text.includes('data-action="edit-banner"') && appJs.text.includes('editable: true') && appJs.text.includes("closest('.banner-edit-btn')") && appJs.text.includes('bannerInput') && appJs.text.includes('input.click()') && appJs.text.includes('profile-banner-preview profile-banner-blur'));
    check('profile banner fades out like TikTok\'s new banner (founder 2026-12-10): the banner picture dissolves into the page background at the bottom where the name begins — no hard straight edge — via a mask-image linear-gradient (opaque at the top, fully transparent by the bottom) on the banner photo, the blurred-photo default and the gradient fallback alike, so it fades into the page background in both light and dark mode; the banner container itself has no solid background behind the fade, and the pencil button and EDIT pill on the banner are not masked', stylesCss.text.includes('.profile-banner { position: relative; height: 150px; overflow: hidden; border-radius: 14px 14px 0 0; background: transparent; }') && stylesCss.text.includes('.profile-banner > img,') && stylesCss.text.includes('.profile-banner > .profile-banner-default {') && stylesCss.text.includes('-webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 55%, transparent 100%);') && stylesCss.text.includes('mask-image: linear-gradient(to bottom, #000 0%, #000 55%, transparent 100%);') && !stylesCss.text.includes('.profile-banner { position: relative; height: 150px; overflow: hidden; border-radius: 14px 14px 0 0; background: var(--surface-alt); }') && stylesCss.text.includes('.banner-edit-btn { position: absolute; right: 10px; bottom: 10px;') && stylesCss.text.includes('.profile-header-edit-btn { position: absolute; top: 10px; right: 10px;') && page.text.includes('v=20261208at'));
    // INSTANT PROFILE EDIT (2026-12-10, founder: "when you tap your
    // profile it should just give you the prompt immediately to enter
    // your photos… it shows edit… without actually going down to tap
    // direct edit profile"). Your own avatar is a button with a camera
    // badge that opens a photo sheet at once (change photo / change
    // banner / remove photo / edit profile); a pick from the sheet
    // saves immediately. A glassy EDIT button sits on the banner
    // top-right, visible the moment the profile opens, and opens Edit
    // Profile directly. Public profiles get neither control.
    check('instant profile edit: own avatar is a tappable button with a camera badge that opens a photo sheet (change photo / banner / remove / edit), picks from the sheet save at once, and a glassy EDIT button on the banner top-right opens Edit Profile directly; public profiles show neither', page.text.includes('id="photoSheet"') && page.text.includes('data-action="sheet-change-photo"') && page.text.includes('data-action="sheet-change-banner"') && page.text.includes('data-action="sheet-remove-photo"') && page.text.includes('data-action="sheet-edit-profile"') && page.text.includes('photoSheetTitle') && appJs.text.includes('data-action="edit-avatar"') && appJs.text.includes('data-action="edit-profile"') && appJs.text.includes('class="avatar-edit-btn"') && appJs.text.includes('class="avatar-edit-badge"') && appJs.text.includes("iconSvg('camera')") && appJs.text.includes('class="profile-header-edit-btn"') && appJs.text.includes('function openPhotoSheet()') && appJs.text.includes('function openEditProfileForm()') && appJs.text.includes('function instantUploadPhoto(kind, file)') && appJs.text.includes("fd.append(kind, file)") && appJs.text.includes("instantPhotoKind === 'avatar'") && appJs.text.includes("instantPhotoKind === 'banner'") && appJs.text.includes("fd.append('removeAvatar', 'true')") && appJs.text.includes("card.innerHTML = profileHeaderHtml(profile, { showContact: true })") && stylesCss.text.includes('.profile-header-edit-btn {') && stylesCss.text.includes('.avatar-edit-btn {') && stylesCss.text.includes('.avatar-edit-badge {') && stylesCss.text.includes('.photo-sheet {') && stylesCss.text.includes('.photo-sheet-card {') && stylesCss.text.includes('.photo-sheet-row {'));
    check('star ratings: average out of 5 shown as gold stars ONLY — no numbers, no "4.2 / 5", no rating count — on the profile, poster box and reviews; tap-to-rate star picker (no dropdown) on both rating forms', appJs.text.includes('function starsHtml(value)') && appJs.text.includes('function avgStarsHtml(avg, count)') && appJs.text.includes('return starsHtml(Number(avg));') && appJs.text.includes('function starPickerHtml(selected)') && appJs.text.includes('star-half') && !appJs.text.includes('ratingsCount') && !appJs.text.includes('reviewsSuffix') && !appJs.text.includes("toFixed(1) + ' / 5'") && !appJs.text.includes("toFixed(1) + '</strong>'") && appJs.text.includes('avgStarsHtml(avg, count)') && appJs.text.includes('starPickerHtml(5)') && !appJs.text.includes('<select name="stars">') && appJs.text.includes("document.addEventListener('click'") && appJs.text.includes("closest('.star-picker .star-pick')") && stylesCss.text.includes('.star-picker {') && stylesCss.text.includes('.star-picker .star-pick.on {') && stylesCss.text.includes('.rating-stars .star-half {') && stylesCss.text.includes('.rating-stars .star-empty {'));
    check('standard colourless outline icons everywhere (TikTok/Instagram style) + seeker profile has no posts count: eye is an outline drawing (no coloured/realistic eye, no emoji), pencil is a plain outline pencil, bell is an outline SVG with a monochrome badge, every emoji icon is gone from the served page and app.js; seeker stats are applications + gold stars + reviews only, employers/landlords keep their posts count', appJs.text.includes('function iconSvg(name)') && appJs.text.includes("eye: '<path d=\"M2 12s3.5-6.5 10-6.5") && appJs.text.includes("pencil: '<path d=\"M17 3a2.8") && appJs.text.includes("btn.innerHTML = iconSvg(show ? 'eyeOff' : 'eye')") && appJs.text.includes("iconSvg('pencil') + ' <span>' + esc(t('editProfileBtn'))") && appJs.text.includes("(role !== 'seeker' ? '<span><strong>' + esc(posts)") && stylesCss.text.includes('.icon-svg {') && stylesCss.text.includes('stroke: currentColor;') && stylesCss.text.includes('.pw-eye .icon-svg {') && stylesCss.text.includes('.pa-icon-red, .pa-icon-white { background: transparent;') && stylesCss.text.includes('.btn-like.liked { color: var(--text);') && stylesCss.text.includes('background: var(--text); color: var(--bg);') && page.text.includes('<svg class="icon-svg"') && page.text.includes('class="pw-eye"') && page.text.includes('bell-btn') && !/👁|✏️|👀|💼|🏠|📷|🛡|✨|📍|🗺|🪪|🚩|💬|📲|🤖|🔍|🎤|🙈/.test(page.text) && !/👁|✏️|👀|💼|🏠|📷|🛡|✨|📍|🗺|🪪|🚩|💬|📲|🤖|🔍|🎤|🙈/.test(appJs.text) && page.text.includes('v=20261208at'));
    check('public profiles show contact details + blue verified tick (founder decision 2026-12-10): phone and email are public on every profile with tap-to-call / tap-to-email, the verified tick is blue like Instagram/TikTok, the ID number is never shown, and no "phone is private" wording remains', appJs.text.includes("mailto:' + esc(p.email)") && appJs.text.includes("tel:' + esc(String(p.phone)") && appJs.text.includes('class="profile-contact"') && !appJs.text.includes('showContact: false') && !appJs.text.includes('phonePrivate') && !appJs.text.includes('Your phone number is private') && appJs.text.includes("contactPublic: 'Your phone number and email are shown on your profile so people can reach you.'") && appJs.text.includes("contactPublic: 'Votre numéro de téléphone et votre e-mail sont affichés sur votre profil") && appJs.text.includes("contactPublic: 'Your phone number and email dem dey show for your profile") && stylesCss.text.includes('.verified-tick {') && stylesCss.text.includes('background: #0095f6;') && stylesCss.text.includes('.profile-contact a {'));
    check('Messages tab is WhatsApp-style (founder decision 2026-12-10): MESSAGES / APPLICATIONS sub-tabs at the top (each with its real count), then the list for the chosen sub-tab — no lead paragraph, no ALL/UNREAD filters, no extra writing; each chat row is a flat WhatsApp row (round photo, name, last message with read ticks, time above the unread count), empty states are one short line', !page.text.includes('messagesLead') && !page.text.includes('msg-filter') && !page.text.includes('msgFilterAll') && !page.text.includes('msgFilterUnread') && !appJs.text.includes('messagesLead') && !appJs.text.includes('msgFilter') && !appJs.text.includes('noConvosSub') && !appJs.text.includes('myAppsEmptySub') && !appJs.text.includes('appsEmptySub') && !appJs.text.includes('appsLead') && appJs.text.includes("noConvos: 'NO MESSAGES YET'") && appJs.text.includes("noConvos: 'AUCUN MESSAGE POUR L’INSTANT'") && appJs.text.includes("noConvos: 'NO MESSAGE YET'") && appJs.text.includes('<span class="convo-meta">') && appJs.text.includes('<span class="convo-time dim">') && stylesCss.text.includes('.convo-row {') && stylesCss.text.includes('border-bottom: 1px solid var(--border);') && stylesCss.text.includes('.convo-meta {') && stylesCss.text.includes('.convo-row .avatar-md { width: 48px; height: 48px; }') && !stylesCss.text.includes('.msg-filters {') && !stylesCss.text.includes('.msg-filter.active {') && page.text.includes('v=20261208at'));
    // MESSAGES / APPLICATIONS SUB-TABS (2026-12-10, founder: "in the
    // messages tab, there should be two places... for messages and for
    // applications... it shows a count on top like the number of
    // messages you have... and the number of applications"). Two pills
    // at the top of the Messages tab, like the Jobs/Houses feed
    // chooser: MESSAGES shows the chat list (Ask AI pinned on top),
    // APPLICATIONS shows the sent/received applications, and each pill
    // carries its real count from live data, MESSAGES also showing the
    // unread count. Tapping a pill shows only that list.
    check('Messages tab has MESSAGES / APPLICATIONS sub-tabs with real counts: two pills at the top like the Jobs/Houses feed chooser, each with its count on it (chats incl. Ask AI, applications from live data) and the unread count on MESSAGES; tapping a pill shows only that list', page.text.includes('class="msg-subtabs"') && page.text.includes('data-msg-subtab="messages"') && page.text.includes('data-msg-subtab="applications"') && page.text.includes('id="msgSubTabMsgCount"') && page.text.includes('id="msgSubTabAppCount"') && page.text.includes('id="msgSubTabUnread"') && page.text.includes('data-i18n="msgSubMessages"') && page.text.includes('data-i18n="msgSubApplications"') && page.text.includes('id="appsSection"') && page.text.includes('id="conversationsList"') && appJs.text.includes('function setMsgSubTab(tab)') && appJs.text.includes('function updateMsgSubTabCounts()') && appJs.text.includes("msgSubTab: 'messages'") && appJs.text.includes('partners.size + 1') && appJs.text.includes("setMsgSubTab(b.dataset.msgSubtab)") && appJs.text.includes("setMsgSubTab('applications')") && appJs.text.includes("setMsgSubTab('messages')") && appJs.text.includes("msgSubMessages: 'MESSAGES'") && appJs.text.includes("msgSubApplications: 'APPLICATIONS'") && appJs.text.includes("msgSubApplications: 'CANDIDATURES'") && appJs.text.includes("msgSubMessages: 'MESSAGE DEM'") && appJs.text.includes("msgSubApplications: 'APPLICATION DEM'") && stylesCss.text.includes('.msg-subtabs {') && stylesCss.text.includes('.msg-subtab-count {') && stylesCss.text.includes('.msg-subtab-unread {') && page.text.includes('v=20261208at'));
    // USERNAME LOGIN (2026-12-10, founder: "add an option where you
    // can enter your account with your username so you don't need to
    // put your email every time or your phone number every time").
    // Sign-up has a username box with a live free/taken check; the
    // login box takes username, email or phone; the profile shows
    // @username (real one when the account has it) and lets the user
    // pick or change it in Edit Profile; an account without one gets
    // a prompt on its profile to pick one. All labels exist in
    // English, French and Pidgin. 2FA, eye icon, password + confirm,
    // strong-password rules and forgot password are untouched.
    check('one-tap install on EVERY device + Settings tab is a gear, not a hamburger (founder 2026-12-10): tapping INSTALL APP immediately opens a prompt on any device — Chrome/Edge beforeinstallprompt, otherwise the system share sheet (navigator.share, the one-tap route on iPhone Chrome/Safari), otherwise our own compact install sheet (one big button, one short line, never a procedures page); the Settings tab icon is a proper outline gear (circle + teeth) in the tab button and in ICONS.menu/settings, with no hamburger left on that tab', page.text.includes('id="installSheet"') && page.text.includes('id="installSheetAdd"') && page.text.includes('data-i18n="installSheetTitle"') && page.text.includes('data-i18n="installSheetLead"') && page.text.includes('data-i18n="installSheetAdd"') && page.text.includes('id="installSheetSteps"') && page.text.includes('id="installSheetClose"') && page.text.includes('M19.4 15a1.65 1.65 0 0 0 .33 1.82') && !page.text.includes('data-tab="menu" aria-label="Settings" data-i18n-aria="tabMenu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>') && appJs.text.includes("menu: '<circle cx=\"12\" cy=\"12\" r=\"3\"") && appJs.text.includes("settings: '<circle cx=\"12\" cy=\"12\" r=\"3\"") && !appJs.text.includes("menu: '<path d=\"M4 7h16M4 12h16M4 17h16\"") && appJs.text.includes('function promptInstall()') && appJs.text.includes("promptEvent.prompt()") && appJs.text.includes("await navigator.share({ title: 'HomeWork237'") && appJs.text.includes('function openInstallSheet()') && appJs.text.includes('function closeInstallSheet()') && appJs.text.includes("steps.textContent = t(isIosDevice() ? 'installIosSteps' : 'installBrowserSteps')") && appJs.text.includes("installShareHint: 'Share sheet opened") && appJs.text.includes("installShareHint: 'La feuille de partage est ouverte") && appJs.text.includes("installShareHint: 'Share sheet don open") && appJs.text.includes("installSheetAdd: 'ADD TO HOME SCREEN'") && appJs.text.includes("installSheetAdd: 'AJOUTER À L’ÉCRAN D’ACCUEIL'") && stylesCss.text.includes('.install-sheet-card {') && stylesCss.text.includes('.install-sheet-add {') && page.text.includes('v=20261208at'));
    // Username login (2026-12-10): sign-up no longer HAS a username
    // box — the server makes one from the name — but the login box still
    // takes username or email, the profile still shows @username and
    // lets the user pick/change it in Edit Profile, and the in-app
    // profile-completion nudge (not at sign-up) prompts for the rest.
    const regSlice = page.text.slice(page.text.indexOf('id="registerForm"'), page.text.indexOf('id="registerForm"') + 4000);
    const loginSlice = page.text.slice(page.text.indexOf('id="loginForm"'), page.text.indexOf('id="loginForm"') + 2500);
    check('sign-up is minimal (name, email, password x2, role only) and log-in has no social buttons', regSlice.includes('name="name"') && regSlice.includes('name="email"') && regSlice.includes('name="password"') && regSlice.includes('name="passwordConfirm"') && regSlice.includes('name="role"') && !regSlice.includes('registerUsername') && !regSlice.includes('idCardNumber') && !regSlice.includes('name="phone"') && !regSlice.includes('name="city"') && !regSlice.includes('reg2fa') && !regSlice.includes('data-oauth') && !loginSlice.includes('data-oauth'), 'register slice: ' + regSlice.slice(0, 200));
    check('username login: the server auto-generates a username, the login box takes username/email, the profile shows @username and lets you pick/change it in Edit Profile — all in EN/FR/Pidgin', page.text.includes('name="identifier"') && page.text.includes('data-i18n="usernameOrEmail"') && page.text.includes('id="pfUsername"') && page.text.includes('id="pfUsernameMsg"') && page.text.includes('data-i18n="emailOrUsername"') && appJs.text.includes('function usernameIsValid(v)') && appJs.text.includes('function wireUsernameCheck(input, msgEl)') && appJs.text.includes('/api/auth/username-available?username=') && appJs.text.includes("body: { identifier: formValue(ev.target, 'identifier')") && appJs.text.includes("if (p.username) return '@' + String(p.username).toLowerCase();") && appJs.text.includes("fd.append('username'") && appJs.text.includes('data-action="pick-username"') && appJs.text.includes("t('pickUsernameLead')") && appJs.text.includes("t('usernameAvailable')") && appJs.text.includes("t('usernameTaken')") && appJs.text.includes("usernameOrEmail: 'USERNAME OR EMAIL'") && appJs.text.includes("usernameOrEmail: 'NOM D’UTILISATEUR OU E-MAIL'") && appJs.text.includes("usernameHint: 'Your sign-in name — 3 to 20 letters") && appJs.text.includes("usernameHint: 'Votre nom de connexion — 3 à 20 lettres") && appJs.text.includes("usernameHint: 'Your sign-in name — 3 to 20 letter, number or _ dem") && appJs.text.includes("usernameTaken: 'That username is already taken. Try another one.'") && appJs.text.includes("usernameTaken: 'Ce nom d’utilisateur est déjà pris. Essayez-en un autre.'") && appJs.text.includes("usernameTaken: 'Dat username don take. Try anoda one.'") && appJs.text.includes("wrongLogin: 'Wrong username, email or password.'") && appJs.text.includes("pickUsernameLead: 'Pick a username so you can log in with it next time") && stylesCss.text.includes('.username-prompt {') && page.text.includes('v=20261208at'));
    check('profile-completion nudge: in-app prompt (Home + Profile) to finish phone/city/ID/photo and change the username — never at sign-up, dismissible, never a blocker, and NO email code box (the only code in the app is forgot password)', page.text.includes('id="profileNudgeWrap"') && appJs.text.includes('function profileNudgeHtml()') && appJs.text.includes('function renderProfileNudge()') && appJs.text.includes('function profileCompletionItems(') && appJs.text.includes('data-action="complete-profile"') && appJs.text.includes('data-action="dismiss-profile-nudge"') && appJs.text.includes("completeProfileTitle: 'COMPLETE YOUR PROFILE'") && appJs.text.includes("completeProfileTitle: 'COMPLÉTEZ VOTRE PROFIL'") && appJs.text.includes("completeProfileLead: 'Add the rest so people can reach you") && !appJs.text.includes('loadEmailVerificationStatus') && !appJs.text.includes('completeProfileEmail') && !appJs.text.includes('verify-email') && !appJs.text.includes('/api/auth/verify-email') && !appJs.text.includes('/api/auth/verification-status') && stylesCss.text.includes('.profile-nudge {') && !stylesCss.text.includes('.email-verify-row {'));
    // --- Forgot-password code: expiry + hourly cap + unconfigured -----
    // Two dedicated servers: one with a 3-second code expiry, 1-second
    // resend gap and max 3 codes/hour (to test expiry and the cap
    // without waiting), one with NO mailer at all (to prove the code
    // is never faked when email sending is off).
    const codeFetch = async (base, method, path, body) => {
      const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      let j = {}; try { j = await r.json(); } catch (_) { /* empty */ }
      return { status: r.status, json: j };
    };
    const waitUp = async (base) => {
      for (let i = 0; i < 60; i++) { try { const r = await fetch(base + '/health'); if (r.ok) return true; } catch (_) { /* not up */ } await new Promise((r) => setTimeout(r, 500)); }
      return false;
    };
    const CODE_PORT = 18083; const CODE_BASE = `http://127.0.0.1:${CODE_PORT}`;
    const codeServer = spawn('node', [path.join(__dirname, '..', 'server', 'index.js')], { cwd: path.join(__dirname, '..'), env: { ...process.env, DATABASE_URL: 'pgmem', JWT_SECRET: 'test-secret', PORT: String(CODE_PORT), OWNER_EMAIL: 'owner-test@gmail.com', LLM_API_KEY: '', MAIL_TRANSPORT: 'stream', EMAIL_CODE_EXPIRY_SECONDS: '3', EMAIL_CODE_RESEND_SECONDS: '1', EMAIL_CODE_MAX_PER_HOUR: '3' }, stdio: 'pipe' });
    try {
      check('short-limit code server boots', await waitUp(CODE_BASE));
      const codeReg = await codeFetch(CODE_BASE, 'POST', '/api/auth/register', { name: 'Code User', email: 'codeuser@gmail.com', password: 'Secret123!', role: 'seeker' });
      check('short-limit server registers a user', codeReg.status === 201 && !!codeReg.json.token, JSON.stringify(codeReg.json));
      const codeForgot1 = await codeFetch(CODE_BASE, 'POST', '/api/auth/forgot-password', { email: 'codeuser@gmail.com' });
      check('short-limit server sends the code', codeForgot1.status === 200, JSON.stringify(codeForgot1.json));
      const codeMail1 = await codeFetch(CODE_BASE, 'GET', '/api/__test__/last-email');
      const code1 = ((codeMail1.json.text || '').match(/(\d{6})/) || [])[1];
      check('code is readable from the test mailer', !!code1, JSON.stringify({ text: (codeMail1.json.text || '').slice(0, 80) }));
      await new Promise((r) => setTimeout(r, 3500));
      const codeExpired = await codeFetch(CODE_BASE, 'POST', '/api/auth/reset-password-with-code', { identifier: 'codeuser@gmail.com', code: code1, password: 'Newpass123!', passwordConfirm: 'Newpass123!' });
      check('an expired code (3 s) is rejected', codeExpired.status === 400, JSON.stringify(codeExpired.json));
      // Hourly cap is 3 here: forgot #2 and #3 succeed, #4 is a 429.
      const f2 = await codeFetch(CODE_BASE, 'POST', '/api/auth/forgot-password', { email: 'codeuser@gmail.com' });
      check('second code inside the hour is sent', f2.status === 200, JSON.stringify(f2.json));
      await new Promise((r) => setTimeout(r, 1200));
      const f3 = await codeFetch(CODE_BASE, 'POST', '/api/auth/forgot-password', { email: 'codeuser@gmail.com' });
      check('third code inside the hour is sent', f3.status === 200, JSON.stringify(f3.json));
      await new Promise((r) => setTimeout(r, 1200));
      const f4 = await codeFetch(CODE_BASE, 'POST', '/api/auth/forgot-password', { email: 'codeuser@gmail.com' });
      check('fourth code inside the hour hits the hourly cap (429)', f4.status === 429 && /too many codes/i.test(f4.json.error || ''), JSON.stringify(f4.json));
      const stillOld = await codeFetch(CODE_BASE, 'POST', '/api/auth/login', { identifier: 'codeuser@gmail.com', password: 'Secret123!' });
      check('no code reset happened on the short-limit server, old password still works', stillOld.status === 200, JSON.stringify(stillOld.json));
    } finally { codeServer.kill(); }

    // Unconfigured server: no MAIL_TRANSPORT, no GMAIL vars — the code
    // must NOT be faked and no account must be created or reset.
    const OFF_PORT = 18084; const OFF_BASE = `http://127.0.0.1:${OFF_PORT}`;
    const offEnv = { ...process.env, DATABASE_URL: 'pgmem', JWT_SECRET: 'test-secret', PORT: String(OFF_PORT), OWNER_EMAIL: 'owner-test@gmail.com', LLM_API_KEY: '' };
    delete offEnv.GMAIL_USER; delete offEnv.GMAIL_APP_PASSWORD; delete offEnv.MAIL_TRANSPORT;
    const offServer = spawn('node', [path.join(__dirname, '..', 'server', 'index.js')], { cwd: path.join(__dirname, '..'), env: offEnv, stdio: 'pipe' });
    try {
      check('unconfigured-mail server boots', await waitUp(OFF_BASE));
      const offHealth = await (await fetch(OFF_BASE + '/health')).json();
      check('unconfigured server reports emailConfigured false', offHealth.emailConfigured === false, JSON.stringify(offHealth));
      const offReg = await codeFetch(OFF_BASE, 'POST', '/api/auth/register', { name: 'Off User', email: 'offuser@gmail.com', password: 'Secret123!', role: 'seeker' });
      check('sign-up on the unconfigured server still works (no code, no block)', offReg.status === 201 && !!offReg.json.token, JSON.stringify(offReg.json));
      const offForgot = await codeFetch(OFF_BASE, 'POST', '/api/auth/forgot-password', { email: 'offuser@gmail.com' });
      check('forgot password with no sender says plainly the code could not be sent (never faked)', offForgot.status === 200 && /could not send the code/i.test(offForgot.json.message || ''), JSON.stringify(offForgot.json));
      const offVerify = await codeFetch(OFF_BASE, 'POST', '/api/auth/reset-password-with-code', { identifier: 'offuser@gmail.com', code: '123456', password: 'Newpass123!', passwordConfirm: 'Newpass123!' });
      check('no code exists to verify on the unconfigured server (400)', offVerify.status === 400, JSON.stringify(offVerify.json));
      const offLogin = await codeFetch(OFF_BASE, 'POST', '/api/auth/login', { identifier: 'offuser@gmail.com', password: 'Secret123!' });
      check('the password was not changed on the unconfigured server', offLogin.status === 200, JSON.stringify(offLogin.json));
    } finally { offServer.kill(); }
  } finally {
    server.kill();
  }

  console.log(`\n${passed} passed, ${failed} failed.`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error('Test crashed:', e); process.exit(1); });
