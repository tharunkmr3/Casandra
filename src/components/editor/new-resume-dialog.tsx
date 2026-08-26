"use client";

import { useRef, useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Plus, X } from "lucide-react";
import { BEHAVIORS } from "@/lib/engine/behaviors";
import { DEFAULT_TEMPLATES, DOC_TEMPLATES } from "@/lib/templates";
import { cn } from "@/lib/utils";
import { createResume } from "@/app/(app)/compose/actions";
import { TemplatePagePreview } from "./template-page-preview";

/**
 * Creating a resume is two decisions taken together — what the document is
 * aimed at, and what it looks like — so they sit side by side in one form
 * rather than in a wizard. The left column is the only scrolling region: the
 * target fields and the footer stay put however many templates there are.
 *
 * `TemplateChoice` stays exported for focused previews and tests, while every
 * in-product creation path uses this dialog.
 */

const FIELD =
  "mt-1 w-full rounded-[7px] border border-n92 px-2.5 text-[12px] font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand/15";
const LABEL = "block text-[11px] font-medium text-content";

export function TemplateChoice({
  name = "template",
  defaultValue = DEFAULT_TEMPLATES.doc,
  className,
  onChoose,
  display = "list",
  selectedFirst = false,
}: {
  name?: string;
  defaultValue?: string;
  className?: string;
  /**
   * Called when a template is chosen by click or by Enter/Space. Arrow keys
   * move the highlight without committing, so a picker inside a dialog can
   * close on choice without closing on merely arrowing past something.
   */
  onChoose?: (id: string) => void;
  /** The compact gallery is used when switching an existing document. */
  display?: "list" | "gallery";
  /** Reopening a picker should surface the document's current layout first. */
  selectedFirst?: boolean;
}) {
  const initiallySelected = DOC_TEMPLATES.some((t) => t.id === defaultValue)
    ? defaultValue
    : DOC_TEMPLATES[0].id;
  const [selected, setSelected] = useState(initiallySelected);
  const rows = useRef<(HTMLDivElement | null)[]>([]);

  const choose = (id: string) => {
    setSelected(id);
    onChoose?.(id);
  };

  const visibleTemplates = selectedFirst
    ? [...DOC_TEMPLATES].sort((a, b) => Number(b.id === initiallySelected) - Number(a.id === initiallySelected))
    : DOC_TEMPLATES;
  const isGallery = display === "gallery";
  const move = (from: number, delta: number) => {
    const next = (from + delta + visibleTemplates.length) % visibleTemplates.length;
    setSelected(visibleTemplates[next].id);
    rows.current[next]?.focus();
  };

  return (
    <div className={className}>
      <div role="radiogroup" aria-label="Template" className={isGallery ? "grid grid-cols-3 gap-3" : "flex flex-col gap-2"}>
        {visibleTemplates.map((template, index) => {
          const active = template.id === selected;
          return (
            <div
              key={template.id}
              ref={(node) => {
                rows.current[index] = node;
              }}
              role="radio"
              aria-checked={active}
              tabIndex={active ? 0 : -1}
              onClick={() => choose(template.id)}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown" || event.key === "ArrowRight") {
                  event.preventDefault();
                  move(index, 1);
                } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
                  event.preventDefault();
                  move(index, -1);
                } else if (event.key === "Home") {
                  event.preventDefault();
                  move(0, 0);
                } else if (event.key === "End") {
                  event.preventDefault();
                  move(visibleTemplates.length - 1, 0);
                } else if (event.key === " " || event.key === "Enter") {
                  event.preventDefault();
                  choose(template.id);
                }
              }}
              className={cn(
                "cursor-pointer rounded-[10px] border p-2 outline-none transition-colors",
                active
                  ? "border-brand bg-sel/45 ring-2 ring-brand/15"
                  : "border-n92 bg-white hover:border-n80",
                "focus-visible:ring-2 focus-visible:ring-brand/45",
              )}
            >
              <div className={isGallery ? "flex h-full flex-col" : "flex items-start gap-3"}>
                <span className={cn(
                  "block shrink-0 overflow-hidden rounded-[3px] border border-n92 bg-white shadow-[0_1px_2px_rgb(13_17_27/0.08)]",
                  isGallery ? "w-full" : "w-[154px]",
                )}>
                  <span className="block aspect-[210/297]">
                    <TemplatePagePreview template={template} />
                  </span>
                </span>
                <div className={cn("min-w-0 flex-1", isGallery ? "pt-2" : "pt-0.5")}>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[11.5px] font-medium text-content">{template.name}</span>
                    <span className="text-[10px] text-n35">{template.category}</span>
                    {active ? <Check className="ml-auto size-3.5 shrink-0 text-brand" aria-hidden="true" /> : null}
                  </div>
                  <p className="mt-1 text-[10.5px] leading-snug text-n35">{template.description}</p>
                  {!isGallery ? <span className="mt-3 block text-[8.5px] uppercase tracking-[0.08em] text-n35">Actual template preview</span> : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <input type="hidden" name={name} value={selected} />
    </div>
  );
}

export function NewResumeDialog({ profileId, trigger, defaultOpen = false }: { profileId: string; trigger?: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [description, setDescription] = useState("");
  const valid = Boolean(company.trim() && role.trim() && description.trim());
  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setCompany("");
      setRole("");
      setDescription("");
    }
  };
  return <Dialog.Root open={open} onOpenChange={changeOpen}>
    {/* The sidebar owns its own button language, so it passes its trigger in. */}
    <Dialog.Trigger asChild>
      {trigger ?? (
        <button type="button" className="mb-4 flex h-9 w-full items-center justify-center gap-2 rounded-[7px] bg-brand px-3 text-[11.5px] font-medium text-white outline-none transition-colors hover:bg-[#2563eb] focus-visible:ring-2 focus-visible:ring-brand/45 focus-visible:ring-offset-2">
          <Plus className="size-3.5" aria-hidden="true" />New resume
        </button>
      )}
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
      <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[min(760px,calc(100dvh-32px))] w-[min(900px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[16px] border border-n92 bg-white shadow-2xl focus:outline-none">
        <header className="flex items-start justify-between border-b border-n92 px-5 py-4">
          <div>
            <Dialog.Title className="text-[18px] font-semibold">New resume</Dialog.Title>
            <Dialog.Description className="mt-1 text-[11px] text-n35">Pick a layout and add a target to create a separate resume in this profile.</Dialog.Description>
          </div>
          <Dialog.Close aria-label="Close new resume" className="grid size-8 place-items-center rounded-[7px] text-n35 hover:bg-n95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/45"><X className="size-4" /></Dialog.Close>
        </header>
        <form action={createResume} className="flex min-h-0 flex-1 flex-col">
          <input type="hidden" name="profile_id" value={profileId} />
          <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_300px] divide-x divide-n92">
            {/* Only this column scrolls. */}
            <section className="flex min-h-0 flex-col" aria-labelledby="new-resume-template">
              <h3 id="new-resume-template" className="shrink-0 px-5 pt-4 text-[11px] font-medium text-content">Template</h3>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-3">
                <TemplateChoice />
              </div>
            </section>
            <section className="min-h-0 overflow-y-auto px-5 py-4" aria-labelledby="new-resume-target">
              <h3 id="new-resume-target" className="text-[11px] font-medium text-content">Target</h3>
              <div className="mt-3 space-y-3">
                <label className={LABEL}>Company<input name="target_company" required autoFocus value={company} onChange={(event) => setCompany(event.target.value)} placeholder="Stripe" className={cn(FIELD, "h-9")} /></label>
                <label className={LABEL}>Role<input name="target_role" required value={role} onChange={(event) => setRole(event.target.value)} placeholder="Product Designer" className={cn(FIELD, "h-9")} /></label>
                <label className={LABEL}>Job description<textarea name="target_jd" required value={description} onChange={(event) => setDescription(event.target.value)} rows={7} placeholder="Paste the job description" className={cn(FIELD, "resize-y py-2 leading-relaxed")} /></label>
                <label className={LABEL}>Focus
                  <select name="behavior" defaultValue="designer" className={cn(FIELD, "h-9 bg-white")}>
                    {Object.values(BEHAVIORS).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </label>
                <label className="flex items-start gap-2 rounded-[7px] border border-n92 p-2.5">
                  <input type="checkbox" name="cover" value="on" className="mt-0.5 size-3.5 shrink-0 accent-brand" />
                  <span>
                    <span className="block text-[11px] font-medium text-content">Include cover page</span>
                    <span className="mt-0.5 block text-[10px] leading-snug text-n35">Adds a cover page laid out by the template you picked.</span>
                  </span>
                </label>
              </div>
            </section>
          </div>
          <div className="flex shrink-0 justify-end gap-2 border-t border-n92 px-5 py-3.5">
            <Dialog.Close asChild><button type="button" className="h-8 rounded-[7px] px-3 text-[11px] font-medium text-n35 outline-none hover:bg-n95 focus-visible:ring-2 focus-visible:ring-brand/45">Cancel</button></Dialog.Close>
            <button type="submit" disabled={!valid} className="h-8 rounded-[7px] bg-brand px-3 text-[11px] font-medium text-white outline-none transition-colors hover:bg-[#2563eb] focus-visible:ring-2 focus-visible:ring-brand/45 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40">Create resume</button>
          </div>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
