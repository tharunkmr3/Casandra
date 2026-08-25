"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ArrowDown, ArrowUp, Copy, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { PANEL_HEADER } from "./editor-ui";
import type { Selection } from "./selection";

/* ==========================================================================
   Content panel

   The shape of the resume, not its words. Words are written where they are
   read, on the canvas, so nothing in here is a text field. This is where the
   document is put in order: what it contains, in what sequence, and what
   comes out of it.
   ========================================================================== */

const MIN_WIDTH = 220;
const DEFAULT_WIDTH = 268;
/** Past this the panel is wider than anything in it needs to be. */
const MAX_WIDTH = 480;
const NUDGE = 16;
const NUDGE_COARSE = 48;
const WIDTH_KEY = "folio:content-width";

const clampWidth = (value: number, max: number) =>
  Math.round(Math.min(max, Math.max(MIN_WIDTH, value)));

/** Never more than a third of the window, or the canvas has nowhere to be. */
const widthCeiling = () =>
  typeof window === "undefined"
    ? MAX_WIDTH
    : Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.round(window.innerWidth / 3)));

/** One thing in the document: a section, or something inside one. */
export type ContentNode = {
  /**
   * Unique across the whole tree, not just among siblings. A single piece of
   * evidence can be reachable by more than one path, so this is the path
   * rather than the thing's own id.
   */
  key: string;
  title: string;
  /** A quiet second line, where two rows would otherwise read the same. */
  meta?: string;
  /** What this row names, so selecting it aims the rest of the editor. */
  selection?: Selection;
  /** The profile is the document's spine; it does not move and cannot leave. */
  movable?: boolean;
  /** Duplicating is how another one of something gets added. */
  duplicable?: boolean;
  removable?: boolean;
  children?: ContentNode[];
};

export type ContentActions = {
  onMove: (selection: Selection, direction: -1 | 1) => void;
  /** Reorder: `source` and `target` are siblings, and stay where they live. */
  onDrop: (source: Selection, target: Selection, after: boolean) => void;
  /** Reparent: `source` leaves where it lives and joins `parent`. */
  onDropInto: (source: Selection, parent: Selection) => void;
  onDuplicate: (selection: Selection) => void;
  onRemove: (selection: Selection) => void;
};

/** What is being dragged, and where it currently lives. */
type Drag = { key: string; group: string; selection: Selection };
/**
 * Where it would land. `into` means the row named is the new parent rather
 * than a neighbour, so `after` says nothing.
 */
type Drop = { key: string; after: boolean; into: boolean };

/** A row, plus the key of the row it hangs under. */
type Placement = { group: string; selection: Selection };

/** A row a bullet can belong to. */
const isBulletParent = (selection: Selection) =>
  selection.kind === "role" || selection.kind === "project";

/** A section the resume is not currently showing, offered back by Add. */
export type AddableSection = { key: string; title: string; onAdd: () => void };

export function ContentPanel({
  nodes,
  selection,
  addable,
  actions,
  onSelect,
}: {
  nodes: ContentNode[];
  selection: Selection | null;
  addable: AddableSection[];
  actions: ContentActions;
  onSelect: (selection: Selection | null) => void;
}) {
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [ceiling, setCeiling] = useState(MAX_WIDTH);
  const [dragging, setDragging] = useState(false);
  // Only a width the reader actually chose is worth storing. Narrowing the
  // window clamps what is on screen, but must not overwrite the preference —
  // a 420px panel should still be 420px back on the big display.
  const [chosen, setChosen] = useState(false);
  // Row key to what it names and what it hangs under, so a drop can work out
  // both where it landed and whether landing there is legal.
  const places = useMemo(() => {
    const map = new Map<string, Placement>();
    const walk = (list: ContentNode[], group: string) => {
      for (const node of list) {
        if (node.selection) map.set(node.key, { group, selection: node.selection });
        if (node.children) walk(node.children, node.key);
      }
    };
    walk(nodes, "root");
    return map;
  }, [nodes]);

  /* --- stored width ---
     Read on commit, never during render: the server has no localStorage, so
     seeding state from it would hydrate to different markup. It is also an
     unconditional effect body rather than a deferred callback — a background
     tab gets no animation frames, and the width would never load. */
  useEffect(() => {
    const max = widthCeiling();
    let stored: number | null = null;
    try {
      const raw = window.localStorage.getItem(WIDTH_KEY);
      const parsed = raw === null ? NaN : Number(JSON.parse(raw));
      if (Number.isFinite(parsed)) stored = parsed;
    } catch {
      // A blocked or corrupt store only costs us the preference.
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydration-safe preference load
    setCeiling(max);
    if (stored !== null) setWidth(clampWidth(stored, max));
  }, []);

  /* A width chosen on a wide display must not survive onto a narrow one. */
  useEffect(() => {
    const onResize = () => {
      const max = widthCeiling();
      setCeiling(max);
      setWidth((current) => clampWidth(current, max));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const resize = useCallback(
    (next: number) => {
      setWidth(clampWidth(next, ceiling));
      setChosen(true);
    },
    [ceiling],
  );

  /* Written on release rather than on every frame of the drag: the reader is
     choosing one width, not the hundred it passes through. */
  useEffect(() => {
    if (!chosen || dragging) return;
    try {
      window.localStorage.setItem(WIDTH_KEY, JSON.stringify(width));
    } catch {
      // As above — losing the preference is the whole cost.
    }
  }, [chosen, dragging, width]);

  const beginResize = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    // Without this the drag starts a text selection in whatever it passes over.
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = width;
    setDragging(true);
    const previousSelect = document.body.style.userSelect;
    const previousCursor = document.body.style.cursor;
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";

    const move = (pointer: PointerEvent) => resize(startWidth + pointer.clientX - startX);
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      document.body.style.userSelect = previousSelect;
      document.body.style.cursor = previousCursor;
      setDragging(false);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    // The pointer can leave the window mid-drag; cancel has to land the same way.
    window.addEventListener("pointercancel", end);
  };

  /* --- drag to reorder, and to re-home ---
     Pointer events rather than HTML5 drag-and-drop: the same shape the canvas
     uses for its own reordering, and the only one that gives a usable drop
     indicator. Anything may be reordered among its own siblings. Only a bullet
     may leave the row it hangs under, because only a bullet has somewhere else
     it could honestly belong — a role cannot become a project, and a section
     cannot go inside anything. */
  const [drag, setDrag] = useState<Drag | null>(null);
  const [drop, setDrop] = useState<Drop | null>(null);

  /** Where dropping `source` on row `key` would land it, or null if nowhere. */
  const landing = useCallback(
    (source: Drag, key: string, after: boolean): Drop | null => {
      const row = places.get(key);
      if (!row || key === source.key) return null;
      if (row.group === source.group) return { key, after, into: false };
      if (source.selection.kind !== "point") return null;

      // A bullet aimed anywhere outside its own parent is asking to change
      // parent. Whether it was dropped on a role itself or among that role's
      // bullets, the answer is the same parent, so both resolve to the parent
      // row: there is no before/after to promise against a parent.
      const parentKey = isBulletParent(row.selection)
        ? key
        : row.selection.kind === "point"
          ? row.group
          : null;
      if (!parentKey || parentKey === source.group) return null;
      const parent = places.get(parentKey);
      if (!parent || !isBulletParent(parent.selection)) return null;
      return { key: parentKey, after: false, into: true };
    },
    [places],
  );

  const beginDrag = (node: ContentNode, group: string, event: React.PointerEvent) => {
    if (event.button !== 0 || !node.selection) return;
    const source: Drag = { key: node.key, group, selection: node.selection };
    const startY = event.clientY;
    let active = false;
    let target: Drop | null = null;

    const move = (pointer: PointerEvent) => {
      // A few pixels of slack, so a click to select is never read as a drag.
      if (!active && Math.abs(pointer.clientY - startY) < 4) return;
      if (!active) {
        active = true;
        setDrag(source);
        document.body.style.userSelect = "none";
      }
      const row = document
        .elementFromPoint(pointer.clientX, pointer.clientY)
        ?.closest<HTMLElement>("[data-content-row]");
      const key = row?.dataset.contentRow;
      if (!row || !key) {
        target = null;
        setDrop(null);
        return;
      }
      const rect = row.getBoundingClientRect();
      target = landing(source, key, pointer.clientY > rect.top + rect.height / 2);
      setDrop(target);
    };

    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      document.body.style.userSelect = "";
      const landed = target;
      setDrag(null);
      setDrop(null);
      if (!active || !landed) return;
      const destination = places.get(landed.key)?.selection;
      if (!destination) return;
      if (landed.into) actions.onDropInto(source.selection, destination);
      else actions.onDrop(source.selection, destination, landed.after);
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  const onHandleKeyDown = (event: React.KeyboardEvent) => {
    const step = event.shiftKey ? NUDGE_COARSE : NUDGE;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      resize(width - step);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      resize(width + step);
    } else if (event.key === "Home") {
      event.preventDefault();
      resize(MIN_WIDTH);
    } else if (event.key === "End") {
      event.preventDefault();
      resize(ceiling);
    }
  };

  return (
    <aside
      aria-label="Content"
      style={{ width }}
      className={cn(
        "no-print relative flex shrink-0 flex-col border-r border-n92 bg-n100",
        // A transition here would fight the pointer, one frame behind it.
        dragging ? null : "transition-[width] duration-[220ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
      )}
    >
      <header className={cn(PANEL_HEADER, "gap-1 pl-2.5 pr-1.5")}>
        <h2 className="flex-1 text-[12px] font-medium text-content">Content</h2>
        <AddMenu addable={addable} />
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {nodes.length ? (
          nodes.map((node) => (
            <Row
              key={node.key}
              node={node}
              depth={0}
              group="root"
              selection={selection}
              actions={actions}
              drag={drag}
              drop={drop}
              onDragStart={beginDrag}
              onSelect={onSelect}
            />
          ))
        ) : (
          <p className="px-2.5 py-3 text-[11px] leading-relaxed text-n35">
            Nothing here yet. Add evidence to your vault and it will appear.
          </p>
        )}
      </div>

      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize content panel"
        aria-valuenow={width}
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={ceiling}
        tabIndex={0}
        onPointerDown={beginResize}
        onDoubleClick={() => resize(DEFAULT_WIDTH)}
        onKeyDown={onHandleKeyDown}
        title="Drag to resize · double-click to reset"
        className="group absolute inset-y-0 -right-[3px] z-20 w-[7px] cursor-col-resize outline-none"
      >
        {/* Sits on the border itself, so what lights up is the seam between
            the panel and the canvas rather than a bar beside it. */}
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-brand transition-opacity",
            dragging
              ? "opacity-100"
              : "opacity-0 group-hover:opacity-50 group-focus-visible:opacity-100",
          )}
        />
      </div>
    </aside>
  );
}

/** True when `selection` names exactly this row. */
const isSelected = (node: ContentNode, selection: Selection | null) => {
  if (!node.selection || !selection) return false;
  if (node.selection.kind !== selection.kind) return false;
  if (node.selection.kind === "section" && selection.kind === "section") {
    return node.selection.key === selection.key;
  }
  return "id" in node.selection && "id" in selection && node.selection.id === selection.id;
};

function Row({
  node,
  depth,
  group,
  selection,
  actions,
  drag,
  drop,
  onDragStart,
  onSelect,
}: {
  node: ContentNode;
  depth: number;
  /** The key of the row this one hangs under; siblings share it. */
  group: string;
  selection: Selection | null;
  actions: ContentActions;
  drag: Drag | null;
  drop: Drop | null;
  onDragStart: (node: ContentNode, group: string, event: React.PointerEvent) => void;
  onSelect: (selection: Selection | null) => void;
}) {
  const selected = isSelected(node, selection);
  const draggable = Boolean(node.selection) && node.movable !== false;
  const dragging = drag?.key === node.key;
  const showDrop = drop?.key === node.key;

  return (
    // A section and everything in it is one band, ruled off from the next.
    // Nothing here folds away: the whole point of the panel is to see the
    // shape of the document at a glance, and a closed section hides shape.
    <div className={cn(depth === 0 && "border-b border-n92 py-1 last:border-b-0")}>
      <div
        data-content-row={node.key}
        onPointerDown={(event) => {
          if (!draggable) return;
          if ((event.target as HTMLElement).closest("[data-no-drag]")) return;
          onDragStart(node, group, event);
        }}
        className={cn(
          "group/row relative flex h-7 items-center gap-0.5 pr-1.5",
          selected ? "bg-sel" : "hover:bg-n95",
          draggable && "cursor-grab active:cursor-grabbing",
          dragging && "opacity-40",
        )}
        // Just enough of a step to group a role with its bullets. Weight and
        // colour do most of the work, so this only has to hint — a full
        // staircase would spend width a narrow panel does not have.
        style={{ paddingLeft: 8 + depth * 10 }}
      >
        {/* A line says "between these two". A parent has no between, so a
            re-homing drop lights the whole row it is joining instead. */}
        {showDrop ? (
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute z-10",
              drop.into
                ? "inset-0 rounded-[5px] bg-brand/10 ring-2 ring-inset ring-brand/45"
                : cn("inset-x-0 h-[2px] bg-brand", drop.after ? "bottom-0" : "top-0"),
            )}
          />
        ) : null}
        <button
          type="button"
          onClick={() => onSelect(node.selection ?? null)}
          aria-current={selected ? "true" : undefined}
          // The visible label is truncated to the panel width, so it cannot be
          // relied on to name the row.
          aria-label={`Select ${node.title}`}
          className="flex min-w-0 flex-1 items-center gap-1.5 rounded-[5px] px-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {/* Without indentation, weight and colour are the only things left
              to say what belongs to what: a section is heaviest, a bullet is
              lightest, and the thing it belongs to sits between them. */}
          <span
            className={cn(
              "truncate text-[11px]",
              depth === 0 && "font-medium",
              node.selection?.kind === "point" ? "text-n35" : "text-content",
            )}
          >
            {node.title}
          </span>
          {node.meta ? <span className="shrink-0 truncate text-[9.5px] text-n35">{node.meta}</span> : null}
        </button>

        {node.selection ? <RowMenu node={node} selection={node.selection} actions={actions} /> : null}
      </div>

      {node.children?.map((child) => (
        <Row
          key={child.key}
          node={child}
          depth={depth + 1}
          group={node.key}
          selection={selection}
          actions={actions}
          drag={drag}
          drop={drop}
          onDragStart={onDragStart}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

/**
 * Move, duplicate and remove.
 *
 * These used to be grips and a right-click on the canvas. They belong here
 * now, but they are not what the eye is scanning this list for, so they stay
 * out of the way until the row is hovered or something in it has focus.
 */
function RowMenu({
  node,
  selection,
  actions,
}: {
  node: ContentNode;
  selection: Selection;
  actions: ContentActions;
}) {
  const entries = [
    ...(node.movable === false ? [] : [
      { key: "up", label: "Move up", Icon: ArrowUp, run: () => actions.onMove(selection, -1) },
      { key: "down", label: "Move down", Icon: ArrowDown, run: () => actions.onMove(selection, 1) },
    ]),
    ...(node.duplicable ? [{ key: "duplicate", label: "Duplicate", Icon: Copy, run: () => actions.onDuplicate(selection) }] : []),
    ...(node.removable ? [{ key: "remove", label: "Remove", Icon: Trash2, run: () => actions.onRemove(selection), danger: true }] : []),
  ];
  if (!entries.length) return null;

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={`Manage ${node.title}`}
          className="grid size-5 shrink-0 place-items-center rounded-[4px] text-n35 opacity-0 outline-none transition-opacity hover:bg-white/70 hover:text-content focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand group-hover/row:opacity-100 group-focus-within/row:opacity-100 data-[state=open]:opacity-100"
        >
          <MoreHorizontal className="size-3.5" aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className="z-[80] w-36 rounded-[8px] border border-n92 bg-white p-1 shadow-[0_10px_28px_rgb(13_17_27/0.14)] outline-none"
        >
          {entries.map((entry) => (
            <DropdownMenu.Item
              key={entry.key}
              onSelect={entry.run}
              className={cn(
                "flex h-8 cursor-default items-center gap-2 rounded-[6px] px-2 text-[10.5px] outline-none hover:bg-n95 focus:bg-n95",
                "danger" in entry ? "text-red-600" : "text-content",
              )}
            >
              <entry.Icon className="size-3.5 shrink-0 text-current" aria-hidden="true" />
              {entry.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function AddMenu({ addable }: { addable: AddableSection[] }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label="Add a section"
          title="Add a section"
          disabled={!addable.length}
          className="grid size-6 place-items-center rounded-[5px] text-n35 outline-none transition-colors hover:bg-n95 hover:text-content focus-visible:ring-2 focus-visible:ring-brand/45 disabled:pointer-events-none disabled:opacity-35"
        >
          <Plus className="size-3.5" aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className="z-[80] w-44 rounded-[8px] border border-n92 bg-white p-1 shadow-[0_10px_28px_rgb(13_17_27/0.14)] outline-none"
        >
          {addable.map((entry) => (
            <DropdownMenu.Item
              key={entry.key}
              onSelect={entry.onAdd}
              className="flex h-8 cursor-default items-center rounded-[6px] px-2 text-[10.5px] text-content outline-none hover:bg-n95 focus:bg-n95"
            >
              {entry.title}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
