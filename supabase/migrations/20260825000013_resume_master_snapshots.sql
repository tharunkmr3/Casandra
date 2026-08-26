-- A resume owns the master-profile data it was composed from. This keeps
-- master-profile changes from silently altering existing documents.
alter table resumes add column if not exists master_snapshot jsonb;
