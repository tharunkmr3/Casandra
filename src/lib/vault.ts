import { createClient } from "@/lib/supabase/server";
import type { AccountIdentity, ProfileSummary, Resume, Vault } from "@/lib/types";

/** Loads the whole vault for the signed-in user in one round trip. */
export async function getVault(profileId?: string): Promise<{ vault: Vault; account: AccountIdentity; profileId: string; profiles: ProfileSummary[] } | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profiles }, { data: preference }] = await Promise.all([
    supabase.from("profiles").select("id, handle, full_name, headline").eq("account_id", user.id).order("created_at"),
    supabase.from("account_preferences").select("active_profile_id").eq("account_id", user.id).maybeSingle(),
  ]);
  const resolvedProfileId = profileId ?? preference?.active_profile_id ?? profiles?.[0]?.id;
  if (!resolvedProfileId) return null;
  let profileQuery = supabase.from("profiles").select("*").eq("account_id", user.id);
  profileQuery = profileId
    ? profileQuery.eq("id", profileId)
    : profileQuery.eq("id", resolvedProfileId);
  const { data: profile } = await profileQuery.maybeSingle();
  if (!profile) return null;

  const [
    links,
    roles,
    projects,
    achievements,
    skills,
    education,
    evidence,
  ] = await Promise.all([
    supabase.from("links").select("*").eq("profile_id", profile.id).order("sort_index"),
    supabase.from("roles").select("*").eq("profile_id", profile.id).order("sort_index"),
    supabase.from("projects").select("*").eq("profile_id", profile.id).order("sort_index"),
    supabase.from("achievements").select("*").eq("profile_id", profile.id).order("sort_index"),
    supabase.from("skills").select("*").eq("profile_id", profile.id).order("sort_index").order("name"),
    supabase.from("education").select("*").eq("profile_id", profile.id).order("sort_index"),
    supabase.from("evidence").select("*").eq("profile_id", profile.id).order("sort_index"),
  ]);

  return {
    profileId: profile.id,
    profiles: profiles ?? [],
    account: {
      id: user.id,
      email: user.email ?? profile.email,
      name: String(user.user_metadata?.full_name || user.user_metadata?.name || profile.full_name || user.email || "Account"),
      avatarUrl: String(user.user_metadata?.avatar_url || user.user_metadata?.picture || ""),
    },
    vault: {
      profile,
      links: links.data ?? [],
      roles: roles.data ?? [],
      projects: projects.data ?? [],
      achievements: achievements.data ?? [],
      skills: skills.data ?? [],
      education: education.data ?? [],
      evidence: evidence.data ?? [],
    },
  };
}

export async function setActiveProfile(profileId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data: profile } = await supabase.from("profiles").select("id")
    .eq("id", profileId).eq("account_id", user.id).maybeSingle();
  if (!profile) return false;
  const { error } = await supabase.from("account_preferences").upsert({
    account_id: user.id,
    active_profile_id: profile.id,
  });
  return !error;
}

export async function getResumes(profileId?: string): Promise<Resume[]> {
  const supabase = await createClient();
  let ownedProfileIds = profileId ? [profileId] : [];
  if (!ownedProfileIds.length) {
    const { data: profiles } = await supabase.from("profiles").select("id");
    ownedProfileIds = (profiles ?? []).map((profile) => profile.id);
  }
  if (!ownedProfileIds.length) return [];
  const query = supabase
    .from("resumes")
    .select("*")
    .in("profile_id", ownedProfileIds)
    .order("updated_at", { ascending: false });
  const { data } = await query;
  return data ?? [];
}

export async function getResume(id: string): Promise<Resume | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("resumes").select("*").eq("id", id).single();
  if (!data) return null;
  // Published resumes are intentionally public-readable; editor access also
  // requires visibility of the owner-only profile row.
  const { data: ownedProfile } = await supabase.from("profiles").select("id")
    .eq("id", data.profile_id).maybeSingle();
  return ownedProfile ? data : null;
}

export async function getSelections(resumeId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("resume_selections")
    .select("*")
    .eq("resume_id", resumeId);

  const map: Record<
    string,
    { included?: boolean; pinned?: boolean; text_override?: string | null }
  > = {};
  for (const row of data ?? []) {
    map[row.achievement_id] = {
      included: row.included,
      pinned: row.pinned,
      text_override: row.text_override,
    };
  }
  return map;
}

/**
 * The public share page: reads only the frozen snapshot, which is what keeps
 * the rest of the vault owner-only under RLS. Every resume is live, so the
 * status filter is really just belt and braces around the read policy.
 */
export async function getPublishedResume(handle: string, slug: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("resumes")
    .select("slug, handle, target_company, target_role, behavior, composed, updated_at")
    .eq("handle", handle)
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  return data;
}
