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
  avatar_url text
);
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
alter table users add column if not exists skills text;
alter table users add column if not exists has_id_card boolean default false;
alter table jobs add column if not exists company text;
alter table jobs add column if not exists id_required boolean default false;
alter table jobs add column if not exists clean_record boolean default false;
alter table houses add column if not exists house_type text;
