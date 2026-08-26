-- Skill groups are user-arranged, so list order needs durable storage too.
alter table skills add column sort_index int not null default 0;

with ranked as (
  select id, row_number() over (partition by profile_id order by name, id) * 1000 as next_index
  from skills
)
update skills set sort_index = ranked.next_index from ranked where skills.id = ranked.id;

create index skills_profile_group_order_idx on skills (profile_id, group_id, sort_index);
