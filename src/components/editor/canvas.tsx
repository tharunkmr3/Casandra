"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { ResumeDocument, type CanvasApi } from "@/components/resume-document";
import { usePageFlow } from "./use-page-flow";
import type { Page } from "@/lib/engine/paginate";
import { Toolbar, type ToolId } from "./toolbar";
import { resolveEscape } from "./canvas-selection";
import type { Templates } from "@/lib/templates";
import type { ComposedResume } from "@/lib/types";
import { CompanyMark } from "./company-mark";
import { PANEL_HEADER } from "./editor-ui";
import { cn } from "@/lib/utils";
import { FitScoreDonut } from "./fit-score-donut";

/* ==========================================================================
   One canvas, one coordinate space.

   Every resume lives in a single unscaled "world" laid out top to bottom.
   Zooming out and zooming in are the same thing — a camera (x, y, k) over
   that world — so there is never a swap between two different renders and
   the transition can be a single composited transform. That is what makes
   it read as Apple-smooth rather than as a view change.
   ========================================================================== */

const PAGE = {
  a4: { width: (210 / 25.4) * 96, height: (297 / 25.4) * 96 },
  letter: { width: 8.5 * 96, height: 11 * 96 },
} as const;

/** World-space metrics. Screen-space chrome counter-scales by `--inv-k`. */
const ROW_PAD_X = 72;
const ROW_PAD_BOTTOM = 76;
const PAGE_GAP = 44;
const HEADER_BAND = 44;
const HEADER_TO_PAGE = 26;

const FOCUS_MARGIN = 48;
const OVERVIEW_MARGIN = 72;
const VIEWPORT_PAD = 44;

const MIN_SCALE = 0.06;
const MAX_SCALE = 2;

/** iOS's own zoom curve. Long tail, no overshoot, decelerates into place. */
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const ZOOM_MS = 620;
/** A focus nudge is a correction, not a journey — keep it short. */
const NUDGE_MS = 260;
const INTRO_DELAY = 300;
const HOLD_MS = 190;

type Camera = { x: number; y: number; k: number };
/** What the camera is aimed at, and whether the reader has taken the wheel. */
type Intent = { mode: "overview" | "focus"; id: string; panned: boolean };
type RowMetrics = {
  top: number;
  height: number;
  pageLeft: number;
  pageWidth: number;
  /** Right edge of the last real page, excluding the add-page placeholder. */
  pagesRight: number;
};
type Metrics = { worldW: number; worldH: number; rows: Record<string, RowMetrics> };
/** The rectangle of world the camera is allowed to show, in world px. */
type Bounds = { left: number; top: number; right: number; bottom: number };

type CanvasDoc = {
  id: string;
  title: string;
  doc: ComposedResume;
  templates: Templates;
  pageCount?: number;
};

const EMPTY_METRICS: Metrics = { worldW: 1, worldH: 1, rows: {} };

/**
 * Layout offsets, not rects: `offsetLeft`/`offsetTop` ignore transforms, so
 * the world stays measurable while the camera is mid-flight.
 */
const offsetIn = (element: HTMLElement, root: HTMLElement) => {
  let left = 0;
  let top = 0;
  let node: HTMLElement | null = element;
  while (node && node !== root) {
    left += node.offsetLeft;
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return { left, top };
};

const worldBounds = (metrics: Metrics): Bounds =>
  ({ left: 0, top: 0, right: metrics.worldW, bottom: metrics.worldH });

/** The one resume a focused camera is allowed to roam over, and nothing past it. */
const rowBounds = (metrics: Metrics, id: string): Bounds | null => {
  const row = metrics.rows[id];
  return row
    ? { left: 0, top: row.top, right: row.pagesRight, bottom: row.top + row.height }
    : null;
};

/**
 * Keeps the camera over `bounds` and no further. Along an axis where the
 * bounded region is smaller than the viewport there is nothing to pan, so the
 * region is pinned instead — centred vertically, and to the leading edge
 * horizontally, because a left-aligned wall of documents reads as a shelf
 * while a centred one drifts as you add resumes.
 */
const clampCamera = (
  camera: Camera,
  bounds: Bounds,
  vw: number,
  vh: number,
  pad = VIEWPORT_PAD,
): Camera => {
  const k = Math.min(MAX_SCALE, Math.max(MIN_SCALE, camera.k));
  const w = (bounds.right - bounds.left) * k;
  const h = (bounds.bottom - bounds.top) * k;
  const originX = -bounds.left * k;
  const originY = -bounds.top * k;
  const x = w + pad * 2 <= vw
    ? originX + pad
    : Math.min(originX + pad, Math.max(originX + vw - w - pad, camera.x));
  const y = h + pad * 2 <= vh
    ? originY + (vh - h) / 2
    : Math.min(originY + pad, Math.max(originY + vh - h - pad, camera.y));
  return { x, y, k };
};

export function Canvas({
  doc,
  fitScore,
  templates,
  canvas,
  onTemplates,
  allDocuments,
  allView = false,
  onAllView,
  onResumeTitle,
  onAddPage,
  resumeId,
  onOpenResume,
  onReorderResumes,
  tool,
  onTool,
  toolbar,
}: {
  doc: ComposedResume;
  fitScore: number;
  templates: Templates;
  canvas: CanvasApi;
  onTemplates: (t: Templates) => void;
  allDocuments?: CanvasDoc[];
  allView?: boolean;
  onAllView?: () => void;
  onResumeTitle?: (id: string, title: string) => void;
  onAddPage?: (id: string) => void;
  resumeId?: string;
  onOpenResume?: (id: string) => void;
  onReorderResumes?: (ids: string[]) => void;
  tool: ToolId;
  onTool: (tool: ToolId) => void;
  /** Everything the toolbar needs that only the editor knows. */
  toolbar: Omit<React.ComponentProps<typeof Toolbar>, "tool" | "onTool" | "templates" | "onTemplates">;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const rowsRef = useRef(new Map<string, HTMLElement>());
  const metricsRef = useRef<Metrics>(EMPTY_METRICS);
  const cameraRef = useRef<Camera>({ x: 0, y: 0, k: 0.3 });
  const intentRef = useRef<Intent>({ mode: "overview", id: "", panned: false });
  const animationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animatingRef = useRef(false);

  const [scale, setScale] = useState(0.3);
  const [pagesById, setPagesById] = useState<Record<string, Page[]>>({});
  // Which resume is selected as a whole. Only meaningful zoomed out, where a
  // row reads as a section rather than as the document you are working in.
  const [selectedSection, setSelectedSection] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; index: number } | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const documents = allDocuments?.length
    ? allDocuments
    : [{ id: resumeId ?? "current", title: doc.target.company, doc, templates, pageCount: 1 }];
  const activeId = resumeId ?? documents[0].id;
  const overview = allView;
  const activeTitle = documents.find((item) => item.id === activeId)?.title
    ?? doc.target.company
    ?? "Untitled resume";

  /* Text is written where it is read, so the document stays editable in place.
     What the canvas will not do is reshape itself — no grips, no handles, no
     insertion points — because structure and geometry are managed in the
     panels, and that is what keeps a designed template in shape. */
  const editableCanvas: CanvasApi = { ...canvas, layoutLocked: true, tool };

  /* ---------------------------------------------------------------- camera */

  const applyCamera = useCallback((animated: boolean, ms = ZOOM_MS) => {
    const stage = stageRef.current;
    if (!stage) return;
    const { x, y, k } = cameraRef.current;
    stage.style.transition = animated ? `transform ${ms}ms ${EASE}` : "none";
    stage.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${k})`;
    stage.style.setProperty("--inv-k", String(1 / k));
  }, []);

  const measure = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return metricsRef.current;
    const rows: Record<string, RowMetrics> = {};
    rowsRef.current.forEach((element, id) => {
      const pages = [...element.querySelectorAll<HTMLElement>("[data-canvas-page]")];
      const first = pages[0] ?? element;
      const last = pages.at(-1) ?? element;
      rows[id] = {
        top: offsetIn(element, stage).top,
        height: element.offsetHeight,
        pageLeft: offsetIn(first, stage).left,
        pageWidth: first.offsetWidth,
        pagesRight: offsetIn(last, stage).left + last.offsetWidth + ROW_PAD_X,
      };
    });
    metricsRef.current = { worldW: stage.offsetWidth, worldH: stage.offsetHeight, rows };
    return metricsRef.current;
  }, []);

  const viewportSize = () => {
    const element = viewportRef.current;
    return { vw: element?.clientWidth ?? 0, vh: element?.clientHeight ?? 0 };
  };

  /** Home: the whole shelf, using the full width of the column. */
  const overviewCamera = useCallback((metrics: Metrics): Camera => {
    const { vw, vh } = viewportSize();
    const fit = (vw - OVERVIEW_MARGIN * 2) / metrics.worldW;
    const k = Math.min(0.62, Math.max(0.08, fit));
    return clampCamera({ x: 0, y: OVERVIEW_MARGIN, k }, worldBounds(metrics), vw, vh, OVERVIEW_MARGIN);
  }, []);

  const focusCamera = useCallback((metrics: Metrics, id: string): Camera => {
    const { vw, vh } = viewportSize();
    const row = metrics.rows[id];
    const bounds = rowBounds(metrics, id);
    if (!row || !bounds) return overviewCamera(metrics);
    // Never past 1:1 — at 100% the page measures exactly what it prints.
    const k = Math.min(1, Math.max(0.2, (vw - FOCUS_MARGIN * 2) / row.pageWidth));
    return clampCamera(
      {
        x: vw / 2 - (row.pageLeft + row.pageWidth / 2) * k,
        y: VIEWPORT_PAD - row.top * k,
        k,
      },
      bounds,
      vw,
      vh,
    );
  }, [overviewCamera]);

  /** Panning and zooming are confined to whatever the camera is aimed at. */
  const activeBounds = useCallback((metrics: Metrics) => {
    const intent = intentRef.current;
    return (intent.mode === "focus" ? rowBounds(metrics, intent.id) : null) ?? worldBounds(metrics);
  }, []);

  const moveCamera = useCallback((next: Camera, animated: boolean, ms = ZOOM_MS) => {
    const { vw, vh } = viewportSize();
    const overviewPad = intentRef.current.mode === "overview" ? OVERVIEW_MARGIN : VIEWPORT_PAD;
    cameraRef.current = clampCamera(next, activeBounds(metricsRef.current), vw, vh, overviewPad);
    applyCamera(animated, ms);
    setScale(cameraRef.current.k);
    if (animationTimer.current) clearTimeout(animationTimer.current);
    animatingRef.current = animated;
    if (animated) {
      animationTimer.current = setTimeout(() => {
        animatingRef.current = false;
        if (stageRef.current) stageRef.current.style.transition = "none";
      }, ms + 40);
    }
  }, [applyCamera, activeBounds]);

  const cameraFor = useCallback((intent: Intent, metrics: Metrics) =>
    intent.mode === "overview" ? overviewCamera(metrics) : focusCamera(metrics, intent.id),
  [overviewCamera, focusCamera]);

  /**
   * The one entry point every zoom request goes through. It records the intent
   * as well as the camera, because the world keeps settling after the request:
   * fonts arrive, documents grow, pages get added. Re-deriving from the intent
   * is what keeps the camera pinned to the resume it was aimed at.
   */
  const goTo = useCallback((mode: "overview" | "focus", id: string, animated: boolean) => {
    intentRef.current = { mode, id, panned: false };
    moveCamera(cameraFor(intentRef.current, measure()), animated);
  }, [measure, moveCamera, cameraFor]);

  /* --- land zoomed out, then fly into the selected resume ---
     Deliberately re-runnable: StrictMode mounts twice, and this effect has to
     survive that by rescheduling rather than by latching a "done" flag. */
  useLayoutEffect(() => {
    goTo("overview", activeId, false);
    if (allView) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => goTo("focus", activeId, !reduce), reduce ? 0 : INTRO_DELAY);
    return () => clearTimeout(timer);
    // Intro runs once per mount. Later view changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* --- every later view change is an animated camera move --- */
  const lastView = useRef<string | null>(null);
  useEffect(() => {
    const key = allView ? "overview" : `focus:${activeId}`;
    if (lastView.current === null) {
      lastView.current = key;
      return;
    }
    if (lastView.current === key) return;
    lastView.current = key;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    goTo(allView ? "overview" : "focus", activeId, !reduce);
  }, [allView, activeId, goTo]);

  /* --- the world keeps moving under the camera; follow it ---
     A resume grows as it is edited, fonts land late, a page gets added. Unless
     the reader has taken over by panning, snap back onto the current intent so
     the focused document never drifts out from under the viewport. */
  const resync = useCallback(() => {
    const metrics = measure();
    if (animatingRef.current) return;
    const { vw, vh } = viewportSize();
    cameraRef.current = clampCamera(
      intentRef.current.panned ? { ...cameraRef.current } : cameraFor(intentRef.current, metrics),
      activeBounds(metrics),
      vw,
      vh,
      intentRef.current.mode === "overview" ? OVERVIEW_MARGIN : VIEWPORT_PAD,
    );
    applyCamera(false);
    setScale(cameraRef.current.k);
  }, [measure, cameraFor, applyCamera, activeBounds]);

  useEffect(() => {
    const stage = stageRef.current;
    const viewport = viewportRef.current;
    if (!stage || !viewport) return;
    // ResizeObserver already fires after layout, and the camera only ever
    // writes a transform, so this cannot loop. Doing it here rather than in an
    // animation frame keeps it alive in a background tab.
    const observer = new ResizeObserver(resync);
    observer.observe(stage);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [resync]);

  /* --- reordering or adding a page moves rows without resizing the world --- */
  const worldSignature = documents.map((item) => `${item.id}:${item.pageCount ?? 1}`).join("|");
  useEffect(() => {
    resync();
  }, [worldSignature, resync]);

  /* --- trackpad / wheel: pan, and pinch (ctrl+wheel) to zoom --- */
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      // From here the reader is driving; stop re-aiming at the intent.
      intentRef.current = { ...intentRef.current, panned: true };
      const camera = cameraRef.current;
      if (event.ctrlKey || event.metaKey) {
        const rect = viewport.getBoundingClientRect();
        const px = event.clientX - rect.left;
        const py = event.clientY - rect.top;
        const k = Math.min(MAX_SCALE, Math.max(MIN_SCALE, camera.k * Math.exp(-event.deltaY / 220)));
        moveCamera(
          { k, x: px - ((px - camera.x) / camera.k) * k, y: py - ((py - camera.y) / camera.k) * k },
          false,
        );
        return;
      }
      moveCamera({ ...camera, x: camera.x - event.deltaX, y: camera.y - event.deltaY }, false);
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, [moveCamera]);

  /* --- follow the caret ---
     The viewport does not scroll, so the browser cannot bring a focused field
     into view by itself. Tabbing through a long document has to move the
     camera instead, or the caret ends up somewhere nobody can see. */
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest(".print-doc")) return;
      const view = viewport.getBoundingClientRect();
      const rect = target.getBoundingClientRect();
      const margin = 72;
      const dy = rect.top < view.top + margin
        ? view.top + margin - rect.top
        : rect.bottom > view.bottom - margin
          ? view.bottom - margin - rect.bottom
          : 0;
      const dx = rect.left < view.left + margin
        ? view.left + margin - rect.left
        : rect.right > view.right - margin
          ? view.right - margin - rect.right
          : 0;
      if (!dx && !dy) return;
      intentRef.current = { ...intentRef.current, panned: true };
      const camera = cameraRef.current;
      moveCamera({ ...camera, x: camera.x + dx, y: camera.y + dy }, true, NUDGE_MS);
    };
    viewport.addEventListener("focusin", onFocusIn);
    return () => viewport.removeEventListener("focusin", onFocusIn);
  }, [moveCamera]);

  useEffect(() => () => {
    if (animationTimer.current) clearTimeout(animationTimer.current);
  }, []);

  /* -------------------------------------------------------------- reorder */

  const beginReorder = (id: string, index: number, event: React.PointerEvent) => {
    if (!overview || !onReorderResumes || event.button !== 0) return;
    const startY = event.clientY;
    let active = false;
    let target: number | null = null;

    const start = () => {
      if (active) return;
      active = true;
      measure();
      setDrag({ id, index });
      setDropIndex(index);
    };
    const hold = setTimeout(start, HOLD_MS);

    const move = (pointer: PointerEvent) => {
      if (!active && Math.abs(pointer.clientY - startY) > 6) start();
      const viewport = viewportRef.current;
      if (!active || !viewport) return;
      const { y, k } = cameraRef.current;
      const worldY = (pointer.clientY - viewport.getBoundingClientRect().top - y) / k;
      const rows = metricsRef.current.rows;
      let next = documents.length;
      for (let i = 0; i < documents.length; i += 1) {
        const row = rows[documents[i].id];
        if (!row) continue;
        if (worldY < row.top + row.height / 2) {
          next = i;
          break;
        }
      }
      target = next;
      setDropIndex(next);
    };
    const up = () => {
      clearTimeout(hold);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (active && target !== null && onReorderResumes) {
        const ids = documents.map((item) => item.id);
        const from = ids.indexOf(id);
        const insert = target > from ? target - 1 : target;
        if (from >= 0 && insert !== from) {
          ids.splice(from, 1);
          ids.splice(insert, 0, id);
          onReorderResumes(ids);
        }
      }
      setDrag(null);
      setDropIndex(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const openResume = (id: string) => {
    // Coming from the overview, the view change below drives the zoom. Already
    // focused, nothing changes — so re-centre here after the reader has panned.
    if (id === activeId && !overview) {
      goTo("focus", id, !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    }
    onOpenResume?.(id);
  };

  return (
    <div
      data-canvas-column
      style={{ "--canvas-bg": overview ? "#f3f3f5" : "#e8e8ea" } as React.CSSProperties}
      className="flex min-h-0 min-w-0 flex-1 flex-col bg-[var(--canvas-bg)] transition-colors duration-500"
    >
      {/* --- the canvas header ---
          A real bar rather than pills floating over the document, and the only
          place the resume names itself: the title used to sit on the divider
          line inside the world, which meant it scaled with the zoom and said
          the same thing twice. Nothing in here carries a border or a selected
          state — it is a place to read where you are, not a set of controls. */}
      <header
        data-canvas-chrome
        data-canvas-header
        className={cn(PANEL_HEADER, "no-print gap-2 px-3")}
      >
        <button
          type="button"
          onClick={() => onAllView?.()}
          className="flex h-7 items-center rounded-[6px] px-2 text-[11px] font-medium text-n35 outline-none transition-colors hover:text-content focus-visible:ring-2 focus-visible:ring-brand/45"
        >
          Home
        </button>

        {overview ? (
          <span className="text-[11px] text-n35">
            {documents.length} {documents.length === 1 ? "document" : "documents"}
          </span>
        ) : (
          <>
            <span aria-hidden="true" className="text-n80">/</span>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("open-target-editor"))}
              aria-label={`Open target editor for ${activeTitle}, ${doc.target.role || "no target role"}`}
              title="Open target editor"
              className="flex h-7 min-w-0 flex-1 items-center gap-2 rounded-[6px] px-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand/45"
            >
              <CompanyMark company={doc.target.company} />
              <span className="min-w-0 shrink-0 truncate text-[12px] font-semibold tracking-[-0.01em] text-content">{activeTitle}</span>
              {doc.target.role ? (
                <span className="min-w-0 truncate text-[11px] text-n35">{doc.target.role}</span>
              ) : null}
            </button>
          </>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-3 pl-3">
          {overview ? null : (
            <span className="flex items-center gap-1.5 text-[11px] text-n35">
              Score:
              <FitScoreDonut score={fitScore} compact decorative />
            </span>
          )}
          <span className="text-[10.5px] tabular-nums text-n35">{Math.round(scale * 100)}%</span>
        </div>
      </header>

      {overview ? null : (
        <div data-canvas-chrome className="no-print">
          <Toolbar
            tool={tool}
            onTool={onTool}
            templates={templates}
            onTemplates={onTemplates}
            {...toolbar}
          />
        </div>
      )}

    <div
      ref={viewportRef}
      data-resume-canvas
      data-canvas-view={overview ? "overview" : "focus"}
      onKeyDown={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest("input, textarea, select, [role='menu']")) return;

        // Enter on a selected leaf starts typing, the way it does in every
        // canvas tool. The document owns the caret, so it is told rather than
        // driven: it knows which of its leaves is editable and which is not.
        if ((event.key === "Enter" || event.key === "F2") && !event.metaKey && !event.ctrlKey) {
          const id = canvas.selected;
          if (!id) return;
          const node = stageRef.current?.querySelector<HTMLElement>(`[data-canvas-id="${CSS.escape(id)}"]`);
          if (node?.dataset.canvasLeaf !== "editable") return;
          event.preventDefault();
          node.dispatchEvent(new CustomEvent("canvas-edit-request"));
          return;
        }

        if (event.key !== "Escape") return;
        event.preventDefault();
        // Step out one frame at a time, the way leaving a nested group works in
        // Figma. Only the top level clears the selection entirely.
        if (selectedSection) {
          setSelectedSection(null);
          return;
        }
        const id = canvas.selected;
        const root = stageRef.current?.querySelector<HTMLElement>(`[data-canvas-row="${CSS.escape(activeId)}"] .print-doc`);
        canvas.onSelect(id && root ? resolveEscape(root, id) : null);
      }}
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest(".print-doc, [data-editor-toolbar], [data-canvas-chrome]")) return;
        setSelectedSection(null);
        canvas.onSelect(null);
      }}
      className={cn(
        "relative min-h-0 min-w-0 flex-1 overflow-hidden",
        tool === "text" && "cursor-text",
      )}
    >
      {/* The measuring bay.
          Each document is rendered once here, unpaginated, at true physical
          size. It has to live outside the stage: `position: fixed` does not
          escape a transformed ancestor, so anything inside the stage would be
          measured at the current zoom instead of at 1:1. */}
      <div data-measuring-bay aria-hidden className="pointer-events-none absolute left-[-20000px] top-0 -z-10 opacity-0">
        {documents.map((item) => (
          <PageFlowProbe
            key={item.id}
            item={item}
            canvas={editableCanvas}
            onPages={(next) => setPagesById((current) => ({ ...current, [item.id]: next }))}
          />
        ))}
      </div>

      <div
        ref={stageRef}
        data-canvas-stage
        className="absolute left-0 top-0 w-fit origin-top-left will-change-transform"
        style={{ "--inv-k": 1 } as React.CSSProperties}
      >
        {documents.map((item, index) => (
          <ResumeRow
            key={item.id}
            item={item}
            active={item.id === activeId}
            overview={overview}
            dragging={drag?.id === item.id}
            registerRow={(element) => {
              if (element) rowsRef.current.set(item.id, element);
              else rowsRef.current.delete(item.id);
            }}
            canvas={item.id === activeId ? editableCanvas : undefined}
            pages={pagesById[item.id] ?? null}
            selected={overview && selectedSection === item.id}
            onSelectSection={() => setSelectedSection(item.id)}
            onOpen={() => openResume(item.id)}
            onTitle={onResumeTitle}
            onAddPage={onAddPage}
            onHold={(event) => beginReorder(item.id, index, event)}
            dropBefore={dropIndex === index && drag !== null}
            dropAfter={dropIndex === documents.length && index === documents.length - 1 && drag !== null}
          />
        ))}
      </div>

    </div>
    </div>
  );
}

/* ==========================================================================
   One resume in the world: a divider line with its title on the left, then
   its pages laid out left to right.
   ========================================================================== */

function ResumeRow({
  item,
  active,
  overview,
  dragging,
  dropBefore,
  dropAfter,
  registerRow,
  canvas,
  pages,
  selected,
  onSelectSection,
  onOpen,
  onTitle,
  onAddPage,
  onHold,
}: {
  item: CanvasDoc;
  active: boolean;
  overview: boolean;
  dragging: boolean;
  dropBefore: boolean;
  dropAfter: boolean;
  registerRow: (element: HTMLElement | null) => void;
  canvas?: CanvasApi;
  /** Where this resume's paper breaks, or null while it is being measured. */
  pages: Page[] | null;
  /** The whole section is selected, so every page in it reads as selected. */
  selected: boolean;
  onSelectSection: () => void;
  onOpen: () => void;
  onTitle?: (id: string, title: string) => void;
  onAddPage?: (id: string) => void;
  onHold: (event: React.PointerEvent) => void;
}) {
  const page = PAGE[item.doc.style?.pageSize ?? "a4"];
  const title = item.title || item.doc.target.company || "Untitled resume";
  // `null` until measured: render one growing sheet rather than a blank one.
  const sheets: (Page | null)[] = pages ?? [null];

  return (
    <section
      ref={registerRow}
      data-canvas-row={item.id}
      data-focused={active ? "true" : "false"}
      className="relative"
      style={{
        paddingLeft: ROW_PAD_X,
        paddingRight: ROW_PAD_X,
        paddingBottom: ROW_PAD_BOTTOM,
        // Zoomed in you are looking at one document, not at a shelf. The other
        // resumes fade on the same curve as the zoom, so they read as receding
        // rather than as being switched off.
        opacity: dragging ? 0.45 : overview || active ? 1 : 0,
        pointerEvents: !overview && !active ? "none" : undefined,
        transition: dragging ? "opacity 180ms ease" : `opacity ${ZOOM_MS}ms ${EASE}`,
      }}
    >
      {/* The divider line, with the section's name at its left end. It only
          means anything zoomed out — zoomed in there is one section on screen
          and the canvas header is already saying which. */}
      <div
        className="no-print relative transition-opacity"
        style={{
          height: HEADER_BAND,
          opacity: overview ? 1 : 0,
          pointerEvents: overview ? undefined : "none",
          transitionDuration: `${ZOOM_MS}ms`,
          transitionTimingFunction: EASE,
        }}
      >
        <div
          className={`pointer-events-none absolute inset-x-0 top-1/2 ${selected ? "bg-brand" : "bg-[#d4d4d9]"}`}
          style={{ height: `calc(${selected ? 2 : 1}px * var(--inv-k))` }}
        />
        {dropBefore ? (
          <div className="pointer-events-none absolute inset-x-0 top-1/2 z-20 bg-brand" style={{ height: "calc(2px * var(--inv-k))" }} />
        ) : null}
        {/* Grab strip along the whole line. Absolute, so counter-scaling it to
            a constant screen height never feeds back into world layout. */}
        {overview ? (
          <div
            role="button"
            tabIndex={-1}
            aria-label={`Select ${title}, or hold to reorder`}
            onPointerDown={onHold}
            onClick={onSelectSection}
            className="absolute inset-x-0 top-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing"
            style={{ height: "calc(26px * var(--inv-k))" }}
          />
        ) : null}
        <div className="absolute left-0 top-1/2 z-10 -translate-y-1/2">
          <RowHeader
            id={item.id}
            title={title}
            overview={overview}
            selected={selected}
            onTitle={onTitle}
            onSelectSection={onSelectSection}
            onHold={onHold}
          />
        </div>
      </div>

      <div data-canvas-pages className="flex items-start" style={{ gap: PAGE_GAP, marginTop: HEADER_TO_PAGE }}>
        {sheets.map((sheet, sheetIndex) => (
          <div
            key={sheet?.index ?? "unpaginated"}
            data-canvas-page
            data-page-index={sheet?.index ?? 0}
            aria-label={`Page ${(sheet?.index ?? 0) + 1}`}
            className="relative shrink-0"
            style={{
              width: page.width,
              ...(sheet ? { height: page.height } : { minHeight: page.height }),
              ...(selected
                ? { outline: "calc(3px * var(--inv-k)) solid var(--color-brand)", outlineOffset: "calc(1px * var(--inv-k))" }
                : null),
            }}
          >
            <ResumeDocument
              doc={item.doc}
              templates={item.templates}
              canvas={canvas}
              page={sheet?.units}
              className="rounded-[2px] shadow-page"
            />
            {overview ? (
              <button
                type="button"
                onClick={onOpen}
                aria-label={sheetIndex === 0 ? `Open ${title}` : `Open ${title}, page ${sheetIndex + 1}`}
                className="absolute inset-0 z-30 cursor-zoom-in rounded-[2px] outline-none ring-brand/50 transition-shadow hover:ring-2 focus-visible:ring-2"
              />
            ) : null}
          </div>
        ))}

        {/* Deliberately blank sheets, for an appendix or a references page. */}
        {Array.from({ length: Math.max(0, (item.pageCount ?? 1) - 1) }).map((_, blankIndex) => (
          <div
            key={`blank-${blankIndex}`}
            aria-label={`Blank page ${blankIndex + 1}`}
            className="no-print shrink-0 rounded-[2px] bg-white shadow-page"
            style={{ width: page.width, height: page.height }}
          />
        ))}

        <button
          type="button"
          onClick={() => onAddPage?.(item.id)}
          aria-hidden={!overview}
          tabIndex={overview ? 0 : -1}
          className={`no-print flex shrink-0 flex-col items-center justify-center rounded-[2px] border-dashed border-[#b6b6bc] bg-white/25 text-n45 outline-none transition-[opacity,border-color,background-color,color] duration-300 hover:border-brand hover:bg-white/55 hover:text-brand focus-visible:border-brand ${overview ? "opacity-100" : "pointer-events-none opacity-0"}`}
          style={{ width: page.width, height: page.height, borderWidth: "calc(1.5px * var(--inv-k))", gap: "calc(12px * var(--inv-k))" }}
        >
          <span className="grid place-items-center rounded-full border border-current" style={{ width: "calc(44px * var(--inv-k))", height: "calc(44px * var(--inv-k))", borderWidth: "calc(1px * var(--inv-k))" }}>
            <Plus style={{ width: "calc(20px * var(--inv-k))", height: "calc(20px * var(--inv-k))" }} aria-hidden="true" />
          </span>
          <span className="font-medium" style={{ fontSize: "calc(12px * var(--inv-k))" }}>Add page</span>
        </button>
      </div>

      {dropAfter ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-brand" style={{ height: "calc(2px * var(--inv-k))" }} />
      ) : null}
    </section>
  );
}

/**
 * Renders one document at true size, off-screen, purely so it can be measured.
 * Selection is cleared so the measured copy carries none of the editor's
 * outlines — what is measured is exactly what will be printed.
 */
function PageFlowProbe({
  item,
  canvas,
  onPages,
}: {
  item: CanvasDoc;
  canvas: CanvasApi;
  onPages: (pages: Page[]) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const page = PAGE[item.doc.style?.pageSize ?? "a4"];
  usePageFlow({
    hostRef,
    usableHeight: page.height - (item.doc.style?.pagePadding ?? 48) * 2,
    gap: item.doc.style?.sectionGap ?? 12,
    signature: JSON.stringify([item.doc, item.templates]),
    onPages,
  });
  return (
    <div ref={hostRef} style={{ width: page.width }}>
      <ResumeDocument
        doc={item.doc}
        templates={item.templates}
        canvas={{ ...canvas, selected: null, selectedIds: [] }}
      />
    </div>
  );
}

/**
 * Screen-space chrome inside a world-space stage: everything here is measured
 * in CSS pixels and counter-scaled by `--inv-k`, so the label stays the same
 * physical size whether the canvas is at 12% or 120%.
 */
function RowHeader({
  id,
  title,
  overview,
  selected,
  onTitle,
  onSelectSection,
  onHold,
}: {
  id: string;
  title: string;
  overview: boolean;
  selected: boolean;
  onTitle?: (id: string, title: string) => void;
  onSelectSection: () => void;
  onHold: (event: React.PointerEvent) => void;
}) {
  const [editing, setEditing] = useState(false);
  // `draft` is only live while editing; every entry point seeds it from the
  // current title, so there is nothing to synchronise here.
  const [draft, setDraft] = useState(title);

  const commit = () => {
    const next = draft.trim();
    if (next && next !== title) onTitle?.(id, next);
    setEditing(false);
  };

  return (
    <div
      data-canvas-chrome
      className="origin-left"
      style={{ transform: "scale(var(--inv-k))" }}
      onPointerDown={(event) => {
        if (editing) return;
        if ((event.target as HTMLElement).closest("[data-no-drag]")) return;
        onHold(event);
      }}
    >
      <div className={`flex h-7 items-center gap-1.5 rounded-[7px] pr-3 ${selected ? "bg-brand" : "bg-[var(--canvas-bg)]"} ${overview ? "cursor-grab active:cursor-grabbing" : ""}`}>
        {editing ? (
          <input
            data-no-drag
            autoFocus
            aria-label="Resume title"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onFocus={(event) => event.currentTarget.select()}
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.key === "Enter") commit();
              if (event.key === "Escape") { setDraft(title); setEditing(false); }
            }}
            style={{ width: `${Math.max(8, draft.length + 2)}ch` }}
            className="h-6 min-w-[8ch] max-w-[42ch] rounded-[5px] border border-brand bg-white px-1.5 text-[12.5px] font-semibold tracking-[-0.01em] text-content outline-none ring-2 ring-brand/15"
          />
        ) : (
          <button
            data-no-drag
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              // Zoomed out the label names a section, so clicking it selects
              // the section — every page in it. Zoomed in there is only one
              // thing it could mean, so it goes straight to renaming.
              if (overview) {
                onSelectSection();
                return;
              }
              setDraft(title);
              setEditing(true);
            }}
            onDoubleClick={(event) => {
              event.stopPropagation();
              setDraft(title);
              setEditing(true);
            }}
            aria-pressed={overview ? selected : undefined}
            title={overview ? "Select this resume · double-click to rename" : "Rename this resume"}
            className={`flex h-6 max-w-[42ch] items-center rounded-[5px] px-1.5 text-left text-[12.5px] font-semibold tracking-[-0.01em] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand/40 ${selected ? "text-white" : "text-content hover:bg-white focus-visible:bg-white"}`}
          >
            <span className="truncate">{title}</span>
          </button>
        )}
      </div>
    </div>
  );
}
