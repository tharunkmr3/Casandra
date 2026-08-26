"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { DOC_TEMPLATES, resolveDocTemplate, type Templates } from "@/lib/templates";
import { TemplateChoice } from "./new-resume-dialog";

/**
 * Switching a template mid-edit is the same decision as picking one at
 * creation, so it is the same control: `TemplateChoice` from the new resume
 * dialog, in the new resume dialog's shell. There is deliberately no second
 * gallery with its own search, filters and card language — two browsers that
 * disagree about what a template looks like is worse than one.
 */

export function TemplatesModal({
  open,
  onOpenChange,
  templates,
  onChange,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  templates: Templates;
  onChange: (next: Templates) => void;
}) {
  const active = resolveDocTemplate(templates.doc);

  const apply = (id: string) => {
    if (!DOC_TEMPLATES.some((template) => template.id === id)) return;
    // A template is a whole-document layout, so picking one clears the
    // per-section overrides that were only ever meaningful under the old one.
    onChange({ doc: id, sections: {} });
    onOpenChange(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[min(800px,calc(100dvh-32px))] w-[min(1180px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[16px] border border-n92 bg-white shadow-2xl focus:outline-none">
          <header className="flex items-start justify-between border-b border-n92 px-5 py-4">
            <div>
              <Dialog.Title className="text-[18px] font-semibold">Template</Dialog.Title>
              <Dialog.Description className="mt-1 text-[11px] text-n35">
                Pick a layout. It applies to the whole document straight away.
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Close templates"
              className="grid size-8 place-items-center rounded-[7px] text-n35 hover:bg-n95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/45"
            >
              <X className="size-4" aria-hidden="true" />
            </Dialog.Close>
          </header>
          {/* Radix unmounts the portal between openings, so the picker always
              starts from the document's current template. */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
            {/* Arrow keys only move the highlight; `onChoose` fires on click or
                Enter, so arrowing past a template cannot close the dialog. */}
            <TemplateChoice defaultValue={active.id} onChoose={apply} display="gallery" selectedFirst />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
