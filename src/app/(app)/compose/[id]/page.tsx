import { notFound, redirect } from "next/navigation";
import { getResume, getResumes, getVault, setActiveProfile } from "@/lib/vault";
import { Editor } from "@/components/editor/editor";

export async function generateMetadata({ params }: PageProps<"/compose/[id]">) {
  const { id } = await params;
  const resume = await getResume(id);
  return { title: resume?.target_company || "Editor" };
}

export default async function EditorPage({ params }: PageProps<"/compose/[id]">) {
  const { id } = await params;
  const resume = await getResume(id);
  if (!resume) notFound();
  const [result, resumes] = await Promise.all([
    getVault(resume.profile_id),
    getResumes(resume.profile_id),
  ]);
  if (!result) redirect("/sign-in");
  await setActiveProfile(resume.profile_id);

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  return (
    <Editor
      key={resume.id}
      vault={result.vault}
      account={result.account}
      profiles={result.profiles}
      resumes={resumes}
      resume={resume}
      publicUrl={`${site}/r/${result.vault.profile.handle}/${resume.slug}`}
    />
  );
}
