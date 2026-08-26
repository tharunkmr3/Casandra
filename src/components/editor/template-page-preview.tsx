"use client";

import Image from "next/image";
import type { DocTemplate } from "@/lib/templates";

/**
 * High-resolution captures from the production resume renderer. Rendering the
 * live 794px document inside a 154px card makes normal body copy collapse into
 * browser-antialiased bars; a captured page preserves the actual composition
 * and rasterizes it clearly at thumbnail size.
 */

export type TemplatePreviewPage = "one";

const THUMBNAILS: Record<string, string> = {
  "swiss-grid": "/template-thumbnails/swiss-grid.png",
  "editorial-index": "/template-thumbnails/editorial-index.png",
  ledger: "/template-thumbnails/ledger.png",
  "atelier-columns": "/template-thumbnails/atelier-columns.png",
};

export function TemplatePagePreview({
  template,
  page = "one",
}: {
  template: DocTemplate;
  page?: TemplatePreviewPage;
}) {
  const thumbnail = THUMBNAILS[template.id];

  return (
    <div
      role="img"
      aria-label={`${template.name} actual template thumbnail`}
      data-template-preview={template.id}
      data-template-preview-page={page}
      className="relative size-full overflow-hidden bg-white"
    >
      {thumbnail ? (
        <Image
          src={thumbnail}
          alt=""
          fill
          sizes="154px"
          className="object-cover object-top"
        />
      ) : null}
    </div>
  );
}
