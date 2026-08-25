"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { syncSnapshots } from "@/lib/publish";
import type { ProfileExtras, ProfileField } from "@/lib/types";

const str = (v: FormDataEntryValue | null) => (v === null ? "" : String(v).trim());
const numOrNull = (v: FormDataEntryValue | null) => {
  const s = str(v);
  if (!s) return null;
  const n = Number(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
};
const textOrNull = (v: FormDataEntryValue | null) => str(v) || null;
const parseDisplayDate = (value: string) => {
  if (!value || /^(present|current)$/i.test(value.trim())) return null;
  const parsed = new Date(`${value.trim()} 1`);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-01`;
};

async function ownedProfileId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  accountId: string,
  requested: string,
) {
  if (!requested) return null;
  const { data } = await supabase.from("profiles").select("id")
    .eq("id", requested).eq("account_id", accountId).maybeSingle();
  return data?.id ?? null;
}

export async function updateStructuredText(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const profileId = await ownedProfileId(supabase, user.id, str(formData.get("profile_id")));
  if (!profileId) return;
  const kind = str(formData.get("kind"));
  const id = str(formData.get("id"));
  const field = str(formData.get("field"));
  const value = str(formData.get("value"));

  const tables: Record<string, { table: string; fields: string[] }> = {
    role: { table: "roles", fields: ["company", "title", "location", "dates"] },
    project: { table: "projects", fields: ["name", "your_role", "summary", "dates"] },
    education: { table: "education", fields: ["school", "degree", "field", "dates"] },
    achievement: { table: "achievements", fields: ["headline"] },
    skill: { table: "skills", fields: ["name"] },
    skillName: { table: "skills", fields: ["name"] },
  };
  const target = tables[kind];
  if (!target || !target.fields.includes(field)) return;

  let patch: Record<string, string | null>;
  if (field === "dates") {
    const [startText, endText = "Present"] = value.split(/\s+[—–-]\s+/);
    const start = parseDisplayDate(startText);
    const end = parseDisplayDate(endText);
    if (start === undefined || end === undefined) return;
    patch = { start_date: start, end_date: end };
  } else {
    patch = { [field]: value };
  }
  let query = supabase.from(target.table).update(patch).eq("profile_id", profileId);
  query = kind === "skillName" ? query.eq("name", decodeURIComponent(id)) : query.eq("id", id);
  await query;
  revalidatePath("/vault");
  await refreshLiveLinks();
}

/**
 * Every share link is live, so editing the evidence behind them has to reach
 * their frozen snapshots straight away — there is no publish step left to do
 * it later.
 */
async function refreshLiveLinks() {
  for (const { handle, slug } of await syncSnapshots()) {
    revalidatePath(`/r/${handle}/${slug}`);
  }
  revalidatePath("/compose", "layout");
}

/** The career editor writes structured evidence, never a rewritten sentence. */
export async function updateAchievement(formData: FormData) {
  const supabase = await createClient();
  const id = str(formData.get("id"));

  const patch: Record<string, unknown> = {};
  const fields = [
    "headline",
    "detail",
    "ownership",
    "metric_label",
    "metric_unit",
    "metric_direction",
    "metric_baseline",
    "users_affected",
    "timeframe",
  ];

  for (const f of fields) {
    if (formData.has(f)) {
      patch[f] =
        f === "headline" || f === "detail" || f === "ownership"
          ? str(formData.get(f))
          : textOrNull(formData.get(f));
    }
  }
  if (formData.has("metric_value")) patch.metric_value = numOrNull(formData.get("metric_value"));
  if (formData.has("team_size")) patch.team_size = numOrNull(formData.get("team_size"));
  if (formData.has("tags")) {
    patch.tags = str(formData.get("tags"))
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }
  if (formData.has("skills")) {
    patch.skills = str(formData.get("skills"))
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }

  // An empty metric_direction would violate the enum; drop it instead.
  if (patch.metric_direction === null) delete patch.metric_direction;

  await supabase.from("achievements").update(patch).eq("id", id);
  revalidatePath("/vault");
  await refreshLiveLinks();
}

export async function createAchievement(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const profileId = await ownedProfileId(supabase, user.id, str(formData.get("profile_id")));
  if (!profileId) return;

  const roleId = str(formData.get("role_id"));
  const { data: siblings } = await supabase
    .from("achievements")
    .select("sort_index")
    .eq("profile_id", profileId)
    .order("sort_index", { ascending: false })
    .limit(1);

  await supabase.from("achievements").insert({
    profile_id: profileId,
    role_id: roleId || null,
    headline: str(formData.get("headline")) || "Untitled achievement",
    ownership: "contributed",
    occurred_on: new Date().toISOString().slice(0, 10),
    sort_index: (siblings?.[0]?.sort_index ?? 0) + 1,
  });

  revalidatePath("/vault");
  await refreshLiveLinks();
}

/** Add one of the profile's repeatable records with safe, usable defaults. */
export async function createProfileRecord(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const profileId = await ownedProfileId(supabase, user.id, str(formData.get("profile_id")));
  if (!profileId) return;
  const kind = str(formData.get("kind"));

  if (kind === "role") {
    const { data: last } = await supabase.from("roles").select("sort_index").eq("profile_id", profileId).order("sort_index", { ascending: false }).limit(1);
    await supabase.from("roles").insert({ profile_id: profileId, company: "Untitled company", title: "Untitled role", start_date: new Date().toISOString().slice(0, 10), sort_index: (last?.[0]?.sort_index ?? 0) + 1 });
  } else if (kind === "project") {
    const { data: last } = await supabase.from("projects").select("sort_index").eq("profile_id", profileId).order("sort_index", { ascending: false }).limit(1);
    await supabase.from("projects").insert({ profile_id: profileId, name: "Untitled project", sort_index: (last?.[0]?.sort_index ?? 0) + 1 });
  } else if (kind === "link") {
    const { data: last } = await supabase.from("links").select("sort_index").eq("profile_id", profileId).order("sort_index", { ascending: false }).limit(1);
    await supabase.from("links").insert({ profile_id: profileId, label: "New link", url: "", sort_index: (last?.[0]?.sort_index ?? 0) + 1 });
  } else if (kind === "education") {
    const { data: last } = await supabase.from("education").select("sort_index").eq("profile_id", profileId).order("sort_index", { ascending: false }).limit(1);
    await supabase.from("education").insert({ profile_id: profileId, school: "Untitled school", sort_index: (last?.[0]?.sort_index ?? 0) + 1 });
  } else if (kind === "achievement") {
    const roleId = str(formData.get("role_id"));
    const projectId = str(formData.get("project_id"));
    if (Boolean(roleId) === Boolean(projectId)) return;
    const parentTable = roleId ? "roles" : "projects";
    const parentId = roleId || projectId;
    const { data: parent } = await supabase.from(parentTable).select("id").eq("id", parentId).eq("profile_id", profileId).maybeSingle();
    if (!parent) return;
    const { data: last } = await supabase.from("achievements").select("sort_index").eq("profile_id", profileId).eq(roleId ? "role_id" : "project_id", parentId).order("sort_index", { ascending: false }).limit(1);
    await supabase.from("achievements").insert({ profile_id: profileId, role_id: roleId || null, project_id: projectId || null, headline: "", ownership: "contributed", sort_index: (last?.[0]?.sort_index ?? 0) + 1 });
  } else if (kind === "skill") {
    const groupId = str(formData.get("group_id"));
    await supabase.from("skills").insert({ profile_id: profileId, name: `Untitled skill ${Date.now()}`, category: "tool", group_id: groupId || null });
  } else return;

  revalidatePath("/vault");
  await refreshLiveLinks();
}

export async function clearSkillGroup(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const profileId = await ownedProfileId(supabase, user.id, str(formData.get("profile_id")));
  if (!profileId) return;
  await supabase.from("skills").update({ group_id: null }).eq("profile_id", profileId).eq("group_id", str(formData.get("group_id")));
  revalidatePath("/vault");
  await refreshLiveLinks();
}

/** Delete one profile-owned record from the profile editor. */
export async function deleteProfileRecord(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const profileId = await ownedProfileId(supabase, user.id, str(formData.get("profile_id")));
  if (!profileId) return;
  const kind = str(formData.get("kind"));
  const tables: Record<string, string> = { role: "roles", project: "projects", education: "education", skill: "skills" };
  const table = tables[kind];
  if (!table) return;
  await supabase.from(table).delete().eq("id", str(formData.get("id"))).eq("profile_id", profileId);
  revalidatePath("/vault");
  await refreshLiveLinks();
}

export async function moveSkill(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const profileId = await ownedProfileId(supabase, user.id, str(formData.get("profile_id")));
  if (!profileId) return;
  const skillId = str(formData.get("id"));
  const groupId = str(formData.get("group_id")) || null;
  const beforeId = str(formData.get("before_id"));
  const { data: skill } = await supabase.from("skills").select("id").eq("id", skillId).eq("profile_id", profileId).maybeSingle();
  if (!skill) return;
  let siblingsQuery = supabase.from("skills").select("id").eq("profile_id", profileId).order("sort_index").order("name");
  siblingsQuery = groupId ? siblingsQuery.eq("group_id", groupId) : siblingsQuery.is("group_id", null);
  const { data: siblings } = await siblingsQuery;
  const ordered = (siblings ?? []).filter((entry) => entry.id !== skillId);
  const at = beforeId ? Math.max(0, ordered.findIndex((entry) => entry.id === beforeId)) : ordered.length;
  ordered.splice(at === -1 ? ordered.length : at, 0, { id: skillId });
  await Promise.all(ordered.map((entry, index) => supabase.from("skills").update({ group_id: groupId, sort_index: (index + 1) * 1000 }).eq("id", entry.id).eq("profile_id", profileId)));
  revalidatePath("/vault");
  await refreshLiveLinks();
}

export async function moveProfileRecord(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const profileId = await ownedProfileId(supabase, user.id, str(formData.get("profile_id")));
  if (!profileId) return;
  const kind = str(formData.get("kind"));
  const table = ({ role: "roles", project: "projects", education: "education" } as Record<string, string>)[kind];
  const id = str(formData.get("id"));
  const beforeId = str(formData.get("before_id"));
  if (!table || !id) return;
  const { data: source } = await supabase.from(table).select("id").eq("id", id).eq("profile_id", profileId).maybeSingle();
  if (!source) return;
  const { data: siblings } = await supabase.from(table).select("id").eq("profile_id", profileId).order("sort_index");
  const ordered = (siblings ?? []).filter((item) => item.id !== id);
  const at = beforeId ? ordered.findIndex((item) => item.id === beforeId) : ordered.length;
  ordered.splice(at < 0 ? ordered.length : at, 0, { id });
  await Promise.all(ordered.map((item, index) => supabase.from(table).update({ sort_index: (index + 1) * 1000 }).eq("id", item.id).eq("profile_id", profileId)));
  revalidatePath("/vault");
  await refreshLiveLinks();
}

/**
 * Re-home one piece of evidence under a different role or project.
 *
 * Send `role_id` or `project_id`, never both — the one you send is the new
 * parent. What happens to the other one is not symmetric, because the two ids
 * do not mean the same thing to the composer:
 *
 * - Moving to a *project* leaves `role_id` alone. The composer lets the
 *   project win whenever the projects section is on the page, so the evidence
 *   still reads exactly once; the role it happened at stays behind as the home
 *   it falls back to when that section is hidden. Clearing it would make the
 *   bullet vanish from a resume that shows no projects.
 * - Moving to a *role* clears `project_id`. Leaving it set would let the
 *   project keep winning, and the drop would appear to do nothing at all.
 */
export async function moveAchievement(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const profileId = await ownedProfileId(supabase, user.id, str(formData.get("profile_id")));
  if (!profileId) return;

  const id = str(formData.get("id"));
  const roleId = str(formData.get("role_id"));
  const projectId = str(formData.get("project_id"));
  // Exactly one parent, or there is no single answer to where this now lives.
  if (!id || Boolean(roleId) === Boolean(projectId)) return;

  // The parent has to be this profile's too, or evidence could be posted into
  // a stranger's role by id alone.
  const { data: parent } = await supabase
    .from(roleId ? "roles" : "projects")
    .select("id")
    .eq("id", roleId || projectId)
    .eq("profile_id", profileId)
    .maybeSingle();
  if (!parent) return;

  const { data: siblings } = await supabase
    .from("achievements")
    .select("sort_index")
    .eq("profile_id", profileId)
    .eq(roleId ? "role_id" : "project_id", roleId || projectId)
    .order("sort_index", { ascending: false })
    .limit(1);

  await supabase
    .from("achievements")
    .update({
      ...(roleId ? { role_id: roleId, project_id: null } : { project_id: projectId }),
      sort_index: (siblings?.[0]?.sort_index ?? 0) + 1,
    })
    .eq("id", id)
    .eq("profile_id", profileId);

  revalidatePath("/vault");
  await refreshLiveLinks();
}

export async function deleteAchievement(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("achievements").delete().eq("id", str(formData.get("id")));
  revalidatePath("/vault");
  await refreshLiveLinks();
}

const canvasTables = {
  role: "roles",
  project: "projects",
  achievement: "achievements",
  education: "education",
  skill: "skills",
} as const;

/** Source-backed canvas duplication/paste with account ownership and sibling validation. */
export async function duplicateCanvasItem(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const profileId = await ownedProfileId(supabase, user.id, str(formData.get("profile_id")));
  if (!profileId) return;
  const kind = str(formData.get("kind")) as keyof typeof canvasTables;
  const sourceId = str(formData.get("source_id"));
  const targetId = str(formData.get("target_id")) || sourceId;
  const table = canvasTables[kind];
  if (!table || !sourceId || !targetId) return;

  const sourceQuery = supabase.from(table).select("*").eq("profile_id", profileId);
  const targetQuery = supabase.from(table).select("*").eq("profile_id", profileId);
  const { data: source } = await (kind === "skill" ? sourceQuery.eq("name", decodeURIComponent(sourceId)) : sourceQuery.eq("id", sourceId)).maybeSingle();
  const { data: target } = await (kind === "skill" ? targetQuery.eq("name", decodeURIComponent(targetId)) : targetQuery.eq("id", targetId)).maybeSingle();
  if (!source || !target) return;
  if (kind === "achievement" &&
      (source.role_id !== target.role_id || source.project_id !== target.project_id)) return;

  const copy = { ...source } as Record<string, unknown>;
  delete copy.id;
  delete copy.created_at;
  delete copy.updated_at;
  copy.sort_index = Number(target.sort_index ?? 0) + 1;
  if (kind === "skill") copy.name = `${String(source.name)} copy`;
  await supabase.from(table).insert(copy);
  await refreshLiveLinks();
}

export async function deleteCanvasItem(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const profileId = await ownedProfileId(supabase, user.id, str(formData.get("profile_id")));
  if (!profileId) return;
  const kind = str(formData.get("kind")) as keyof typeof canvasTables;
  const id = str(formData.get("id"));
  const table = canvasTables[kind];
  if (!table || !id) return;
  const query = supabase.from(table).delete().eq("profile_id", profileId);
  await (kind === "skill" ? query.eq("name", decodeURIComponent(id)) : query.eq("id", id));
  await refreshLiveLinks();
}

export async function updateProfile(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const profileId = await ownedProfileId(supabase, user.id, str(formData.get("profile_id")));
  if (!profileId) return;

  const patch: Record<string, string> = {};
  for (const field of ["full_name", "headline", "summary", "location", "email", "phone", "website"]) {
    if (formData.has(field)) patch[field] = str(formData.get(field));
  }
  if (!Object.keys(patch).length) return;

  await supabase
    .from("profiles")
    .update(patch)
    .eq("id", profileId);

  revalidatePath("/vault");
  await refreshLiveLinks();
}

/**
 * Save the person-defined sections and fields.
 *
 * Written whole rather than per-field: the shape is a list the person is
 * rearranging, so there is no stable address to patch, and the blob is small
 * enough that reading it back to merge would cost more than sending it.
 */
export async function updateProfileExtras(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const profileId = await ownedProfileId(supabase, user.id, str(formData.get("profile_id")));
  if (!profileId) return;

  let extras: unknown;
  try {
    extras = JSON.parse(str(formData.get("extras")));
  } catch {
    // A malformed blob is dropped rather than clobbering a good one.
    return;
  }
  if (!isExtras(extras)) return;

  await supabase.from("profiles").update({ extras }).eq("id", profileId);
  revalidatePath("/vault");
  // Deliberately no `refreshLiveLinks()`: nothing here reaches a composed
  // resume yet, so rewriting every published snapshot would be work for no
  // change. That call belongs back here the day extras start composing.
  revalidatePath("/compose", "layout");
}

/** The column is typed here and nowhere else, so it is checked here. */
function isExtras(value: unknown): value is ProfileExtras {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as ProfileExtras;
  const isField = (f: unknown) =>
    typeof f === "object" && f !== null &&
    typeof (f as ProfileField).id === "string" &&
    typeof (f as ProfileField).label === "string" &&
    typeof (f as ProfileField).value === "string";
  return (
    Array.isArray(candidate.sections) &&
    candidate.sections.every((s) => typeof s?.id === "string" && typeof s?.title === "string") &&
    Array.isArray(candidate.skillGroups ?? []) &&
    (candidate.skillGroups ?? []).every((s) => typeof s?.id === "string" && typeof s?.title === "string") &&
    typeof (candidate.ungroupedSkillTitle ?? "") === "string" &&
    typeof (candidate.sectionTitles ?? {}) === "object" && (candidate.sectionTitles ?? null) !== null &&
    Object.values(candidate.sectionTitles ?? {}).every((title) => typeof title === "string") &&
    typeof candidate.fields === "object" && candidate.fields !== null &&
    Object.values(candidate.fields).every((list) => Array.isArray(list) && list.every(isField)) &&
    Array.isArray(candidate.hiddenSections ?? []) && (candidate.hiddenSections ?? []).every((id) => typeof id === "string") &&
    typeof (candidate.hiddenFields ?? {}) === "object" && (candidate.hiddenFields ?? null) !== null &&
    Object.values(candidate.hiddenFields ?? {}).every((ids) => Array.isArray(ids) && ids.every((id) => typeof id === "string"))
  );
}

export async function updateLink(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const profileId = await ownedProfileId(supabase, user.id, str(formData.get("profile_id")));
  if (!profileId) return;

  const patch: Record<string, string> = {};
  if (formData.has("url")) patch.url = str(formData.get("url"));
  if (formData.has("label")) patch.label = str(formData.get("label"));
  if (!Object.keys(patch).length) return;

  await supabase
    .from("links")
    .update(patch)
    .eq("id", str(formData.get("id")))
    .eq("profile_id", profileId);

  revalidatePath("/vault");
  await refreshLiveLinks();
}
