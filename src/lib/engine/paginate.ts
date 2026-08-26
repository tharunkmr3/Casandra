/**
 * Page breaking, the way a word processor does it.
 *
 * The canvas renders a resume as one continuous flow and measures it. This
 * module takes those measurements and decides where the paper ends: greedy
 * top-to-bottom placement, then the typographic courtesies people expect from
 * Word or Docs — orphan and widow control, keep-with-next, forced breaks.
 *
 * It is deliberately DOM-free. Nothing here reads a layout, so the same
 * decisions can be replayed on the server for PDF export and in a unit test
 * with synthetic numbers. Layout maths is only debuggable when it is boring,
 * so this file prefers an obvious loop over a clever one.
 */

/* ==========================================================================
   1. Public shape
   ========================================================================== */

export type Fragment = "only" | "first" | "middle" | "last";

/** One node in the document's linear flow. Leaves have no children. */
export type FlowUnit = {
  id: string;
  /** Ordered children this unit may be split between. */
  children?: FlowUnit[];
  /** Children share one visual row; its height is their maximum, not their sum. */
  parallel?: boolean;
  /** Never split, even if it has children. */
  atomic?: boolean;
  /** Must be followed on the same page by at least one sibling/child. */
  keepWithNext?: boolean;
  /** Force a page break before this unit. */
  breakBefore?: boolean;
  /** Minimum children to leave behind / carry over when split. Defaults from options. */
  orphanMin?: number;
  widowMin?: number;
};

export type PlacedUnit = { id: string; fragment: Fragment; children?: PlacedUnit[] };
export type Page = { index: number; units: PlacedUnit[] };

export type PaginateOptions = {
  /** Page height minus top and bottom padding. */
  usableHeight: number;
  /** Gap rendered between sibling units at the top level. */
  gap: number;
  /** Gap between children, by parent id; falls back to `gap`. */
  childGap?: Record<string, number>;
  orphanMin?: number;
  widowMin?: number;
  /** Trust a complete unit's browser-measured box before estimating its nested children. */
  preferMeasuredWhole?: boolean;
  maxPages?: number;
};

export type Pagination = {
  pages: Page[];
  /** True if a single unit was taller than a page and had to overflow. */
  overflowing: boolean;
};

const DEFAULT_MAX_PAGES = 20;
const DEFAULT_ORPHAN_MIN = 1;
const DEFAULT_WIDOW_MIN = 1;

/** Slack allowed before we call a page genuinely overfull, in CSS px. */
const OVERFLOW_EPSILON = 0.5;

/* ==========================================================================
   2. Internal working copy

   `FlowUnit` is the caller's immutable description of the document. While
   paginating we need two extra facts per node that the caller cannot know:
   which children are *still* unplaced, and whether this node is the tail of
   something already broken on an earlier page. That second bit is what makes
   the difference between labelling a fragment "first" and "middle", so it has
   to survive being pushed back onto the queue.
   ========================================================================== */

type Node = {
  /** Always the original unit, so measured heights and flags stay addressable. */
  unit: FlowUnit;
  /** True when an earlier page already carried part of this unit. */
  continued: boolean;
  /** Children still to place, or null when this node is placed whole. */
  children: Node[] | null;
};

type Fit =
  | { kind: "complete"; placed: PlacedUnit; height: number }
  | { kind: "partial"; placed: PlacedUnit; height: number; rest: Node }
  | { kind: "none" };

function countUnits(units: FlowUnit[]): number {
  let n = 0;
  for (const u of units) n += 1 + (u.children ? countUnits(u.children) : 0);
  return n;
}

/* ==========================================================================
   3. paginate
   ========================================================================== */

/**
 * `heights` maps unit id to its measured natural height in CSS px, including
 * the spacing that unit renders inside its own box.
 *
 * Two accounting rules the renderer and this module have to agree on:
 *
 * 1. Padding. A fragment draws its own top padding only on `first`/`only` and
 *    its bottom padding only on `last`/`only`. We do *not* try to model that:
 *    the mapped height is treated as the full box and nothing is subtracted,
 *    because the caller owns the padding and the error is always in the safe
 *    direction (we reserve slightly more than the fragment will actually
 *    occupy, so a page never overflows because of it).
 *
 * 2. Gaps. A gap exists *between* two boxes on the same page, so it is charged
 *    for the second and later siblings only, never before the first thing on a
 *    page. That is why a continuation fragment is free at the top of its page
 *    even though it has a sibling gap on the page it came from: the gap was
 *    already paid on the far side of the break. Inside a fragment, the gaps
 *    between the children it kept are charged normally.
 */
export function paginate(
  units: FlowUnit[],
  heights: Map<string, number>,
  options: PaginateOptions,
): Pagination {
  const usable = Math.max(0, safeNumber(options.usableHeight));
  const topGap = Math.max(0, safeNumber(options.gap));
  const maxPages = Math.max(1, Math.floor(safeNumber(options.maxPages, DEFAULT_MAX_PAGES)));
  const defaultOrphan = Math.max(0, safeNumber(options.orphanMin, DEFAULT_ORPHAN_MIN));
  const defaultWidow = Math.max(0, safeNumber(options.widowMin, DEFAULT_WIDOW_MIN));

  let overflowing = false;

  /* --- measurement helpers ------------------------------------------------ */

  // A unit the renderer never measured contributes nothing rather than NaN;
  // an unmeasured section is invisible, not infinitely tall.
  const measured = (id: string) => {
    const v = heights.get(id);
    return typeof v === "number" && Number.isFinite(v) ? Math.max(0, v) : 0;
  };

  const gapWithin = (parentId: string) => {
    const g = options.childGap?.[parentId];
    return typeof g === "number" && Number.isFinite(g) ? Math.max(0, g) : topGap;
  };

  const orphanOf = (u: FlowUnit) => Math.max(0, safeNumber(u.orphanMin, defaultOrphan));
  const widowOf = (u: FlowUnit) => Math.max(0, safeNumber(u.widowMin, defaultWidow));

  /**
   * Whatever a splittable unit costs beyond its children — a section rule, its
   * own padding, a heading that is not itself a child. Derived rather than
   * measured, because the renderer only hands us total box heights, and it has
   * to be paid on every fragment of the unit (each one draws that chrome
   * again, or draws part of it; over-reserving is the safe error).
   */
  const chromeCache = new Map<string, number>();
  const chrome = (u: FlowUnit): number => {
    const kids = u.children;
    if (!kids || kids.length === 0) return 0;
    const cached = chromeCache.get(u.id);
    if (cached !== undefined) return cached;
    const inner = u.parallel
      ? Math.max(0, ...kids.map((kid) => measured(kid.id)))
      : gapWithin(u.id) * (kids.length - 1) + kids.reduce((total, kid) => total + measured(kid.id), 0);
    const own = Math.max(0, measured(u.id) - inner);
    chromeCache.set(u.id, own);
    return own;
  };

  /** Height of what is *left* in a node — not of the unit it came from. */
  const naturalHeight = (node: Node): number => {
    const kids = node.children;
    if (!kids) return measured(node.unit.id);
    if (kids.length === 0) return chrome(node.unit);
    if (node.unit.parallel) {
      return chrome(node.unit) + Math.max(0, ...kids.map(naturalHeight));
    }
    let total = chrome(node.unit) + gapWithin(node.unit.id) * (kids.length - 1);
    for (const k of kids) total += naturalHeight(k);
    return total;
  };

  /* --- node construction -------------------------------------------------- */

  const toNode = (u: FlowUnit): Node => ({
    unit: u,
    continued: false,
    children:
      u.atomic || !u.children || u.children.length === 0
        ? null
        : u.children.map(toNode),
  });

  const placeWholeUnit = (u: FlowUnit, continued: boolean): PlacedUnit => {
    // Whole placement of a continuation closes the unit out, hence "last".
    const fragment: Fragment = continued ? "last" : "only";
    const kids = u.children;
    if (!kids || kids.length === 0) return { id: u.id, fragment };
    return { id: u.id, fragment, children: kids.map((k) => placeWholeUnit(k, false)) };
  };

  const placeWhole = (node: Node): PlacedUnit => {
    const kids = node.children;
    // An atomic node keeps no live child list, but the renderer still wants the
    // subtree echoed back so it can walk every placement the same way.
    if (!kids) return placeWholeUnit(node.unit, node.continued);
    return {
      id: node.unit.id,
      fragment: node.continued ? "last" : "only",
      children: kids.map(placeWhole),
    };
  };

  /**
   * Does anything still inside this node demand its own page? A forced break
   * has to be honoured even when the whole unit would otherwise fit, so its
   * presence disqualifies the "it fits, place it whole" shortcut below.
   */
  const breakCache = new WeakMap<Node, boolean>();
  const containsBreak = (node: Node): boolean => {
    const kids = node.children;
    if (!kids) return false;
    const cached = breakCache.get(node);
    if (cached !== undefined) return cached;
    const found = kids.some((k) => k.unit.breakBefore || containsBreak(k));
    breakCache.set(node, found);
    return found;
  };

  /* --- the recursive fit -------------------------------------------------- */

  /**
   * Try to put `node` into `available` px. `isFresh` means the page has no
   * content yet, which is the only reason we are ever allowed to place
   * something that does not fit: deferring from an empty page would hand the
   * next iteration the identical problem forever. So `fill` with `isFresh`
   * never returns "none", and that invariant is what terminates the outer loop.
   */
  const fill = (node: Node, available: number, isFresh: boolean): Fit => {
    const unit = node.unit;
    const kids = node.children;
    // Nested grid rows deliberately reserve their chrome conservatively when
    // they have to split. If the browser's measured complete box fits, that
    // exact height is the better authority. Continuations still use the
    // recursive estimate because only their unplaced tail remains.
    const height = options.preferMeasuredWhole && !node.continued && kids !== null
      ? measured(unit.id)
      : naturalHeight(node);

    // A legal boundary exists when the child count is exactly the orphan plus
    // widow minimum too (1 + 1 means one complete entry on each page). A
    // wrapper with only one child may still contain a deeper legal boundary,
    // so it must let `fill` descend instead of becoming accidentally atomic.
    // On a fresh page we always descend because an ugly break is preferable to
    // spilling off the paper.
    const minimumSplit = orphanOf(unit) + widowOf(unit);
    const hasNestedSplitPoint = kids?.some((child) => child.children !== null) ?? false;
    const splittable =
      kids !== null &&
      (isFresh || kids.length >= minimumSplit || hasNestedSplitPoint);

    if (height <= available && !(splittable && containsBreak(node))) {
      return { kind: "complete", placed: placeWhole(node), height };
    }

    if (unit.parallel && kids !== null) {
      const ownChrome = chrome(unit);
      const childAvailable = Math.max(0, available - ownChrome);
      const results = kids.map((child) => ({
        child,
        fit: fill(child, childAvailable, isFresh),
      }));
      const placedChildren = results.flatMap(({ fit }) => fit.kind === "none" ? [] : [fit.placed]);
      const remainingChildren = results.flatMap(({ child, fit }) =>
        fit.kind === "partial" ? [fit.rest] : fit.kind === "none" ? [child] : [],
      );
      const hasPartial = results.some(({ fit }) => fit.kind === "partial");

      // Do not strand a short sidebar at the foot of a page when the longer
      // rail cannot start there. On a fresh page both rails can begin and the
      // longer one is free to continue independently.
      if (!placedChildren.length || (!isFresh && remainingChildren.length > 0 && !hasPartial)) {
        return { kind: "none" };
      }

      const used = ownChrome + Math.max(
        0,
        ...results.flatMap(({ fit }) => fit.kind === "none" ? [] : [fit.height]),
      );
      const fragment: Fragment = remainingChildren.length
        ? node.continued ? "middle" : "first"
        : node.continued ? "last" : "only";
      const placed: PlacedUnit = {
        id: unit.id,
        fragment,
        children: placedChildren,
      };

      if (!remainingChildren.length) {
        return { kind: "complete", placed, height: used };
      }
      return {
        kind: "partial",
        placed,
        height: used,
        rest: { unit, continued: true, children: remainingChildren },
      };
    }

    if (!splittable) {
      if (!isFresh) return { kind: "none" };
      if (height > usable + OVERFLOW_EPSILON) overflowing = true;
      return { kind: "complete", placed: placeWhole(node), height };
    }

    const children = kids as Node[];
    const gap = gapWithin(unit.id);

    /* Walk the children, taking as many as the space allows. A child may
       itself break, in which case it is the last thing this fragment holds. */
    const taken: PlacedUnit[] = [];
    const takenHeights: number[] = [];
    let used = chrome(unit);
    let consumed = 0; // children placed in full
    let partial: { placed: PlacedUnit; height: number; rest: Node } | null = null;

    for (let i = 0; i < children.length; i++) {
      const child = children[i];

      // A child demanding its own page ends the fragment here. If it is the
      // very first child and the page is fresh, the break it wants has already
      // happened, so we let it through.
      if (child.unit.breakBefore && (taken.length > 0 || !isFresh)) break;

      const gapBefore = taken.length > 0 ? gap : 0;
      const fit = fill(child, available - used - gapBefore, isFresh && taken.length === 0);
      if (fit.kind === "none") break;

      used += gapBefore + fit.height;
      taken.push(fit.placed);
      takenHeights.push(fit.height);

      if (fit.kind === "partial") {
        partial = { placed: fit.placed, height: fit.height, rest: fit.rest };
        break;
      }
      consumed++;
    }

    // The children all fit even though the parent's measured height said they
    // would not. Measurement drift; take the win and place it whole.
    if (!partial && consumed === children.length) {
      return { kind: "complete", placed: placeWhole(node), height: used };
    }

    // Everything below only moves content *down*, so remember where the greedy
    // pass got to: on a fresh page that result is the fallback we must honour.
    const greedyConsumed = consumed;
    const greedyPartial = partial;

    // Widow control: the continuation must not be a lone scrap on the next
    // page. `children.length - consumed` counts what lands there, including a
    // partially split child, so the only way to grow it is to push back a
    // child we had already accepted whole.
    while (children.length - consumed < widowOf(unit) && consumed > 0) {
      partial = null;
      consumed--;
    }

    // keepWithNext inside a split: the marked child cannot be the last thing
    // before the break. A partial head is exempt — its own continuation
    // follows it immediately. Bounded by `consumed`, so it cannot spin.
    while (!partial && consumed > 0 && children[consumed - 1].unit.keepWithNext) {
      consumed--;
    }

    // Orphan control: too little left behind and the break reads like an
    // accident, so send the whole unit to the next page instead.
    if (consumed + (partial ? 1 : 0) < orphanOf(unit) && !isFresh) {
      return { kind: "none" };
    }

    // On a fresh page we split regardless — but the guards above may have
    // emptied the fragment, and an empty fragment is not progress.
    if (consumed + (partial ? 1 : 0) === 0) {
      if (!isFresh) return { kind: "none" };
      consumed = greedyConsumed;
      partial = greedyPartial;
    }
    if (consumed + (partial ? 1 : 0) === 0) return { kind: "none" };

    /* Assemble the fragment and the remainder. */
    const keptCount = consumed + (partial ? 1 : 0);
    const placedKids = taken.slice(0, consumed);
    if (partial) placedKids.push(partial.placed);

    let fragHeight = chrome(unit) + gap * (keptCount - 1);
    for (let i = 0; i < consumed; i++) fragHeight += takenHeights[i];
    if (partial) fragHeight += partial.height;
    if (fragHeight > usable + OVERFLOW_EPSILON) overflowing = true;

    // The partially split child sits at index `consumed`; its remainder stands
    // in for it and the untouched tail follows.
    const tailStart = consumed + (partial ? 1 : 0);
    const restKids = partial
      ? [partial.rest, ...children.slice(tailStart)]
      : children.slice(tailStart);

    if (restKids.length === 0) {
      return { kind: "complete", placed: placeWhole(node), height: fragHeight };
    }

    return {
      kind: "partial",
      placed: {
        id: unit.id,
        fragment: node.continued ? "middle" : "first",
        children: placedKids,
      },
      height: fragHeight,
      rest: { unit, continued: true, children: restKids },
    };
  };

  /* --- the greedy page loop ---------------------------------------------- */

  type Slot = { placed: PlacedUnit; height: number; node: Node; complete: boolean };

  const pages: Page[] = [];
  const queue: Node[] = units.map(toNode);
  let page: Slot[] = [];
  let used = 0;

  const flush = () => {
    // keepWithNext at the top level. Only a complete placement can move: a
    // fragment is followed by its own continuation across the break, which is
    // as "kept with next" as a broken unit can be. Stops at one slot so the
    // page never empties and a chain of marked units cannot loop.
    while (page.length > 1) {
      const last = page[page.length - 1];
      if (!last.complete || !last.node.unit.keepWithNext) break;
      page.pop();
      queue.unshift(last.node);
    }
    if (page.length === 0) return;
    pages.push({ index: pages.length, units: page.map((s) => s.placed) });
    page = [];
    used = 0;
  };

  // `fill` always makes progress, so this counter should never fire. It exists
  // because a hang is the one failure mode nobody can debug from a screenshot.
  const guardLimit = (countUnits(units) + 1) * 8 + maxPages * 4 + 64;
  let guard = 0;

  while (queue.length > 0) {
    if (++guard > guardLimit) {
      overflowing = true;
      for (const node of queue) {
        page.push({ placed: placeWhole(node), height: naturalHeight(node), node, complete: true });
      }
      queue.length = 0;
      break;
    }

    const node = queue[0];
    const isFresh = page.length === 0;

    if (node.unit.breakBefore && !node.continued && !isFresh) {
      flush();
      continue;
    }

    // maxPages is a hard backstop, not a suggestion: on the last allowed page
    // everything remaining goes down whatever it measures.
    const onLastPage = pages.length === maxPages - 1;
    const gapBefore = isFresh ? 0 : topGap;
    const available = onLastPage
      ? Number.POSITIVE_INFINITY
      : usable - used - gapBefore;

    const fit = fill(node, available, isFresh);
    if (fit.kind === "none") {
      flush();
      continue;
    }

    queue.shift();
    page.push({
      placed: fit.placed,
      height: fit.height,
      node,
      complete: fit.kind === "complete",
    });
    used += gapBefore + fit.height;
    if (used > usable + OVERFLOW_EPSILON) overflowing = true;

    if (fit.kind === "partial") {
      // A unit only breaks because the page ran out, so the page is done.
      queue.unshift(fit.rest);
      flush();
    }
  }

  if (page.length > 0) {
    pages.push({ index: pages.length, units: page.map((s) => s.placed) });
  }

  // An empty document is still one (blank) sheet of paper.
  if (pages.length === 0) pages.push({ index: 0, units: [] });

  return { pages, overflowing };
}

function safeNumber(v: number | undefined, fallback = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}
