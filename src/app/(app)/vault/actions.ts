"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { syncSnapshots } from "@/lib/publish";
import { EMPTY_PROFILE_EXTRAS, type ProfileExtras, type ProfileField } from "@/lib/types";
import type { ProfileImportDraft } from "@/lib/profile-import";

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

const isDate = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
const cleanText = (value: unknown, max = 4000) => typeof value === "string" ? value.trim().slice(0, max) : "";
const cleanUrl = (value: unknown) => {
  const text = cleanText(value, 1000);
  if (!text) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : "";
  } catch {
    return "";
  }
};

function importDraft(value: unknown): ProfileImportDraft | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Partial<ProfileImportDraft>;
  if (!input.profile || typeof input.profile !== "object") return null;
  const profile = input.profile as ProfileImportDraft["profile"];
  return {
    profile: {
      full_name: cleanText(profile.full_name, 160),
      headline: cleanText(profile.headline, 240),
      summary: cleanText(profile.summary, 5000),
      location: cleanText(profile.location, 240),
      email: cleanText(profile.email, 320),
      phone: cleanText(profile.phone, 100),
      website: cleanUrl(profile.website),
    },
    links: Array.isArray(input.links) ? input.links.slice(0, 30).map((link) => ({
      label: cleanText(link?.label, 100) || "Website",
      url: cleanUrl(link?.url),
    })).filter((link) => link.url) : [],
    roles: Array.isArray(input.roles) ? input.roles.slice(0, 40).map((role) => ({
      id: cleanText(role?.id, 100),
      company: cleanText(role?.company, 240),
      title: cleanText(role?.title, 240),
      location: cleanText(role?.location, 240),
      start_date: isDate(role?.start_date) ? role.start_date : "",
      end_date: role?.end_date === null ? null : isDate(role?.end_date) ? role.end_date : null,
      summary: cleanText(role?.summary, 4000),
      achievements: Array.isArray(role?.achievements) ? role.achievements.slice(0, 30).map((item) => cleanText(item, 2000)).filter(Boolean) : [],
    })) : [],
    projects: Array.isArray(input.projects) ? input.projects.slice(0, 40).map((project) => ({
      id: cleanText(project?.id, 100),
      name: cleanText(project?.name, 240),
      your_role: cleanText(project?.your_role, 240),
      url: cleanUrl(project?.url),
      summary: cleanText(project?.summary, 4000),
      start_date: isDate(project?.start_date) ? project.start_date : null,
      end_date: isDate(project?.end_date) ? project.end_date : null,
      achievements: Array.isArray(project?.achievements) ? project.achievements.slice(0, 30).map((item) => cleanText(item, 2000)).filter(Boolean) : [],
    })) : [],
    education: Array.isArray(input.education) ? input.education.slice(0, 30).map((entry) => ({
      id: cleanText(entry?.id, 100),
      school: cleanText(entry?.school, 240),
      degree: cleanText(entry?.degree, 240),
      field: cleanText(entry?.field, 240),
      start_date: isDate(entry?.start_date) ? entry.start_date : null,
      end_date: isDate(entry?.end_date) ? entry.end_date : null,
    })) : [],
    skills: Array.isArray(input.skills) ? input.skills.slice(0, 100).map((skill) => cleanText(skill, 120)).filter(Boolean) : [],
  };
}

function linkKind(url: string) {
  if (/linkedin\.com/i.test(url)) return "linkedin";
  if (/github\.com/i.test(url)) return "github";
  if (/dribbble\.com/i.test(url)) return "dribbble";
  return "other";
}

/** Create one independent career profile only after its staged draft is valid. */
export async function createProfile(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Sign in to create a profile." };

  let raw: unknown;
  try {
    raw = JSON.parse(str(formData.get("draft")));
  } catch {
    return { ok: false as const, error: "The profile draft could not be read." };
  }
  const draft = importDraft(raw);
  if (!draft) return { ok: false as const, error: "The profile draft is incomplete." };
  if (!draft.profile.full_name) return { ok: false as const, error: "Add a name before creating this profile." };

  const incompleteRole = draft.roles.find((role) =>
    role.company || role.title || role.start_date || role.achievements.length
      ? !role.company || !role.title || !role.start_date
      : false,
  );
  if (incompleteRole) return { ok: false as const, error: "Each experience needs a company, title, and start date." };
  const incompleteEducation = draft.education.find((entry) =>
    entry.school || entry.degree || entry.field || entry.start_date || entry.end_date ? !entry.school : false,
  );
  if (incompleteEducation) return { ok: false as const, error: "Each education entry needs a school." };
  const incompleteProject = draft.projects.find((project) =>
    project.name || project.your_role || project.url || project.summary || project.achievements.length ? !project.name : false,
  );
  if (incompleteProject) return { ok: false as const, error: "Each project needs a name." };

  const profileId = crypto.randomUUID();
  const stem = draft.profile.full_name.toLowerCase().normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "").slice(0, 30) || "profile";
  const handle = `${stem}-${profileId.slice(0, 6)}`.slice(0, 39);
  const { error: profileError } = await supabase.from("profiles").insert({
    id: profileId,
    account_id: user.id,
    handle,
    full_name: draft.profile.full_name,
    headline: draft.profile.headline,
    summary: draft.profile.summary,
    location: draft.profile.location,
    email: draft.profile.email || user.email || "",
    phone: draft.profile.phone,
    website: draft.profile.website,
    extras: EMPTY_PROFILE_EXTRAS,
  });
  if (profileError) return { ok: false as const, error: "This profile could not be created. Try again." };

  const rollback = async (message: string) => {
    await supabase.from("profiles").delete().eq("id", profileId).eq("account_id", user.id);
    return { ok: false as const, error: message };
  };

  const links = draft.links.filter((link, index, all) =>
    link.url && all.findIndex((candidate) => candidate.url.toLowerCase() === link.url.toLowerCase()) === index,
  ).map((link, index) => ({ profile_id: profileId, kind: linkKind(link.url), label: link.label, url: link.url, sort_index: (index + 1) * 1000 }));
  if (draft.profile.website && !links.some((link) => link.url === draft.profile.website)) {
    links.unshift({ profile_id: profileId, kind: "other", label: "Website", url: draft.profile.website, sort_index: 0 });
  }
  if (links.length) {
    const { error } = await supabase.from("links").insert(links);
    if (error) return rollback("The profile links could not be saved.");
  }

  const roleRows = draft.roles.filter((role) => role.company && role.title && role.start_date).map((role, index) => ({
    id: crypto.randomUUID(),
    sourceId: role.id,
    profile_id: profileId,
    company: role.company,
    title: role.title,
    location: role.location,
    start_date: role.start_date,
    end_date: role.end_date,
    summary: role.summary,
    sort_index: (index + 1) * 1000,
  }));
  if (roleRows.length) {
    const { error } = await supabase.from("roles").insert(roleRows.map((row) => ({
      id: row.id,
      profile_id: row.profile_id,
      company: row.company,
      title: row.title,
      location: row.location,
      start_date: row.start_date,
      end_date: row.end_date,
      summary: row.summary,
      sort_index: row.sort_index,
    })));
    if (error) return rollback("The profile experience could not be saved.");
    const achievements = roleRows.flatMap((row, roleIndex) => {
      const source = draft.roles.find((role) => role.id === row.sourceId);
      return (source?.achievements ?? []).map((headline, index) => ({
        profile_id: profileId,
        role_id: row.id,
        headline,
        ownership: "contributed",
        occurred_on: row.end_date ?? row.start_date,
        sort_index: (roleIndex + 1) * 1000 + index,
      }));
    });
    if (achievements.length) {
      const { error } = await supabase.from("achievements").insert(achievements);
      if (error) return rollback("The profile achievements could not be saved.");
    }
  }

  const projectRows = draft.projects.filter((project) => project.name).map((project, index) => ({
    id: crypto.randomUUID(),
    sourceId: project.id,
    profile_id: profileId,
    name: project.name,
    your_role: project.your_role,
    url: project.url,
    summary: project.summary,
    start_date: project.start_date,
    end_date: project.end_date,
    sort_index: (index + 1) * 1000,
  }));
  if (projectRows.length) {
    const { error } = await supabase.from("projects").insert(projectRows.map((row) => ({
      id: row.id,
      profile_id: row.profile_id,
      name: row.name,
      your_role: row.your_role,
      url: row.url,
      summary: row.summary,
      start_date: row.start_date,
      end_date: row.end_date,
      sort_index: row.sort_index,
    })));
    if (error) return rollback("The profile projects could not be saved.");
    const projectAchievements = projectRows.flatMap((row, projectIndex) => {
      const source = draft.projects.find((project) => project.id === row.sourceId);
      return (source?.achievements ?? []).map((headline, index) => ({
        profile_id: profileId,
        project_id: row.id,
        headline,
        ownership: "contributed",
        occurred_on: row.end_date ?? row.start_date,
        sort_index: (projectIndex + 1) * 1000 + index,
      }));
    });
    if (projectAchievements.length) {
      const { error } = await supabase.from("achievements").insert(projectAchievements);
      if (error) return rollback("The project achievements could not be saved.");
    }
  }

  const education = draft.education.filter((entry) => entry.school).map((entry, index) => ({
    profile_id: profileId,
    school: entry.school,
    degree: entry.degree,
    field: entry.field,
    start_date: entry.start_date,
    end_date: entry.end_date,
    sort_index: (index + 1) * 1000,
  }));
  if (education.length) {
    const { error } = await supabase.from("education").insert(education);
    if (error) return rollback("The education details could not be saved.");
  }

  const seenSkills = new Set<string>();
  const skills = draft.skills.filter((name) => {
    const key = name.toLowerCase();
    if (!name || seenSkills.has(key)) return false;
    seenSkills.add(key);
    return true;
  }).map((name, index) => ({ profile_id: profileId, name, category: "tool", sort_index: (index + 1) * 1000 }));
  if (skills.length) {
    const { error } = await supabase.from("skills").insert(skills);
    if (error) return rollback("The profile skills could not be saved.");
  }

  const { error: preferenceError } = await supabase.from("account_preferences").upsert({
    account_id: user.id,
    active_profile_id: profileId,
  });
  if (preferenceError) return rollback("The new profile could not be activated.");

  revalidatePath("/compose", "layout");
  revalidatePath("/account");
  return { ok: true as const, profileId };
}

/** Add resume-derived records to an existing master profile without replacing good data. */
export async function importResumeIntoProfile(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Sign in to import a resume." };
  const profileId = await ownedProfileId(supabase, user.id, str(formData.get("profile_id")));
  if (!profileId) return { ok: false as const, error: "The profile could not be found." };

  let raw: unknown;
  try {
    raw = JSON.parse(str(formData.get("draft")));
  } catch {
    return { ok: false as const, error: "The imported details could not be read." };
  }
  const draft = importDraft(raw);
  if (!draft) return { ok: false as const, error: "The imported details are incomplete." };

  const [{ data: profile }, { data: links }, { data: roles }, { data: projects }, { data: education }, { data: skills }] = await Promise.all([
    supabase.from("profiles").select("full_name, headline, summary, location, email, phone, website").eq("id", profileId).single(),
    supabase.from("links").select("url").eq("profile_id", profileId),
    supabase.from("roles").select("company, title, start_date").eq("profile_id", profileId),
    supabase.from("projects").select("name, start_date").eq("profile_id", profileId),
    supabase.from("education").select("school, degree").eq("profile_id", profileId),
    supabase.from("skills").select("name").eq("profile_id", profileId),
  ]);
  if (!profile) return { ok: false as const, error: "The profile could not be loaded." };

  const profilePatch = Object.fromEntries(Object.entries(draft.profile).filter(([field, value]) =>
    Boolean(value) && !profile[field as keyof typeof profile],
  ));
  if (Object.keys(profilePatch).length) {
    const { error } = await supabase.from("profiles").update(profilePatch).eq("id", profileId);
    if (error) return { ok: false as const, error: "The contact details could not be imported." };
  }

  const existingLinks = new Set((links ?? []).map((item) => item.url.toLowerCase()));
  const newLinks = draft.links.filter((link) => link.url && !existingLinks.has(link.url.toLowerCase())).map((link, index) => ({
    profile_id: profileId, kind: linkKind(link.url), label: link.label, url: link.url, sort_index: ((links?.length ?? 0) + index + 1) * 1000,
  }));
  if (newLinks.length) {
    const { error } = await supabase.from("links").insert(newLinks);
    if (error) return { ok: false as const, error: "Some profile links could not be imported." };
  }

  const roleKeys = new Set((roles ?? []).map((role) => `${role.company}|${role.title}|${role.start_date}`.toLowerCase()));
  const newRoles = draft.roles.filter((role) => role.company && role.title && role.start_date && !roleKeys.has(`${role.company}|${role.title}|${role.start_date}`.toLowerCase())).map((role, index) => ({
    ...role,
    id: crypto.randomUUID(),
    profile_id: profileId,
    sort_index: ((roles?.length ?? 0) + index + 1) * 1000,
  }));
  if (newRoles.length) {
    const { error } = await supabase.from("roles").insert(newRoles.map((role) => ({ id: role.id, profile_id: profileId, company: role.company, title: role.title, location: role.location, start_date: role.start_date, end_date: role.end_date, summary: role.summary, sort_index: role.sort_index })));
    if (error) return { ok: false as const, error: "Some experience could not be imported." };
    const achievements = newRoles.flatMap((role, roleIndex) => role.achievements.map((headline, index) => ({ profile_id: profileId, role_id: role.id, headline, ownership: "contributed", occurred_on: role.end_date ?? role.start_date, sort_index: (roleIndex + 1) * 1000 + index })));
    if (achievements.length) await supabase.from("achievements").insert(achievements);
  }

  const projectKeys = new Set((projects ?? []).map((project) => `${project.name}|${project.start_date ?? ""}`.toLowerCase()));
  const newProjects = draft.projects.filter((project) => project.name && !projectKeys.has(`${project.name}|${project.start_date ?? ""}`.toLowerCase())).map((project, index) => ({
    ...project,
    id: crypto.randomUUID(),
    profile_id: profileId,
    sort_index: ((projects?.length ?? 0) + index + 1) * 1000,
  }));
  if (newProjects.length) {
    const { error } = await supabase.from("projects").insert(newProjects.map((project) => ({ id: project.id, profile_id: profileId, name: project.name, your_role: project.your_role, url: project.url, summary: project.summary, start_date: project.start_date, end_date: project.end_date, sort_index: project.sort_index })));
    if (error) return { ok: false as const, error: "Some projects could not be imported." };
    const achievements = newProjects.flatMap((project, projectIndex) => project.achievements.map((headline, index) => ({ profile_id: profileId, project_id: project.id, headline, ownership: "contributed", occurred_on: project.end_date ?? project.start_date, sort_index: (projectIndex + 1) * 1000 + index })));
    if (achievements.length) await supabase.from("achievements").insert(achievements);
  }

  const educationKeys = new Set((education ?? []).map((entry) => `${entry.school}|${entry.degree}`.toLowerCase()));
  const newEducation = draft.education.filter((entry) => entry.school && !educationKeys.has(`${entry.school}|${entry.degree}`.toLowerCase())).map((entry, index) => ({ profile_id: profileId, school: entry.school, degree: entry.degree, field: entry.field, start_date: entry.start_date, end_date: entry.end_date, sort_index: ((education?.length ?? 0) + index + 1) * 1000 }));
  if (newEducation.length) {
    const { error } = await supabase.from("education").insert(newEducation);
    if (error) return { ok: false as const, error: "Some education details could not be imported." };
  }

  const skillNames = new Set((skills ?? []).map((skill) => skill.name.toLowerCase()));
  const newSkills = draft.skills.filter((name) => {
    const key = name.toLowerCase();
    if (!name || skillNames.has(key)) return false;
    skillNames.add(key);
    return true;
  }).map((name, index) => ({ profile_id: profileId, name, category: "tool", sort_index: ((skills?.length ?? 0) + index + 1) * 1000 }));
  if (newSkills.length) {
    const { error } = await supabase.from("skills").insert(newSkills);
    if (error) return { ok: false as const, error: "Some skills could not be imported." };
  }

  revalidatePath("/vault");
  revalidatePath("/compose", "layout");
  return { ok: true as const };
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
    project: { table: "projects", fields: ["name", "your_role", "url", "summary", "dates"] },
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
  const tables: Record<string, string> = { role: "roles", project: "projects", education: "education", skill: "skills", link: "links" };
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
  const table = ({ role: "roles", project: "projects", education: "education", link: "links" } as Record<string, string>)[kind];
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
