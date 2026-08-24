"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Clipboard, Copy, Edit3, Files, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { ResumeDocument, type CanvasApi } from "@/components/resume-document";
import { Toolbar } from "./toolbar";
import { resolveEscape } from "./canvas-selection";
import type { Templates } from "@/lib/templates";
import type { ComposedResume } from "@/lib/types";
import { CompanyMark } from "./company-mark";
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
type RowMetrics = { top: number; height: number; pageLeft: number; pageWidth: number };
type Metrics = { worldW: number; worldH: number; rows: Record<string, RowMetrics> };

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

const clampCamera = (camera: Camera, metrics: Metrics, vw: number, vh: number): Camera => {
  const k = Math.min(MAX_SCALE, Math.max(MIN_SCALE, camera.k));
  const w = metrics.worldW * k;
  const h = metrics.worldH * k;
  const x = w + VIEWPORT_PAD * 2 <= vw
    ? (vw - w) / 2
    : Math.min(VIEWPORT_PAD, Math.max(vw - w - VIEWPORT_PAD, camera.x));
  const y = h + VIEWPORT_PAD * 2 <= vh
    ? (vh - h) / 2
    : Math.min(VIEWPORT_PAD, Math.max(vh - h - VIEWPORT_PAD, camera.y));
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
  const [isApple, setIsApple] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number; id: string; editable: boolean; kind: string | null; parent: string | null } | null>(null);
  const [clipboardItem, setClipboardItem] = useState<{ id: string; kind: string; parent: string | null } | null>(null);
  const [drag, setDrag] = useState<{ id: string; index: number } | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const documents = allDocuments?.length
    ? allDocuments
    : [{ id: resumeId ?? "current", title: doc.target.company, doc, templates, pageCount: 1 }];
  const activeId = resumeId ?? documents[0].id;
  const overview = allView;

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
      const page = element.querySelector<HTMLElement>("[data-canvas-page]") ?? element;
      rows[id] = {
        top: offsetIn(element, stage).top,
        height: element.offsetHeight,
        pageLeft: offsetIn(page, stage).left,
        pageWidth: page.offsetWidth,
      };
    });
    metricsRef.current = { worldW: stage.offsetWidth, worldH: stage.offsetHeight, rows };
    return metricsRef.current;
  }, []);

  const viewportSize = () => {
    const element = viewportRef.current;
    return { vw: element?.clientWidth ?? 0, vh: element?.clientHeight ?? 0 };
  };

  const overviewCamera = useCallback((metrics: Metrics): Camera => {
    const { vw, vh } = viewportSize();
    // Try to hold every resume on screen at once; past a handful of documents
    // stop shrinking and let the canvas scroll instead.
    const fit = Math.min(
      (vw - OVERVIEW_MARGIN * 2) / metrics.worldW,
      (vh - OVERVIEW_MARGIN * 2) / metrics.worldH,
    );
    const k = Math.min(0.62, Math.max(0.16, fit));
    return clampCamera({ x: 0, y: VIEWPORT_PAD, k }, metrics, vw, vh);
  }, []);

  const focusCamera = useCallback((metrics: Metrics, id: string): Camera => {
    const { vw, vh } = viewportSize();
    const row = metrics.rows[id];
    if (!row) return overviewCamera(metrics);
    // Never past 1:1 — at 100% the page measures exactly what it prints.
    const k = Math.min(1, Math.max(0.2, (vw - FOCUS_MARGIN * 2) / row.pageWidth));
    return clampCamera(
      {
        x: vw / 2 - (row.pageLeft + row.pageWidth / 2) * k,
        y: VIEWPORT_PAD - row.top * k,
        k,
      },
      metrics,
      vw,
      vh,
    );
  }, [overviewCamera]);

  const moveCamera = useCallback((next: Camera, animated: boolean, ms = ZOOM_MS) => {
    const { vw, vh } = viewportSize();
    cameraRef.current = clampCamera(next, metricsRef.current, vw, vh);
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
  }, [applyCamera]);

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
      metrics,
      vw,
      vh,
    );
    applyCamera(false);
    setScale(cameraRef.current.k);
  }, [measure, cameraFor, applyCamera]);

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

  useEffect(() => {
    const frame = requestAnimationFrame(() => setIsApple(/Mac|iPhone|iPad/.test(navigator.platform)));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    window.addEventListener("pointerdown", close);
    window.addEventListener("blur", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("blur", close);
    };
  }, [menu]);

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

  /* ------------------------------------------------------- context menu */

  const logicalKind = (id: string) => id.startsWith("role:") ? "role"
    : id.startsWith("project:") ? "project"
      : id.startsWith("point:") ? "achievement"
        : id.startsWith("education:") ? "education"
          : id.startsWith("skillGroup:") ? "skillGroup"
          : id.startsWith("text:skillName:") ? "skill"
            : id.startsWith("custom:") ? "custom"
          : null;

  const nearestLogicalTarget = (start: HTMLElement) => {
    let current: HTMLElement | null = start.closest<HTMLElement>("[data-canvas-id]");
    const fallback = current;
    while (current && current.closest(".print-doc")) {
      if (current.dataset.canvasId && logicalKind(current.dataset.canvasId)) return current;
      current = current.parentElement?.closest<HTMLElement>("[data-canvas-id]") ?? null;
    }
    return fallback;
  };

  const editMenuTarget = (target: NonNullable<typeof menu>) => {
    const node = viewportRef.current?.querySelector<HTMLElement>(`[data-canvas-id="${CSS.escape(target.id)}"]`);
    if (target.editable) node?.dispatchEvent(new CustomEvent("canvas-edit-request"));
    else node?.focus({ preventScroll: true });
  };
  const copyMenuTarget = (target: NonNullable<typeof menu>) => {
    if (!target.kind) return;
    const copied = { id: target.id, kind: target.kind, parent: target.parent };
    setClipboardItem(copied);
    void navigator.clipboard?.writeText(JSON.stringify({ type: "folio-canvas-item", ...copied })).catch(() => undefined);
  };
  const runMenuCommand = (command: "Edit" | "Copy" | "Paste" | "Duplicate" | "Delete", target: NonNullable<typeof menu>) => {
    if (command === "Edit") editMenuTarget(target);
    else if (command === "Copy") copyMenuTarget(target);
    else if (command === "Paste" && clipboardItem) canvas.onDuplicate?.(clipboardItem.id, target.id);
    else if (command === "Duplicate") canvas.onDuplicate?.(target.id, target.id);
    else if (command === "Delete") {
      if (["role", "project", "education"].includes(target.kind ?? "") &&
          !window.confirm(`Delete this ${target.kind} and its associated content?`)) return;
      canvas.onDelete?.(target.id);
    }
    setMenu(null);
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
      ref={viewportRef}
      data-resume-canvas
      data-canvas-view={overview ? "overview" : "focus"}
      onContextMenu={(event) => {
        if (overview) return;
        const target = event.target as HTMLElement;
        if (target.closest('[contenteditable="true"]:focus')) return;
        const item = nearestLogicalTarget(target);
        if (!item || !item.closest(".print-doc") || !viewportRef.current) return;
        event.preventDefault();
        event.stopPropagation();
        const id = item.dataset.canvasId!;
        canvas.onSelect(id);
        const rect = viewportRef.current.getBoundingClientRect();
        const width = 156;
        const height = 174;
        const x = Math.max(8, Math.min(event.clientX - rect.left, rect.width - width - 8));
        const y = Math.max(8, Math.min(event.clientY - rect.top, rect.height - height - 8));
        const parentElement = item.parentElement?.closest<HTMLElement>("[data-canvas-id]");
        setMenu({ x, y, id, editable: item.dataset.canvasLeaf === "editable", kind: logicalKind(id), parent: parentElement?.dataset.canvasId ?? null });
      }}
      onKeyDown={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest('input, textarea, select, button, a, [contenteditable="true"], [role="textbox"], [role="menu"]')) return;
        if (event.key === "Escape" && overview) {
          event.preventDefault();
          setMenu(null);
          return;
        }
        const id = canvas.selected;
        if (!id || overview) return;
        const kind = logicalKind(id);
        const modifier = event.metaKey || event.ctrlKey;
        if ((event.key === "Enter" || event.key === "F2") && !modifier) {
          event.preventDefault();
          const node = viewportRef.current?.querySelector<HTMLElement>(`[data-canvas-id="${CSS.escape(id)}"]`);
          if (node?.dataset.canvasLeaf === "editable") node.dispatchEvent(new CustomEvent("canvas-edit-request"));
          else node?.focus({ preventScroll: true });
        } else if (modifier && event.key.toLowerCase() === "c" && kind) {
          event.preventDefault();
          const node = viewportRef.current?.querySelector<HTMLElement>(`[data-canvas-id="${CSS.escape(id)}"]`);
          const parent = node?.parentElement?.closest<HTMLElement>("[data-canvas-id]")?.dataset.canvasId ?? null;
          const copied = { id, kind, parent };
          setClipboardItem(copied);
          void navigator.clipboard?.writeText(JSON.stringify({ type: "folio-canvas-item", ...copied })).catch(() => undefined);
        } else if (modifier && event.key.toLowerCase() === "v" && kind) {
          const copied = clipboardItem;
          const node = viewportRef.current?.querySelector<HTMLElement>(`[data-canvas-id="${CSS.escape(id)}"]`);
          const parent = node?.parentElement?.closest<HTMLElement>("[data-canvas-id]")?.dataset.canvasId ?? null;
          if (copied?.kind === kind && copied.parent === parent) {
            event.preventDefault();
            canvas.onDuplicate?.(copied.id, id);
          }
        } else if (modifier && event.key.toLowerCase() === "d" && kind) {
          event.preventDefault();
          canvas.onDuplicate?.(id, id);
        } else if (!modifier && (event.key === "Backspace" || event.key === "Delete") && kind) {
          event.preventDefault();
          if (!["role", "project", "education"].includes(kind) ||
              window.confirm(`Delete this ${kind} and its associated content?`)) canvas.onDelete?.(id);
        } else if (event.key === "Escape") {
          event.preventDefault();
          setMenu(null);
          // Step out one frame at a time, the way leaving a nested group works
          // in Figma. Only the top level clears the selection entirely.
          const root = viewportRef.current?.querySelector<HTMLElement>(`[data-canvas-row="${CSS.escape(activeId)}"] .print-doc`);
          canvas.onSelect(root ? resolveEscape(root, id) : null);
        }
      }}
      onClick={(event) => {
        if (overview) return;
        const target = event.target as HTMLElement;
        if (target.closest(".print-doc, [data-editor-toolbar], [data-canvas-chrome]")) return;
        canvas.onSelect(null);
      }}
      className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-[#ececee]"
    >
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
            index={index}
            active={item.id === activeId}
            overview={overview}
            dragging={drag?.id === item.id}
            registerRow={(element) => {
              if (element) rowsRef.current.set(item.id, element);
              else rowsRef.current.delete(item.id);
            }}
            canvas={item.id === activeId ? canvas : undefined}
            onOpen={() => openResume(item.id)}
            onTitle={onResumeTitle}
            onAddPage={onAddPage}
            onHold={(event) => beginReorder(item.id, index, event)}
            dropBefore={dropIndex === index && drag !== null}
            dropAfter={dropIndex === documents.length && index === documents.length - 1 && drag !== null}
          />
        ))}
      </div>

      {/* --- fixed chrome: never scales with the world --- */}
      {!overview ? (
        <div data-canvas-chrome className="no-print pointer-events-none absolute left-4 top-3 z-30 flex items-center gap-2">
          <button type="button" onClick={() => onAllView?.()} className="pointer-events-auto flex h-[26px] items-center gap-1.5 rounded-full border border-n90 bg-white/85 px-2.5 text-[10.5px] font-medium text-n35 shadow-sm backdrop-blur transition-colors hover:text-content">
            All resumes
          </button>
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("open-target-editor"))} aria-label={`Open target editor for ${doc.target.company || "untitled company"}, ${doc.target.role || "no target role"}. Fit score ${fitScore} out of 100`} title="Open target editor" className="pointer-events-auto flex h-[26px] min-w-0 max-w-[420px] items-center gap-1.5 rounded-full border border-n90 bg-white/85 px-2 pr-2.5 text-left text-n35 shadow-sm backdrop-blur outline-none transition-colors hover:text-content focus-visible:ring-2 focus-visible:ring-brand/45">
            <CompanyMark company={doc.target.company} />
            <span className="min-w-0 truncate text-[10.5px] font-medium">{[doc.target.company, doc.target.role].filter(Boolean).join(" · ")}</span>
            <span aria-hidden="true" className="text-[9px] text-n80">·</span>
            <FitScoreDonut score={fitScore} compact decorative />
          </button>
        </div>
      ) : (
        <div data-canvas-chrome className="no-print pointer-events-none absolute inset-x-0 top-3 z-30 flex items-center justify-center gap-2 text-[10.5px] text-n35">
          <span className="rounded-full border border-n90 bg-white/85 px-3 py-1 font-medium tracking-[0.08em] uppercase shadow-sm backdrop-blur">All resumes</span>
          <span className="rounded-full border border-n90 bg-white/85 px-3 py-1 shadow-sm backdrop-blur">{documents.length} {documents.length === 1 ? "document" : "documents"} · hold a title line to reorder</span>
        </div>
      )}

      <div data-canvas-chrome className="no-print pointer-events-none absolute right-4 top-3 z-30">
        <span className="rounded-full border border-n90 bg-white/85 px-2 py-1 text-[10px] tabular-nums text-n35 shadow-sm backdrop-blur">{Math.round(scale * 100)}%</span>
      </div>

      <div data-canvas-chrome className="no-print pointer-events-none absolute inset-x-0 bottom-6 z-40 flex justify-center">
        <Toolbar
          templates={templates}
          doc={doc}
          onTemplates={onTemplates}
          onAddPage={() => onAddPage?.(activeId)}
        />
      </div>

      {menu ? (
        <div
          role="menu"
          aria-label="Canvas item actions"
          style={{ left: menu.x, top: menu.y }}
          onPointerDown={(event) => event.stopPropagation()}
          onKeyDown={(event) => { if (event.key === "Escape") setMenu(null); }}
          className="no-print absolute z-[80] w-[156px] rounded-[8px] border border-n92 bg-white p-1 shadow-[0_10px_28px_rgb(13_17_27/0.14)]"
        >
          {([
            { label: "Edit", Icon: Edit3, disabled: false },
            { label: "Copy", Icon: Copy, disabled: !menu.kind },
            { label: "Paste", Icon: Clipboard, disabled: !menu.kind || !clipboardItem || clipboardItem.kind !== menu.kind || clipboardItem.parent !== menu.parent },
            { label: "Duplicate", Icon: Files, disabled: !menu.kind },
            { label: "Delete", Icon: Trash2, disabled: !menu.kind, danger: true },
          ] as const).map(({ label, Icon, disabled, ...item }) => (
            <button key={label} type="button" role="menuitem" disabled={disabled}
              autoFocus={label === "Edit"}
              onClick={() => runMenuCommand(label, menu)}
              className={`flex h-8 w-full items-center gap-2 rounded-[5px] px-2 text-left text-[11.5px] outline-none hover:bg-n95 focus-visible:bg-n95 disabled:pointer-events-none disabled:opacity-35 ${"danger" in item ? "text-red-600" : "text-content"}`}>
              <Icon className="size-3.5 text-current" aria-hidden="true" />
              <span className="flex-1">{label}</span>
              <span className="text-[9.5px] text-n35">{{
                Edit: "Enter",
                Copy: `${isApple ? "⌘" : "Ctrl+"}C`,
                Paste: `${isApple ? "⌘" : "Ctrl+"}V`,
                Duplicate: `${isApple ? "⌘" : "Ctrl+"}D`,
                Delete: "⌫",
              }[label]}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* ==========================================================================
   One resume in the world: a divider line with its title on the left, then
   its pages laid out left to right.
   ========================================================================== */

function ResumeRow({
  item,
  index,
  active,
  overview,
  dragging,
  dropBefore,
  dropAfter,
  registerRow,
  canvas,
  onOpen,
  onTitle,
  onAddPage,
  onHold,
}: {
  item: CanvasDoc;
  index: number;
  active: boolean;
  overview: boolean;
  dragging: boolean;
  dropBefore: boolean;
  dropAfter: boolean;
  registerRow: (element: HTMLElement | null) => void;
  canvas?: CanvasApi;
  onOpen: () => void;
  onTitle?: (id: string, title: string) => void;
  onAddPage?: (id: string) => void;
  onHold: (event: React.PointerEvent) => void;
}) {
  const page = PAGE[item.doc.style?.pageSize ?? "a4"];
  const extraPages = Math.max(0, (item.pageCount ?? 1) - 1);
  const title = item.title || item.doc.target.company || "Untitled resume";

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
        opacity: dragging ? 0.45 : 1,
        transition: "opacity 180ms ease",
      }}
    >
      {/* divider line, with the title sitting on its left end */}
      <div className="no-print relative" style={{ height: HEADER_BAND }}>
        <div
          className="pointer-events-none absolute inset-x-0 top-1/2 bg-[#d4d4d9]"
          style={{ height: "calc(1px * var(--inv-k))" }}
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
            aria-label={`Hold to reorder ${title}`}
            onPointerDown={onHold}
            className="absolute inset-x-0 top-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing"
            style={{ height: "calc(26px * var(--inv-k))" }}
          />
        ) : null}
        <div className="absolute left-0 top-1/2 z-10 -translate-y-1/2">
          <RowHeader
            id={item.id}
            title={title}
            role={item.doc.target.role}
            active={active}
            overview={overview}
            index={index}
            onTitle={onTitle}
            onHold={onHold}
          />
        </div>
      </div>

      <div className="flex items-start" style={{ gap: PAGE_GAP, marginTop: HEADER_TO_PAGE }}>
        <div data-canvas-page className="relative shrink-0" style={{ width: page.width, minHeight: page.height }}>
          <ResumeDocument
            doc={item.doc}
            templates={item.templates}
            canvas={canvas}
            className="rounded-[2px] shadow-page"
          />
          {overview ? (
            <button
              type="button"
              onClick={onOpen}
              aria-label={`Open ${title}`}
              className="absolute inset-0 z-30 cursor-zoom-in rounded-[2px] outline-none ring-brand/50 transition-shadow hover:ring-2 focus-visible:ring-2"
            />
          ) : null}
        </div>

        {Array.from({ length: extraPages }).map((_, pageIndex) => (
          <div
            key={`page-${pageIndex}`}
            aria-label={`Page ${pageIndex + 2}`}
            className="no-print shrink-0 rounded-[2px] border border-white bg-white shadow-page"
            style={{ width: page.width, height: page.height }}
          />
        ))}

        <button
          type="button"
          onClick={() => onAddPage?.(item.id)}
          className="group/add no-print flex shrink-0 flex-col items-center justify-center rounded-[2px] border-dashed border-[#b6b6bc] bg-white/25 text-n45 outline-none transition-colors hover:border-brand hover:bg-white/55 hover:text-brand focus-visible:border-brand"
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
 * Screen-space chrome inside a world-space stage: everything here is measured
 * in CSS pixels and counter-scaled by `--inv-k`, so the label stays the same
 * physical size whether the canvas is at 12% or 120%.
 */
function RowHeader({
  id,
  title,
  role,
  active,
  overview,
  index,
  onTitle,
  onHold,
}: {
  id: string;
  title: string;
  role: string;
  active: boolean;
  overview: boolean;
  index: number;
  onTitle?: (id: string, title: string) => void;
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
      <div className={`flex h-7 items-center gap-1.5 rounded-[7px] bg-[#ececee] pr-3 ${overview ? "cursor-grab active:cursor-grabbing" : ""}`}>
        {overview ? (
          <span aria-hidden="true" title="Hold to reorder" className="grid size-5 shrink-0 place-items-center text-n55">
            <GripVertical className="size-3.5" />
          </span>
        ) : null}
        <span className={`grid size-4 shrink-0 place-items-center rounded-full text-[8px] font-semibold tabular-nums ${active ? "bg-brand text-white" : "bg-n90 text-n35"}`}>
          {index + 1}
        </span>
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
              // The title is only ever a rename target — the page itself is
              // what you click to zoom, so the two never race each other.
              event.stopPropagation();
              setDraft(title);
              setEditing(true);
            }}
            title="Rename this resume"
            className="group/title flex h-6 max-w-[42ch] items-center gap-1 rounded-[5px] px-1.5 text-left text-[12.5px] font-semibold tracking-[-0.01em] text-content outline-none transition-colors hover:bg-white focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <span className="truncate">{title}</span>
            <Pencil className="size-3 shrink-0 text-n55 opacity-0 transition-opacity group-hover/title:opacity-100" aria-hidden="true" />
          </button>
        )}
        <span className="ml-0.5 shrink-0 truncate text-[10px] text-n55">{role || "Untargeted"}</span>
      </div>
    </div>
  );
}
