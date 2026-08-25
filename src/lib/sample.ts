import { EMPTY_PROFILE_EXTRAS } from "@/lib/types";
import type { Achievement, Vault } from "@/lib/types";

/**
 * A small stand-in vault for the marketing site.
 *
 * The landing page runs the real composition engine over this, so what a
 * visitor sees is genuine engine output rather than a mocked-up screenshot.
 */

const a = (
  id: string,
  roleId: string | null,
  headline: string,
  fields: Partial<Achievement>,
): Achievement => ({
  id,
  profile_id: "sample",
  role_id: roleId,
  project_id: null,
  headline,
  detail: "",
  ownership: "led",
  team_size: null,
  metric_label: null,
  metric_value: null,
  metric_unit: null,
  metric_direction: null,
  metric_baseline: null,
  users_affected: null,
  timeframe: null,
  tags: [],
  skills: [],
  occurred_on: null,
  sort_index: 0,
  ...fields,
});

export const SAMPLE_VAULT: Vault = {
  profile: {
    id: "sample",
    extras: EMPTY_PROFILE_EXTRAS,
    account_id: "sample-account",
    handle: "avery",
    full_name: "Avery Lindqvist",
    headline: "Principal Product Designer",
    summary:
      "Product designer working at the seam of financial services and design " +
      "systems. I take ambiguous, regulated problems and ship interfaces that " +
      "measurably move money-critical behaviour.",
    location: "Brooklyn, NY",
    email: "avery@folio.app",
    phone: "",
    website: "avery.design",
  },
  links: [
    { id: "l1", profile_id: "sample", kind: "portfolio", label: "avery.design", url: "https://avery.design", sort_index: 0 },
    { id: "l2", profile_id: "sample", kind: "github", label: "github.com/avery", url: "https://github.com/avery", sort_index: 1 },
  ],
  roles: [
    {
      id: "r1", profile_id: "sample", company: "Northlane", title: "Principal Product Designer",
      location: "Brooklyn, NY", employment_type: "Full-time", start_date: "2021-03-01", end_date: null,
      summary: "", team_size: 9, reports: 4, sort_index: 0,
    },
    {
      id: "r2", profile_id: "sample", company: "Cardinal Bank", title: "Senior Product Designer",
      location: "Richmond, VA", employment_type: "Full-time", start_date: "2018-06-01", end_date: "2021-02-01",
      summary: "", team_size: 6, reports: 0, sort_index: 1,
    },
    {
      id: "r3", profile_id: "sample", company: "Foundry", title: "Product Designer",
      location: "Austin, TX", employment_type: "Full-time", start_date: "2016-01-01", end_date: "2018-05-01",
      summary: "", team_size: 4, reports: 0, sort_index: 2,
    },
  ],
  projects: [
    {
      id: "p1", profile_id: "sample", role_id: "r1", name: "Meridian Design System",
      kind: "product", your_role: "System architect", url: "https://avery.design/meridian",
      summary: "Cross-product design system with tokens, accessibility primitives and a Figma-to-code pipeline.",
      start_date: "2021-09-01", end_date: null, sort_index: 0,
    },
  ],
  achievements: [
    a("a1", "r1", "Rebuilt retirement enrollment end to end", {
      detail:
        "Enrollment was a 14-step form with a 38% completion rate. I ran the discovery, " +
        "restructured it into a 4-step progressive flow with smart defaults, and drove " +
        "the rollout across web and two native apps.",
      metric_label: "Enrollment completion", metric_value: 31, metric_unit: "%",
      metric_direction: "increase", metric_baseline: "from 38% to 69%",
      users_affected: "4.1M participants", timeframe: "over three quarters",
      team_size: 9, tags: ["fintech", "onboarding", "regulated"],
      skills: ["Design strategy", "User research", "Prototyping"],
      occurred_on: "2023-06-01",
    }),
    a("a2", "r1", "Cut contribution-change support tickets", {
      metric_label: "Support tickets", metric_value: 42, metric_unit: "%",
      metric_direction: "decrease", metric_baseline: "from 11.2k to 6.5k per quarter",
      users_affected: "4.1M participants", timeframe: "in two quarters",
      team_size: 4, tags: ["fintech", "support"],
      skills: ["Interaction design", "Content design"],
      occurred_on: "2023-09-01",
    }),
    a("a3", "r1", "Built Meridian, a cross-product design system", {
      project_id: "p1",
      metric_label: "Design-to-dev handoff time", metric_value: 60, metric_unit: "%",
      metric_direction: "decrease", metric_baseline: "from ~5 days to ~2 days",
      users_affected: "7 engineering teams", timeframe: "first year of adoption",
      team_size: 6, tags: ["design-systems", "accessibility", "tooling"],
      skills: ["Design systems", "Accessibility", "TypeScript"],
      occurred_on: "2022-08-01",
    }),
    a("a4", "r1", "Grew and led the financial services design practice", {
      metric_label: "Team", metric_value: 4, metric_unit: " designers hired",
      metric_direction: "absolute", team_size: 9, timeframe: "over two years",
      tags: ["leadership", "hiring"], skills: ["Team leadership", "Mentorship"],
      occurred_on: "2023-01-01",
    }),
    a("a5", "r2", "Shipped the card disputes experience", {
      metric_label: "Disputes filed in-app", metric_value: 3.2, metric_unit: "x",
      metric_direction: "increase", metric_baseline: "from 9% to 29%",
      users_affected: "62M cardholders", timeframe: "within a year",
      team_size: 6, tags: ["fintech", "payments", "self-service"],
      skills: ["Interaction design", "Prototyping"],
      occurred_on: "2020-05-01",
    }),
    a("a6", "r2", "Reduced money-movement errors with a review step", {
      ownership: "co_led",
      metric_label: "Misdirected transfers", metric_value: 27, metric_unit: "%",
      metric_direction: "decrease", users_affected: "62M cardholders",
      team_size: 3, tags: ["fintech", "payments", "error-prevention"],
      skills: ["Interaction design", "User research"],
      occurred_on: "2019-11-01",
    }),
    a("a7", "r3", "Designed a remote patient monitoring app", {
      ownership: "contributed",
      metric_label: "Daily adherence", metric_value: 18, metric_unit: "%",
      metric_direction: "increase", users_affected: "30k patients",
      team_size: 4, tags: ["healthcare", "mobile"],
      skills: ["Interaction design"],
      occurred_on: "2017-08-01",
    }),
  ],
  skills: [
    { id: "s1", profile_id: "sample", name: "Design systems", category: "craft", years: 8, is_core: true },
    { id: "s2", profile_id: "sample", name: "Interaction design", category: "craft", years: 10, is_core: true },
    { id: "s3", profile_id: "sample", name: "User research", category: "craft", years: 9, is_core: true },
    { id: "s4", profile_id: "sample", name: "Accessibility", category: "craft", years: 7, is_core: true },
    { id: "s5", profile_id: "sample", name: "Team leadership", category: "leadership", years: 5, is_core: true },
    { id: "s6", profile_id: "sample", name: "Figma", category: "tool", years: 10, is_core: false },
    { id: "s7", profile_id: "sample", name: "TypeScript", category: "language", years: 5, is_core: false },
    { id: "s8", profile_id: "sample", name: "Fintech", category: "domain", years: 8, is_core: true },
  ],
  education: [
    {
      id: "e1", profile_id: "sample", school: "Rhode Island School of Design",
      degree: "BFA", field: "Graphic Design", start_date: "2011-08-01",
      end_date: "2015-05-01", notes: "", sort_index: 0,
    },
  ],
  evidence: [
    {
      id: "ev1", profile_id: "sample", achievement_id: "a1", project_id: null,
      kind: "link", title: "Case study — enrollment redesign",
      url: "https://avery.design/enrollment", body: "", sort_index: 0,
    },
  ],
};

/** A job posting used to demonstrate targeted selection. */
export const SAMPLE_JD =
  "Product Designer, Payments. You will own end-to-end checkout and money " +
  "movement flows. Strong interaction design and prototyping skills required. " +
  "Experience with design systems, accessibility and regulated fintech is a plus. " +
  "We value measurable impact on conversion and self-service experiences.";
