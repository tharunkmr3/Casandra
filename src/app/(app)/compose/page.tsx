import { redirect } from "next/navigation";
import { getResumes, getVault } from "@/lib/vault";
import { EmptyProfileWorkspace } from "@/components/editor/empty-profile-workspace";

export const metadata = { title: "Editor" };

/** Resolve the editor root to the user's most recently active resume. */
export default async function ComposeIndex({ searchParams }: PageProps<"/compose">) {
  const params = await searchParams;
  const requestedProfile = typeof params.profile === "string" ? params.profile : undefined;
  const result = await getVault(requestedProfile);
  if (!result) redirect("/sign-in?next=/compose");
  const resumes = await getResumes(result.profileId);
  if (resumes[0]) redirect(`/compose/${resumes[0].id}`);

  return <EmptyProfileWorkspace account={result.account} profiles={result.profiles} vault={result.vault} />;
}
