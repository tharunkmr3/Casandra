"use client";

import { FilePlus2, LayoutTemplate } from "lucide-react";
import { DOC_TEMPLATES, resolveDocTemplate, type Templates } from "@/lib/templates";
import type { ComposedResume } from "@/lib/types";
import {
  PanelHeader,
  PanelSection,
  Popover,
  PopoverPanel,
  PopoverTrigger,
  ThemeRow,
} from "./popover";

/**
 * The bottom bar is intentionally a single-purpose launch point. Page styling
 * lives in the inspector; this one control owns all document template picks.
 */
export function Toolbar({
  templates,
  doc,
  onTemplates,
  onAddPage,
}: {
  templates: Templates;
  doc: ComposedResume;
  onTemplates: (t: Templates) => void;
  onAddPage?: () => void;
}) {
  const active = resolveDocTemplate(templates.doc);

  return (
    <div data-editor-toolbar className="no-print pointer-events-none flex justify-center">
      <div className="pointer-events-auto flex items-center rounded-bar bg-n10 p-[5px] shadow-lift">
        <button type="button" onClick={onAddPage} className="flex h-8 items-center gap-2 rounded-[7px] px-2 text-white transition-colors hover:bg-n20/60">
          <FilePlus2 className="size-4 text-n80" aria-hidden="true" />
          <span className="text-[12px]">Add page</span>
        </button>
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="Template"
              className="flex h-8 items-center gap-2 rounded-[7px] px-2 text-white transition-colors hover:bg-n20/60"
            >
              <LayoutTemplate className="size-4 text-n80" aria-hidden="true" />
              <span className="text-[12px]">Template</span>
            </button>
          </PopoverTrigger>
          <PopoverPanel width={276}>
            <PanelHeader title="Template" />
            <PanelSection>
              <p className="mb-2 text-[11px] text-white/45">
                {active?.name ?? "Default"}
              </p>
              <div className="flex flex-col gap-1.5">
                {DOC_TEMPLATES.map((template) => (
                  <ThemeRow
                    key={template.id}
                    label={template.name}
                    meta={template.category}
                    selected={template.id === active.id}
                    onClick={() => onTemplates({ doc: template.id, sections: {} })}
                    thumb={<TemplateThumbnail template={template} doc={doc} />}
                  />
                ))}
              </div>
            </PanelSection>
          </PopoverPanel>
        </Popover>
      </div>
    </div>
  );
}

/** A true miniature of the current document rendered with this template. */
function TemplateThumbnail({ template, doc }: { template: (typeof DOC_TEMPLATES)[number]; doc: ComposedResume }) {
  const firstRole = doc.roles[0];
  return (
    <span data-template-preview={template.id} className="relative block size-full overflow-hidden bg-white" aria-hidden="true">
      <span className="absolute left-0 top-0 block min-h-[60px] w-[82px] origin-top-left scale-50 bg-white px-4 py-3 text-[#20252b]">
        <span className="block truncate font-serif text-[5px] font-semibold leading-none">{doc.header.name}</span>
        <span className="mt-1 block truncate text-[2.5px] text-[#718096]">{doc.header.headline}</span>
        <span className="mt-1 block h-px bg-[#d8dee5]" />
        <span className="mt-1.5 block truncate font-serif text-[2.5px] font-semibold uppercase tracking-[0.12em] text-[#718096]">Experience</span>
        <span className="mt-0.5 flex items-baseline justify-between gap-1 text-[2.5px]"><span className="truncate font-medium">{firstRole?.company ?? "Company"}</span><span className="shrink-0 text-[2px] text-[#718096]">{firstRole?.dates}</span></span>
        <span className="mt-0.5 block truncate text-[2px] leading-tight text-[#5f6872]">{firstRole?.title}</span>
        <span className="mt-1 block h-px bg-[#e5e9ee]" />
        <span className="mt-1 block line-clamp-2 text-[2px] leading-[1.35] text-[#5f6872]">{doc.summary}</span>
      </span>
    </span>
  );
}
