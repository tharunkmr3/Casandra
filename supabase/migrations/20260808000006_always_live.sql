-- ============================================================================
-- Resumes are live from the moment they exist.
--
-- The share URL is minted with the row (handle + slug), the way a Figma file
-- has a URL before anyone has looked at it. There is no publish step and no
-- draft state to get stuck in, so `status` defaults to 'published' and the
-- existing public read policy applies to every resume.
--
-- The column stays for the RLS policy and the partial indexes that hang off
-- it — it is simply never anything but 'published' now.
-- ============================================================================

alter table resumes alter column status set default 'published';

update resumes set status = 'published' where status <> 'published';
