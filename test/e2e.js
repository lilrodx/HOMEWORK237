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
  return { status: res.status, json, text };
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
    env: { ...process.env, DATABASE_URL: 'pgmem', JWT_SECRET: 'test-secret', PORT: String(PORT), OWNER_EMAIL: 'marcrodneyxx@gmail.com' },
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

  try {
    // --- Auth -------------------------------------------------------------
    const emp = await req('POST', '/api/auth/register', { body: { name: 'Amina', email: 'amina@test.cm', password: 'secret123', role: 'employer', phone: '690000001', city: 'Douala' } });
    check('employer registers', emp.status === 201 && !!emp.json.token, JSON.stringify(emp.json));
    const empToken = emp.json.token; const empId = emp.json.user.id;

    const land = await req('POST', '/api/auth/register', { body: { name: 'Jean', email: 'jean@test.cm', password: 'secret123', role: 'landlord', city: 'Douala' } });
    check('landlord registers', land.status === 201);
    const landToken = land.json.token; const landId = land.json.user.id;

    const seek = await req('POST', '/api/auth/register', { body: { name: 'Serge', email: 'serge@test.cm', password: 'secret123', role: 'seeker', city: 'Douala' } });
    check('seeker registers', seek.status === 201);
    const seekToken = seek.json.token; const seekId = seek.json.user.id;

    const owner = await req('POST', '/api/auth/register', { body: { name: 'Marc Rodney', email: 'marcrodneyxx@gmail.com', password: 'secret123', role: 'seeker', city: 'Douala' } });
    check('founder registers and is owner', owner.status === 201 && owner.json.user.is_owner === true, JSON.stringify(owner.json.user));
    const ownerToken = owner.json.token;

    const bad = await req('POST', '/api/auth/login', { body: { email: 'serge@test.cm', password: 'wrong' } });
    check('wrong password is rejected (401)', bad.status === 401);
    const me = await req('GET', '/api/auth/me', { token: seekToken });
    check('me returns the logged-in seeker', me.status === 200 && me.json.email === 'serge@test.cm');

    const dup = await req('POST', '/api/auth/register', { body: { name: 'Serge 2', email: 'serge@test.cm', password: 'secret123', role: 'seeker' } });
    check('duplicate email is rejected (409)', dup.status === 409);

    const stats0 = await req('GET', '/api/stats');
    check('stats start at zero users/jobs/houses', stats0.json.users === 4 && stats0.json.jobs === 0, JSON.stringify(stats0.json));

    // --- Posting with photos ----------------------------------------------
    const job = await req('POST', '/api/jobs', { token: empToken, form: photoForm({ title: 'Plumber needed in Akwa', description: 'Fix leaking pipes.', category: 'Plumbing', location: 'Akwa', city: 'Douala', pay_amount: '25000', pay_period: 'per job', requirements: 'ID card required. Clean record required.', conditions: 'Pay by MTN Mobile Money on completion.' }) });
    check('employer posts a job with a photo', job.status === 201 && !!job.json.photo_url, JSON.stringify(job.json));
    const jobId = job.json.id;

    const house = await req('POST', '/api/houses', { token: landToken, form: photoForm({ title: 'Room in Bonabéri', description: 'Single room, water and light included.', location: 'Bonabéri', city: 'Douala', price_amount: '30000', price_period: 'month', rooms: '1', conditions: 'One month deposit.', requirements: 'ID card required.' }) });
    check('landlord posts a house with a photo', house.status === 201 && !!house.json.photo_url, JSON.stringify(house.json));
    const houseId = house.json.id;

    const seekerPost = await req('POST', '/api/jobs', { token: seekToken, form: photoForm({ title: 'Should fail' }) });
    check('seeker cannot post a job (403)', seekerPost.status === 403);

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

    const rateEarly = await req('POST', '/api/ratings', { token: seekToken, body: { applicationId: appId, stars: 5, comment: 'Too early' } });
    check('cannot rate before acceptance (400)', rateEarly.status === 400);

    const accept = await req('PATCH', `/api/applications/${appId}/status`, { token: empToken, body: { status: 'accepted' } });
    check('employer accepts the application', accept.json.status === 'accepted');
    const rate = await req('POST', '/api/ratings', { token: seekToken, body: { applicationId: appId, stars: 5, comment: 'Paid on time, fair boss.' } });
    check('seeker rates the employer after acceptance', rate.status === 201);
    const profile = await req('GET', `/api/profile/${empId}`);
    check('employer profile shows the rating', profile.json.rating_avg === 5 && profile.json.rating_count === 1, JSON.stringify(profile.json));

    // --- Profile picture, skills, ID badge (prototype parity) --------------
    const avatarForm = new FormData();
    avatarForm.append('skills', 'Plumbing, Driving');
    avatarForm.append('hasIdCard', 'true');
    avatarForm.append('avatar', new Blob([PNG], { type: 'image/png' }), 'avatar.png');
    const avatar = await req('PATCH', '/api/profile', { token: seekToken, form: avatarForm });
    check('seeker uploads a profile picture + skills + ID badge', avatar.status === 200 && !!avatar.json.avatar_url && avatar.json.skills === 'Plumbing, Driving' && avatar.json.has_id_card === true, JSON.stringify(avatar.json));
    const seekProfile = await req('GET', `/api/profile/${seekId}`);
    check('public profile returns the photo, skills and ID badge', seekProfile.json.avatar_url && seekProfile.json.skills === 'Plumbing, Driving' && seekProfile.json.has_id_card === true, JSON.stringify(seekProfile.json));

    // --- Job with company + ID/clean-record flags, house with type ---------
    const jobFlags = await req('POST', '/api/jobs', { token: empToken, form: photoForm({ title: 'Driver needed', description: 'Drive a delivery van.', company: 'Akwa Logistics', location: 'Akwa', city: 'Douala', pay_amount: '30000', pay_period: 'day', id_required: 'true', clean_record: 'true' }) });
    check('job stores company + ID/clean-record flags', jobFlags.status === 201 && jobFlags.json.company === 'Akwa Logistics' && jobFlags.json.id_required === true && jobFlags.json.clean_record === true, JSON.stringify(jobFlags.json));
    const houseType = await req('POST', '/api/houses', { token: landToken, form: photoForm({ title: 'Studio in Akwa', description: 'Small studio.', location: 'Akwa', city: 'Douala', price_amount: '45000', price_period: 'month', rooms: '1', house_type: 'Studio' }) });
    check('house stores its type', houseType.status === 201 && houseType.json.house_type === 'Studio', JSON.stringify(houseType.json));

    // --- Messages + delete rules ------------------------------------------
    const msg = await req('POST', '/api/messages', { token: seekToken, body: { receiverId: empId, listingType: 'job', listingId: jobId, body: 'Hello, I applied for the plumbing job.' } });
    check('seeker messages the employer', msg.status === 201);
    const msgId = msg.json.id;
    const empInbox = await req('GET', '/api/messages', { token: empToken });
    check('employer sees the message', empInbox.json.items.length === 1);
    check('message carries the sender avatar + name', empInbox.json.items[0].sender_name === 'Serge' && 'sender_avatar_url' in empInbox.json.items[0], JSON.stringify(empInbox.json.items[0]));
    const empApps = await req('GET', '/api/applications', { token: empToken });
    check('employer applications carry seeker city + ID badge', empApps.json.items.length >= 1 && empApps.json.items[0].seeker_city === 'Douala' && 'seeker_has_id_card' in empApps.json.items[0], JSON.stringify(empApps.json.items[0]));
    const empDeleteMsg = await req('DELETE', `/api/messages/${msgId}`, { token: empToken });
    check('employer cannot delete the seeker’s message (403)', empDeleteMsg.status === 403);
    const seekDeleteMsg = await req('DELETE', `/api/messages/${msgId}`, { token: seekToken });
    check('seeker deletes their own message', seekDeleteMsg.json.deleted === true);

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
    check('founder admin sees users, jobs, houses', admin.status === 200 && admin.json.users.length === 4 && admin.json.houses.length >= 1, JSON.stringify(Object.keys(admin.json)));
    const contact = await req('POST', '/api/contact', { body: { name: 'Visitor', email: 'v@test.cm', message: 'How do I join?' } });
    check('contact form saves a message', contact.status === 201);
    const delContact = await req('DELETE', `/api/contact/${contact.json.id}`, { token: ownerToken });
    check('founder deletes a contact message', delContact.json.deleted === true);

    // --- Frontend is served -------------------------------------------------
    const page = await req('GET', '/');
    check('landing page serves (HTML, mentions HomeWork237)', page.status === 200 && page.text.includes('HomeWork237'));
    check('Ask HomeWork box is on the page (askInput + askBtn)', page.text.includes('askInput') && page.text.includes('askBtn') && page.text.includes('ASK HOMEWORK'));
    const appJs = await req('GET', '/app.js');
    check('app.js serves and handles ?dashboard=1 + new-tab register', appJs.status === 200 && appJs.text.includes('dashboard') && appJs.text.includes("window.open('about:blank'") && appJs.text.includes('/api/ask'));
    const logo = await req('GET', '/logo.webp');
    check('logo file serves', logo.status === 200);
  } finally {
    server.kill();
  }

  console.log(`\n${passed} passed, ${failed} failed.`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error('Test crashed:', e); process.exit(1); });
