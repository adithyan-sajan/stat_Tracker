-- Solo Leveling Stat Tracker - Supabase Schema
-- Run this in Supabase SQL Editor or via `supabase db push`

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Profiles table (extends auth.users)
create table if not exists profiles (
  id uuid references auth.users on delete cascade primary key,
  email text,
  display_name text,
  avatar_url text,
  timezone text default 'UTC',
  daily_reminder_time time default '09:00',
  external_share_bonus_claimed boolean default false,
  external_share_bonus_claimed_at timestamp with time zone,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Characters table (1:1 with profiles)
create table if not exists characters (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) on delete cascade not null unique,
  name text not null default 'Hunter',
  level integer not null default 1,
  xp bigint not null default 0,
  strength integer not null default 10,
  agility integer not null default 10,
  intelligence integer not null default 10,
  skill_points integer not null default 0,
  rank text not null default 'E',
  hp integer not null default 10,
  mp integer not null default 5,
  dodge numeric(5,4) not null default 0.05,
  crit numeric(5,4) not null default 0.03,
  speed integer not null default 10,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Quest templates (system-defined)
create table if not exists quests (
  id uuid default uuid_generate_v4() primary key,
  title text not null,
  description text,
  category text not null check (category in ('workout', 'study', 'move')),
  stat_reward text not null check (stat_reward in ('strength', 'agility', 'intelligence')),
  xp_reward integer not null default 100,
  stat_reward_amount integer not null default 5,
  is_daily boolean not null default true,
  is_active boolean not null default true,
  created_at timestamp with time zone default now()
);

-- Quest log (user completions with verification)
create table if not exists quest_log (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) on delete cascade not null,
  quest_id uuid references quests(id) on delete cascade not null,
  proof_url text not null,
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  verification_count integer not null default 0,
  required_verifications integer not null default 2,
  verifier_ids uuid[] not null default '{}',
  verified_at timestamp with time zone,
  completed_at timestamp with time zone default now(),
  xp_awarded integer not null default 0,
  stat_awarded text,
  stat_amount integer not null default 0,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Skill definitions (system-defined)
create table if not exists skills (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  description text,
  icon text,
  stat_scaling text not null check (stat_scaling in ('strength', 'agility', 'intelligence')),
  base_damage integer not null default 0,
  heal_amount integer not null default 0,
  mp_cost integer not null default 0,
  cooldown_seconds integer not null default 0,
  effect_type text not null check (effect_type in ('damage', 'heal', 'buff', 'debuff')),
  effect_data jsonb not null default '{}',
  unlock_cost integer not null default 1,
  is_active boolean not null default true,
  created_at timestamp with time zone default now()
);

-- User skills (unlocked + equipped)
create table if not exists user_skills (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) on delete cascade not null,
  skill_id uuid references skills(id) on delete cascade not null,
  unlocked_at timestamp with time zone default now(),
  equipped_slot integer check (equipped_slot >= 0 and equipped_slot < 4),
  unique (user_id, skill_id)
);

-- Friends system
create table if not exists friends (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) on delete cascade not null,
  friend_id uuid references profiles(id) on delete cascade not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'blocked')),
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  unique (user_id, friend_id)
);

-- Feed posts (quest shares)
create table if not exists feed_posts (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) on delete cascade not null,
  quest_log_id uuid references quest_log(id) on delete cascade not null,
  shared_externally boolean not null default false,
  external_platform text,
  deep_link_code text unique,
  bonus_claimed boolean not null default false,
  created_at timestamp with time zone default now()
);

-- Battle logs (PVP)
create table if not exists battle_logs (
  id uuid default uuid_generate_v4() primary key,
  challenger_id uuid references profiles(id) on delete cascade not null,
  target_id uuid references profiles(id) on delete cascade not null,
  status text not null default 'pending' check (status in ('pending', 'active', 'completed', 'draw')),
  current_turn integer not null default 1,
  max_turns integer not null default 20,
  challenger_hp integer not null,
  target_hp integer not null,
  challenger_mp integer not null,
  target_mp integer not null,
  challenger_stats jsonb not null,
  target_stats jsonb not null,
  turns jsonb not null default '[]',
  winner_id uuid,
  started_at timestamp with time zone,
  completed_at timestamp with time zone,
  created_at timestamp with time zone default now()
);

-- Turn actions (for PVP)
create table if not exists turn_actions (
  id uuid default uuid_generate_v4() primary key,
  battle_id uuid references battle_logs(id) on delete cascade not null,
  user_id uuid references profiles(id) on delete cascade not null,
  skill_id uuid references skills(id) on delete cascade not null,
  turn_number integer not null,
  created_at timestamp with time zone default now(),
  unique (battle_id, user_id, turn_number)
);

-- Notifications
create table if not exists notifications (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) on delete cascade not null,
  type text not null check (type in ('quest_verified', 'quest_rejected', 'challenge_received', 'daily_reminder', 'level_up', 'rank_up', 'skill_unlocked')),
  title text not null,
  body text not null,
  data jsonb not null default '{}',
  read boolean not null default false,
  created_at timestamp with time zone default now()
);

-- Enable RLS
alter table profiles enable row level security;
alter table characters enable row level security;
alter table quests enable row level security;
alter table quest_log enable row level security;
alter table skills enable row level security;
alter table user_skills enable row level security;
alter table friends enable row level security;
alter table feed_posts enable row level security;
alter table battle_logs enable row level security;
alter table turn_actions enable row level security;
alter table notifications enable row level security;

-- Profiles policies
create policy "Users can view own profile" on profiles
  for select using (auth.uid() = id);

create policy "Users can update own profile" on profiles
  for update using (auth.uid() = id);

-- Characters policies
create policy "Users can view own character" on characters
  for select using (auth.uid() = user_id);

create policy "Users can insert own character" on characters
  for insert with check (auth.uid() = user_id);

create policy "Users can update own character" on characters
  for update using (auth.uid() = user_id);

-- Quests policies (read-only for users)
create policy "Users can view active quests" on quests
  for select using (is_active = true);

-- Quest log policies
create policy "Users can view own quest log" on quest_log
  for select using (auth.uid() = user_id);

create policy "Users can insert own quest log" on quest_log
  for insert with check (auth.uid() = user_id);

create policy "Users can update own quest log (for verification)" on quest_log
  for update using (auth.uid() = user_id or auth.uid() = any(verifier_ids));

-- Skills policies (read-only for users)
create policy "Users can view active skills" on skills
  for select using (is_active = true);

-- User skills policies
create policy "Users can view own skills" on user_skills
  for select using (auth.uid() = user_id);

create policy "Users can insert own skills" on user_skills
  for insert with check (auth.uid() = user_id);

create policy "Users can update own skills" on user_skills
  for update using (auth.uid() = user_id);

-- Friends policies
create policy "Users can view own friends" on friends
  for select using (auth.uid() = user_id or auth.uid() = friend_id);

create policy "Users can insert friend requests" on friends
  for insert with check (auth.uid() = user_id);

create policy "Users can update own friend requests" on friends
  for update using (auth.uid() = user_id or auth.uid() = friend_id);

-- Feed posts policies
create policy "Users can view friends' feed posts" on feed_posts
  for select using (
    auth.uid() = user_id or
    exists (
      select 1 from friends
      where (user_id = auth.uid() and friend_id = feed_posts.user_id and status = 'accepted')
         or (friend_id = auth.uid() and user_id = feed_posts.user_id and status = 'accepted')
    )
  );

create policy "Users can insert own feed posts" on feed_posts
  for insert with check (auth.uid() = user_id);

-- Battle logs policies
create policy "Users can view own battles" on battle_logs
  for select using (auth.uid() = challenger_id or auth.uid() = target_id);

create policy "Users can insert battles they start" on battle_logs
  for insert with check (auth.uid() = challenger_id);

create policy "Users can update battles they're in" on battle_logs
  for update using (auth.uid() = challenger_id or auth.uid() = target_id);

-- Turn actions policies
create policy "Users can view own battle actions" on turn_actions
  for select using (
    exists (
      select 1 from battle_logs
      where id = turn_actions.battle_id
      and (challenger_id = auth.uid() or target_id = auth.uid())
    )
  );

create policy "Users can insert own turn actions" on turn_actions
  for insert with check (auth.uid() = user_id);

-- Notifications policies
create policy "Users can view own notifications" on notifications
  for select using (auth.uid() = user_id);

create policy "Users can update own notifications" on notifications
  for update using (auth.uid() = user_id);

-- Indexes for performance
create index if not exists idx_characters_user_id on characters(user_id);
create index if not exists idx_quest_log_user_id on quest_log(user_id);
create index if not exists idx_quest_log_status on quest_log(status);
create index if not exists idx_quest_log_verifier_ids on quest_log using gin (verifier_ids);
create index if not exists idx_user_skills_user_id on user_skills(user_id);
create index if not exists idx_friends_user_id on friends(user_id);
create index if not exists idx_friends_friend_id on friends(friend_id);
create index if not exists idx_friends_status on friends(status);
create index if not exists idx_feed_posts_user_id on feed_posts(user_id);
create index if not exists idx_battle_logs_challenger_id on battle_logs(challenger_id);
create index if not exists idx_battle_logs_target_id on battle_logs(target_id);
create index if not exists idx_battle_logs_status on battle_logs(status);
create index if not exists idx_turn_actions_battle_id on turn_actions(battle_id);
create index if not exists idx_notifications_user_id on notifications(user_id);
create index if not exists idx_notifications_read on notifications(read);

-- Trigger for updated_at
create or replace function update_updated_at_column()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger update_profiles_updated_at
  before update on profiles
  for each row execute function update_updated_at_column();

create trigger update_characters_updated_at
  before update on characters
  for each row execute function update_updated_at_column();

create trigger update_quest_log_updated_at
  before update on quest_log
  for each row execute function update_updated_at_column();

create trigger update_friends_updated_at
  before update on friends
  for each row execute function update_updated_at_column();