import { BEHAVIORS, migrateSectionOrder } from "./behaviors";
import { dateRange, formatMetric } from "@/lib/utils";
import { DEFAULT_PAGE_PRESENTATION } from "@/lib/templates";
import type {
  CanvasCustomBlock,
  Achievement,
  ComposedBullet,
  ComposedProject,
  ComposedResume,
  ComposedRole,
  DocStyle,
  LayoutBehavior,
  SectionKey,
  Vault,
} from "@/lib/types";

/** A person-created skills heading takes precedence for the skills assigned to
 * it; unassigned skills retain the selected resume behaviour's grouping. */
function groupedSkills(
  skills: Vault["skills"],
  groups: { id: string; title: string }[],
  fallback: (skills: Vault["skills"]) => { group: string; items: string[] }[],
) {
  const manual = groups.map((group) => ({
    group: group.title || "Untitled skill section",
    items: skills.filter((skill) => skill.group_id === group.id).map((skill) => skill.name),
  })).filter((group) => group.items.length);
  const unassigned = skills.filter((skill) => !skill.group_id || !groups.some((group) => group.id === skill.group_id));
  return [...manual, ...fallback(unassigned)];
}

/* ==========================================================================
   1. Target parsing
   ========================================================================== */

const STOPWORDS = new Set(
  ("a an and are as at be by for from has have in is it its of on or that the to " +
    "with will you your we our their they this these those work working role " +
    "team teams experience years year strong ability able across including etc " +
    "who what when how all any more most other such can may should must would " +
    "about into over under than then them there here also well being been but " +
    "not new use used using help helps helping make makes making")
    .split(" "),
);

export type Target = {
  company: string;
  role: string;
  /** Multi-word phrases worth matching whole, e.g. "design systems". */
  phrases: string[];
  /** Single tokens. */
  tokens: Set<string>;
  /** True when the user gave us nothing to match against. */
  empty: boolean;
};

export function parseTarget(company: string, role: string, jd: string): Target {
  const corpus = `${role} ${jd}`.toLowerCase();
  const words = corpus
    .replace(/[^a-z0-9+#./\- ]/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/^[-.]+|[-.]+$/g, ""))
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));

  // Bigrams carry most of the signal in job descriptions ("design systems",
  // "payment infrastructure"), so we keep them alongside single tokens.
  const phrases: string[] = [];
  const raw = corpus.replace(/[^a-z0-9+#./\- ]/g, " ").split(/\s+/).filter(Boolean);
  for (let i = 0; i < raw.length - 1; i++) {
    if (STOPWORDS.has(raw[i]) || STOPWORDS.has(raw[i + 1])) continue;
    if (raw[i].length < 3 || raw[i + 1].length < 3) continue;
    phrases.push(`${raw[i]} ${raw[i + 1]}`);
  }

  return {
    company,
    role,
    phrases: [...new Set(phrases)],
    tokens: new Set(words),
    empty: words.length === 0,
  };
}

/* ==========================================================================
   2. Signals
   ========================================================================== */

/** Mirrors achievement_strength() in SQL so previews are instant. */
export function evidenceStrength(a: Achievement): number {
  let s = 0;
  if (a.metric_value !== null && a.metric_value !== undefined) s += 34;
  if (a.metric_baseline) s += 12;
  if (a.users_affected) s += 14;
  s += a.ownership === "led" || a.ownership === "co_led" ? 14 : 6;
  if (a.team_size !== null && a.team_size !== undefined) s += 10;
  if (a.timeframe) s += 8;
  if (a.tags.length > 0) s += 8;
  return Math.min(100, s);
}

/** What the career editor should ask about next. */
export function missingDimensions(a: Achievement): {
  key: string;
  question: string;
  worth: number;
}[] {
  const gaps: { key: string; question: string; worth: number }[] = [];
  if (a.metric_value === null || a.metric_value === undefined)
    gaps.push({ key: "metric", question: "What changed, in a number?", worth: 34 });
  if (!a.users_affected)
    gaps.push({ key: "users_affected", question: "How many people did it affect?", worth: 14 });
  if (!a.metric_baseline)
    gaps.push({ key: "metric_baseline", question: "What was it before?", worth: 12 });
  if (a.team_size === null || a.team_size === undefined)
    gaps.push({ key: "team_size", question: "How big was the team?", worth: 10 });
  if (a.ownership !== "led" && a.ownership !== "co_led")
    gaps.push({ key: "ownership", question: "What was your ownership?", worth: 8 });
  if (!a.timeframe)
    gaps.push({ key: "timeframe", question: "Over what period?", worth: 8 });
  if (a.tags.length === 0)
    gaps.push({ key: "tags", question: "What domain was this in?", worth: 8 });
  return gaps.sort((x, y) => y.worth - x.worth);
}

const OWNERSHIP_SCORE = { led: 1, co_led: 0.75, contributed: 0.45, supported: 0.25 };

function recencyScore(dateStr: string | null): number {
  if (!dateStr) return 0.5;
  const then = new Date(`${dateStr.slice(0, 10)}T00:00:00`).getTime();
  const years = (Date.now() - then) / (365.25 * 24 * 3600 * 1000);
  return Math.max(0.08, Math.min(1, 1 - years / 12));
}

function relevanceScore(a: Achievement, t: Target): { score: number; matched: string[] } {
  if (t.empty) return { score: 0.5, matched: [] };

  const matched = new Set<string>();
  let points = 0;

  // Explicit skills and tags are the highest-confidence match.
  for (const s of [...a.skills, ...a.tags]) {
    const lower = s.toLowerCase();
    if (t.phrases.includes(lower)) {
      points += 2.2;
      matched.add(s);
      continue;
    }
    const parts = lower.split(/[\s-]+/).filter((w) => w.length > 2);
    if (parts.length && parts.every((p) => t.tokens.has(p))) {
      points += 1.6;
      matched.add(s);
    } else if (parts.some((p) => t.tokens.has(p))) {
      points += 0.7;
      matched.add(s);
    }
  }

  // The headline gets a lighter weight — it is prose, not a label.
  for (const w of a.headline.toLowerCase().split(/\s+/)) {
    const clean = w.replace(/[^a-z0-9]/g, "");
    if (clean.length > 3 && !STOPWORDS.has(clean) && t.tokens.has(clean)) {
      points += 0.35;
      matched.add(clean);
    }
  }

  return { score: Math.min(1, points / 5), matched: [...matched] };
}

export type ScoredAchievement = {
  achievement: Achievement;
  score: number;
  reasons: string[];
  matched: string[];
};

export function scoreAchievement(
  a: Achievement,
  behavior: LayoutBehavior,
  target: Target,
): ScoredAchievement {
  const spec = BEHAVIORS[behavior];
  const w = spec.weights;

  const rel = relevanceScore(a, target);
  const strength = evidenceStrength(a) / 100;
  const recency = recencyScore(a.occurred_on);
  const ownership = OWNERSHIP_SCORE[a.ownership];
  const fit = spec.fit(a);

  const score =
    (rel.score * w.relevance +
      strength * w.strength +
      recency * w.recency +
      ownership * w.ownership +
      fit * w.fit) *
    100;

  // Reasons are shown in the composer so the ranking is never a black box.
  const reasons: string[] = [];
  if (!target.empty && rel.score > 0.45)
    reasons.push(`Matches ${rel.matched.slice(0, 3).join(", ")}`);
  if (strength >= 0.85) reasons.push("Fully evidenced");
  else if (strength < 0.5) reasons.push("Thin evidence");
  if (a.metric_value !== null) reasons.push("Quantified");
  if (fit > 0.7) reasons.push(`Reads as ${spec.name.toLowerCase()}`);
  if (recency < 0.35) reasons.push("Older work");
  if (a.ownership === "led") reasons.push("You led it");

  return { achievement: a, score: Math.round(score), reasons, matched: rel.matched };
}

/* ==========================================================================
   3. Bullet compilation

   Structured evidence -> one ATS-safe line. Clauses are appended in priority
   order and dropped when the line exceeds the behavior's character budget, so
   the most valuable information always survives the trim.
   ========================================================================== */

const lower1 = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);
const num = (n: number) =>
  Number.isInteger(n) ? n.toLocaleString("en-US") : n.toFixed(1);

/**
 * True when the headline already says what the metric label says, e.g. headline
 * "Cut contribution-change support tickets" against label "Support tickets".
 * Without this check the line reads "Cut support tickets, cutting support
 * tickets 42%".
 */
function headlineCoversLabel(headline: string, label: string): boolean {
  const words = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, " ")
      .split(/[\s-]+/)
      .filter((w) => w.length > 3 && !STOPWORDS.has(w));

  const labelWords = words(label);
  if (!labelWords.length) return false;
  const headWords = new Set(words(headline));
  return labelWords.every((w) => headWords.has(w));
}

function metricClause(a: Achievement): { text: string; joiner: string } | null {
  if (a.metric_value === null || a.metric_value === undefined) return null;
  const unit = a.metric_unit ?? "";
  const v = num(Number(a.metric_value));
  const directed = a.metric_direction === "increase" || a.metric_direction === "decrease";

  // Absolute: a unit that starts with a space is already a noun phrase
  // ("4 designers hired"), so it stands on its own.
  if (!directed) {
    if (unit.startsWith(" ")) return { text: `${v}${unit}`, joiner: ", " };
    const label = a.metric_label ? lower1(a.metric_label) : "results";
    return { text: `${v}${unit} ${label}`, joiner: ", " };
  }

  // The headline already names the measure — attach the number to the verb
  // that is already there rather than restating it.
  if (a.metric_label && headlineCoversLabel(a.headline, a.metric_label)) {
    return { text: `by ${v}${unit}`, joiner: " " };
  }

  const label = a.metric_label ? lower1(a.metric_label) : "results";
  const verb = a.metric_direction === "increase" ? "lifting" : "cutting";
  return { text: `${verb} ${label} ${v}${unit}`, joiner: ", " };
}

export function compileBulletText(a: Achievement, budget: number): string {
  let text = a.headline.trim().replace(/\.$/, "");

  const metric = metricClause(a);
  if (metric) text += `${metric.joiner}${metric.text}`;

  // Each candidate clause, in the order we are willing to lose them.
  const optional: string[] = [];
  if (a.metric_baseline) optional.push(` (${a.metric_baseline})`);
  if (a.users_affected) optional.push(` for ${lower1(a.users_affected)}`);
  if (a.team_size && (a.ownership === "led" || a.ownership === "co_led"))
    optional.push(
      `; ${a.ownership === "led" ? "led" : "co-led"} a team of ${a.team_size}`,
    );
  if (a.timeframe) optional.push(` ${lower1(a.timeframe)}`);

  for (const clause of optional) {
    if (text.length + clause.length <= budget) text += clause;
  }

  return `${text}.`;
}

function toComposedBullet(
  s: ScoredAchievement,
  vault: Vault,
  budget: number,
  override?: string | null,
): ComposedBullet {
  const a = s.achievement;
  return {
    id: a.id,
    text: override?.trim() ? override.trim() : compileBulletText(a, budget),
    score: s.score,
    reasons: s.reasons,
    // `detail` is the private story behind a claim — it shapes which lines get
    // chosen but is never rendered, so it must not ride along in the snapshot
    // the public share page serves.
    detail: "",
    metric:
      a.metric_value !== null && a.metric_value !== undefined
        ? {
            label: a.metric_label,
            display: formatMetric(
              Number(a.metric_value),
              a.metric_unit,
              a.metric_direction,
            ),
            baseline: a.metric_baseline,
            usersAffected: a.users_affected,
            timeframe: a.timeframe,
          }
        : null,
    ownership: a.ownership,
    teamSize: a.team_size,
    evidence: vault.evidence
      .filter((e) => e.achievement_id === a.id)
      .sort((x, y) => x.sort_index - y.sort_index)
      .map((e) => ({ kind: e.kind, title: e.title, url: e.url, body: e.body })),
  };
}

/* ==========================================================================
   4. Composition
   ========================================================================== */

export type ComposeOptions = {
  behavior: LayoutBehavior;
  company?: string;
  role?: string;
  jd?: string;
  /** Per-achievement user overrides layered on top of the ranking. */
  selections?: Record<
    string,
    { included?: boolean; pinned?: boolean; text_override?: string | null }
  >;
  /** Editor overrides for section order and visibility. */
  sections?: {
    order?: SectionKey[];
    orderVersion?: number;
    hidden?: SectionKey[];
    roleOrder?: string[];
    projectOrder?: string[];
    bulletOrder?: string[];
    educationOrder?: string[];
    customBlocks?: CanvasCustomBlock[];
    hiddenContentItems?: string[];
    sectionTitles?: Partial<Record<SectionKey, string>>;
  };
  style?: DocStyle;
  templates?: { doc: string; sections: Record<string, string> };
  blocks?: Record<string, {
    width: number;
    spaceAfter: number;
    spaceBefore?: number;
    spacingMode?: "top" | "bottom" | "both";
    alignment?: "left" | "center" | "right" | "justify";
    itemOrder?: string[];
    fontSize?: number;
    fontWeight?: number;
    lineHeight?: number;
    letterSpacing?: number;
    textTransform?: "none" | "uppercase" | "lowercase" | "capitalize";
    textValue?: string;
  }>;
};

export const DEFAULT_STYLE: DocStyle = {
  ...DEFAULT_PAGE_PRESENTATION,
};

/**
 * Resolves the behavior's default section order against the user's overrides.
 * Anything the user has explicitly ordered comes first, in their order; any
 * section the behavior offers that they have not touched keeps its default
 * position, so adding a behavior section later never silently disappears.
 */
function resolveOrder(
  behaviorOrder: SectionKey[],
  overrides: { order?: SectionKey[]; hidden?: SectionKey[] } | undefined,
): SectionKey[] {
  const hidden = new Set(overrides?.hidden ?? []);
  const wanted = (overrides?.order ?? []).filter((k) => behaviorOrder.includes(k));
  const rest = behaviorOrder.filter((k) => !wanted.includes(k));
  return [...wanted, ...rest].filter((k) => !hidden.has(k));
}

export function compose(vault: Vault, opts: ComposeOptions): ComposedResume {
  const spec = BEHAVIORS[opts.behavior];
  const target = parseTarget(opts.company ?? "", opts.role ?? "", opts.jd ?? "");
  const sel = opts.selections ?? {};
  const budget = opts.behavior === "executive" ? 165 : 195;
  const order = resolveOrder(spec.layout.order, {
    ...opts.sections,
    order: migrateSectionOrder(opts.behavior, opts.sections),
  });
  const shows = (k: SectionKey) => order.includes(k);

  const scored = vault.achievements.map((a) => scoreAchievement(a, opts.behavior, target));

  const rank = (a: ScoredAchievement, b: ScoredAchievement) => {
    const ap = sel[a.achievement.id]?.pinned ? 1 : 0;
    const bp = sel[b.achievement.id]?.pinned ? 1 : 0;
    if (ap !== bp) return bp - ap;
    return b.score - a.score;
  };
  const bulletOrder = opts.sections?.bulletOrder ?? [];
  const rankBullets = (a: ScoredAchievement, b: ScoredAchievement) => {
    const ai = bulletOrder.indexOf(a.achievement.id);
    const bi = bulletOrder.indexOf(b.achievement.id);
    if (ai !== -1 || bi !== -1) {
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    }
    return rank(a, b);
  };

  // A resume must never collapse to an empty evidence document. Historical
  // data may contain every achievement explicitly excluded; in that case the
  // composer safely falls back to its ranked evidence set until one is chosen.
  const hasIncludedEvidence = scored.some((item) => sel[item.achievement.id]?.included !== false);
  const isIncluded = (id: string) => !hasIncludedEvidence || sel[id]?.included !== false;

  /* --- experience --------------------------------------------------------- */
  const roleOrder = opts.sections?.roleOrder ?? [];
  const orderedRoles = [...vault.roles].sort((a, b) => {
    const ai = roleOrder.indexOf(a.id);
    const bi = roleOrder.indexOf(b.id);
    if (ai !== -1 || bi !== -1) {
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    }
    if (!a.end_date && b.end_date) return -1;
    if (a.end_date && !b.end_date) return 1;
    return (b.end_date ?? "9999").localeCompare(a.end_date ?? "9999");
  });

  // A piece of evidence can hang off both a role and a project — the work
  // happened at that company, on that project. It must still be read once.
  // The project is the more specific home, so it wins whenever the projects
  // section is actually on the page; when it is not, the role keeps the
  // evidence rather than losing it.
  const showsProjects = spec.layout.showProjects && shows("projects");

  const roles: ComposedRole[] = [];
  let included = 0;

  orderedRoles.slice(0, spec.layout.maxRoles).forEach((role, index) => {
    const cap =
      index === 0
        ? spec.layout.maxBulletsPerRole
        : index < 2
          ? spec.layout.maxBulletsPerRole
          : spec.layout.maxOlderRoleBullets;

    const bullets = scored
      .filter((s) =>
        s.achievement.role_id === role.id &&
        !(showsProjects && s.achievement.project_id) &&
        isIncluded(s.achievement.id))
      .sort(rankBullets)
      .slice(0, cap)
      .map((s) => {
        included++;
        return toComposedBullet(s, vault, budget, sel[s.achievement.id]?.text_override);
      });

    roles.push({
      id: role.id,
      company: role.company,
      title: role.title,
      location: role.location,
      dates: dateRange(role.start_date, role.end_date),
      summary: role.summary,
      teamSize: role.team_size,
      bullets,
    });
  });

  /* --- projects ----------------------------------------------------------- */
  let projects: ComposedProject[] = [];
  if (showsProjects) {
    const projectOrder = opts.sections?.projectOrder ?? [];
    projects = [...vault.projects]
      .map((p) => {
        // A project's value is its own fit plus the evidence hanging off it.
        const own = spec.projectFit(p);
        const child = scored
          .filter((s) => s.achievement.project_id === p.id)
          .sort(rankBullets);
        const best = child[0]?.score ?? 0;
        return { p, weight: own * 60 + best * 0.4, child };
      })
      .filter((x) => x.weight > 0)
      .sort((a, b) => {
        const ai = projectOrder.indexOf(a.p.id);
        const bi = projectOrder.indexOf(b.p.id);
        if (ai !== -1 || bi !== -1) {
          if (ai === -1) return 1;
          if (bi === -1) return -1;
          return ai - bi;
        }
        return b.weight - a.weight;
      })
      .slice(0, spec.layout.maxProjects)
      .map(({ p, child }) => ({
        id: p.id,
        name: p.name,
        kind: p.kind,
        yourRole: p.your_role,
        url: p.url,
        summary: p.summary,
        dates: p.start_date ? dateRange(p.start_date, p.end_date) : "",
        bullets: child
          .filter((s) => isIncluded(s.achievement.id))
          .slice(0, 2)
          .map((s) =>
            toComposedBullet(s, vault, budget, sel[s.achievement.id]?.text_override),
          ),
      }));
  }

  /* --- skills ------------------------------------------------------------- */
  const skills =
    spec.layout.showSkills && shows("skills")
      ? groupedSkills([...vault.skills].sort((a, b) => (a.sort_index ?? 0) - (b.sort_index ?? 0)), vault.profile.extras?.skillGroups ?? [], spec.skillGroups)
      : [];

  /* --- page budget -------------------------------------------------------- */
  // Rough one-page estimate: a bullet wraps to ~2 lines, headers cost more.
  const showExperience = shows("experience");
  const estimatedLines =
    6 +
    (spec.layout.showSummary && shows("summary") && vault.profile.summary ? 4 : 0) +
    (showExperience
      ? roles.length * 3 + roles.reduce((n, r) => n + r.bullets.length * 2, 0)
      : 0) +
    (projects.length ? 2 + projects.length * 3 : 0) +
    (skills.length ? 1 + skills.length : 0) +
    (shows("education") && vault.education.length
      ? 2 + vault.education.length
      : 0);

  const matchedKeywords = [
    ...new Set(
      scored
        .filter((s) => isIncluded(s.achievement.id))
        .flatMap((s) => s.matched),
    ),
  ].slice(0, 24);

  const canonicalWebsite = (input: string) => input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/$/, "");
  const profileWebsite = canonicalWebsite(vault.profile.website);
  const hiddenContentItems = new Set(opts.sections?.hiddenContentItems ?? []);
  const hiddenRecord = (kind: string, id: string) => hiddenContentItems.has(`${kind}:${id}`);
  const hiddenDescription = (id: string) => hiddenContentItems.has(`achievement:${id}:headline`);

  return {
    behavior: opts.behavior,
    target: { company: opts.company ?? "", role: opts.role ?? "" },
    header: {
      name: vault.profile.full_name,
      headline: vault.profile.headline,
      location: vault.profile.location,
      email: vault.profile.email,
      phone: vault.profile.phone,
      website: vault.profile.website,
      links: [...vault.links]
        .filter((link) => !profileWebsite || canonicalWebsite(link.url) !== profileWebsite)
        .filter((link) => !hiddenContentItems.has(`link:${link.id}`))
        .sort((a, b) => a.sort_index - b.sort_index)
        .map((l) => ({ id: l.id, label: l.label || l.url, url: l.url, kind: l.kind })),
    },
    summary:
      spec.layout.showSummary && shows("summary") ? vault.profile.summary : "",
    order,
    sectionTitles: opts.sections?.sectionTitles,
    customBlocks: (opts.sections?.customBlocks ?? []).filter((block) => !hiddenRecord("custom", block.id)),
    style: opts.style ?? DEFAULT_STYLE,
    templates: opts.templates ?? { doc: "minimal", sections: {} },
    blocks: opts.blocks ?? {},
    roles: roles
      .filter((role) => !hiddenRecord("role", role.id))
      .map((role) => ({ ...role, bullets: role.bullets.filter((bullet) => !hiddenDescription(bullet.id)) })),
    projects: projects
      .filter((project) => !hiddenRecord("project", project.id))
      .map((project) => ({ ...project, bullets: project.bullets.filter((bullet) => !hiddenDescription(bullet.id)) })),
    skills: skills
      .map((group) => ({ ...group, items: group.items.filter((item) => !hiddenContentItems.has(`skill:${item}`)) }))
      .filter((group) => group.items.length > 0),
    education: [...vault.education]
      .filter((entry) => !hiddenRecord("education", entry.id))
      .sort((a, b) => {
        const order = opts.sections?.educationOrder ?? [];
        const ai = order.indexOf(a.id);
        const bi = order.indexOf(b.id);
        if (ai !== -1 || bi !== -1) return ai === -1 ? 1 : bi === -1 ? -1 : ai - bi;
        return a.sort_index - b.sort_index;
      })
      .map((e) => ({
        id: e.id,
        school: e.school,
        degree: e.degree,
        field: e.field,
        dates: e.start_date ? dateRange(e.start_date, e.end_date) : "",
      })),
    meta: {
      composedAt: new Date().toISOString(),
      consideredCount: vault.achievements.length,
      includedCount: included,
      matchedKeywords,
      estimatedLines,
    },
  };
}

export { BEHAVIORS };
