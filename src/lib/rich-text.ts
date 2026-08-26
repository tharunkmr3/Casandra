import type { TextMark } from "@/lib/types";

export type TextMarkKind = "bold" | "italic" | "underline" | "strike";
export type TextMarkStyle = Pick<TextMark, TextMarkKind>;

const styleAt = (marks: TextMark[] | undefined, index: number): TextMarkStyle => {
  const style: TextMarkStyle = {};
  for (const mark of marks ?? []) {
    if (index < mark.start || index >= mark.end) continue;
    if (mark.bold) style.bold = true;
    if (mark.italic) style.italic = true;
    if (mark.underline) style.underline = true;
    if (mark.strike) style.strike = true;
  }
  return style;
};

const sameStyle = (a: TextMarkStyle, b: TextMarkStyle) =>
  Boolean(a.bold) === Boolean(b.bold) &&
  Boolean(a.italic) === Boolean(b.italic) &&
  Boolean(a.underline) === Boolean(b.underline) &&
  Boolean(a.strike) === Boolean(b.strike);

const hasStyle = (style: TextMarkStyle) =>
  Boolean(style.bold || style.italic || style.underline || style.strike);

/** Replace one mark inside a character range, preserving every other mark. */
export function applyTextMark(
  marks: TextMark[] | undefined,
  start: number,
  end: number,
  kind: TextMarkKind,
  active: boolean,
  textLength: number,
): TextMark[] {
  const from = Math.max(0, Math.min(textLength, Math.min(start, end)));
  const to = Math.max(from, Math.min(textLength, Math.max(start, end)));
  if (from === to) return marks ?? [];

  const styles = Array.from({ length: textLength }, (_, index) => styleAt(marks, index));
  for (let index = from; index < to; index += 1) {
    styles[index] = { ...styles[index], [kind]: active || undefined };
  }

  const next: TextMark[] = [];
  let runStart = 0;
  for (let index = 1; index <= textLength; index += 1) {
    if (index < textLength && sameStyle(styles[runStart], styles[index])) continue;
    const style = styles[runStart];
    if (hasStyle(style)) next.push({ start: runStart, end: index, ...style });
    runStart = index;
  }
  return next;
}

export function textMarkActive(
  marks: TextMark[] | undefined,
  start: number,
  end: number,
  kind: TextMarkKind,
) {
  const from = Math.min(start, end);
  const to = Math.max(start, end);
  if (from === to) return false;
  for (let index = from; index < to; index += 1) {
    if (!styleAt(marks, index)[kind]) return false;
  }
  return true;
}

export type TextSegment = TextMarkStyle & { start: number; end: number; text: string };

export function textSegments(value: string, marks: TextMark[] | undefined): TextSegment[] {
  if (!value) return [{ start: 0, end: 0, text: value }];
  const segments: TextSegment[] = [];
  let runStart = 0;
  for (let index = 1; index <= value.length; index += 1) {
    if (index < value.length && sameStyle(styleAt(marks, runStart), styleAt(marks, index))) continue;
    segments.push({ start: runStart, end: index, text: value.slice(runStart, index), ...styleAt(marks, runStart) });
    runStart = index;
  }
  return segments;
}

/** Keep marks aligned through the common single contiguous browser edit. */
export function rebaseTextMarks(marks: TextMark[] | undefined, before: string, after: string): TextMark[] {
  if (!marks?.length || before === after) return marks ?? [];
  let prefix = 0;
  while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix += 1;
  let suffix = 0;
  while (
    suffix < before.length - prefix &&
    suffix < after.length - prefix &&
    before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
  ) suffix += 1;
  const removedEnd = before.length - suffix;
  const delta = after.length - before.length;
  return marks.flatMap((mark) => {
    if (mark.end <= prefix) return [mark];
    if (mark.start >= removedEnd) return [{ ...mark, start: mark.start + delta, end: mark.end + delta }];
    const start = Math.min(mark.start, prefix);
    const end = Math.max(start, Math.min(after.length, mark.end + delta));
    return end > start ? [{ ...mark, start, end }] : [];
  });
}
