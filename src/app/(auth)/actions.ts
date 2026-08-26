"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function switchProfile(formData: FormData) {
  const profileId = String(formData.get("profile_id") ?? "");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in?next=/compose");
  const { data: profile } = await supabase.from("profiles").select("id")
    .eq("id", profileId).eq("account_id", user.id).maybeSingle();
  if (!profile) redirect("/compose");
  await supabase.from("account_preferences").upsert({
    account_id: user.id,
    active_profile_id: profile.id,
  });
  const { data: resume } = await supabase.from("resumes").select("id")
    .eq("profile_id", profile.id).order("updated_at", { ascending: false }).limit(1).maybeSingle();
  redirect(resume ? `/compose/${resume.id}` : `/compose?profile=${profile.id}`);
}
