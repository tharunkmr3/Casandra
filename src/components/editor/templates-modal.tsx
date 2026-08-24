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

/**
 * The template browser is deliberately document-level: one template choice
 * owns every section layout. Previews use the same section variants that the
 * renderer uses, so the gallery is a faithful miniature of the selected page.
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
                    <div className="aspect-[16/10] overflow-hidden rounded-[8px] bg-white p-3">
                      <Wireframe
                        kind="doc"
                        docId={i.id}
                      />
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

/* -------------------------------------------------------------------------- */

const Line = ({ w, dark }: { w: string; dark?: boolean }) => (
  <div
    className={cn("h-[3px] rounded-full", dark ? "bg-[#c9cbcf]" : "bg-[#e9eef3]")}
    style={{ width: w }}
  />
);

const Rule = () => <div className="my-[5px] h-px w-full bg-[#eaeaec]" />;

/** A small, honest wireframe of what each variant actually produces. */
function Wireframe({
  kind,
  docId,
}: {
  kind: "doc";
  docId?: string;
}) {
  const header = (v: string) => {
    if (v === "split") {
      return (
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 space-y-1">
            <div className="h-[6px] w-3/5 rounded-full bg-[#3d3f43]" />
            <Line w="45%" dark />
          </div>
          <div className="w-1/3 space-y-1">
            <Line w="100%" />
            <Line w="80%" />
          </div>
        </div>
      );
    }
    if (v === "centered") {
      return (
        <div className="flex flex-col items-center space-y-1">
          <div className="h-[6px] w-3/5 rounded-full bg-[#3d3f43]" />
          <Line w="40%" dark />
          <Line w="55%" />
        </div>
      );
    }
    if (v === "minimal") {
      return (
        <div className="space-y-1">
          <div className="h-[6px] w-1/2 rounded-full bg-[#3d3f43]" />
          <Line w="65%" />
        </div>
      );
    }
    return (
      <div className="space-y-1">
        <div className="h-[6px] w-3/5 rounded-full bg-[#3d3f43]" />
        <Line w="42%" dark />
        <Line w="70%" />
      </div>
    );
  };

  const experience = (v: string) => (
    <div className="space-y-[7px]">
      {[0, 1].map((i) => (
        <div key={i} className="space-y-[3px]">
          {v === "dates-led" ? (
            <>
              <Line w="26%" />
              <Line w="62%" dark />
            </>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <Line w={v === "title-led" ? "58%" : "52%"} dark />
              <Line w="22%" />
            </div>
          )}
          <div className={cn("space-y-[3px]", v === "compact" ? "pt-0" : "pt-[2px]")}>
            <Line w="94%" />
            <Line w="86%" />
            {v !== "compact" && <Line w="90%" />}
          </div>
        </div>
      ))}
    </div>
  );

  const skills = (v: string) => {
    if (v === "columns") {
      return (
        <div className="grid grid-cols-2 gap-x-3 gap-y-[4px]">
          {[0, 1, 2, 3].map((i) => (
            <Line key={i} w="100%" />
          ))}
        </div>
      );
    }
    if (v === "flat") return <Line w="96%" />;
    return (
      <div className="space-y-[4px]">
        <Line w="92%" />
        <Line w="84%" />
      </div>
    );
  };

  const summary = (v: string) => (
    <div className="space-y-[4px]">
      {v === "labelled" && <Line w="22%" dark />}
      <div
        className={cn("space-y-[4px]", v === "lede" && "[&>div]:h-[4px]")}
      >
        <Line w="96%" />
        <Line w="90%" />
        <Line w="72%" />
      </div>
    </div>
  );

  if (kind === "doc") {
    const doc = DOC_TEMPLATES.find((d) => d.id === docId);
    const s = doc?.sections ?? {};
    return (
      <div className="flex h-full flex-col">
        {header(s.profile ?? "stacked")}
        <Rule />
        {summary(s.summary ?? "paragraph")}
        <Rule />
        {experience(s.experience ?? "standard")}
        <Rule />
        {skills(s.skills ?? "inline")}
      </div>
    );
  }

  return null;
}
