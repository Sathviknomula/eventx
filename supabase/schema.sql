-- EventX - Hackathon Registration & Team Management
-- Supabase / PostgreSQL Database Schema
-- Run this script in the Supabase SQL Editor to create all tables,
-- constraints, indexes, Row Level Security policies, and sample events.

create extension if not exists "pgcrypto";

-- =============================================================================
-- 1. USERS
-- =============================================================================
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null unique,
  password_hash text not null,
  organization text default '',
  role text not null default 'participant' check (role in ('participant', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_users_email on public.users (lower(email));

-- =============================================================================
-- 2. EVENTS (HACKATHONS)
-- =============================================================================
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null,
  theme text not null default 'General',
  location text not null,
  mode text not null default 'In-Person' check (mode in ('In-Person', 'Online', 'Hybrid')),
  event_date timestamptz not null,
  end_date timestamptz not null,
  registration_deadline timestamptz not null,
  max_team_size integer not null default 4 check (max_team_size >= 1 and max_team_size <= 10),
  prize_pool text default '',
  status text not null default 'open' check (status in ('open', 'closed', 'completed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_events_status on public.events (status);
create index if not exists idx_events_date on public.events (event_date);

-- =============================================================================
-- 3. REGISTRATIONS
-- Prevents duplicate registrations with UNIQUE(user_id, event_id).
-- =============================================================================
create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  participant_name text not null,
  participant_email text not null,
  organization text default '',
  track text default 'General',
  experience_level text not null default 'Intermediate'
    check (experience_level in ('Beginner', 'Intermediate', 'Advanced')),
  notes text default '',
  status text not null default 'confirmed' check (status in ('confirmed', 'cancelled')),
  created_at timestamptz not null default now(),
  constraint uq_registrations_user_event unique (user_id, event_id)
);

create index if not exists idx_registrations_user on public.registrations (user_id);
create index if not exists idx_registrations_event on public.registrations (event_id);

-- =============================================================================
-- 4. TEAMS
-- =============================================================================
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  description text default '',
  team_code text not null unique,
  leader_id uuid not null references public.users(id) on delete cascade,
  max_members integer not null default 4 check (max_members >= 1 and max_members <= 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_teams_event on public.teams (event_id);
create index if not exists idx_teams_leader on public.teams (leader_id);
create index if not exists idx_teams_code on public.teams (upper(team_code));

-- =============================================================================
-- 5. TEAM MEMBERS
-- =============================================================================
create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  role text not null default 'member' check (role in ('leader', 'member')),
  joined_at timestamptz not null default now(),
  constraint uq_team_members_team_user unique (team_id, user_id)
);

create index if not exists idx_team_members_team on public.team_members (team_id);
create index if not exists idx_team_members_user on public.team_members (user_id);

-- =============================================================================
-- 6. ROW LEVEL SECURITY (RLS)
-- Backend API uses SUPABASE_SERVICE_ROLE_KEY for verified operations.
-- These policies protect tables if accessed directly via Supabase client keys.
-- =============================================================================
alter table public.users enable row level security;
alter table public.events enable row level security;
alter table public.registrations enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;

-- Events are publicly readable
drop policy if exists "Events are publicly viewable" on public.events;
create policy "Events are publicly viewable"
  on public.events for select
  using (true);

-- Users can view and update only their own profile (when using Supabase Auth UIDs)
drop policy if exists "Users read own record" on public.users;
create policy "Users read own record"
  on public.users for select
  using (auth.uid() = id);

drop policy if exists "Users update own record" on public.users;
create policy "Users update own record"
  on public.users for update
  using (auth.uid() = id);

-- Registrations: users can read and insert only their own registrations
drop policy if exists "Users read own registrations" on public.registrations;
create policy "Users read own registrations"
  on public.registrations for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own registrations" on public.registrations;
create policy "Users insert own registrations"
  on public.registrations for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own registrations" on public.registrations;
create policy "Users delete own registrations"
  on public.registrations for delete
  using (auth.uid() = user_id);

-- Teams: members can read their teams; only leaders can update/delete
drop policy if exists "Team members read teams" on public.teams;
create policy "Team members read teams"
  on public.teams for select
  using (
    leader_id = auth.uid()
    or exists (
      select 1 from public.team_members tm
      where tm.team_id = teams.id and tm.user_id = auth.uid()
    )
  );

drop policy if exists "Leaders update own teams" on public.teams;
create policy "Leaders update own teams"
  on public.teams for update
  using (leader_id = auth.uid());

drop policy if exists "Leaders delete own teams" on public.teams;
create policy "Leaders delete own teams"
  on public.teams for delete
  using (leader_id = auth.uid());

-- Team members: visible to members of the same team
drop policy if exists "Members read team roster" on public.team_members;
create policy "Members read team roster"
  on public.team_members for select
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.teams t
      where t.id = team_members.team_id and t.leader_id = auth.uid()
    )
  );

-- =============================================================================
-- 7. SAMPLE HACKATHON EVENTS (SEED DATA)
-- =============================================================================
insert into public.events (
  slug, title, description, theme, location, mode,
  event_date, end_date, registration_deadline, max_team_size, prize_pool, status
)
values
  (
    'ai-builders-sprint-2027',
    'AI Builders Sprint 2027',
    'Build practical AI copilots, agentic workflows, and applied machine learning products in 36 hours. Mentors from engineering teams will guide architecture, evals, and live demos.',
    'AI & ML',
    'Bengaluru Innovation Hub',
    'Hybrid',
    '2027-02-06T09:00:00Z',
    '2027-02-07T21:00:00Z',
    '2027-02-01T23:59:59Z',
    4,
    '$15,000',
    'open'
  ),
  (
    'cloud-native-hack-weekend',
    'Cloud Native Hack Weekend',
    'Design resilient distributed systems, developer tooling, and observable cloud platforms. Focus on simplicity, reliability, and real-world deployment pipelines.',
    'Cloud & DevOps',
    'Online (Global)',
    'Online',
    '2027-02-20T10:00:00Z',
    '2027-02-22T10:00:00Z',
    '2027-02-15T23:59:59Z',
    4,
    '$10,000',
    'open'
  ),
  (
    'civictech-impact-challenge',
    'CivicTech Impact Challenge',
    'Create digital solutions that improve public services, urban mobility, local healthcare access, and community sustainability using open datasets.',
    'Social Impact',
    'Hyderabad Tech Campus',
    'In-Person',
    '2027-03-05T08:30:00Z',
    '2027-03-06T20:00:00Z',
    '2027-02-26T23:59:59Z',
    5,
    '$12,000',
    'open'
  ),
  (
    'fintech-trust-hackathon',
    'FinTech & Trust Hackathon',
    'Reimagine payments, transparent budgeting, fraud prevention, and small-business lending tools with a focus on security and user clarity.',
    'FinTech',
    'Mumbai Fintech Center',
    'Hybrid',
    '2027-03-19T09:00:00Z',
    '2027-03-21T18:00:00Z',
    '2027-03-12T23:59:59Z',
    4,
    '$20,000',
    'open'
  ),
  (
    'campus-web-builders-jam',
    'Campus Web Builders Jam',
    'A beginner-friendly 24-hour hackathon for students and early-career developers to ship polished full-stack web apps from scratch.',
    'Web Development',
    'Online (Discord + EventX)',
    'Online',
    '2027-01-23T09:00:00Z',
    '2027-01-24T17:00:00Z',
    '2027-01-19T23:59:59Z',
    3,
    '$5,000',
    'open'
  ),
  (
    'climate-grid-codeathon',
    'Climate & Grid Codeathon',
    'Prototype energy analytics dashboards, smart grid optimization tools, and carbon-tracking applications for modern campuses and enterprises.',
    'ClimateTech',
    'Chennai Research Park',
    'In-Person',
    '2027-04-02T09:00:00Z',
    '2027-04-04T17:00:00Z',
    '2027-03-25T23:59:59Z',
    4,
    '$14,000',
    'open'
  )
on conflict (slug) do nothing;
