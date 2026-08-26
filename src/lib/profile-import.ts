export type ImportedLink = {
  label: string;
  url: string;
};

export type ImportedRole = {
  id: string;
  company: string;
  title: string;
  location: string;
  start_date: string;
  end_date: string | null;
  summary: string;
  achievements: string[];
};

export type ImportedEducation = {
  id: string;
  school: string;
  degree: string;
  field: string;
  start_date: string | null;
  end_date: string | null;
};

export type ImportedProject = {
  id: string;
  name: string;
  your_role: string;
  url: string;
  summary: string;
  start_date: string | null;
  end_date: string | null;
  achievements: string[];
};

export type ProfileImportDraft = {
  profile: {
    full_name: string;
    headline: string;
    summary: string;
    location: string;
    email: string;
    phone: string;
    website: string;
  };
  links: ImportedLink[];
  roles: ImportedRole[];
  projects: ImportedProject[];
  education: ImportedEducation[];
  skills: string[];
};

export const EMPTY_PROFILE_IMPORT: ProfileImportDraft = {
  profile: {
    full_name: "",
    headline: "",
    summary: "",
    location: "",
    email: "",
    phone: "",
    website: "",
  },
  links: [],
  roles: [],
  projects: [],
  education: [],
  skills: [],
};

const SECTION_NAMES = {
  summary: ["summary", "profile", "professional summary", "about", "objective"],
  experience: ["experience", "work experience", "professional experience", "employment", "employment history", "work history"],
  education: ["education", "academic background", "qualifications"],
  skills: ["skills", "core skills", "core competencies", "technical skills", "expertise", "tools & technologies", "tools and technologies"],
  projects: ["projects", "selected projects", "portfolio"],
} as const;

type SectionName = keyof typeof SECTION_NAMES;

const cleanLine = (line: string) => line
  .replace(/[\u2022\u25cf\u25e6\u25aa\u25ab]/g, "•")
  .replace(/\s+/g, " ")
  .trim();

const normalHeading = (line: string) => cleanLine(line)
  .replace(/[:|]+$/, "")
  .toLowerCase();

function headingFor(line: string): SectionName | null {
  const heading = normalHeading(line);
  for (const [section, names] of Object.entries(SECTION_NAMES) as [SectionName, readonly string[]][]) {
    if (names.includes(heading)) return section;
  }
  return null;
}

const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DATE_TOKEN = `(?:${MONTH}\\.?\\s+\\d{4}|\\d{1,2}[/.]\\d{4}|\\d{4})`;
const DATE_RANGE = new RegExp(`(${DATE_TOKEN})\\s*(?:–|—|-|to)\\s*((?:present|current|now)|${DATE_TOKEN})`, "i");

function dateValue(value: string): string | null {
  if (/^(present|current|now)$/i.test(value.trim())) return null;
  const year = value.match(/\b(19|20)\d{2}\b/)?.[0];
  if (!year) return null;
  const numericMonth = value.match(/^(\d{1,2})[/.]/)?.[1];
  const names = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const namedMonth = names.findIndex((month) => value.toLowerCase().startsWith(month));
  const month = numericMonth
    ? Math.min(12, Math.max(1, Number(numericMonth)))
    : namedMonth >= 0 ? namedMonth + 1 : 1;
  return `${year}-${String(month).padStart(2, "0")}-01`;
}

function dateRange(line: string) {
  const match = cleanLine(line).match(DATE_RANGE);
  if (!match) return null;
  return { start: dateValue(match[1]) ?? "", end: dateValue(match[2]) };
}

const isBullet = (line: string) => /^[•*-]\s*/.test(line.trim());
const withoutBullet = (line: string) => cleanLine(line).replace(/^[•*-]\s*/, "");
const looksLikeTitle = (line: string) => /\b(designer|engineer|manager|director|lead|head|principal|senior|consultant|specialist|analyst|developer|architect|founder|owner|officer|president|vice president|vp|intern|researcher|strategist|producer|writer)\b/i.test(line);

function compactUnique(values: string[], max = 50) {
  const seen = new Set<string>();
  return values.filter((value) => {
    const clean = cleanLine(value);
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, max);
}

function splitSections(text: string) {
  const top: string[] = [];
  const sections: Partial<Record<SectionName, string[]>> = {};
  let active: SectionName | null = null;
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = cleanLine(raw);
    if (!line) {
      if (active) sections[active]?.push("");
      continue;
    }
    const heading = headingFor(line);
    if (heading) {
      active = heading;
      sections[heading] ??= [];
      continue;
    }
    if (active) sections[active]?.push(line);
    else top.push(line);
  }
  return { top, sections };
}

function entryHeaders(lines: string[], dateIndex: number, previousDateIndex: number) {
  return lines
    .slice(Math.max(previousDateIndex + 1, dateIndex - 5), dateIndex)
    .filter((line) => line && !isBullet(line) && line.length <= 100 && !dateRange(line))
    .slice(-3);
}

function parseExperience(lines: string[]): ImportedRole[] {
  const dense = lines.map(cleanLine).filter(Boolean);
  const dates = dense.map((line, index) => dateRange(line) ? index : -1).filter((index) => index >= 0);
  return dates.map((at, index) => {
    const range = dateRange(dense[at]);
    if (!range) return null;
    const previousDate = index ? dates[index - 1] : -1;
    const nextDate = dates[index + 1] ?? dense.length;
    const headers = entryHeaders(dense, at, previousDate);
    const nextHeaders = index < dates.length - 1 ? entryHeaders(dense, nextDate, at) : [];
    const titleLine = [...headers].reverse().find(looksLikeTitle) ?? headers.at(-1) ?? "";
    const companyLine = [...headers].reverse().find((line) => line !== titleLine) ?? "";
    const bodyEnd = Math.max(at + 1, nextDate - nextHeaders.length);
    const achievements = compactUnique(dense.slice(at + 1, bodyEnd).map(withoutBullet).filter((line) => line.length > 12), 12);
    return {
      id: crypto.randomUUID(),
      company: companyLine,
      title: titleLine,
      location: "",
      start_date: range.start,
      end_date: range.end,
      summary: "",
      achievements,
    } satisfies ImportedRole;
  }).filter((role): role is NonNullable<typeof role> => Boolean(role && (role.company || role.title)));
}

function parseEducation(lines: string[]): ImportedEducation[] {
  const dense = lines.map(cleanLine).filter(Boolean);
  const dates = dense.map((line, index) => dateRange(line) ? index : -1).filter((index) => index >= 0);
  if (!dates.length && dense.length) {
    return [{ id: crypto.randomUUID(), school: dense[0] ?? "", degree: dense[1] ?? "", field: "", start_date: null, end_date: null }];
  }
  return dates.map((at, index) => {
    const range = dateRange(dense[at]);
    const previousDate = index ? dates[index - 1] : -1;
    const headers = entryHeaders(dense, at, previousDate);
    const degreeIndex = headers.findIndex((line) => /\b(bachelor|master|doctor|phd|diploma|certificate|b\.?a\.?|b\.?s\.?|m\.?a\.?|m\.?s\.?|mba|bfa|mfa)\b/i.test(line));
    const degree = degreeIndex >= 0 ? headers[degreeIndex] : headers.at(-1) ?? "";
    const school = headers.find((_, headerIndex) => headerIndex !== degreeIndex) ?? "";
    return {
      id: crypto.randomUUID(),
      school,
      degree,
      field: "",
      start_date: range?.start || null,
      end_date: range?.end ?? null,
    } satisfies ImportedEducation;
  }).filter((item) => item.school || item.degree);
}

function parseProjects(lines: string[]): ImportedProject[] {
  const dense = lines.map(cleanLine).filter(Boolean);
  if (!dense.length) return [];
  const dates = dense.map((line, index) => dateRange(line) ? index : -1).filter((index) => index >= 0);
  if (!dates.length) {
    return [{
      id: crypto.randomUUID(),
      name: dense[0] ?? "",
      your_role: "",
      url: dense.find((line) => /https?:|www\./i.test(line)) ?? "",
      summary: "",
      start_date: null,
      end_date: null,
      achievements: compactUnique(dense.slice(1).map(withoutBullet).filter((line) => !/https?:|www\./i.test(line)), 12),
    }];
  }
  return dates.map((at, index) => {
    const range = dateRange(dense[at]);
    const previousDate = index ? dates[index - 1] : -1;
    const nextDate = dates[index + 1] ?? dense.length;
    const headers = entryHeaders(dense, at, previousDate);
    const nextHeaders = index < dates.length - 1 ? entryHeaders(dense, nextDate, at) : [];
    const bodyEnd = Math.max(at + 1, nextDate - nextHeaders.length);
    return {
      id: crypto.randomUUID(),
      name: headers[0] ?? "",
      your_role: headers[1] ?? "",
      url: "",
      summary: "",
      start_date: range?.start || null,
      end_date: range?.end ?? null,
      achievements: compactUnique(dense.slice(at + 1, bodyEnd).map(withoutBullet).filter((line) => line.length > 12), 12),
    } satisfies ImportedProject;
  }).filter((item) => item.name);
}

function parseSkills(lines: string[]) {
  return compactUnique(lines.flatMap((line) => line
    .replace(/^[^:]{2,28}:\s*/, "")
    .split(/[,|•·;]/)
    .map(cleanLine)
    .filter((value) => value.length >= 2 && value.length <= 42)), 60);
}

/**
 * A deliberately conservative first pass. It maps only text the document
 * actually contains and leaves uncertain fields empty for review.
 */
export function parseResumeText(input: string, fileName = "resume"): ProfileImportDraft {
  const text = input.slice(0, 120_000);
  const { top, sections } = splitSections(text);
  const all = text.replace(/\r\n?/g, "\n");
  const email = all.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? "";
  const phone = all.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/)?.[0] ?? "";
  const urls = compactUnique((all.match(/(?:https?:\/\/|www\.)[^\s<>()[\]]+/gi) ?? []).map((url) => url.replace(/[.,;]+$/, "")), 12);
  const name = top.find((line) =>
    line.length >= 3 && line.length <= 60 && !line.includes("@") && !/\d{3}/.test(line) && !/https?:|www\./i.test(line),
  ) ?? fileName.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
  const nameIndex = top.indexOf(name);
  const headline = top.slice(nameIndex + 1).find((line) =>
    line.length <= 90 && !line.includes("@") && !phone.includes(line) && !/https?:|www\./i.test(line) && !/\d{3}/.test(line),
  ) ?? "";
  const location = top.find((line) =>
    line !== name && line !== headline && line.length <= 70 && /,/.test(line) && !line.includes("@") && !/https?:|www\./i.test(line),
  ) ?? "";
  const links = urls.map((url) => ({
    label: /linkedin/i.test(url) ? "LinkedIn" : /github/i.test(url) ? "GitHub" : /dribbble/i.test(url) ? "Dribbble" : /portfolio/i.test(url) ? "Portfolio" : "Website",
    url: /^https?:\/\//i.test(url) ? url : `https://${url}`,
  }));
  const website = links.find((link) => !/linkedin|github|dribbble/i.test(link.url))?.url ?? "";

  return {
    profile: {
      full_name: name,
      headline,
      summary: (sections.summary ?? []).filter(Boolean).join(" ").slice(0, 3000),
      location,
      email,
      phone,
      website,
    },
    links,
    roles: parseExperience(sections.experience ?? []),
    projects: parseProjects(sections.projects ?? []),
    education: parseEducation(sections.education ?? []),
    skills: parseSkills(sections.skills ?? []),
  };
}
