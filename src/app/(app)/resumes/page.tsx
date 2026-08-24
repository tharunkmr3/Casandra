import { redirect } from "next/navigation";

/** Preserve old bookmarks without retaining a separate resume-list surface. */
export default function ResumesRedirect() {
  redirect("/compose");
}
