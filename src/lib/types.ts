export type Ownership = "led" | "co_led" | "contributed" | "supported";
export type MetricDirection = "increase" | "decrease" | "absolute";
export type LayoutBehavior =
  | "executive"
  | "designer"
  | "engineer"
  | "founder"
  | "generalist";
export type ResumeStatus = "draft" | "published";
export type DocFont = "sans" | "serif" | "mono" | "open-runde" | `google:${string}`;
/** Any hex the swatch panel offers; print always overrides it to white. */
export type DocBackground = string;
/** Where the accent band sits on the page, if anywhere. */
export type DocBand = "none" | "top" | "left" | "right" | "bottom";
export type DocPageSize = "a4" | "letter";
export type DocStyle = {
  /** Legacy primary family; kept for existing toolbar/published documents. */
  font: DocFont;
  /** Global reading face for body copy and metadata. Falls back to `font`. */
  primaryFont?: DocFont;
  /** Display face for names, section headings, and role/project labels. */
  secondaryFont?: DocFont;
  /** Default body size in pixels. Existing documents retain the 12.5px scale. */
  baseFontSize?: number;
  /** Inherited page-wide tracking in pixels; explicit text styles override it. */
  letterSpacing?: number;
  /** Optional Display-role tracking. Zero/missing preserves established heading rhythm. */
  displayLetterSpacing?: number;
  /** Optional page-wide text color. Missing preserves each template's native hierarchy. */
  textColor?: string;
  background: DocBackground;
  band?: DocBand;
  bandColor?: string;
  sectionGap?: number;
  /** Legacy equal internal whitespace from all four page edges, in pixels. */
  pagePadding?: number;
  /** Horizontal page whitespace. Falls back to `pagePadding`. */
  pagePaddingHorizontal?: number;
  /** Vertical page whitespace. Falls back to `pagePadding`. */
  pagePaddingVertical?: number;
  pageSize?: DocPageSize;
};

/**
 * Per-block canvas geometry. Defined once and shared — four copies of this
 * shape had drifted apart, and the one the inspector used was missing a field
 * the editor was already writing.
 */
export type BlockGeometry = {
  width: number;
  spaceAfter: number;
  spaceBefore?: number;
  spacingMode?: "top" | "bottom" | "both";
  alignment?: "left" | "center" | "right" | "justify";
  itemOrder?: string[];
  childGap?: number;
  layout?: "single" | "split-right" | "split-left";
  fontSize?: number;
  fontFamily?: DocFont;
  fontWeight?: number;
  fontStyle?: "normal" | "italic";
  textDecoration?: "none" | "underline";
  textStrike?: boolean;
  lineHeight?: number;
  letterSpacing?: number;
  textTransform?: "none" | "uppercase" | "lowercase" | "capitalize";
  textValue?: string;
  /** Character-level formatting ranges for editable canvas text. */
  textMarks?: TextMark[];
};

export type TextMark = {
  start: number;
  end: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
};

/** Body sections the editor can reorder and hide. The header is always shown. */
export type SectionKey =
  | "summary"
  | "experience"
  | "projects"
  | "skills"
  | "education";
export type LinkKind =
  | "github" | "linkedin" | "portfolio" | "writing" | "dribbble" | "x" | "other";
export type ProjectKind =
  | "product" | "case_study" | "open_source" | "side_project" | "research";
export type SkillCategory =
  | "language" | "framework" | "tool" | "platform" | "domain" | "craft" | "leadership";

/** One person-named field: a label and what they put in it. */
export type ProfileField = { id: string; label: string; value: string };
export type ProfileSection = { id: string; title: string };

/**
 * The parts of the master resume the schema did not anticipate. `fields` is
 * keyed by section — a built-in key like "experience", or a custom section's
 * id — so adding a field to a section that exists and to one the person just
 * invented are the same operation.
 */
export type ProfileExtras = {
  sections: ProfileSection[];
  /** Person-named skill headings. Skills reference these by id. */
  skillGroups: ProfileSection[];
  /** Editable heading for skills which have not yet been assigned a group. */
  ungroupedSkillTitle: string;
  /** Editable labels for the built-in tabs; custom sections store their own title. */
  sectionTitles: Record<string, string>;
  fields: Record<string, ProfileField[]>;
  /** Visibility is deliberately metadata, so hiding never destroys a value. */
  hiddenSections: string[];
  hiddenFields: Record<string, string[]>;
};

export const EMPTY_PROFILE_EXTRAS: ProfileExtras = {
  sections: [], skillGroups: [], ungroupedSkillTitle: "", sectionTitles: {}, fields: {}, hiddenSections: [], hiddenFields: {},
};

export type Profile = {
  id: string;
  account_id: string;
  handle: string;
  full_name: string;
  headline: string;
  summary: string;
  location: string;
  email: string;
  phone: string;
  website: string;
  extras: ProfileExtras;
};

export type AccountIdentity = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string;
};

export type ProfileSummary = Pick<Profile, "id" | "handle" | "full_name" | "headline">;

export type Link = {
  id: string;
  profile_id: string;
  kind: LinkKind;
  label: string;
  url: string;
  sort_index: number;
};

export type Role = {
  id: string;
  profile_id: string;
  company: string;
  title: string;
  location: string;
  employment_type: string;
  start_date: string;
  end_date: string | null;
  summary: string;
  team_size: number | null;
  reports: number | null;
  sort_index: number;
};

export type Project = {
  id: string;
  profile_id: string;
  role_id: string | null;
  name: string;
  kind: ProjectKind;
  your_role: string;
  url: string;
  summary: string;
  start_date: string | null;
  end_date: string | null;
  sort_index: number;
};

export type Achievement = {
  id: string;
  profile_id: string;
  role_id: string | null;
  project_id: string | null;
  headline: string;
  detail: string;
  ownership: Ownership;
  team_size: number | null;
  metric_label: string | null;
  metric_value: number | null;
  metric_unit: string | null;
  metric_direction: MetricDirection | null;
  metric_baseline: string | null;
  users_affected: string | null;
  timeframe: string | null;
  tags: string[];
  skills: string[];
  occurred_on: string | null;
  sort_index: number;
};

export type Skill = {
  id: string;
  profile_id: string;
  name: string;
  category: SkillCategory;
  years: number | null;
  is_core: boolean;
  group_id?: string | null;
  sort_index?: number;
};

export type Education = {
  id: string;
  profile_id: string;
  school: string;
  degree: string;
  field: string;
  start_date: string | null;
  end_date: string | null;
  notes: string;
  sort_index: number;
};

export type Evidence = {
  id: string;
  profile_id: string;
  achievement_id: string | null;
  project_id: string | null;
  kind: "screenshot" | "link" | "metric" | "document" | "quote";
  title: string;
  url: string;
  body: string;
  sort_index: number;
};

/**
 * The words on a cover page, and nothing else. Its arrangement, art and accent
 * are a template concern (`CoverTreatment`), so switching template restyles an
 * existing cover rather than orphaning it.
 */
export type ResumeCover = {
  enabled: boolean;
  greeting?: string;
  body?: string;
  signoff?: string;
};

export type Resume = {
  id: string;
  profile_id: string;
  slug: string;
  /** Denormalised from the profile so public share links resolve without it. */
  handle: string;
  title: string;
  target_company: string;
  target_role: string;
  target_jd: string;
  behavior: LayoutBehavior;
  status: ResumeStatus;
  /** Editor overrides: which sections are hidden and what order they run in. */
  sections: {
    order: SectionKey[];
    /** Version of the default order used when this resume last saved. */
    orderVersion?: number;
    hidden: SectionKey[];
    roleOrder?: string[];
    projectOrder?: string[];
    bulletOrder?: string[];
    educationOrder?: string[];
    customBlocks?: CanvasCustomBlock[];
    /** Resume-local visibility for Content-panel fields and records. */
    hiddenContentItems?: string[];
    sectionTitles?: Partial<Record<SectionKey, string>>;
  };
  style: DocStyle;
  /** Document template + per-section sub-template overrides. */
  templates: { doc: string; sections: Record<string, string> };
  /** Per-block canvas geometry, keyed by block id. */
  blocks: Record<string, BlockGeometry>;
  /** Cover page copy. Absent on rows created before the column existed. */
  cover: ResumeCover | null;
  /**
   * The master profile data this resume was created or explicitly refreshed
   * from. Keeping it on the resume makes master-profile edits opt-in for
   * existing documents instead of silently changing them.
   */
  master_snapshot: Vault | null;
  composed: ComposedResume | null;
  created_at: string;
  updated_at: string;
};

/** Everything the vault holds for one person. Input to the engine. */
export type Vault = {
  profile: Profile;
  links: Link[];
  roles: Role[];
  projects: Project[];
  achievements: Achievement[];
  skills: Skill[];
  education: Education[];
  evidence: Evidence[];
};

/* --------------------------------------------------------------------------
   Composition output — the frozen snapshot the public page renders.
   -------------------------------------------------------------------------- */

export type ComposedBullet = {
  id: string;
  /** One line, ATS-safe. What goes in the PDF. */
  text: string;
  /** Why the engine kept it, shown in the composer. */
  score: number;
  reasons: string[];
  /** Human layer only: the expanded story behind the line. */
  detail: string;
  metric: {
    label: string | null;
    display: string | null;
    baseline: string | null;
    usersAffected: string | null;
    timeframe: string | null;
  } | null;
  ownership: Ownership;
  teamSize: number | null;
  evidence: { kind: string; title: string; url: string; body: string }[];
};

export type ComposedRole = {
  id: string;
  company: string;
  title: string;
  location: string;
  dates: string;
  summary: string;
  teamSize: number | null;
  bullets: ComposedBullet[];
};

export type ComposedProject = {
  id: string;
  name: string;
  kind: ProjectKind;
  yourRole: string;
  url: string;
  summary: string;
  dates: string;
  bullets: ComposedBullet[];
};

export type ComposedResume = {
  behavior: LayoutBehavior;
  target: { company: string; role: string };
  header: {
    name: string;
    headline: string;
    location: string;
    email: string;
    phone: string;
    website: string;
    links: { id: string; label: string; url: string; kind: LinkKind }[];
  };
  summary: string;
  /**
   * The order body sections render in. Carried on the snapshot so a published
   * resume renders exactly as composed, without re-deriving from the behavior.
   */
  order: SectionKey[];
  sectionTitles?: Partial<Record<SectionKey, string>>;
  customBlocks?: CanvasCustomBlock[];
  style: DocStyle;
  /**
   * Layout carried on the snapshot too, for the same reason as `order`: the
   * share page renders only this column, so anything the editor can change
   * has to travel with it.
   */
  templates: { doc: string; sections: Record<string, string> };
  blocks: Record<string, BlockGeometry>;
  roles: ComposedRole[];
  projects: ComposedProject[];
  skills: { group: string; items: string[] }[];
  education: {
    id: string; school: string; degree: string; field: string; dates: string;
  }[];
  /** Diagnostics surfaced in the composer, never on the public page. */
  meta: {
    composedAt: string;
    consideredCount: number;
    includedCount: number;
    matchedKeywords: string[];
    estimatedLines: number;
  };
};

export type CanvasCustomBlock = {
  id: string;
  afterId: string;
  kind: "text" | "list" | "image" | "section";
  title?: string;
  text?: string;
  items?: string[];
  url?: string;
  alt?: string;
};
