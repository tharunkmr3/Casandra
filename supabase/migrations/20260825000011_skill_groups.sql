-- Skill headings belong to the profile's flexible extras blob; this optional
-- reference keeps each normalised skill assigned to one of those headings.
alter table skills add column group_id uuid;
create index skills_profile_group_idx on skills (profile_id, group_id);
