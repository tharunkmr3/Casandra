-- ============================================================================
-- Per-resume section control.
--
-- The editor's eye toggles and drag handles need somewhere to live: which
-- sections are hidden on this particular resume, and what order they run in.
-- Null means "use the layout behavior's defaults", so existing resumes keep
-- composing exactly as before.
-- ============================================================================

alter table resumes
  add column sections jsonb not null default '{"order": [], "hidden": []}'::jsonb;

comment on column resumes.sections is
  'User overrides on top of the layout behavior: {order: string[], hidden: string[]}. '
  'Empty order falls back to the behavior''s own section order.';
