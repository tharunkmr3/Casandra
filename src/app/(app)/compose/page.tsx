import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { getResumes, getVault } from "@/lib/vault";
import { BEHAVIORS } from "@/lib/engine/behaviors";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { createResume } from "./actions";
import { AppHeader } from "@/components/app-header";

export const metadata = { title: "Editor" };

/** Resolve the editor root to the user's most recently active resume. */
export default async function ComposeIndex({ searchParams }: PageProps<"/compose">) {
  const params = await searchParams;
  const requestedProfile = typeof params.profile === "string" ? params.profile : undefined;
  const result = await getVault(requestedProfile);
  if (!result) redirect("/sign-in?next=/compose");
  const resumes = await getResumes(result.profileId);
  if (resumes[0]) redirect(`/compose/${resumes[0].id}`);

  // A new account has no document to edit yet. Keep this a focused first-run
  // step rather than reviving the removed resume-management/list page.
  return (
    <>
      <AppHeader />
      <main className="mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-[720px] items-center px-5 py-10">
        <form action={createResume} className="w-full rounded-card border border-line bg-paper p-6 shadow-card">
          <input type="hidden" name="profile_id" value={result.profileId} />
          <h1 className="text-[26px]">Create your resume</h1>
          <p className="mt-1.5 text-[13px] text-muted">Add a target to open the editor.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Field label="Company"><Input name="target_company" placeholder="Stripe" required /></Field>
            <Field label="Role"><Input name="target_role" placeholder="Product Designer" required /></Field>
            <Field label="Job description" className="sm:col-span-2"><Textarea name="target_jd" rows={5} placeholder="Paste the job description" required /></Field>
            <Field label="Focus">
              <Select name="behavior" defaultValue="designer">
                {Object.values(BEHAVIORS).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </Select>
            </Field>
            <div className="flex items-end">
              <Button type="submit" size="md" className="w-full"><Plus className="size-4" />Open editor</Button>
            </div>
          </div>
        </form>
      </main>
    </>
  );
}
