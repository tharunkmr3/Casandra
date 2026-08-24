"use client";

import { useId, useState } from "react";
import * as RadixDialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { TextArea, TextBox } from "./editor-ui";

/* ==========================================================================
   Content fields

   One editable value from the resume, and a list of them. Every authoring
   surface in the editor shares these so a bullet is typed the same way
   wherever it is reached from.
   ========================================================================== */

/** A single addressable value. `id` is the same id the canvas selects by. */
export type ContentItem = { id: string; label: string; value: string; multiline?: boolean };

export function ContentPreviewEditor({
  value,
  multiline,
  onSave,
}: {
  value: string;
  multiline?: boolean;
  onSave: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const dialogId = useId();
  const reduceMotion = useReducedMotion();
  const changeOpen = (nextOpen: boolean) => {
    if (nextOpen) setDraft(value);
    setOpen(nextOpen);
  };
  const save = () => {
    onSave(draft);
    setOpen(false);
  };

  return (
    <RadixDialog.Root open={open} onOpenChange={changeOpen}>
      <RadixDialog.Trigger asChild>
        <motion.button
          type="button"
          aria-label="Edit content"
          layoutId={reduceMotion ? undefined : `content-editor-${dialogId}`}
          transition={{ type: "spring", bounce: 0.05, duration: 0.25 }}
          className="relative w-full overflow-hidden rounded-[6px] border border-n92 bg-n95 px-2.5 py-2 text-left outline-none transition-colors hover:bg-n92/70 focus-visible:ring-2 focus-visible:ring-brand/45"
        >
          <span className={cn(
            "block overflow-hidden text-[11.5px] leading-[1.4] text-content",
            multiline ? "line-clamp-2" : "truncate",
          )}>
            {value || <span className="text-n35">Empty</span>}
          </span>
        </motion.button>
      </RadixDialog.Trigger>
      <RadixDialog.Portal forceMount>
        <AnimatePresence initial={false}>
          {open ? (
            <>
              <RadixDialog.Overlay forceMount asChild>
                <motion.div
                  key={`content-overlay-${dialogId}`}
                  className="fixed inset-0 z-[90] bg-black/25 backdrop-blur-[1px]"
                  initial={reduceMotion ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.18 }}
                />
              </RadixDialog.Overlay>
              <RadixDialog.Content
                forceMount
                className="pointer-events-none fixed inset-0 z-[91] grid place-items-center p-4 outline-none"
              >
                <motion.div
                  key={`content-dialog-${dialogId}`}
                  layoutId={reduceMotion ? undefined : `content-editor-${dialogId}`}
                  transition={{ type: "spring", bounce: 0.05, duration: reduceMotion ? 0 : 0.25 }}
                  className="pointer-events-auto w-full max-w-[420px] overflow-hidden rounded-[10px] border border-n92 bg-white p-4 text-content shadow-[0_18px_55px_rgb(13_17_27/0.18)]"
                >
                  <RadixDialog.Title className="text-[13px] font-medium">Content</RadixDialog.Title>
                  <RadixDialog.Description className="mt-0.5 text-[11px] text-n35">
                    Edit the selected resume text.
                  </RadixDialog.Description>
                  <form
                    className="mt-3"
                    onSubmit={(event) => {
                      event.preventDefault();
                      save();
                    }}
                  >
                    {multiline ? (
                      <TextArea autoFocus rows={6} className="min-h-28 w-full" value={draft} onChange={(event) => setDraft(event.target.value)} />
                    ) : (
                      <TextBox autoFocus className="w-full" value={draft} onChange={(event) => setDraft(event.target.value)} />
                    )}
                    <div className="mt-3 flex justify-end gap-2">
                      <RadixDialog.Close asChild>
                        <button type="button" className="h-8 rounded-[6px] px-3 text-[11.5px] text-n35 hover:bg-n95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                          Cancel
                        </button>
                      </RadixDialog.Close>
                      <button type="submit" className="h-8 rounded-[6px] bg-brand px-3 text-[11.5px] font-medium text-white hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/45 focus-visible:ring-offset-2">
                        Save
                      </button>
                    </div>
                  </form>
                </motion.div>
              </RadixDialog.Content>
            </>
          ) : null}
        </AnimatePresence>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

export function ContentList({
  items,
  onChange,
  onCommit,
}: {
  items: ContentItem[];
  onChange: (id: string, value: string) => void;
  onCommit: (id: string, value: string) => void;
}) {
  return (
    <div className="space-y-1.5 px-2 pb-2">
      {items.map((item) => (
        <div key={item.id} className="grid grid-cols-[4.25rem_minmax(0,1fr)] items-center gap-2">
          <span className="truncate text-[10.5px] text-n35">{item.label}</span>
          {item.multiline ? (
            <ContentPreviewEditor value={item.value} multiline onSave={(value) => {
              onChange(item.id, value);
              onCommit(item.id, value);
            }} />
          ) : (
            <TextBox
              className="w-full"
              aria-label={`Edit ${item.label}`}
              value={item.value}
              onChange={(event) => onChange(item.id, event.target.value)}
              onBlur={(event) => onCommit(item.id, event.target.value)}
            />
          )}
        </div>
      ))}
    </div>
  );
}
