"use client";

import { useState } from "react";
import { ChevronRight, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { ContentList, type ContentItem } from "./content-fields";
import { PANEL_HEADER } from "./editor-ui";
import type { Selection } from "./selection";

/* ==========================================================================
   Content panel

   Everything the resume says, in the order it says it. The canvas is a
   read-only presentation of this panel's contents, so this is the one place
   words are written — and selecting a group here is what tells the inspector
   which part of the document its style controls apply to.
   ========================================================================== */

export type ContentGroup = {
  /** Stable key for open/closed state. */
  key: string;
  title: string;
  /** Shown next to the title — a company, a school, a count. */
  meta?: string;
  /** Selecting the group aims the inspector at the same block. */
  selection?: Selection;
  items: ContentItem[];
  /** Nested groups, e.g. the roles inside Experience. */
  groups?: ContentGroup[];
};

export function ContentPanel({
  groups,
  selection,
  open,
  onOpenChange,
  onSelect,
  onChange,
  onCommit,
}: {
  groups: ContentGroup[];
  selection: Selection | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (selection: Selection | null) => void;
  onChange: (id: string, value: string) => void;
  onCommit: (id: string, value: string) => void;
}) {
  // Four columns is a lot of chrome for one document. Collapsing to a rail
  // gives the canvas its width back without losing the way in.
  if (!open) {
    return (
      <aside className="no-print flex w-9 shrink-0 flex-col items-center border-r border-n92 bg-n100" aria-label="Content">
        {/* The rail's only control stands in for the panel header, so it sits
            in a band of the same height and lands on the neighbours' centreline. */}
        <div className="flex h-10 shrink-0 items-center">
          <button
            type="button"
            onClick={() => onOpenChange(true)}
            aria-label="Show content panel"
            title="Content"
            className="grid size-7 place-items-center rounded-[6px] text-n35 outline-none transition-colors hover:bg-n95 hover:text-content focus-visible:ring-2 focus-visible:ring-brand/45"
          >
            <PanelLeftOpen className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside
      className="no-print flex w-[268px] shrink-0 flex-col border-r border-n92 bg-n100"
      aria-label="Content"
    >
      <header className={cn(PANEL_HEADER, "gap-1 pl-2.5 pr-1.5")}>
        <h2 className="flex-1 text-[12px] font-medium text-content">Content</h2>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          aria-label="Hide content panel"
          title="Hide content panel"
          className="grid size-6 place-items-center rounded-[5px] text-n35 outline-none transition-colors hover:bg-n95 hover:text-content focus-visible:ring-2 focus-visible:ring-brand/45"
        >
          <PanelLeftClose className="size-3.5" aria-hidden="true" />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {groups.length ? (
          groups.map((group) => (
            <Group
              key={group.key}
              group={group}
              depth={0}
              selection={selection}
              onSelect={onSelect}
              onChange={onChange}
              onCommit={onCommit}
            />
          ))
        ) : (
          <p className="px-2.5 py-3 text-[11px] leading-relaxed text-n35">
            Nothing to write yet. Add evidence to your vault and it will appear here.
          </p>
        )}
      </div>
    </aside>
  );
}

/** True when `selection` names exactly this group. */
const isSelected = (group: ContentGroup, selection: Selection | null) => {
  if (!group.selection || !selection) return false;
  if (group.selection.kind !== selection.kind) return false;
  if (group.selection.kind === "section" && selection.kind === "section") {
    return group.selection.key === selection.key;
  }
  return "id" in group.selection && "id" in selection && group.selection.id === selection.id;
};

function Group({
  group,
  depth,
  selection,
  onSelect,
  onChange,
  onCommit,
}: {
  group: ContentGroup;
  depth: number;
  selection: Selection | null;
  onSelect: (selection: Selection | null) => void;
  onChange: (id: string, value: string) => void;
  onCommit: (id: string, value: string) => void;
}) {
  // Top level starts open; nested roles and projects start collapsed, or a
  // full vault buries the section you were looking for.
  const [open, setOpen] = useState(depth === 0);
  const selected = isSelected(group, selection);

  return (
    <section className={cn("border-b border-n92", depth > 0 && "border-b-0")}>
      <div
        className={cn(
          "flex h-8 items-center gap-1 pr-2",
          // Only the section a role belongs to is worth pinning. Sticking nested
          // headers too meant a role slid under its own section at top: 0, and
          // in a 268px column a stack of pinned rows would outgrow the list.
          depth === 0
            ? cn("sticky top-0 z-10 backdrop-blur", selected ? "bg-sel" : "bg-n100/95")
            : selected
              ? "bg-sel/60"
              : "bg-n100",
        )}
        style={{ paddingLeft: 6 + depth * 10 }}
      >
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${open ? "Collapse" : "Expand"} ${group.title}`}
          onClick={() => setOpen((current) => !current)}
          className={cn(
            "grid size-5 shrink-0 place-items-center rounded-[4px] text-n35 outline-none transition-colors hover:text-content focus-visible:ring-2",
            // A brand-tinted ring disappears into the selection fill, so a
            // selected row gets the solid ring and a light-on-blue hover.
            selected ? "hover:bg-white/70 focus-visible:ring-brand" : "hover:bg-n95 focus-visible:ring-brand/45",
          )}
        >
          <ChevronRight className={cn("size-3.5 transition-transform", open && "rotate-90")} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onSelect(group.selection ?? null)}
          aria-current={selected ? "true" : undefined}
          className={cn(
            "flex min-w-0 flex-1 items-center gap-1.5 rounded-[5px] px-1 py-0.5 text-left outline-none focus-visible:ring-2",
            selected ? "focus-visible:ring-brand" : "focus-visible:ring-brand/45",
          )}
        >
          <span className={cn("truncate text-[11px] text-content", (depth === 0 || selected) && "font-medium")}>
            {group.title}
          </span>
          {group.meta ? <span className="shrink-0 truncate text-[9.5px] text-n35">{group.meta}</span> : null}
        </button>
      </div>

      {open ? (
        <>
          {group.items.length ? (
            <ContentList items={group.items} onChange={onChange} onCommit={onCommit} />
          ) : null}
          {group.groups?.map((child) => (
            <Group
              key={child.key}
              group={child}
              depth={depth + 1}
              selection={selection}
              onSelect={onSelect}
              onChange={onChange}
              onCommit={onCommit}
            />
          ))}
        </>
      ) : null}
    </section>
  );
}
