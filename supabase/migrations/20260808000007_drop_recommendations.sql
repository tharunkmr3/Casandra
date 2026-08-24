-- ============================================================================
-- Recommendations are no longer part of a resume.
--
-- They only ever existed to fill the expandable "human layer" under a role.
-- With bullets no longer expanding, a pull quote from a former manager has
-- nowhere to live on a one-page document, so the table goes rather than
-- lingering as an unread column.
--
-- Destructive: this drops the table and its rows. The RLS policy and index
-- attached to it go with it.
-- ============================================================================

drop table if exists recommendations;
