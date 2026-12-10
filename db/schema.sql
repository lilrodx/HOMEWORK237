-- HomeWork237 — Supabase starter schema (run AFTER the portable port exists)
-- Mirrors SCHEMA.md. Do not run against the Muse-managed database.
create extension if not exists "pgcrypto";

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  name text not null, email text unique not null,
  password_hash text not null,
  role text check (role in ('seeker','employer','landlord')) not null,
  phone text, city text, bio text,
  is_owner boolean default false,
  avatar_url text,
  google_id text unique,
  facebook_id text unique
);
-- Social sign-in columns for databases created before OAuth was added
-- (initDb runs this file on every startup, so existing tables get them too).
alter table users add column if not exists google_id text unique;
alter table users add column if not exists facebook_id text unique;
create table if not exists jobs (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid references users(id) not null,
  created_at timestamptz default now(),
  title text not null, description text, category text,
  location text, city text,
  pay_amount numeric, pay_currency text default 'XAF', pay_period text,
  requirements text, conditions text,
  photo_url text,
  status text check (status in ('available','reserved','taken')) default 'available'
);
create table if not exists houses (
  id uuid primary key default gen_random_uuid(),
  landlord_id uuid references users(id) not null,
  created_at timestamptz default now(),
  title text not null, description text,
  location text, city text,
  price_amount numeric, price_currency text default 'XAF', price_period text default 'month',
  rooms int, conditions text, requirements text,
  photo_url text,
  status text check (status in ('available','reserved','taken')) default 'available'
);
create table if not exists applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references jobs(id) on delete cascade not null,
  seeker_id uuid references users(id) not null,
  employer_id uuid references users(id) not null,
  message text,
  status text check (status in ('pending','accepted','rejected')) default 'pending',
  created_at timestamptz default now(),
  unique (job_id, seeker_id)
);
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid references users(id) not null,
  receiver_id uuid references users(id) not null,
  listing_type text, listing_id uuid,
  body text not null, created_at timestamptz default now(),
  deleted_by_sender boolean default false
);
create table if not exists ratings (
  id uuid primary key default gen_random_uuid(),
  application_id uuid references applications(id) on delete cascade not null,
  rater_id uuid references users(id) not null,
  rated_id uuid references users(id) not null,
  stars int check (stars between 1 and 5) not null,
  comment text, created_at timestamptz default now()
);
create table if not exists saved_listings (
  user_id uuid references users(id) not null,
  listing_type text check (listing_type in ('job','house')) not null,
  listing_id uuid not null,
  created_at timestamptz default now(),
  primary key (user_id, listing_type, listing_id)
);
create table if not exists contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text, email text, message text,
  created_at timestamptz default now()
);
create index if not exists jobs_status_created_idx on jobs (status, created_at desc);
create index if not exists houses_status_created_idx on houses (status, created_at desc);
create index if not exists applications_job_idx on applications (job_id);
create index if not exists applications_seeker_idx on applications (seeker_id);
create index if not exists messages_receiver_idx on messages (receiver_id, created_at);
create index if not exists ratings_rated_idx on ratings (rated_id);

-- Columns added after the first live deploy (prototype parity: profile
-- photo + skills + ID-card badge, job company + ID/clean-record flags,
-- house type). ALTER ... IF NOT EXISTS is idempotent, so this file can
-- still run safely on every server start against a database that already
-- has these columns.
alter table users add column if not exists avatar_url text;
alter table users add column if not exists banner_url text;
alter table users add column if not exists skills text;
alter table users add column if not exists has_id_card boolean default false;
-- ID-card number for verification: stored ONLY as a SHA-256 hash plus
-- the last 4 digits. The full number is never stored, never shown to
-- anyone (not even the owner after saving), and never put in downloads.
alter table users add column if not exists id_card_number_hash text;
alter table users add column if not exists id_card_last4 text;
alter table jobs add column if not exists company text;
alter table jobs add column if not exists id_required boolean default false;
alter table jobs add column if not exists clean_record boolean default false;
alter table houses add column if not exists house_type text;

-- "Near me": optional coordinates stored with a listing (from the
-- poster's "use my current location"). Only city/quarter is ever shown
-- publicly; exact coordinates are never returned to other users.
alter table jobs add column if not exists latitude double precision;
alter table jobs add column if not exists longitude double precision;
alter table houses add column if not exists latitude double precision;
alter table houses add column if not exists longitude double precision;

-- Forgot password: 6-digit reset codes (2026-12-10). This is the ONLY
-- code in the app — there is NO code at sign-up or log-in. Only the
-- SHA-256 hash is stored, never the code itself. Codes expire after
-- 10 minutes, are single-use, max 5 wrong attempts. Resends are
-- rate-limited per account from created_at (60 s between codes, max
-- 5 per hour, counted on all codes sent in the last hour, used and
-- expired ones included). If email sending is not configured, no
-- code row is created at all — the owner shares a one-time reset
-- link instead.
create table if not exists password_reset_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade not null,
  code_hash text not null,
  attempts integer default 0,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz default now()
);
create index if not exists password_reset_codes_user_idx on password_reset_codes (user_id, created_at desc);

-- Forgot password: one-time reset tokens. Only the SHA-256 hash is
-- stored — never the raw token, never in logs. Expires after 1 hour,
-- single-use (deleted after use). No email sender is configured yet, so
-- the owner admin sees pending requests and can share the reset link.
create table if not exists password_reset_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade not null,
  token_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz default now()
);
create index if not exists password_reset_tokens_user_idx on password_reset_tokens (user_id, created_at desc);

-- Voice messages in chat: audio file URL on a message (body stays a
-- short "Voice message" label; the audio plays from the stored file).
alter table messages add column if not exists audio_url text;

-- In-app notifications (bell/badge): new messages, applications,
-- application decisions, new listings in your city, payment updates.
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) not null,
  kind text not null,
  title text not null,
  body text,
  link_type text,
  link_id uuid,
  is_read boolean default false,
  created_at timestamptz default now()
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);

-- Notification settings: one row per user, all types ON by default
-- except browser alerts (off until the user grants permission in the
-- browser). The server checks these before inserting a notification,
-- so turning a type off really stops that kind of alert. A real phone
-- push when the site is closed needs the mobile app later — on the
-- website, alerts arrive in-app (bell + badge) and, with permission,
-- as browser notifications while the site is open or installed.
create table if not exists notification_settings (
  user_id uuid primary key references users(id) on delete cascade,
  messages boolean default true,
  new_listings boolean default true,
  applications boolean default true,
  saved_searches boolean default true,
  browser boolean default false,
  created_at timestamptz default now()
);

-- Saved searches / alerts: a seeker saves a search and sees matching
-- new listings under it.
create table if not exists saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) not null,
  query text,
  city text,
  max_price numeric,
  listing_type text check (listing_type in ('job','house','both')) default 'both',
  created_at timestamptz default now()
);
create index if not exists saved_searches_user_idx on saved_searches (user_id, created_at desc);

-- Reports: a user flags a listing or another user for the owner admin.
create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references users(id) not null,
  target_type text check (target_type in ('listing','user')) not null,
  target_id uuid not null,
  reason text not null,
  status text check (status in ('open','reviewed')) default 'open',
  created_at timestamptz default now()
);
create index if not exists reports_status_idx on reports (status, created_at desc);

-- Likes: a quick ❤️ on a job or house (social feed). One like per user
-- per listing; the count is shown on the card and in the reel.
create table if not exists likes (
  user_id uuid references users(id) not null,
  listing_type text check (listing_type in ('job','house')) not null,
  listing_id uuid not null,
  created_at timestamptz default now(),
  primary key (user_id, listing_type, listing_id)
);
create index if not exists likes_listing_idx on likes (listing_type, listing_id, created_at desc);

-- Message read state (WhatsApp-style ticks): set when the receiver opens
-- the thread. NULL = sent, not yet seen.
alter table messages add column if not exists read_at timestamptz;

-- Site-wide language setting: the user picks English, French or
-- Cameroonian Pidgin in Settings (or on the landing page) and the whole
-- site switches. Stored on the profile so it follows the account to a
-- new device; the browser's localStorage copy wins on a device where the
-- user already picked one. Default 'en'.
alter table users add column if not exists language text check (language in ('en','fr','pidgin')) default 'en';

-- Username login (2026-12-10): a short sign-in name, so nobody has to
-- type their email or phone every time. Unique, stored lowercase; NULL
-- for accounts created before usernames existed (they pick one in
-- Profile). Multiple NULLs are fine under a Postgres unique constraint.
alter table users add column if not exists username text unique;

-- Account security (2026-12-08): two-factor authentication (TOTP), and
-- token versioning so "log out everywhere" can invalidate old logins.
-- 2FA secret is stored server-side only, never returned except at setup
-- time (the secret itself, once, so the user can add it to their
-- authenticator app). Backup codes are stored only as SHA-256 hashes.
alter table users add column if not exists two_factor_enabled boolean default false;
alter table users add column if not exists two_factor_secret text;
alter table users add column if not exists token_version integer default 0;
create table if not exists two_factor_backup_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade not null,
  code_hash text not null,
  used_at timestamptz,
  created_at timestamptz default now()
);
create index if not exists two_factor_backup_codes_user_idx on two_factor_backup_codes (user_id, used_at);
