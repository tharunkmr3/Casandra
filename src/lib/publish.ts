import { createClient } from "@/lib/supabase/server";
import { compose } from "@/lib/engine/compose";
import { getVault } from "@/lib/vault";

/**
 * Keeping the frozen snapshot current.
 *
 * There is no publish step: a resume's URL is minted with the row and the link
 * is live immediately. But the share page still reads only the `composed`
 * column — that is what keeps `profiles` and the rest of the vault owner-only
 * under RLS, since `resumes` is the single table with a public read policy.
 *
 * So the snapshot has to be rewritten whenever anything behind it moves: the
 * resume's own targeting and layout, the selections layered on top, or the
 * vault evidence itself. Every server action that touches one of those calls
 * this, and the whole thing is one composition pass over data the action has
 * usually already loaded.
 *
 * Returns the public paths it refreshed so callers can revalidate them.
 */
export async function syncSnapshots(
  resumeIds?: string[],
): Promise<{ handle: string; slug: string }[]> {
  const supabase = await createClient();
  const { data: ownedProfiles } = await supabase.from("profiles").select("id");
  const profileIds = (ownedProfiles ?? []).map((profile) => profile.id);
  if (!profileIds.length) return [];
  let query = supabase.from("resumes").select("*").in("profile_id", profileIds);
  if (resumeIds?.length) query = query.in("id", resumeIds);

  const { data: resumes } = await query;
  if (!resumes?.length) return [];

  const vaults = new Map<string, Awaited<ReturnType<typeof getVault>>>();
  await Promise.all([...new Set(resumes.map((resume) => resume.profile_id))].map(async (profileId) => {
    vaults.set(profileId, await getVault(profileId));
  }));

  await Promise.all(
    resumes.map((r) => {
      const result = vaults.get(r.profile_id);
      if (!result) return Promise.resolve();
      return supabase
        .from("resumes")
        .update({
          composed: compose(r.master_snapshot ?? result.vault, {
            behavior: r.behavior,
            company: r.target_company,
            role: r.target_role,
            jd: r.target_jd,
            sections: r.sections,
            style: r.style,
            templates: r.templates,
            blocks: r.blocks,
          }),
        })
        .eq("id", r.id);
    }),
  );

  return resumes.map((r) => ({ handle: r.handle, slug: r.slug }));
}
