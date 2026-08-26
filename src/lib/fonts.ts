import type { DocFont } from "@/lib/types";

/** Local/self-hosted resume fonts. Google families are represented as `google:*`. */
export const LOCAL_FONT_OPTIONS: { value: DocFont; label: string; css: string; meta: string }[] = [
  { value: "sans", label: "Inter", css: "var(--font-inter), sans-serif", meta: "Sans" },
  { value: "open-runde", label: "Open Runde", css: "'Open Runde', ui-sans-serif, system-ui, sans-serif", meta: "Sans" },
  { value: "serif", label: "Georgia", css: "Georgia, serif", meta: "Serif" },
  { value: "mono", label: "SF Mono", css: "ui-monospace, 'SF Mono', Menlo, monospace", meta: "Mono" },
];

export const fontFamilyName = (font: DocFont) =>
  font.startsWith("google:")
    ? font.slice(7)
    : LOCAL_FONT_OPTIONS.find((item) => item.value === font)?.label ?? "Font";

export const fontFamilyCss = (font: DocFont | string) => {
  if (font.startsWith("google:")) return `'${font.slice(7)}', sans-serif`;
  return LOCAL_FONT_OPTIONS.find((item) => item.value === font)?.css ?? LOCAL_FONT_OPTIONS[0].css;
};
