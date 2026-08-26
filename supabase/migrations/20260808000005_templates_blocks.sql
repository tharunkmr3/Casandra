-- ============================================================================
-- Templates and canvas block geometry.
--
-- `templates` holds the document template plus a sub-template per section, so
-- Profile and Experience can each be laid out differently without touching the
-- underlying evidence.
--
-- `blocks` holds per-block canvas adjustments (width, trailing space). The
-- layout flow itself stays fixed — these are constrained tweaks, not free
-- positioning — so the document can never be dragged into something a parser
-- cannot read.
-- ============================================================================

alter table resumes
  add column templates jsonb not null default
    '{"doc": "classic", "sections": {}}'::jsonb,
  add column blocks jsonb not null default '{}'::jsonb;

comment on column resumes.templates is
  'Document template plus per-section sub-template: {doc: string, sections: {<sectionKey>: string}}.';

comment on column resumes.blocks is
  'Per-block canvas geometry keyed by block id: {<id>: {width: 40-100, spaceAfter: 0-48}}. '
  'Width is a percentage of the content column; layout order stays flow-based.';
