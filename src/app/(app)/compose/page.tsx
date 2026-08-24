import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { getResumes, getVault } from "@/lib/vault";
import { BEHAVIORS } from "@/lib/engine/behaviors";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { createResume } from "./actions";
import { AppHeader } from "@/components/app-header";
import { TemplateChoice } from "@/components/editor/new-resume-dialog";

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
      <main className="mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-[940px] items-center px-5 py-10">
        <form action={createResume} className="w-full rounded-card border border-line bg-paper p-6 shadow-card">
          <input type="hidden" name="profile_id" value={result.profileId} />
          <h1 className="text-[26px]">Create your resume</h1>
          <p className="mt-1.5 text-[13px] text-muted">Pick a layout and add a target to open the editor.</p>
          {/* The same picker the New resume dialog uses, so a first resume and
              a tenth one are chosen the same way. */}
          <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_320px]">
            <section aria-labelledby="first-run-template">
              <h2 id="first-run-template" className="text-[11px] font-medium text-content">Template</h2>
              <TemplateChoice className="mt-2 max-h-[440px] overflow-y-auto pr-1" />
            </section>
            <div className="grid content-start gap-3">
              <Field label="Company"><Input name="target_company" placeholder="Stripe" required /></Field>
              <Field label="Role"><Input name="target_role" placeholder="Product Designer" required /></Field>
              <Field label="Job description"><Textarea name="target_jd" rows={5} placeholder="Paste the job description" required /></Field>
              <Field label="Focus">
                <Select name="behavior" defaultValue="designer">
                  {Object.values(BEHAVIORS).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </Select>
              </Field>
              <label className="flex items-start gap-2 rounded-[7px] border border-line p-2.5">
                <input type="checkbox" name="cover" value="on" className="mt-0.5 size-3.5 shrink-0 accent-brand" />
                <span>
                  <span className="block text-[12px] font-medium">Include cover page</span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-muted">Adds a cover page laid out by the template you picked.</span>
                </span>
              </label>
              <Button type="submit" size="md" className="w-full"><Plus className="size-4" />Open editor</Button>
            </div>
          </div>
        </form>
      </main>
    </>
  );
}
