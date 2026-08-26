"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Copy, Eye, EyeOff, GripVertical, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { PANEL_HEADER, TextArea, TextBox } from "./editor-ui";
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

export type ContentEditorField = {
  id: string;
  label: string;
  value: string;
  multiline?: boolean;
  selection?: Selection;
  onSave: (value: string) => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  /** Human name for deleting a multi-row item such as a profile link. */
  deleteLabel?: string;
  onMove?: (direction: -1 | 1) => void;
  /** Resume-local id used for hide/show; one link can span more than one field. */
  visibilityId?: string;
  /** An item-level handle rendered immediately before the input. */
  dragId?: string;
  /** The item this row accepts as a drop target (for multi-row items such as links). */
  dragTargetId?: string;
  dragTitle?: string;
  /** Reserve the handle column when a sibling row owns the actual drag handle. */
  gripSpacer?: boolean;
  onMoveTo?: (targetId: string, after: boolean) => void;
  dividerBefore?: boolean;
  canHide?: boolean;
};

export type ContentEditorRecord = {
  id: string;
  title: string;
  selection?: Selection;
  fields: ContentEditorField[];
  onDuplicate?: () => void;
  onDelete?: () => void;
  onMove?: (direction: -1 | 1) => void;
  /** Move this record after another record in this tab. */
  onMoveTo?: (targetId: string, after: boolean) => void;
  canHide?: boolean;
  onAdd?: () => void;
  addLabel?: string;
};

export type ContentEditorSection = {
  key: string;
  title?: string;
  hidden?: boolean;
  onToggleHidden?: () => void;
  onRename?: (title: string) => void;
  fields?: ContentEditorField[];
  records?: ContentEditorRecord[];
  addLabel?: string;
  onAdd?: () => void;
  onMove?: (direction: -1 | 1) => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
};

export function ContentPanel({
  nodes,
  selection,
  addable,
  actions,
  onSelect,
  editorSections,
  hiddenItemIds,
  onToggleHiddenItem,
  onAddCustomSection,
  selectionPulse = 0,
}: {
  nodes: ContentNode[];
  selection: Selection | null;
  addable: AddableSection[];
  actions: ContentActions;
  onSelect: (selection: Selection | null) => void;
  editorSections: ContentEditorSection[];
  hiddenItemIds: string[];
  onToggleHiddenItem: (id: string) => void;
  onAddCustomSection: () => void;
  /** Incremented when selection originates on the canvas. */
  selectionPulse?: number;
}) {
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [ceiling, setCeiling] = useState(MAX_WIDTH);
  const [dragging, setDragging] = useState(false);
  const [activeKey, setActiveKey] = useState(() => nodes[0]?.key ?? "");
  const tabRailRef = useRef<HTMLDivElement>(null);
  const scrollHostRef = useRef<HTMLDivElement>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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

  /* A click on the canvas is a navigation request just as much as a click in
     this panel is. Derive the tab from the selected leaf so it always tracks
     canvas selection without a second state update or a render loop. */
  const selectedTabKey = useMemo(() => {
    const contains = (node: ContentNode): boolean =>
      isSelected(node, selection) || Boolean(node.children?.some(contains));
    const textSection = selection?.kind === "text"
      ? selection.id === "name" || selection.id === "headline"
        ? "profile"
        : selection.id.startsWith("heading:")
          ? selection.id.slice(8)
        : selection.id === "summary"
          ? "summary"
          : selection.id.startsWith("role:") || selection.id.startsWith("achievement:")
            ? "experience"
            : selection.id.startsWith("project:")
              ? "projects"
              : selection.id.startsWith("education:")
                ? "education"
                : selection.id.startsWith("skillName:")
                  ? "skills"
                  : selection.id.startsWith("custom:")
                    ? selection.id.split(":").slice(0, 2).join(":")
                  : null
      : null;
    return nodes.find(contains)?.key
      ?? textSection
      ?? (selection?.kind === "profileLink"
        ? "profile"
        : selection?.kind === "profileContact" ? "profile" : null);
  }, [nodes, selection]);
  const activeNode = nodes.find((node) => node.key === selectedTabKey)
    ?? nodes.find((node) => node.key === activeKey)
    ?? nodes[0]
    ?? null;
  const activeTabKey = activeNode?.key;
  const activeEditor = editorSections.find((section) => section.key === activeTabKey);

  useEffect(() => {
    if (!selectedTabKey) return;
    // Remember canvas-driven tab changes so deleting the selected item does
    // not fall back to the first tab when its selection is cleared.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- synchronizes remembered navigation after an external canvas selection
    setActiveKey(selectedTabKey);
  }, [selectedTabKey]);

  useEffect(() => {
    if (!activeTabKey) return;
    tabRailRef.current
      ?.querySelector<HTMLElement>(`[data-content-tab="${CSS.escape(activeTabKey)}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
  }, [activeTabKey]);

  useEffect(() => {
    if (!selectionPulse) return;
    const frame = requestAnimationFrame(() => {
      const selectedItems = scrollHostRef.current
        ? [...scrollHostRef.current.querySelectorAll<HTMLElement>('[data-content-selected="true"]')]
        : [];
      // If both a container and one of its children describe the same
      // selection, pulse only the deepest item. This keeps the feedback to one
      // calm surface instead of stacking blue backgrounds.
      const contentTarget = selectedItems.find((item) => !item.querySelector('[data-content-selected="true"]'))
        ?? selectedItems.at(-1);
      const target = contentTarget
        ?? tabRailRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
      if (!target) return;
      for (const root of [scrollHostRef.current, tabRailRef.current]) {
        root?.querySelectorAll<HTMLElement>('[data-selection-flash="true"]')
          .forEach((item) => delete item.dataset.selectionFlash);
      }
      // Canvas selection should update the panel state without moving the
      // user's reading position. The active tab and selection flash are
      // enough feedback; auto-scrolling on every canvas click feels like the
      // panel is fighting the user.
      // Tabs communicate selection persistently through aria-selected and
      // bg-sel. Pulsing a fallback tab creates a second, stale active state.
      if (!contentTarget) return;
      target.dataset.selectionFlash = "true";
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => {
        delete target.dataset.selectionFlash;
        flashTimerRef.current = null;
      }, 1000);
    });
    return () => cancelAnimationFrame(frame);
  }, [selectionPulse, activeTabKey]);

  useEffect(() => () => {
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
  }, []);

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
        <AddMenu addable={addable} onAddCustomSection={onAddCustomSection} />
      </header>

      <div
        ref={tabRailRef}
        role="tablist"
        aria-label="Resume sections"
        className="no-scrollbar flex shrink-0 gap-1 overflow-x-auto border-b border-n92 px-2.5 py-1.5"
      >
        {nodes.map((node) => {
          const active = node.key === activeNode?.key;
          return (
            <div
              key={node.key}
              className={cn(
                "group/tab flex h-6 shrink-0 items-center rounded-[5px] transition-colors",
                active ? "bg-sel text-content" : "text-n35 hover:bg-n95 hover:text-content",
              )}
            >
              <button
                type="button"
                role="tab"
                data-content-tab={node.key}
                aria-selected={active}
                onClick={() => {
                  setActiveKey(node.key);
                  onSelect(node.selection ?? null);
                }}
                className="flex h-6 min-w-0 items-center rounded-[5px] px-2 text-[10.5px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-brand/45"
                title={node.title}
              >
                <span className="block max-w-28 truncate">{node.title}</span>
              </button>
            </div>
          );
        })}
      </div>

      <div ref={scrollHostRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {activeEditor ? (
          <ContentEditor section={activeEditor} selection={selection} onActivate={() => { if (activeTabKey) setActiveKey(activeTabKey); }} onSelect={(next) => { if (activeTabKey) setActiveKey(activeTabKey); onSelect(next); }} hiddenItems={hiddenItemIds} onToggleHidden={onToggleHiddenItem} />
        ) : activeNode ? (
          <div className="py-1">
            <Row
              node={activeNode}
              depth={0}
              group="root"
              selection={selection}
              actions={actions}
              drag={drag}
              drop={drop}
              onDragStart={beginDrag}
              onSelect={onSelect}
            />
          </div>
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

function ContentEditor({
  section,
  selection,
  onActivate,
  onSelect,
  hiddenItems,
  onToggleHidden,
}: {
  section: ContentEditorSection;
  selection: Selection | null;
  onActivate: () => void;
  onSelect: (selection: Selection | null) => void;
  hiddenItems: string[];
  onToggleHidden: (id: string) => void;
}) {
  const [collapsedRecords, setCollapsedRecords] = useState<string[]>([]);
  const [draggedRecord, setDraggedRecord] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; after: boolean } | null>(null);
  const [draggedField, setDraggedField] = useState<string | null>(null);
  const [fieldDropTarget, setFieldDropTarget] = useState<{ id: string; fieldId: string; after: boolean } | null>(null);
  const allFields = [...(section.fields ?? []), ...(section.records?.flatMap((record) => record.fields) ?? [])];
  const startFieldDrag = (field: ContentEditorField, event: React.DragEvent<HTMLButtonElement>) => {
    if (!field.dragId) return;
    setDraggedField(field.dragId);
    setFieldDropTarget(null);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", field.dragId);
    const thumbnail = document.createElement("div");
    thumbnail.className = "pointer-events-none fixed -left-[9999px] top-0 rounded-[6px] border border-brand/30 bg-white px-2.5 py-1.5 text-[11px] font-medium text-content shadow-[0_8px_20px_rgb(13_17_27/0.16)]";
    thumbnail.textContent = field.dragTitle ?? field.value;
    document.body.appendChild(thumbnail);
    event.dataTransfer.setDragImage(thumbnail, 18, 14);
    requestAnimationFrame(() => thumbnail.remove());
  };
  const updateFieldDropTarget = (item: ContentEditorField, event: React.DragEvent<HTMLDivElement>) => {
    const targetId = item.dragTargetId ?? item.dragId;
    if (!draggedField || !targetId || draggedField === targetId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    const bounds = event.currentTarget.getBoundingClientRect();
    setFieldDropTarget({ id: targetId, fieldId: item.id, after: event.clientY > bounds.top + bounds.height / 2 });
  };
  const dropField = (item: ContentEditorField, event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const source = allFields.find((field) => field.dragId === draggedField);
    const targetId = item.dragTargetId ?? item.dragId;
    const after = fieldDropTarget && fieldDropTarget.id === targetId ? fieldDropTarget.after : false;
    if (source && targetId) source.onMoveTo?.(targetId, after);
    setDraggedField(null);
    setFieldDropTarget(null);
  };
  return (
    <div
      data-content-selected={
        (selection?.kind === "section" && selection.key === section.key) ||
        (selection?.kind === "profile" && section.key === "profile") ||
        (selection?.kind === "custom" && section.key === `custom:${selection.id}`) ||
        (selection?.kind === "text" && selection.id === `heading:${section.key}`)
          ? "true"
          : undefined
      }
      className="px-3 pb-4"
      onPointerDownCapture={onActivate}
    >
      {section.title || section.onAdd || section.onDelete ? <div className="group sticky top-0 z-10 -mx-3 mb-2 flex min-w-0 items-center gap-1 border-b border-n92 bg-white px-3 py-2">
        {section.onRename ? <TextBox key={section.title} defaultValue={section.title} aria-label="Section title" className="h-7 min-w-0 flex-1 border-transparent bg-transparent px-1 text-[12px] font-medium hover:border-n92 focus:border-n92" onBlur={(event) => { if (event.target.value !== section.title) section.onRename?.(event.target.value); }} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} /> : <h3 className="min-w-0 flex-1 truncate text-[12px] font-medium text-content">{section.title}</h3>}
        {section.onAdd ? <button type="button" onClick={section.onAdd} className="inline-flex h-7 shrink-0 items-center gap-1 rounded-[5px] px-1.5 text-[10.5px] font-medium text-n35 hover:bg-n95 hover:text-content"><Plus className="size-3.5" />{section.addLabel ?? "Add"}</button> : null}
        {section.onToggleHidden ? <FormAction label={section.hidden ? "Show section" : "Hide section"} onClick={section.onToggleHidden}>{section.hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</FormAction> : null}
        {section.onMove || section.onDuplicate || section.onDelete ? <div className="flex w-[102px] shrink-0 justify-end gap-0.5">
          {section.onMove ? <><FormAction label="Move section up" onClick={() => section.onMove?.(-1)}><ArrowUp className="size-3.5" /></FormAction><FormAction label="Move section down" onClick={() => section.onMove?.(1)}><ArrowDown className="size-3.5" /></FormAction></> : null}
          {section.onDuplicate ? <FormAction label="Duplicate section" onClick={section.onDuplicate}><Copy className="size-3.5" /></FormAction> : null}
          {section.onDelete ? <FormAction label="Delete section" danger onClick={section.onDelete}><Trash2 className="size-3.5" /></FormAction> : null}
        </div> : null}
      </div> : null}
      {section.fields?.filter((field) => !(field.gripSpacer && hiddenItems.includes(field.visibilityId ?? field.id))).map((field) => (
        <ContentField key={field.id} field={field} selected={Boolean(field.selection && isSelected({ key: field.id, title: field.label, selection: field.selection }, selection))} hidden={hiddenItems.includes(field.visibilityId ?? field.id)} onSelect={onSelect} onToggleHidden={() => onToggleHidden(field.visibilityId ?? field.id)} onDragStart={startFieldDrag} onDragOver={updateFieldDropTarget} onDrop={dropField} onDragEnd={() => { setDraggedField(null); setFieldDropTarget(null); }} dropTarget={fieldDropTarget} />
      ))}
      {section.records?.map((record, index) => (
        <section key={record.id} data-content-selected={record.selection && isSelected({ key: record.id, title: record.title, selection: record.selection }, selection) ? "true" : undefined} onDragOver={(event) => { if (!draggedRecord || draggedRecord === record.id) return; event.preventDefault(); event.dataTransfer.dropEffect = "move"; const bounds = event.currentTarget.getBoundingClientRect(); setDropTarget({ id: record.id, after: event.clientY > bounds.top + bounds.height / 2 }); }} onDrop={(event) => { event.preventDefault(); const source = section.records?.find((item) => item.id === draggedRecord); const after = dropTarget?.id === record.id ? dropTarget.after : false; if (source && source.id !== record.id) source.onMoveTo?.(record.id, after); setDraggedRecord(null); setDropTarget(null); }} className={cn("relative -mx-3 px-3 py-3 transition-colors data-[selection-flash=true]:bg-brand/15", index > 0 && "border-t border-n92", draggedRecord === record.id && "opacity-45")}>
          {dropTarget?.id === record.id ? <span aria-hidden="true" className={cn("pointer-events-none absolute inset-x-0 z-10 h-0.5 rounded-full bg-brand shadow-[0_0_0_1px_rgb(255_255_255/0.9)]", dropTarget.after ? "-bottom-px" : "-top-px")} /> : null}
          {hiddenItems.includes(record.id) ? <button type="button" onClick={() => onToggleHidden(record.id)} className="flex h-8 w-full items-center gap-2 rounded-[5px] px-1.5 text-left text-[11px] text-n35 hover:bg-n95 hover:text-content"><EyeOff className="size-3.5" /><span className="font-medium">Hidden</span><span className="min-w-0 flex-1 truncate">{record.title}</span><span>Show</span></button> : <>
            <div className="group mb-1.5 flex min-w-0 items-center gap-1">
              <button type="button" onClick={() => onSelect(record.selection ?? null)} className="min-w-0 flex-1 truncate text-left text-[12px] font-medium text-content outline-none focus-visible:ring-2 focus-visible:ring-brand/45">{record.title}</button>
              <div className="flex w-[102px] shrink-0 items-center justify-end gap-0.5">
                {record.onMoveTo ? <button type="button" draggable onDragStart={(event) => { setDraggedRecord(record.id); setDropTarget(null); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", record.id); const thumbnail = document.createElement("div"); thumbnail.className = "pointer-events-none fixed -left-[9999px] top-0 rounded-[6px] border border-brand/30 bg-white px-2.5 py-1.5 text-[11px] font-medium text-content shadow-[0_8px_20px_rgb(13_17_27/0.16)]"; thumbnail.textContent = record.title; document.body.appendChild(thumbnail); event.dataTransfer.setDragImage(thumbnail, 18, 14); requestAnimationFrame(() => thumbnail.remove()); }} onDragEnd={() => { setDraggedRecord(null); setDropTarget(null); }} aria-label="Drag to reorder" title="Drag to reorder" className="grid size-6 place-items-center rounded-[5px] text-n35 opacity-0 transition-[opacity,color,background-color] hover:bg-n95 hover:text-content group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand/45"><GripVertical className="size-3.5" /></button> : null}
                {record.canHide ? <FormAction label="Hide record" onClick={() => onToggleHidden(record.id)}><Eye className="size-3.5" /></FormAction> : null}
                <FormAction label={collapsedRecords.includes(record.id) ? "Expand record" : "Collapse record"} onClick={() => setCollapsedRecords((items) => items.includes(record.id) ? items.filter((id) => id !== record.id) : [...items, record.id])}>{collapsedRecords.includes(record.id) ? <ChevronDown className="size-3.5" /> : <ChevronUp className="size-3.5" />}</FormAction>
                {record.onMove || record.onDuplicate || record.onDelete ? <OverflowActions items={[...(record.onMove ? [{ label: "Move record up", Icon: ArrowUp, run: () => record.onMove?.(-1) }, { label: "Move record down", Icon: ArrowDown, run: () => record.onMove?.(1) }] : []), ...(record.onDuplicate ? [{ label: "Duplicate record", Icon: Copy, run: record.onDuplicate }] : []), ...(record.onDelete ? [{ label: "Delete record", Icon: Trash2, run: record.onDelete, danger: true }] : [])]} /> : null}
              </div>
            </div>
            {!collapsedRecords.includes(record.id) ? <>{record.fields.map((field) => (
              <ContentField key={field.id} field={field} selected={Boolean(field.selection && isSelected({ key: field.id, title: field.label, selection: field.selection }, selection))} hidden={hiddenItems.includes(field.visibilityId ?? field.id)} onSelect={onSelect} onToggleHidden={() => onToggleHidden(field.visibilityId ?? field.id)} onDragStart={startFieldDrag} onDragOver={updateFieldDropTarget} onDrop={dropField} onDragEnd={() => { setDraggedField(null); setFieldDropTarget(null); }} dropTarget={fieldDropTarget} />
            ))}{record.onAdd ? <button type="button" onClick={record.onAdd} className="ml-[74px] mt-1 inline-flex h-7 items-center gap-1 rounded-[5px] px-1.5 text-[10.5px] font-medium text-n35 hover:bg-n95 hover:text-content"><Plus className="size-3.5" />Add {record.addLabel ?? "item"}</button> : null}</> : null}
          </>}
        </section>
      ))}
      {!section.fields?.length && !section.records?.length ? <p className="py-2 text-[11px] text-n35">Nothing in this section yet.</p> : null}
    </div>
  );
}

function ContentField({ field, selected, hidden, onSelect, onToggleHidden, onDragStart, onDragOver, onDrop, onDragEnd, dropTarget }: {
  field: ContentEditorField;
  selected: boolean;
  hidden: boolean;
  onSelect: (selection: Selection | null) => void;
  onToggleHidden: () => void;
  onDragStart?: (field: ContentEditorField, event: React.DragEvent<HTMLButtonElement>) => void;
  onDragOver?: (field: ContentEditorField, event: React.DragEvent<HTMLDivElement>) => void;
  onDrop?: (field: ContentEditorField, event: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd?: () => void;
  dropTarget?: { id: string; fieldId: string; after: boolean } | null;
}) {
  const commit = (value: string) => { if (value !== field.value) field.onSave(value); };
  const inputClass = "w-full";
  if (hidden) return <div className={cn("grid grid-cols-[72px_minmax(0,1fr)] items-center gap-2 py-1.5", field.dividerBefore && "mt-1 border-t border-n92 pt-2.5")}><span className="text-[10.5px] font-medium text-n35">{field.label}</span><button type="button" onClick={onToggleHidden} className="flex h-8 items-center gap-1.5 rounded-[5px] px-1.5 text-left text-[11px] text-n35 hover:bg-n95 hover:text-content"><EyeOff className="size-3.5" /><span className="font-medium">Hidden</span><span>Show</span></button></div>;
  return (
    <div data-content-selected={selected ? "true" : undefined} className={cn("group relative -mx-3 grid grid-cols-[72px_minmax(0,1fr)] items-start gap-2 px-3 py-1.5 transition-colors data-[selection-flash=true]:bg-brand/15", field.dividerBefore && "mt-1 border-t border-n92 pt-2.5")} onDragOver={(event) => onDragOver?.(field, event)} onDrop={(event) => onDrop?.(field, event)} onClick={() => field.selection && onSelect(field.selection)}>
      {dropTarget?.fieldId === field.id ? <span aria-hidden="true" className={cn("pointer-events-none absolute inset-x-0 z-10 h-0.5 rounded-full bg-brand", dropTarget.after ? "-bottom-px" : "-top-px")} /> : null}
      <span className="pt-1.5 text-[10.5px] font-medium text-n35">{field.label}</span>
      <div className="flex min-w-0 items-start gap-1">
      {field.dragId ? <button type="button" draggable onDragStart={(event) => onDragStart?.(field, event)} onDragEnd={onDragEnd} aria-label={`Drag ${field.dragTitle ?? field.label} to reorder`} title="Drag to reorder" className={cn("absolute left-16 grid size-6 place-items-center rounded-[5px] text-n35 opacity-0 transition-[opacity,color,background-color] hover:bg-n95 hover:text-content group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand/45", field.dividerBefore ? "top-[11.5px]" : "top-[7.5px]")}><GripVertical className="size-3.5" /></button> : null}
      {field.multiline ? (
        <TextArea key={`${field.id}:${field.value}`} defaultValue={field.value} rows={4} aria-label={field.label} className={inputClass}
          onBlur={(event) => commit(event.target.value)} />
      ) : (
        <TextBox key={`${field.id}:${field.value}`} defaultValue={field.value} aria-label={field.label} className={inputClass}
          onBlur={(event) => commit(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />
      )}
        <div className="flex w-[52px] shrink-0 items-center justify-end gap-0.5">
          {field.canHide ? <FormAction label="Hide field" onClick={onToggleHidden}><EyeOff className="size-3.5" /></FormAction> : null}
          {field.onMove || field.onDuplicate || field.onDelete ? <OverflowActions items={[
            ...(field.onMove ? [{ label: "Move field up", Icon: ArrowUp, run: () => field.onMove?.(-1) }, { label: "Move field down", Icon: ArrowDown, run: () => field.onMove?.(1) }] : []),
            ...(field.onDuplicate ? [{ label: "Duplicate field", Icon: Copy, run: field.onDuplicate }] : []),
            ...(field.onDelete ? [{ label: field.deleteLabel ?? "Delete field", Icon: Trash2, run: field.onDelete, danger: true }] : []),
          ]} /> : null}
        </div>
      </div>
    </div>
  );
}

function FormAction({ label, danger = false, onClick, children }: { label: string; danger?: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-label={label} title={label} onClick={(event) => { event.stopPropagation(); onClick(); }} className={cn("grid size-6 shrink-0 place-items-center rounded-[5px] text-n35 opacity-0 outline-none transition-[opacity,color,background-color] hover:bg-n95 hover:text-content group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand/45", danger && "hover:text-red-600")}>{children}</button>;
}

function OverflowActions({ items }: { items: { label: string; Icon: React.ComponentType<{ className?: string }>; run: () => void; danger?: boolean }[] }) {
  return <DropdownMenu.Root><DropdownMenu.Trigger asChild><button type="button" aria-label="More actions" title="More actions" className="grid size-6 shrink-0 place-items-center rounded-[5px] text-n35 opacity-0 transition-[opacity,color,background-color] hover:bg-n95 hover:text-content group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand/45"><MoreHorizontal className="size-3.5" /></button></DropdownMenu.Trigger><DropdownMenu.Portal><DropdownMenu.Content align="end" sideOffset={4} className="z-[80] w-40 rounded-[8px] border border-n92 bg-white p-1 shadow-[0_10px_28px_rgb(13_17_27/0.14)] outline-none">{items.map(({ label, Icon, run, danger }) => <DropdownMenu.Item key={label} onSelect={run} className={cn("flex h-8 cursor-default items-center gap-2 rounded-[6px] px-2 text-[10.5px] outline-none hover:bg-n95 focus:bg-n95", danger ? "text-red-600" : "text-content")}><Icon className="size-3.5" />{label}</DropdownMenu.Item>)}</DropdownMenu.Content></DropdownMenu.Portal></DropdownMenu.Root>;
}

/** True when `selection` names exactly this row. */
const isSelected = (node: ContentNode, selection: Selection | null) => {
  if (!node.selection || !selection) return false;
  if (
    node.selection.kind === "text" &&
    selection.kind === "point" &&
    node.selection.id === `achievement:${selection.id}:headline`
  ) {
    return true;
  }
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
        data-content-selected={selected ? "true" : undefined}
        onPointerDown={(event) => {
          if (!draggable) return;
          if ((event.target as HTMLElement).closest("[data-no-drag]")) return;
          onDragStart(node, group, event);
        }}
        className={cn(
          "group/row relative flex h-7 items-center gap-0.5 pr-1.5 transition-colors data-[selection-flash=true]:bg-brand/15",
          selected ? "font-medium" : "hover:bg-n95",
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

function AddMenu({ addable, onAddCustomSection }: { addable: AddableSection[]; onAddCustomSection: () => void }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label="Add a section"
          title="Add a section"
          disabled={!addable.length && !onAddCustomSection}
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
          {addable.length ? <div className="my-1 h-px bg-n92" /> : null}
          <DropdownMenu.Item onSelect={onAddCustomSection} className="flex h-8 cursor-default items-center gap-1.5 rounded-[6px] px-2 text-[10.5px] text-content outline-none hover:bg-n95 focus:bg-n95">
            <Plus className="size-3.5 text-n35" />Add custom section
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
