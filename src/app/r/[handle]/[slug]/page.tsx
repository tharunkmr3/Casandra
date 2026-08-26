import { notFound } from "next/navigation";
import Link from "next/link";
import { getPublishedResume } from "@/lib/vault";
import { ResumeDocument } from "@/components/resume-document";
import { PrintButton } from "@/components/print-button";
import { Mark } from "@/components/mark";
import type { ComposedResume } from "@/lib/types";

export async function generateMetadata({
  params,
}: PageProps<"/r/[handle]/[slug]">) {
  const { handle, slug } = await params;
  const resume = await getPublishedResume(handle, slug);
  if (!resume?.composed) return { title: "Not found" };

  const doc = resume.composed as ComposedResume;
  return {
    title: `${doc.header.name} — ${doc.header.headline}`,
    description: doc.summary || doc.header.headline,
    openGraph: {
      title: `${doc.header.name} — ${doc.header.headline}`,
      description: doc.summary || doc.header.headline,
    },
  };
}

export default async function PublicResume({
  params,
}: PageProps<"/r/[handle]/[slug]">) {
  const { handle, slug } = await params;
  const resume = await getPublishedResume(handle, slug);
  if (!resume?.composed) notFound();

  const doc = resume.composed as ComposedResume;

  return (
    <div className="min-h-dvh">
      {/* --- the frame, which never prints --- */}
      <header className="marketing-site no-print sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-[880px] items-center gap-3 px-5">
          <span className="text-[13px] text-muted">
            {doc.header.name}
            {doc.target.company ? (
              <>
                <span className="mx-2 text-faint">·</span>
                <span className="text-faint">for {doc.target.company}</span>
              </>
            ) : null}
          </span>
          <div className="ml-auto">
            <PrintButton />
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-[880px] px-5 py-8">
        <ResumeDocument doc={doc} templates={doc.templates} />

        <footer className="marketing-site no-print mt-8 flex items-center justify-center gap-2 pb-8 text-[12.5px] text-faint">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 transition-opacity hover:opacity-70"
          >
            <Mark showWordmark={false} />
            Made with Northstar
          </Link>
        </footer>
      </div>
    </div>
  );
}
