// HomeWork237 — seed script. Creates a few clearly-labelled SAMPLE listings
// so the showcase link does not open empty. Run:  npm run seed
// (needs DATABASE_URL; it will not touch existing rows with the same email/title).
const bcrypt = require('bcryptjs');
const { pool, initDb } = require('./db');

async function main() {
  await initDb();
  const hash = await bcrypt.hash('Sample123!', 10);
  const users = [
    ['Amina B.', 'amina.sample@homework237.example', 'employer', 'Douala'],
    ['Jean K.', 'jean.sample@homework237.example', 'landlord', 'Douala'],
    ['Serge T.', 'serge.sample@homework237.example', 'seeker', 'Douala'],
  ];
  const ids = {};
  for (const [name, email, role, city] of users) {
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, city)
       VALUES ($1,$2,$3,$4,$5) ON CONFLICT (email) DO NOTHING RETURNING id`,
      [name, email, hash, role, city]);
    if (rows[0]) ids[email] = rows[0].id;
    else {
      const r = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
      ids[email] = r.rows[0].id;
    }
  }
  const jobs = [
    ['SAMPLE — Plumber needed in Akwa', 'Fix leaking pipes in a 3-room flat. Tools provided on site.', 'Plumbing', 'Akwa', 'Douala', 25000, 'per job', 'Own tools an advantage. ID card required. Clean record required.', 'Work 8:00–16:00. Agree the amount in Messages before you start.'],
    ['SAMPLE — Electrician for a shop in Bonanjo', 'Wire a small shop and fit 6 lights and 4 sockets.', 'Electrical', 'Bonanjo', 'Douala', 40000, 'per job', 'Must show previous electrical work. ID card required.', 'Agree the amount in Messages before you start.'],
  ];
  for (const [title, desc, cat, loc, city, pay, period, req, cond] of jobs) {
    await pool.query(
      `INSERT INTO jobs (employer_id, title, description, category, location, city, pay_amount, pay_period, requirements, conditions)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT DO NOTHING`,
      [ids['amina.sample@homework237.example'], title, desc, cat, loc, city, pay, period, req, cond]);
  }
  const houses = [
    ['SAMPLE — Room in Bonabéri', 'Single room with shared kitchen, water and light included.', 'Bonabéri', 'Douala', 30000, 'month', 1, 'One month deposit. No loud music after 22:00.', 'ID card required. First month paid upfront.'],
    ['SAMPLE — Studio in Deïdo', 'Self-contained studio near the market, tiled floor, secure compound.', 'Deïdo', 'Douala', 50000, 'month', 1, 'Two months deposit. No pets.', 'ID card required.'],
  ];
  for (const [title, desc, loc, city, price, period, rooms, cond, req] of houses) {
    await pool.query(
      `INSERT INTO houses (landlord_id, title, description, location, city, price_amount, price_period, rooms, conditions, requirements)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT DO NOTHING`,
      [ids['jean.sample@homework237.example'], title, desc, loc, city, price, period, rooms, cond, req]);
  }
  console.log('Seed done. Sample accounts (password: Sample123!): amina.sample@homework237.example, jean.sample@homework237.example, serge.sample@homework237.example');
  await pool.end();
}

main().catch((e) => { console.error(e.message); process.exit(1); });
