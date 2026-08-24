"use client";

import { useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DOC_TEMPLATES,
  categoriesFor,
  type Templates,
} from "@/lib/templates";
import { TemplatePagePreview } from "./template-page-preview";

/**
 * The template browser is deliberately document-level: one template choice
 * owns every section layout. Previews come from TemplatePagePreview, the one
 * preview implementation, so the gallery, the toolbar swatches and the new
 * resume dialog can never drift apart.
 */

export function TemplatesModal({
  open,
  onOpenChange,
  templates,
  onChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  templates: Templates;
  onChange: (t: Templates) => void;
}) {
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");

  const items = useMemo(() => {
    return DOC_TEMPLATES.filter(
      (i) =>
        (category === "All" || i.category === category) &&
        (!query ||
          `${i.name} ${i.description}`.toLowerCase().includes(query.toLowerCase())),
    );
  }, [category, query]);

  const categories = categoriesFor(DOC_TEMPLATES);

  const activeId = templates.doc;

  const pick = (id: string) => {
    // A Template is a coherent page-level layout. Clear historical section
    // overrides so the visual choice always has one source of truth.
    onChange({ doc: id, sections: {} });
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-50 flex h-[min(76vh,720px)] w-[min(1100px,92vw)]",
            "-translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden",
            "rounded-[16px] border border-white/10 bg-[#161718] text-white shadow-[0_24px_80px_rgba(0,0,0,0.6)]",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
          )}
        >
          <Dialog.Title className="px-7 pt-6 text-[28px] font-semibold tracking-[-0.02em]">
            Templates
          </Dialog.Title>
          <Dialog.Description className="sr-only">
            Choose a resume template.
          </Dialog.Description>

          <Dialog.Close
            aria-label="Close"
            className="absolute right-6 top-6 text-white/50 transition-colors hover:text-white"
          >
            <X className="size-5" />
          </Dialog.Close>

          {/* --- filters --- */}
          <div className="mt-4 flex items-center gap-2 overflow-x-auto border-t border-white/8 px-7 py-4">
            <div className="flex h-9 shrink-0 items-center gap-2 rounded-full border border-white/12 px-3.5">
              <Search className="size-3.5 text-white/50" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                className="w-24 bg-transparent text-[13px] placeholder:text-white/40 focus:outline-none"
              />
            </div>

            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={cn(
                  "h-9 shrink-0 rounded-full border px-4 text-[13px] transition-colors",
                  category === c
                    ? "border-white/25 bg-white/12 text-white"
                    : "border-white/12 text-white/70 hover:text-white",
                )}
              >
                {c}
              </button>
            ))}
          </div>

          {/* --- grid --- */}
          <div className="flex-1 overflow-y-auto px-7 pb-7">
            {items.length === 0 ? (
              <p className="py-16 text-center text-[13px] text-white/45">
                Nothing matches that.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((i) => (
                  <button
                    key={i.id}
                    type="button"
                    onClick={() => pick(i.id)}
                    className={cn(
                      "group rounded-[12px] border p-3 text-left transition-colors",
                      activeId === i.id
                        ? "border-white/60 bg-white/8"
                        : "border-white/8 bg-white/[0.03] hover:border-white/20",
                    )}
                  >
                    <div className="flex items-stretch justify-center gap-2 overflow-hidden rounded-[8px] bg-white/95 p-2">
                      {(["cover", "one", "two"] as const).map((p) => (
                        <span key={p} className="block w-1/3 overflow-hidden rounded-[3px] border border-black/8 shadow-[0_1px_3px_rgba(0,0,0,0.08)]">
                          <TemplatePagePreview template={i} page={p} />
                        </span>
                      ))}
                    </div>

                    <div className="mt-3 flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14px]">{i.name}</div>
                        <div className="mt-0.5 line-clamp-2 text-[12px] text-white/45">
                          {i.description}
                        </div>
                      </div>
                      {activeId === i.id ? (
                        <Check className="mt-0.5 size-4 shrink-0" />
                      ) : null}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
