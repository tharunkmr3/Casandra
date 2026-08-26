"use client";

import { useCallback, useEffect, useRef } from "react";
import { paginate, type FlowUnit, type Page } from "@/lib/engine/paginate";

/* ==========================================================================
   Page flow

   The paginator is pure arithmetic; this is the part that has to touch the
   DOM. It reads the document's real laid-out heights from an off-screen copy
   and hands them over.

   Two things make the off-screen copy necessary rather than merely tidy.
   The canvas scales everything through a CSS transform, so measuring the
   visible document would return scaled, already-rounded numbers. And the
   visible document is already paginated — measuring it would only tell us
   about the slice we can see, which is the answer we were trying to compute.
   ========================================================================== */

/** Which units never split, keyed by the id prefix the renderer emits. */
const isAtomic = (id: string) =>
  // A one-line education row has nothing to break between. Wrapped points are
  // not atomic: `readFlow` measures their real line boxes and exposes each line
  // as a legal boundary. Multi-column skills are grouped into measured visual
  // rows below, so the section can continue safely between rows as well.
  id.startsWith("education:") || id.startsWith("text:");

const FLOW_LINE_PREFIX = "__flow-line:";

/**
 * Read the flow tree straight out of the rendered document rather than
 * rebuilding it from `doc` and `templates`. The template variants change the
 * structure — a compact role is one line, a standard one is two — so deriving
 * it from the DOM is the only version guaranteed to match what will be drawn.
 */
const readFlow = (host: HTMLElement) => {
  const heights = new Map<string, number>();
  const childGap: Record<string, number> = {};

  // Elements in a CSS grid can be siblings in the document tree while sharing
  // the same visual row. The paginator must treat that row as one vertical
  // step; adding both column heights is what used to create false overflow and
  // leave a large unused area at the bottom of the preceding page.
  const SAME_ROW_EPSILON = 1.5;

  const textLines = (element: HTMLElement, id: string): FlowUnit[] => {
    if (!id.startsWith("point:")) return [];
    const leaf = element.querySelector<HTMLElement>('[data-canvas-leaf="editable"]');
    if (!leaf) return [];

    const range = document.createRange();
    range.selectNodeContents(leaf);
    const visualRows: DOMRect[] = [];
    for (const rect of range.getClientRects()) {
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (visualRows.some((row) => Math.abs(row.top - rect.top) <= SAME_ROW_EPSILON)) continue;
      visualRows.push(rect);
    }
    if (visualRows.length <= 1) return [];

    const computedLineHeight = Number.parseFloat(getComputedStyle(leaf).lineHeight);
    const fallbackLineHeight = element.getBoundingClientRect().height / visualRows.length;
    const lineHeight = Number.isFinite(computedLineHeight) ? computedLineHeight : fallbackLineHeight;
    const total = visualRows.length;
    return visualRows.map((_, index) => {
      const lineId = `${FLOW_LINE_PREFIX}${encodeURIComponent(id)}:${index}:${total}:${lineHeight.toFixed(4)}`;
      heights.set(lineId, lineHeight);
      return { id: lineId, atomic: true };
    });
  };

  const childrenOf = (parent: HTMLElement, selector: string): HTMLElement[] => {
    const found: HTMLElement[] = [];
    const walk = (node: Element) => {
      for (const child of node.children) {
        if (child.matches(selector)) found.push(child as HTMLElement);
        else walk(child);
      }
    };
    walk(parent);
    return found;
  };

  const build = (element: HTMLElement, id: string): FlowUnit => {
    heights.set(id, element.getBoundingClientRect().height);
    const kids = childrenOf(element, "[data-canvas-item]");
    const entries = kids
      .map((kid) => {
        const childId = kid.dataset.canvasItem;
        return childId
          ? { element: kid, rect: kid.getBoundingClientRect(), unit: build(kid, childId) }
          : null;
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

    const lineChildren = entries.length === 0 ? textLines(element, id) : [];
    if (lineChildren.length) childGap[id] = 0;

    const rows: typeof entries[] = [];
    for (const entry of entries) {
      const current = rows.at(-1);
      if (current && Math.abs(current[0].rect.top - entry.rect.top) <= SAME_ROW_EPSILON) {
        current.push(entry);
      } else {
        rows.push([entry]);
      }
    }

    const hasSharedRow = rows.some((row) => row.length > 1);
    const children = lineChildren.length
      ? lineChildren
      : hasSharedRow
      ? rows.map((row, index) => {
          if (row.length === 1) return row[0].unit;
          const rowId = `__flow-row:${id}:${index}`;
          const top = Math.min(...row.map((entry) => entry.rect.top));
          const bottom = Math.max(...row.map((entry) => entry.rect.bottom));
          heights.set(rowId, bottom - top);
          return {
            id: rowId,
            atomic: true,
            children: row.map((entry) => entry.unit),
          } satisfies FlowUnit;
        })
      : entries.map((entry) => entry.unit);

    if (entries.length > 1) {
      const containers = new Set(entries.map((entry) => entry.element.parentElement));
      if (containers.size === 1) {
        const container = entries[0].element.parentElement;
        if (container) {
          const styles = getComputedStyle(container);
          const measuredGap = Number.parseFloat(styles.rowGap === "normal" ? styles.gap : styles.rowGap);
          if (Number.isFinite(measuredGap)) childGap[id] = measuredGap;
        }
      }
    }

    return {
      id,
      atomic: isAtomic(id) || children.length === 0,
      ...(children.length ? { children } : {}),
    };
  };

  // Atelier deliberately reads as two independent rails. Model those rails
  // as parallel flow units so each one can fill the current sheet without
  // forcing the other rail onto a separate continuation page.
  const atelierRails = host.querySelector<HTMLElement>(".resume-atelier-rails");
  if (atelierRails) {
    const documentFlow = atelierRails.parentElement;
    const blockChildren = (parent: HTMLElement) => [...parent.children]
      .filter((child): child is HTMLElement => child instanceof HTMLElement && Boolean(child.dataset.block));
    const readRail = (rail: HTMLElement, id: string): FlowUnit | null => {
      const blocks = blockChildren(rail).map((block) => build(block, block.dataset.block!));
      if (!blocks.length) return null;
      heights.set(id, rail.getBoundingClientRect().height);
      const styles = getComputedStyle(rail);
      const gap = Number.parseFloat(styles.rowGap === "normal" ? styles.gap : styles.rowGap);
      if (Number.isFinite(gap)) childGap[id] = gap;
      return { id, children: blocks };
    };
    const left = atelierRails.querySelector<HTMLElement>(".resume-atelier-left");
    const right = atelierRails.querySelector<HTMLElement>(".resume-atelier-right");
    const rails = [
      ...(left ? [readRail(left, "__flow-atelier-left")] : []),
      ...(right ? [readRail(right, "__flow-atelier-right")] : []),
    ].filter((rail): rail is FlowUnit => rail !== null);

    if (documentFlow && rails.length) {
      const leadingBlocks = blockChildren(documentFlow)
        .filter((block) => block !== atelierRails)
        .map((block) => build(block, block.dataset.block!));
      const railsId = "__flow-atelier-rails";
      heights.set(railsId, atelierRails.getBoundingClientRect().height);
      return {
        units: [
          ...leadingBlocks,
          { id: railsId, parallel: true, children: rails },
        ],
        heights,
        childGap,
      };
    }
  }

  const blockEntries = childrenOf(host, "[data-block]")
    .map((block) => {
      const id = block.dataset.block;
      if (!id) return null;
      return {
        element: block,
        rect: block.getBoundingClientRect(),
        row: getComputedStyle(block).gridRowStart,
        unit: build(block, id),
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  let units = blockEntries.map((entry) => entry.unit);

  // Some document templates use an explicit two-column page grid: education
  // and summary share one visual row, while skills and experience share the
  // next. Their DOM order remains the accessible/content-panel order, so a
  // linear paginator would otherwise finish the main rail first and strand
  // the sidebar on a mostly empty continuation page. Collapse each shared,
  // explicitly numbered grid row into one measured atomic flow unit. The
  // renderer still receives every original block as a child of that row, so
  // visibility, editing, export, and content order remain unchanged.
  const commonParent = blockEntries[0]?.element.parentElement;
  const isExplicitGrid = Boolean(
    commonParent &&
    blockEntries.every((entry) => entry.element.parentElement === commonParent) &&
    getComputedStyle(commonParent).display.includes("grid") &&
    blockEntries.every((entry) => entry.row !== "auto"),
  );

  if (isExplicitGrid) {
    const byRow = new Map<string, typeof blockEntries>();
    for (const entry of blockEntries) {
      const row = byRow.get(entry.row) ?? [];
      row.push(entry);
      byRow.set(entry.row, row);
    }
    if ([...byRow.values()].some((row) => row.length > 1)) {
      units = [...byRow.entries()]
        .sort(([, a], [, b]) => Math.min(...a.map((entry) => entry.rect.top)) - Math.min(...b.map((entry) => entry.rect.top)))
        .map(([row, entries]) => {
          if (entries.length === 1) return entries[0].unit;
          const rowId = `__flow-grid-row:${row}`;
          const top = Math.min(...entries.map((entry) => entry.rect.top));
          const bottom = Math.max(...entries.map((entry) => entry.rect.bottom));
          heights.set(rowId, bottom - top);
          return {
            id: rowId,
            parallel: true,
            children: entries.map((entry) => entry.unit),
          } satisfies FlowUnit;
        });
    }
  }

  return { units, heights, childGap };
};

/**
 * Measures `host` and reports the pages the document flows onto.
 *
 * The result is pushed out through `onPages` rather than held here, because
 * the caller renders the measured document somewhere the transformed canvas
 * cannot reach it, and renders the resulting pages somewhere else entirely.
 * `null` is never reported: until the first measurement lands the caller keeps
 * showing one unpaginated sheet, which is the honest thing to draw when we do
 * not yet know where the paper ends.
 */
export function usePageFlow({
  hostRef,
  usableHeight,
  gap,
  preferMeasuredWhole = false,
  signature,
  onPages,
}: {
  hostRef: React.RefObject<HTMLElement | null>;
  /** Sheet height minus its top and bottom padding. */
  usableHeight: number;
  /** The gap the document renders between top-level blocks. */
  gap: number;
  /** Prefer the browser's complete nested-section box whenever it fits. */
  preferMeasuredWhole?: boolean;
  /** Changes whenever the document's content or styling changes. */
  signature: string;
  onPages: (pages: Page[]) => void;
}) {
  const lastRef = useRef<string>("");
  const onPagesRef = useRef(onPages);
  useEffect(() => {
    onPagesRef.current = onPages;
  }, [onPages]);

  const remeasure = useCallback(() => {
    const host = hostRef.current;
    if (!host || usableHeight <= 0) return;
    const { units, heights, childGap } = readFlow(host);
    if (!units.length) return;
    const hasForcedBreak = (unit: FlowUnit): boolean =>
      Boolean(unit.breakBefore || unit.children?.some(hasForcedBreak));
    const measuredTotal = units.reduce(
      (total, unit, index) => total + (heights.get(unit.id) ?? 0) + (index > 0 ? gap : 0),
      0,
    );
    // Multi-column templates measure their entries side by side, while the
    // recursive paginator normally treats child units as a vertical stack.
    // When the browser confirms that every top-level section already fits on
    // one sheet, keep those measured section boxes whole so the arithmetic
    // cannot manufacture a blank continuation page from that grid mismatch.
    const flowUnits = measuredTotal <= usableHeight + 1 && !units.some(hasForcedBreak)
      ? units.map((unit) => ({ ...unit, atomic: true }))
      : units;
    // Resume sections are short collections rather than book paragraphs. One
    // complete entry above and below a break is a clean split; requiring two
    // of each made two- and three-entry sections behave as atomic blocks and
    // jump wholesale to the next sheet when the base font grew.
    const next = paginate(flowUnits, heights, {
      usableHeight,
      gap,
      childGap,
      orphanMin: 1,
      widowMin: 1,
      preferMeasuredWhole,
    });
    // Without this guard every keystroke remounts every page.
    const key = JSON.stringify(next.pages);
    if (key === lastRef.current) return;
    lastRef.current = key;
    onPagesRef.current(next.pages);
  }, [hostRef, usableHeight, gap, preferMeasuredWhole]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    remeasure();
    // Editing changes one block's height; a font arriving changes all of them.
    const observer = new ResizeObserver(remeasure);
    observer.observe(host);
    for (const block of host.querySelectorAll("[data-block]")) observer.observe(block);
    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) remeasure();
    });
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [hostRef, remeasure, signature]);
}
