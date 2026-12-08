// HomeWork237 — database + photo storage.
// Production: Postgres on Supabase, via DATABASE_URL.
// Photos: Supabase Storage bucket `listing-photos` when SUPABASE_URL and
// SUPABASE_SERVICE_ROLE_KEY are set. Otherwise photos are stored under
// ./uploads (dev only — Render's free disk is ephemeral, so this is NOT
// suitable for production; production must set the Supabase keys).
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  throw new Error('DATABASE_URL is required (Supabase Postgres connection string). See .env.example.');
}

// TEST HOOK ONLY: DATABASE_URL=pgmem runs the app against an in-memory
// Postgres emulation (pg-mem) so `npm test` works without a real database.
// Production always uses a real DATABASE_URL and never takes this path.
let pool;
if (DATABASE_URL === 'pgmem') {
  const { newDb } = require('pg-mem');
  const db = newDb();
  // pg-mem needs these extensions/functions the schema uses.
  db.public.registerFunction({ name: 'gen_random_uuid', returns: 'uuid', impure: true, implementation: () => require('crypto').randomUUID() });
  const { Pool: MemPool } = db.adapters.createPg();
  pool = new MemPool();
} else {
  const { Pool: PgPool } = require('pg');
  pool = new PgPool({
    connectionString: DATABASE_URL,
    // Supabase pooled connections (port 6543) need SSL; direct (5432) too.
    ssl: { rejectUnauthorized: false },
    max: 5,
  });
}

const schemaPath = path.join(__dirname, '..', 'db', 'schema.sql');

async function initDb() {
  let sql = fs.readFileSync(schemaPath, 'utf8');
  if (DATABASE_URL === 'pgmem') {
    // pg-mem has no pgcrypto extension; gen_random_uuid() is registered
    // above instead, so drop that one line for the in-memory test run.
    sql = sql.replace(/create extension[^;]*;/i, '');
  }
  await pool.query(sql);
}

// --- Photo storage ---------------------------------------------------------
let supabase = null;
if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
  const { createClient } = require('@supabase/supabase-js');
  supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
}
const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'listing-photos';
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

function storageConfigured() {
  return !!supabase;
}

// Plain-words messages the user sees when photo/audio storage fails.
// The raw Supabase error (e.g. "signature verification failed") is
// logged server-side only and is NEVER sent to the client — it would
// mean nothing to the user and could leak server details. A failed
// upload here almost always means the SUPABASE_SERVICE_ROLE_KEY in
// Render does not match this Supabase project.
const PHOTO_SAVE_FAILED = 'Your photo could not be saved — the site\u2019s photo storage needs fixing. Try again later.';
const AUDIO_SAVE_FAILED = 'Your voice note could not be saved — the site\u2019s photo storage needs fixing. Try again later.';
// Mark an error as a storage failure with its plain-words message.
function storageError(rawMessage, userMessage) {
  const err = new Error(rawMessage);
  err.photoError = true;
  err.userMessage = userMessage;
  return err;
}

// Store a non-image file (e.g. a voice note) the same way as a photo,
// but without any image processing. ext: e.g. 'webm'. Returns a URL/path.
async function storeAudio(buffer, ext, contentType) {
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  if (supabase) {
    const { error } = await supabase.storage.from(BUCKET).upload(name, buffer, {
      contentType: contentType || 'audio/webm',
      upsert: false,
    });
    if (error) {
      console.error('Voice-note upload failed (Supabase):', error.message);
      throw storageError('Voice note upload failed: ' + error.message, AUDIO_SAVE_FAILED);
    }
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(name);
    return data.publicUrl;
  }
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.writeFileSync(path.join(UPLOADS_DIR, name), buffer);
  return `/uploads/${name}`;
}

// buffer: image bytes, ext: e.g. 'jpg'. Returns a URL/path to store in photo_url.
async function storePhoto(buffer, ext) {
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  if (supabase) {
    const { error } = await supabase.storage.from(BUCKET).upload(name, buffer, {
      contentType: `image/${ext === 'jpg' ? 'jpeg' : ext}`,
      upsert: false,
    });
    if (error) {
      // Logged server-side only (never the key). "signature verification
      // failed" here means the SUPABASE_SERVICE_ROLE_KEY in Render does
      // not match this Supabase project — the anon key, a truncated key,
      // or a key from another project will not work.
      console.error('Photo upload failed (Supabase):', error.message);
      throw storageError('Photo upload failed: ' + error.message, PHOTO_SAVE_FAILED);
    }
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(name);
    return data.publicUrl;
  }
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.writeFileSync(path.join(UPLOADS_DIR, name), buffer);
  return `/uploads/${name}`;
}

async function deletePhoto(photoUrl) {
  if (!photoUrl) return;
  try {
    if (supabase && photoUrl.startsWith('http')) {
      const name = photoUrl.split('/').pop();
      await supabase.storage.from(BUCKET).remove([name]);
    } else if (photoUrl.startsWith('/uploads/')) {
      const p = path.join(__dirname, '..', photoUrl);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  } catch (_) {
    // Photo cleanup must never block a delete.
  }
}

module.exports = { pool, initDb, storePhoto, storeAudio, deletePhoto, storageConfigured, storageBucket: BUCKET, UPLOADS_DIR };
