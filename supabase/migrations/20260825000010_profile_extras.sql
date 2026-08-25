-- ============================================================================
-- Room in the vault for things the schema did not anticipate.
--
-- The master resume has a fixed shape — roles, projects, skills, education —
-- because those are what the composer knows how to rank and lay out. But a
-- career does not always fit it: certifications, publications, speaking, a
-- clearance, a portfolio password. Rather than grow a column every time, this
-- holds sections and fields the person names themselves.
--
-- One blob rather than two tables because none of it is queried, joined or
-- ranked. It is read whole when the vault is read, and written whole when the
-- profile modal saves. The moment any of it needs to be searched or scored,
-- it has earned its own table.
--
-- `fields` is keyed by section: a built-in key like "experience" hangs extra
-- fields off a section that already exists, and a custom section's id hangs
-- them off one that does not. That way both kinds of "add a field" are the
-- same operation.
-- ============================================================================

alter table profiles
  add column extras jsonb not null default '{"sections": [], "fields": {}}'::jsonb;

comment on column profiles.extras is
  'Person-defined sections and fields: {sections: [{id, title}], fields: {[sectionKey]: [{id, label, value}]}}. '
  'Not composed into a resume yet — the editor reads and writes it, the engine ignores it.';
