"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ArrowDownAZ, CalendarDays, Check, ChevronsUpDown, Clock3, CreditCard, GripVertical, Home, IdCard, ListFilter, LogOut, PanelLeft, Plus, Search, SquarePen, UserRound, Trash2, X } from "lucide-react";
import type { ScoredAchievement } from "@/lib/engine/compose";
import type { AccountIdentity, ComposedResume, Profile, ProfileSummary, Resume, Vault } from "@/lib/types";
import { cn, resumeLabel } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { signOut, switchProfile } from "@/app/(auth)/actions";
import { deleteResume } from "@/app/(app)/compose/actions";
import { PANEL_HEADER } from "./editor-ui";
import { NewResumeDialog } from "./new-resume-dialog";
import { ProfileModal } from "./profile-modal";
import { CompanyMark } from "./company-mark";
import { FitScoreDonut } from "./fit-score-donut";
import { ThemeToggle } from "@/components/theme-toggle";
import { CreateProfileModal } from "./create-profile-modal";

const TARGET_EDITOR_COLUMNS = "grid grid-cols-[120px_minmax(0,1fr)] items-start gap-4";
const TARGET_EDITOR_VALUE_PADDING = "px-2.5";
const TARGET_EDITOR_LABEL = "pt-1.5 text-[11px] font-medium text-content";
const TARGET_EDITOR_SECTION = "mt-4 items-start border-t border-n92 pt-4";
/** Shared shape for every top-level sidebar navigation row. */
const SIDEBAR_ITEM = "flex h-8 w-full items-center gap-2 rounded-[7px] px-2.5 text-left text-[11px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand/45";
const SIDEBAR_ITEM_IDLE = "text-n25 hover:bg-n95";
/** Rail equivalents of the two shapes above, matched to the content panel's rail. */
const RAIL_ITEM = "grid size-7 shrink-0 place-items-center rounded-[6px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand/45";
const RAIL_ITEM_IDLE = "text-n35 hover:bg-n95 hover:text-content";
const PANEL_HEADER_BUTTON = "grid size-6 shrink-0 place-items-center rounded-[5px] text-n35 outline-none transition-colors hover:bg-n95 hover:text-content focus-visible:ring-2 focus-visible:ring-brand/45";
/** Matches the inspector's compact tooltip so the rail reads as the same tool. */
const RAIL_TOOLTIP = "max-w-none rounded-[5px] px-1.5 py-1 text-[10px] leading-none shadow-none";
/** The canvas zoom's curve, borrowed so the sidebar collapses with the same hand. */
const PANEL_EASE = "ease-[cubic-bezier(0.32,0.72,0,1)]";
/**
 * Both states are always mounted and stacked, so the aside's width can animate
 * while the contents cross-fade. Each layer keeps its own fixed width, which is
 * what stops the text inside from re-wrapping as the panel travels.
 */
const PANEL_LAYER = cn("absolute inset-y-0 left-0 flex flex-col transition-opacity duration-200 motion-reduce:transition-none", PANEL_EASE);
const RAIL_WIDTH = "w-9";
const PANEL_WIDTH = "w-[220px]";

export type ResumeSort = "alphabetical" | "updated" | "created";

export function TargetPanel({ account, profiles, activeProfile, vault, resume, resumes, company, role, description, doc, ranked, fitScore, onCompany, onRole, onDescription, allView, onShowAll, onOpenResume, resumeSort, onResumeSort, manualOrder, collapsed, onCollapsedChange }: {
  account: AccountIdentity;
  profiles: ProfileSummary[];
  activeProfile: Profile;
  /** The master resume behind every target, edited from the Profile modal. */
  vault: Vault;
  resume: Resume;
  /** Already in the order the canvas shows them. */
  resumes: Resume[];
  company: string; role: string; description: string; doc: ComposedResume;
  ranked: ScoredAchievement[]; fitScore: number;
  onCompany: (value: string) => void; onRole: (value: string) => void;
  onDescription: (value: string) => void; allView?: boolean; onShowAll?: () => void;
  onOpenResume: (id: string) => void;
  resumeSort: ResumeSort;
  onResumeSort: (next: ResumeSort) => void;
  /** The canvas has been reordered by hand, so the sidebar mirrors that order. */
  manualOrder?: boolean;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requestedCompanyEdit = searchParams.get("editTarget") === "company";
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  // `resumes` already arrives in canvas order, so the list never re-sorts here.
  const orderedResumes = resumes.filter((item) => !deletedIds.includes(item.id));
  const [targetEditorOpen, setTargetEditorOpen] = useState(requestedCompanyEdit);
  const [editCompanyOnOpen, setEditCompanyOnOpen] = useState(requestedCompanyEdit);
  const [resumeToDelete, setResumeToDelete] = useState<Resume | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingResume, setDeletingResume] = useState(false);
  const navigationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openCompanyEditor = (id: string) => {
    if (navigationTimer.current) clearTimeout(navigationTimer.current);
    if (id !== resume.id) {
      router.push(`/compose/${id}?editTarget=company`);
      return;
    }
    setEditCompanyOnOpen(true);
    setTargetEditorOpen(true);
  };
  useEffect(() => () => {
    if (navigationTimer.current) clearTimeout(navigationTimer.current);
  }, []);
  useEffect(() => {
    if (!requestedCompanyEdit) return;
    router.replace(pathname, { scroll: false });
  }, [pathname, requestedCompanyEdit, router]);
  useEffect(() => {
    const open = () => { setEditCompanyOnOpen(false); setTargetEditorOpen(true); };
    window.addEventListener("open-target-editor", open);
    return () => window.removeEventListener("open-target-editor", open);
  }, []);
  const currentIndex = orderedResumes.findIndex((item) => item.id === resume.id);
  const beforeCurrent = currentIndex > 0 ? orderedResumes.slice(0, currentIndex) : [];
  const afterCurrent = currentIndex >= 0 && currentIndex < orderedResumes.length - 1 ? orderedResumes.slice(currentIndex + 1) : [];
  const deleteButton = (item: Resume) => {
    const name = resumeLabel(item);
    return <button type="button" aria-label={`Delete resume for ${name}`} title={`Delete ${name}`} onClick={(event) => { event.preventDefault(); event.stopPropagation(); if (navigationTimer.current) clearTimeout(navigationTimer.current); setDeleteError(null); setResumeToDelete(item); }} className="absolute right-1 top-1/2 z-10 grid size-6 -translate-y-1/2 place-items-center rounded-[5px] text-n35 opacity-0 outline-none transition-colors hover:bg-white/70 hover:text-content focus-visible:bg-white/70 focus-visible:text-content focus-visible:ring-2 focus-visible:ring-brand/35 group-hover:opacity-100 group-focus-within:opacity-100">
      <Trash2 className="size-3" aria-hidden="true" />
    </button>;
  };
  const resumeNavigationCard = (item: Resume) => (
    <div key={item.id} className="group relative rounded-[6px] transition-colors hover:bg-n95 focus-within:bg-n95">
      <button type="button" onClick={() => onOpenResume(item.id)} aria-label={`Open resume for ${resumeLabel(item)}, ${item.target_role || "no target role"}`} className="w-full rounded-[6px] px-2 py-1.5 pr-8 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand/45">
        <span className="flex h-5 items-center gap-2"><CompanyMark company={item.target_company || item.title || ""} /><span className="flex min-w-0 flex-1 items-center gap-1.5"><span onDoubleClick={(event) => { event.preventDefault(); event.stopPropagation(); openCompanyEditor(item.id); }} className="min-w-0 truncate text-[11px] font-medium leading-tight text-content">{resumeLabel(item)}</span><span title={item.target_role || "No target role"} aria-hidden="true" className="hidden max-w-[72px] shrink truncate text-[9px] leading-tight text-n35 group-hover:block group-focus-within:block">{item.target_role || "No target role"}</span></span></span>
      </button>
      {deleteButton(item)}
    </div>
  );
  const railResumeButton = (item: Resume) => {
    const name = resumeLabel(item);
    const current = !allView && item.id === resume.id;
    return (
      <Tooltip key={item.id}>
        <TooltipTrigger asChild>
          <button type="button" onClick={() => onOpenResume(item.id)} aria-current={current ? "page" : undefined} aria-label={`Open resume for ${name}`} className={cn(RAIL_ITEM, current ? "bg-sel text-content" : RAIL_ITEM_IDLE)}>
            <CompanyMark company={item.target_company || item.title || ""} />
          </button>
        </TooltipTrigger>
        <TooltipContent side="right" className={RAIL_TOOLTIP}>{name}</TooltipContent>
      </Tooltip>
    );
  };
  const confirmResumeDeletion = async () => {
    const item = resumeToDelete;
    if (!item || deletingResume) return;
    const remaining = orderedResumes.filter((entry) => entry.id !== item.id);
    setDeletingResume(true);
    setDeleteError(null);
    setDeletedIds((current) => [...current, item.id]);
    setResumeToDelete(null);
    const fallback = remaining[0];
    if (item.id === resume.id) {
      // Start the client transition first so the existing canvas remains in
      // place until its neighboring resume is ready; deletion follows behind.
      router.replace(fallback ? `/compose/${fallback.id}` : "/compose");
    }
    const formData = new FormData();
    formData.set("id", item.id);
    const result = await deleteResume(formData);
    setDeletingResume(false);
    if (!result.ok) {
      setDeletedIds((current) => current.filter((id) => id !== item.id));
      setDeleteError(result.error);
      if (item.id === resume.id) {
        router.replace(`/compose/${item.id}`);
        window.alert(result.error);
      } else {
        setResumeToDelete(item);
      }
      return;
    }
    if (item.id === resume.id) router.refresh();
  };
  return (
    <aside className={cn("no-print relative h-full shrink-0 overflow-hidden border-r border-n92 bg-n100 transition-[width] duration-[240ms] motion-reduce:transition-none", PANEL_EASE, collapsed ? RAIL_WIDTH : PANEL_WIDTH)} aria-label="Resumes">
      {/* One root for the target editor across both layers: the canvas opens it by
          event, and a collapsed sidebar should not swallow that. */}
      <Dialog.Root open={targetEditorOpen} onOpenChange={(open) => { setTargetEditorOpen(open); if (!open) setEditCompanyOnOpen(false); }}>
        {/* --- rail ------------------------------------------------------- */}
        <div inert={!collapsed} aria-hidden={!collapsed} className={cn(PANEL_LAYER, RAIL_WIDTH, collapsed ? "opacity-100" : "opacity-0")}>
          {/* The profile control is this panel's header band, so it lines up with
              the canvas and the other panels instead of floating in the padding. */}
          <div className={cn(PANEL_HEADER, "justify-center px-1")}>
            <ProfileMenu account={account} profiles={profiles} activeProfile={activeProfile} collapsed />
          </div>
          <div className="flex min-h-0 flex-1 flex-col items-center px-1 pb-2 pt-2">
            <div className="flex shrink-0 flex-col items-center gap-0.5">
              <button type="button" onClick={() => onCollapsedChange(false)} aria-label="Show resumes panel" title="Resumes" className={cn(RAIL_ITEM, RAIL_ITEM_IDLE)}>
                <PanelLeft className="size-3.5" aria-hidden="true" />
              </button>
              <button type="button" onClick={onShowAll} aria-label="Home" title="Home" className={cn(RAIL_ITEM, allView ? "bg-sel text-content" : RAIL_ITEM_IDLE)}>
                <Home className="size-3.5" aria-hidden="true" />
              </button>
              <ResumeSearchMenu resumes={orderedResumes} onOpenResume={onOpenResume} compact />
              <NewResumeDialog
                profileId={activeProfile.id}
                trigger={
                  <button type="button" aria-label="New resume" title="New resume" className={cn(RAIL_ITEM, RAIL_ITEM_IDLE)}>
                    <SquarePen className="size-3.5" aria-hidden="true" />
                  </button>
                }
              />
              {/* The dialog trigger has to reach the button itself, so the
                  tooltip trigger is what gets handed in and passes both on. */}
              <TooltipProvider>
                <Tooltip>
                  <ProfileModal
                    vault={vault}
                    trigger={
                      <TooltipTrigger asChild>
                        <button type="button" aria-label="Profile" className={cn(RAIL_ITEM, RAIL_ITEM_IDLE)}>
                          <IdCard className="size-3.5" aria-hidden="true" />
                        </button>
                      </TooltipTrigger>
                    }
                  />
                  <TooltipContent side="right" className={RAIL_TOOLTIP}>Profile</TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <span className="my-1 h-px w-5 shrink-0 bg-n92" aria-hidden="true" />
            </div>
            <div className="-mx-0.5 min-h-0 w-full flex-1 overflow-y-auto overscroll-contain px-0.5">
              <TooltipProvider>
                <div className="flex flex-col items-center gap-0.5" aria-label="Resumes">
                  {orderedResumes.map(railResumeButton)}
                </div>
              </TooltipProvider>
            </div>
            <div className="mt-2 shrink-0 border-t border-n92 pt-2">
              <ThemeToggle compact />
            </div>
          </div>
        </div>
        {/* --- expanded ---------------------------------------------------- */}
        <div inert={collapsed} aria-hidden={collapsed} className={cn(PANEL_LAYER, PANEL_WIDTH, collapsed ? "opacity-0" : "opacity-100")}>
          <div className={cn(PANEL_HEADER, "gap-0.5 px-2.5")}>
            <div className="min-w-0 flex-1"><ProfileMenu account={account} profiles={profiles} activeProfile={activeProfile} /></div>
            <button type="button" onClick={() => onCollapsedChange(true)} aria-label="Hide resumes panel" title="Hide resumes panel" className={PANEL_HEADER_BUTTON}>
              <PanelLeft className="size-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex min-h-0 flex-1 flex-col px-2.5 pb-3 pt-3">
            <div className="shrink-0 space-y-0.5">
              <button type="button" onClick={onShowAll} className={cn(SIDEBAR_ITEM, allView ? "bg-sel text-content" : SIDEBAR_ITEM_IDLE)}>
                <Home className="size-3.5 text-n35" aria-hidden="true" />
                <span>Home</span>
              </button>
              <NewResumeDialog
                profileId={activeProfile.id}
                trigger={
                  <button type="button" className={cn(SIDEBAR_ITEM, SIDEBAR_ITEM_IDLE)}>
                    <SquarePen className="size-3.5 text-n35" aria-hidden="true" />
                    <span>New resume</span>
                  </button>
                }
              />
              <ProfileModal
                vault={vault}
                trigger={
                  <button type="button" className={cn(SIDEBAR_ITEM, SIDEBAR_ITEM_IDLE)}>
                    <IdCard className="size-3.5 text-n35" aria-hidden="true" />
                    <span>Profile</span>
                  </button>
                }
              />
              <ResumeSearchMenu resumes={orderedResumes} onOpenResume={onOpenResume} />
            </div>
            <div className="mb-2 mt-4 flex shrink-0 items-center justify-between gap-2">
              <h2 className="text-[12px] font-medium">Resumes</h2>
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button type="button" aria-label="Sort resumes" title="Sort resumes" className="grid size-7 place-items-center rounded-[6px] border-0 bg-transparent text-n35 outline-none transition-colors hover:bg-n95 hover:text-content focus-visible:bg-n95 focus-visible:ring-2 focus-visible:ring-brand/45">
                    <ListFilter className="size-3.5" aria-hidden="true" />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content align="end" sideOffset={4} className="z-[80] w-36 rounded-[8px] border border-n92 bg-white p-1 shadow-[0_10px_28px_rgb(13_17_27/0.14)] outline-none">
                    <DropdownMenu.RadioGroup value={manualOrder ? "manual" : resumeSort} onValueChange={(value) => onResumeSort(value as ResumeSort)}>
                      {([
                        ["alphabetical", "Alphabetical", ArrowDownAZ],
                        ["updated", "Last updated", Clock3],
                        ["created", "Date created", CalendarDays],
                      ] as const).map(([value, label, OptionIcon]) => (
                        <DropdownMenu.RadioItem key={value} value={value} className="flex h-8 cursor-default items-center gap-2 rounded-[6px] px-2 text-[10.5px] text-content outline-none hover:bg-n95 focus:bg-n95">
                          <OptionIcon className="size-3.5 shrink-0 text-n35" aria-hidden="true" />
                          <span className="flex-1">{label}</span>
                          <Check className={cn("size-3.5 shrink-0", !manualOrder && resumeSort === value ? "opacity-100" : "opacity-0")} aria-hidden="true" />
                        </DropdownMenu.RadioItem>
                      ))}
                    </DropdownMenu.RadioGroup>
                    {manualOrder ? (
                      <>
                        <DropdownMenu.Separator className="my-1 h-px bg-n92" />
                        <div className="flex h-8 items-center gap-2 rounded-[6px] px-2 text-[10.5px] text-content">
                          <GripVertical className="size-3.5 shrink-0 text-n35" aria-hidden="true" />
                          <span className="flex-1">Canvas order</span>
                          <Check className="size-3.5 shrink-0" aria-hidden="true" />
                        </div>
                      </>
                    ) : null}
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </div>
            <div className="-mx-0.5 min-h-0 w-full flex-1 overflow-y-auto overscroll-contain px-0.5">
              {beforeCurrent.length ? <div className="space-y-0.5">{beforeCurrent.map(resumeNavigationCard)}</div> : null}
              <div data-target-card className={cn("group relative w-full rounded-[6px] transition-colors", allView ? "hover:bg-n95 focus-within:bg-n95" : "bg-sel/55 hover:bg-sel/75 focus-within:bg-sel/75")}>
                <button type="button" onClick={() => onOpenResume(resume.id)} aria-current="page" aria-label={`Open current resume for ${resumeLabel(resume)}, ${role || "no target role"}`} className="w-full rounded-[6px] px-2 py-1.5 pr-8 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand/45">
                  <span className="flex h-5 items-center gap-2">
                    <CompanyMark company={company} />
                    <span className="flex min-w-0 flex-1 items-center gap-1.5"><span onDoubleClick={(event) => { event.preventDefault(); event.stopPropagation(); openCompanyEditor(resume.id); }} className="min-w-0 truncate text-[11px] font-medium leading-tight text-content">{resumeLabel(resume)}</span><span title={role || "No target role"} aria-hidden="true" className="hidden max-w-[72px] shrink truncate text-[9px] leading-tight text-n35 group-hover:block group-focus-within:block">{role || "No target role"}</span></span>
                  </span>
                </button>
                {deleteButton({ ...resume, target_company: company, target_role: role })}
              </div>
              {afterCurrent.length ? (
                <div className="mt-0.5 space-y-0.5" aria-label="Other resumes">
                  {afterCurrent.map(resumeNavigationCard)}
                </div>
              ) : null}
            </div>
            <nav className="-mx-2.5 mt-2 shrink-0 space-y-0.5 border-t border-n92 px-2.5 pt-2" aria-label="Account">
              <Link href="/account" className={cn(SIDEBAR_ITEM, SIDEBAR_ITEM_IDLE)}>
                <UserRound className="size-3.5 text-n35" aria-hidden="true" />
                <span>Account</span>
              </Link>
              <Link href="/billing" className={cn(SIDEBAR_ITEM, SIDEBAR_ITEM_IDLE)}>
                <CreditCard className="size-3.5 text-n35" aria-hidden="true" />
                <span>Billing</span>
              </Link>
              <form action={signOut}>
                <button type="submit" className={cn(SIDEBAR_ITEM, SIDEBAR_ITEM_IDLE)}>
                  <LogOut className="size-3.5 text-n35" aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </form>
              <ThemeToggle />
            </nav>
          </div>
        </div>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
          <Dialog.Content aria-describedby={undefined} className="fixed left-1/2 top-1/2 z-50 flex max-h-[min(760px,calc(100dvh-32px))] w-[min(760px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[16px] border border-n92 bg-white shadow-2xl focus:outline-none">
            <header className="flex items-start justify-between border-b border-n92 px-5 py-4">
              <Dialog.Title className="text-[18px] font-semibold">Target and evidence</Dialog.Title>
              <Dialog.Close aria-label="Close target details" className="grid size-8 place-items-center rounded-[7px] text-n35 hover:bg-n95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/45"><X className="size-4" /></Dialog.Close>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
              <section className="pb-5 text-center" aria-labelledby="fit-heading">
                <h3 id="fit-heading" className="text-[12px] font-medium text-content">Fit context</h3>
                <div className="mt-3 flex justify-center"><FitScoreDonut score={fitScore} /></div>
                <p className="mx-auto mt-2 max-w-[340px] text-[10.5px] leading-relaxed text-n35">Based on the strongest five evidence matches.</p>
              </section>
              <div className="space-y-1">
                <TargetValueField label="Company" value={company} onCommit={onCompany} initialEditing={editCompanyOnOpen} />
                <TargetValueField label="Role" value={role} onCommit={onRole} />
                <TargetValueField label="Job description" value={description} onCommit={onDescription} multiline />
              </div>
              <section className={cn(TARGET_EDITOR_COLUMNS, TARGET_EDITOR_SECTION)} aria-labelledby="keywords-heading">
                <h3 id="keywords-heading" className={TARGET_EDITOR_LABEL}>Keywords</h3>
                <div className={cn(TARGET_EDITOR_VALUE_PADDING, "flex flex-wrap gap-1.5")} aria-label="Matched keywords">{doc.meta.matchedKeywords.length ? doc.meta.matchedKeywords.map((keyword) => <span key={keyword} className="rounded-[5px] bg-sel px-2 py-1 text-[10px] text-[#1b4fd8]">{keyword}</span>) : <span className="text-[11px] text-n35">No matched keywords yet.</span>}</div>
              </section>
              <section className={cn(TARGET_EDITOR_COLUMNS, TARGET_EDITOR_SECTION)} aria-labelledby="evidence-heading">
                <div className={TARGET_EDITOR_LABEL}><h3 id="evidence-heading">Evidence</h3><p className="mt-1 text-[9.5px] font-normal leading-snug text-n35">Scored evidence from your vault.</p></div>
                <ul className={cn(TARGET_EDITOR_VALUE_PADDING, "divide-y divide-n92 rounded-[9px] bg-n98")}>{ranked.map(({ achievement, score, reasons }) => {
                  return <li key={achievement.id} className="flex items-start gap-3 py-3">
                    <span className="w-7 shrink-0 text-[12px] font-semibold tabular-nums">{score}</span>
                    <span className="min-w-0 flex-1"><span className="block text-[11.5px] leading-snug">{achievement.headline}</span><span className="mt-1 block text-[10px] text-n35">{reasons.slice(0, 3).join(" · ") || "Considered from your evidence vault"}</span></span>
                  </li>;
                })}</ul>
              </section>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <Dialog.Root open={Boolean(resumeToDelete)} onOpenChange={(open) => { if (!open && !deletingResume) { setResumeToDelete(null); setDeleteError(null); } }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[90] bg-black/45 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[91] w-[min(420px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-n92 bg-white p-5 shadow-2xl focus:outline-none">
            <Dialog.Title className="text-[16px] font-semibold text-content">Delete {resumeToDelete?.target_company || resumeToDelete?.title || "this resume"}?</Dialog.Title>
            <Dialog.Description className="mt-2 text-[11.5px] leading-relaxed text-n35">This permanently deletes this resume. Your profile and other resumes will remain unchanged.</Dialog.Description>
            {deleteError ? <p role="alert" className="mt-3 rounded-[6px] bg-red-50 px-2.5 py-2 text-[11px] text-red-700">{deleteError}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <Dialog.Close asChild><button type="button" className="h-8 rounded-[7px] px-3 text-[11px] font-medium text-n35 outline-none hover:bg-n95 focus-visible:ring-2 focus-visible:ring-brand/45">Cancel</button></Dialog.Close>
              <button type="button" disabled={deletingResume} onClick={() => void confirmResumeDeletion()} className="h-8 rounded-[7px] bg-red-600 px-3 text-[11px] font-medium text-white outline-none hover:bg-red-700 focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-2 disabled:opacity-50">{deletingResume ? "Deleting…" : "Delete resume"}</button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </aside>
  );
}

/** A search command belongs in navigation, not as a field that displaces it. */
function ResumeSearchMenu({ resumes, onOpenResume, compact = false }: {
  resumes: Resume[];
  onOpenResume: (id: string) => void;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const matches = resumes.filter((item) =>
    !needle || `${resumeLabel(item)} ${item.target_role}`.toLowerCase().includes(needle),
  );
  const trigger = compact ? (
    <button type="button" aria-label="Search resumes" className={cn(RAIL_ITEM, RAIL_ITEM_IDLE)}>
      <Search className="size-3.5" aria-hidden="true" />
    </button>
  ) : (
    <button type="button" className={cn(SIDEBAR_ITEM, SIDEBAR_ITEM_IDLE)}>
      <Search className="size-3.5 text-n35" aria-hidden="true" />
      <span>Search</span>
    </button>
  );

  return (
    <DropdownMenu.Root open={open} onOpenChange={(next) => { setOpen(next); if (!next) setQuery(""); }}>
      {compact ? (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild><DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger></TooltipTrigger>
            <TooltipContent side="right" className={RAIL_TOOLTIP}>Search resumes</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>}
      <DropdownMenu.Portal>
        <DropdownMenu.Content side="right" align="start" sideOffset={8} className="z-[80] w-[250px] rounded-[9px] border border-n92 bg-n100 p-1.5 shadow-lift outline-none">
          <div className="relative px-0.5 pb-1.5">
            <Search className="pointer-events-none absolute left-2.5 top-[9px] size-3 text-n35" aria-hidden="true" />
            <input autoFocus type="search" value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); setOpen(false); } }} placeholder="Search resumes" aria-label="Search resumes" className="h-7 w-full rounded-[6px] border border-n92 bg-n95 pl-7 pr-2 text-[11px] text-content outline-none placeholder:text-n80 focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/45" />
          </div>
          <div className="max-h-[260px] overflow-y-auto overscroll-contain px-0.5">
            {matches.length ? matches.map((item) => (
              <DropdownMenu.Item key={item.id} onSelect={() => { onOpenResume(item.id); setOpen(false); }} className="flex h-8 cursor-pointer items-center gap-2 rounded-[6px] px-2 text-[10.5px] text-content outline-none data-[highlighted]:bg-n95">
                <CompanyMark company={item.target_company || item.title || ""} />
                <span className="min-w-0 flex-1 truncate">{resumeLabel(item)}</span>
                {item.target_role ? <span className="max-w-[76px] truncate text-[9.5px] text-n35">{item.target_role}</span> : null}
              </DropdownMenu.Item>
            )) : <p className="px-2 py-3 text-[10.5px] text-n35">No resumes found.</p>}
          </div>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/** Sits at the top of the sidebar so switching profiles is the first move available. */
export function ProfileMenu({ account, profiles, activeProfile, collapsed = false }: { account: AccountIdentity; profiles: ProfileSummary[]; activeProfile: Profile; collapsed?: boolean }) {
  const [creatingProfile, setCreatingProfile] = useState(false);
  const [switchingProfile, startProfileSwitch] = useTransition();
  const selectProfile = (profileId: string) => {
    const formData = new FormData();
    formData.set("profile_id", profileId);
    startProfileSwitch(async () => {
      await switchProfile(formData);
    });
  };
  const displayName = activeProfile.full_name || account.name;
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "A";
  const avatar = <span className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-n92 text-[10px] font-semibold text-n25" style={account.avatarUrl ? { backgroundImage: `url(${account.avatarUrl})`, backgroundPosition: "center", backgroundSize: "cover" } : undefined}>{account.avatarUrl ? <span className="sr-only">Account avatar</span> : initials}</span>;
  return <>
    <DropdownMenu.Root>
    <DropdownMenu.Trigger asChild>
      {collapsed ? (
        <button type="button" aria-label={`Switch profile, currently ${displayName}`} title={`${displayName} — switch profile`} className={cn(RAIL_ITEM, "rounded-full hover:opacity-80")}>{avatar}</button>
      ) : (
      <button type="button" aria-label="Switch profile" className="flex h-8 w-full shrink-0 items-center gap-2 rounded-[7px] border border-transparent px-1.5 text-left outline-none transition-colors hover:border-n92 hover:bg-n95 focus-visible:ring-2 focus-visible:ring-brand/45">
        {avatar}
        <span className="min-w-0 flex-1 truncate text-[11.5px] font-medium text-content">{displayName}</span>
        <ChevronsUpDown className="size-3.5 shrink-0 text-n35" aria-hidden="true" />
      </button>
      )}
    </DropdownMenu.Trigger>
    <DropdownMenu.Portal><DropdownMenu.Content side="bottom" align="start" sideOffset={4} collisionPadding={10} className="z-50 w-[196px] rounded-[8px] border border-n92 bg-white p-1 shadow-[0_10px_30px_rgb(13_17_27/0.14)] outline-none">
      <DropdownMenu.Label className="px-2 py-1.5"><span className="block truncate text-[11px] font-medium text-content">{account.name}</span><span className="block truncate text-[9.5px] text-n35">{account.email}</span></DropdownMenu.Label>
      <DropdownMenu.Separator className="my-1 h-px bg-n92" />
      <DropdownMenu.Label className="px-2 py-1 text-[9px] font-medium uppercase tracking-wide text-n35">Profiles</DropdownMenu.Label>
      {profiles.map((profile) => (
        <DropdownMenu.Item
          key={profile.id}
          disabled={switchingProfile}
          onSelect={() => selectProfile(profile.id)}
          className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-[6px] px-2 text-left outline-none hover:bg-n95 focus:bg-n95 data-[disabled]:cursor-wait data-[disabled]:opacity-60"
        >
          <span className="min-w-0 flex-1 truncate text-[11px] text-content">{profile.full_name || profile.handle}</span>
          <Check className={cn("size-3.5", profile.id === activeProfile.id ? "opacity-100" : "opacity-0")} aria-hidden="true" />
          <span className="sr-only">{profile.id === activeProfile.id ? "Current profile" : "Switch profile"}</span>
        </DropdownMenu.Item>
      ))}
      <DropdownMenu.Separator className="my-1 h-px bg-n92" />
      <DropdownMenu.Item onSelect={() => setCreatingProfile(true)} className="flex h-8 cursor-pointer items-center gap-2 rounded-[6px] px-2 text-[11px] font-medium text-content outline-none hover:bg-n95 focus:bg-n95"><Plus className="size-3.5 text-n35" aria-hidden="true" /><span>Add profile</span></DropdownMenu.Item>
    </DropdownMenu.Content></DropdownMenu.Portal>
    </DropdownMenu.Root>
    <CreateProfileModal open={creatingProfile} onOpenChange={setCreatingProfile} />
  </>;
}

function TargetValueField({ label, value, onCommit, multiline = false, initialEditing = false }: { label: string; value: string; onCommit: (value: string) => void; multiline?: boolean; initialEditing?: boolean }) {
  const [editing, setEditing] = useState(initialEditing);
  const [draft, setDraft] = useState(value);
  const finish = () => { onCommit(draft); setEditing(false); };
  const cancel = () => { setDraft(value); setEditing(false); };
  const start = () => { setDraft(value); setEditing(true); };
  return <div className={cn(TARGET_EDITOR_COLUMNS, "py-1")}>
    <span className={TARGET_EDITOR_LABEL}>{label}</span>
    {editing ? multiline ? (
      <textarea autoFocus value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={finish} onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); cancel(); } }} rows={6} aria-label={`Edit ${label}`} className={cn(TARGET_EDITOR_VALUE_PADDING, "w-full resize-y rounded-[6px] border border-brand py-2 text-[12px] font-normal leading-relaxed outline-none ring-2 ring-brand/15")} />
    ) : (
      <input autoFocus value={draft} onFocus={(event) => { if (initialEditing) event.currentTarget.select(); }} onChange={(event) => setDraft(event.target.value)} onBlur={finish} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); finish(); } else if (event.key === "Escape") { event.preventDefault(); cancel(); } }} aria-label={`Edit ${label}`} className={cn(TARGET_EDITOR_VALUE_PADDING, "h-8 w-full rounded-[6px] border border-brand text-[12px] font-normal outline-none ring-2 ring-brand/15")} />
    ) : (
      <button type="button" onClick={start} aria-label={`Edit ${label}`} className={cn(TARGET_EDITOR_VALUE_PADDING, "w-full rounded-[6px] py-1.5 text-left text-[12px] font-normal outline-none transition-colors hover:bg-n95 focus-visible:bg-n95 focus-visible:ring-2 focus-visible:ring-brand/35", multiline ? "min-h-16 whitespace-pre-wrap leading-relaxed" : "min-h-8 truncate")}>
        {value || <span className="text-n80">Not provided</span>}
      </button>
    )}
  </div>;
}
