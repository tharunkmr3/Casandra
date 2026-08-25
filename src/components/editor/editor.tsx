"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { compose, parseTarget, scoreAchievement } from "@/lib/engine/compose";
import { BEHAVIORS } from "@/lib/engine/behaviors";
import { DEFAULT_TEMPLATES, sectionTemplate, templateGroupDefaults, templatePageDefaults, type Templates } from "@/lib/templates";
import { Canvas } from "./canvas";
import { Inspector } from "./inspector";
import type { Selection } from "./selection";
import { TargetPanel, type ResumeSort } from "./target-panel";
import { ContentPanel, type AddableSection, type ContentActions, type ContentNode } from "./content-panel";
import type { ToolId } from "./toolbar";
import type { BlockGeometry, CanvasApi } from "@/components/resume-document";
import { resumeLabel } from "@/lib/utils";
import { updateResume } from "@/app/(app)/compose/actions";
import { deleteCanvasItem, duplicateCanvasItem, moveAchievement, updateLink, updateProfile, updateStructuredText } from "@/app/(app)/vault/actions";
import type {
  AccountIdentity,
  CanvasCustomBlock,
  ProfileSummary,
  DocBand,
  DocFont,
  DocPageSize,
  DocStyle,
  LayoutBehavior,
  Resume,
  SectionKey,
  Vault,
} from "@/lib/types";

const presentationBlocks = (source: Record<string, BlockGeometry>) => Object.fromEntries(
  Object.entries(source).map(([id, geometry]) => {
    const presentation = { ...geometry };
    delete presentation.itemOrder;
    delete presentation.textValue;
    return [id, presentation];
  }),
);

const applyPresentationBlocks = (
  current: Record<string, BlockGeometry>,
  presentation: Record<string, BlockGeometry>,
) => {
  const ids = new Set([...Object.keys(current), ...Object.keys(presentation)]);
  return Object.fromEntries([...ids].map((id) => {
    const shared = {
      ...(current[id]?.itemOrder ? { itemOrder: current[id].itemOrder } : {}),
      ...(current[id]?.textValue !== undefined ? { textValue: current[id].textValue } : {}),
    };
    return [id, {
      ...presentation[id],
      width: presentation[id]?.width ?? 100,
      spaceAfter: presentation[id]?.spaceAfter ?? 0,
      ...shared,
    }];
  }));
};

/* --- canvas view preferences, kept per profile on the client ---
   Manual resume order and placeholder page counts are presentation-only, so
   they live in localStorage rather than widening the resume row. */
const resumeOrderKey = (profileId: string) => `folio:resume-order:${profileId}`;
const pageCountsKey = (profileId: string) => `folio:page-counts:${profileId}`;

const readStored = <T,>(key: string, fallback: T): T => {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
};

const writeStored = (key: string, value: unknown) => {
  if (typeof window === "undefined") return;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // A full or blocked store only costs us the preference.
  }
};

/** Tree selection <-> canvas block id are two views of the same thing. */
const toBlockId = (s: Selection) =>
  s.kind === "profile"
    ? "profile"
    : s.kind === "section"
      ? s.key
      : `${s.kind}:${s.id}`;

const fromBlockId = (id: string | null): Selection | null =>
  id === null
    ? null
    : id === "profile"
      ? { kind: "profile" }
      : id.startsWith("role:")
        ? { kind: "role", id: id.slice(5) }
        : id.startsWith("project:")
          ? { kind: "project", id: id.slice(8) }
          : id.startsWith("education:")
            ? { kind: "education", id: id.slice(10) }
          : id.startsWith("skillGroup:")
            ? { kind: "skillGroup", id: id.slice(11) }
        : id.startsWith("point:")
            ? { kind: "point", id: id.split(":")[1] }
          : id.startsWith("custom:")
            ? { kind: "custom", id: id.slice(7) }
            : id.startsWith("text:")
              ? { kind: "text", id: id.slice(5) }
            : id.startsWith("profileLink:")
              ? { kind: "profileLink", id: id.slice(12) }
              : id.startsWith("profileContact:")
                ? {
                    kind: "profileContact",
                    id: id.slice(15) as "location" | "phone" | "row",
                  }
          : { kind: "section", key: id as SectionKey };

export function Editor({
  vault,
  account,
  profiles,
  resumes,
  resume,
  publicUrl,
}: {
  vault: Vault;
  account: AccountIdentity;
  profiles: ProfileSummary[];
  resumes: Resume[];
  resume: Resume;
  publicUrl: string;
}) {
  const router = useRouter();
  const [behavior] = useState<LayoutBehavior>(resume.behavior);
  const [company, setCompany] = useState(resume.target_company);
  const [role, setRole] = useState(resume.target_role);
  const [jd, setJd] = useState(resume.target_jd);
  const [order, setOrder] = useState<SectionKey[]>(resume.sections?.order ?? []);
  const [hidden, setHidden] = useState<SectionKey[]>(resume.sections?.hidden ?? []);
  const [roleOrder, setRoleOrder] = useState<string[]>(resume.sections?.roleOrder ?? []);
  const [projectOrder, setProjectOrder] = useState<string[]>(
    resume.sections?.projectOrder ?? [],
  );
  const [bulletOrder, setBulletOrder] = useState<string[]>(
    resume.sections?.bulletOrder ?? [],
  );
  const [customBlocks, setCustomBlocks] = useState<CanvasCustomBlock[]>(resume.sections?.customBlocks ?? []);
  const [primaryFont, setPrimaryFont] = useState<DocFont>(
    resume.style?.primaryFont ?? resume.style?.font ?? "sans",
  );
  const [secondaryFont, setSecondaryFont] = useState<DocFont>(
    resume.style?.secondaryFont ?? resume.style?.font ?? "sans",
  );
  const [baseFontSize, setBaseFontSize] = useState(resume.style?.baseFontSize ?? 12.5);
  const [pageLetterSpacing, setPageLetterSpacing] = useState(resume.style?.letterSpacing ?? 0);
  const [displayLetterSpacing, setDisplayLetterSpacing] = useState(resume.style?.displayLetterSpacing ?? 0);
  const [background, setBackground] = useState<string>(
    resume.style?.background ?? "#ffffff",
  );
  const [band, setBand] = useState<DocBand>(resume.style?.band ?? "none");
  const [bandColor, setBandColor] = useState(resume.style?.bandColor ?? "#0d111b");
  const [sectionGap, setSectionGap] = useState(resume.style?.sectionGap ?? 12);
  const [pagePadding, setPagePadding] = useState(resume.style?.pagePadding ?? 48);
  const [pageSize, setPageSize] = useState<DocPageSize>(resume.style?.pageSize ?? "a4");
  const [templates, setTemplates] = useState<Templates>(
    resume.templates ?? DEFAULT_TEMPLATES,
  );
  const [blocks, setBlocks] = useState<Record<string, BlockGeometry>>(
    resume.blocks ?? {},
  );
  const [textValues, setTextValues] = useState<Record<string, string>>({});
  const [selection, setSelection] = useState<Selection | null>({ kind: "profile" });
  const [canvasSelection, setCanvasSelection] = useState<Selection | null>(selection);
  const [canvasSelectionIds, setCanvasSelectionIds] = useState<string[]>(["profile"]);
  // The canvas always lands zoomed out and then flies into this resume, so the
  // editor starts in focus intent and the animation owns the first impression.
  const [allView, setAllView] = useState(false);
  const [pageCounts, setPageCounts] = useState<Record<string, number>>({});
  const [resumeOrder, setResumeOrder] = useState<string[] | null>(null);
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [resumeSort, setResumeSort] = useState<ResumeSort>("created");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  // Select points at things, Text writes into them. Keeping the two apart is
  // what stops a click meant to choose a bullet from dropping a caret in it.
  const [tool, setTool] = useState<ToolId>("select");
  /* Copy remembers a selection, not a value: pasting duplicates that thing
     next to whatever is selected now, which is the only paste a fixed
     document flow can honour. Two things of different kinds, or with
     different parents, have nowhere to paste into each other. */
  const [clipboard, setClipboard] = useState<Selection | null>(null);
  const [, startTransition] = useTransition();
  const navigationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formatRef = useRef<{ bold: boolean; onBold: (next: boolean) => void } | null>(null);
  // State, not a ref: the write-back effects below must not run until the
  // loaded values have actually been committed, or they persist the defaults
  // over what was just read.
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);

  useEffect(() => () => {
    if (navigationTimer.current) clearTimeout(navigationTimer.current);
  }, []);

  /* --- stored canvas preferences ---
     Read on commit, never during render: the server has no localStorage, so
     seeding state from it directly would hydrate to different markup. This has
     to be an unconditional effect body rather than a deferred callback — a
     background tab gets no animation frames, and the order would never load. */
  useEffect(() => {
    const profileId = vault.profile.id;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydration-safe preference load
    setPageCounts(readStored(pageCountsKey(profileId), {}));
    setResumeOrder(readStored<string[] | null>(resumeOrderKey(profileId), null));
    setPreferencesLoaded(true);
  }, [vault.profile.id]);

  useEffect(() => {
    if (!preferencesLoaded) return;
    writeStored(pageCountsKey(vault.profile.id), pageCounts);
  }, [preferencesLoaded, pageCounts, vault.profile.id]);

  useEffect(() => {
    if (!preferencesLoaded) return;
    writeStored(resumeOrderKey(vault.profile.id), resumeOrder);
  }, [preferencesLoaded, resumeOrder, vault.profile.id]);

  const doc = useMemo(
    () =>
      compose(vault, {
        behavior,
        company,
        role,
        jd,
        sections: { order, hidden, roleOrder, projectOrder, bulletOrder, customBlocks },
        style: { font: primaryFont, primaryFont, secondaryFont, baseFontSize, letterSpacing: pageLetterSpacing, displayLetterSpacing, background, band, bandColor, sectionGap, pagePadding, pageSize },
      }),
    [
      vault, behavior, company, role, jd,
      order, hidden, roleOrder, projectOrder, bulletOrder, customBlocks, primaryFont, secondaryFont, baseFontSize, pageLetterSpacing, displayLetterSpacing, background, band, bandColor, sectionGap, pagePadding, pageSize,
    ],
  );

  /** Locally renamed titles win until the server round-trip lands. */
  const named = useMemo(
    () => resumes.map((item) => (titles[item.id] === undefined ? item : { ...item, title: titles[item.id] })),
    [resumes, titles],
  );

  /* --- one ordering, used by the sidebar and the canvas alike ---
     The sidebar list and the canvas stack are two views of the same sequence,
     so sorting lives here rather than inside either of them. */
  const orderedResumes = useMemo(() => {
    if (resumeOrder) {
      const byId = new Map(named.map((item) => [item.id, item]));
      const ids = [...resumeOrder, ...named.map((item) => item.id).filter((id) => !resumeOrder.includes(id))];
      return ids.map((id) => byId.get(id)).filter((item): item is Resume => Boolean(item));
    }
    return [...named].sort((a, b) => {
      if (resumeSort === "alphabetical") return resumeLabel(a).localeCompare(resumeLabel(b)) || a.id.localeCompare(b.id);
      if (resumeSort === "updated") return b.updated_at.localeCompare(a.updated_at) || a.id.localeCompare(b.id);
      return a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id);
    });
  }, [named, resumeOrder, resumeSort]);

  const allDocuments = useMemo(() => orderedResumes.map((item) => {
    const itemStyle = item.id === resume.id
      ? { font: primaryFont, primaryFont, secondaryFont, baseFontSize, letterSpacing: pageLetterSpacing, displayLetterSpacing, background, band, bandColor, sectionGap, pagePadding, pageSize }
      : item.style;
    const itemTemplates = item.id === resume.id ? templates : (item.templates ?? DEFAULT_TEMPLATES);
    const itemDoc = item.id === resume.id ? doc : compose(vault, {
      behavior: item.behavior,
      company: item.target_company,
      role: item.target_role,
      jd: item.target_jd,
      sections: item.sections,
      style: itemStyle,
    });
    return { id: item.id, title: resumeLabel(item), doc: itemDoc, templates: itemTemplates, pageCount: pageCounts[item.id] ?? 1 };
  }), [orderedResumes, resume.id, doc, vault, templates, pageCounts, primaryFont, secondaryFont, baseFontSize, pageLetterSpacing, displayLetterSpacing, background, band, bandColor, sectionGap, pagePadding, pageSize]);

  const target = useMemo(() => parseTarget(company, role, jd), [company, role, jd]);

  const ranked = useMemo(
    () =>
      vault.achievements
        .map((a) => scoreAchievement(a, behavior, target))
        .sort((x, y) => y.score - x.score),
    [vault.achievements, behavior, target],
  );
  const profileTemplate = sectionTemplate(templates, "profile");
  const contactRowDefaultAlignment =
    blocks.profile?.alignment && blocks.profile.alignment !== "justify"
      ? blocks.profile.alignment
      : profileTemplate === "centered"
        ? "center"
        : profileTemplate === "split"
          ? "right"
          : "left";

  const currentPageStyle = (): DocStyle => ({
    font: primaryFont,
    primaryFont,
    secondaryFont,
    baseFontSize,
    letterSpacing: pageLetterSpacing,
    displayLetterSpacing,
    background,
    band,
    bandColor,
    sectionGap,
    pagePadding,
    pageSize,
  });

  const applyPageStyle = (style: DocStyle) => {
    setPrimaryFont(style.primaryFont ?? style.font);
    setSecondaryFont(style.secondaryFont ?? style.font);
    setBaseFontSize(style.baseFontSize ?? 12.5);
    setPageLetterSpacing(style.letterSpacing ?? 0);
    setDisplayLetterSpacing(style.displayLetterSpacing ?? 0);
    setBackground(style.background);
    setBand(style.band ?? "none");
    setBandColor(style.bandColor ?? "#0d111b");
    setSectionGap(style.sectionGap ?? 12);
    setPagePadding(style.pagePadding ?? 48);
    setPageSize(style.pageSize ?? "a4");
  };

  const selectTemplate = (nextId: string) => {
    const reapplyActiveTemplate = nextId === templates.doc;
    const customizations = {
      ...(templates.customizations ?? {}),
      [templates.doc]: {
        page: currentPageStyle(),
        sections: templates.sections,
        blocks: presentationBlocks(blocks),
      },
    };
    const next = reapplyActiveTemplate ? undefined : customizations[nextId];
    applyPageStyle(next?.page ?? templatePageDefaults({ doc: nextId, sections: {} }));
    setBlocks((current) => applyPresentationBlocks(current, (next?.blocks ?? {}) as Record<string, BlockGeometry>));
    setTemplates({
      doc: nextId,
      sections: next?.sections ?? {},
      customizations,
    });
    setCanvasSelection(null);
    setSelection(null);
  };

  /* --- debounced persistence ---
     Comparing against the last persisted value keeps StrictMode's double
     effect and any remount from writing on mere page load. */
  const lastSaved = useRef(
    JSON.stringify([
      resume.target_company, resume.target_role, resume.target_jd,
      resume.behavior,
      {
        order: resume.sections?.order ?? [],
        hidden: resume.sections?.hidden ?? [],
        roleOrder: resume.sections?.roleOrder ?? [],
        projectOrder: resume.sections?.projectOrder ?? [],
        bulletOrder: resume.sections?.bulletOrder ?? [],
        customBlocks: resume.sections?.customBlocks ?? [],
      },
      resume.style ?? {},
      resume.templates ?? {}, resume.blocks ?? {},
    ]),
  );

  useEffect(() => {
    const activeTemplates = {
      ...templates,
      customizations: {
        ...(templates.customizations ?? {}),
        [templates.doc]: {
          page: { font: primaryFont, primaryFont, secondaryFont, baseFontSize, letterSpacing: pageLetterSpacing, displayLetterSpacing, background, band, bandColor, sectionGap, pagePadding, pageSize },
          sections: templates.sections,
          blocks: presentationBlocks(blocks),
        },
      },
    };
    const next = JSON.stringify([
      company, role, jd, behavior,
      { order, hidden, roleOrder, projectOrder, bulletOrder, customBlocks },
      { font: primaryFont, primaryFont, secondaryFont, baseFontSize, letterSpacing: pageLetterSpacing, displayLetterSpacing, background, band, bandColor, sectionGap, pagePadding, pageSize },
      activeTemplates, blocks,
    ]);
    if (next === lastSaved.current) return;

    const t = setTimeout(() => {
      lastSaved.current = next;
      const fd = new FormData();
      fd.set("id", resume.id);
      fd.set("target_company", company);
      fd.set("target_role", role);
      fd.set("target_jd", jd);
      fd.set("behavior", behavior);
      fd.set("sections", JSON.stringify({ order, hidden, roleOrder, projectOrder, bulletOrder, customBlocks }));
      fd.set("style", JSON.stringify({ font: primaryFont, primaryFont, secondaryFont, baseFontSize, letterSpacing: pageLetterSpacing, displayLetterSpacing, background, band, bandColor, sectionGap, pagePadding, pageSize }));
      fd.set("templates", JSON.stringify(activeTemplates));
      fd.set("blocks", JSON.stringify(blocks));
      startTransition(() => {
        void updateResume(fd);
      });
    }, 700);
    return () => clearTimeout(t);
  }, [
    company, role, jd, behavior, order, hidden, roleOrder, projectOrder, bulletOrder, customBlocks,
    primaryFont, secondaryFont, baseFontSize, pageLetterSpacing, displayLetterSpacing, background, band, bandColor, sectionGap, pagePadding, pageSize, templates, blocks, resume.id,
  ]);

  /* --- section order, shared by the tree and the canvas --- */
  const visibleOrder = useMemo(() => {
    const available = BEHAVIORS[behavior].layout.order;
    return [
      ...order.filter((k) => available.includes(k)),
      ...available.filter((k) => !order.includes(k)),
    ].filter((k) => !hidden.includes(k));
  }, [order, hidden, behavior]);

  const moveSection = (key: SectionKey, dir: -1 | 1) => {
    const available = BEHAVIORS[behavior].layout.order;
    const full = [
      ...order.filter((k) => available.includes(k)),
      ...available.filter((k) => !order.includes(k)),
    ];
    const i = full.indexOf(key);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= full.length) return;
    const next = [...full];
    [next[i], next[j]] = [next[j], next[i]];
    setOrder(next);
  };

  const moveNested = (
    id: string,
    dir: -1 | 1,
    source: string[],
    fallback: string[],
    update: React.Dispatch<React.SetStateAction<string[]>>,
  ) => {
    const orderedIds = [...source, ...fallback.filter((item) => !source.includes(item))];
    const index = orderedIds.indexOf(id);
    const nextIndex = index + dir;
    if (index < 0 || nextIndex < 0 || nextIndex >= orderedIds.length) return;
    [orderedIds[index], orderedIds[nextIndex]] = [orderedIds[nextIndex], orderedIds[index]];
    update(orderedIds);
  };

  const moveTo = <T extends string>(
    sourceId: T,
    targetId: T,
    after: boolean,
    source: T[],
    fallback: T[],
    update: React.Dispatch<React.SetStateAction<T[]>>,
  ) => {
    const orderedIds = [...source, ...fallback.filter((item) => !source.includes(item))];
    const from = orderedIds.indexOf(sourceId);
    if (from < 0 || !orderedIds.includes(targetId) || sourceId === targetId) return;
    orderedIds.splice(from, 1);
    const targetIndex = orderedIds.indexOf(targetId);
    orderedIds.splice(targetIndex + (after ? 1 : 0), 0, sourceId);
    update(orderedIds);
  };

  const moveManyTo = <T extends string>(
    ids: T[],
    targetId: T,
    after: boolean,
    source: T[],
    fallback: T[],
    update: React.Dispatch<React.SetStateAction<T[]>>,
  ) => {
    const orderedIds = [...source, ...fallback.filter((item) => !source.includes(item))];
    const movingSet = new Set(ids);
    if (!orderedIds.includes(targetId) || movingSet.has(targetId)) return;
    const moving = orderedIds.filter((item) => movingSet.has(item));
    if (!moving.length) return;
    const remaining = orderedIds.filter((item) => !movingSet.has(item));
    const targetIndex = remaining.indexOf(targetId);
    remaining.splice(targetIndex + (after ? 1 : 0), 0, ...moving);
    update(remaining);
  };

  const saveProfileField = (
    field: "full_name" | "headline" | "summary",
    value: string,
  ) => {
    const textId = field === "full_name" ? "name" : field;
    setTextValues((current) => ({ ...current, [textId]: value }));
    const fd = new FormData();
    fd.set("profile_id", vault.profile.id);
    fd.set(field, value);
    startTransition(() => {
      void updateProfile(fd);
    });
  };

  const canvas: CanvasApi = {
    selected: canvasSelection ? toBlockId(canvasSelection) : null,
    selectedIds: canvasSelectionIds,
    onSelect: (id) => {
      const s = fromBlockId(id);
      setCanvasSelectionIds(id ? [id] : []);
      setCanvasSelection(s);
      setSelection(s);
    },
    onToggleSelect: (id) => {
      setCanvasSelectionIds((current) => {
        const next = current.includes(id)
          ? current.filter((item) => item !== id)
          : [...current, id];
        const primary = current.includes(id) ? next.at(-1) ?? null : id;
        const selection = fromBlockId(primary);
        setCanvasSelection(selection);
        setSelection(selection);
        return next;
      });
    },
    geometry: blocks,
    textValues,
    onDraftText: (id, value) => setTextValues((current) => ({ ...current, [id]: value })),
    onGeometry: (id, g) => setBlocks((prev) => ({ ...prev, [id]: g })),
    onReorder: (id, dir) => {
      const contactOrderId = id.startsWith("profileContact:")
        ? id.slice(15)
        : id.startsWith("profileLink:")
          ? ["email", "website"].includes(id.slice(12))
            ? id.slice(12)
            : `link:${id.slice(12)}`
          : null;
      if (contactOrderId) {
        const available = [
          ...(doc.header.location ? ["location"] : []),
          ...(doc.header.email ? ["email"] : []),
          ...(doc.header.phone ? ["phone"] : []),
          ...(doc.header.website ? ["website"] : []),
          ...doc.header.links.map((link) => `link:${link.id}`),
        ];
        setBlocks((prev) => {
          const row = prev["profileContact:row"] ?? {
            width: 100,
            spaceAfter: 0,
            alignment: "left" as const,
          };
          const saved = row.itemOrder ?? [];
          const ordered = [
            ...saved.filter((item) => available.includes(item)),
            ...available.filter((item) => !saved.includes(item)),
          ];
          const index = ordered.indexOf(contactOrderId);
          const target = index + dir;
          if (index < 0 || target < 0 || target >= ordered.length) return prev;
          [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
          return { ...prev, "profileContact:row": { ...row, itemOrder: ordered } };
        });
      } else if (id.startsWith("role:")) {
        moveNested(id.slice(5), dir, roleOrder, doc.roles.map((item) => item.id), setRoleOrder);
      } else if (id.startsWith("project:")) {
        moveNested(
          id.slice(8),
          dir,
          projectOrder,
          doc.projects.map((item) => item.id),
          setProjectOrder,
        );
      } else if (id.startsWith("point:")) {
        moveNested(
          id.split(":")[1],
          dir,
          bulletOrder,
          [...doc.roles, ...doc.projects].flatMap((item) => item.bullets.map((bullet) => bullet.id)),
          setBulletOrder,
        );
      } else if (id.startsWith("education:")) {
        return;
      } else if (id !== "profile") {
        moveSection(id as SectionKey, dir);
      }
    },
    onMove: (sourceId, targetId, after) => {
      const sourceKind = sourceId.includes(":") ? sourceId.split(":", 1)[0] : "section";
      const targetKind = targetId.includes(":") ? targetId.split(":", 1)[0] : "section";
      if (sourceKind !== targetKind) return;

      if (sourceId.startsWith("role:")) {
        moveTo(
          sourceId.slice(5), targetId.slice(5), after,
          roleOrder, doc.roles.map((item) => item.id), setRoleOrder,
        );
      } else if (sourceId.startsWith("project:")) {
        moveTo(
          sourceId.slice(8), targetId.slice(8), after,
          projectOrder, doc.projects.map((item) => item.id), setProjectOrder,
        );
      } else if (sourceId.startsWith("point:")) {
        moveTo(
          sourceId.split(":")[1], targetId.split(":")[1], after,
          bulletOrder,
          [...doc.roles, ...doc.projects].flatMap((item) => item.bullets.map((bullet) => bullet.id)),
          setBulletOrder,
        );
      } else if (sourceId.startsWith("education:")) {
        return;
      } else if (sourceId !== "profile" && targetId !== "profile") {
        moveTo(
          sourceId as SectionKey,
          targetId as SectionKey,
          after,
          order,
          visibleOrder,
          setOrder,
        );
      }
    },
    onMoveMany: (sourceIds, targetId, after) => {
      const kind = targetId.includes(":") ? targetId.split(":", 1)[0] : "section";
      const compatible = sourceIds.filter((id) =>
        (id.includes(":") ? id.split(":", 1)[0] : "section") === kind,
      );
      if (kind === "role") {
        moveManyTo(compatible.map((id) => id.slice(5)), targetId.slice(5), after,
          roleOrder, doc.roles.map((item) => item.id), setRoleOrder);
      } else if (kind === "project") {
        moveManyTo(compatible.map((id) => id.slice(8)), targetId.slice(8), after,
          projectOrder, doc.projects.map((item) => item.id), setProjectOrder);
      } else if (kind === "point") {
        moveManyTo(compatible.map((id) => id.split(":")[1]), targetId.split(":")[1], after,
          bulletOrder, [...doc.roles, ...doc.projects].flatMap((item) => item.bullets.map((bullet) => bullet.id)), setBulletOrder);
      } else if (kind === "section") {
        moveManyTo(compatible as SectionKey[], targetId as SectionKey, after,
          order, visibleOrder, setOrder);
      }
    },
    onEditField: saveProfileField,
    onEditContact: (field, value) => {
      const selectionId = field === "email" || field === "website"
        ? `profileLink:${field}`
        : `profileContact:${field}`;
      setTextValues((current) => ({ ...current, [selectionId]: value }));
      const fd = new FormData();
      fd.set("profile_id", vault.profile.id);
      fd.set(field, value);
      startTransition(() => { void updateProfile(fd); });
    },
    onEditLinkLabel: (id, value) => {
      setTextValues((current) => ({ ...current, [`profileLink:${id}`]: value }));
      const fd = new FormData();
      fd.set("profile_id", vault.profile.id);
      fd.set("id", id);
      fd.set("label", value);
      startTransition(() => { void updateLink(fd); });
    },
    onEditText: (id, value) => {
      setTextValues((current) => ({ ...current, [id]: value }));
      const [kind, recordId, field] = id.split(":");
      if (!kind || !recordId || !field) return;
      const fd = new FormData();
      fd.set("profile_id", vault.profile.id);
      fd.set("kind", kind);
      fd.set("id", recordId);
      fd.set("field", field);
      fd.set("value", value);
      startTransition(() => { void updateStructuredText(fd); });
    },
    onDuplicate: (sourceId, targetId) => {
      if (sourceId.startsWith("custom:")) {
        const source = customBlocks.find((block) => `custom:${block.id}` === sourceId);
        if (source) setCustomBlocks((current) => [...current, { ...source, id: crypto.randomUUID(), afterId: targetId }]);
        return;
      }
      const kind = sourceId.startsWith("point:") ? "achievement"
        : sourceId.startsWith("text:skillName:") ? "skill"
          : sourceId.split(":", 1)[0];
      const recordId = (id: string) => id.startsWith("point:")
        ? id.split(":")[1]
        : id.startsWith("text:skillName:")
        ? id.slice(15, -5)
        : id.slice(id.indexOf(":") + 1);
      const fd = new FormData();
      fd.set("profile_id", vault.profile.id);
      fd.set("kind", kind);
      fd.set("source_id", recordId(sourceId));
      fd.set("target_id", recordId(targetId));
      startTransition(async () => { await duplicateCanvasItem(fd); router.refresh(); });
    },
    onDelete: (id) => {
      if (id.startsWith("custom:")) {
        setCustomBlocks((current) => current.filter((block) => `custom:${block.id}` !== id));
        canvas.onSelect(null);
        return;
      }
      const kind = id.startsWith("point:") ? "achievement"
        : id.startsWith("text:skillName:") ? "skill"
          : id.split(":", 1)[0];
      const fd = new FormData();
      fd.set("profile_id", vault.profile.id);
      fd.set("kind", kind);
      fd.set("id", id.startsWith("point:") ? id.split(":")[1] : id.startsWith("text:skillName:") ? id.slice(15, -5) : id.slice(id.indexOf(":") + 1));
      startTransition(async () => { await deleteCanvasItem(fd); canvas.onSelect(null); router.refresh(); });
    },
    onInsert: (_afterId, block) => setCustomBlocks((current) => [...current, block]),
    onEditCustom: (id, patch) => setCustomBlocks((current) => current.map((block) => block.id === id ? { ...block, ...patch } : block)),
    order: ["profile", ...visibleOrder],
  };

  const SECTION_TITLES: Record<SectionKey, string> = {
    summary: "Summary", experience: "Experience", projects: "Selected work",
    skills: "Skills", education: "Education",
  };

  /**
   * The shape of the resume, for the Content panel. Names and order only —
   * the words themselves are edited on the canvas, where you can see what
   * they do to the page.
   */
  const contentNodes: ContentNode[] = [
    {
      key: "profile",
      title: "Profile",
      meta: doc.header.name,
      selection: { kind: "profile" },
      movable: false,
    },
    ...visibleOrder.map((key): ContentNode => {
      const base: ContentNode = {
        key,
        title: SECTION_TITLES[key],
        selection: { kind: "section", key },
        removable: true,
      };
      if (key === "experience") {
        return {
          ...base,
          children: doc.roles.map((role) => ({
            key: `role:${role.id}`,
            title: role.company || "Untitled role",
            selection: { kind: "role", id: role.id },
            duplicable: true,
            removable: true,
            children: role.bullets.map((bullet) => ({
              key: `role:${role.id}/point:${bullet.id}`,
              title: bullet.text,
              selection: { kind: "point", id: bullet.id },
              duplicable: true,
              removable: true,
            })),
          })),
        };
      }
      if (key === "projects") {
        return {
          ...base,
          children: doc.projects.map((project) => ({
            key: `project:${project.id}`,
            title: project.name || "Untitled project",
            selection: { kind: "project", id: project.id },
            duplicable: true,
            removable: true,
            children: project.bullets.map((bullet) => ({
              key: `project:${project.id}/point:${bullet.id}`,
              title: bullet.text,
              selection: { kind: "point", id: bullet.id },
              duplicable: true,
              removable: true,
            })),
          })),
        };
      }
      if (key === "education") {
        return {
          ...base,
          children: doc.education.map((entry) => ({
            key: `education:${entry.id}`,
            title: entry.school || "Untitled school",
            selection: { kind: "education", id: entry.id },
            // The engine keeps no order for schools, so do not offer to change
            // one. They come out of the vault in the order they are dated.
            movable: false,
            duplicable: true,
            removable: true,
          })),
        };
      }
      if (key === "skills") {
        return {
          ...base,
          children: doc.skills.map((group) => ({
            key: `skillGroup:${group.group}`,
            title: group.group || "Skills",
            // Groups are derived from the skills themselves, not ordered.
            movable: false,
            selection: { kind: "skillGroup", id: encodeURIComponent(group.group) },
          })),
        };
      }
      return base;
    }),
    ...customBlocks.map((block): ContentNode => ({
      key: `custom:${block.id}`,
      title: block.title?.trim() || (block.kind === "image" ? "Image" : block.kind === "list" ? "List" : "Text"),
      meta: block.kind,
      selection: { kind: "custom", id: block.id },
      movable: false,
      removable: true,
    })),
  ];

  /* Sections the resume is not currently showing, offered back by Add. */
  const addableSections: AddableSection[] = BEHAVIORS[behavior].layout.order
    .filter((key) => hidden.includes(key))
    .map((key) => ({
      key,
      title: SECTION_TITLES[key],
      onAdd: () => setHidden(hidden.filter((entry) => entry !== key)),
    }));

  /* Management, in the panel's vocabulary. Every one of these already exists
     on the canvas API — the panel just names its target by selection rather
     than by block id. */
  /* --- what the toolbar and the inspector both act on ---
     A contact chip and a link edit the row they sit in; everything else edits
     itself. */
  const geometryId = selection?.kind === "profileContact" || selection?.kind === "profileLink"
    ? "profileContact:row"
    : selection
      ? toBlockId(selection)
      : null;
  const selectedGeometry = geometryId ? blocks[geometryId] : undefined;
  const patchGeometry = (patch: Partial<BlockGeometry>) => {
    if (!geometryId) return;
    setBlocks((current) => ({
      ...current,
      [geometryId]: { ...(current[geometryId] ?? { width: 100, spaceAfter: 0 }), ...patch },
    }));
  };
  const formatTarget = geometryId
    ? {
        bold: (selectedGeometry?.fontWeight ?? 400) >= 600,
        onBold: (next: boolean) => patchGeometry({ fontWeight: next ? 700 : 400 }),
        uppercase: selectedGeometry?.textTransform === "uppercase",
        onUppercase: (next: boolean) => patchGeometry({ textTransform: next ? "uppercase" : "none" }),
        align: selectedGeometry?.alignment ?? ("left" as const),
        onAlign: (next: "left" | "center" | "right" | "justify") => patchGeometry({ alignment: next }),
      }
    : null;

  const contentActions: ContentActions = {
    onMove: (target, direction) => canvas.onReorder(toBlockId(target), direction),
    onDrop: (source, target, after) => canvas.onMove(toBlockId(source), toBlockId(target), after),
    /* Re-homing evidence is a change to the vault, not to this resume's
       ordering, so it goes to the server and comes back with the refresh. */
    onDropInto: (source, parent) => {
      if (source.kind !== "point" || (parent.kind !== "role" && parent.kind !== "project")) return;
      const fd = new FormData();
      fd.set("profile_id", vault.profile.id);
      fd.set("id", source.id);
      fd.set(parent.kind === "role" ? "role_id" : "project_id", parent.id);
      startTransition(async () => { await moveAchievement(fd); router.refresh(); });
    },
    onDuplicate: (target) => {
      const id = toBlockId(target);
      canvas.onDuplicate?.(id, id);
    },
    onRemove: (target) => {
      if (target.kind === "section") {
        setHidden([...hidden, target.key]);
        setSelection(null);
        return;
      }
      const label = target.kind === "point" ? "bullet" : target.kind;
      if (!window.confirm(`Remove this ${label}?`)) return;
      canvas.onDelete?.(toBlockId(target));
    },
  };

  // The listener is mounted once; this keeps it looking at the current
  // selection rather than the first one it saw.
  useEffect(() => {
    formatRef.current = formatTarget;
  });

  const resetGeometry = (id: string, current: BlockGeometry): BlockGeometry => {
    const preserved = {
      ...(current.itemOrder ? { itemOrder: current.itemOrder } : {}),
      ...(current.textValue !== undefined ? { textValue: current.textValue } : {}),
    };
    return id.startsWith("text:")
      ? { width: 100, spaceAfter: 0, ...preserved }
      : { ...templateGroupDefaults(templates, id), ...preserved };
  };

  const resetPagePresentation = () => {
    const defaults = templatePageDefaults(templates);
    setPrimaryFont(defaults.primaryFont ?? defaults.font);
    setSecondaryFont(defaults.secondaryFont ?? defaults.font);
    setBaseFontSize(defaults.baseFontSize ?? 12.5);
    setPageLetterSpacing(defaults.letterSpacing ?? 0);
    setDisplayLetterSpacing(defaults.displayLetterSpacing ?? 0);
    setBackground(defaults.background);
    setBand(defaults.band ?? "none");
    setBandColor(defaults.bandColor ?? "#0d111b");
    setSectionGap(defaults.sectionGap ?? 12);
    setPagePadding(defaults.pagePadding ?? 48);
    setPageSize(defaults.pageSize ?? "a4");
    setTemplates((current) => ({ ...current, sections: {} }));
    setBlocks((current) => Object.fromEntries(
      Object.entries(current).map(([id, geometry]) => [id, resetGeometry(id, geometry)]),
    ));
  };

  const resetSelectedGroupPresentation = () => {
    if (!canvas.selected) return;
    const selectedId = canvas.selected;
    const root = document.querySelector<HTMLElement>(
      // Not `[data-resume-canvas]`: that also contains the off-screen copy the
      // paginator measures, which carries the very same ids.
      `[data-canvas-stage] [data-canvas-id="${CSS.escape(selectedId)}"]`,
    );
    const ids = new Set([selectedId]);
    root?.querySelectorAll<HTMLElement>("[data-canvas-id]").forEach((element) => {
      if (element.dataset.canvasId) ids.add(element.dataset.canvasId);
    });
    setBlocks((current) => {
      const next = { ...current };
      ids.forEach((id) => {
        next[id] = resetGeometry(id, current[id] ?? { width: 100, spaceAfter: 0 });
      });
      return next;
    });
    if (!selectedId.includes(":")) {
      setTemplates((current) => {
        const sections = { ...current.sections };
        delete sections[selectedId as keyof typeof sections];
        return { ...current, sections };
      });
    }
  };

  /* --- bold from the keyboard ---
     The tool shortcuts live in the toolbar, which owns those buttons. This one
     does not have a button up there any more — bold is a property, and
     properties live in the inspector — but the muscle memory is worth keeping. */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      // Whatever is being typed into owns its own keys.
      if (target?.closest("input, textarea, select, [contenteditable='true'], [role='textbox'], [role='menu'], [role='dialog']")) return;

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "b") {
        const format = formatRef.current;
        if (!format) return;
        event.preventDefault();
        format.onBold(!format.bold);
        return;
      }

    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  /* --- moving between resumes is a camera move, not a view swap ---
     Picking another resume zooms this canvas out first; the destination route
     then lands zoomed out and flies into its own document, so the whole trip
     reads as one continuous movement even though it crosses a navigation. */
  const openResume = (id: string) => {
    if (id === resume.id) {
      setAllView(false);
      return;
    }
    setAllView(true);
    if (navigationTimer.current) clearTimeout(navigationTimer.current);
    navigationTimer.current = setTimeout(() => router.push(`/compose/${id}`), 260);
  };

  const renameResume = (id: string, title: string) => {
    setTitles((current) => ({ ...current, [id]: title }));
    const fd = new FormData();
    fd.set("id", id);
    fd.set("title", title);
    startTransition(() => { void updateResume(fd); });
  };

  const SELECTION_LABELS: Record<Selection["kind"], string> = {
    profile: "Profile", section: "Section", role: "Role", project: "Project",
    education: "Education", skillGroup: "Skills", point: "Bullet",
    custom: "Block", text: "Text", profileLink: "Link", profileContact: "Contact",
  };

  /* Only a thing that exists in the vault can be copied or duplicated: a
     section is an arrangement, and the profile is the document's spine. */
  const COPYABLE: Selection["kind"][] = ["role", "project", "education", "point", "custom", "skillGroup"];
  const copyable = Boolean(selection && COPYABLE.includes(selection.kind));
  const pasteable = Boolean(
    clipboard && selection && clipboard.kind === selection.kind &&
    !("id" in clipboard && "id" in selection && clipboard.id === selection.id),
  );

  const toolbarProps = {
    selectionLabel: selection ? SELECTION_LABELS[selection.kind] : null,
    onCopy: copyable && selection ? () => setClipboard(selection) : null,
    onPaste: pasteable && clipboard && selection
      ? () => canvas.onDuplicate?.(toBlockId(clipboard), toBlockId(selection))
      : null,
    onDuplicate: copyable && selection ? () => contentActions.onDuplicate(selection) : null,
    onDelete: selection ? () => contentActions.onRemove(selection) : null,
  };

  const scorePool = ranked.slice(0, 5).map(({ score }) => score);
  const fitScore = scorePool.length
    ? Math.round(scorePool.reduce((sum, score) => sum + score, 0) / scorePool.length)
    : 0;

  return (
    <div className="flex h-dvh min-h-0 overflow-hidden bg-n100">
      <TargetPanel account={account} profiles={profiles} activeProfile={vault.profile} vault={vault} resume={orderedResumes.find((item) => item.id === resume.id) ?? resume} resumes={orderedResumes} company={company} role={role} description={jd} doc={doc}
        ranked={ranked} fitScore={fitScore} onCompany={setCompany}
        onRole={setRole} onDescription={setJd} allView={allView} onShowAll={() => setAllView(true)}
        resumeSort={resumeSort} onResumeSort={(next) => { setResumeOrder(null); setResumeSort(next); }}
        manualOrder={Boolean(resumeOrder)}
        collapsed={sidebarCollapsed}
        onCollapsedChange={setSidebarCollapsed}
        onOpenResume={openResume} />

      {allView ? null : (
        <div className="no-print contents">
          <ContentPanel
            nodes={contentNodes}
            selection={selection}
            addable={addableSections}
            actions={contentActions}
            onSelect={(next) => { setSelection(next); setCanvasSelection(next); setCanvasSelectionIds(next ? [toBlockId(next)] : []); }}
          />
        </div>
      )}

      <Canvas
        doc={doc}
        fitScore={fitScore}
        templates={templates}
        canvas={canvas}
        onTemplates={(next) => selectTemplate(next.doc)}
        allDocuments={allDocuments}
        allView={allView}
        onAllView={() => setAllView(true)}
        resumeId={resume.id}
        onAddPage={(id) => setPageCounts((current) => ({ ...current, [id]: (current[id] ?? 1) + 1 }))}
        onResumeTitle={renameResume}
        onOpenResume={openResume}
        onReorderResumes={setResumeOrder}
        tool={tool}
        onTool={setTool}
        toolbar={toolbarProps}
      />

      <div className={allView ? "hidden" : "no-print contents"}>
        <Inspector
          resume={resume}
          doc={doc}
          selection={selection}
          behavior={behavior}
          pageSpacing={sectionGap}
          onPageSpacing={setSectionGap}
          pagePadding={pagePadding}
          onPagePadding={setPagePadding}
          pageSize={pageSize}
          onPageSize={setPageSize}
          primaryFont={primaryFont}
          onPrimaryFont={(value) => {
            setPrimaryFont(value);
          }}
          secondaryFont={secondaryFont}
          onSecondaryFont={setSecondaryFont}
          baseFontSize={baseFontSize}
          onBaseFontSize={setBaseFontSize}
          pageLetterSpacing={pageLetterSpacing}
          onPageLetterSpacing={setPageLetterSpacing}
          displayLetterSpacing={displayLetterSpacing}
          onDisplayLetterSpacing={setDisplayLetterSpacing}
          background={background}
          onBackground={setBackground}
          onResetPage={resetPagePresentation}
          onResetGroup={resetSelectedGroupPresentation}
          publicUrl={publicUrl}
          geometry={
            selection?.kind === "profileContact" || selection?.kind === "profileLink"
              ? (blocks["profileContact:row"] ?? {
                  width: 100,
                  spaceAfter: 0,
                  alignment: contactRowDefaultAlignment,
                })
              : selection
                ? (blocks[toBlockId(selection)] ?? null)
                : null
          }
          onGeometry={(g) => {
            const id =
              selection?.kind === "profileContact" || selection?.kind === "profileLink"
                ? "profileContact:row"
                : selection
                  ? toBlockId(selection)
                  : null;
            if (id) setBlocks((prev) => ({ ...prev, [id]: g }));
          }}
        />
      </div>

    </div>
  );
}
