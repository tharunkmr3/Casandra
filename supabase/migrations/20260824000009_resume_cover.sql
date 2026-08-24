-- ============================================================================
-- Optional cover page.
--
-- The split is the same one templates already draw: content belongs to the
-- resume, layout belongs to the template. So this column holds only whether a
-- cover exists and the words on it — the arrangement, the art and the accent
-- come from the document template's `cover` treatment, which means changing
-- template restyles the cover instead of stranding it.
--
-- Defaulted rather than nullable-only so existing rows read as "no cover"
-- without a backfill, and so the editor never has to branch on null.
-- ============================================================================

alter table resumes
  add column cover jsonb not null default '{"enabled": false}'::jsonb;

comment on column resumes.cover is
  'Cover page content: {enabled: boolean, greeting?: string, body?: string, signoff?: string}. '
  'Layout, art and accent come from the template, never from here.';
