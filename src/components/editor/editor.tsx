"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { compose, parseTarget, scoreAchievement } from "@/lib/engine/compose";
import { BEHAVIORS, migrateSectionOrder, SECTION_ORDER_VERSION } from "@/lib/engine/behaviors";
import { DOCUMENT_BASE_FONT_SIZE, DEFAULT_TEMPLATES, templatePageDefaults, type Templates } from "@/lib/templates";
import { Canvas } from "./canvas";
import type { Selection } from "./selection";
import { TargetPanel, type ResumeSort } from "./target-panel";
import { ContentPanel, type AddableSection, type ContentActions, type ContentEditorSection, type ContentNode } from "./content-panel";
import type { ToolId } from "./toolbar";
import type { BlockGeometry, CanvasApi, CanvasTextSelection } from "@/components/resume-document";
import { applyTextMark, textMarkActive, type TextMarkKind } from "@/lib/rich-text";
import {
  EDITOR_HISTORY_LIMIT,
  readEditorHistory,
  writeEditorHistory,
  type EditorHistoryEntry,
} from "@/lib/editor-history";
import { dateRange, resumeLabel } from "@/lib/utils";
import { refreshResumeFromMaster, updateResume } from "@/app/(app)/compose/actions";
import { deleteCanvasItem, moveAchievement } from "@/app/(app)/vault/actions";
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

/** Atelier shipped with Montserrat before its intended Funnel Sans direction.
 * Preserve deliberate font choices, while upgrading only that legacy default. */
const currentTemplateFont = (templateId: string, font: DocFont): DocFont =>
  templateId === "atelier-columns" && font === "google:Montserrat"
    ? "google:Funnel Sans"
    : font;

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

/* --- canvas view preferences, kept per profile on the client --- */
const resumeOrderKey = (profileId: string) => `folio:resume-order:${profileId}`;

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

type EditorHistorySnapshot = {
  resumeVault: Vault;
  company: string;
  role: string;
  jd: string;
  order: SectionKey[];
  hidden: SectionKey[];
  roleOrder: string[];
  projectOrder: string[];
  bulletOrder: string[];
  educationOrder: string[];
  customBlocks: CanvasCustomBlock[];
  hiddenContentItems: string[];
  sectionTitles: Partial<Record<SectionKey, string>>;
  primaryFont: DocFont;
  secondaryFont: DocFont;
  baseFontSize: number;
  pageLetterSpacing: number;
  displayLetterSpacing: number;
  textColor: string;
  background: string;
  band: DocBand;
  bandColor: string;
  sectionGap: number;
  /** Legacy history entries only contain this equal-sided value. */
  pagePadding: number;
  pagePaddingHorizontal?: number;
  pagePaddingVertical?: number;
  pageSize: DocPageSize;
  templates: Templates;
  blocks: Record<string, BlockGeometry>;
};

const withActiveTemplatePresentation = (
  source: Templates,
  page: DocStyle,
  blockGeometry: Record<string, BlockGeometry>,
): Templates => ({
  ...source,
  customizations: {
    ...(source.customizations ?? {}),
    [source.doc]: {
      page,
      sections: source.sections,
      blocks: presentationBlocks(blockGeometry),
    },
  },
});

const pageMarginStyle = (horizontal: number, vertical: number) => ({
  // Keep the legacy field for older snapshots; current renderers prefer the
  // axis-specific values below.
  pagePadding: vertical,
  pagePaddingHorizontal: horizontal,
  pagePaddingVertical: vertical,
});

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
  const [order, setOrder] = useState<SectionKey[]>(() =>
    migrateSectionOrder(resume.behavior, resume.sections),
  );
  const [hidden, setHidden] = useState<SectionKey[]>(resume.sections?.hidden ?? []);
  const [roleOrder, setRoleOrder] = useState<string[]>(resume.sections?.roleOrder ?? []);
  const [projectOrder, setProjectOrder] = useState<string[]>(
    resume.sections?.projectOrder ?? [],
  );
  const [bulletOrder, setBulletOrder] = useState<string[]>(
    resume.sections?.bulletOrder ?? [],
  );
  const [educationOrder, setEducationOrder] = useState<string[]>(
    resume.sections?.educationOrder ?? [],
  );
  const [customBlocks, setCustomBlocks] = useState<CanvasCustomBlock[]>(resume.sections?.customBlocks ?? []);
  const [hiddenContentItems, setHiddenContentItems] = useState<string[]>(resume.sections?.hiddenContentItems ?? []);
  const [sectionTitles, setSectionTitles] = useState<Partial<Record<SectionKey, string>>>(resume.sections?.sectionTitles ?? {});
  const initialTemplatePageStyle = templatePageDefaults(resume.templates ?? DEFAULT_TEMPLATES);
  const initialTemplateId = (resume.templates ?? DEFAULT_TEMPLATES).doc;
  const [primaryFont, setPrimaryFont] = useState<DocFont>(
    currentTemplateFont(
      initialTemplateId,
      resume.style?.primaryFont ?? resume.style?.font ?? initialTemplatePageStyle.primaryFont ?? initialTemplatePageStyle.font,
    ),
  );
  const [secondaryFont, setSecondaryFont] = useState<DocFont>(
    currentTemplateFont(
      initialTemplateId,
      resume.style?.secondaryFont ?? resume.style?.font ?? initialTemplatePageStyle.secondaryFont ?? initialTemplatePageStyle.font,
    ),
  );
  const [baseFontSize, setBaseFontSize] = useState(
    resume.style?.baseFontSize ?? DOCUMENT_BASE_FONT_SIZE,
  );
  const [pageLetterSpacing, setPageLetterSpacing] = useState(resume.style?.letterSpacing ?? 0);
  const [displayLetterSpacing, setDisplayLetterSpacing] = useState(resume.style?.displayLetterSpacing ?? 0);
  const [background, setBackground] = useState<string>(
    resume.style?.background ?? "#ffffff",
  );
  const [textColor, setTextColor] = useState(resume.style?.textColor ?? "");
  const [band, setBand] = useState<DocBand>(resume.style?.band ?? "none");
  const [bandColor, setBandColor] = useState(resume.style?.bandColor ?? "#0d111b");
  const [sectionGap, setSectionGap] = useState(resume.style?.sectionGap ?? 12);
  const initialPagePadding = resume.style?.pagePadding ?? initialTemplatePageStyle.pagePadding ?? 48;
  const [pagePaddingHorizontal, setPagePaddingHorizontal] = useState(
    resume.style?.pagePaddingHorizontal ?? initialTemplatePageStyle.pagePaddingHorizontal ?? initialPagePadding,
  );
  const [pagePaddingVertical, setPagePaddingVertical] = useState(
    resume.style?.pagePaddingVertical ?? initialTemplatePageStyle.pagePaddingVertical ?? initialPagePadding,
  );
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
  const [contentSelectionPulse, setContentSelectionPulse] = useState(0);
  // The canvas always lands zoomed out and then flies into this resume, so the
  // editor starts in focus intent and the animation owns the first impression.
  const [allView, setAllView] = useState(false);
  const [resumeOrder, setResumeOrder] = useState<string[] | null>(null);
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [resumeSort, setResumeSort] = useState<ResumeSort>("created");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  // Select points at things, Text writes into them. Keeping the two apart is
  // what stops a click meant to choose a bullet from dropping a caret in it.
  const [tool, setTool] = useState<ToolId>("select");
  const [modifierToolActive, setModifierToolActive] = useState(false);
  const effectiveTool: ToolId = modifierToolActive
    ? tool === "select" ? "text" : "select"
    : tool;
  const [textSelection, setTextSelection] = useState<CanvasTextSelection | null>(null);
  /* Copy remembers a selection, not a value: pasting duplicates that thing
     next to whatever is selected now, which is the only paste a fixed
     document flow can honour. Two things of different kinds, or with
     different parents, have nowhere to paste into each other. */
  const [clipboard, setClipboard] = useState<Selection | null>(null);
  const [, startTransition] = useTransition();
  const [updatingFromProfile, startProfileUpdate] = useTransition();
  const [profileUpdateError, setProfileUpdateError] = useState<string | null>(null);
  const masterVaultFingerprint = useMemo(() => JSON.stringify(vault), [vault]);
  const [syncedMasterFingerprint, setSyncedMasterFingerprint] = useState(() =>
    JSON.stringify(resume.master_snapshot ?? vault),
  );
  const profileUpdateAvailable = masterVaultFingerprint !== syncedMasterFingerprint;
  const navigationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formatRef = useRef<{
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strike: boolean;
    onBold: (next: boolean) => void;
    onItalic: (next: boolean) => void;
    onUnderline: (next: boolean) => void;
    onStrike: (next: boolean) => void;
  } | null>(null);
  // State, not a ref: the write-back effects below must not run until the
  // loaded values have actually been committed, or they persist the defaults
  // over what was just read.
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  // The document owns an editable copy of the profile it was created from.
  // It is deliberately separate from the live vault: edits here affect this
  // resume and its share link, never future resumes or the master Profile.
  const [resumeVault, setResumeVault] = useState<Vault>(resume.master_snapshot ?? vault);
  const resumeVaultRef = useRef(resume.master_snapshot ?? vault);
  const undoStack = useRef<EditorHistorySnapshot[]>([]);
  const redoStack = useRef<EditorHistorySnapshot[]>([]);
  const currentHistory = useRef<EditorHistoryEntry<EditorHistorySnapshot> | null>(null);
  const applyingHistory = useRef(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [historyAvailability, setHistoryAvailability] = useState({ canUndo: false, canRedo: false });

  const historySnapshot = useMemo<EditorHistorySnapshot>(() => ({
    resumeVault,
    company,
    role,
    jd,
    order,
    hidden,
    roleOrder,
    projectOrder,
    bulletOrder,
    educationOrder,
    customBlocks,
    hiddenContentItems,
    sectionTitles,
    primaryFont,
    secondaryFont,
    baseFontSize,
    pageLetterSpacing,
    displayLetterSpacing,
    textColor,
    background,
    band,
    bandColor,
    sectionGap,
    pagePadding: pagePaddingVertical,
    pagePaddingHorizontal,
    pagePaddingVertical,
    pageSize,
    templates: withActiveTemplatePresentation(templates, {
      font: primaryFont,
      primaryFont,
      secondaryFont,
      baseFontSize,
      letterSpacing: pageLetterSpacing,
      displayLetterSpacing,
      textColor: textColor || undefined,
      background,
      band,
      bandColor,
      sectionGap,
      ...pageMarginStyle(pagePaddingHorizontal, pagePaddingVertical),
      pageSize,
    }, blocks),
    blocks,
  }), [resumeVault, company, role, jd, order, hidden, roleOrder, projectOrder, bulletOrder, educationOrder, customBlocks, hiddenContentItems, sectionTitles, primaryFont, secondaryFont, baseFontSize, pageLetterSpacing, displayLetterSpacing, textColor, background, band, bandColor, sectionGap, pagePaddingHorizontal, pagePaddingVertical, pageSize, templates, blocks]);
  const historyKey = useMemo(() => JSON.stringify(historySnapshot), [historySnapshot]);
  const initialHistory = useRef<EditorHistoryEntry<EditorHistorySnapshot> | null>(null);
  if (initialHistory.current == null) {
    initialHistory.current = { value: structuredClone(historySnapshot), key: historyKey };
  }

  const persistHistory = useCallback(() => {
    const current = currentHistory.current;
    if (!current) return;
    void writeEditorHistory(resume.id, {
      version: 1,
      current,
      undo: undoStack.current.slice(-EDITOR_HISTORY_LIMIT),
      redo: redoStack.current.slice(-EDITOR_HISTORY_LIMIT),
      updatedAt: Date.now(),
    });
  }, [resume.id]);

  useEffect(() => {
    let cancelled = false;
    const baseline = initialHistory.current;
    if (!baseline) return;
    void readEditorHistory<EditorHistorySnapshot>(resume.id).then((stored) => {
      if (cancelled) return;
      const canRestore = Boolean(
        stored &&
        stored.version === 1 &&
        stored.current?.key === baseline.key &&
        Array.isArray(stored.undo) &&
        Array.isArray(stored.redo),
      );
      undoStack.current = canRestore ? stored!.undo.slice(-EDITOR_HISTORY_LIMIT) : [];
      redoStack.current = canRestore ? stored!.redo.slice(-EDITOR_HISTORY_LIMIT) : [];
      currentHistory.current = baseline;
      setHistoryAvailability({
        canUndo: undoStack.current.length > 0,
        canRedo: redoStack.current.length > 0,
      });
      setHistoryLoaded(true);
      if (!canRestore) persistHistory();
    });
    return () => { cancelled = true; };
  }, [persistHistory, resume.id]);

  useEffect(() => {
    if (!preferencesLoaded || !historyLoaded) return;
    if (applyingHistory.current) {
      applyingHistory.current = false;
      currentHistory.current = { value: historySnapshot, key: historyKey };
      persistHistory();
      return;
    }
    const current = currentHistory.current;
    if (!current) {
      currentHistory.current = { value: historySnapshot, key: historyKey };
      persistHistory();
      return;
    }
    if (current.key === historyKey) return;
    undoStack.current = [
      ...undoStack.current.slice(-(EDITOR_HISTORY_LIMIT - 1)),
      structuredClone(current.value),
    ];
    redoStack.current = [];
    currentHistory.current = { value: historySnapshot, key: historyKey };
    setHistoryAvailability({ canUndo: true, canRedo: false });
    persistHistory();
  }, [historyKey, historyLoaded, historySnapshot, persistHistory, preferencesLoaded]);

  const restoreHistory = (snapshot: EditorHistorySnapshot) => {
    const restoredPagePadding = snapshot.pagePadding ?? 48;
    const restoredHorizontalMargin = snapshot.pagePaddingHorizontal ?? restoredPagePadding;
    const restoredVerticalMargin = snapshot.pagePaddingVertical ?? restoredPagePadding;
    applyingHistory.current = true;
    resumeVaultRef.current = structuredClone(snapshot.resumeVault);
    setResumeVault(snapshot.resumeVault);
    setCompany(snapshot.company);
    setRole(snapshot.role);
    setJd(snapshot.jd);
    setOrder(snapshot.order);
    setHidden(snapshot.hidden);
    setRoleOrder(snapshot.roleOrder);
    setProjectOrder(snapshot.projectOrder);
    setBulletOrder(snapshot.bulletOrder);
    setEducationOrder(snapshot.educationOrder);
    setCustomBlocks(snapshot.customBlocks);
    setHiddenContentItems(snapshot.hiddenContentItems);
    setSectionTitles(snapshot.sectionTitles);
    setPrimaryFont(snapshot.primaryFont);
    setSecondaryFont(snapshot.secondaryFont);
    setBaseFontSize(snapshot.baseFontSize);
    setPageLetterSpacing(snapshot.pageLetterSpacing);
    setDisplayLetterSpacing(snapshot.displayLetterSpacing);
    setTextColor(snapshot.textColor);
    setBackground(snapshot.background);
    setBand(snapshot.band);
    setBandColor(snapshot.bandColor);
    setSectionGap(snapshot.sectionGap);
    setPagePaddingHorizontal(restoredHorizontalMargin);
    setPagePaddingVertical(restoredVerticalMargin);
    setPageSize(snapshot.pageSize);
    setTemplates(snapshot.templates);
    setBlocks(snapshot.blocks);
    setTextValues({});
    const activeTemplates = withActiveTemplatePresentation(snapshot.templates, {
      font: snapshot.primaryFont,
      primaryFont: snapshot.primaryFont,
      secondaryFont: snapshot.secondaryFont,
      baseFontSize: snapshot.baseFontSize,
      letterSpacing: snapshot.pageLetterSpacing,
      displayLetterSpacing: snapshot.displayLetterSpacing,
      textColor: snapshot.textColor || undefined,
      background: snapshot.background,
      band: snapshot.band,
      bandColor: snapshot.bandColor,
      sectionGap: snapshot.sectionGap,
      ...pageMarginStyle(restoredHorizontalMargin, restoredVerticalMargin),
      pageSize: snapshot.pageSize,
    }, snapshot.blocks);
    const fd = new FormData();
    fd.set("id", resume.id);
    fd.set("target_company", snapshot.company);
    fd.set("target_role", snapshot.role);
    fd.set("target_jd", snapshot.jd);
    fd.set("behavior", behavior);
    fd.set("sections", JSON.stringify({
      order: snapshot.order,
      orderVersion: SECTION_ORDER_VERSION,
      hidden: snapshot.hidden,
      roleOrder: snapshot.roleOrder,
      projectOrder: snapshot.projectOrder,
      bulletOrder: snapshot.bulletOrder,
      educationOrder: snapshot.educationOrder,
      customBlocks: snapshot.customBlocks,
      hiddenContentItems: snapshot.hiddenContentItems,
      sectionTitles: snapshot.sectionTitles,
    }));
    fd.set("style", JSON.stringify({
      font: snapshot.primaryFont,
      primaryFont: snapshot.primaryFont,
      secondaryFont: snapshot.secondaryFont,
      baseFontSize: snapshot.baseFontSize,
      letterSpacing: snapshot.pageLetterSpacing,
      displayLetterSpacing: snapshot.displayLetterSpacing,
      textColor: snapshot.textColor || undefined,
      background: snapshot.background,
      band: snapshot.band,
      bandColor: snapshot.bandColor,
      sectionGap: snapshot.sectionGap,
      ...pageMarginStyle(restoredHorizontalMargin, restoredVerticalMargin),
      pageSize: snapshot.pageSize,
    }));
    fd.set("templates", JSON.stringify(activeTemplates));
    fd.set("blocks", JSON.stringify(snapshot.blocks));
    fd.set("master_snapshot", JSON.stringify(snapshot.resumeVault));
    startTransition(() => { void updateResume(fd); });
  };

  const undo = () => {
    const previous = undoStack.current.pop();
    const current = currentHistory.current;
    if (!previous || !current) return;
    redoStack.current = [
      ...redoStack.current.slice(-(EDITOR_HISTORY_LIMIT - 1)),
      structuredClone(current.value),
    ];
    currentHistory.current = { value: previous, key: JSON.stringify(previous) };
    restoreHistory(previous);
    setHistoryAvailability({ canUndo: undoStack.current.length > 0, canRedo: true });
    persistHistory();
  };

  const redo = () => {
    const next = redoStack.current.pop();
    const current = currentHistory.current;
    if (!next || !current) return;
    undoStack.current = [
      ...undoStack.current.slice(-(EDITOR_HISTORY_LIMIT - 1)),
      structuredClone(current.value),
    ];
    currentHistory.current = { value: next, key: JSON.stringify(next) };
    restoreHistory(next);
    setHistoryAvailability({ canUndo: true, canRedo: redoStack.current.length > 0 });
    persistHistory();
  };

  const saveResumeVault = (change: (current: Vault) => Vault) => {
    const next = change(structuredClone(resumeVaultRef.current));
    resumeVaultRef.current = next;
    setResumeVault(next);
    const fd = new FormData();
    fd.set("id", resume.id);
    fd.set("master_snapshot", JSON.stringify(next));
    startTransition(() => { void updateResume(fd); });
  };

  useEffect(() => {
    const syncKeyboardModifierDown = (event: KeyboardEvent) => {
      setModifierToolActive(event.metaKey || event.ctrlKey);
    };
    const syncKeyboardModifierUp = (event: KeyboardEvent) => {
      if (event.key === "Meta") {
        setModifierToolActive(event.ctrlKey);
        return;
      }
      if (event.key === "Control") {
        setModifierToolActive(event.metaKey);
        return;
      }
      setModifierToolActive(event.metaKey || event.ctrlKey);
    };
    const syncPointerModifier = (event: PointerEvent) => {
      setModifierToolActive(event.metaKey || event.ctrlKey);
    };
    const reset = () => setModifierToolActive(false);
    window.addEventListener("keydown", syncKeyboardModifierDown);
    window.addEventListener("keyup", syncKeyboardModifierUp);
    window.addEventListener("pointerdown", syncPointerModifier, true);
    window.addEventListener("pointerup", syncPointerModifier, true);
    window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      window.removeEventListener("keydown", syncKeyboardModifierDown);
      window.removeEventListener("keyup", syncKeyboardModifierUp);
      window.removeEventListener("pointerdown", syncPointerModifier, true);
      window.removeEventListener("pointerup", syncPointerModifier, true);
      window.removeEventListener("blur", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }, []);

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
    setResumeOrder(readStored<string[] | null>(resumeOrderKey(profileId), null));
    setPreferencesLoaded(true);
  }, [vault.profile.id]);

  useEffect(() => {
    if (!preferencesLoaded) return;
    writeStored(resumeOrderKey(vault.profile.id), resumeOrder);
  }, [preferencesLoaded, resumeOrder, vault.profile.id]);

  const doc = useMemo(
    () =>
      compose(resumeVault, {
        behavior,
        company,
        role,
        jd,
        sections: { order, orderVersion: SECTION_ORDER_VERSION, hidden, roleOrder, projectOrder, bulletOrder, educationOrder, customBlocks, hiddenContentItems, sectionTitles },
        style: { font: primaryFont, primaryFont, secondaryFont, baseFontSize, letterSpacing: pageLetterSpacing, displayLetterSpacing, textColor: textColor || undefined, background, band, bandColor, sectionGap, ...pageMarginStyle(pagePaddingHorizontal, pagePaddingVertical), pageSize },
      }),
    [
      resumeVault, behavior, company, role, jd,
      order, hidden, roleOrder, projectOrder, bulletOrder, educationOrder, customBlocks, hiddenContentItems, sectionTitles, primaryFont, secondaryFont, baseFontSize, pageLetterSpacing, displayLetterSpacing, textColor, background, band, bandColor, sectionGap, pagePaddingHorizontal, pagePaddingVertical, pageSize,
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
      ? { font: primaryFont, primaryFont, secondaryFont, baseFontSize, letterSpacing: pageLetterSpacing, displayLetterSpacing, textColor: textColor || undefined, background, band, bandColor, sectionGap, ...pageMarginStyle(pagePaddingHorizontal, pagePaddingVertical), pageSize }
      : item.style;
    const itemTemplates = item.id === resume.id ? templates : (item.templates ?? DEFAULT_TEMPLATES);
    const itemDoc = item.id === resume.id ? doc : compose(item.master_snapshot ?? vault, {
      behavior: item.behavior,
      company: item.target_company,
      role: item.target_role,
      jd: item.target_jd,
      sections: item.sections,
      style: itemStyle,
    });
    return { id: item.id, title: resumeLabel(item), doc: itemDoc, templates: itemTemplates };
  }), [orderedResumes, resume.id, doc, vault, templates, primaryFont, secondaryFont, baseFontSize, pageLetterSpacing, displayLetterSpacing, textColor, background, band, bandColor, sectionGap, pagePaddingHorizontal, pagePaddingVertical, pageSize]);

  const target = useMemo(() => parseTarget(company, role, jd), [company, role, jd]);

  const ranked = useMemo(
    () =>
    resumeVault.achievements
        .map((a) => scoreAchievement(a, behavior, target))
        .sort((x, y) => y.score - x.score),
    [resumeVault.achievements, behavior, target],
  );
  const currentPageStyle = (): DocStyle => ({
    font: primaryFont,
    primaryFont,
    secondaryFont,
    baseFontSize,
    letterSpacing: pageLetterSpacing,
    displayLetterSpacing,
    textColor: textColor || undefined,
    background,
    band,
    bandColor,
    sectionGap,
    ...pageMarginStyle(pagePaddingHorizontal, pagePaddingVertical),
    pageSize,
  });

  const applyPageStyle = (style: DocStyle) => {
    setPrimaryFont(currentTemplateFont(templates.doc, style.primaryFont ?? style.font));
    setSecondaryFont(currentTemplateFont(templates.doc, style.secondaryFont ?? style.font));
    setBaseFontSize(style.baseFontSize ?? DOCUMENT_BASE_FONT_SIZE);
    setPageLetterSpacing(style.letterSpacing ?? 0);
    setDisplayLetterSpacing(style.displayLetterSpacing ?? 0);
    setTextColor(style.textColor ?? "");
    setBackground(style.background);
    setBand(style.band ?? "none");
    setBandColor(style.bandColor ?? "#0d111b");
    setSectionGap(style.sectionGap ?? 12);
    const fallbackPagePadding = style.pagePadding ?? 48;
    setPagePaddingHorizontal(style.pagePaddingHorizontal ?? fallbackPagePadding);
    setPagePaddingVertical(style.pagePaddingVertical ?? fallbackPagePadding);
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
    const defaults = templatePageDefaults({ doc: nextId, sections: {} });
    const savedPage = next?.page;
    // Base size belongs to this resume, not to the template being previewed.
    // This also normalizes historical template customizations that saved an
    // old per-template value. Axis-specific margins fall back to the template
    // defaults so legacy customizations keep the exact original page frame.
    applyPageStyle({
      ...defaults,
      ...savedPage,
      primaryFont: currentTemplateFont(nextId, savedPage?.primaryFont ?? defaults.primaryFont ?? defaults.font),
      secondaryFont: currentTemplateFont(nextId, savedPage?.secondaryFont ?? defaults.secondaryFont ?? defaults.font),
      pagePaddingHorizontal:
        savedPage?.pagePaddingHorizontal ?? defaults.pagePaddingHorizontal ?? savedPage?.pagePadding ?? defaults.pagePadding,
      pagePaddingVertical:
        savedPage?.pagePaddingVertical ?? defaults.pagePaddingVertical ?? savedPage?.pagePadding ?? defaults.pagePadding,
      baseFontSize,
    });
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
        orderVersion: resume.sections?.orderVersion,
        hidden: resume.sections?.hidden ?? [],
        roleOrder: resume.sections?.roleOrder ?? [],
        projectOrder: resume.sections?.projectOrder ?? [],
        bulletOrder: resume.sections?.bulletOrder ?? [],
        educationOrder: resume.sections?.educationOrder ?? [],
        customBlocks: resume.sections?.customBlocks ?? [],
        hiddenContentItems: resume.sections?.hiddenContentItems ?? [],
        sectionTitles: resume.sections?.sectionTitles ?? {},
      },
      resume.style ?? {},
      resume.templates ?? {}, resume.blocks ?? {},
    ]),
  );

  useEffect(() => {
    const activeTemplates = withActiveTemplatePresentation(templates, {
      font: primaryFont,
      primaryFont,
      secondaryFont,
      baseFontSize,
      letterSpacing: pageLetterSpacing,
      displayLetterSpacing,
      textColor: textColor || undefined,
      background,
      band,
      bandColor,
      sectionGap,
      ...pageMarginStyle(pagePaddingHorizontal, pagePaddingVertical),
      pageSize,
    }, blocks);
    const next = JSON.stringify([
      company, role, jd, behavior,
      { order, orderVersion: SECTION_ORDER_VERSION, hidden, roleOrder, projectOrder, bulletOrder, educationOrder, customBlocks, hiddenContentItems, sectionTitles },
      { font: primaryFont, primaryFont, secondaryFont, baseFontSize, letterSpacing: pageLetterSpacing, displayLetterSpacing, textColor: textColor || undefined, background, band, bandColor, sectionGap, ...pageMarginStyle(pagePaddingHorizontal, pagePaddingVertical), pageSize },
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
      fd.set("sections", JSON.stringify({ order, orderVersion: SECTION_ORDER_VERSION, hidden, roleOrder, projectOrder, bulletOrder, educationOrder, customBlocks, hiddenContentItems, sectionTitles }));
      fd.set("style", JSON.stringify({ font: primaryFont, primaryFont, secondaryFont, baseFontSize, letterSpacing: pageLetterSpacing, displayLetterSpacing, textColor: textColor || undefined, background, band, bandColor, sectionGap, ...pageMarginStyle(pagePaddingHorizontal, pagePaddingVertical), pageSize }));
      fd.set("templates", JSON.stringify(activeTemplates));
      fd.set("blocks", JSON.stringify(blocks));
      startTransition(() => {
        void updateResume(fd);
      });
    }, 700);
    return () => clearTimeout(t);
  }, [
    company, role, jd, behavior, order, hidden, roleOrder, projectOrder, bulletOrder, educationOrder, customBlocks, hiddenContentItems, sectionTitles,
    primaryFont, secondaryFont, baseFontSize, pageLetterSpacing, displayLetterSpacing, textColor, background, band, bandColor, sectionGap, pagePaddingHorizontal, pagePaddingVertical, pageSize, templates, blocks, resume.id,
  ]);

  /* --- section order, shared by the tree and the canvas --- */
  const sectionOrder = useMemo(() => {
    const available = BEHAVIORS[behavior].layout.order;
    return [
      ...order.filter((k) => available.includes(k)),
      ...available.filter((k) => !order.includes(k)),
    ];
  }, [order, behavior]);
  const visibleOrder = useMemo(
    () => sectionOrder.filter((key) => !hidden.includes(key)),
    [sectionOrder, hidden],
  );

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
    saveResumeVault((current) => ({ ...current, profile: { ...current.profile, [field]: value } }));
  };

  const saveResumeText = (id: string, value: string) => {
    setTextValues((current) => ({ ...current, [id]: value }));
    const [kind, recordId, field] = id.split(":");
    if (!kind || !recordId || !field) return;
    const datePatch = field === "dates" ? (() => {
      const [startText, endText = "Present"] = value.split(/\s+[—–-]\s+/);
      const parse = (part: string) => {
        if (!part || /^(present|current)$/i.test(part.trim())) return null;
        const date = new Date(`${part.trim()} 1`);
        if (Number.isNaN(date.getTime())) return undefined;
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-01`;
      };
      const start_date = parse(startText);
      const end_date = parse(endText);
      return start_date === undefined || end_date === undefined ? null : { start_date, end_date };
    })() : null;
    if (field === "dates" && !datePatch) return;
    saveResumeVault((current) => {
      if (kind === "role") return {
        ...current,
        roles: current.roles.map((item) => item.id === recordId ? {
          ...item,
          ...(datePatch ? { ...datePatch, start_date: datePatch.start_date ?? item.start_date } : { [field]: value }),
        } : item),
      };
      if (kind === "project") return {
        ...current,
        projects: current.projects.map((item) => item.id === recordId ? { ...item, ...(datePatch ?? { [field]: value }) } : item),
      };
      if (kind === "education") return {
        ...current,
        education: current.education.map((item) => item.id === recordId ? { ...item, ...(datePatch ?? { [field]: value }) } : item),
      };
      if (kind === "achievement") return {
        ...current,
        achievements: current.achievements.map((item) => item.id === recordId ? { ...item, [field]: value } : item),
      };
      if (kind === "skillName") {
        const name = decodeURIComponent(recordId);
        return { ...current, skills: current.skills.map((item) => item.name === name ? { ...item, name: value } : item) };
      }
      return current;
    });
  };

  const canvas: CanvasApi = {
    selected: canvasSelection ? toBlockId(canvasSelection) : null,
    selectedIds: canvasSelectionIds,
    textSelection,
    onSelect: (id) => {
      if (id !== textSelection?.id) setTextSelection(null);
      const s = fromBlockId(id);
      setCanvasSelectionIds(id ? [id] : []);
      setCanvasSelection(s);
      setSelection(s);
      if (id) setContentSelectionPulse((current) => current + 1);
    },
    onToggleSelect: (id) => {
      setTextSelection(null);
      setCanvasSelectionIds((current) => {
        const next = current.includes(id)
          ? current.filter((item) => item !== id)
          : [...current, id];
        const primary = current.includes(id) ? next.at(-1) ?? null : id;
        const selection = fromBlockId(primary);
        setCanvasSelection(selection);
        setSelection(selection);
        if (primary) setContentSelectionPulse((value) => value + 1);
        return next;
      });
    },
    onTextSelection: (next) => setTextSelection((current) =>
      current?.id === next?.id &&
      current?.start === next?.start &&
      current?.end === next?.end &&
      current?.textLength === next?.textLength
        ? current
        : next),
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
        moveNested(id.slice(10), dir, educationOrder, doc.education.map((item) => item.id), setEducationOrder);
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
        moveTo(
          sourceId.slice(10), targetId.slice(10), after,
          educationOrder, doc.education.map((item) => item.id), setEducationOrder,
        );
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
      saveResumeVault((current) => ({ ...current, profile: { ...current.profile, [field]: value } }));
    },
    onEditLinkLabel: (id, value) => {
      setTextValues((current) => ({ ...current, [`profileLink:${id}`]: value }));
      saveResumeVault((current) => ({
        ...current,
        links: current.links.map((link) => link.id === id ? { ...link, label: value } : link),
      }));
    },
    onEditText: saveResumeText,
    onDuplicate: (sourceId, targetId) => {
      if (sourceId.startsWith("custom:")) {
        const source = customBlocks.find((block) => `custom:${block.id}` === sourceId);
        if (source) {
          const copyId = crypto.randomUUID();
          setCustomBlocks((current) => {
            const targetIndex = current.findIndex((block) => `custom:${block.id}` === targetId);
            const next = [...current];
            next.splice(targetIndex < 0 ? next.length : targetIndex + 1, 0, {
              ...source,
              id: copyId,
              title: `${source.title || "Custom section"} copy`,
              afterId: targetId,
            });
            return next;
          });
          canvas.onSelect(`custom:${copyId}`);
        }
        return;
      }

      const source = fromBlockId(sourceId);
      const target = fromBlockId(targetId);
      if (!source || !target || source.kind !== target.kind || !("id" in source) || !("id" in target)) return;

      const copyId = crypto.randomUUID();
      if (source.kind === "role" || source.kind === "project" || source.kind === "education") {
        const kind = source.kind;
        saveResumeVault((current) => {
          if (kind === "role") {
            const record = current.roles.find((item) => item.id === source.id);
            const anchor = current.roles.find((item) => item.id === target.id);
            if (!record || !anchor) return current;
            const achievements = current.achievements
              .filter((item) => item.role_id === source.id && !item.project_id)
              .map((item, index) => ({ ...item, id: crypto.randomUUID(), role_id: copyId, sort_index: anchor.sort_index + index + 1 }));
            return {
              ...current,
              roles: [...current.roles, { ...record, id: copyId, company: `${record.company} copy`, sort_index: anchor.sort_index + 1 }],
              achievements: [...current.achievements, ...achievements],
            };
          }
          if (kind === "project") {
            const record = current.projects.find((item) => item.id === source.id);
            const anchor = current.projects.find((item) => item.id === target.id);
            if (!record || !anchor) return current;
            const achievements = current.achievements
              .filter((item) => item.project_id === source.id)
              .map((item, index) => ({ ...item, id: crypto.randomUUID(), project_id: copyId, sort_index: anchor.sort_index + index + 1 }));
            return {
              ...current,
              projects: [...current.projects, { ...record, id: copyId, name: `${record.name} copy`, sort_index: anchor.sort_index + 1 }],
              achievements: [...current.achievements, ...achievements],
            };
          }
          const record = current.education.find((item) => item.id === source.id);
          const anchor = current.education.find((item) => item.id === target.id);
          return record && anchor
            ? { ...current, education: [...current.education, { ...record, id: copyId, school: `${record.school} copy`, sort_index: anchor.sort_index + 1 }] }
            : current;
        });
        const updateOrder = (current: string[], visible: string[]) => {
          const ordered = [...current, ...visible.filter((id) => !current.includes(id))];
          const targetIndex = ordered.indexOf(target.id);
          ordered.splice(targetIndex < 0 ? ordered.length : targetIndex + 1, 0, copyId);
          return ordered;
        };
        if (kind === "role") setRoleOrder((current) => updateOrder(current, doc.roles.map((item) => item.id)));
        if (kind === "project") setProjectOrder((current) => updateOrder(current, doc.projects.map((item) => item.id)));
        if (kind === "education") setEducationOrder((current) => updateOrder(current, doc.education.map((item) => item.id)));
        canvas.onSelect(`${kind}:${copyId}`);
        return;
      }

      if (source.kind === "point") {
        const currentSource = resumeVaultRef.current.achievements.find((item) => item.id === source.id);
        const currentTarget = resumeVaultRef.current.achievements.find((item) => item.id === target.id);
        if (!currentSource || !currentTarget || currentSource.role_id !== currentTarget.role_id || currentSource.project_id !== currentTarget.project_id) return;
        saveResumeVault((current) => {
          const record = current.achievements.find((item) => item.id === source.id);
          const anchor = current.achievements.find((item) => item.id === target.id);
          if (!record || !anchor || record.role_id !== anchor.role_id || record.project_id !== anchor.project_id) return current;
          return { ...current, achievements: [...current.achievements, { ...record, id: copyId, headline: `${record.headline} copy`, sort_index: anchor.sort_index + 1 }] };
        });
        setBulletOrder((current) => {
          const visible = [...doc.roles, ...doc.projects].flatMap((item) => item.bullets.map((bullet) => bullet.id));
          const ordered = [...current, ...visible.filter((id) => !current.includes(id))];
          const targetIndex = ordered.indexOf(target.id);
          ordered.splice(targetIndex < 0 ? ordered.length : targetIndex + 1, 0, copyId);
          return ordered;
        });
        canvas.onSelect(`point:${copyId}`);
        return;
      }

      if (source.kind === "skillGroup") {
        const groupTitle = decodeURIComponent(source.id);
        const group = doc.skills.find((item) => item.group === groupTitle);
        if (!group) return;
        const copyGroupId = crypto.randomUUID();
        saveResumeVault((current) => {
          const names = new Set(current.skills.map((item) => item.name));
          const copiedSkills = current.skills
            .filter((item) => group.items.includes(item.name))
            .map((item, index) => {
              let name = `${item.name} copy`;
              let suffix = 2;
              while (names.has(name)) name = `${item.name} copy ${suffix++}`;
              names.add(name);
              return { ...item, id: crypto.randomUUID(), name, group_id: copyGroupId, sort_index: (item.sort_index ?? 0) + index + 1 };
            });
          if (!copiedSkills.length) return current;
          return {
            ...current,
            profile: {
              ...current.profile,
              extras: {
                ...current.profile.extras,
                skillGroups: [...current.profile.extras.skillGroups, { id: copyGroupId, title: `${groupTitle} copy` }],
              },
            },
            skills: [...current.skills, ...copiedSkills],
          };
        });
        canvas.onSelect(`skillGroup:${encodeURIComponent(`${groupTitle} copy`)}`);
      }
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
  const sectionLabel = (key: SectionKey) => sectionTitles[key]?.trim() || SECTION_TITLES[key];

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
    ...sectionOrder.map((key): ContentNode => {
      const base: ContentNode = {
        key,
        title: sectionLabel(key),
        selection: { kind: "section", key: key as SectionKey },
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

  const duplicateResumeRecord = (kind: "role" | "project" | "education", id: string) => {
    const copyId = crypto.randomUUID();
    saveResumeVault((current) => {
      if (kind === "role") {
        const source = current.roles.find((item) => item.id === id);
        if (!source) return current;
        const descriptions = current.achievements
          .filter((item) => item.role_id === id && !item.project_id)
          .map((item, index) => ({ ...item, id: crypto.randomUUID(), role_id: copyId, project_id: null, sort_index: source.sort_index + index + 1 }));
        return { ...current, roles: [...current.roles, { ...source, id: copyId, company: `${source.company} copy`, sort_index: source.sort_index + 1 }], achievements: [...current.achievements, ...descriptions] };
      }
      if (kind === "project") {
        const source = current.projects.find((item) => item.id === id);
        if (!source) return current;
        const descriptions = current.achievements
          .filter((item) => item.project_id === id)
          .map((item, index) => ({ ...item, id: crypto.randomUUID(), project_id: copyId, sort_index: source.sort_index + index + 1 }));
        return { ...current, projects: [...current.projects, { ...source, id: copyId, name: `${source.name} copy`, sort_index: source.sort_index + 1 }], achievements: [...current.achievements, ...descriptions] };
      }
      const source = current.education.find((item) => item.id === id);
      return source ? { ...current, education: [...current.education, { ...source, id: copyId, school: `${source.school} copy`, sort_index: source.sort_index + 1 }] } : current;
    });
    if (kind === "role") setRoleOrder((current) => { const ordered = [...current, ...doc.roles.map((item) => item.id).filter((item) => !current.includes(item))]; const index = ordered.indexOf(id); ordered.splice(index < 0 ? ordered.length : index + 1, 0, copyId); return ordered; });
    if (kind === "project") setProjectOrder((current) => { const ordered = [...current, ...doc.projects.map((item) => item.id).filter((item) => !current.includes(item))]; const index = ordered.indexOf(id); ordered.splice(index < 0 ? ordered.length : index + 1, 0, copyId); return ordered; });
    if (kind === "education") setEducationOrder((current) => { const ordered = [...current, ...doc.education.map((item) => item.id).filter((item) => !current.includes(item))]; const index = ordered.indexOf(id); ordered.splice(index < 0 ? ordered.length : index + 1, 0, copyId); return ordered; });
  };

  const deleteResumeRecord = (kind: "role" | "project" | "education", id: string) => {
    saveResumeVault((current) => kind === "role"
      ? { ...current, roles: current.roles.filter((item) => item.id !== id) }
      : kind === "project"
        ? { ...current, projects: current.projects.filter((item) => item.id !== id) }
        : { ...current, education: current.education.filter((item) => item.id !== id) });
    canvas.onSelect(null);
  };

  const addResumeRecord = (kind: "role" | "project" | "education" | "achievement", parent?: { kind: "role" | "project"; id: string }) => {
    const id = crypto.randomUUID();
    saveResumeVault((current) => {
      if (kind === "role") return {
        ...current,
        roles: [...current.roles, { id, profile_id: current.profile.id, company: "New company", title: "New role", location: "", employment_type: "", start_date: new Date().toISOString().slice(0, 7) + "-01", end_date: null, summary: "", team_size: null, reports: null, sort_index: (Math.max(0, ...current.roles.map((item) => item.sort_index)) + 1000) }],
      };
      if (kind === "project") return {
        ...current,
        projects: [...current.projects, { id, profile_id: current.profile.id, role_id: null, name: "New project", kind: "product", your_role: "", url: "", summary: "", start_date: null, end_date: null, sort_index: (Math.max(0, ...current.projects.map((item) => item.sort_index)) + 1000) }],
      };
      if (kind === "education") return {
        ...current,
        education: [...current.education, { id, profile_id: current.profile.id, school: "New school", degree: "", field: "", start_date: null, end_date: null, notes: "", sort_index: (Math.max(0, ...current.education.map((item) => item.sort_index)) + 1000) }],
      };
      return {
        ...current,
        achievements: [...current.achievements, { id, profile_id: current.profile.id, role_id: parent?.kind === "role" ? parent.id : null, project_id: parent?.kind === "project" ? parent.id : null, headline: "New description", detail: "", ownership: "contributed", team_size: null, metric_label: null, metric_value: null, metric_unit: null, metric_direction: null, metric_baseline: null, users_affected: null, timeframe: null, tags: [], skills: [], occurred_on: null, sort_index: Math.max(0, ...current.achievements.map((item) => item.sort_index)) + 1000 }],
      };
    });
  };

  const addCustomSection = () => {
    const id = crypto.randomUUID();
    setCustomBlocks((current) => [...current, { id, kind: "text", title: "New section", text: "", afterId: "education" }]);
  };

  const moveCustomSection = (id: string, direction: -1 | 1) => setCustomBlocks((current) => {
    const index = current.findIndex((item) => item.id === id);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= current.length) return current;
    const reordered = [...current];
    [reordered[index], reordered[next]] = [reordered[next], reordered[index]];
    return reordered;
  });

  const duplicateCustomSection = (id: string) => setCustomBlocks((current) => {
    const index = current.findIndex((item) => item.id === id);
    if (index < 0) return current;
    const copy = { ...current[index], id: crypto.randomUUID(), title: `${current[index].title || "Custom section"} copy` };
    const next = [...current];
    next.splice(index + 1, 0, copy);
    return next;
  });

  const duplicateResumeAchievement = (id: string) => saveResumeVault((current) => {
    const source = current.achievements.find((item) => item.id === id);
    return source ? { ...current, achievements: [...current.achievements, { ...source, id: crypto.randomUUID(), headline: `${source.headline} copy`, sort_index: source.sort_index + 1 }] } : current;
  });

  const deleteResumeAchievement = (id: string) => saveResumeVault((current) => ({
    ...current,
    achievements: current.achievements.filter((item) => item.id !== id),
  }));

  const addResumeLink = () => saveResumeVault((current) => ({
    ...current,
    links: [...current.links, { id: crypto.randomUUID(), profile_id: current.profile.id, kind: "other", label: "New link", url: "", sort_index: Math.max(0, ...current.links.map((item) => item.sort_index)) + 1000 }],
  }));

  const deleteResumeLink = (id: string) => {
    saveResumeVault((current) => ({
      ...current,
      links: current.links.filter((item) => item.id !== id),
    }));
    setHiddenContentItems((current) => current.filter((item) => item !== `link:${id}`));
    canvas.onSelect(null);
  };

  const moveResumeLink = (sourceId: string, targetId: string, after: boolean) => saveResumeVault((current) => {
    const ordered = [...current.links].sort((a, b) => a.sort_index - b.sort_index);
    const sourceIndex = ordered.findIndex((item) => item.id === sourceId);
    const targetIndex = ordered.findIndex((item) => item.id === targetId);
    if (sourceIndex < 0 || targetIndex < 0 || sourceId === targetId) return current;
    const [source] = ordered.splice(sourceIndex, 1);
    ordered.splice(ordered.findIndex((item) => item.id === targetId) + (after ? 1 : 0), 0, source);
    return { ...current, links: ordered.map((item, index) => ({ ...item, sort_index: (index + 1) * 1000 })) };
  });

  const moveResumeSkill = (sourceName: string, targetName: string, after: boolean) => saveResumeVault((current) => {
    const ordered = [...current.skills].sort((a, b) => (a.sort_index ?? 0) - (b.sort_index ?? 0));
    const sourceIndex = ordered.findIndex((item) => item.name === sourceName);
    const targetIndex = ordered.findIndex((item) => item.name === targetName);
    if (sourceIndex < 0 || targetIndex < 0 || sourceName === targetName) return current;
    const [source] = ordered.splice(sourceIndex, 1);
    ordered.splice(ordered.findIndex((item) => item.name === targetName) + (after ? 1 : 0), 0, source);
    return { ...current, skills: ordered.map((item, index) => ({ ...item, sort_index: (index + 1) * 1000 })) };
  });

  const moveResumeLinkBy = (id: string, direction: -1 | 1) => {
    const ordered = [...resumeVault.links].sort((a, b) => a.sort_index - b.sort_index);
    const index = ordered.findIndex((item) => item.id === id);
    const target = ordered[index + direction];
    if (target) moveResumeLink(id, target.id, direction > 0);
  };

  const moveResumeSkillBy = (name: string, direction: -1 | 1) => {
    const ordered = [...resumeVault.skills].sort((a, b) => (a.sort_index ?? 0) - (b.sort_index ?? 0));
    const index = ordered.findIndex((item) => item.name === name);
    const target = ordered[index + direction];
    if (target) moveResumeSkill(name, target.name, direction > 0);
  };

  const addResumeSkill = () => saveResumeVault((current) => ({
    ...current,
    skills: [...current.skills, { id: crypto.randomUUID(), profile_id: current.profile.id, name: "New skill", category: "tool", years: null, is_core: false, group_id: null, sort_index: Math.max(0, ...current.skills.map((item) => item.sort_index ?? 0)) + 1000 }],
  }));

  const hiddenItemSet = new Set(hiddenContentItems);
  const orderByIds = <T extends { id: string; sort_index: number }>(items: T[], preferred: string[]) => [...items].sort((a, b) => {
    const ai = preferred.indexOf(a.id);
    const bi = preferred.indexOf(b.id);
    if (ai !== -1 || bi !== -1) return ai === -1 ? 1 : bi === -1 ? -1 : ai - bi;
    return a.sort_index - b.sort_index;
  });
  const visibleRoleIds = new Set(doc.roles.map((item) => item.id));
  const visibleProjectIds = new Set(doc.projects.map((item) => item.id));
  const visibleEducationIds = new Set(doc.education.map((item) => item.id));
  // Before a manual order exists, follow the composed canvas order. This
  // prevents the Content panel from independently falling back to profile
  // sort indexes and showing a different sequence.
  const effectiveRoleOrder = roleOrder.length ? roleOrder : doc.roles.map((item) => item.id);
  const effectiveProjectOrder = projectOrder.length ? projectOrder : doc.projects.map((item) => item.id);
  const effectiveEducationOrder = educationOrder.length ? educationOrder : doc.education.map((item) => item.id);
  const panelRoles = orderByIds(resumeVault.roles.filter((item) => visibleRoleIds.has(item.id) || hiddenItemSet.has(`role:${item.id}`)), effectiveRoleOrder);
  const panelProjects = orderByIds(resumeVault.projects.filter((item) => visibleProjectIds.has(item.id) || hiddenItemSet.has(`project:${item.id}`)), effectiveProjectOrder);
  const panelEducation = orderByIds(resumeVault.education.filter((item) => visibleEducationIds.has(item.id) || hiddenItemSet.has(`education:${item.id}`)), effectiveEducationOrder);
  const visibleSkillNames = new Set(doc.skills.flatMap((group) => group.items));
  const hiddenSkills = [...resumeVault.skills]
    .filter((item) => !visibleSkillNames.has(item.name) && hiddenItemSet.has(`skill:${item.name}`))
    .sort((a, b) => (a.sort_index ?? 0) - (b.sort_index ?? 0));
  const panelDescriptions = (kind: "role" | "project", id: string) => {
    const composed = kind === "role" ? doc.roles.find((item) => item.id === id) : doc.projects.find((item) => item.id === id);
    const visibleIds = new Set(composed?.bullets.map((item) => item.id) ?? []);
    const composedOrder = composed?.bullets.map((item) => item.id) ?? [];
    const effectiveOrder = bulletOrder.length ? bulletOrder : composedOrder;
    const parentHidden = hiddenItemSet.has(`${kind}:${id}`);
    return [...resumeVault.achievements]
      .filter((item) => kind === "role" ? item.role_id === id && !item.project_id : item.project_id === id)
      .filter((item) => parentHidden || visibleIds.has(item.id) || hiddenItemSet.has(`achievement:${item.id}:headline`))
      .sort((a, b) => {
        const ai = effectiveOrder.indexOf(a.id);
        const bi = effectiveOrder.indexOf(b.id);
        if (ai !== -1 || bi !== -1) return ai === -1 ? 1 : bi === -1 ? -1 : ai - bi;
        return a.sort_index - b.sort_index;
      });
  };

  const contentEditorSections: ContentEditorSection[] = [
    {
      key: "profile",
      title: "Profile",
      addLabel: "Add link",
      onAdd: addResumeLink,
      fields: [
        { id: "name", label: "Name", value: resumeVault.profile.full_name, selection: { kind: "text", id: "name" }, onSave: (value) => saveProfileField("full_name", value) },
        { id: "headline", label: "Headline", value: resumeVault.profile.headline, selection: { kind: "text", id: "headline" }, onSave: (value) => saveProfileField("headline", value) },
        { id: "location", label: "Location", value: resumeVault.profile.location, selection: { kind: "profileContact", id: "location" }, onSave: (value) => saveResumeVault((current) => ({ ...current, profile: { ...current.profile, location: value } })) },
        { id: "email", label: "Email", value: resumeVault.profile.email, selection: { kind: "profileLink", id: "email" }, onSave: (value) => saveResumeVault((current) => ({ ...current, profile: { ...current.profile, email: value } })) },
        { id: "phone", label: "Phone", value: resumeVault.profile.phone, selection: { kind: "profileContact", id: "phone" }, onSave: (value) => saveResumeVault((current) => ({ ...current, profile: { ...current.profile, phone: value } })) },
        { id: "website", label: "Website", value: resumeVault.profile.website, selection: { kind: "profileLink", id: "website" }, onSave: (value) => saveResumeVault((current) => ({ ...current, profile: { ...current.profile, website: value } })) },
        ...[...resumeVault.links].sort((a, b) => a.sort_index - b.sort_index).flatMap((link) => [
          { id: `link:${link.id}:label`, visibilityId: `link:${link.id}`, dragId: `link:${link.id}`, dragTargetId: `link:${link.id}`, dragTitle: link.label || link.url || "Untitled link", dividerBefore: true, label: "Link", value: link.label, canHide: true, selection: { kind: "profileLink" as const, id: link.id }, onSave: (value: string) => saveResumeVault((current) => ({ ...current, links: current.links.map((item) => item.id === link.id ? { ...item, label: value } : item) })), onMove: (direction: -1 | 1) => moveResumeLinkBy(link.id, direction), onMoveTo: (targetId: string, after: boolean) => moveResumeLink(link.id, targetId.slice(5), after), onDelete: () => deleteResumeLink(link.id), deleteLabel: "Delete link" },
          { id: `link:${link.id}:url`, visibilityId: `link:${link.id}`, dragTargetId: `link:${link.id}`, gripSpacer: true, label: "URL", value: link.url, selection: { kind: "profileLink" as const, id: link.id }, onSave: (value: string) => saveResumeVault((current) => ({ ...current, links: current.links.map((item) => item.id === link.id ? { ...item, url: value } : item) })) },
        ]),
      ],
    },
    {
      key: "summary",
      title: sectionLabel("summary"),
      onMove: (direction) => moveSection("summary", direction),
      hidden: hidden.includes("summary"),
      onToggleHidden: () => setHidden((current) => current.includes("summary") ? current.filter((key) => key !== "summary") : [...current, "summary"]),
      onRename: (title) => setSectionTitles((current) => ({ ...current, summary: title })),
      fields: [{ id: "summary", label: "Summary", value: resumeVault.profile.summary, multiline: true, selection: { kind: "text", id: "summary" }, onSave: (value) => saveProfileField("summary", value) }],
    },
    {
      key: "experience",
      title: sectionLabel("experience"),
      onMove: (direction) => moveSection("experience", direction),
      hidden: hidden.includes("experience"),
      onToggleHidden: () => setHidden((current) => current.includes("experience") ? current.filter((key) => key !== "experience") : [...current, "experience"]),
      onRename: (title) => setSectionTitles((current) => ({ ...current, experience: title })),
      addLabel: "Add role",
      onAdd: () => addResumeRecord("role"),
      records: panelRoles.map((role) => ({
        id: `role:${role.id}`,
        title: role.company || "Untitled role",
        selection: { kind: "role" as const, id: role.id },
        canHide: true,
        onDuplicate: () => duplicateResumeRecord("role", role.id),
        onDelete: () => deleteResumeRecord("role", role.id),
        onMove: (direction: -1 | 1) => canvas.onReorder(`role:${role.id}`, direction),
        onMoveTo: (targetId, after) => canvas.onMove(`role:${role.id}`, targetId, after),
        onAdd: () => addResumeRecord("achievement", { kind: "role", id: role.id }),
        addLabel: "Description",
        fields: [
          { id: `role:${role.id}:company`, label: "Company", value: role.company, selection: { kind: "text" as const, id: `role:${role.id}:company` }, onSave: (value: string) => saveResumeText(`role:${role.id}:company`, value) },
          { id: `role:${role.id}:title`, label: "Title", value: role.title, selection: { kind: "text" as const, id: `role:${role.id}:title` }, onSave: (value: string) => saveResumeText(`role:${role.id}:title`, value) },
          { id: `role:${role.id}:location`, label: "Location", value: role.location, selection: { kind: "text" as const, id: `role:${role.id}:location` }, onSave: (value: string) => saveResumeText(`role:${role.id}:location`, value) },
          { id: `role:${role.id}:dates`, label: "Dates", value: dateRange(role.start_date, role.end_date), selection: { kind: "text" as const, id: `role:${role.id}:dates` }, onSave: (value: string) => saveResumeText(`role:${role.id}:dates`, value) },
          ...panelDescriptions("role", role.id).map((bullet) => ({ id: `achievement:${bullet.id}:headline`, label: "Description", value: bullet.headline, multiline: true, canHide: true, selection: { kind: "text" as const, id: `achievement:${bullet.id}:headline` }, onSave: (value: string) => saveResumeText(`achievement:${bullet.id}:headline`, value), onMove: (direction: -1 | 1) => canvas.onReorder(`point:${bullet.id}`, direction), onDuplicate: () => duplicateResumeAchievement(bullet.id), onDelete: () => deleteResumeAchievement(bullet.id) })),
        ],
      })),
    },
    {
      key: "projects",
      title: sectionLabel("projects"),
      onMove: (direction) => moveSection("projects", direction),
      hidden: hidden.includes("projects"),
      onToggleHidden: () => setHidden((current) => current.includes("projects") ? current.filter((key) => key !== "projects") : [...current, "projects"]),
      onRename: (title) => setSectionTitles((current) => ({ ...current, projects: title })),
      addLabel: "Add project",
      onAdd: () => addResumeRecord("project"),
      records: panelProjects.map((project) => ({
        id: `project:${project.id}`,
        title: project.name || "Untitled project",
        selection: { kind: "project" as const, id: project.id },
        canHide: true,
        onDuplicate: () => duplicateResumeRecord("project", project.id),
        onDelete: () => deleteResumeRecord("project", project.id),
        onMove: (direction: -1 | 1) => canvas.onReorder(`project:${project.id}`, direction),
        onMoveTo: (targetId, after) => canvas.onMove(`project:${project.id}`, targetId, after),
        onAdd: () => addResumeRecord("achievement", { kind: "project", id: project.id }),
        addLabel: "Description",
        fields: [
          { id: `project:${project.id}:name`, label: "Name", value: project.name, selection: { kind: "text" as const, id: `project:${project.id}:name` }, onSave: (value: string) => saveResumeText(`project:${project.id}:name`, value) },
          { id: `project:${project.id}:your_role`, label: "Your role", value: project.your_role, selection: { kind: "text" as const, id: `project:${project.id}:your_role` }, onSave: (value: string) => saveResumeText(`project:${project.id}:your_role`, value) },
          { id: `project:${project.id}:url`, label: "URL", value: project.url, selection: { kind: "text" as const, id: `project:${project.id}:url` }, onSave: (value: string) => saveResumeText(`project:${project.id}:url`, value) },
          { id: `project:${project.id}:summary`, label: "Summary", value: project.summary, multiline: true, selection: { kind: "text" as const, id: `project:${project.id}:summary` }, onSave: (value: string) => saveResumeText(`project:${project.id}:summary`, value) },
          { id: `project:${project.id}:dates`, label: "Dates", value: project.start_date ? dateRange(project.start_date, project.end_date) : "", selection: { kind: "text" as const, id: `project:${project.id}:dates` }, onSave: (value: string) => saveResumeText(`project:${project.id}:dates`, value) },
          ...panelDescriptions("project", project.id).map((bullet) => ({ id: `achievement:${bullet.id}:headline`, label: "Description", value: bullet.headline, multiline: true, canHide: true, selection: { kind: "text" as const, id: `achievement:${bullet.id}:headline` }, onSave: (value: string) => saveResumeText(`achievement:${bullet.id}:headline`, value), onMove: (direction: -1 | 1) => canvas.onReorder(`point:${bullet.id}`, direction), onDuplicate: () => duplicateResumeAchievement(bullet.id), onDelete: () => deleteResumeAchievement(bullet.id) })),
        ],
      })),
    },
    {
      key: "skills",
      title: sectionLabel("skills"),
      onMove: (direction) => moveSection("skills", direction),
      hidden: hidden.includes("skills"),
      onToggleHidden: () => setHidden((current) => current.includes("skills") ? current.filter((key) => key !== "skills") : [...current, "skills"]),
      onRename: (title) => setSectionTitles((current) => ({ ...current, skills: title })),
      addLabel: "Add skill",
      onAdd: addResumeSkill,
      fields: hiddenSkills.map((skill) => ({ id: `skill:${skill.name}`, dragId: `skill:${skill.name}`, dragTitle: skill.name, label: "Skill", value: skill.name, canHide: true, selection: { kind: "text" as const, id: `skillName:${encodeURIComponent(skill.name)}:name` }, onSave: (value: string) => saveResumeText(`skillName:${encodeURIComponent(skill.name)}:name`, value), onMove: (direction: -1 | 1) => moveResumeSkillBy(skill.name, direction), onMoveTo: (targetId: string, after: boolean) => moveResumeSkill(skill.name, targetId.slice(6), after), onDelete: () => saveResumeVault((current) => ({ ...current, skills: current.skills.filter((item) => item.name !== skill.name) })) })),
      records: doc.skills.map((group) => ({
        id: `skillGroup:${group.group}`,
        title: group.group,
        selection: { kind: "skillGroup" as const, id: encodeURIComponent(group.group) },
        fields: group.items.map((name) => ({ id: `skill:${name}`, dragId: `skill:${name}`, dragTitle: name, label: "Skill", value: name, canHide: true, selection: { kind: "text" as const, id: `skillName:${encodeURIComponent(name)}:name` }, onSave: (value: string) => saveResumeText(`skillName:${encodeURIComponent(name)}:name`, value), onMove: (direction: -1 | 1) => moveResumeSkillBy(name, direction), onMoveTo: (targetId: string, after: boolean) => moveResumeSkill(name, targetId.slice(6), after), onDelete: () => saveResumeVault((current) => ({ ...current, skills: current.skills.filter((item) => item.name !== name) })) })),
      })),
    },
    {
      key: "education",
      title: sectionLabel("education"),
      onMove: (direction) => moveSection("education", direction),
      hidden: hidden.includes("education"),
      onToggleHidden: () => setHidden((current) => current.includes("education") ? current.filter((key) => key !== "education") : [...current, "education"]),
      onRename: (title) => setSectionTitles((current) => ({ ...current, education: title })),
      addLabel: "Add education",
      onAdd: () => addResumeRecord("education"),
      records: panelEducation.map((entry) => ({
        id: `education:${entry.id}`,
        title: entry.school || "Untitled school",
        selection: { kind: "education" as const, id: entry.id },
        canHide: true,
        onDuplicate: () => duplicateResumeRecord("education", entry.id),
        onDelete: () => deleteResumeRecord("education", entry.id),
        onMove: (direction: -1 | 1) => canvas.onReorder(`education:${entry.id}`, direction),
        onMoveTo: (targetId, after) => canvas.onMove(`education:${entry.id}`, targetId, after),
        fields: [
          { id: `education:${entry.id}:school`, label: "School", value: entry.school, selection: { kind: "text" as const, id: `education:${entry.id}:school` }, onSave: (value: string) => saveResumeText(`education:${entry.id}:school`, value) },
          { id: `education:${entry.id}:degree`, label: "Degree", value: entry.degree, selection: { kind: "text" as const, id: `education:${entry.id}:degree` }, onSave: (value: string) => saveResumeText(`education:${entry.id}:degree`, value) },
          { id: `education:${entry.id}:field`, label: "Field", value: entry.field, selection: { kind: "text" as const, id: `education:${entry.id}:field` }, onSave: (value: string) => saveResumeText(`education:${entry.id}:field`, value) },
          { id: `education:${entry.id}:dates`, label: "Dates", value: entry.start_date ? dateRange(entry.start_date, entry.end_date) : "", selection: { kind: "text" as const, id: `education:${entry.id}:dates` }, onSave: (value: string) => saveResumeText(`education:${entry.id}:dates`, value) },
        ],
      })),
    },
    ...customBlocks.map((block): ContentEditorSection => ({
      key: `custom:${block.id}`,
      title: block.title || "Custom section",
      onRename: (title) => setCustomBlocks((current) => current.map((item) => item.id === block.id ? { ...item, title } : item)),
      onMove: (direction) => moveCustomSection(block.id, direction),
      onDuplicate: () => duplicateCustomSection(block.id),
      onDelete: () => setCustomBlocks((current) => current.filter((item) => item.id !== block.id)),
      fields: [
        { id: `custom:${block.id}:title`, label: "Title", value: block.title ?? "", selection: { kind: "text", id: `custom:${block.id}:title` }, onSave: (value) => setCustomBlocks((current) => current.map((item) => item.id === block.id ? { ...item, title: value } : item)) },
        ...(block.kind === "text" || block.kind === "section" ? [{ id: `custom:${block.id}:text`, label: "Text", value: block.text ?? "", multiline: true, selection: { kind: "text" as const, id: `custom:${block.id}:text` }, onSave: (value: string) => setCustomBlocks((current) => current.map((item) => item.id === block.id ? { ...item, text: value } : item)) }] : []),
      ],
    })),
  ];

  /* Sections the resume is not currently showing, offered back by Add. */
  const addableSections: AddableSection[] = BEHAVIORS[behavior].layout.order
    .filter((key) => hidden.includes(key))
    .map((key) => ({
      key,
      title: `Show ${SECTION_TITLES[key]}`,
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
  const selectedTextRange = geometryId && textSelection?.id === geometryId && textSelection.start !== textSelection.end
    ? textSelection
    : null;
  const patchTextMark = (kind: TextMarkKind, next: boolean) => {
    if (!geometryId || !selectedTextRange) return;
    setBlocks((current) => {
      const geometry = current[geometryId] ?? { width: 100, spaceAfter: 0 };
      return {
        ...current,
        [geometryId]: {
          ...geometry,
          textMarks: applyTextMark(
            geometry.textMarks,
            selectedTextRange.start,
            selectedTextRange.end,
            kind,
            next,
            selectedTextRange.textLength,
          ),
        },
      };
    });
  };
  const selectedProjectUrl = selection?.kind === "text" && /^project:[^:]+:url$/.test(selection.id);
  const formatTarget = geometryId && selection?.kind === "text" && !selectedProjectUrl
      ? {
        bold: selectedTextRange
          ? textMarkActive(selectedGeometry?.textMarks, selectedTextRange.start, selectedTextRange.end, "bold")
          : (selectedGeometry?.fontWeight ?? 400) >= 600,
        onBold: (next: boolean) => selectedTextRange ? patchTextMark("bold", next) : patchGeometry({ fontWeight: next ? 700 : undefined }),
        italic: selectedTextRange
          ? textMarkActive(selectedGeometry?.textMarks, selectedTextRange.start, selectedTextRange.end, "italic")
          : selectedGeometry?.fontStyle === "italic",
        onItalic: (next: boolean) => selectedTextRange ? patchTextMark("italic", next) : patchGeometry({ fontStyle: next ? "italic" : undefined }),
        underline: selectedTextRange
          ? textMarkActive(selectedGeometry?.textMarks, selectedTextRange.start, selectedTextRange.end, "underline")
          : selectedGeometry?.textDecoration === "underline",
        onUnderline: (next: boolean) => selectedTextRange ? patchTextMark("underline", next) : patchGeometry({ textDecoration: next ? "underline" : undefined }),
        strike: selectedTextRange
          ? textMarkActive(selectedGeometry?.textMarks, selectedTextRange.start, selectedTextRange.end, "strike")
          : Boolean(selectedGeometry?.textStrike),
        onStrike: (next: boolean) => selectedTextRange ? patchTextMark("strike", next) : patchGeometry({ textStrike: next || undefined }),
        uppercase: selectedGeometry?.textTransform === "uppercase",
        onUppercase: (next: boolean) => patchGeometry({ textTransform: next ? "uppercase" : "none" }),
        align: selectedGeometry?.alignment ?? ("left" as const),
        onAlign: (next: "left" | "center" | "right" | "justify") => patchGeometry({ alignment: next }),
      }
    : null;

  const linkTarget = (() => {
    if (selection?.kind === "profileLink") {
      if (selection.id === "email") return {
        id: "profileLink:email",
        value: resumeVault.profile.email,
        onSave: (value: string) => canvas.onEditContact("email", value),
      };
      if (selection.id === "website") return {
        id: "profileLink:website",
        value: resumeVault.profile.website,
        onSave: (value: string) => canvas.onEditContact("website", value),
      };
      const link = resumeVault.links.find((item) => item.id === selection.id);
      return link ? {
        id: `profileLink:${link.id}`,
        label: link.label,
        value: link.url,
        onLabelSave: (value: string) => canvas.onEditLinkLabel(link.id, value),
        onSave: (value: string) => saveResumeVault((current) => ({
          ...current,
          links: current.links.map((item) => item.id === link.id ? { ...item, url: value } : item),
        })),
      } : null;
    }
    if (selectedProjectUrl && selection?.kind === "text") {
      const projectId = selection.id.split(":")[1];
      const project = resumeVault.projects.find((item) => item.id === projectId);
      const labelGeometryId = `text:project:${projectId}:url`;
      return project ? {
        id: `project:${project.id}:url`,
        label: blocks[labelGeometryId]?.textValue?.trim() || project.url.replace(/^https?:\/\//, ""),
        value: project.url,
        onLabelSave: (value: string) => setBlocks((current) => ({
          ...current,
          [labelGeometryId]: {
            ...(current[labelGeometryId] ?? { width: 100, spaceAfter: 0 }),
            textValue: value,
          },
        })),
        onSave: (value: string) => saveResumeText(selection.id, value),
      } : null;
    }
    return null;
  })();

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
      if (target.kind === "role" || target.kind === "project" || target.kind === "education") {
        deleteResumeRecord(target.kind, target.id);
        return;
      }
      if (target.kind === "point") {
        deleteResumeAchievement(target.id);
        canvas.onSelect(null);
        return;
      }
      if (target.kind === "custom") {
        setCustomBlocks((current) => current.filter((item) => item.id !== target.id));
        canvas.onSelect(null);
        return;
      }
      if (target.kind === "profileLink") {
        if (target.id !== "email" && target.id !== "website") deleteResumeLink(target.id);
        return;
      }
      canvas.onDelete?.(toBlockId(target));
    },
  };

  // The listener is mounted once; this keeps it looking at the current
  // selection rather than the first one it saw.
  useEffect(() => {
    formatRef.current = formatTarget;
  });

  /* --- selection formatting from the keyboard --- */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      // Whatever is being typed into owns its own keys.
      if (target?.closest("input, textarea, select, [contenteditable='true'], [role='textbox'], [role='menu'], [role='dialog']")) return;

      const key = event.key.toLowerCase();
      if ((event.metaKey || event.ctrlKey) && (key === "b" || key === "i" || key === "u" || (event.shiftKey && key === "x"))) {
        const format = formatRef.current;
        if (!format) return;
        event.preventDefault();
        if (key === "b") format.onBold(!format.bold);
        if (key === "i") format.onItalic(!format.italic);
        if (key === "u") format.onUnderline(!format.underline);
        if (key === "x") format.onStrike(!format.strike);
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

  const updateFromProfile = () => {
    const fd = new FormData();
    fd.set("id", resume.id);
    setProfileUpdateError(null);
    startProfileUpdate(async () => {
      try {
        const result = await refreshResumeFromMaster(fd);
        if (!result.ok) {
          setProfileUpdateError(result.error);
          return;
        }
        const nextVault = structuredClone(result.vault);
        setSyncedMasterFingerprint(JSON.stringify(result.vault));
        resumeVaultRef.current = nextVault;
        setTextValues({});
        setResumeVault(nextVault);
        router.refresh();
      } catch {
        setProfileUpdateError("The resume could not be updated. Please try again.");
      }
    });
  };

  const SELECTION_LABELS: Record<Selection["kind"], string> = {
    profile: "Profile", section: "Section", role: "Role", project: "Project",
    education: "Education", skillGroup: "Skills", point: "Bullet",
    custom: "Block", text: "Text", profileLink: "Link", profileContact: "Contact",
  };

  /* Only a thing that exists in the vault can be copied or duplicated: a
     section is an arrangement, and the profile is the document's spine. */
  const COPYABLE: Selection["kind"][] = ["role", "project", "education", "point", "custom", "skillGroup"];
  const MOVABLE: Selection["kind"][] = ["section", "role", "project", "education", "point", "profileContact", "profileLink"];
  const DELETABLE: Selection["kind"][] = ["role", "project", "education", "point", "custom", "profileLink"];
  const copyable = Boolean(selection && COPYABLE.includes(selection.kind));
  const movable = Boolean(selection && MOVABLE.includes(selection.kind));
  const deletable = Boolean(
    selection &&
    DELETABLE.includes(selection.kind) &&
    !(selection.kind === "profileLink" && (selection.id === "email" || selection.id === "website")),
  );
  const hideable = Boolean(selection && !deletable && (
    selection.kind === "section" ||
    selection.kind === "skillGroup" ||
    (selection.kind === "text" && (selection.id.startsWith("achievement:") || selection.id.startsWith("skillName:")))
  ));
  const pasteable = Boolean(
    clipboard && selection && clipboard.kind === selection.kind &&
    !("id" in clipboard && "id" in selection && clipboard.id === selection.id),
  );

  const toolbarProps = {
    selectionLabel: selection ? SELECTION_LABELS[selection.kind] : null,
    format: formatTarget,
    link: linkTarget,
    canUndo: historyAvailability.canUndo,
    canRedo: historyAvailability.canRedo,
    onUndo: undo,
    onRedo: redo,
    onCopy: copyable && selection ? () => setClipboard(selection) : null,
    onPaste: pasteable && clipboard && selection
      ? () => canvas.onDuplicate?.(toBlockId(clipboard), toBlockId(selection))
      : null,
    onDuplicate: copyable && selection ? () => contentActions.onDuplicate(selection) : null,
    onMoveUp: movable && selection ? () => canvas.onReorder(toBlockId(selection), -1) : null,
    onMoveDown: movable && selection ? () => canvas.onReorder(toBlockId(selection), 1) : null,
    onDelete: deletable && selection ? () => contentActions.onRemove(selection) : null,
    onHide: hideable && selection ? () => {
      if (selection.kind === "section") {
        contentActions.onRemove(selection);
        return;
      }
      const ids = selection.kind === "skillGroup"
        ? doc.skills.find((group) => encodeURIComponent(group.group) === selection.id)?.items.map((item) => `skill:${item}`) ?? []
        : selection.kind === "text" && selection.id.startsWith("skillName:")
          ? [`skill:${decodeURIComponent(selection.id.slice(10, -5))}`]
          : selection.kind === "text"
            ? [selection.id]
            : [];
      setHiddenContentItems((current) => [...new Set([...current, ...ids])]);
      canvas.onSelect(null);
    } : null,
    baseFontSize,
    onBaseFontSize: (next: number) => {
      setBaseFontSize(next);
      // Atelier's independent editorial rails own their spacing. Scaling its
      // type must not silently rewrite the document's Page gap control.
      if (templates.doc === "atelier-columns") return;
      const spacingRatio = sectionGap / Math.max(baseFontSize, 0.001);
      setSectionGap(Number((next * spacingRatio).toFixed(3)));
    },
    pageGap: sectionGap,
    onPageGap: setSectionGap,
    pageMarginHorizontal: pagePaddingHorizontal,
    pageMarginVertical: pagePaddingVertical,
    onPageMarginChange: (mode: "all" | "horizontal" | "vertical", value: number) => {
      if (mode !== "vertical") setPagePaddingHorizontal(value);
      if (mode !== "horizontal") setPagePaddingVertical(value);
    },
    background,
    onBackground: setBackground,
    fontColor: textColor || "#0d111b",
    onFontColor: setTextColor,
    pageSize,
    onPageSize: setPageSize,
    onUpdateFromProfile: updateFromProfile,
    profileUpdateAvailable,
    updatingFromProfile,
    profileUpdateError,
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
            editorSections={contentEditorSections}
            hiddenItemIds={hiddenContentItems}
            onToggleHiddenItem={(id) => setHiddenContentItems((items) => items.includes(id) ? items.filter((item) => item !== id) : [...items, id])}
            onAddCustomSection={addCustomSection}
            selectionPulse={contentSelectionPulse}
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
        onResumeTitle={renameResume}
        onOpenResume={openResume}
        onReorderResumes={setResumeOrder}
        publicUrl={publicUrl}
        tool={effectiveTool}
        onTool={setTool}
        toolbar={toolbarProps}
      />

    </div>
  );
}
