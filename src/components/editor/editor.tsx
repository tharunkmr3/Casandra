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
import type { BlockGeometry, CanvasApi } from "@/components/resume-document";
import { resumeLabel } from "@/lib/utils";
import { updateResume } from "@/app/(app)/compose/actions";
import { deleteCanvasItem, duplicateCanvasItem, updateLink, updateProfile, updateStructuredText } from "@/app/(app)/vault/actions";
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
  const hidden = useMemo(() => resume.sections?.hidden ?? [], [resume.sections?.hidden]);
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
  const [, startTransition] = useTransition();
  const navigationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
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

  const selectedContent = (() => {
    if (!selection) return null;
    if (selection.kind === "profileContact" && selection.id !== "row") {
      const id = `profileContact:${selection.id}`;
      return { id, label: selection.id === "phone" ? "Phone" : "Location", value: textValues[id] ?? doc.header[selection.id], multiline: false };
    }
    if (selection.kind === "profileLink") {
      const id = `profileLink:${selection.id}`;
      const value = selection.id === "email"
        ? doc.header.email
        : selection.id === "website"
          ? doc.header.website
          : doc.header.links.find((link) => link.id === selection.id)?.label;
      return value === undefined ? null : { id, label: selection.id === "email" ? "Email" : selection.id === "website" ? "Website" : "Link", value: textValues[id] ?? value, multiline: false };
    }
    if (selection.kind !== "text") return null;
    const id = selection.id;
    let value: string | undefined;
    if (id === "name") value = doc.header.name;
    else if (id === "headline") value = doc.header.headline;
    else if (id === "summary") value = doc.summary;
    else if (id.startsWith("heading:")) {
      const key = id.slice(8) as SectionKey;
      const labels: Record<SectionKey, string> = {
        summary: "Summary", experience: "Experience", projects: "Selected work",
        skills: "Skills", education: "Education",
      };
      value = blocks[`text:${id}`]?.textValue ?? labels[key];
    } else {
      const [kind, recordId, field] = id.split(":");
      if (kind === "role") value = doc.roles.find((item) => item.id === recordId)?.[field as "company" | "title" | "location" | "dates"];
      else if (kind === "project") {
        const project = doc.projects.find((item) => item.id === recordId);
        const map = { name: project?.name, your_role: project?.yourRole, summary: project?.summary, dates: project?.dates };
        value = map[field as keyof typeof map];
      } else if (kind === "achievement") value = [...doc.roles, ...doc.projects].flatMap((item) => item.bullets).find((item) => item.id === recordId)?.text;
      else if (kind === "education") value = doc.education.find((item) => item.id === recordId)?.[field as "school" | "degree" | "field" | "dates"];
      else if (kind === "skillName") value = decodeURIComponent(recordId);
      else if (kind === "custom") {
        const block = customBlocks.find((entry) => entry.id === recordId);
        value = field === "text" ? block?.text : field === "item" ? block?.items?.[Number(id.split(":")[3])] : undefined;
      }
    }
    return value === undefined ? null : {
      id,
      label: id === "name" ? "Name" : id === "headline" ? "Headline" : id === "summary" ? "Summary" : id.startsWith("heading:") ? "Heading" : ({ company: "Company", title: "Role", location: "Location", dates: "Dates", name: "Project", your_role: "Role", summary: "Summary", headline: "Bullet", school: "School", degree: "Degree", field: "Field" } as Record<string, string>)[id.split(":").at(-1) ?? ""] ?? (id.startsWith("skillName:") ? "Skill" : "Content"),
      value: textValues[id] ?? value,
      multiline: id === "summary" || id.includes(":summary") || id.startsWith("achievement:"),
    };
  })();

  type ContentItem = { id: string; label: string; value: string; multiline?: boolean };
  const item = (id: string, label: string, value: string, multiline = false): ContentItem => ({
    id, label, value: textValues[id] ?? value, multiline,
  });
  const heading = (key: SectionKey) => item(`heading:${key}`, "Heading", blocks[`text:heading:${key}`]?.textValue ?? ({ summary: "Summary", experience: "Experience", projects: "Selected work", skills: "Skills", education: "Education" } as Record<SectionKey, string>)[key]);
  const bulletItems = (bullets: typeof doc.roles[number]["bullets"]) => bullets.map((bullet) => item(`achievement:${bullet.id}:headline`, "Bullet", bullet.text, true));
  const roleItems = (role: typeof doc.roles[number]): ContentItem[] => [
    item(`role:${role.id}:company`, "Company", role.company), item(`role:${role.id}:title`, "Role", role.title),
    ...(role.location ? [item(`role:${role.id}:location`, "Location", role.location)] : []),
    item(`role:${role.id}:dates`, "Dates", role.dates), ...bulletItems(role.bullets),
  ];
  const projectItems = (project: typeof doc.projects[number]): ContentItem[] => [
    item(`project:${project.id}:name`, "Project", project.name),
    ...(project.yourRole ? [item(`project:${project.id}:your_role`, "Role", project.yourRole)] : []),
    ...(project.summary ? [item(`project:${project.id}:summary`, "Summary", project.summary, true)] : []),
    ...(project.dates ? [item(`project:${project.id}:dates`, "Dates", project.dates)] : []), ...bulletItems(project.bullets),
  ];
  const educationItems = (education: typeof doc.education[number]): ContentItem[] => [
    item(`education:${education.id}:school`, "School", education.school),
    ...(education.degree ? [item(`education:${education.id}:degree`, "Degree", education.degree)] : []),
    ...(education.field ? [item(`education:${education.id}:field`, "Field", education.field)] : []),
    ...(education.dates ? [item(`education:${education.id}:dates`, "Dates", education.dates)] : []),
  ];
  const groupContentItems: ContentItem[] = (() => {
    if (!selection || selection.kind === "text" || selection.kind === "profileLink" || (selection.kind === "profileContact" && selection.id !== "row")) return [];
    if (selection.kind === "profile") return [
      item("name", "Name", doc.header.name), item("headline", "Headline", doc.header.headline),
      ...(doc.header.location ? [item("profileContact:location", "Location", doc.header.location)] : []),
      ...(doc.header.email ? [item("profileLink:email", "Email", doc.header.email)] : []),
      ...(doc.header.phone ? [item("profileContact:phone", "Phone", doc.header.phone)] : []),
      ...(doc.header.website ? [item("profileLink:website", "Website", doc.header.website)] : []),
      ...doc.header.links.map((link) => item(`profileLink:${link.id}`, "Link", link.label)),
    ];
    if (selection.kind === "profileContact") return [
      ...(doc.header.location ? [item("profileContact:location", "Location", doc.header.location)] : []),
      ...(doc.header.email ? [item("profileLink:email", "Email", doc.header.email)] : []),
      ...(doc.header.phone ? [item("profileContact:phone", "Phone", doc.header.phone)] : []),
      ...(doc.header.website ? [item("profileLink:website", "Website", doc.header.website)] : []),
      ...doc.header.links.map((link) => item(`profileLink:${link.id}`, "Link", link.label)),
    ];
    if (selection.kind === "role") {
      const entry = doc.roles.find((candidate) => candidate.id === selection.id);
      return entry ? roleItems(entry) : [];
    }
    if (selection.kind === "project") {
      const entry = doc.projects.find((candidate) => candidate.id === selection.id);
      return entry ? projectItems(entry) : [];
    }
    if (selection.kind === "education") {
      const entry = doc.education.find((candidate) => candidate.id === selection.id);
      return entry ? educationItems(entry) : [];
    }
    if (selection.kind === "skillGroup") {
      const group = doc.skills.find((entry) => encodeURIComponent(entry.group) === selection.id);
      return group?.items.map((text) => item(`skillName:${encodeURIComponent(text)}:name`, "Skill", text)) ?? [];
    }
    if (selection.kind === "point") {
      const bullet = [...doc.roles, ...doc.projects].flatMap((entry) => entry.bullets).find((entry) => entry.id === selection.id);
      return bullet ? bulletItems([bullet]) : [];
    }
    if (selection.kind === "custom") {
      const block = customBlocks.find((entry) => entry.id === selection.id);
      if (!block || block.kind === "image") return [];
      if (block.kind === "section") return [item(`custom:${block.id}:title`, "Section title", block.title ?? "", true)];
      if (block.kind === "list") return (block.items ?? []).map((text, index) => item(`custom:${block.id}:item:${index}`, "Bullet", text, true));
      return [item(`custom:${block.id}:text`, "Text", block.text ?? "", true)];
    }
    if (selection.kind === "section") {
      if (selection.key === "summary") return [heading("summary"), item("summary", "Summary", doc.summary, true)];
      if (selection.key === "experience") return [heading("experience"), ...doc.roles.flatMap(roleItems)];
      if (selection.key === "projects") return [heading("projects"), ...doc.projects.flatMap(projectItems)];
      if (selection.key === "education") return [heading("education"), ...doc.education.flatMap(educationItems)];
      if (selection.key === "skills") return [heading("skills"), ...doc.skills.flatMap((group) => group.items).map((skill) => item(`skillName:${encodeURIComponent(skill)}:name`, "Skill", skill))];
    }
    return [];
  })().filter((entry, index, all) => all.findIndex((candidate) => candidate.id === entry.id) === index);

  const commitContent = (id: string, value: string) => {
    setTextValues((current) => ({ ...current, [id]: value }));
    if (id === "name" || id === "headline" || id === "summary") {
      saveProfileField(id === "name" ? "full_name" : id, value);
    } else if (id.startsWith("profileContact:")) {
      canvas.onEditContact(id.slice(15) as "location" | "phone", value);
    } else if (id.startsWith("profileLink:")) {
      const linkId = id.slice(12);
      if (linkId === "email" || linkId === "website") canvas.onEditContact(linkId, value);
      else canvas.onEditLinkLabel(linkId, value);
    } else if (id.startsWith("heading:")) {
      const blockId = `text:${id}`;
      setBlocks((current) => ({
        ...current,
        [blockId]: { ...(current[blockId] ?? { width: 100, spaceAfter: 0 }), textValue: value },
      }));
    } else if (id.startsWith("custom:")) {
      const [, blockId, field, index] = id.split(":");
      const block = customBlocks.find((entry) => entry.id === blockId);
      if (field === "text") canvas.onEditCustom?.(blockId, { text: value });
      else if (field === "item" && block) canvas.onEditCustom?.(blockId, { items: (block.items ?? []).map((item, itemIndex) => itemIndex === Number(index) ? value : item) });
    } else {
      canvas.onEditText(id, value);
    }
  };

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
      `[data-resume-canvas] [data-canvas-id="${CSS.escape(selectedId)}"]`,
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

  const scorePool = ranked.slice(0, 5).map(({ score }) => score);
  const fitScore = scorePool.length
    ? Math.round(scorePool.reduce((sum, score) => sum + score, 0) / scorePool.length)
    : 0;

  return (
    <div className="flex h-dvh min-h-0 overflow-hidden bg-n100">
      <TargetPanel account={account} profiles={profiles} activeProfile={vault.profile} resume={orderedResumes.find((item) => item.id === resume.id) ?? resume} resumes={orderedResumes} company={company} role={role} description={jd} doc={doc}
        ranked={ranked} fitScore={fitScore} onCompany={setCompany}
        onRole={setRole} onDescription={setJd} allView={allView} onShowAll={() => setAllView(true)}
        resumeSort={resumeSort} onResumeSort={(next) => { setResumeOrder(null); setResumeSort(next); }}
        manualOrder={Boolean(resumeOrder)}
        onOpenResume={openResume} />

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
      />

      <div className="no-print contents">
        <Inspector
          vault={vault}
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
          contentItems={selectedContent ? [selectedContent] : groupContentItems}
          onContentChange={(id, value) => setTextValues((current) => ({ ...current, [id]: value }))}
          onContentCommit={commitContent}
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
