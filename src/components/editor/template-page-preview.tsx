"use client";

import type { ReactNode } from "react";
import { fontFamilyCss } from "@/lib/fonts";
import {
  DEFAULT_PAGE_PRESENTATION,
  coverTemplate,
  sectionTemplate,
  type CoverTreatment,
  type DocTemplate,
} from "@/lib/templates";

/**
 * The single template preview in this codebase.
 *
 * It is deliberately *not* a shrunken ResumeDocument. At swatch size real
 * 12px body copy resolves to two grey pixels, and a template row shows three
 * of these at once, so a faithful miniature would read as noise three times
 * over. Instead this draws the page as mass: bars where lines of type go,
 * rules where rules go, and real text only for the one or two things that are
 * genuinely large on the page.
 *
 * What keeps it honest rather than decorative is that every measurement comes
 * from the template's own declared data — `presentation.page` for paper size,
 * margins, section rhythm, body scale, background, band and accent, and the
 * resolved section variants for the arrangement of each block. Change a
 * template's numbers and its preview changes with it.
 *
 * Drawn as SVG on a real page viewBox so one component serves a 42x30 toolbar
 * swatch and a 160px dialog thumbnail without a transform-scale trick, and so
 * it renders identically on screen and on paper.
 */

export type TemplatePreviewPage = "cover" | "one" | "two";

const PAPER = {
  a4: { w: 210, h: 297 },
  letter: { w: 216, h: 279 },
} as const;

/** Page units per CSS pixel of the real A4 canvas (794px wide at 96dpi). */
const PER_PX = 210 / 794;

const INK = "#2f333a";
const MUTED = "#dde2e9";
const RULE = "#c8cfd8";

export function TemplatePagePreview({
  template,
  page,
  name = "Alex Morgan",
  role = "Senior Product Designer",
  company,
}: {
  template: DocTemplate;
  page: TemplatePreviewPage;
  name?: string;
  role?: string;
  company?: string;
}) {
  const style = { ...DEFAULT_PAGE_PRESENTATION, ...template.presentation?.page };
  const paper = PAPER[style.pageSize === "letter" ? "letter" : "a4"];
  const pad = Math.max(7, (style.pagePadding ?? 50) * PER_PX);
  const gap = Math.max(2, (style.sectionGap ?? 14) * PER_PX);
  const body = (style.baseFontSize ?? 11.75) * PER_PX;
  const lead = body * 1.6;
  const weight = Math.max(0.85, body * 0.44);
  const inner = paper.w - pad * 2;
  const accent = style.bandColor ?? "#0d111b";
  const display = fontFamilyCss(style.secondaryFont ?? style.font);
  const tracking = (style.displayLetterSpacing ?? 0) * PER_PX;

  // A band eats into the text column on the side it sits, exactly as it does
  // on the page.
  const band = style.band ?? "none";
  const bandWeight = 1.6;
  const left = pad + (band === "left" ? bandWeight : 0);
  const width = inner - (band === "left" || band === "right" ? bandWeight : 0);

  const bar = (key: string, x: number, y: number, w: number, tone = MUTED) => (
    <rect key={key} x={x} y={y} width={Math.max(w, 0.5)} height={weight} rx={weight / 2} fill={tone} />
  );

  const content: ReactNode[] =
    page === "cover"
      ? coverPage({ cover: coverTemplate({ doc: template.id, sections: {} }), paper, pad, accent, display, tracking, name, role, company, bar, weight })
      : bodyPage({ template, page, left, width, pad, gap, lead, weight, accent, display, tracking, name, bar, paper });

  return (
    <svg
      viewBox={`0 0 ${paper.w} ${paper.h}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`${template.name}, ${page === "cover" ? "cover page" : page === "one" ? "resume page one" : "resume page two"}`}
      data-template-preview={template.id}
      data-template-preview-page={page}
      className="block size-full"
    >
      <rect x={0} y={0} width={paper.w} height={paper.h} fill={style.background || "#ffffff"} />
      {content}
      <Band where={band} color={accent} paper={paper} weight={bandWeight} />
    </svg>
  );
}

function Band({ where, color, paper, weight }: { where: string; color: string; paper: { w: number; h: number }; weight: number }) {
  if (where === "left") return <rect x={0} y={0} width={weight} height={paper.h} fill={color} />;
  if (where === "right") return <rect x={paper.w - weight} y={0} width={weight} height={paper.h} fill={color} />;
  if (where === "top") return <rect x={0} y={0} width={paper.w} height={weight} fill={color} />;
  if (where === "bottom") return <rect x={0} y={paper.h - weight} width={paper.w} height={weight} fill={color} />;
  return null;
}

/* -------------------------------------------------------------------------- */
/* cover                                                                      */
/* -------------------------------------------------------------------------- */

type Bar = (key: string, x: number, y: number, w: number, tone?: string) => ReactNode;

function coverArt(art: CoverTreatment["art"], paper: { w: number; h: number }, pad: number): ReactNode {
  const { kind, color, placement } = art;
  if (kind === "none") return null;
  if (kind === "rule") {
    const y = placement === "bottom" ? paper.h - pad : pad;
    return <rect key="art" x={pad} y={y} width={paper.w - pad * 2} height={1.1} fill={color} />;
  }
  if (kind === "column") {
    const w = paper.w * 0.11;
    return <rect key="art" x={placement === "right" ? paper.w - w : 0} y={0} width={w} height={paper.h} fill={color} />;
  }
  if (kind === "block") {
    const h = paper.h * 0.26;
    return <rect key="art" x={0} y={placement === "top" ? 0 : paper.h - h} width={paper.w} height={h} fill={color} />;
  }
  if (kind === "corner") {
    const s = paper.w * 0.3;
    return <polygon key="art" points={`${paper.w},${paper.h - s} ${paper.w},${paper.h} ${paper.w - s},${paper.h}`} fill={color} />;
  }
  // frame
  const i = pad * 0.55;
  return <rect key="art" x={i} y={i} width={paper.w - i * 2} height={paper.h - i * 2} fill="none" stroke={color} strokeWidth={0.7} />;
}

function coverPage({
  cover, paper, pad, accent, display, tracking, name, role, company, bar, weight,
}: {
  cover: CoverTreatment;
  paper: { w: number; h: number };
  pad: number;
  accent: string;
  display: string;
  tracking: number;
  name: string;
  role: string;
  company?: string;
  bar: Bar;
  weight: number;
}): ReactNode[] {
  const { variant } = cover;
  const art = coverArt(cover.art, paper, pad);

  // Each variant places the same three pieces of type differently. Sizes are a
  // fraction of the page so they hold at any render size.
  const nameSize = variant === "editorial" ? paper.w * 0.088 : paper.w * 0.068;
  const metaSize = paper.w * 0.026;
  const columnInset = cover.art.kind === "column" && cover.art.placement === "left" ? paper.w * 0.11 : 0;

  const centred = variant === "centered";
  const x = centred ? paper.w / 2 : pad + columnInset;
  const anchor = centred ? "middle" : "start";
  const nameY = variant === "editorial" ? pad + nameSize : variant === "split" ? paper.h * 0.42 : centred ? paper.h * 0.44 : paper.h * 0.52;
  const width = paper.w - pad * 2 - columnInset;

  return [
    art,
    <text key="name" x={x} y={nameY} textAnchor={anchor} fontFamily={display} fontSize={nameSize} fontWeight={600} letterSpacing={tracking} fill={INK}>
      {name}
    </text>,
    <text key="role" x={x} y={nameY + metaSize * 2.1} textAnchor={anchor} fontFamily={display} fontSize={metaSize} fill="#6b7686">
      {role}
    </text>,
    company ? (
      <text key="company" x={x} y={nameY + metaSize * 3.7} textAnchor={anchor} fontFamily={display} fontSize={metaSize} fontWeight={600} fill={accent}>
        {company}
      </text>
    ) : null,
    <rect key="mark" x={centred ? paper.w / 2 - width * 0.06 : x} y={nameY + metaSize * 5} width={width * 0.12} height={0.8} fill={accent} />,
    // A cover carries a short paragraph of address copy, nothing more.
    ...[0, 1, 2].map((i) =>
      bar(`copy-${i}`, centred ? paper.w / 2 - (width * (i === 2 ? 0.24 : 0.34)) : x, nameY + metaSize * 7 + i * weight * 3.4, width * (i === 2 ? 0.48 : 0.68)),
    ),
  ];
}

/* -------------------------------------------------------------------------- */
/* resume pages                                                               */
/* -------------------------------------------------------------------------- */

function bodyPage({
  template, page, left, width, pad, gap, lead, weight, accent, display, tracking, name, bar, paper,
}: {
  template: DocTemplate;
  page: "one" | "two";
  left: number;
  width: number;
  pad: number;
  gap: number;
  lead: number;
  weight: number;
  accent: string;
  display: string;
  tracking: number;
  name: string;
  bar: Bar;
  paper: { w: number; h: number };
}): ReactNode[] {
  const variant = (key: Parameters<typeof sectionTemplate>[1]) =>
    sectionTemplate({ doc: template.id, sections: {} }, key);
  const out: ReactNode[] = [];
  let y = pad;
  const right = left + width;

  /** A section heading: a short accent-tinted bar plus its hairline rule. */
  const heading = (key: string) => {
    out.push(bar(`${key}-h`, left, y, width * 0.19, accent));
    y += weight * 2.2;
    out.push(<rect key={`${key}-r`} x={left} y={y} width={width} height={0.35} fill={RULE} />);
    y += gap * 0.55;
  };

  const lines = (key: string, widths: number[]) => {
    widths.forEach((w, i) => {
      out.push(bar(`${key}-${i}`, left, y, width * w));
      y += lead;
    });
  };

  if (page === "one") {
    // ---- header: the only place real type is large enough to read ----
    const profile = variant("profile");
    const nameSize = paper.w * 0.042;
    const split = profile === "split";
    const centred = profile === "centered";
    out.push(
      <text
        key="name"
        x={centred ? left + width / 2 : left}
        y={y + nameSize}
        textAnchor={centred ? "middle" : "start"}
        fontFamily={display}
        fontSize={nameSize}
        fontWeight={600}
        letterSpacing={tracking}
        fill={INK}
      >
        {name}
      </text>,
    );
    y += nameSize * 1.35;
    if (profile !== "minimal") {
      out.push(bar("role", centred ? left + width / 2 - width * 0.14 : left, y, width * 0.28, RULE));
      y += weight * 2.4;
    }
    // Contact line: right-aligned beside the name when split, else in flow.
    out.push(
      bar(
        "contact",
        split ? right - width * 0.3 : centred ? left + width / 2 - width * 0.2 : left,
        split ? pad + weight : y,
        width * (split ? 0.3 : 0.4),
      ),
    );
    if (!split) y += weight * 2.6;
    y += gap * 0.5;

    // ---- summary ----
    const summary = variant("summary");
    if (summary === "labelled") heading("summary");
    if (summary === "lede") {
      // A standfirst sets larger, so it eats more vertical space per line.
      out.push(bar("lede-0", left, y, width * 0.94, RULE));
      y += lead * 1.35;
      out.push(bar("lede-1", left, y, width * 0.66, RULE));
      y += lead * 1.35;
    } else {
      lines("sum", [0.96, 0.9, 0.71]);
    }
    y += gap;

    // ---- experience ----
    heading("exp");
    const exp = variant("experience");
    const compact = exp === "compact";
    // A resume page is a full page. Keep laying entries down until the bottom
    // margin, so a template with tighter type genuinely shows more of them.
    const floor = paper.h - pad;
    for (let entry = 0; entry < 10; entry += 1) {
      if (y + weight * 3 + lead * 2 > floor) break;
      if (exp === "dates-led") {
        out.push(bar(`e${entry}-d`, left, y, width * 0.22));
        y += weight * 2.2;
        out.push(bar(`e${entry}-t`, left, y, width * 0.6, INK));
      } else {
        out.push(bar(`e${entry}-t`, left, y, width * (exp === "title-led" ? 0.58 : 0.5), INK));
        out.push(bar(`e${entry}-d`, right - width * 0.19, y, width * 0.19));
      }
      y += weight * (compact ? 2.2 : 2.8);
      for (const line of compact ? [0.93, 0.84] : [0.95, 0.85]) {
        out.push(bar(`e${entry}-b${line}`, left + width * 0.03, y, width * (line - 0.03)));
        y += lead * (compact ? 0.9 : 1);
      }
      y += compact ? gap * 0.4 : gap * 0.7;
    }
    return out;
  }

  // ---- page two: the sections that continue past the fold ----
  heading("proj");
  const projects = variant("projects");
  // Projects take the top half; skills and education close the page out.
  const projectFloor = paper.h * 0.52;
  for (let entry = 0; entry < 6 && y + weight * 3 < projectFloor; entry += 1) {
    out.push(bar(`p${entry}-t`, left, y, width * 0.44, INK));
    if (projects === "linked") out.push(bar(`p${entry}-u`, right - width * 0.26, y, width * 0.26, accent));
    y += weight * 2.6;
    if (projects !== "compact") {
      for (const line of [0.93, 0.82]) {
        out.push(bar(`p${entry}-b${line}`, left + width * 0.03, y, width * (line - 0.03)));
        y += lead;
      }
    }
    y += gap * 0.55;
  }
  y += gap * 0.5;

  heading("skills");
  const skills = variant("skills");
  if (skills === "columns") {
    const col = width * 0.46;
    for (const row of [0, 1, 2]) {
      out.push(bar(`s${row}-a`, left, y, col * 0.9));
      out.push(bar(`s${row}-b`, left + width * 0.54, y, col * 0.82));
      y += lead;
    }
  } else if (skills === "flat") {
    lines("skill", [0.96, 0.58]);
  } else {
    lines("skill", [0.9, 0.83, 0.74]);
  }
  y += gap;

  heading("edu");
  const education = variant("education");
  for (const entry of [0, 1]) {
    out.push(bar(`d${entry}-s`, left, y, width * 0.42, INK));
    out.push(bar(`d${entry}-y`, right - width * 0.16, y, width * 0.16));
    y += weight * 2.4;
    if (education === "standard") {
      out.push(bar(`d${entry}-f`, left, y, width * 0.34));
      y += lead;
    }
    y += gap * 0.4;
  }
  y += gap * 0.5;

  // A page two runs to the bottom margin like any other page: whatever room is
  // left carries the earlier roles that spilled over the fold.
  const exp = variant("experience");
  if (y + weight * 6 + lead * 2 < paper.h - pad) {
    heading("earlier");
    for (let entry = 0; entry < 8 && y + weight * 3 + lead < paper.h - pad; entry += 1) {
      out.push(bar(`x${entry}-t`, left, y, width * 0.5, INK));
      out.push(bar(`x${entry}-d`, right - width * 0.19, y, width * 0.19));
      y += weight * 2.4;
      for (const line of exp === "compact" ? [0.9] : [0.93]) {
        if (y + weight > paper.h - pad) break;
        out.push(bar(`x${entry}-b${line}`, left + width * 0.03, y, width * (line - 0.03)));
        y += lead;
      }
      y += gap * 0.5;
    }
  }

  return out;
}
