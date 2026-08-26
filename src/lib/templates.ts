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

/**
 * A cover page is layout, exactly like every other template decision: the
 * words live on the resume row, the treatment lives here. `variant` picks the
 * arrangement; `art` describes the one decorative element it is allowed, so a
 * cover can never drift into a free-form canvas.
 */
export type CoverArtKind = "none" | "rule" | "block" | "column" | "corner" | "frame";
export type CoverArtPlacement = "top" | "bottom" | "left" | "right" | "full";

export type CoverTreatment = {
  variant: "centered" | "stacked" | "split" | "editorial";
  art: {
    kind: CoverArtKind;
    color: string;
    placement: CoverArtPlacement;
  };
};

export const DEFAULT_COVER_TREATMENT: CoverTreatment = {
  variant: "stacked",
  art: { kind: "rule", color: "#0d111b", placement: "top" },
};

export type DocTemplate = {
  id: string;
  name: string;
  description: string;
  category: string;
  sections: Partial<Record<BlockKey, string>>;
  /** How this template lays out an optional cover page. */
  cover: CoverTreatment;
  presentation?: {
    page?: Partial<DocStyle>;
    /**
     * Calibration for the template's authored hierarchy. This keeps readable
     * body copy at the shared baseline without flattening display typography.
     */
    textScale?: number;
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

/**
 * Body size is a document rule, not a template styling choice. It is also the
 * reference for the Text & spacing control, so 100% is the former 120% size.
 */
export const DOCUMENT_BASE_FONT_SIZE = 15;

/**
 * The authored template CSS uses this physical scale reference. It stays
 * stable when the editor's displayed percentage baseline is reframed.
 */
export const RESUME_TYPE_SCALE_REFERENCE = 12.5;

export const DEFAULT_PAGE_PRESENTATION: DocStyle = {
  font: "sans",
  primaryFont: "sans",
  secondaryFont: "serif",
  baseFontSize: DOCUMENT_BASE_FONT_SIZE,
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
    {
      id: "poster-grid",
      name: "Poster grid",
      description: "Oversized name and role at left, with contact details stacked at right.",
      category: "Header",
    },
    {
      id: "index-grid",
      name: "Index grid",
      description: "Compact identity at left with contact details in the adjacent column.",
      category: "Header",
    },
    {
      id: "ledger-masthead",
      name: "Ledger masthead",
      description: "A ruled serif masthead with the introduction and contact register side by side.",
      category: "Technical",
    },
    {
      id: "atelier-masthead",
      name: "Atelier masthead",
      description: "A fashion-editorial nameplate with a resume kicker, long rules, and right-aligned contact details.",
      category: "Editorial",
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
    {
      id: "embedded",
      name: "Embedded",
      description: "Places the summary inside the masthead instead of creating a separate section.",
      category: "Technical",
    },
    {
      id: "about-me",
      name: "About me",
      description: "A labelled personal statement using the editorial About me heading.",
      category: "Editorial",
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
    {
      id: "description-grid",
      name: "Description grid",
      description: "Role details and supporting descriptions sit in adjacent columns.",
      category: "Editorial",
    },
    {
      id: "ledger-pairs",
      name: "Ledger pairs",
      description: "Dense ruled role records paired across two columns.",
      category: "Technical",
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
    {
      id: "description-grid",
      name: "Description grid",
      description: "Project metadata and evidence sit in adjacent columns.",
      category: "Editorial",
    },
    {
      id: "ledger-pairs",
      name: "Ledger pairs",
      description: "Compact project records paired across two columns.",
      category: "Technical",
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
    {
      id: "matrix",
      name: "Matrix",
      description: "Four compact vertical skill lists across the page.",
      category: "Editorial",
    },
    {
      id: "ledger-row",
      name: "Ledger row",
      description: "Small labelled skill groups distributed across a ruled row.",
      category: "Technical",
    },
    {
      id: "atelier-groups",
      name: "Atelier groups",
      description: "Compact uppercase skill categories with one clean bulleted list per group.",
      category: "Editorial",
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
    {
      id: "degree-led",
      name: "Degree first",
      description: "Qualification and school lead, with dates on the following line.",
      category: "Editorial",
    },
    {
      id: "stacked-detail",
      name: "Stacked detail",
      description: "School, qualification and date are stacked into a compact record.",
      category: "Editorial",
    },
    {
      id: "ledger-pairs",
      name: "Ledger pairs",
      description: "Dated qualifications paired across a ruled row.",
      category: "Technical",
    },
  ],
};

/**
 * Every template here is differentiated only by things that survive a printer:
 * type pairing, size, tracking, negative space, and one accent colour. None of
 * them need hover, animation or a screen-only affordance to read as themselves,
 * because the product promise is that the PDF and the share link are the same
 * document.
 */
const DOCUMENT_TEMPLATE_CATALOG: DocTemplate[] = [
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
    cover: {
      variant: "stacked",
      art: { kind: "rule", color: "#718096", placement: "top" },
    },
    presentation: {
      page: {
        font: "sans",
        primaryFont: "sans",
        secondaryFont: "serif",
        baseFontSize: DOCUMENT_BASE_FONT_SIZE,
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

  {
    // The id the `templates` column has defaulted to since the very first
    // migration. It had no definition, so every untouched row silently fell
    // back to Minimal — this is that default, made real.
    id: "classic",
    name: "Classic",
    description:
      "Georgia throughout, centred masthead, wide margins. The formal letter of resumes.",
    category: "Formal",
    sections: {
      profile: "centered",
      summary: "labelled",
      experience: "standard",
      projects: "standard",
      skills: "inline",
      education: "standard",
    },
    cover: {
      variant: "centered",
      art: { kind: "frame", color: "#1f2a44", placement: "full" },
    },
    presentation: {
      page: {
        font: "serif",
        primaryFont: "serif",
        secondaryFont: "serif",
        baseFontSize: DOCUMENT_BASE_FONT_SIZE,
        letterSpacing: 0,
        displayLetterSpacing: 0.2,
        background: "#ffffff",
        band: "none",
        bandColor: "#1f2a44",
        sectionGap: 19,
        pagePadding: 62,
        pageSize: "a4",
      },
      group: { layout: "single", childGap: 0, alignment: "left" },
      groups: {
        profile: { spaceAfter: 10, alignment: "center" },
        summary: { spaceAfter: 6 },
      },
    },
  },

  {
    id: "atlas",
    name: "Atlas",
    description:
      "A dated spine down the left, tight display tracking, and a cobalt accent edge.",
    category: "Modern",
    sections: {
      profile: "split",
      summary: "paragraph",
      experience: "dates-led",
      projects: "standard",
      skills: "columns",
      education: "compact",
    },
    cover: {
      variant: "split",
      art: { kind: "column", color: "#1d4ed8", placement: "left" },
    },
    presentation: {
      page: {
        font: "sans",
        primaryFont: "sans",
        secondaryFont: "open-runde",
        baseFontSize: DOCUMENT_BASE_FONT_SIZE,
        letterSpacing: 0,
        displayLetterSpacing: -0.45,
        background: "#ffffff",
        band: "left",
        bandColor: "#1d4ed8",
        sectionGap: 16,
        pagePadding: 54,
        pageSize: "a4",
      },
      group: { layout: "single", childGap: 2 },
      groups: {
        profile: { spaceAfter: 8 },
        summary: { spaceAfter: 4, width: 78 },
        skills: { childGap: 4 },
      },
    },
  },

  {
    id: "studio",
    name: "Studio",
    description:
      "Warm paper, monospaced labels, project links up front. Built for portfolios.",
    category: "Studio",
    sections: {
      profile: "stacked",
      summary: "lede",
      experience: "title-led",
      projects: "linked",
      skills: "flat",
      education: "compact",
    },
    cover: {
      variant: "editorial",
      art: { kind: "block", color: "#c2410c", placement: "bottom" },
    },
    presentation: {
      page: {
        font: "open-runde",
        primaryFont: "open-runde",
        secondaryFont: "mono",
        baseFontSize: DOCUMENT_BASE_FONT_SIZE,
        letterSpacing: 0.05,
        displayLetterSpacing: -0.2,
        background: "#fdfbf7",
        band: "top",
        bandColor: "#c2410c",
        sectionGap: 22,
        pagePadding: 46,
        pageSize: "a4",
      },
      group: { layout: "single", childGap: 2 },
      groups: {
        profile: { spaceAfter: 12 },
        summary: { spaceAfter: 8, width: 82 },
        projects: { childGap: 6 },
      },
    },
  },

  {
    id: "swiss-grid",
    name: "Swiss Grid",
    description:
      "Warm ivory paper, an oversized tracked masthead, and a disciplined label-to-content grid.",
    category: "Modernist",
    sections: {
      profile: "poster-grid",
      summary: "labelled",
      experience: "title-led",
      projects: "standard",
      skills: "columns",
      education: "degree-led",
    },
    cover: {
      variant: "editorial",
      art: { kind: "none", color: "#111111", placement: "full" },
    },
    presentation: {
      textScale: 0.7,
      page: {
        font: "sans",
        primaryFont: "sans",
        secondaryFont: "sans",
        baseFontSize: DOCUMENT_BASE_FONT_SIZE,
        letterSpacing: -0.08,
        displayLetterSpacing: 0,
        background: "#f2f1e8",
        band: "none",
        bandColor: "#111111",
        sectionGap: 38,
        pagePadding: 49,
        pagePaddingHorizontal: 49,
        pagePaddingVertical: 49,
        pageSize: "a4",
      },
      group: { layout: "single", childGap: 0, alignment: "left" },
      groups: {
        profile: { spaceAfter: 18 },
        summary: { spaceAfter: 2 },
        experience: { childGap: 15 },
        projects: { childGap: 12 },
        skills: { childGap: 8 },
        education: { childGap: 8 },
      },
    },
  },

  {
    id: "editorial-index",
    name: "Editorial Index",
    description:
      "Generous white margins and a precise three-column index for role context and supporting evidence.",
    category: "Editorial",
    sections: {
      profile: "index-grid",
      summary: "labelled",
      experience: "description-grid",
      projects: "description-grid",
      skills: "matrix",
      education: "stacked-detail",
    },
    cover: {
      variant: "editorial",
      art: { kind: "none", color: "#111111", placement: "full" },
    },
    presentation: {
      textScale: 1.05,
      page: {
        font: "sans",
        primaryFont: "sans",
        secondaryFont: "sans",
        baseFontSize: DOCUMENT_BASE_FONT_SIZE,
        letterSpacing: -0.04,
        displayLetterSpacing: 0,
        background: "#ffffff",
        band: "none",
        bandColor: "#111111",
        sectionGap: 46,
        pagePadding: 52,
        pagePaddingHorizontal: 84,
        pagePaddingVertical: 52,
        pageSize: "a4",
      },
      group: { layout: "single", childGap: 0, alignment: "left" },
      groups: {
        profile: { spaceAfter: 2 },
        summary: { spaceAfter: 0 },
        experience: { childGap: 27 },
        projects: { childGap: 27 },
        skills: { childGap: 0 },
        education: { childGap: 22 },
      },
    },
  },

  {
    id: "ledger",
    name: "Technical Ledger",
    description:
      "A dense ruled serif system with paired records for long technical careers.",
    category: "Technical",
    sections: {
      profile: "ledger-masthead",
      summary: "embedded",
      experience: "ledger-pairs",
      projects: "ledger-pairs",
      skills: "ledger-row",
      education: "ledger-pairs",
    },
    cover: {
      variant: "stacked",
      art: { kind: "none", color: "#111111", placement: "full" },
    },
    presentation: {
      textScale: 1.16,
      page: {
        font: "google:STIX Two Text",
        primaryFont: "google:STIX Two Text",
        secondaryFont: "google:STIX Two Text",
        baseFontSize: DOCUMENT_BASE_FONT_SIZE,
        letterSpacing: -0.03,
        displayLetterSpacing: 0,
        background: "#f1f1f0",
        band: "none",
        bandColor: "#111111",
        sectionGap: 0,
        pagePadding: 24,
        pagePaddingHorizontal: 24,
        pagePaddingVertical: 24,
        pageSize: "a4",
      },
      group: { layout: "single", childGap: 0, alignment: "left" },
      groups: {
        profile: { spaceAfter: 0 },
        summary: { spaceAfter: 0 },
        experience: { childGap: 0 },
        projects: { childGap: 0 },
        skills: { childGap: 0 },
        education: { childGap: 0 },
      },
    },
  },
  {
    id: "atelier-columns",
    name: "Atelier Columns",
    description:
      "A crisp monochrome résumé with a fashion-editorial masthead and asymmetric sidebar grid.",
    category: "Editorial",
    sections: {
      profile: "atelier-masthead",
      summary: "about-me",
      experience: "title-led",
      projects: "standard",
      skills: "atelier-groups",
      education: "stacked-detail",
    },
    cover: {
      variant: "editorial",
      art: { kind: "none", color: "#171717", placement: "full" },
    },
    presentation: {
      // Atelier has a deliberately generous editorial scale.
      textScale: 1.2,
      page: {
        font: "google:Funnel Sans",
        primaryFont: "google:Funnel Sans",
        secondaryFont: "google:Funnel Sans",
        baseFontSize: DOCUMENT_BASE_FONT_SIZE,
        letterSpacing: -0.04,
        displayLetterSpacing: 0.15,
        background: "#ffffff",
        band: "none",
        bandColor: "#171717",
        sectionGap: 0,
        pagePadding: 56,
        pagePaddingHorizontal: 56,
        pagePaddingVertical: 56,
        pageSize: "a4",
      },
      group: { layout: "single", childGap: 0, alignment: "left" },
      groups: {
        profile: { spaceAfter: 0 },
        summary: { spaceAfter: 0 },
        experience: { childGap: 18 },
        projects: { childGap: 14 },
        skills: { childGap: 10 },
        education: { childGap: 14 },
      },
    },
  },
];

/**
 * Only the deliberately supported templates are exposed to the product.
 * Keeping the historical catalogue private preserves a readable migration
 * trail without turning the picker back into a marketplace.
 */
export const DOC_TEMPLATES: DocTemplate[] = DOCUMENT_TEMPLATE_CATALOG.filter(
  (template) => template.id === "swiss-grid" || template.id === "editorial-index" || template.id === "ledger" || template.id === "atelier-columns",
);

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
  /** Overrides the doc template's cover treatment. Never holds cover copy. */
  cover?: Partial<CoverTreatment>;
  /** Per-resume presentation memory. Content and ordering never live here. */
  customizations?: Record<string, TemplateCustomization>;
};

export const DEFAULT_TEMPLATES: Templates = { doc: "swiss-grid", sections: {} };

/** Legacy or unknown ids render as Swiss Grid without invalidating stored data. */
export function resolveDocTemplate(id: string | undefined): DocTemplate {
  return DOC_TEMPLATES.find((item) => item.id === id) ?? DOC_TEMPLATES[0];
}

export function templatePageDefaults(t: Templates | undefined): DocStyle {
  const active = resolveDocTemplate((t ?? DEFAULT_TEMPLATES).doc);
  return {
    ...DEFAULT_PAGE_PRESENTATION,
    ...active.presentation?.page,
    // Do not let a template supply a competing body-size scale.
    baseFontSize: DOCUMENT_BASE_FONT_SIZE,
  };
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

/**
 * The cover treatment a resume actually renders with, after doc + override.
 * Mirrors `sectionTemplate`: an override only wins when the doc template it was
 * recorded against still exists, so a stale id can never strand a cover in a
 * half-applied state.
 */
export function coverTemplate(t: Templates | undefined): CoverTreatment {
  const templates = t ?? DEFAULT_TEMPLATES;
  const doc = resolveDocTemplate(templates.doc);
  const base = doc.cover ?? DEFAULT_COVER_TREATMENT;
  const knownTemplate = DOC_TEMPLATES.some((item) => item.id === templates.doc);
  if (!knownTemplate || !templates.cover) return base;
  return {
    ...base,
    ...templates.cover,
    art: { ...base.art, ...templates.cover.art },
  };
}
