-- ============================================================================
-- Public share links resolve /r/<handle>/<slug> without ever reading `profiles`.
--
-- `profiles` stays owner-only under RLS. The handle is denormalised onto
-- `resumes` (the one table with a public read policy) and kept in sync by
-- trigger, so a published resume is fully self-contained.
-- ============================================================================

alter table resumes add column handle text not null default '';

update resumes r set handle = p.handle from profiles p where p.id = r.profile_id;

create unique index resumes_public_url_idx on resumes (handle, slug)
  where status = 'published';

-- Stamp the handle whenever a resume is written.
create or replace function stamp_resume_handle()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  select handle into new.handle from profiles where id = new.profile_id;
  return new;
end $$;

create trigger resumes_stamp_handle
  before insert or update of profile_id on resumes
  for each row execute function stamp_resume_handle();

-- Renaming a handle re-points every share link the user has published.
create or replace function cascade_handle_rename()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.handle is distinct from old.handle then
    update resumes set handle = new.handle where profile_id = new.id;
  end if;
  return new;
end $$;

create trigger profiles_cascade_handle
  after update of handle on profiles
  for each row execute function cascade_handle_rename();
