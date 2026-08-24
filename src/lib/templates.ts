import type { DocFont, DocStyle, SectionKey } from "@/lib/types";

/**
 * Templates in Folio are *layouts*, never content.
 *
 * A document template is a named set of section sub-templates; each section
 * then has its own variants, so Profile can be split while Experience stays
 * standard. Every variant is single-column with real headings and real list
 * items — the ATS guarantee holds whichever you pick, which is why this can
 * exist without becoming a template marketplace.
 */

export type BlockKey = SectionKey | "profile";

export type SectionTemplate = {
  id: string;
  name: string;
  description: string;
  category: string;
};

export type DocTemplate = {
  id: string;
  name: string;
  description: string;
  category: string;
  sections: Partial<Record<BlockKey, string>>;
  presentation?: {
    page?: Partial<DocStyle>;
    group?: Partial<GroupPresentationDefaults>;
    groups?: Record<string, Partial<GroupPresentationDefaults>>;
  };
};

export type GroupPresentationDefaults = {
  width: number;
  spaceBefore: number;
  spaceAfter: number;
  spacingMode: "top" | "bottom" | "both";
  alignment: "left" | "center" | "right" | "justify";
  childGap: number;
  layout: "single" | "split-right" | "split-left";
};

export const DEFAULT_PAGE_PRESENTATION: DocStyle = {
  font: "sans",
  primaryFont: "sans",
  secondaryFont: "serif",
  baseFontSize: 11.75,
  letterSpacing: 0,
  displayLetterSpacing: -0.1,
  background: "#ffffff",
  band: "none",
  bandColor: "#0d111b",
  sectionGap: 14,
  pagePadding: 50,
  pageSize: "a4",
};

export const DEFAULT_GROUP_PRESENTATION: GroupPresentationDefaults = {
  width: 100,
  spaceBefore: 0,
  spaceAfter: 0,
  spacingMode: "both",
  alignment: "left",
  childGap: 0,
  layout: "single",
};

export const SECTION_TEMPLATES: Record<BlockKey, SectionTemplate[]> = {
  profile: [
    {
      id: "stacked",
      name: "Stacked",
      description: "Name, then role, then a single contact line.",
      category: "Header",
    },
    {
      id: "split",
      name: "Split",
      description: "Name and role on the left, contact details on the right.",
      category: "Header",
    },
    {
      id: "centered",
      name: "Centered",
      description: "Everything centred. Reads formal.",
      category: "Header",
    },
    {
      id: "minimal",
      name: "Minimal",
      description: "Name and contact only — no role line.",
      category: "Header",
    },
  ],

  summary: [
    {
      id: "paragraph",
      name: "Paragraph",
      description: "An unlabelled opening paragraph.",
      category: "Basic",
    },
    {
      id: "labelled",
      name: "Labelled",
      description: "Under a Summary heading, like every other section.",
      category: "Basic",
    },
    {
      id: "lede",
      name: "Lede",
      description: "Set slightly larger, as a standfirst.",
      category: "Statement",
    },
  ],

  experience: [
    {
      id: "standard",
      name: "Standard",
      description: "Company and title on one line, dates right-aligned.",
      category: "Basic",
    },
    {
      id: "compact",
      name: "Compact",
      description: "Tighter spacing and inline dates. Fits more on the page.",
      category: "Basic",
    },
    {
      id: "title-led",
      name: "Title first",
      description: "Leads with what you did, not where you did it.",
      category: "Features",
    },
    {
      id: "dates-led",
      name: "Dates first",
      description: "A dated spine down the page.",
      category: "Timelines",
    },
  ],

  projects: [
    {
      id: "standard",
      name: "Standard",
      description: "Name, summary and supporting bullets.",
      category: "Basic",
    },
    {
      id: "compact",
      name: "Compact",
      description: "One line each, no bullets.",
      category: "Basic",
    },
    {
      id: "linked",
      name: "Linked",
      description: "Foregrounds the URL for portfolio and open-source work.",
      category: "Features",
    },
  ],

  skills: [
    {
      id: "inline",
      name: "Grouped",
      description: "One line per group: label, then a comma list.",
      category: "Basic",
    },
    {
      id: "columns",
      name: "Two columns",
      description: "Groups paired across two columns to save vertical space.",
      category: "Basic",
    },
    {
      id: "flat",
      name: "Flat",
      description: "A single comma-separated line, no groups.",
      category: "Basic",
    },
  ],

  education: [
    {
      id: "standard",
      name: "Standard",
      description: "School, degree and dates on their own rows.",
      category: "Basic",
    },
    {
      id: "compact",
      name: "Compact",
      description: "One line per qualification.",
      category: "Basic",
    },
  ],
};

export const DOC_TEMPLATES: DocTemplate[] = [
  {
    id: "minimal",
    name: "Minimal",
    description:
      "Quiet editorial typography, fine rules, and a calm single-column reading flow.",
    category: "Editorial",
    sections: {
      profile: "minimal",
      summary: "lede",
      experience: "standard",
      projects: "standard",
      skills: "inline",
      education: "compact",
    },
    presentation: {
      page: {
        font: "sans",
        primaryFont: "sans",
        secondaryFont: "serif",
        baseFontSize: 11.75,
        letterSpacing: 0,
        displayLetterSpacing: -0.1,
        background: "#ffffff",
        band: "none",
        bandColor: "#718096",
        sectionGap: 14,
        pagePadding: 50,
        pageSize: "a4",
      },
      group: { layout: "single", childGap: 0 },
      groups: {
        profile: { spaceAfter: 2 },
        summary: { spaceAfter: 2 },
      },
    },
  },
];

export type TemplateCustomization = {
  page: DocStyle;
  sections: Partial<Record<BlockKey, string>>;
  blocks: Record<string, {
    width: number;
    spaceAfter: number;
    spaceBefore?: number;
    spacingMode?: "top" | "bottom" | "both";
    alignment?: "left" | "center" | "right" | "justify";
    childGap?: number;
    layout?: "single" | "split-right" | "split-left";
    fontSize?: number;
    fontFamily?: DocFont;
    fontWeight?: number;
    lineHeight?: number;
    letterSpacing?: number;
    textTransform?: "none" | "uppercase" | "lowercase" | "capitalize";
  }>;
};

export type Templates = {
  doc: string;
  sections: Partial<Record<BlockKey, string>>;
  /** Per-resume presentation memory. Content and ordering never live here. */
  customizations?: Record<string, TemplateCustomization>;
};

export const DEFAULT_TEMPLATES: Templates = { doc: "minimal", sections: {} };

/** Legacy or unknown ids render as Minimal without invalidating stored data. */
export function resolveDocTemplate(id: string | undefined): DocTemplate {
  return DOC_TEMPLATES.find((item) => item.id === id) ?? DOC_TEMPLATES[0];
}

export function templatePageDefaults(t: Templates | undefined): DocStyle {
  const active = resolveDocTemplate((t ?? DEFAULT_TEMPLATES).doc);
  return { ...DEFAULT_PAGE_PRESENTATION, ...active.presentation?.page };
}

export function templateGroupDefaults(t: Templates | undefined, id: string): GroupPresentationDefaults {
  const active = resolveDocTemplate((t ?? DEFAULT_TEMPLATES).doc);
  const kind = id.includes(":") ? id.slice(0, id.indexOf(":")) : id;
  return {
    ...DEFAULT_GROUP_PRESENTATION,
    ...active?.presentation?.group,
    ...active?.presentation?.groups?.[kind],
    ...active?.presentation?.groups?.[id],
  };
}

/** The template a section actually renders with, after doc + override. */
export function sectionTemplate(t: Templates | undefined, key: BlockKey): string {
  const templates = t ?? DEFAULT_TEMPLATES;
  const knownTemplate = DOC_TEMPLATES.some((item) => item.id === templates.doc);
  const override = templates.sections?.[key];
  if (override && knownTemplate) return override;

  const doc = resolveDocTemplate(templates.doc);
  return doc.sections[key] ?? SECTION_TEMPLATES[key][0].id;
}

/** Every category across a template set, for the modal's filter chips. */
export function categoriesFor(items: { category: string }[]): string[] {
  return ["All", ...new Set(items.map((i) => i.category))];
}
