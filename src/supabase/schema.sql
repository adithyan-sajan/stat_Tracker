-- Solo Leveling Stat Tracker — Supabase schema (v1)
-- Applied once to the Supabase project. Local SQLite mirrors this via migrations.

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Profiles: extends Supabase Auth users. Stores timezone for daily-quest reset.
create table if not exists profiles (
  id uuid references auth.users not null primary key,
  email text,
  timezone text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Stats: attribute definitions (strength, agility, intelligence)
create table if not exists stats (
  id uuid default uuid_generate_v4() primary key,
  code text unique not null,        -- 'strength' | 'agility' | 'intelligence'
  label text not null,
  description text,
  created_at timestamptz default now()
);

-- Characters: one per user (1:1 with profiles.id)
create table if not exists characters (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) not null unique,
  name text not null default 'Hunter',
  level integer not null default 1,
  xp bigint not null default 0,
  strength integer not null default 10,
  agility integer not null default 10,
  intelligence integer not null default 10,
  skill_points integer not null default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Quests: daily (repeatable, resets daily) and one-time (do once)
create table if not exists quests (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) not null,
  type text not null check (type in ('daily', 'one_time')),
  title text not null,
  description text,
  category text not null,           -- 'workout' | 'study' | 'other' -> determines stat gain
  xp_reward integer not null default 100,
  stat_reward jsonb not null default '{}'::jsonb,  -- e.g. {"strength": 5}
  is_active boolean not null default true,
  resets_at timestamptz,            -- next midnight for daily quests
  completed_at timestamptz,         -- null if not done; set once for one-time
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Quest log: audit + idempotency of completions. No sync_status here (sync_queue owns it).
create table if not exists quest_log (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) not null,
  quest_id uuid references quests(id) not null,
  completed_at timestamptz default now(),
  xp_awarded integer not null default 0,
  stats_awarded jsonb not null default '{}'::jsonb,
  device_id text,                   -- originating device for cross-device dedupe
  created_at timestamptz default now()
);

-- Skills: unlockable abilities purchased with skill points
create table if not exists skills (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) not null,
  code text not null,
  name text not null,
  description text,
  cost integer not null default 1,  -- skill points
  effect jsonb not null default '{}'::jsonb,  -- stub for deferred PVP
  unlocked_at timestamptz,          -- null if locked
  created_at timestamptz default now()
);

-- Indexes on foreign keys (per Supabase Postgres best practices)
create index if not exists idx_profiles_email on profiles(email);
create index if not exists idx_characters_user_id on characters(user_id);
create index if not exists idx_quests_user_id on quests(user_id);
create index if not exists idx_quests_user_id_type on quests(user_id, type);
create index if not exists idx_quest_log_user_id on quest_log(user_id);
create index if not exists idx_quest_log_quest_id on quest_log(quest_id);
create index if not exists idx_skills_user_id on skills(user_id);

-- Expose tables to Supabase Data API (anon/authenticated roles) alongside RLS
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- RLS: users can only read/write their own rows
alter table profiles enable row level security;
alter table characters enable row level security;
alter table stats enable row level security;
alter table quests enable row level security;
alter table quest_log enable row level security;
alter table skills enable row level security;

create policy "users own their profiles" on profiles
  for all using (auth.uid() = id);

create policy "users own their characters" on characters
  for all using (auth.uid() = user_id);

create policy "users can read all stats" on stats
  for select using (true);

create policy "users own their quests" on quests
  for all using (auth.uid() = user_id);

create policy "users own their quest log" on quest_log
  for all using (auth.uid() = user_id);

create policy "users own their skills" on skills
  for all using (auth.uid() = user_id);

-- Seed stats
insert into stats (code, label, description) values
  ('strength', 'Strength', 'Physical power. Gained from workout quests.'),
  ('agility', 'Agility', 'Speed and reflexes. Gained from movement/agility quests.'),
  ('intelligence', 'Intelligence', 'Knowledge and wisdom. Gained from study quests.')
on conflict (code) do nothing;
