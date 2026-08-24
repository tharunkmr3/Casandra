/**
 * Figma auto-layout selection semantics, resolved purely from DOM nesting.
 *
 * The rules, and nothing more:
 *
 *   click            select the outermost frame under the pointer
 *   click (sibling)  once drilled in, stay at that depth
 *   double click     drill one level toward the pointer
 *   double click     on an already-selected text leaf, enter editing
 *   Escape           step back up one level, or leave editing first
 *
 * Everything is derived from the real ancestor chain, so there is no distance
 * heuristic, no timing window, and no way for two clicks in the same place to
 * disagree about what they selected.
 */

const CANVAS_ID = "[data-canvas-id]";
const ROOT = ".print-doc";

/** Ancestor chain under the pointer, outermost first. */
export function canvasChain(target: EventTarget | null): HTMLElement[] {
  if (!(target instanceof HTMLElement)) return [];
  const chain: HTMLElement[] = [];

  let node: HTMLElement | null = target.closest<HTMLElement>(CANVAS_ID);
  while (node) {
    chain.push(node);
    node = node.parentElement?.closest<HTMLElement>(CANVAS_ID) ?? null;
  }

  // Only nodes inside the page participate.
  return chain.filter((el) => el.closest(ROOT)).reverse();
}

const quote = (value: string) => value.replace(/(["\\])/g, "\\$1");

/**
 * Some ids carry their parent as a suffix in the DOM (`point:<a>:role:<b>`)
 * while the editor's selection keeps only the leading part. Fall back to a
 * prefix match so a selection still resolves to its element — without it, the
 * ancestor chain silently misses and drilling jumps back to the top.
 */
export function canvasElement(root: HTMLElement | Document, id: string) {
  return (
    root.querySelector<HTMLElement>(`[data-canvas-id="${quote(id)}"]`) ??
    root.querySelector<HTMLElement>(`[data-canvas-id^="${quote(id)}:"]`)
  );
}

/** The enclosing canvas node, or null when the node sits at the top level. */
export function canvasParent(el: HTMLElement): HTMLElement | null {
  const parent = el.parentElement?.closest<HTMLElement>(CANVAS_ID) ?? null;
  return parent?.closest(ROOT) ? parent : null;
}

export const isEditable = (el: HTMLElement | null) =>
  el?.dataset.canvasLeaf === "editable";

/**
 * A single click selects at the depth you are already working at: the node in
 * the chain sharing a parent with the current selection. Click anywhere
 * outside that parent and you pop back out to the top level, which is what
 * makes clicking away from a group feel like leaving it.
 */
export function resolveClick(
  target: EventTarget | null,
  selectedId: string | null,
): string | null {
  const chain = canvasChain(target);
  if (!chain.length) return null;

  const root = chain[0].closest<HTMLElement>(ROOT);
  const selected = selectedId && root ? canvasElement(root, selectedId) : null;
  if (!selected) return chain[0].dataset.canvasId ?? null;

  // Clicking the selected node again keeps it — drilling is double-click's job.
  if (chain.includes(selected)) return selectedId;

  const context = canvasParent(selected);
  const sibling = chain.find((el) => canvasParent(el) === context);
  return (sibling ?? chain[0]).dataset.canvasId ?? null;
}

export type DrillResult = { id: string; edit: boolean };

/**
 * A double click moves one level toward the pointer. When the selection is
 * already the deepest node there and it holds text, this is the click that
 * puts a caret in it.
 */
export function resolveDoubleClick(
  target: EventTarget | null,
  selectedId: string | null,
): DrillResult | null {
  const chain = canvasChain(target);
  if (!chain.length) return null;

  const root = chain[0].closest<HTMLElement>(ROOT);
  const selected = selectedId && root ? canvasElement(root, selectedId) : null;
  const index = selected ? chain.indexOf(selected) : -1;

  // Not on the current selection's path — treat it as a fresh drill from the top.
  if (index < 0) {
    const first = chain[0];
    return {
      id: first.dataset.canvasId!,
      edit: chain.length === 1 && isEditable(first),
    };
  }

  const next = chain[index + 1];
  if (next) {
    // Landing on the deepest node opens it straight away when it holds text.
    // Selecting a text leaf and then editing it are not meaningfully different
    // steps here, and splitting them cost a redundant double click.
    const deepest = index + 1 === chain.length - 1;
    return { id: next.dataset.canvasId!, edit: deepest && isEditable(next) };
  }

  // Already as deep as this chain goes.
  return isEditable(selected) ? { id: selectedId!, edit: true } : null;
}

/**
 * Put the caret where the pointer actually is, rather than defaulting to
 * offset zero — typing at the start of a line you clicked the middle of is
 * what makes an editor feel broken. Falls back to the end of the text.
 */
export function placeCaretFromPoint(el: HTMLElement, x: number, y: number) {
  el.focus({ preventScroll: true });

  const selection = window.getSelection();
  if (!selection) return;

  type LegacyDocument = Document & {
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
    caretPositionFromPoint?: (
      x: number,
      y: number,
    ) => { offsetNode: Node; offset: number } | null;
  };
  const doc = document as LegacyDocument;

  let range: Range | null = null;
  if (doc.caretRangeFromPoint) {
    range = doc.caretRangeFromPoint(x, y);
  } else if (doc.caretPositionFromPoint) {
    const position = doc.caretPositionFromPoint(x, y);
    if (position) {
      range = document.createRange();
      range.setStart(position.offsetNode, position.offset);
    }
  }

  // Ignore a hit that landed outside this node (gaps, padding, separators).
  if (!range || !el.contains(range.startContainer)) {
    range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
  }

  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

/** Escape steps out: the parent frame, or null once at the top level. */
export function resolveEscape(
  root: HTMLElement | Document,
  selectedId: string | null,
): string | null {
  if (!selectedId) return null;
  const el = canvasElement(root, selectedId);
  if (!el) return null;
  return canvasParent(el)?.dataset.canvasId ?? null;
}
