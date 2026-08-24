import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * One label for a resume, shared by the sidebar and the canvas title so the
 * two are always literally the same string.
 */
export function resumeLabel(resume: { title: string; target_company: string }) {
  const title = resume.title.trim();
  // Rows created before titles were editable carry the placeholder as data;
  // treat it as unset so the target still names the document.
  return (title === "Untitled resume" ? "" : title)
    || resume.target_company.trim()
    || "Untitled resume";
}

/** "Mar 2021" — the only date format the documents use. */
export function monthYear(date: string | null | undefined) {
  if (!date) return "Present";
  const d = new Date(`${date.slice(0, 10)}T00:00:00`);
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export function dateRange(start: string | null, end: string | null) {
  return `${monthYear(start)} — ${end ? monthYear(end) : "Present"}`;
}

/** Compact metric rendering: 31 + "%" + increase -> "+31%" */
export function formatMetric(
  value: number | null,
  unit: string | null,
  direction: "increase" | "decrease" | "absolute" | null,
) {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  const num = Number.isInteger(n) ? n.toString() : n.toFixed(1);
  const sign = direction === "increase" ? "+" : direction === "decrease" ? "−" : "";
  return `${sign}${num}${unit ?? ""}`;
}
