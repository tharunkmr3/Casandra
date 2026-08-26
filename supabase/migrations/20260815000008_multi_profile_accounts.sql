-- One auth account may own many career profiles; each profile owns its vault
-- records and resumes. Existing profile UUIDs remain unchanged so every child
-- FK and public resume URL survives the migration intact.

alter table profiles add column account_id uuid;
update profiles set account_id = id where account_id is null;
alter table profiles alter column account_id set not null;
alter table profiles add constraint profiles_account_id_fkey
  foreign key (account_id) references auth.users (id) on delete cascade;
create index profiles_account_idx on profiles (account_id, created_at, id);

-- A profile is no longer the auth user row itself.
alter table profiles drop constraint profiles_id_fkey;

create table account_preferences (
  account_id uuid primary key references auth.users (id) on delete cascade,
  active_profile_id uuid references profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into account_preferences (account_id, active_profile_id)
select account_id, (array_agg(id order by created_at, id))[1]
from profiles group by account_id;

create or replace function enforce_active_profile_owner()
returns trigger language plpgsql as $$
begin
  if new.active_profile_id is not null and not exists (
    select 1 from profiles p
    where p.id = new.active_profile_id and p.account_id = new.account_id
  ) then
    raise exception 'active profile must belong to account';
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger account_preferences_owner
  before insert or update on account_preferences
  for each row execute function enforce_active_profile_owner();

alter table account_preferences enable row level security;
create policy "own account preferences" on account_preferences
  for all using (auth.uid() = account_id) with check (auth.uid() = account_id);

drop policy "own profile" on profiles;
create policy "own profiles" on profiles
  for all using (auth.uid() = account_id) with check (auth.uid() = account_id);

do $$
declare t text;
begin
  foreach t in array array['links','roles','projects','education','skills',
                           'achievements','evidence','resumes']
  loop
    execute format('drop policy %I on %I', 'own ' || t, t);
    execute format(
      'create policy %I on %I for all using (exists (select 1 from profiles p where p.id = profile_id and p.account_id = auth.uid())) with check (exists (select 1 from profiles p where p.id = profile_id and p.account_id = auth.uid()))',
      'account owns ' || t, t);
  end loop;
end $$;

drop policy "own resume selections" on resume_selections;
create policy "account owns resume selections" on resume_selections
  for all using (
    exists (
      select 1 from resumes r join profiles p on p.id = r.profile_id
      where r.id = resume_id and p.account_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from resumes r join profiles p on p.id = r.profile_id
      where r.id = resume_id and p.account_id = auth.uid()
    )
    and exists (
      select 1 from resumes r join achievements a on a.profile_id = r.profile_id
      where r.id = resume_id and a.id = achievement_id
    )
  );

-- New accounts still receive one default profile, but its identity is now
-- independent from the account relationship and future profiles may use any UUID.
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

  insert into profiles (id, account_id, handle, email, full_name)
  values (new.id, new.id, candidate, new.email,
          coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  insert into account_preferences (account_id, active_profile_id)
  values (new.id, new.id);
  return new;
end $$;

comment on column profiles.account_id is
  'Account-level owner. A single auth user may own multiple independent profiles.';
