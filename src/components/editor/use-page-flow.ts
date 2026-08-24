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
  // A wrapped bullet cannot be broken mid-line without measuring text, and a
  // one-line education row has nothing to break between.
  id.startsWith("point:") || id.startsWith("education:") || id.startsWith("text:");

/**
 * Read the flow tree straight out of the rendered document rather than
 * rebuilding it from `doc` and `templates`. The template variants change the
 * structure — a compact role is one line, a standard one is two — so deriving
 * it from the DOM is the only version guaranteed to match what will be drawn.
 */
const readFlow = (host: HTMLElement) => {
  const heights = new Map<string, number>();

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
    const children = kids
      .map((kid) => (kid.dataset.canvasItem ? build(kid, kid.dataset.canvasItem) : null))
      .filter((unit): unit is FlowUnit => unit !== null);
    return {
      id,
      atomic: isAtomic(id) || children.length === 0,
      ...(children.length ? { children } : {}),
    };
  };

  const units = childrenOf(host, "[data-block]")
    .map((block) => (block.dataset.block ? build(block, block.dataset.block) : null))
    .filter((unit): unit is FlowUnit => unit !== null);

  return { units, heights };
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
  signature,
  onPages,
}: {
  hostRef: React.RefObject<HTMLElement | null>;
  /** Sheet height minus its top and bottom padding. */
  usableHeight: number;
  /** The gap the document renders between top-level blocks. */
  gap: number;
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
    const { units, heights } = readFlow(host);
    if (!units.length) return;
    const next = paginate(units, heights, { usableHeight, gap, orphanMin: 2, widowMin: 2 });
    // Without this guard every keystroke remounts every page.
    const key = JSON.stringify(next.pages);
    if (key === lastRef.current) return;
    lastRef.current = key;
    onPagesRef.current(next.pages);
  }, [hostRef, usableHeight, gap]);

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
