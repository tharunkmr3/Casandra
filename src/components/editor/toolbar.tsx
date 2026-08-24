"use client";

import { FilePlus2, LayoutTemplate } from "lucide-react";
import { DOC_TEMPLATES, resolveDocTemplate, type Templates } from "@/lib/templates";
import type { ComposedResume } from "@/lib/types";
import { TemplatePagePreview } from "./template-page-preview";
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
                    thumb={
                      <TemplatePagePreview
                        template={template}
                        page="one"
                        name={doc.header.name}
                        role={doc.header.headline}
                      />
                    }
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
