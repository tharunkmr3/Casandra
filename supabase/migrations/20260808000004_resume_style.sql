-- ============================================================================
-- Document style presets for the editor toolbar.
--
-- Deliberately a small closed set rather than a font picker: every option is
-- a widely-installed, parser-safe family, and the background only ever affects
-- the on-screen human layer — print always forces white.
-- ============================================================================

alter table resumes
  add column style jsonb not null default '{"font": "sans", "background": "white"}'::jsonb;

comment on column resumes.style is
  'Document presets: {font: sans|serif|mono, background: white|warm|cool}. '
  'Background applies to the share link only; the print layer is always white.';
