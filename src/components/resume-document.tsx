"use client";

import { createContext, Fragment, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { FileText, Image as ImageIcon, List, Plus } from "lucide-react";
import { cn, monthYear } from "@/lib/utils";
import { fontFamilyCss } from "@/lib/fonts";
import { BEHAVIORS } from "@/lib/engine/behaviors";
import { DOCUMENT_BASE_FONT_SIZE, DEFAULT_TEMPLATES, RESUME_TYPE_SCALE_REFERENCE, resolveDocTemplate, sectionTemplate, type Templates } from "@/lib/templates";
import {
  canvasElement,
  placeCaretFromPoint,
  resolveClick,
  resolveDoubleClick,
} from "@/components/editor/canvas-selection";
import type { Fragment as PageFragment, PlacedUnit } from "@/lib/engine/paginate";
import type { BlockGeometry, CanvasCustomBlock, ComposedBullet, ComposedResume, SectionKey } from "@/lib/types";
import { applyTextMark, rebaseTextMarks, textMarkActive, textSegments, type TextMarkKind } from "@/lib/rich-text";

/**
 * One document, two layers, now on a canvas.
 *
 * The DOM is a single semantic resume, and it reads the same on screen as it
 * does on paper — there is nothing to expand and nothing hidden behind a
 * control. When a `canvas` API is supplied the blocks become selectable,
 * editable and selectable within the fixed flow. Reordering stays deliberate
 * through the keyboard and toolbar rather than direct canvas dragging.
 */

export type { BlockGeometry } from "@/lib/types";

export type CanvasTextSelection = { id: string; start: number; end: number; textLength: number };

/* ==========================================================================
   Page flow

   A resume is one continuous document that happens to be shown on sheets of
   paper. The engine in `@/lib/engine/paginate` decides where the sheets break;
   this context is how that decision reaches the blocks. Each rendered page
   gets the same document and a different slice of it, which is why every page
   is guaranteed to carry the template's full styling — background, band,
   fonts, spacing — rather than only the first one.

   With no context the document renders whole, which is what the published
   share page, the marketing preview and the measurement pass all want.
   ========================================================================== */

type PageSlice = {
  /** Ids allowed on this page. */
  visible: Set<string>;
  /** Which piece of a split block this page carries. */
  fragments: Map<string, PageFragment>;
  /** Visual text lines carried by a split wrapped canvas item. */
  lines: Map<string, { start: number; end: number; total: number; lineHeight: number }>;
};

const PageSliceContext = createContext<PageSlice | null>(null);

/** Collapse a page's placed units into the flat lookups the blocks need. */
export function pageSlice(units: PlacedUnit[]): PageSlice {
  const visible = new Set<string>();
  const fragments = new Map<string, PageFragment>();
  const lines = new Map<string, { start: number; end: number; total: number; lineHeight: number }>();
  const walk = (list: PlacedUnit[]) => {
    for (const unit of list) {
      visible.add(unit.id);
      fragments.set(unit.id, unit.fragment);
      const placedLines = unit.children
        ?.map((child) => {
          const match = child.id.match(/^__flow-line:.*:(\d+):(\d+):([\d.]+)$/);
          return match
            ? { index: Number(match[1]), total: Number(match[2]), lineHeight: Number(match[3]) }
            : null;
        })
        .filter((line): line is NonNullable<typeof line> => line !== null);
      if (placedLines?.length) {
        lines.set(unit.id, {
          start: Math.min(...placedLines.map((line) => line.index)),
          end: Math.max(...placedLines.map((line) => line.index)) + 1,
          total: placedLines[0].total,
          lineHeight: placedLines[0].lineHeight,
        });
      }
      if (unit.children) walk(unit.children);
    }
  };
  walk(units);
  return { visible, fragments, lines };
}

/**
 * How a block should draw given the page it landed on: `null` means it is not
 * on this page at all. `continued` blocks drop their leading spacing and their
 * heading, so a role carried over does not reintroduce itself.
 */
function useFragment(id: string) {
  const slice = useContext(PageSliceContext);
  if (!slice) return { render: true, fragment: undefined as PageFragment | undefined, lines: undefined };
  if (!slice.visible.has(id)) return { render: false, fragment: undefined, lines: undefined };
  return { render: true, fragment: slice.fragments.get(id), lines: slice.lines.get(id) };
}

export type CanvasApi = {
  /**
   * Words are written where they are read, so text is edited in place on the
   * canvas. Layout is not: structure, order and geometry are managed in the
   * panels, which is what keeps a designed template in shape. This flag draws
   * that line — it hides every handle, grip and insertion point without
   * touching the text.
   */
  layoutLocked?: boolean;
  /**
   * Which tool the reader is holding. Select points at things; Text writes
   * into them. Keeping them apart is what stops a click meant to choose a
   * bullet from dropping a caret into it.
   */
  tool?: "select" | "text";
  selected: string | null;
  selectedIds?: string[];
  textSelection?: CanvasTextSelection | null;
  onSelect: (id: string | null) => void;
  onToggleSelect?: (id: string) => void;
  onTextSelection?: (selection: CanvasTextSelection | null) => void;
  geometry: Record<string, BlockGeometry>;
  /** Optimistic values shared by inline and inspector editors until source refresh. */
  textValues?: Record<string, string>;
  onDraftText?: (id: string, value: string) => void;
  onGeometry: (id: string, g: BlockGeometry) => void;
  onReorder: (id: string, dir: -1 | 1) => void;
  onMove: (sourceId: string, targetId: string, after: boolean) => void;
  onMoveMany?: (sourceIds: string[], targetId: string, after: boolean) => void;
  onEditField: (field: "full_name" | "headline" | "summary", value: string) => void;
  onEditContact: (field: "location" | "email" | "phone" | "website", value: string) => void;
  onEditLinkLabel: (id: string, value: string) => void;
  onEditText: (id: string, value: string) => void;
  onDuplicate?: (sourceId: string, targetId: string) => void;
  onDelete?: (id: string) => void;
  onInsert?: (afterId: string, block: CanvasCustomBlock) => void;
  onEditCustom?: (id: string, patch: Partial<CanvasCustomBlock>) => void;
  /** Block ids in visual order, for arrow-key navigation. */
  order: string[];
};

/**
 * A block's own spacing renders inside its box, so a block split across two
 * pages would otherwise draw its top padding twice. Only the piece that starts
 * the block pays for the leading space, and only the piece that ends it pays
 * for the trailing space — which is also the contract the paginator assumes.
 */
function fragmentSpacing(
  spacing: { before: number; after: number },
  fragment?: PageFragment,
) {
  if (!fragment || fragment === "only") return spacing;
  return {
    before: fragment === "first" ? spacing.before : 0,
    after: fragment === "last" ? spacing.after : 0,
  };
}

/**
 * Does `id` name what the editor has selected?
 *
 * A bullet appears in the DOM under the parent it is being read in —
 * `point:<id>:role:<x>` — because the same evidence can be reached by more
 * than one path. The panels select it by the bullet alone, so an exact match
 * would never fire and picking a bullet in the Content panel would highlight
 * nothing on the page.
 */
const namesSelection = (id: string, selected: string | null, selectedIds?: string[]) => {
  const matches = (candidate: string) => candidate === id || id.startsWith(`${candidate}:`);
  return selectedIds ? selectedIds.some(matches) : selected !== null && matches(selected);
};

const DEFAULT_GEOMETRY: BlockGeometry = {
  width: 100,
  spaceAfter: 0,
  spaceBefore: 0,
  spacingMode: "both",
  alignment: "left",
};

function InsertionPoint({ afterId, canvas }: { afterId: string; canvas?: CanvasApi }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<CanvasCustomBlock["kind"]>("text");
  const [value, setValue] = useState("");
  if (!canvas?.onInsert || canvas.layoutLocked) return null;
  const isBulletDestination = afterId.startsWith("point:");
  const isCustomDestination = afterId.startsWith("custom:");
  const isSectionStart = afterId.endsWith(":start");
  const isItemDestination = /^(role|project|education):/.test(afterId);
  const sectionNames: Record<string, string> = {
    profile: "Profile",
    summary: "Summary",
    experience: "Experience",
    projects: "Selected work",
    skills: "Skills",
    education: "Education",
  };
  const destination = isBulletDestination
    ? "after this bullet"
    : isCustomDestination
      ? "after this custom block"
      : isSectionStart
        ? `at the start of ${sectionNames[afterId.slice(0, -6)] ?? "this section"}`
        : isItemDestination
          ? `after this ${afterId.split(":", 1)[0]} item`
      : `below ${sectionNames[afterId] ?? "this section"}`;
  const choices = isBulletDestination
    ? [
        { id: "list" as const, label: "New bullet", Icon: List },
        { id: "text" as const, label: "Supporting text", Icon: FileText },
      ]
    : isItemDestination || isSectionStart
      ? [
          { id: "text" as const, label: "Supporting text", Icon: FileText },
          { id: "list" as const, label: "Bullet list", Icon: List },
        ]
      : [
        ...(!isCustomDestination ? [{ id: "section" as const, label: "New section", Icon: FileText }] : []),
        { id: "text" as const, label: isCustomDestination ? "Text" : "Text section", Icon: FileText },
        { id: "list" as const, label: "Bullet list", Icon: List },
        { id: "image" as const, label: "Image", Icon: ImageIcon },
      ];
  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (next) {
      setKind(isBulletDestination ? "list" : "text");
      setValue("");
    }
  };
  const create = () => {
    const id = crypto.randomUUID();
    const block: CanvasCustomBlock = kind === "list"
      ? { id, afterId, kind, items: [value.trim() || "New bullet"] }
      : kind === "image"
        ? { id, afterId, kind, url: value.trim(), alt: "Resume image" }
        : kind === "section"
          ? { id, afterId, kind, title: value.trim() }
        : { id, afterId, kind, text: value.trim() || "New text" };
    canvas.onInsert?.(afterId, block);
    canvas.onSelect(`custom:${id}`);
    setValue("");
    setOpen(false);
  };
  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <div data-insertion-after={afterId} className="group/insert no-print relative z-30 -my-2 h-4 w-full">
        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-brand opacity-0 transition-opacity group-hover/insert:opacity-100 group-focus-within/insert:opacity-100" />
        <Dialog.Trigger asChild>
          <button type="button" aria-label="Insert content here" className="absolute left-1/2 top-1/2 grid h-8 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center text-white opacity-0 outline-none transition-opacity group-hover/insert:opacity-100 focus:opacity-100 focus-visible:ring-2 focus-visible:ring-brand/45 focus-visible:ring-offset-2">
            <span className="grid size-7 place-items-center rounded-full bg-brand shadow-[0_2px_6px_rgb(59_130_246/0.3)]">
              <Plus className="size-3.5" aria-hidden="true" />
            </span>
          </button>
        </Dialog.Trigger>
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-black/25 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[91] w-[min(380px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 rounded-[10px] border border-n92 bg-white p-4 shadow-[0_18px_55px_rgb(13_17_27/0.18)] outline-none">
          <Dialog.Title className="text-[13px] font-medium">Insert {destination}</Dialog.Title>
          <Dialog.Description className="mt-0.5 text-[11px] text-n35">Choose content suited to this position.</Dialog.Description>
          <div className={cn("mt-3 grid gap-1 rounded-[7px] bg-n95 p-1", choices.length === 2 ? "grid-cols-2" : choices.length === 4 ? "grid-cols-2" : "grid-cols-3")} role="group" aria-label={`Content type ${destination}`}>
            {choices.map(({ id, label, Icon }) => <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)} className={cn("flex h-9 items-center justify-center gap-1 rounded-[5px] px-1 text-[10.5px]", kind === id ? "border border-n92 bg-white text-content" : "text-n35")}><Icon className="size-3.5 shrink-0" />{label}</button>)}
          </div>
          <label className="mt-3 block text-[11px] font-medium">{kind === "section" ? "Section title" : kind === "image" ? "Image URL" : kind === "list" ? (isBulletDestination ? "Bullet text" : "First bullet") : "Text"}<input autoFocus value={value} onChange={(event) => setValue(event.target.value)} placeholder={kind === "section" ? "Awards and recognition" : kind === "image" ? "https://…" : undefined} className="mt-1 h-9 w-full rounded-[7px] border border-n92 px-2.5 text-[12px] outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" /></label>
          {kind === "image" ? <p className="mt-1.5 text-[10px] text-n35">URL images only. File upload is not configured.</p> : null}
          <div className="mt-4 flex justify-end gap-2"><Dialog.Close asChild><button type="button" className="h-8 rounded-[6px] px-3 text-[11px] text-n35 hover:bg-n95">Cancel</button></Dialog.Close><button type="button" disabled={(kind === "image" && !/^https?:\/\//i.test(value.trim())) || (kind === "section" && !value.trim())} onClick={create} className="h-8 rounded-[6px] bg-brand px-3 text-[11px] font-medium text-white disabled:opacity-40">Insert</button></div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function CustomBlockView({ block, canvas }: { block: CanvasCustomBlock; canvas?: CanvasApi }) {
  // User-provided arbitrary remote URLs cannot use next/image without a broad unsafe host allowlist.
  // eslint-disable-next-line @next/next/no-img-element
  if (block.kind === "image") return <figure><img src={block.url} alt={block.alt ?? ""} className="max-h-64 w-full object-contain" /></figure>;
  if (block.kind === "section") return <section><h2 className="resume-secondary mb-3 border-b border-[#e5e9ee] pb-1.5 text-[calc(10.5px*var(--resume-type-scale))] font-semibold uppercase tracking-[0.11em] text-[#6b7686] print:text-black"><Editable id={`custom:${block.id}:title`} value={block.title ?? "Untitled section"} canvas={canvas} onCommit={(title) => canvas?.onEditCustom?.(block.id, { title })} /></h2>{block.text !== undefined ? <Editable as="p" id={`custom:${block.id}:text`} value={block.text} canvas={canvas} onCommit={(text) => canvas?.onEditCustom?.(block.id, { text })} className="text-[calc(12.5px*var(--resume-type-scale))] leading-[1.55]" /> : null}</section>;
  if (block.kind === "list") return <ul className="list-disc pl-[1.1em] text-[calc(12.5px*var(--resume-type-scale))] leading-[1.55]">{(block.items ?? []).map((text, index) => <li key={index}><Editable id={`custom:${block.id}:item:${index}`} value={text} canvas={canvas} onCommit={(next) => canvas?.onEditCustom?.(block.id, { items: (block.items ?? []).map((item, itemIndex) => itemIndex === index ? next : item) })} /></li>)}</ul>;
  return <section>
    {block.title ? <h2 className="resume-secondary mb-3 border-b border-[#e5e9ee] pb-1.5 text-[calc(10.5px*var(--resume-type-scale))] font-semibold uppercase tracking-[0.11em] text-[#6b7686] print:text-black"><Editable id={`custom:${block.id}:title`} value={block.title} canvas={canvas} onCommit={(title) => canvas?.onEditCustom?.(block.id, { title })} /></h2> : null}
    <Editable as="p" id={`custom:${block.id}:text`} value={block.text ?? ""} canvas={canvas} onCommit={(text) => canvas?.onEditCustom?.(block.id, { text })} className="text-[calc(12.5px*var(--resume-type-scale))] leading-[1.55]" />
  </section>;
}

function NestedInsertedBlocks({ afterId, blocks, canvas, seen = new Set<string>() }: { afterId: string; blocks: CanvasCustomBlock[]; canvas?: CanvasApi; seen?: Set<string> }) {
  return blocks.filter((block) => block.afterId === afterId && !seen.has(block.id)).map((block) => {
    const nextSeen = new Set(seen).add(block.id);
    const canvasId = `custom:${block.id}`;
    return <Fragment key={block.id}>
      <CanvasItem as="li" id={canvasId} canvas={canvas} geometry={canvas?.geometry[canvasId]}>
        <CustomBlockView block={block} canvas={canvas} />
      </CanvasItem>
      <InsertionPoint afterId={canvasId} canvas={canvas} />
      <NestedInsertedBlocks afterId={canvasId} blocks={blocks} canvas={canvas} seen={nextSeen} />
    </Fragment>;
  });
}

function ItemInsertionBoundary({ afterId, doc, canvas }: { afterId: string; doc: ComposedResume; canvas?: CanvasApi }) {
  return <><InsertionPoint afterId={afterId} canvas={canvas} /><NestedInsertedBlocks afterId={afterId} blocks={doc.customBlocks ?? []} canvas={canvas} /></>;
}

const childGapStyle = (base = 0) => ({
  gap: `calc(${base}px + var(--canvas-child-gap, 0px))`,
}) as React.CSSProperties;

const outerSpacing = (geometry?: BlockGeometry) => {
  if (!geometry) return { before: 0, after: 0 };
  const mode = geometry.spacingMode ?? "both";
  const amount = mode === "top"
    ? (geometry.spaceBefore ?? 0)
    : mode === "bottom"
      ? geometry.spaceAfter
      : Math.max(geometry.spaceBefore ?? 0, geometry.spaceAfter);
  return {
    before: mode === "bottom" ? 0 : amount,
    after: mode === "top" ? 0 : amount,
  };
};


function focusCaretAtEnd(target: HTMLElement) {
  target.focus({ preventScroll: true });
  const range = document.createRange();
  range.selectNodeContents(target);
  range.collapse(false);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

/** Keep user-entered web addresses as real absolute links in screen and PDF output. */
function normalizeLinkHref(value: string | undefined) {
  const href = value?.trim();
  if (!href) return undefined;
  if (/^(?:https?:|mailto:|tel:)/i.test(href)) return href;
  return `https://${href}`;
}

/**
 * Only families that are installed everywhere and extract cleanly from a PDF.
 * The background is a screen affordance — the print stylesheet forces white.
 */
const DOC_FONT: Record<string, string> = {
  sans: "font-sans",
  "open-runde": "font-display",
  serif: "[font-family:Georgia,'Times_New_Roman',serif]",
  mono: "font-mono",
};

/** Named presets kept for snapshots published before backgrounds were hex. */
const LEGACY_BG: Record<string, string> = {
  white: "#ffffff",
  warm: "#fdfbf7",
  cool: "#f9fbfd",
};

const bgColor = (v: string | undefined) =>
  !v ? "#ffffff" : (LEGACY_BG[v] ?? v);

/**
 * A decorative accent band. Purely visual — it carries no text to parse, but
 * it is part of the template's design, so it prints along with everything
 * else. Print and screen are the same document.
 */
function Band({ where, color }: { where: string; color: string }) {
  if (!where || where === "none") return null;

  const pos = {
    top: "inset-x-0 top-0 h-1.5",
    bottom: "inset-x-0 bottom-0 h-1.5",
    left: "inset-y-0 left-0 w-1.5",
    right: "inset-y-0 right-0 w-1.5",
  }[where];
  if (!pos) return null;

  return (
    <span
      aria-hidden
      data-resume-band
      className={cn("pointer-events-none absolute", pos)}
      style={{ background: color }}
    />
  );
}

/* ========================================================================== */
/* canvas block                                                                */
/* ========================================================================== */

function Block({
  id,
  canvas,
  geometry,
  children,
  className,
}: {
  id: string;
  canvas?: CanvasApi;
  /** Geometry from the snapshot, used when there is no canvas to edit it. */
  geometry?: BlockGeometry;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { render, fragment } = useFragment(id);

  // Geometry is part of the document, not of the editor: the share link and
  // the printed page have to honour it even though neither can change it.
  if (!render) return null;
  if (!canvas) {
    const g = geometry ?? DEFAULT_GEOMETRY;
    const spacing = fragmentSpacing(outerSpacing(g), fragment);
    if (
      g.width === 100 &&
      !g.spaceBefore &&
      !g.spaceAfter &&
      !g.childGap &&
      (!g.alignment || g.alignment === "left")
    ) {
      return <div data-block={id} data-group-layout={g.layout ?? "single"} data-fragment={fragment} className={className}>{children}</div>;
    }
    return (
      <div
        data-block={id}
        data-group-layout={g.layout ?? "single"}
        data-fragment={fragment}
        className={className}
        style={{
          width: `${g.width}%`,
          paddingTop: spacing.before || undefined,
          paddingBottom: spacing.after || undefined,
          textAlign: g.alignment ?? "left",
          "--canvas-child-gap": `${g.childGap ?? 0}px`,
        } as React.CSSProperties}
      >
        {children}
      </div>
    );
  }

  const geo = canvas.geometry[id] ?? geometry ?? DEFAULT_GEOMETRY;
  const spacing = fragmentSpacing(outerSpacing(geo), fragment);
  const selected = namesSelection(id, canvas.selected, canvas.selectedIds);

  const startResize = (e: React.PointerEvent, axis: "x" | "y") => {
    e.preventDefault();
    e.stopPropagation();
    const parent = ref.current?.parentElement;
    if (!parent) return;

    const parentW = parent.getBoundingClientRect().width;
    const start = axis === "x" ? e.clientX : e.clientY;
    const from = axis === "x" ? geo.width : geo.spaceAfter;

    const move = (ev: PointerEvent) => {
      const delta = (axis === "x" ? ev.clientX : ev.clientY) - start;
      if (axis === "x") {
        // Never below 40% — a hairline column is unreadable and unparseable.
        const next = Math.round(
          Math.max(40, Math.min(100, from + (delta / parentW) * 100)),
        );
        canvas.onGeometry(id, { ...geo, width: next });
      } else {
        const next = Math.round(Math.max(0, Math.min(48, from + delta)));
        canvas.onGeometry(id, {
          ...geo,
          spaceBefore: 0,
          spaceAfter: next,
          spacingMode: "bottom",
        });
      }
    };

    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <div
      ref={ref}
      data-block={id}
      data-group-layout={geo.layout ?? "single"}
      data-fragment={fragment}
      data-canvas-id={id}
      onClick={(e) => {
        e.stopPropagation();
        if (e.shiftKey && canvas.onToggleSelect) {
          e.preventDefault();
          canvas.onToggleSelect(id);
          return;
        }
        // Real controls own their clicks.
        if ((e.target as HTMLElement).closest("input, textarea, select, button, a")) return;
        // Text being edited keeps the caret rather than re-resolving selection.
        if ((e.target as HTMLElement).closest('[data-editing="true"]')) return;
        // Only the opening click of a gesture selects; the rest of the pair is
        // handled by onDoubleClick, so a double click never also re-selects.
        if (e.detail !== 1) return;
        const next = resolveClick(e.target, canvas.selected);
        if (next) canvas.onSelect(next);
        ref.current?.closest<HTMLElement>(".print-doc")?.focus({ preventScroll: true });
      }}
      onDoubleClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const drill = resolveDoubleClick(e.target, canvas.selected);
        if (!drill) return;

        flushSync(() => canvas.onSelect(drill.id));

        if (drill.edit) {
          const root = ref.current?.closest<HTMLElement>(".print-doc");
          const node = root ? canvasElement(root, drill.id) : null;
          if (node) {
            const { clientX, clientY } = e;
            node.dispatchEvent(new CustomEvent("canvas-edit-request"));
            requestAnimationFrame(() => placeCaretFromPoint(node, clientX, clientY));
          }
        }
      }}
      style={{
        width: `${geo.width}%`,
        paddingTop: spacing.before || undefined,
        paddingBottom: spacing.after || undefined,
        textAlign: geo.alignment ?? "left",
        "--canvas-child-gap": `${geo.childGap ?? 0}px`,
      } as React.CSSProperties}
      className={cn(
        "relative flow-root cursor-default transition-[outline-color]",
        "outline outline-1 outline-transparent",
        selected
          ? "outline-transparent"
          : canvas.selected
            ? "outline-transparent"
            : "hover:outline-[#3b82f6]/30 print:outline-none",
        className,
      )}
    >
      {children}

      {selected ? (
        <>
          <span
            aria-hidden
            data-selection-outline
            className="no-print pointer-events-none absolute inset-0 border border-[#3b82f6]"
          />
        </>
      ) : null}

      {selected && !canvas.layoutLocked ? (
        <>
          {/* width handle */}
          <button
            type="button"
            role="slider"
            aria-label="Adjust width"
            aria-valuenow={geo.width}
            aria-valuemin={40}
            aria-valuemax={100}
            onPointerDown={(e) => startResize(e, "x")}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              e.stopPropagation();
              const step = e.shiftKey ? 5 : 1;
              let next = geo.width;
              if (e.key === "ArrowUp" || e.key === "ArrowRight") next += step;
              else if (e.key === "ArrowDown" || e.key === "ArrowLeft") next -= step;
              else if (e.key === "Home") next = 40;
              else if (e.key === "End") next = 100;
              else return;
              e.preventDefault();
              canvas.onGeometry(id, {
                ...geo,
                width: Math.max(40, Math.min(100, next)),
              });
            }}
            data-width-handle
            className="no-print absolute top-1/2 -right-3 z-20 flex h-9 w-6 touch-none -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
          >
            <span className="h-7 w-[6px] rounded-full bg-[#3b82f6] shadow-[0_1px_2px_rgb(13_17_27/0.16)]" />
          </button>
          {/* space-after handle */}
          <button
            type="button"
            role="slider"
            aria-label="Adjust space below"
            aria-valuenow={geo.spaceAfter}
            aria-valuemin={0}
            aria-valuemax={48}
            onPointerDown={(e) => startResize(e, "y")}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              e.stopPropagation();
              const step = e.shiftKey ? 4 : 1;
              let next = geo.spaceAfter;
              if (e.key === "ArrowUp" || e.key === "ArrowRight") next += step;
              else if (e.key === "ArrowDown" || e.key === "ArrowLeft") next -= step;
              else if (e.key === "Home") next = 0;
              else if (e.key === "End") next = 48;
              else return;
              e.preventDefault();
              canvas.onGeometry(id, {
                ...geo,
                spaceBefore: 0,
                spaceAfter: Math.max(0, Math.min(48, next)),
                spacingMode: "bottom",
              });
            }}
            className="no-print absolute left-1/2 z-20 flex h-6 w-9 touch-none -translate-x-1/2 cursor-ns-resize items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
            style={{ bottom: -12 }}
          >
            <span className="h-[6px] w-7 rounded-full bg-[#3b82f6] shadow-[0_1px_2px_rgb(13_17_27/0.16)]" />
          </button>
          <span className="no-print absolute -top-[22px] left-0 rounded-[3px] bg-[#3b82f6] px-1.5 py-0.5 text-[10px] font-medium text-white">
            {geo.width}%
          </span>
        </>
      ) : null}
    </div>
  );
}

function CanvasItem({
  id,
  canvas,
  children,
  className,
  geometry,
  as: As = "div",
}: {
  id: string;
  canvas?: CanvasApi;
  children: React.ReactNode;
  className?: string;
  geometry?: BlockGeometry;
  as?: "div" | "article" | "li";
}) {
  const { render, fragment, lines } = useFragment(id);
  const groupGeometry = canvas?.geometry[id] ?? geometry;
  const groupSpacing = fragmentSpacing(outerSpacing(groupGeometry), fragment);
  const style = {
    paddingTop: groupSpacing.before || undefined,
    paddingBottom: groupSpacing.after || undefined,
    "--canvas-child-gap": `${groupGeometry?.childGap ?? 0}px`,
    ...(lines && (lines.start > 0 || lines.end < lines.total)
      ? {
          height: `${(lines.end - lines.start) * lines.lineHeight}px`,
          overflow: "clip",
          "--flow-line-start": lines.start,
          "--flow-line-offset": `${lines.start * lines.lineHeight}px`,
        }
      : null),
  } as React.CSSProperties;
  const splitsLines = Boolean(lines && (lines.start > 0 || lines.end < lines.total));
  if (!render) return null;
  if (!canvas) return <As data-canvas-item={id} data-fragment={fragment} data-flow-lines={splitsLines ? "true" : undefined} data-flow-line-start={splitsLines ? lines?.start : undefined} className={className} style={style}>{children}</As>;
  const selected = namesSelection(id, canvas.selected, canvas.selectedIds);

  return (
    <As
      data-canvas-item={id}
      data-canvas-node="group"
      data-fragment={fragment}
      data-flow-lines={splitsLines ? "true" : undefined}
      data-flow-line-start={splitsLines ? lines?.start : undefined}
      data-group-layout={groupGeometry?.layout ?? "single"}
      style={style}
      data-canvas-id={id}
      data-selected={selected ? "true" : undefined}
      tabIndex={0}
      role="group"
      aria-label={`Resume group ${id.replace(/[:_-]+/g, " ")}`}
      onClick={(event) => {
        if (event.shiftKey && canvas.onToggleSelect) {
          event.preventDefault();
          event.stopPropagation();
          canvas.onToggleSelect(id);
        }
        // Otherwise this bubbles to the block, which resolves the right depth
        // from the pointer's ancestor chain. Groups deliberately do not select
        // themselves on sight — that is what broke drilling.
      }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        event.stopPropagation();
        if (event.shiftKey && canvas.onToggleSelect) canvas.onToggleSelect(id);
        else canvas.onSelect(id);
      }}
      className={cn(
        "relative outline outline-1 outline-transparent",
        selected && "outline-[#3b82f6]",
        className,
      )}
    >
      {children}
    </As>
  );
}

const textSelectionOffsets = (root: HTMLElement) => {
  const selection = window.getSelection();
  if (!selection?.rangeCount) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return null;
  const prefix = range.cloneRange();
  prefix.selectNodeContents(root);
  prefix.setEnd(range.startContainer, range.startOffset);
  const start = prefix.toString().length;
  return { start, end: start + range.toString().length };
};

const textBoundary = (root: HTMLElement, offset: number) => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let remaining = Math.max(0, offset);
  let node = walker.nextNode();
  while (node) {
    const length = node.textContent?.length ?? 0;
    if (remaining <= length) return { node, offset: remaining };
    remaining -= length;
    node = walker.nextNode();
  }
  return { node: root, offset: root.childNodes.length };
};

const restoreTextSelection = (root: HTMLElement, start: number, end: number) => {
  const selection = window.getSelection();
  if (!selection) return;
  const from = textBoundary(root, start);
  const to = textBoundary(root, end);
  const range = document.createRange();
  range.setStart(from.node, from.offset);
  range.setEnd(to.node, to.offset);
  selection.removeAllRanges();
  selection.addRange(range);
};

const selectTextClickUnit = (
  root: HTMLElement,
  x: number,
  y: number,
  clicks: number,
) => {
  const text = root.textContent ?? "";
  if (!text) return;
  if (clicks >= 4) {
    restoreTextSelection(root, 0, text.length);
    return;
  }

  // Start with the browser's caret hit-testing so nested rich-text spans map
  // back to the exact character the user clicked.
  placeCaretFromPoint(root, x, y);
  const offset = textSelectionOffsets(root)?.start ?? 0;
  const segmenter = typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "sentence" })
    : null;
  let start = 0;
  let end = text.length;

  if (segmenter) {
    for (const segment of segmenter.segment(text)) {
      const segmentEnd = segment.index + segment.segment.length;
      if (offset >= segment.index && offset <= segmentEnd) {
        start = segment.index;
        end = segmentEnd;
        break;
      }
    }
  } else {
    const before = text.slice(0, offset);
    const boundary = [...before.matchAll(/[.!?]+\s+/g)].at(-1);
    start = boundary ? (boundary.index ?? 0) + boundary[0].length : 0;
    const after = text.slice(offset).match(/[.!?]+(?:\s+|$)/);
    end = after?.index === undefined ? text.length : offset + after.index + after[0].trimEnd().length;
  }

  while (start < end && /\s/.test(text[start])) start += 1;
  while (end > start && /\s/.test(text[end - 1])) end -= 1;
  restoreTextSelection(root, start, end);
};

/** Inline-editable text, used for the few genuinely single-value fields. */
function Editable({
  id,
  value,
  onCommit,
  canvas,
  geometry,
  className,
  as: As = "span",
}: {
  id: string;
  value: string;
  onCommit?: (v: string) => void;
  canvas?: CanvasApi;
  geometry?: BlockGeometry;
  className?: string;
  as?: "span" | "p" | "h1";
}) {
  const elementRef = useRef<HTMLElement | null>(null);
  const [editingRequested, setEditingRequested] = useState(false);
  const blockId = `text:${id}`;
  const displayValue = canvas?.textValues?.[id] ?? value;
  const resolvedGeometry = canvas?.geometry[blockId] ?? geometry;
  const style = {
    fontSize: resolvedGeometry?.fontSize,
    fontFamily: resolvedGeometry?.fontFamily ? fontFamilyCss(resolvedGeometry.fontFamily) : undefined,
    fontWeight: resolvedGeometry?.fontWeight,
    fontStyle: resolvedGeometry?.fontStyle,
    textDecoration: [
      resolvedGeometry?.textDecoration === "underline" ? "underline" : null,
      resolvedGeometry?.textStrike ? "line-through" : null,
    ].filter(Boolean).join(" ") || undefined,
    lineHeight: resolvedGeometry?.lineHeight,
    letterSpacing: resolvedGeometry?.letterSpacing,
    "--resume-leaf-letter-spacing": resolvedGeometry?.letterSpacing !== undefined
      ? `${resolvedGeometry.letterSpacing}px`
      : undefined,
    textTransform: resolvedGeometry?.textTransform,
    textAlign: resolvedGeometry?.alignment,
  } as React.CSSProperties;
  const selected = namesSelection(blockId, canvas?.selected ?? null, canvas?.selectedIds);

  const captureTextSelection = () => {
    const element = elementRef.current;
    if (!element || !canvas?.onTextSelection) return null;
    const range = textSelectionOffsets(element);
    const next = range && range.start !== range.end
      ? { id: blockId, ...range, textLength: displayValue.length }
      : null;
    canvas.onTextSelection(next);
    return next;
  };

  const formatTextSelection = (kind: TextMarkKind) => {
    const range = captureTextSelection() ?? (canvas?.textSelection?.id === blockId ? canvas.textSelection : null);
    if (!canvas || !range || range.start === range.end) return false;
    const geometry = canvas.geometry[blockId] ?? resolvedGeometry ?? DEFAULT_GEOMETRY;
    const active = textMarkActive(geometry.textMarks, range.start, range.end, kind);
    canvas.onGeometry(blockId, {
      ...geometry,
      textMarks: applyTextMark(geometry.textMarks, range.start, range.end, kind, !active, displayValue.length),
    });
    requestAnimationFrame(() => {
      const element = elementRef.current;
      if (element) restoreTextSelection(element, range.start, range.end);
    });
    return true;
  };
  useEffect(() => {
    const element = elementRef.current;
    if (!element || !canvas || !onCommit) return;
    const edit = () => {
      setEditingRequested(true);
      canvas.onSelect(blockId);
      requestAnimationFrame(() => focusCaretAtEnd(element));
    };
    element.addEventListener("canvas-edit-request", edit);
    return () => element.removeEventListener("canvas-edit-request", edit);
  }, [blockId, canvas, onCommit]);
  const editing = Boolean(canvas && selected && editingRequested);
  useEffect(() => {
    const onTextSelection = canvas?.onTextSelection;
    if (!editing || !onTextSelection) return;
    const capture = () => {
      const element = elementRef.current;
      if (!element) return;
      const range = textSelectionOffsets(element);
      onTextSelection(range && range.start !== range.end
        ? { id: blockId, ...range, textLength: displayValue.length }
        : null);
    };
    document.addEventListener("selectionchange", capture);
    return () => document.removeEventListener("selectionchange", capture);
  }, [blockId, canvas, displayValue.length, editing]);
  useLayoutEffect(() => {
    const range = canvas?.textSelection;
    const element = elementRef.current;
    if (!editing || !element || range?.id !== blockId) return;
    restoreTextSelection(element, range.start, range.end);
  }, [blockId, canvas?.textSelection, editing, resolvedGeometry?.textMarks]);
  const markedContent = textSegments(displayValue, resolvedGeometry?.textMarks).map((segment) => (
    <span
      key={`${segment.start}:${segment.end}`}
      style={{
        fontWeight: segment.bold ? 700 : undefined,
        fontStyle: segment.italic ? "italic" : undefined,
        textDecoration: [segment.underline ? "underline" : null, segment.strike ? "line-through" : null]
          .filter(Boolean)
          .join(" ") || undefined,
      }}
    >
      {segment.text}
    </span>
  ));
  // `displayValue`, not `value`: the panels commit optimistically and only
  // refresh the vault behind that, so rendering the source here would make
  // every edit appear to do nothing until the round-trip landed.
  if (!canvas || !onCommit) return <As data-canvas-leaf="editable" className={className} style={style}>{markedContent}</As>;

  return (
    <As
      ref={(element) => { elementRef.current = element; }}
      data-canvas-id={blockId}
      data-canvas-leaf="editable"
      data-editing={editing ? "true" : undefined}
      contentEditable={editing}
      tabIndex={0}
      suppressContentEditableWarning
      spellCheck={false}
      role="textbox"
      aria-label={`Edit ${id}`}
      onMouseDown={(event) => {
        if (!editing || event.detail < 3) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      onClick={(e: React.MouseEvent<HTMLElement>) => {
        if ((e.metaKey || e.ctrlKey) && e.currentTarget.closest("a[href]")) return;
        // Native double click selects a word. Higher click counts use the
        // requested sentence/paragraph hierarchy.
        if (editing) {
          e.stopPropagation();
          if (e.detail >= 3) {
            e.preventDefault();
            selectTextClickUnit(e.currentTarget, e.clientX, e.clientY, e.detail);
          }
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        setEditingRequested(false);
        if (e.shiftKey && canvas.onToggleSelect) {
          canvas.onToggleSelect(blockId);
          return;
        }
        if (e.detail !== 1) return;
        // Holding the Text tool, one click is the whole gesture: no drilling
        // down through frames to reach a word you are already pointing at.
        if (canvas.tool === "text") {
          const node = e.currentTarget as HTMLElement;
          const { clientX, clientY } = e;
          flushSync(() => {
            canvas.onSelect(blockId);
            setEditingRequested(true);
          });
          requestAnimationFrame(() => placeCaretFromPoint(node, clientX, clientY));
          return;
        }
        // Text does not select itself on sight — it is the deepest level, and
        // you reach it by drilling, exactly as in Figma.
        const next = resolveClick(e.target, canvas.selected);
        if (next) canvas.onSelect(next);
      }}
      onDoubleClick={(event: React.MouseEvent<HTMLElement>) => {
        if (editing) {
          event.stopPropagation();
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        const drill = resolveDoubleClick(event.target, canvas.selected);
        if (!drill) return;
        flushSync(() => canvas.onSelect(drill.id));
        if (drill.edit) {
          const node = event.currentTarget;
          const { clientX, clientY } = event;
          setEditingRequested(true);
          // After React commits contentEditable, drop the caret at the click.
          requestAnimationFrame(() => placeCaretFromPoint(node, clientX, clientY));
        }
      }}
      onBlur={(e: React.FocusEvent<HTMLElement>) => {
        if (!editing) return;
        const next = e.currentTarget.textContent?.trim() ?? "";
        onCommit(next);
        setEditingRequested(false);
      }}
      onInput={(event: React.FormEvent<HTMLElement>) => {
        const next = event.currentTarget.textContent ?? "";
        canvas.onDraftText?.(id, next);
        if (resolvedGeometry?.textMarks?.length) {
          canvas.onGeometry(blockId, {
            ...(canvas.geometry[blockId] ?? resolvedGeometry ?? DEFAULT_GEOMETRY),
            textMarks: rebaseTextMarks(resolvedGeometry.textMarks, displayValue, next),
          });
        }
      }}
      onKeyDown={(e: React.KeyboardEvent) => {
        e.stopPropagation();
        const key = e.key.toLowerCase();
        const mark = (e.metaKey || e.ctrlKey) && !e.altKey
          ? key === "b"
            ? "bold"
            : key === "i"
              ? "italic"
              : key === "u"
                ? "underline"
                : key === "x" && e.shiftKey
                  ? "strike"
                  : null
          : null;
        if (mark && formatTextSelection(mark)) {
          e.preventDefault();
          return;
        }
        if (!selected && (e.key === "Enter" || e.key === "F2")) {
          e.preventDefault();
          setEditingRequested(true);
          canvas.onSelect(blockId);
          const node = e.currentTarget as HTMLElement;
          requestAnimationFrame(() => focusCaretAtEnd(node));
          return;
        }
        // Both commit: there is no draft to throw away, since every keystroke
        // has already been pushed to the panels as an optimistic value.
        if (e.key === "Enter" || e.key === "Escape") {
          e.preventDefault();
          (e.currentTarget as HTMLElement).blur();
        }
      }}
      onPointerUp={captureTextSelection}
      onMouseUp={captureTextSelection}
      onSelect={captureTextSelection}
      onKeyUp={captureTextSelection}
      className={cn(
        className,
        "cursor-default select-none caret-transparent bg-transparent outline outline-1 outline-transparent",
        selected && !editing && "outline-offset-2 outline-[#3b82f6]",
        "data-[editing=true]:focus:cursor-text data-[editing=true]:focus:select-text data-[editing=true]:focus:caret-current",
        "rounded-[2px] data-[editing=true]:focus:bg-[#3b82f6]/8 data-[editing=true]:focus:ring-1 data-[editing=true]:focus:ring-[#3b82f6]/40",
      )}
      style={style}
    >
      {markedContent}
    </As>
  );
}

/* ========================================================================== */
/* shared pieces                                                               */
/* ========================================================================== */

function SectionHeading({ id, children, canvas, geometry }: { id: SectionKey; children: string; canvas?: CanvasApi; geometry?: BlockGeometry }) {
  const blockId = `text:heading:${id}`;
  const resolved = canvas?.geometry[blockId] ?? geometry ?? DEFAULT_GEOMETRY;
  return (
    <h2 data-section-head className="resume-secondary mb-3 border-b border-[#e5e9ee] pb-1.5 text-[calc(10.5px*var(--resume-type-scale))] font-semibold uppercase tracking-[0.11em] text-[#6b7686] print:text-black">
      <Editable id={`heading:${id}`} value={resolved.textValue ?? children} canvas={canvas} geometry={resolved}
        onCommit={(textValue) => canvas?.onGeometry(blockId, { ...resolved, textValue })} />
    </h2>
  );
}

/**
 * A bullet is just its compiled line now. The evidence behind it lives in the
 * vault and shapes which lines get chosen — it is no longer something the
 * reader expands into, so the document reads the same on screen as on paper.
 */
function Bullet({ bullet, occurrenceId, canvas, geometry, groupGeometry }: { bullet: ComposedBullet; occurrenceId: string; canvas?: CanvasApi; geometry?: BlockGeometry; groupGeometry?: BlockGeometry }) {
  // A real list marker, not a styled span — it survives the print stylesheet
  // and gives a parser a genuine list item to walk.
  return (
    <CanvasItem
      as="li"
      id={occurrenceId}
      canvas={canvas}
      geometry={groupGeometry}
      className="text-[calc(12.5px*var(--resume-type-scale))] leading-[1.55] text-[#22282f] marker:text-[#9aa4b2] print:text-black print:marker:text-black"
    >
      <Editable id={`achievement:${bullet.id}:headline`} value={bullet.text} canvas={canvas}
        geometry={geometry} onCommit={(value) => canvas?.onEditText(`achievement:${bullet.id}:headline`, value)} />
    </CanvasItem>
  );
}

const BulletList = ({
  bullets,
  className,
  canvas,
  blocks,
  customBlocks = [],
  scope,
}: {
  bullets: ComposedBullet[];
  className?: string;
  canvas?: CanvasApi;
  blocks?: Record<string, BlockGeometry>;
  customBlocks?: CanvasCustomBlock[];
  scope: string;
}) =>
  bullets.length ? (
    <ul data-canvas-children className={cn("flex list-disc flex-col pl-[1.1em]", className)} style={childGapStyle(8)}>
      {bullets.map((b) => {
        const occurrenceId = `point:${b.id}:${scope}`;
        return <Fragment key={occurrenceId}>
          <Bullet bullet={b} occurrenceId={occurrenceId} canvas={canvas} geometry={blocks?.[`text:achievement:${b.id}:headline`]} groupGeometry={blocks?.[`point:${b.id}`]} />
          <InsertionPoint afterId={occurrenceId} canvas={canvas} />
          <NestedInsertedBlocks afterId={occurrenceId} blocks={customBlocks} canvas={canvas} />
        </Fragment>;
      })}
    </ul>
  ) : null;

/* ========================================================================== */
/* section variants                                                            */
/* ========================================================================== */

function ContactLeaf({
  selectionId,
  label,
  value,
  href,
  canvas,
  onCommit,
}: {
  selectionId: string;
  label: string;
  value: string;
  href?: string;
  canvas?: CanvasApi;
  onCommit: (value: string) => void;
}) {
  const [editRequested, setEditRequested] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const editing = editRequested;
  const selected = namesSelection(selectionId, canvas?.selected ?? null, canvas?.selectedIds);
  const displayValue = canvas?.textValues?.[selectionId] ?? value;
  const effectiveHref = selectionId === "profileLink:email"
    ? `mailto:${displayValue}`
    : selectionId === "profileLink:website"
      ? normalizeLinkHref(displayValue)
      : normalizeLinkHref(href);
  const As = effectiveHref ? "a" : "span";

  const focusEditor = () => {
    const target = ref.current;
    if (target) focusCaretAtEnd(target);
  };
  const enterEditor = () => {
    flushSync(() => setEditRequested(true));
    focusEditor();
  };

  useEffect(() => {
    const target = ref.current;
    if (!target) return;
    const enter = () => enterEditor();
    target.addEventListener("canvas-edit-request", enter);
    return () => target.removeEventListener("canvas-edit-request", enter);
  });

  return (
    <As
      ref={ref as React.Ref<HTMLAnchorElement> & React.Ref<HTMLSpanElement>}
      {...(effectiveHref ? { href: effectiveHref, target: effectiveHref.startsWith("mailto:") ? undefined : "_blank", rel: effectiveHref.startsWith("mailto:") ? undefined : "noreferrer noopener" } : {})}
      data-canvas-id={selectionId}
      data-contact-item
      data-canvas-leaf="editable"
      data-editing={editing ? "true" : undefined}
      contentEditable={editing}
      suppressContentEditableWarning
      role={effectiveHref ? undefined : canvas ? "button" : undefined}
      tabIndex={canvas ? 0 : undefined}
      aria-label={canvas ? `${editing ? "Edit" : "Select"} profile ${label}` : undefined}
      onMouseDown={(event) => {
        if (!editing || event.detail < 3) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      onClick={(event) => {
        if (!canvas) return;
        // Opening is an explicit modified gesture. A normal click selects the
        // link so its URL can be edited in the floating toolbar. Classify the
        // interaction from the selection id rather than the URL: a new link
        // has no href yet, but still needs to open the same editor immediately.
        if (selectionId.startsWith("profileLink:") && canvas.tool !== "text" && !editing) {
          if (!effectiveHref || (!event.metaKey && !event.ctrlKey)) {
            event.preventDefault();
            canvas.onSelect(selectionId);
          }
          event.stopPropagation();
          return;
        }
        if (editing) {
          event.stopPropagation();
          if (event.detail >= 3) {
            event.preventDefault();
            selectTextClickUnit(event.currentTarget, event.clientX, event.clientY, event.detail);
          }
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        if (canvas.tool === "text") {
          const { clientX, clientY } = event;
          flushSync(() => {
            canvas.onSelect(selectionId);
            setEditRequested(true);
          });
          requestAnimationFrame(() => {
            const target = ref.current;
            if (target) placeCaretFromPoint(target, clientX, clientY);
          });
          return;
        }
        if (event.detail !== 1) return;
        const next = resolveClick(event.target, canvas.selected);
        if (next) canvas.onSelect(next);
      }}
      onDoubleClick={(event) => {
        if (!canvas) return;
        if (editing) {
          event.stopPropagation();
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        const drill = resolveDoubleClick(event.target, canvas.selected);
        if (!drill) return;
        flushSync(() => canvas.onSelect(drill.id));
        if (drill.edit) enterEditor();
      }}
      onBlur={(event) => {
        if (!editing) return;
        const next = event.currentTarget.textContent?.trim() ?? "";
        setEditRequested(false);
        onCommit(next);
      }}
      onInput={(event) => {
        canvas?.onDraftText?.(selectionId, event.currentTarget.textContent ?? "");
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (!editing && event.key === "F2") {
          event.preventDefault();
          flushSync(() => {
            canvas?.onSelect(selectionId);
            setEditRequested(true);
          });
          focusEditor();
          return;
        }
        if (!editing && !effectiveHref && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          canvas?.onSelect(selectionId);
          return;
        }
        if (editing && event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        }
        if (editing && event.key === "Escape") {
          event.preventDefault();
          event.currentTarget.textContent = displayValue;
          setEditRequested(false);
          event.currentTarget.blur();
        }
      }}
      className={cn(
        "rounded-[2px] cursor-default select-none bg-transparent outline outline-1 outline-transparent",
        effectiveHref && "text-accent-ink underline-offset-2 hover:underline print:text-black",
        canvas && !effectiveHref && !selected && "hover:outline-[#3b82f6]/30",
        selected && !editing && "outline-offset-2 outline-[#3b82f6]",
        editing && "cursor-text select-text bg-[#3b82f6]/8 ring-1 ring-[#3b82f6]/40 caret-current",
      )}
    >
      {editing ? displayValue : displayValue.replace(/^https?:\/\//, "")}
    </As>
  );
}

function Header({
  doc,
  variant,
  canvas,
}: {
  doc: ComposedResume;
  variant: string;
  canvas?: CanvasApi;
}) {
  const spec = BEHAVIORS[doc.behavior];
  const nameSize =
    spec.layout.nameScale === "xl"
      ? "text-[30px]"
      : spec.layout.nameScale === "lg"
        ? "text-[26px]"
        : "text-[23px]";

  const contactItems = [
    { id: "location", value: doc.header.location },
    { id: "email", value: doc.header.email, href: doc.header.email ? `mailto:${doc.header.email}` : undefined },
    { id: "phone", value: doc.header.phone },
    { id: "website", value: doc.header.website, href: doc.header.website },
  ].filter((item) => Boolean(item.value));

  const name = (
    <Editable
      id="name"
      as="h1"
      value={doc.header.name}
      canvas={canvas}
      onCommit={(v) => canvas?.onEditField("full_name", v)}
      geometry={canvas?.geometry["text:name"] ?? doc.blocks?.["text:name"]}
      className={cn(
        "resume-secondary font-display font-semibold tracking-[-0.03em] text-ink print:text-black",
        nameSize,
      )}
    />
  );

  const headline =
    variant === "minimal" || !doc.header.headline ? null : (
      <Editable
        id="headline"
        as="p"
        value={doc.header.headline}
        canvas={canvas}
        onCommit={(v) => canvas?.onEditField("headline", v)}
        geometry={canvas?.geometry["text:headline"] ?? doc.blocks?.["text:headline"]}
        className="resume-secondary mt-0.5 text-[calc(13.5px*var(--resume-type-scale))] text-[#3d4550] print:text-black"
      />
    );

  const contactGeometry: BlockGeometry =
    canvas?.geometry["profileContact:row"] ??
    doc.blocks?.["profileContact:row"] ??
    { width: 100, spaceAfter: 0 };
  const variantContactAlignment =
    variant === "centered" ? "center" : variant === "split" || variant === "atelier-masthead" ? "right" : "left";
  const profileAlignment =
    canvas?.geometry.profile?.alignment ?? doc.blocks?.profile?.alignment;
  const defaultContactAlignment =
    profileAlignment && profileAlignment !== "justify"
      ? profileAlignment
      : variantContactAlignment;
  const contactAlignment = contactGeometry.alignment ?? defaultContactAlignment;
  const allContactItems = [
    ...contactItems,
    ...doc.header.links.map((link) => ({
      id: `link:${link.id}`,
      value: link.label,
      href: link.url,
    })),
  ];
  const posterContactOrder = ["location", "phone", "email", "website"];
  const indexContactOrder = ["website", "email", "phone", "location"];
  const orderedContactItems = contactGeometry.itemOrder?.length
    ? [...allContactItems].sort((a, b) => {
        const aIndex = contactGeometry.itemOrder?.indexOf(a.id) ?? -1;
        const bIndex = contactGeometry.itemOrder?.indexOf(b.id) ?? -1;
        return (aIndex < 0 ? Number.MAX_SAFE_INTEGER : aIndex) -
          (bIndex < 0 ? Number.MAX_SAFE_INTEGER : bIndex);
      })
    : variant === "poster-grid"
      ? [...allContactItems].sort((a, b) => {
          const aIndex = posterContactOrder.indexOf(a.id);
          const bIndex = posterContactOrder.indexOf(b.id);
          return (aIndex < 0 ? Number.MAX_SAFE_INTEGER : aIndex) -
            (bIndex < 0 ? Number.MAX_SAFE_INTEGER : bIndex);
        })
      : variant === "index-grid"
        ? [...allContactItems].sort((a, b) => {
            const aIndex = indexContactOrder.indexOf(a.id);
            const bIndex = indexContactOrder.indexOf(b.id);
            return (aIndex < 0 ? Number.MAX_SAFE_INTEGER : aIndex) -
              (bIndex < 0 ? Number.MAX_SAFE_INTEGER : bIndex);
          })
      : allContactItems;

  const contacts = (
    <div
      data-canvas-id="profileContact:row"
      data-canvas-node="group"
      role={canvas ? "button" : undefined}
      tabIndex={canvas ? 0 : undefined}
      aria-label={canvas ? "Select profile contact row" : undefined}
      onClick={(event) => {
        if (!canvas) return;
        event.stopPropagation();
        if (event.detail !== 1) return;
        const next = resolveClick(event.target, canvas.selected);
        if (next) canvas.onSelect(next);
        event.currentTarget.closest<HTMLElement>(".print-doc")?.focus({ preventScroll: true });
      }}
      onDoubleClick={(event) => {
        if (!canvas) return;
        event.preventDefault();
        event.stopPropagation();
        const drill = resolveDoubleClick(event.target, canvas.selected);
        if (!drill) return;
        flushSync(() => canvas.onSelect(drill.id));
        if (drill.edit) {
          const node = canvasElement(
            event.currentTarget.closest<HTMLElement>(".print-doc") ?? document,
            drill.id,
          );
          if (node) {
            node.dispatchEvent(new CustomEvent("canvas-edit-request"));
            focusCaretAtEnd(node);
          }
        }
        event.currentTarget.closest<HTMLElement>(".print-doc")?.focus({ preventScroll: true });
      }}
      onKeyDown={(event) => {
        if (!canvas) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          event.stopPropagation();
          const alignments = ["left", "center", "right"] as const;
          const current = alignments.indexOf(
            (contactGeometry.alignment ?? defaultContactAlignment) as (typeof alignments)[number],
          );
          const next = Math.max(
            0,
            Math.min(alignments.length - 1, current + (event.key === "ArrowLeft" ? -1 : 1)),
          );
          canvas.onGeometry("profileContact:row", {
            ...contactGeometry,
            alignment: alignments[next],
          });
          return;
        }
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        event.stopPropagation();
        canvas.onSelect("profileContact:row");
      }}
      className={cn(
        "relative flex w-full max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-[2px] text-[calc(11.5px*var(--resume-type-scale))] text-[#6b7686] print:text-black",
        variant === "poster-grid" && "resume-poster-contact flex-col items-start gap-0.5 text-left",
        variant === "index-grid" && "resume-index-contact flex-col items-start gap-0 text-left",
        variant === "atelier-masthead" && "resume-atelier-contact flex-col items-end gap-1 text-right",
        canvas && "cursor-default outline outline-1 outline-transparent hover:outline-[#3b82f6]/30",
        canvas?.selected === "profileContact:row" &&
          "outline outline-1 outline-offset-2 outline-[#3b82f6]",
        contactAlignment === "left" && "justify-start",
        contactAlignment === "center" && "justify-center",
        contactAlignment === "right" && "justify-end",
      )}
    >
      {orderedContactItems.map((item, index) => {
        const selectionId = item.id === "email"
          ? "profileLink:email"
          : item.id === "website"
            ? "profileLink:website"
            : item.id.startsWith("link:")
              ? `profileLink:${item.id.slice(5)}`
              : `profileContact:${item.id}`;
        const commit = (next: string) => {
          if (!canvas) return;
          if (item.id.startsWith("link:")) {
            canvas.onEditLinkLabel(item.id.slice(5), next);
          } else {
            canvas.onEditContact(item.id as "location" | "email" | "phone" | "website", next);
          }
        };
        return (
        <Fragment key={item.id}>
          {index ? (
            <span aria-hidden data-contact-separator className="text-[#c9d2dc]">·</span>
          ) : null}
          <span data-contact-order-id={item.id} className="contents">
            <ContactLeaf
              selectionId={selectionId}
              label={item.id.replace(/^link:/, "")}
              value={item.value ?? ""}
              href={item.href}
              canvas={canvas}
              onCommit={commit}
            />
          </span>
        </Fragment>
        );
      })}
    </div>
  );

  if (variant === "ledger-masthead") {
    const contactCode: Record<string, string> = {
      email: "E",
      phone: "T",
      location: "L",
      website: "",
    };
    return (
      <header data-canvas-children className="resume-ledger-header" style={childGapStyle()}>
        <div className="resume-ledger-intro min-w-0">
          {name}
          {headline}
          {doc.summary ? (
            <Editable
              id="summary"
              as="p"
              value={doc.summary}
              canvas={canvas}
              onCommit={(value) => canvas?.onEditField("summary", value)}
              geometry={canvas?.geometry["text:summary"] ?? doc.blocks?.["text:summary"]}
              className="resume-ledger-summary"
            />
          ) : null}
        </div>
        <div data-canvas-id="profileContact:row" data-canvas-node="group" className="resume-ledger-contact min-w-0">
          {orderedContactItems.map((item) => {
            const selectionId = item.id === "email"
              ? "profileLink:email"
              : item.id === "website"
                ? "profileLink:website"
                : item.id.startsWith("link:")
                  ? `profileLink:${item.id.slice(5)}`
                  : `profileContact:${item.id}`;
            return (
              <div key={item.id} className="resume-ledger-contact-row">
                <span aria-hidden className="resume-ledger-contact-code">{contactCode[item.id] ?? ""}</span>
                <ContactLeaf
                  selectionId={selectionId}
                  label={item.id.replace(/^link:/, "")}
                  value={item.value ?? ""}
                  href={item.href}
                  canvas={canvas}
                  onCommit={(next) => {
                    if (!canvas) return;
                    if (item.id.startsWith("link:")) canvas.onEditLinkLabel(item.id.slice(5), next);
                    else canvas.onEditContact(item.id as "location" | "email" | "phone" | "website", next);
                  }}
                />
              </div>
            );
          })}
        </div>
      </header>
    );
  }

  if (variant === "atelier-masthead") {
    return (
      <header data-canvas-children className="resume-atelier-header" style={childGapStyle()}>
        <div className="resume-atelier-kicker">
          <span>Resume</span>
          <span aria-hidden />
        </div>
        <div className="resume-atelier-identity min-w-0">
          {name}
          {headline}
        </div>
        <div className="resume-atelier-contact-wrap min-w-0">{contacts}</div>
      </header>
    );
  }

  if (variant === "index-grid") {
    return (
      <header data-canvas-children className="resume-index-header grid items-start" style={childGapStyle()}>
        <div className="min-w-0">
          {name}
          {headline}
        </div>
        <div className="min-w-0">{contacts}</div>
      </header>
    );
  }

  if (variant === "poster-grid") {
    return (
      <header data-canvas-children className="resume-poster-header grid grid-cols-[minmax(0,1fr)_145px] items-start gap-x-8" style={childGapStyle()}>
        <div className="min-w-0">
          {name}
          {headline}
        </div>
        <div className="w-full">{contacts}</div>
      </header>
    );
  }

  if (variant === "split") {
    return (
      <header data-canvas-children className="flex flex-col" style={childGapStyle()}>
        {name}
        {headline}
        <div className="mt-2 w-full">{contacts}</div>
      </header>
    );
  }

  if (variant === "centered") {
    return (
      <header data-canvas-children className="flex flex-col text-center" style={childGapStyle()}>
        {name}
        {headline}
        <div className="mt-2 w-full">{contacts}</div>
      </header>
    );
  }

  // stacked + minimal
  return (
    <header data-canvas-children className="flex flex-col" style={childGapStyle()}>
      {name}
      {headline}
      <div className="mt-2 w-full">{contacts}</div>
    </header>
  );
}

function SummaryBlock({ doc, variant, canvas }: { doc: ComposedResume; variant: string; canvas?: CanvasApi }) {
  if (!doc.summary) return null;

  const text = (
    <Editable
      id="summary"
      as="p"
      value={doc.summary}
      canvas={canvas}
      onCommit={(value) => canvas?.onEditField("summary", value)}
      geometry={canvas?.geometry["text:summary"] ?? doc.blocks?.["text:summary"]}
      className={cn(
        "text-[#22282f] print:text-black",
        variant === "lede"
          ? "text-[calc(14px*var(--resume-type-scale))] leading-[1.55]"
          : "text-[calc(12.5px*var(--resume-type-scale))] leading-[1.6]",
      )}
    />
  );

  if (variant === "labelled" || variant === "about-me") {
    return (
      <section data-canvas-children className="flex flex-col py-2" style={childGapStyle()}>
        <SectionHeading id="summary" canvas={canvas} geometry={doc.blocks?.["text:heading:summary"]}>{doc.sectionTitles?.summary || (variant === "about-me" ? "About me" : "Summary")}</SectionHeading>
        {text}
      </section>
    );
  }

  return <section data-canvas-children className="flex flex-col py-2" style={childGapStyle()}>{text}</section>;
}

function ExperienceBlock({
  doc,
  variant,
  canvas,
}: {
  doc: ComposedResume;
  variant: string;
  canvas?: CanvasApi;
}) {
  if (!doc.roles.length) return null;
  const compact = variant === "compact";

  return (
    <section>
      <SectionHeading id="experience" canvas={canvas} geometry={doc.blocks?.["text:heading:experience"]}>{doc.sectionTitles?.experience || "Experience"}</SectionHeading>
      <ItemInsertionBoundary afterId="experience:start" doc={doc} canvas={canvas} />
      <div data-canvas-children className="flex flex-col" style={childGapStyle(compact ? 10 : 16)}>
        {doc.roles.map((role) => {
          const editRole = (field: "company" | "title" | "location" | "dates", value: string, className?: string) => (
            <Editable id={`role:${role.id}:${field}`} value={value} canvas={canvas}
              geometry={doc.blocks?.[`text:role:${role.id}:${field}`]}
              onCommit={(next) => canvas?.onEditText(`role:${role.id}:${field}`, next)} className={className} />
          );
          const dates = (
            <span className="tabular shrink-0 text-[calc(11.5px*var(--resume-type-scale))] text-[#6b7686] print:text-black">
              {editRole("dates", role.dates)}
            </span>
          );
          return (
            <Fragment key={role.id}>
            <CanvasItem id={`role:${role.id}`} canvas={canvas}
              geometry={doc.blocks?.[`role:${role.id}`]} as="article"
              className={variant === "description-grid" ? "resume-index-entry" : variant === "ledger-pairs" ? "resume-ledger-role" : undefined}>
              {variant === "ledger-pairs" ? (
                <>
                  <div className="resume-ledger-record-head">
                    <div className="resume-ledger-record-dates">{editRole("dates", role.dates)}</div>
                    <h3 className="resume-secondary">
                      {editRole("title", role.title)}
                      <span className="block">{editRole("company", role.company)}</span>
                    </h3>
                  </div>
                  {role.location ? (
                    <div className="resume-ledger-detail-row">
                      <span className="resume-ledger-detail-label">Location</span>
                      <div>{editRole("location", role.location)}</div>
                    </div>
                  ) : null}
                  <div className="resume-ledger-detail-row">
                    <span className="resume-ledger-detail-label">Description</span>
                    <BulletList
                      bullets={role.bullets}
                      className="resume-ledger-bullets"
                      canvas={canvas}
                      blocks={doc.blocks}
                      customBlocks={doc.customBlocks}
                      scope={`role:${role.id}`}
                    />
                  </div>
                </>
              ) : variant === "description-grid" ? (
                <div className="resume-index-meta">
                  <h3 className="resume-secondary font-semibold text-ink print:text-black">
                    {editRole("title", role.title)}
                    <span className="block font-semibold text-ink print:text-black">
                      {editRole("company", role.company)}
                    </span>
                  </h3>
                  {role.location ? (
                    <div className="resume-index-location">
                      {editRole("location", role.location)}
                    </div>
                  ) : null}
                  <div className="resume-index-dates">{editRole("dates", role.dates)}</div>
                </div>
              ) : variant === "dates-led" ? (
                <>
                  <div className="tabular text-[calc(11px*var(--resume-type-scale))] uppercase tracking-[0.08em] text-[#6b7686] print:text-black">
                    {editRole("dates", role.dates)}
                  </div>
                  <h3 className="resume-secondary mt-0.5 text-[calc(13.5px*var(--resume-type-scale))] font-semibold text-ink print:text-black">
                    {editRole("title", role.title)}
                    <span className="font-normal text-[#6b7686] print:text-black">
                      {" at "}
                      {editRole("company", role.company)}
                    </span>
                  </h3>
                </>
              ) : variant === "title-led" ? (
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="resume-secondary text-[calc(13.5px*var(--resume-type-scale))] font-semibold text-ink print:text-black">
                    {editRole("title", role.title)}
                    <span className="font-normal text-[#6b7686] print:text-black">
                      {" · "}
                      {editRole("company", role.company)}
                    </span>
                  </h3>
                  {dates}
                </div>
              ) : compact ? (
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="resume-secondary text-[calc(13px*var(--resume-type-scale))] text-ink print:text-black">
                    <span className="font-semibold">{editRole("company", role.company)}</span>
                    <span className="text-[#6b7686] print:text-black">
                      {" — "}
                      {editRole("title", role.title)}
                    </span>
                  </h3>
                  {dates}
                </div>
              ) : (
                <>
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="resume-secondary text-[calc(13.5px*var(--resume-type-scale))] font-semibold text-ink print:text-black">
                      {editRole("company", role.company)}
                      <span className="font-normal text-[#6b7686] print:text-black">
                        {" · "}
                        {editRole("title", role.title)}
                      </span>
                    </h3>
                    {dates}
                  </div>
                  {role.location ? (
                    <div className="mt-0.5 text-[calc(11.5px*var(--resume-type-scale))] text-faint print:text-black">
                      {editRole("location", role.location)}
                    </div>
                  ) : null}
                </>
              )}

              {variant !== "ledger-pairs" ? (
                <BulletList
                  bullets={role.bullets}
                  className={variant === "description-grid" ? "resume-index-description" : compact ? "mt-1" : "mt-2"}
                  canvas={canvas}
                  blocks={doc.blocks}
                  customBlocks={doc.customBlocks}
                  scope={`role:${role.id}`}
                />
              ) : null}

            </CanvasItem>
            <ItemInsertionBoundary afterId={`role:${role.id}`} doc={doc} canvas={canvas} />
            </Fragment>
          );
        })}
      </div>
    </section>
  );
}

function ProjectUrl({ projectId, url, className, canvas, geometry }: { projectId: string; url: string; className?: string; canvas?: CanvasApi; geometry?: BlockGeometry }) {
  const flowId = `projectUrl:${projectId}`;
  const selectionId = `text:project:${projectId}:url`;
  const { render, fragment } = useFragment(flowId);
  if (!url || !render) return null;
  const resolvedGeometry = canvas?.geometry[selectionId] ?? geometry ?? DEFAULT_GEOMETRY;
  const label = resolvedGeometry.textValue?.trim() || url.replace(/^https?:\/\//, "");
  return (
    <div data-canvas-item={flowId} data-fragment={fragment}>
      <a
        className={className}
        href={normalizeLinkHref(url)}
        target="_blank"
        rel="noreferrer noopener"
        onClickCapture={canvas && canvas.tool !== "text" ? (event) => {
          if (event.metaKey || event.ctrlKey) return;
          event.preventDefault();
          event.stopPropagation();
          canvas.onSelect(selectionId);
        } : undefined}
        onClick={canvas ? (event) => {
          event.stopPropagation();
          if (event.metaKey || event.ctrlKey) return;
          event.preventDefault();
          canvas.onSelect(selectionId);
        } : undefined}
      >
        <Editable
          id={`project:${projectId}:url`}
          value={label}
          canvas={canvas}
          geometry={resolvedGeometry}
          onCommit={(textValue) => canvas?.onGeometry(selectionId, { ...resolvedGeometry, textValue })}
        />
      </a>
    </div>
  );
}

function ProjectsBlock({
  doc,
  variant,
  canvas,
}: {
  doc: ComposedResume;
  variant: string;
  canvas?: CanvasApi;
}) {
  if (!doc.projects.length) return null;

  return (
    <section>
      <SectionHeading id="projects" canvas={canvas} geometry={doc.blocks?.["text:heading:projects"]}>{doc.sectionTitles?.projects || "Selected work"}</SectionHeading>
      <ItemInsertionBoundary afterId="projects:start" doc={doc} canvas={canvas} />
      <div data-canvas-children className="flex flex-col" style={childGapStyle(variant === "compact" ? 6 : 14)}>
        {doc.projects.map((p) => {
          const editProject = (field: "name" | "your_role" | "summary" | "dates", value: string) => (
            <Editable id={`project:${p.id}:${field}`} value={value} canvas={canvas}
              geometry={doc.blocks?.[`text:project:${p.id}:${field}`]}
              onCommit={(next) => canvas?.onEditText(`project:${p.id}:${field}`, next)} />
          );
          if (variant === "ledger-pairs") {
            return (
              <Fragment key={p.id}>
              <CanvasItem id={`project:${p.id}`} canvas={canvas}
                geometry={doc.blocks?.[`project:${p.id}`]} as="article"
                className="resume-ledger-role">
                <div className="resume-ledger-record-head">
                  <div className="resume-ledger-record-dates">{p.dates ? editProject("dates", p.dates) : null}</div>
                  <h3 className="resume-secondary">
                    {editProject("name", p.name)}
                    {p.yourRole ? <span className="block">{editProject("your_role", p.yourRole)}</span> : null}
                  </h3>
                </div>
                {p.summary ? (
                  <div className="resume-ledger-detail-row">
                    <span className="resume-ledger-detail-label">Summary</span>
                    <p>{editProject("summary", p.summary)}</p>
                  </div>
                ) : null}
                <div className="resume-ledger-detail-row">
                  <span className="resume-ledger-detail-label">Description</span>
                  <div>
                    <BulletList
                      bullets={p.bullets}
                      className="resume-ledger-bullets"
                      canvas={canvas}
                      blocks={doc.blocks}
                      customBlocks={doc.customBlocks}
                      scope={`project:${p.id}`}
                    />
                    <ProjectUrl projectId={p.id} url={p.url} className="resume-ledger-url" canvas={canvas} geometry={doc.blocks?.[`text:project:${p.id}:url`]} />
                  </div>
                </div>
              </CanvasItem>
              <ItemInsertionBoundary afterId={`project:${p.id}`} doc={doc} canvas={canvas} />
              </Fragment>
            );
          }
          if (variant === "description-grid") {
            return (
              <Fragment key={p.id}>
              <CanvasItem id={`project:${p.id}`} canvas={canvas}
                geometry={doc.blocks?.[`project:${p.id}`]} as="article"
                className="resume-index-entry">
                <div className="resume-index-meta">
                  <h3 className="resume-secondary font-semibold text-ink print:text-black">
                    {editProject("name", p.name)}
                    {p.yourRole ? (
                      <span className="block font-semibold text-ink print:text-black">
                        {editProject("your_role", p.yourRole)}
                      </span>
                    ) : null}
                  </h3>
                  {p.dates ? <div className="resume-index-dates">{editProject("dates", p.dates)}</div> : null}
                </div>
                <div data-canvas-children className="resume-index-description">
                  {p.summary ? <p>{editProject("summary", p.summary)}</p> : null}
                  <BulletList
                    bullets={p.bullets}
                    canvas={canvas}
                    blocks={doc.blocks}
                    customBlocks={doc.customBlocks}
                    scope={`project:${p.id}`}
                  />
                  <ProjectUrl projectId={p.id} url={p.url} canvas={canvas} geometry={doc.blocks?.[`text:project:${p.id}:url`]} />
                </div>
              </CanvasItem>
              <ItemInsertionBoundary afterId={`project:${p.id}`} doc={doc} canvas={canvas} />
              </Fragment>
            );
          }
          if (variant === "compact") {
            return (
              <Fragment key={p.id}>
              <CanvasItem
                id={`project:${p.id}`}
                canvas={canvas}
                geometry={doc.blocks?.[`project:${p.id}`]}
                className="flex items-baseline justify-between gap-4 text-[calc(12.5px*var(--resume-type-scale))] text-[#22282f] print:text-black"
              >
                <span>
                  <span className="resume-secondary font-semibold text-ink print:text-black">
                    {editProject("name", p.name)}
                  </span>
                  {p.yourRole ? <>{" — "}{editProject("your_role", p.yourRole)}</> : ""}
                </span>
                {p.dates ? (
                  <span className="tabular shrink-0 text-[calc(11.5px*var(--resume-type-scale))] text-[#6b7686] print:text-black">
                    {editProject("dates", p.dates)}
                  </span>
                ) : null}
              </CanvasItem>
              <ItemInsertionBoundary afterId={`project:${p.id}`} doc={doc} canvas={canvas} />
              </Fragment>
            );
          }

          return (
            <Fragment key={p.id}>
            <CanvasItem id={`project:${p.id}`} canvas={canvas}
              geometry={doc.blocks?.[`project:${p.id}`]} as="article">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="resume-secondary text-[calc(13.5px*var(--resume-type-scale))] font-semibold text-ink print:text-black">
                  {editProject("name", p.name)}
                  {p.yourRole ? (
                    <span className="font-normal text-[#6b7686] print:text-black">
                      {" · "}
                      {editProject("your_role", p.yourRole)}
                    </span>
                  ) : null}
                </h3>
                {p.dates ? (
                  <span className="tabular shrink-0 text-[calc(11.5px*var(--resume-type-scale))] text-[#6b7686] print:text-black">
                    {editProject("dates", p.dates)}
                  </span>
                ) : null}
              </div>

              {p.summary ? (
                <p className="mt-1 text-[calc(12.5px*var(--resume-type-scale))] leading-[1.55] text-[#22282f] print:text-black">
                  {editProject("summary", p.summary)}
                </p>
              ) : null}

              <BulletList
                bullets={p.bullets}
                className="mt-1.5"
                canvas={canvas}
                blocks={doc.blocks}
                customBlocks={doc.customBlocks}
                scope={`project:${p.id}`}
              />

              <ProjectUrl
                projectId={p.id}
                url={p.url}
                canvas={canvas}
                geometry={doc.blocks?.[`text:project:${p.id}:url`]}
                className={cn(
                  "mt-1 inline-block text-[calc(11.5px*var(--resume-type-scale))] text-accent-ink underline-offset-2 hover:underline print:text-black",
                  variant === "linked" && "underline",
                )}
              />
            </CanvasItem>
            <ItemInsertionBoundary afterId={`project:${p.id}`} doc={doc} canvas={canvas} />
            </Fragment>
          );
        })}
      </div>
    </section>
  );
}

function SkillsBlock({ doc, variant, canvas }: { doc: ComposedResume; variant: string; canvas?: CanvasApi }) {
  if (!doc.skills.length) return null;
  const skill = (item: string) => {
    const encoded = encodeURIComponent(item);
    const id = `skillName:${encoded}:name`;
    return <Editable id={id} value={item} canvas={canvas} geometry={doc.blocks?.[`text:${id}`]}
      onCommit={(value) => canvas?.onEditText(id, value)} />;
  };

  if (variant === "flat") {
    return (
      <section data-canvas-children className="flex flex-col" style={childGapStyle()}>
        <SectionHeading id="skills" canvas={canvas} geometry={doc.blocks?.["text:heading:skills"]}>{doc.sectionTitles?.skills || "Skills"}</SectionHeading>
        <p className="text-[calc(12.5px*var(--resume-type-scale))] leading-[1.5] text-[#22282f] print:text-black">
          {doc.skills.flatMap((g) => g.items).map((item, index, all) => (
            <Fragment key={item}>{skill(item)}{index < all.length - 1 ? ", " : ""}</Fragment>
          ))}
        </p>
      </section>
    );
  }

  if (variant === "ledger-row") {
    return (
      <section>
        <SectionHeading id="skills" canvas={canvas} geometry={doc.blocks?.["text:heading:skills"]}>{doc.sectionTitles?.skills || "Skills"}</SectionHeading>
        <dl data-canvas-children className="resume-ledger-skill-grid" style={childGapStyle()}>
          {doc.skills.map((g) => (
            <CanvasItem key={g.group} id={`skillGroup:${encodeURIComponent(g.group)}`} canvas={canvas}
              geometry={doc.blocks?.[`skillGroup:${encodeURIComponent(g.group)}`]}
              className="resume-ledger-skill">
              <dt className="resume-secondary">{g.group}</dt>
              <dd>{g.items.map((item, index) => <Fragment key={item}>{skill(item)}{index < g.items.length - 1 ? <br /> : null}</Fragment>)}</dd>
            </CanvasItem>
          ))}
        </dl>
      </section>
    );
  }

  if (variant === "atelier-groups") {
    return (
      <section>
        <SectionHeading id="skills" canvas={canvas} geometry={doc.blocks?.["text:heading:skills"]}>{doc.sectionTitles?.skills || "Skills"}</SectionHeading>
        <dl data-canvas-children className="resume-atelier-skills" style={childGapStyle(14)}>
          {doc.skills.map((g) => (
            <CanvasItem key={g.group} id={`skillGroup:${encodeURIComponent(g.group)}`} canvas={canvas}
              geometry={doc.blocks?.[`skillGroup:${encodeURIComponent(g.group)}`]}>
              <dt className="resume-secondary">{g.group}</dt>
              <dd>
                <ul>
                  {g.items.map((item) => <li key={item}>{skill(item)}</li>)}
                </ul>
              </dd>
            </CanvasItem>
          ))}
        </dl>
      </section>
    );
  }

  if (variant === "matrix") {
    return (
      <section>
        <SectionHeading id="skills" canvas={canvas} geometry={doc.blocks?.["text:heading:skills"]}>{doc.sectionTitles?.skills || "Skills"}</SectionHeading>
        <dl data-canvas-children className="resume-index-skill-matrix" style={childGapStyle()}>
          {doc.skills.map((g) => (
            <CanvasItem key={g.group} id={`skillGroup:${encodeURIComponent(g.group)}`} canvas={canvas}
              geometry={doc.blocks?.[`skillGroup:${encodeURIComponent(g.group)}`]}>
              <dt className="sr-only">{g.group}</dt>
              <dd>{g.items.map((item) => <span className="block" key={item}>{skill(item)}</span>)}</dd>
            </CanvasItem>
          ))}
        </dl>
      </section>
    );
  }

  return (
    <section>
      <SectionHeading id="skills" canvas={canvas} geometry={doc.blocks?.["text:heading:skills"]}>{doc.sectionTitles?.skills || "Skills"}</SectionHeading>
      <dl
        data-canvas-children
        className={cn(
          variant === "columns" ? "grid grid-cols-2 gap-x-6" : "flex flex-col",
        )}
        style={childGapStyle(6)}
      >
        {doc.skills.map((g) => (
          <CanvasItem key={g.group} id={`skillGroup:${encodeURIComponent(g.group)}`} canvas={canvas}
            geometry={doc.blocks?.[`skillGroup:${encodeURIComponent(g.group)}`]}
            className="flex gap-2 text-[calc(12.5px*var(--resume-type-scale))] leading-[1.5]">
            <dt className="resume-secondary shrink-0 font-semibold text-ink print:text-black">
              {g.group}:
            </dt>
            <dd className="text-[#22282f] print:text-black">{g.items.map((item, index) => <Fragment key={item}>{skill(item)}{index < g.items.length - 1 ? ", " : ""}</Fragment>)}</dd>
          </CanvasItem>
        ))}
      </dl>
    </section>
  );
}

function EducationBlock({ doc, variant, canvas }: { doc: ComposedResume; variant: string; canvas?: CanvasApi }) {
  if (!doc.education.length) return null;

  return (
    <section>
      <SectionHeading id="education" canvas={canvas} geometry={doc.blocks?.["text:heading:education"]}>{doc.sectionTitles?.education || "Education"}</SectionHeading>
      <ItemInsertionBoundary afterId="education:start" doc={doc} canvas={canvas} />
      <div data-canvas-children className={variant === "ledger-pairs" ? "resume-ledger-education-grid" : "flex flex-col"} style={childGapStyle(variant === "compact" ? 2 : 6)}>
        {doc.education.map((e) => {
          const editEducation = (field: "school" | "degree" | "field" | "dates", value: string) => (
            <Editable
              id={`education:${e.id}:${field}`}
              value={value}
              canvas={canvas}
              geometry={doc.blocks?.[`text:education:${e.id}:${field}`]}
              onCommit={(next) => canvas?.onEditText(`education:${e.id}:${field}`, next)}
            />
          );
          return (
            <Fragment key={e.id}>
            <CanvasItem
              id={`education:${e.id}`}
              canvas={canvas}
              geometry={doc.blocks?.[`education:${e.id}`]}
              className={cn(
                "flex items-baseline justify-between gap-4",
                variant === "degree-led" && "resume-degree-led flex-col items-start gap-0",
                variant === "stacked-detail" && "resume-index-education flex-col items-start gap-0",
                variant === "ledger-pairs" && "resume-ledger-education",
              )}
            >
              {variant === "ledger-pairs" ? (
                <>
                  <div className="resume-ledger-record-dates">{editEducation("dates", e.dates)}</div>
                  <div>
                    <span className="resume-secondary block font-semibold text-ink print:text-black">{editEducation("school", e.school)}</span>
                    {e.degree || e.field ? <span className="block">{e.degree ? editEducation("degree", e.degree) : null}{e.degree && e.field ? ", " : null}{e.field ? editEducation("field", e.field) : null}</span> : null}
                  </div>
                </>
              ) : (
              <div className="text-[calc(12.5px*var(--resume-type-scale))] text-[#22282f] print:text-black">
                {variant === "stacked-detail" ? (
                  <>
                    <span className="resume-secondary block font-semibold text-ink print:text-black">
                      {editEducation("school", e.school)}
                    </span>
                    {e.degree || e.field ? (
                      <span className="block">
                        {e.degree ? editEducation("degree", e.degree) : null}
                        {e.degree && e.field ? ", " : null}
                        {e.field ? editEducation("field", e.field) : null}
                      </span>
                    ) : null}
                    <span className="resume-index-dates block">{editEducation("dates", e.dates)}</span>
                  </>
                ) : variant === "degree-led" ? (
                  <>
                    <span className="resume-secondary font-semibold text-ink print:text-black">
                      {e.degree ? editEducation("degree", e.degree) : e.field ? editEducation("field", e.field) : editEducation("school", e.school)}
                    </span>
                    {e.degree && e.field ? <>{", "}{editEducation("field", e.field)}</> : null}
                    {(e.degree || e.field) && e.school ? <>{", "}{editEducation("school", e.school)}</> : null}
                  </>
                ) : <>
                  <span className="resume-secondary font-semibold text-ink print:text-black">
                    {editEducation("school", e.school)}
                  </span>
                  {e.degree || e.field ? (
                  <>
                    {" — "}
                    {e.degree ? editEducation("degree", e.degree) : null}
                    {e.degree && e.field ? ", " : null}
                    {e.field ? editEducation("field", e.field) : null}
                  </>
                  ) : null}
                </>}
              </div>
              )}
              {variant === "stacked-detail" || variant === "ledger-pairs" ? null : (
                <span className="tabular shrink-0 text-[calc(11.5px*var(--resume-type-scale))] text-[#6b7686] print:text-black">
                  {editEducation("dates", e.dates)}
                </span>
              )}
            </CanvasItem>
            <ItemInsertionBoundary afterId={`education:${e.id}`} doc={doc} canvas={canvas} />
            </Fragment>
          );
        })}
      </div>
    </section>
  );
}

/* ========================================================================== */
/* document                                                                    */
/* ========================================================================== */

export function ResumeDocument({
  page,
  doc,
  className,
  templates = DEFAULT_TEMPLATES,
  canvas,
}: {
  doc: ComposedResume;
  className?: string;
  templates?: Templates;
  canvas?: CanvasApi;
  /**
   * One page's worth of the document. Omit it and the whole document renders
   * as a single, growing sheet — which is what the share page wants, and what
   * the editor measures against before it knows where the breaks fall.
   */
  page?: PlacedUnit[];
}) {
  const spec = BEHAVIORS[doc.behavior];
  const activeTemplate = resolveDocTemplate(templates.doc);
  const t = (k: Parameters<typeof sectionTemplate>[1]) => sectionTemplate(templates, k);
  const summaryVariant = t("summary");

  const bodies: Record<SectionKey, React.ReactNode> = {
    summary: summaryVariant === "embedded" ? null : <SummaryBlock doc={doc} variant={summaryVariant} canvas={canvas} />,
    experience: (
      <ExperienceBlock doc={doc} variant={t("experience")} canvas={canvas} />
    ),
    projects: (
      <ProjectsBlock doc={doc} variant={t("projects")} canvas={canvas} />
    ),
    skills: <SkillsBlock doc={doc} variant={t("skills")} canvas={canvas} />,
    education: <EducationBlock doc={doc} variant={t("education")} canvas={canvas} />,
  };

  // Snapshots published before section ordering existed fall back to the
  // behavior's default order.
  const order = (doc.order ?? spec.layout.order) as SectionKey[];
  const pageGap = doc.style?.sectionGap ?? 12;
  const legacyPagePadding = doc.style?.pagePadding ?? 48;
  const pagePaddingHorizontal = doc.style?.pagePaddingHorizontal ?? legacyPagePadding;
  const pagePaddingVertical = doc.style?.pagePaddingVertical ?? legacyPagePadding;
  const pageSize = doc.style?.pageSize ?? "a4";
  // A paginated page is exactly one sheet; an unpaginated one grows.
  const sheet = pageSize === "letter"
    ? { width: "8.5in", height: "11in" }
    : { width: "210mm", height: "297mm" };
  const pageDimensions: React.CSSProperties = page
    ? sheet
    : { width: sheet.width, minHeight: sheet.height };
  const slice = useMemo(() => (page ? pageSlice(page) : null), [page]);
  const primaryFont = doc.style?.primaryFont ?? doc.style?.font ?? "sans";
  const secondaryFont = doc.style?.secondaryFont ?? primaryFont;
  const baseFontSize = doc.style?.baseFontSize ?? DOCUMENT_BASE_FONT_SIZE;
  const pageLetterSpacing = doc.style?.letterSpacing ?? 0;
  const displayLetterSpacing = doc.style?.displayLetterSpacing ?? 0;
  const textColor = doc.style?.textColor;
  const googleFonts = [...new Set([primaryFont, secondaryFont]
    .filter((font) => font.startsWith("google:"))
    .map((font) => font.slice(7)))];
  const customBlocks = doc.customBlocks ?? [];
  const renderInsertedAfter = (afterId: string, seen = new Set<string>()): React.ReactNode => customBlocks
    .filter((block) => block.afterId === afterId && !seen.has(block.id))
    .map((block) => {
      const nextSeen = new Set(seen).add(block.id);
      const canvasId = `custom:${block.id}`;
      return <Fragment key={block.id}>
        <Block id={canvasId} canvas={canvas} geometry={doc.blocks?.[canvasId]}>
          <CustomBlockView block={block} canvas={canvas} />
        </Block>
        <InsertionPoint afterId={canvasId} canvas={canvas} />
        {renderInsertedAfter(canvasId, nextSeen)}
      </Fragment>;
    });

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!canvas || !canvas.selected) return;

    // Formatting shortcuts act on the selected canvas text leaf (or leaves),
    // including when the leaf itself has focus. This keeps the familiar
    // editor shortcuts independent of whichever toolbar surface is visible.
    const formatKey = (e.metaKey || e.ctrlKey) && !e.altKey
      ? e.key.toLowerCase()
      : null;
    if (formatKey === "b" || formatKey === "i" || formatKey === "u" || (formatKey === "x" && e.shiftKey)) {
      const selectedIds = canvas.selectedIds?.length
        ? canvas.selectedIds
        : [canvas.selected];
      const textIds = selectedIds.filter((id) => id.startsWith("text:"));
      if (textIds.length) {
        e.preventDefault();
        e.stopPropagation();
        const primary = canvas.geometry[textIds[0]] ?? doc.blocks?.[textIds[0]] ?? DEFAULT_GEOMETRY;
        const active = formatKey === "b"
          ? (primary.fontWeight ?? 400) >= 600
          : formatKey === "i"
            ? primary.fontStyle === "italic"
            : formatKey === "u"
              ? primary.textDecoration === "underline"
              : Boolean(primary.textStrike);
        for (const id of textIds) {
          const geometry = canvas.geometry[id] ?? doc.blocks?.[id] ?? DEFAULT_GEOMETRY;
          canvas.onGeometry(id, formatKey === "b"
            ? { ...geometry, fontWeight: active ? undefined : 700 }
            : formatKey === "i"
              ? { ...geometry, fontStyle: active ? undefined : "italic" }
              : formatKey === "u"
                ? { ...geometry, textDecoration: active ? undefined : "underline" }
                : { ...geometry, textStrike: active ? undefined : true });
        }
        return;
      }
    }

    // Every branch below moves or resizes something, which is the panels' job
    // now; arrow keys fall through to the browser.
    if (canvas.layoutLocked) return;

    const target = e.target as HTMLElement;
    if (
      target !== e.currentTarget &&
      target.closest("[contenteditable='true'], input, textarea, select, button, a, [role='slider']")
    ) {
      return;
    }

    if (e.key === "Escape") {
      canvas.onSelect(null);
      return;
    }
    if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) return;

    if (canvas.selected === "profileContact:row") {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const profileVariant = t("profile");
      const profileDefaultAlignment =
        profileVariant === "centered"
          ? "center"
          : profileVariant === "split"
            ? "right"
            : "left";
      const geometry =
        canvas.geometry["profileContact:row"] ??
        doc.blocks?.["profileContact:row"] ??
        {
          ...DEFAULT_GEOMETRY,
          alignment:
            canvas.geometry.profile?.alignment ??
            doc.blocks?.profile?.alignment ??
            profileDefaultAlignment,
        };
      const alignments = ["left", "center", "right"] as const;
      const current = Math.max(0, alignments.indexOf(
        (geometry.alignment ?? "left") as (typeof alignments)[number],
      ));
      const next = Math.max(
        0,
        Math.min(alignments.length - 1, current + (e.key === "ArrowLeft" ? -1 : 1)),
      );
      e.preventDefault();
      canvas.onGeometry("profileContact:row", {
        ...geometry,
        alignment: alignments[next],
      });
      return;
    }

    const contactItemSelected =
      canvas.selected.startsWith("profileContact:") ||
      canvas.selected.startsWith("profileLink:");
    if (contactItemSelected && e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;

    const selector = canvas.selected.includes(":") ? "[data-canvas-item]" : "[data-block]";
    const selected = e.currentTarget.querySelector<HTMLElement>(
      canvas.selected.includes(":")
        ? `[data-canvas-item="${CSS.escape(canvas.selected)}"]`
        : `[data-block="${CSS.escape(canvas.selected)}"]`,
    );
    if (!selected) return;

    const siblings = Array.from(selected.parentElement?.querySelectorAll<HTMLElement>(`:scope > ${selector}`) ?? []);
    const index = siblings.indexOf(selected);
    const dir: -1 | 1 = e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 1;
    const sibling = siblings[index + dir];
    if (index < 0 || !sibling) return;

    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const a = selected.getBoundingClientRect();
      const b = sibling.getBoundingClientRect();
      const overlapsVertically = Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top);
      if (!overlapsVertically) return;
    }

    e.preventDefault();
    canvas.onReorder(canvas.selected, dir);
  };

  const renderSection = (key: SectionKey) =>
    bodies[key] ? (
      <Fragment key={key}>
        <Block id={key} canvas={canvas} geometry={doc.blocks?.[key]}>{bodies[key]}</Block>
        <InsertionPoint afterId={key} canvas={canvas} />
        {renderInsertedAfter(key)}
      </Fragment>
    ) : null;
  const renderAtelierSection = (key: SectionKey) => order.includes(key) ? renderSection(key) : null;

  return (
    <>
      {googleFonts.length ? (
        <link
          rel="stylesheet"
          href={`https://fonts.googleapis.com/css2?${googleFonts.map((font) => `family=${encodeURIComponent(font).replace(/%20/g, "+")}`).join("&")}&display=swap`}
        />
      ) : null}
      <article
      tabIndex={canvas ? 0 : undefined}
      onKeyDown={canvas ? onKeyDown : undefined}
      onClickCapture={canvas ? (event) => {
        // The canvas is an editing surface: an ordinary click must stay in the
        // document so it can select or edit. Opening a destination is an
        // explicit modified gesture, matching design tools on macOS/Windows.
        if ((event.target as HTMLElement).closest("a") && !event.metaKey && !event.ctrlKey) {
          event.preventDefault();
        }
      } : undefined}
      onMouseDownCapture={canvas ? (event) => {
        // Browser word selection starts on the second mousedown, before the
        // dblclick event. Cancel it while drilling in Select mode, but leave
        // active text editors to the browser's native word selection.
        if (event.detail > 1 && !(event.target as HTMLElement).closest('[data-editing="true"]')) {
          event.preventDefault();
        }
      } : undefined}
      onDoubleClickCapture={canvas ? (event) => {
        if (!(event.target as HTMLElement).closest('[data-editing="true"]')) event.preventDefault();
      } : undefined}
      onClick={canvas ? (event) => {
        const target = event.target as HTMLElement;
        if (
          target.closest(
            "[data-block], [data-canvas-item], [role='slider'], a, button, input, textarea, select, [contenteditable='true']",
          )
        ) {
          return;
        }
        canvas.onSelect(null);
      } : undefined}
      style={{
        background: bgColor(doc.style?.background),
        fontFamily: fontFamilyCss(primaryFont),
        "--resume-secondary": fontFamilyCss(secondaryFont),
        "--resume-type-scale":
          (baseFontSize / RESUME_TYPE_SCALE_REFERENCE) * (activeTemplate.presentation?.textScale ?? 1),
        "--atelier-page-gap": `${pageGap}px`,
        "--resume-display-tracking": `${displayLetterSpacing}px`,
        "--resume-font-color": textColor,
        letterSpacing: pageLetterSpacing ? `${pageLetterSpacing}px` : undefined,
        paddingTop: pagePaddingVertical,
        paddingRight: pagePaddingHorizontal,
        paddingBottom: pagePaddingVertical,
        paddingLeft: pagePaddingHorizontal,
        ...pageDimensions,
      } as React.CSSProperties}
      data-page-size={pageSize}
      data-template={activeTemplate.id}
      className={cn(
        "print-doc relative mx-auto box-border overflow-hidden text-ink outline-none",
        canvas && "select-none",
        displayLetterSpacing !== 0 && "resume-display-tracking",
        textColor && "resume-custom-font-color",
        "rounded-none shadow-paper",
        googleFonts.length ? undefined : DOC_FONT[primaryFont],
        className,
      )}
    >
      <Band
        where={doc.style?.band ?? "none"}
        color={doc.style?.bandColor ?? "#0d111b"}
      />

      <PageSliceContext.Provider value={slice}>
      <div className="flex flex-col" style={{ gap: pageGap }}>
        <Block id="profile" canvas={canvas} geometry={doc.blocks?.profile}>
          <Header doc={doc} variant={t("profile")} canvas={canvas} />
        </Block>
        <InsertionPoint afterId="profile" canvas={canvas} />
        {renderInsertedAfter("profile")}

        {activeTemplate.id === "atelier-columns" ? (
          <div className="resume-atelier-rails">
            <aside className="resume-atelier-left">
              {renderAtelierSection("education")}
              {renderAtelierSection("skills")}
            </aside>
            <main className="resume-atelier-right">
              {renderAtelierSection("summary")}
              {renderAtelierSection("experience")}
              {renderAtelierSection("projects")}
            </main>
          </div>
        ) : order.map(renderSection)}
      </div>
      </PageSliceContext.Provider>
      </article>
    </>
  );
}

export { monthYear };
