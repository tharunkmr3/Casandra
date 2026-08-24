"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { syncSnapshots } from "@/lib/publish";
import { DEFAULT_TEMPLATES, DOC_TEMPLATES, templatePageDefaults } from "@/lib/templates";
import type { LayoutBehavior } from "@/lib/types";

const str = (v: FormDataEntryValue | null) => (v === null ? "" : String(v).trim());

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "resume";

export async function createResume(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const requestedProfileId = str(formData.get("profile_id"));
  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", requestedProfileId)
    .eq("account_id", user.id)
    .maybeSingle();
  if (!profile) return;

  const company = str(formData.get("target_company"));
  const role = str(formData.get("target_role"));
  const description = str(formData.get("target_jd"));
  // Never create placeholder resumes. The modal/first-run UI validates too,
  // but the authenticated server boundary remains authoritative.
  if (!company || !role || !description) return;
  const base = slugify(company || role || "resume");

  // Slugs are unique per profile, so walk until we find a free one.
  const { data: taken } = await supabase
    .from("resumes")
    .select("slug")
    .eq("profile_id", profile.id);
  const used = new Set((taken ?? []).map((r) => r.slug));

  let slug = base;
  let n = 1;
  while (used.has(slug)) slug = `${base}-${++n}`;

  // Never trust a posted template id: it decides the whole page presentation,
  // and the first-run form doesn't post one at all.
  const requestedTemplate = str(formData.get("template"));
  const templates = {
    doc: DOC_TEMPLATES.some((item) => item.id === requestedTemplate)
      ? requestedTemplate
      : DEFAULT_TEMPLATES.doc,
    sections: {},
  };
  // A resume created from a template has to *open* as that template, so its
  // style starts from the template's page presentation rather than the
  // generic default.
  const style = templatePageDefaults(templates);
  const wantsCover = formData.get("cover") !== null;

  const { data, error } = await supabase
    .from("resumes")
    .insert({
      profile_id: profile.id,
      slug,
      title: company || role || "Untitled resume",
      target_company: company,
      target_role: role,
      target_jd: description,
      behavior: (str(formData.get("behavior")) || "generalist") as LayoutBehavior,
      templates,
      style,
      cover: { enabled: wantsCover },
    })
    .select("id")
    .single();

  if (error || !data) return;

  // The URL was minted with the row, so the link has to resolve right away.
  await syncSnapshots([data.id]);

  revalidatePath("/compose");
  redirect(`/compose/${data.id}`);
}

export async function updateResume(formData: FormData) {
  const supabase = await createClient();
  const id = str(formData.get("id"));
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !id) return;
  const { data: ownedResume } = await supabase.from("resumes").select("profile_id").eq("id", id).maybeSingle();
  if (!ownedResume) return;
  const { data: ownedProfile } = await supabase.from("profiles").select("id").eq("id", ownedResume.profile_id).eq("account_id", user.id).maybeSingle();
  if (!ownedProfile) return;

  const patch: Record<string, unknown> = {};
  for (const f of ["target_company", "target_role", "target_jd", "behavior", "title"]) {
    if (formData.has(f)) patch[f] = str(formData.get(f));
  }

  // Section order/visibility, document style, templates, canvas geometry and
  // cover copy all arrive as JSON blobs.
  for (const f of ["sections", "style", "templates", "blocks", "cover"]) {
    if (!formData.has(f)) continue;
    try {
      patch[f] = JSON.parse(str(formData.get(f)));
    } catch {
      // Ignore a malformed blob rather than clobbering a good one.
    }
  }

  await supabase.from("resumes").update(patch).eq("id", id);
  await refreshLive([id]);
  revalidatePath(`/compose/${id}`);
}

/** Rewrites the live snapshot behind each resume and revalidates its link. */
async function refreshLive(resumeIds?: string[]) {
  for (const { handle, slug } of await syncSnapshots(resumeIds)) {
    revalidatePath(`/r/${handle}/${slug}`);
  }
}

export async function setSelection(formData: FormData) {
  const supabase = await createClient();
  const resumeId = str(formData.get("resume_id"));
  const achievementId = str(formData.get("achievement_id"));

  const patch: Record<string, unknown> = {
    resume_id: resumeId,
    achievement_id: achievementId,
  };
  if (formData.has("included")) patch.included = formData.get("included") === "true";
  if (formData.has("pinned")) patch.pinned = formData.get("pinned") === "true";

  await supabase.from("resume_selections").upsert(patch, {
    onConflict: "resume_id,achievement_id",
  });

  await refreshLive([resumeId]);
  revalidatePath(`/compose/${resumeId}`);
}

export async function deleteResume(formData: FormData) {
  const supabase = await createClient();
  const id = str(formData.get("id"));
  if (!id) return { ok: false as const, error: "Missing resume id." };
  const { error } = await supabase.from("resumes").delete().eq("id", id);
  if (error) return { ok: false as const, error: "The resume could not be deleted. Please try again." };
  return { ok: true as const };
}
