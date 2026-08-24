-- ============================================================================
-- Folio — Career Vault
--
-- Core idea: an achievement is structured *evidence*, not a bullet string.
-- Because impact, ownership, scope and timeframe are separate columns, the
-- composition engine can rank evidence against a target role, and the career
-- editor can detect exactly which dimension is missing and ask about it.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type ownership_level as enum ('led', 'co_led', 'contributed', 'supported');
create type metric_direction as enum ('increase', 'decrease', 'absolute');
create type link_kind as enum ('github', 'linkedin', 'portfolio', 'writing', 'dribbble', 'x', 'other');
create type project_kind as enum ('product', 'case_study', 'open_source', 'side_project', 'research');
create type evidence_kind as enum ('screenshot', 'link', 'metric', 'document', 'quote');
create type layout_behavior as enum ('executive', 'designer', 'engineer', 'founder', 'generalist');
create type resume_status as enum ('draft', 'published');
create type skill_category as enum ('language', 'framework', 'tool', 'platform', 'domain', 'craft', 'leadership');

-- ---------------------------------------------------------------------------
-- Profile — the identity layer
-- ---------------------------------------------------------------------------

create table profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  handle       text unique not null check (handle ~ '^[a-z0-9][a-z0-9-]{1,38}$'),
  full_name    text not null default '',
  headline     text not null default '',
  summary      text not null default '',
  location     text not null default '',
  email        text not null default '',
  phone        text not null default '',
  website      text not null default '',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table links (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references profiles (id) on delete cascade,
  kind         link_kind not null default 'other',
  label        text not null default '',
  url          text not null,
  sort_index   int  not null default 0
);
create index links_profile_idx on links (profile_id);

-- ---------------------------------------------------------------------------
-- Career history
-- ---------------------------------------------------------------------------

create table roles (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references profiles (id) on delete cascade,
  company      text not null,
  title        text not null,
  location     text not null default '',
  employment_type text not null default 'Full-time',
  start_date   date not null,
  end_date     date,                                  -- null = current
  summary      text not null default '',
  -- Scope signals used for ranking and for the "executive" behavior
  team_size    int,
  reports      int,
  sort_index   int not null default 0
);
create index roles_profile_idx on roles (profile_id);

create table projects (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references profiles (id) on delete cascade,
  role_id      uuid references roles (id) on delete set null,
  name         text not null,
  kind         project_kind not null default 'product',
  your_role    text not null default '',
  url          text not null default '',
  summary      text not null default '',
  start_date   date,
  end_date     date,
  sort_index   int not null default 0
);
create index projects_profile_idx on projects (profile_id);

create table education (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references profiles (id) on delete cascade,
  school       text not null,
  degree       text not null default '',
  field        text not null default '',
  start_date   date,
  end_date     date,
  notes        text not null default '',
  sort_index   int not null default 0
);
create index education_profile_idx on education (profile_id);

create table skills (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references profiles (id) on delete cascade,
  name         text not null,
  category     skill_category not null default 'tool',
  years        numeric(3,1),
  is_core      boolean not null default false,
  unique (profile_id, name)
);
create index skills_profile_idx on skills (profile_id);

-- ---------------------------------------------------------------------------
-- Achievements — the evidence table
-- ---------------------------------------------------------------------------

create table achievements (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references profiles (id) on delete cascade,
  role_id      uuid references roles (id) on delete cascade,
  project_id   uuid references projects (id) on delete set null,

  -- What you did
  headline     text not null,                          -- "Rebuilt checkout"
  detail       text not null default '',               -- longer narrative, human layer only

  -- How much of it was yours
  ownership    ownership_level not null default 'contributed',
  team_size    int,

  -- What changed (the credibility core)
  metric_label     text,                               -- "Conversion"
  metric_value     numeric,                            -- 23
  metric_unit      text,                               -- "%" | "M ARR" | "ms"
  metric_direction metric_direction,
  metric_baseline  text,                               -- "from 61% to 84%"
  users_affected   text,                               -- "2.4M monthly active"
  timeframe        text,                               -- "over two quarters"

  tags         text[] not null default '{}',           -- domain keywords for matching
  skills       text[] not null default '{}',           -- skill keywords for matching

  occurred_on  date,
  sort_index   int not null default 0,
  created_at   timestamptz not null default now()
);
create index achievements_profile_idx on achievements (profile_id);
create index achievements_role_idx on achievements (role_id);
create index achievements_tags_idx on achievements using gin (tags);
create index achievements_skills_idx on achievements using gin (skills);

-- Evidence strength, computed from which dimensions are actually filled in.
-- This is what drives the career editor's follow-up questions and contributes
-- to ranking. 0..100.
create or replace function achievement_strength(a achievements)
returns int language sql immutable as $$
  select least(100,
      (case when a.metric_value is not null then 34 else 0 end)
    + (case when a.metric_baseline is not null and a.metric_baseline <> '' then 12 else 0 end)
    + (case when a.users_affected is not null and a.users_affected <> '' then 14 else 0 end)
    + (case when a.ownership in ('led','co_led') then 14 else 6 end)
    + (case when a.team_size is not null then 10 else 0 end)
    + (case when a.timeframe is not null and a.timeframe <> '' then 8 else 0 end)
    + (case when cardinality(a.tags) > 0 then 8 else 0 end)
  );
$$;

create table evidence (
  id             uuid primary key default gen_random_uuid(),
  profile_id     uuid not null references profiles (id) on delete cascade,
  achievement_id uuid references achievements (id) on delete cascade,
  project_id     uuid references projects (id) on delete cascade,
  kind           evidence_kind not null default 'link',
  title          text not null default '',
  url            text not null default '',
  body           text not null default '',
  sort_index     int not null default 0
);
create index evidence_profile_idx on evidence (profile_id);
create index evidence_achievement_idx on evidence (achievement_id);

create table recommendations (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references profiles (id) on delete cascade,
  role_id      uuid references roles (id) on delete set null,
  author       text not null,
  author_title text not null default '',
  relationship text not null default '',
  body         text not null,
  sort_index   int not null default 0
);
create index recommendations_profile_idx on recommendations (profile_id);

-- ---------------------------------------------------------------------------
-- Resumes — a composition against a specific target
--
-- `composed` is a frozen snapshot of everything the public page needs. The
-- share page reads ONLY this column, so publishing a resume never exposes the
-- rest of the vault.
-- ---------------------------------------------------------------------------

create table resumes (
  id             uuid primary key default gen_random_uuid(),
  profile_id     uuid not null references profiles (id) on delete cascade,
  slug           text not null check (slug ~ '^[a-z0-9][a-z0-9-]{0,48}$'),
  title          text not null default '',
  target_company text not null default '',
  target_role    text not null default '',
  target_jd      text not null default '',
  behavior       layout_behavior not null default 'generalist',
  status         resume_status not null default 'draft',
  composed       jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (profile_id, slug)
);
create index resumes_profile_idx on resumes (profile_id);
create index resumes_public_idx on resumes (slug) where status = 'published';

-- Per-resume overrides on top of the engine's automatic selection.
create table resume_selections (
  resume_id      uuid not null references resumes (id) on delete cascade,
  achievement_id uuid not null references achievements (id) on delete cascade,
  included       boolean not null default true,
  pinned         boolean not null default false,
  rank_override  int,
  text_override  text,
  primary key (resume_id, achievement_id)
);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------

create or replace function touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on profiles
  for each row execute function touch_updated_at();
create trigger resumes_touch before update on resumes
  for each row execute function touch_updated_at();

-- ---------------------------------------------------------------------------
-- Auto-create a profile when a user signs up
-- ---------------------------------------------------------------------------

create or replace function handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  base text;
  candidate text;
  n int := 0;
begin
  base := regexp_replace(lower(split_part(new.email, '@', 1)), '[^a-z0-9-]', '', 'g');
  if length(base) < 2 then base := 'member'; end if;
  candidate := base;
  while exists (select 1 from profiles where handle = candidate) loop
    n := n + 1;
    candidate := base || n::text;
  end loop;

  insert into profiles (id, handle, email, full_name)
  values (new.id, candidate, new.email,
          coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ---------------------------------------------------------------------------
-- Row level security — owner-only across the vault
-- ---------------------------------------------------------------------------

alter table profiles        enable row level security;
alter table links           enable row level security;
alter table roles           enable row level security;
alter table projects        enable row level security;
alter table education       enable row level security;
alter table skills          enable row level security;
alter table achievements    enable row level security;
alter table evidence        enable row level security;
alter table recommendations enable row level security;
alter table resumes         enable row level security;
alter table resume_selections enable row level security;

create policy "own profile" on profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

-- Every vault table follows the same owner-only shape.
do $$
declare t text;
begin
  foreach t in array array['links','roles','projects','education','skills',
                           'achievements','evidence','recommendations','resumes']
  loop
    execute format(
      'create policy %I on %I for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id)',
      'own ' || t, t);
  end loop;
end $$;

create policy "own resume selections" on resume_selections
  for all using (
    exists (select 1 from resumes r where r.id = resume_id and r.profile_id = auth.uid())
  ) with check (
    exists (select 1 from resumes r where r.id = resume_id and r.profile_id = auth.uid())
  );

-- The one public door: published resumes, snapshot column only.
create policy "published resumes are readable" on resumes
  for select to anon, authenticated
  using (status = 'published');
