import type { Achievement, LayoutBehavior, Project, SectionKey, Skill } from "@/lib/types";

/**
 * A layout behavior is not a template. It is a set of *priorities*: what the
 * engine weights when ranking evidence, how much of the page each section is
 * allowed to claim, and which supporting material surfaces at all.
 *
 * The user does not pick "Template #27". They pick how they want their career
 * perceived, and the same vault composes differently underneath.
 */
export type BehaviorSpec = {
  id: LayoutBehavior;
  name: string;
  tagline: string;
  description: string;

  /** Ranking weights. Must sum to 1. */
  weights: {
    relevance: number;
    strength: number;
    recency: number;
    ownership: number;
    fit: number;
  };

  /** How the page is budgeted. */
  layout: {
    maxRoles: number;
    maxBulletsPerRole: number;
    maxOlderRoleBullets: number;
    maxProjects: number;
    showSummary: boolean;
    showProjects: boolean;
    showSkills: boolean;
    /** Section order for the document body. */
    order: ("summary" | "experience" | "projects" | "skills" | "education")[];
    /** Display scale for the name in the header. */
    nameScale: "xl" | "lg" | "md";
  };

  /**
   * Behavior-specific fit: how well a single achievement embodies what this
   * reading of a career is trying to prove. Returns 0..1.
   */
  fit: (a: Achievement) => number;

  /** Which supporting projects this behavior cares about. */
  projectFit: (p: Project) => number;

  /** How skills are grouped in the skills section. */
  skillGroups: (skills: Skill[]) => { group: string; items: string[] }[];
};

const has = (arr: string[], ...needles: string[]) =>
  arr.some((v) => needles.some((n) => v.toLowerCase().includes(n)));

const LEADERSHIP = ["leadership", "hiring", "mentorship", "strategy", "org", "team"];
const CRAFT = ["design", "research", "prototyp", "accessibility", "content", "brand", "ux", "ui"];
const TECH = ["engineering", "platform", "infra", "api", "performance", "tooling", "open-source", "data"];
const TRACTION = ["revenue", "arr", "growth", "fundrais", "traction", "gtm", "launch", "acquisition"];

/** Scope: does this achievement demonstrate reach? */
const scopeSignal = (a: Achievement) => {
  let s = 0;
  if (a.users_affected) s += 0.45;
  if (a.team_size && a.team_size >= 5) s += 0.35;
  else if (a.team_size) s += 0.2;
  if (a.ownership === "led") s += 0.2;
  return Math.min(1, s);
};

const byCategory = (skills: Skill[], cats: string[], label: string) => {
  const items = skills
    .filter((s) => cats.includes(s.category))
    .sort((a, b) => Number(b.is_core) - Number(a.is_core) || (b.years ?? 0) - (a.years ?? 0))
    .map((s) => s.name);
  return items.length ? [{ group: label, items }] : [];
};

export const BEHAVIORS: Record<LayoutBehavior, BehaviorSpec> = {
  executive: {
    id: "executive",
    name: "Executive",
    tagline: "Scope, judgement, outcomes",
    description:
      "A large name, a real summary, and only the highest-altitude achievements. " +
      "Fewer lines, each one carrying organisational weight.",
    weights: { relevance: 0.22, strength: 0.24, recency: 0.16, ownership: 0.2, fit: 0.18 },
    layout: {
      maxRoles: 4,
      maxBulletsPerRole: 3,
      maxOlderRoleBullets: 1,
      maxProjects: 0,
      showSummary: true,
      showProjects: false,
      showSkills: true,
      order: ["summary", "experience", "education", "skills"],
      nameScale: "xl",
    },
    fit: (a) =>
      Math.min(
        1,
        scopeSignal(a) * 0.7 + (has([...a.tags, ...a.skills], ...LEADERSHIP) ? 0.3 : 0),
      ),
    projectFit: () => 0,
    skillGroups: (s) =>
      byCategory(s, ["leadership", "domain", "craft"], "Focus"),
  },

  designer: {
    id: "designer",
    name: "Product Designer",
    tagline: "Craft, case studies, product impact",
    description:
      "Case-study projects sit alongside experience, portfolio links are given " +
      "real estate, and craft skills lead the skills block.",
    weights: { relevance: 0.26, strength: 0.22, recency: 0.14, ownership: 0.14, fit: 0.24 },
    layout: {
      maxRoles: 4,
      maxBulletsPerRole: 3,
      maxOlderRoleBullets: 2,
      maxProjects: 2,
      showSummary: true,
      showProjects: true,
      showSkills: true,
      order: ["summary", "experience", "projects", "education", "skills"],
      nameScale: "lg",
    },
    fit: (a) => {
      let s = has([...a.tags, ...a.skills], ...CRAFT) ? 0.6 : 0.15;
      if (a.users_affected) s += 0.2;
      if (a.project_id) s += 0.2;
      return Math.min(1, s);
    },
    projectFit: (p) =>
      p.kind === "case_study" ? 1 : p.kind === "product" ? 0.8 : 0.4,
    skillGroups: (s) => [
      ...byCategory(s, ["craft"], "Craft"),
      ...byCategory(s, ["tool", "framework", "language"], "Tools"),
      ...byCategory(s, ["domain", "leadership"], "Domains"),
    ],
  },

  engineer: {
    id: "engineer",
    name: "Engineer",
    tagline: "Systems, projects, technical context",
    description:
      "Technical surface area leads. Open-source and side projects surface, " +
      "skills are grouped by kind, and bullets keep their systems detail.",
    weights: { relevance: 0.3, strength: 0.2, recency: 0.16, ownership: 0.1, fit: 0.24 },
    layout: {
      maxRoles: 4,
      maxBulletsPerRole: 4,
      maxOlderRoleBullets: 2,
      maxProjects: 3,
      showSummary: true,
      showProjects: true,
      showSkills: true,
      order: ["summary", "experience", "projects", "education", "skills"],
      nameScale: "md",
    },
    fit: (a) => {
      let s = has([...a.tags, ...a.skills], ...TECH) ? 0.6 : 0.15;
      if (a.metric_value !== null) s += 0.2;
      if (has(a.tags, "open-source")) s += 0.2;
      return Math.min(1, s);
    },
    projectFit: (p) =>
      p.kind === "open_source" ? 1 : p.kind === "product" ? 0.7 : 0.5,
    skillGroups: (s) => [
      ...byCategory(s, ["language"], "Languages"),
      ...byCategory(s, ["framework", "tool"], "Frameworks & tools"),
      ...byCategory(s, ["platform", "domain"], "Platforms"),
      ...byCategory(s, ["craft", "leadership"], "Practice"),
    ],
  },

  founder: {
    id: "founder",
    name: "Founder",
    tagline: "Companies, products, traction",
    description:
      "Ownership and traction dominate. Products and outcomes are foregrounded, " +
      "and everything you merely contributed to falls away.",
    weights: { relevance: 0.2, strength: 0.26, recency: 0.14, ownership: 0.24, fit: 0.16 },
    layout: {
      maxRoles: 3,
      maxBulletsPerRole: 4,
      maxOlderRoleBullets: 1,
      maxProjects: 3,
      showSummary: true,
      showProjects: true,
      showSkills: false,
      order: ["summary", "experience", "projects", "education"],
      nameScale: "xl",
    },
    fit: (a) => {
      let s = a.ownership === "led" ? 0.45 : a.ownership === "co_led" ? 0.3 : 0.05;
      if (has([...a.tags, ...a.skills], ...TRACTION)) s += 0.35;
      if (a.users_affected) s += 0.2;
      return Math.min(1, s);
    },
    projectFit: (p) => (p.kind === "product" ? 1 : 0.6),
    skillGroups: () => [],
  },

  generalist: {
    id: "generalist",
    name: "Generalist",
    tagline: "Balanced, evidence-first",
    description:
      "No thumb on the scale. Ranks purely on relevance to the target and the " +
      "strength of the evidence behind each claim.",
    weights: { relevance: 0.34, strength: 0.26, recency: 0.18, ownership: 0.12, fit: 0.1 },
    layout: {
      maxRoles: 4,
      maxBulletsPerRole: 3,
      maxOlderRoleBullets: 2,
      maxProjects: 2,
      showSummary: true,
      showProjects: true,
      showSkills: true,
      order: ["summary", "experience", "projects", "education", "skills"],
      nameScale: "lg",
    },
    fit: (a) => scopeSignal(a) * 0.5 + (a.metric_value !== null ? 0.5 : 0),
    projectFit: (p) => (p.kind === "case_study" || p.kind === "product" ? 0.9 : 0.5),
    skillGroups: (s) => [
      ...byCategory(s, ["craft", "leadership"], "Core"),
      ...byCategory(s, ["language", "framework", "tool", "platform"], "Technical"),
      ...byCategory(s, ["domain"], "Domains"),
    ],
  },
};

export const BEHAVIOR_LIST = Object.values(BEHAVIORS);

/**
 * Section order v2 places Skills after Education in every behavior that shows
 * both. Rows saved before this version often persisted the former default as
 * if it were a user choice, so migrate only that exact legacy sequence. Once
 * a resume is saved at v2, an intentional move back above Education is kept.
 */
export const SECTION_ORDER_VERSION = 2;

export function migrateSectionOrder(
  behavior: LayoutBehavior,
  sections?: { order?: SectionKey[]; orderVersion?: number },
): SectionKey[] {
  const stored = sections?.order ?? [];
  if (!stored.length || sections?.orderVersion === SECTION_ORDER_VERSION) return stored;

  const currentDefault = BEHAVIORS[behavior].layout.order as SectionKey[];
  const legacyDefault = [...currentDefault];
  const educationIndex = legacyDefault.indexOf("education");
  const skillsIndex = legacyDefault.indexOf("skills");
  if (educationIndex >= 0 && skillsIndex > educationIndex) {
    [legacyDefault[educationIndex], legacyDefault[skillsIndex]] = [
      legacyDefault[skillsIndex],
      legacyDefault[educationIndex],
    ];
  }

  const isLegacyDefault = stored.length === legacyDefault.length &&
    stored.every((key, index) => key === legacyDefault[index]);
  return isLegacyDefault ? [...currentDefault] : stored;
}
