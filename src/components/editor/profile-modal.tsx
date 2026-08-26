"use client";

import { createContext, useContext, useRef, useState, useTransition, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { BriefcaseBusiness, ChevronDown, ChevronUp, Copy, Eye, EyeOff, FolderKanban, GraduationCap, GripVertical, Plus, Sparkles, SquareDashed, Trash2, Upload, UserRound, X } from "lucide-react";
import { EMPTY_PROFILE_EXTRAS, type Achievement, type ProfileExtras, type ProfileField, type Vault } from "@/lib/types";
import type { ProfileImportDraft } from "@/lib/profile-import";
import { cn, dateRange } from "@/lib/utils";
import { clearSkillGroup, createProfileRecord, deleteAchievement, deleteProfileRecord, duplicateCanvasItem, importResumeIntoProfile, moveProfileRecord, moveSkill, updateLink, updateProfile, updateProfileExtras, updateStructuredText } from "@/app/(app)/vault/actions";
import { freezeProfileResumes } from "@/app/(app)/compose/actions";
import { TextArea, TextBox } from "./editor-ui";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ProfileImportPanel } from "./profile-import-panel";

/**
 * The vault, editable in place. Every targeted resume is composed from these
 * records, so this is the one screen where a change is not about a document —
 * it is about the person. Writes go through the existing vault actions, which
 * revalidate `/compose` and re-sync every live share link on their own.
 */

/** The sidebar's row language, restated rather than imported: `target-panel`
 *  imports this file, and importing back would close the module cycle. */
const NAV_ITEM = "flex h-8 w-full items-center gap-2 rounded-[7px] px-2.5 text-left text-[11px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand/45";
const NAV_ITEM_IDLE = "text-n25 hover:bg-n95";

/** The target editor's field grid, so both dialogs read as one form. */
const ROW = "grid grid-cols-[120px_minmax(0,1fr)] items-start gap-4 py-1 pl-1.5";
const ROW_LABEL = "pt-1.5 text-[11px] font-medium text-content";
/** `TextBox`/`TextArea` are sized for the narrow inspector; here there is room. */
const FIELD_WIDTH = "w-full";
/** A reserved rail keeps every field's right edge stable as hover controls appear. */
const ACTION_RAIL = "flex w-[84px] shrink-0 items-start gap-1.5";
const ADD_BUTTON = "inline-flex h-7 items-center gap-1.5 rounded-[6px] border border-n92 px-2 text-[11px] font-medium text-n35 outline-none transition-colors hover:bg-n95 hover:text-content focus-visible:ring-2 focus-visible:ring-brand/45";
const GHOST_ADD_BUTTON = "inline-flex h-7 items-center gap-1.5 rounded-[6px] px-1.5 text-[11px] font-medium text-n35 outline-none transition-colors hover:bg-n95 hover:text-content focus-visible:ring-2 focus-visible:ring-brand/45";
const ICON_BUTTON = "mt-0.5 grid size-6 shrink-0 place-items-center rounded-[6px] text-n35 outline-none transition-colors hover:bg-n95 hover:text-content focus-visible:ring-2 focus-visible:ring-brand/45";
/** A label the person writes: reads as a label until it is being edited. */
const EDITABLE_LABEL = "h-[27px] w-full rounded-[6px] border border-transparent bg-transparent px-1.5 text-[11px] font-medium text-content outline-none transition-colors placeholder:text-n80 hover:border-n92 focus:border-n92 focus-visible:ring-2 focus-visible:ring-brand/45";
const HOVER_CONTROL = "grid size-6 place-items-center rounded-[6px] text-n35 opacity-0 outline-none transition-colors group-hover:opacity-100 hover:bg-n92 hover:text-content focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand/45";
const FIELD_HOVER_CONTROL = "grid size-6 place-items-center rounded-[6px] text-n35 opacity-0 outline-none transition-colors group-hover/field:opacity-100 hover:bg-n92 hover:text-content focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand/45";
const FieldVisibilityContext = createContext<{ hiddenIds: string[]; toggle: (id: string) => void } | null>(null);

const SECTIONS = [
  ["import", "Import resume", Upload],
  ["profile", "Profile", UserRound],
  ["experience", "Experience", BriefcaseBusiness],
  ["projects", "Projects", FolderKanban],
  ["education", "Education", GraduationCap],
  ["skills", "Skills", Sparkles],
] as const;

type SectionId = (typeof SECTIONS)[number][0];

export function ProfileModal({ vault, trigger }: { vault: Vault; trigger: ReactNode }) {
  /** A built-in section key, or a custom section's id. */
  const [section, setSection] = useState<string>("profile");
  const [extras, setExtras] = useState<ProfileExtras>(() => normalizeExtras(vault.profile.extras));
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();
  const profileId = vault.profile.id;

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) return;
    // Preserve legacy resumes before this master profile can be edited.
    const fd = new FormData();
    fd.set("profile_id", profileId);
    startTransition(() => { void freezeProfileResumes(fd); });
  };

  const post = (action: (data: FormData) => Promise<void>, entries: Record<string, string>) => {
    const fd = new FormData();
    for (const [key, value] of Object.entries(entries)) fd.set(key, value);
    // Opening pre-warms this once, while serialising here makes the guarantee
    // hold even if someone changes a field immediately after the modal opens.
    const freeze = new FormData();
    freeze.set("profile_id", profileId);
    startTransition(() => { void freezeProfileResumes(freeze).then(() => action(fd)); });
  };
  const saveProfile = (field: string, value: string) =>
    post(updateProfile, { profile_id: profileId, [field]: value });
  const saveLink = (id: string, field: "label" | "url", value: string) =>
    post(updateLink, { profile_id: profileId, id, [field]: value });
  const saveText = (kind: string, id: string, field: string, value: string) =>
    post(updateStructuredText, { profile_id: profileId, kind, id, field, value });

  // Committing a field's label and then immediately adding another one puts two
  // edits in the same batch; a mirror of the latest blob keeps the second from
  // being computed against the render before it and discarding the first.
  const latestExtras = useRef(extras);
  const editExtras = (change: (current: ProfileExtras) => ProfileExtras) => {
    const next = change(latestExtras.current);
    latestExtras.current = next;
    setExtras(next);
    post(updateProfileExtras, { profile_id: profileId, extras: JSON.stringify(next) });
  };

  const addSection = () => {
    const id = crypto.randomUUID();
    editExtras((current) => ({ ...current, sections: [...current.sections, { id, title: "" }] }));
    setSection(id);
  };
  const addSkillGroup = () => {
    const id = crypto.randomUUID();
    editExtras((current) => ({ ...current, skillGroups: [...current.skillGroups, { id, title: "" }] }));
  };
  const renameSkillGroup = (id: string, title: string) =>
    editExtras((current) => ({ ...current, skillGroups: current.skillGroups.map((item) => item.id === id ? { ...item, title } : item) }));
  const renameUngroupedSkills = (title: string) =>
    editExtras((current) => ({ ...current, ungroupedSkillTitle: title }));
  const removeSkillGroup = (id: string) => {
    post(clearSkillGroup, { profile_id: profileId, group_id: id });
    editExtras((current) => ({ ...current, skillGroups: current.skillGroups.filter((item) => item.id !== id) }));
  };
  const renameSection = (id: string, title: string) =>
    editExtras((current) => ({
      ...current,
      sections: current.sections.map((item) => (item.id === id ? { ...item, title } : item)),
    }));
  const renameBuiltInSection = (id: string, title: string) =>
    editExtras((current) => ({ ...current, sectionTitles: { ...current.sectionTitles, [id]: title } }));
  const removeSection = (id: string) => {
    editExtras((current) => {
      const fields = { ...current.fields };
      delete fields[id];
      return { ...current, sections: current.sections.filter((item) => item.id !== id), fields };
    });
    setSection("profile");
  };

  const editFields = (key: string, change: (list: ProfileField[]) => ProfileField[]) =>
    editExtras((current) => ({
      ...current,
      fields: { ...current.fields, [key]: change(current.fields[key] ?? []) },
    }));
  const addField = (key: string) =>
    editFields(key, (list) => [...list, { id: crypto.randomUUID(), label: "", value: "" }]);
  const editField = (key: string, id: string, patch: Partial<ProfileField>) =>
    editFields(key, (list) => list.map((field) => (field.id === id ? { ...field, ...patch } : field)));
  const removeField = (key: string, id: string) =>
    editFields(key, (list) => list.filter((field) => field.id !== id));
  const duplicateField = (key: string, id: string) =>
    editFields(key, (list) => {
      const field = list.find((item) => item.id === id);
      return field ? [...list, { ...field, id: crypto.randomUUID(), label: `${field.label || "Field"} copy` }] : list;
    });
  const toggleSectionHidden = (id: string) => editExtras((current) => ({
    ...current,
    hiddenSections: current.hiddenSections.includes(id)
      ? current.hiddenSections.filter((item) => item !== id)
      : [...current.hiddenSections, id],
  }));
  const toggleFieldHidden = (key: string, id: string) => editExtras((current) => {
    const hidden = current.hiddenFields[key] ?? [];
    return { ...current, hiddenFields: { ...current.hiddenFields, [key]: hidden.includes(id) ? hidden.filter((item) => item !== id) : [...hidden, id] } };
  });
  const addRecord = (kind: "role" | "project" | "achievement" | "skill" | "link" | "education", parent?: { role_id?: string; project_id?: string; group_id?: string }) =>
    post(createProfileRecord, { profile_id: profileId, kind, ...(parent ?? {}) });
  const duplicateDescription = (id: string) =>
    post(duplicateCanvasItem, { profile_id: profileId, kind: "achievement", source_id: id, target_id: id });
  const removeDescription = (id: string) => post(deleteAchievement, { id });
  const removeRecord = (kind: "role" | "project" | "education" | "skill" | "link", id: string) =>
    post(deleteProfileRecord, { profile_id: profileId, kind, id });
  const moveSkillTo = (id: string, groupId: string, beforeId = "") =>
    post(moveSkill, { profile_id: profileId, id, group_id: groupId, before_id: beforeId });
  const moveRecord = (kind: "role" | "project" | "education" | "link", id: string, beforeId = "") =>
    post(moveProfileRecord, { profile_id: profileId, kind, id, before_id: beforeId });
  const applyResume = async (draft: ProfileImportDraft) => {
    const formData = new FormData();
    formData.set("profile_id", profileId);
    formData.set("draft", JSON.stringify(draft));
    const result = await importResumeIntoProfile(formData);
    if (result.ok) setSection("profile");
    return result;
  };

  const descriptionsFor = (predicate: (item: Achievement) => boolean) =>
    vault.achievements.filter(predicate).map((item, index) => {
      const label = `Description ${index + 1}`;
      const fieldId = `description:${item.id}`;
      const hidden = (extras.hiddenFields[section] ?? []).includes(fieldId);
      return (
        <div key={item.id} className={cn(ROW, "group")}>
          <span className={ROW_LABEL}>{label}</span>
          {hidden ? <button type="button" onClick={() => toggleFieldHidden(section, fieldId)} className="h-[27px] text-left text-[11px] text-n35 hover:text-content">Show hidden field</button> : <div className="flex items-start gap-1.5">
              <TextArea rows={4} defaultValue={item.headline} aria-label={label} className={FIELD_WIDTH} onBlur={(event) => { if (event.target.value !== item.headline) saveText("achievement", item.id, "headline", event.target.value); }} />
              <div className={ACTION_RAIL}><IconTooltip label={`Hide ${label}`}><button type="button" onClick={() => toggleFieldHidden(section, fieldId)} aria-label={`Hide ${label}`} className={HOVER_CONTROL}><Eye className="size-3.5" /></button></IconTooltip><IconTooltip label={`Duplicate ${label}`}><button type="button" onClick={() => duplicateDescription(item.id)} aria-label={`Duplicate ${label}`} className={HOVER_CONTROL}><Copy className="size-3.5" /></button></IconTooltip>{index > 0 ? <IconTooltip label={`Remove ${label}`}><button type="button" onClick={() => removeDescription(item.id)} aria-label={`Remove ${label}`} className={HOVER_CONTROL}><Trash2 className="size-3.5" /></button></IconTooltip> : null}</div>
            </div>}
        </div>
      );
    });

  const custom = extras.sections.find((item) => item.id === section);
  const builtIn = SECTIONS.find(([id]) => id === section);
  const panelTitle = custom?.title ?? extras.sectionTitles[section] ?? builtIn?.[1] ?? "Untitled section";
  const savePanelTitle = (title: string) => custom ? renameSection(custom.id, title) : renameBuiltInSection(section, title);
  const addLabel = section === "profile" ? "Add link"
    : section === "experience" ? "Add experience"
      : section === "projects" ? "Add project"
        : section === "education" ? "Add education"
          : section === "skills" ? "Add skill section"
            : null;
  const addFromHeader = () => {
    if (section === "profile") addRecord("link");
    else if (section === "experience") addRecord("role");
    else if (section === "projects") addRecord("project");
    else if (section === "education") addRecord("education");
    else if (section === "skills") addSkillGroup();
  };

  const body = custom ? null : (() => {
    switch (section as SectionId) {
      case "import":
        return <ProfileImportPanel description="Add missing details and new records from another resume. Existing profile values stay in place, and matching roles, projects, education, links, and skills are skipped." actionLabel="Add to profile" onApply={applyResume} />;
      case "profile":
        return (
          <>
            <Records items={[vault.profile]} empty="No profile yet." render={(profile) => <>
                <Field label="Name" value={profile.full_name} onSave={(value) => saveProfile("full_name", value)} />
                <Field label="Headline" value={profile.headline} onSave={(value) => saveProfile("headline", value)} />
                <Field label="Summary" value={profile.summary} multiline rows={5} onSave={(value) => saveProfile("summary", value)} />
                <Field label="Location" value={profile.location} onSave={(value) => saveProfile("location", value)} />
                <Field label="Email" value={profile.email} onSave={(value) => saveProfile("email", value)} />
                <Field label="Phone" value={profile.phone} onSave={(value) => saveProfile("phone", value)} />
                <Field label="Website" value={profile.website} onSave={(value) => saveProfile("website", value)} />
            </>} />
            <div className="mt-3 border-t border-n92 pt-3">
              <h3 className="mb-2 px-1.5 text-[11px] font-medium text-content">Links</h3>
              <Records items={vault.links} empty="No links yet." onMove={(id, beforeId) => moveRecord("link", id, beforeId)} showMoveHandle render={(link) => <>
                <Field label="Label" value={link.label} onSave={(value) => saveLink(link.id, "label", value)} onRemove={() => removeRecord("link", link.id)} removeLabel={`Remove ${link.label || "link"}`} />
                <Field label="URL" value={link.url} onSave={(value) => saveLink(link.id, "url", value)} />
              </>} />
            </div>
          </>
        );
      case "experience":
        return (
          <Records
            items={vault.roles}
            empty="No roles yet."
            onMove={(id, beforeId) => moveRecord("role", id, beforeId)}
            render={(role, controls) => (
              <>
                <RecordTitleField label="Company" value={role.company} onSave={(value) => saveText("role", role.id, "company", value)} onRemove={() => removeRecord("role", role.id)} collapsed={controls.collapsed} onToggleCollapse={controls.onToggleCollapse} />
                {!controls.collapsed ? <><Field label="Title" value={role.title} onSave={(value) => saveText("role", role.id, "title", value)} />
                <Field label="Location" value={role.location} onSave={(value) => saveText("role", role.id, "location", value)} />
                <Field label="Dates" value={dateRange(role.start_date, role.end_date)} hint="Mar 2021 — Present" onSave={(value) => saveText("role", role.id, "dates", value)} />
                {descriptionsFor((item) => item.role_id === role.id && !item.project_id)}
                <button type="button" onClick={() => addRecord("achievement", { role_id: role.id })} className={cn(GHOST_ADD_BUTTON, "ml-[136px] mt-1")}><Plus className="size-3.5" />Add description</button></> : null}
              </>
            )}
          />
        );
      case "projects":
        return (
          <Records
            items={vault.projects}
            empty="No projects yet."
            onMove={(id, beforeId) => moveRecord("project", id, beforeId)}
            render={(project, controls) => (
              <>
                <RecordTitleField label="Name" value={project.name} onSave={(value) => saveText("project", project.id, "name", value)} onRemove={() => removeRecord("project", project.id)} collapsed={controls.collapsed} onToggleCollapse={controls.onToggleCollapse} />
                {!controls.collapsed ? <><Field label="Your role" value={project.your_role} onSave={(value) => saveText("project", project.id, "your_role", value)} />
                <Field label="URL" value={project.url} onSave={(value) => saveText("project", project.id, "url", value)} />
                <Field label="Summary" value={project.summary} multiline rows={4} onSave={(value) => saveText("project", project.id, "summary", value)} />
                <Field label="Dates" value={project.start_date ? dateRange(project.start_date, project.end_date) : ""} hint="Mar 2021 — Present" onSave={(value) => saveText("project", project.id, "dates", value)} />
                {descriptionsFor((item) => item.project_id === project.id)}
                <button type="button" onClick={() => addRecord("achievement", { project_id: project.id })} className={cn(GHOST_ADD_BUTTON, "ml-[136px] mt-1")}><Plus className="size-3.5" />Add description</button></> : null}
              </>
            )}
          />
        );
      case "skills":
        return (
          <SkillsEditor skills={vault.skills} groups={extras.skillGroups} ungroupedTitle={extras.ungroupedSkillTitle || "Other skills"} onRenameGroup={renameSkillGroup} onRenameUngrouped={renameUngroupedSkills} onRemoveGroup={removeSkillGroup} onAddSkill={(groupId) => addRecord("skill", { group_id: groupId })} onSave={(id, value) => saveText("skill", id, "name", value)} onRemoveSkill={(id) => removeRecord("skill", id)} onMoveSkill={moveSkillTo} />
        );
      case "education":
        return (
          <Records
            items={vault.education}
            empty="No education yet."
            onMove={(id, beforeId) => moveRecord("education", id, beforeId)}
            render={(entry, controls) => (
              <>
                <RecordTitleField label="School" value={entry.school} onSave={(value) => saveText("education", entry.id, "school", value)} onRemove={() => removeRecord("education", entry.id)} collapsed={controls.collapsed} onToggleCollapse={controls.onToggleCollapse} />
                {!controls.collapsed ? <><Field label="Degree" value={entry.degree} onSave={(value) => saveText("education", entry.id, "degree", value)} />
                <Field label="Field" value={entry.field} onSave={(value) => saveText("education", entry.id, "field", value)} />
                <Field label="Dates" value={entry.start_date ? dateRange(entry.start_date, entry.end_date) : ""} hint="Sep 2016 — Jun 2020" onSave={(value) => saveText("education", entry.id, "dates", value)} /></> : null}
              </>
            )}
          />
        );
    }
  })();

  return (
    <TooltipProvider>
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
        {/* Fixed height, not max-height: a dialog that resized per section moved
            the nav out from under the pointer mid-click. */}
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex h-[min(680px,calc(100dvh-40px))] w-[min(900px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[16px] border border-n92 bg-white shadow-2xl focus:outline-none">
          <header className="flex shrink-0 items-start justify-between border-b border-n92 px-5 py-4">
            <div>
              <Dialog.Title className="text-[18px] font-semibold">Profile</Dialog.Title>
              <Dialog.Description className="mt-1 max-w-[680px] text-[11px] text-n35">Changes save to your master profile. Existing resumes keep their current content until you choose Update from profile in that resume’s toolbar; new resumes start with the latest information.</Dialog.Description>
            </div>
            <IconTooltip label="Close profile"><Dialog.Close aria-label="Close profile" className="grid size-8 place-items-center rounded-[7px] text-n35 hover:bg-n95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/45"><X className="size-4" /></Dialog.Close></IconTooltip>
          </header>
          <div className="grid min-h-0 flex-1 grid-cols-[180px_minmax(0,1fr)] divide-x divide-n92">
            <nav className="space-y-0.5 overflow-y-auto p-2.5" aria-label="Profile sections">
              {SECTIONS.map(([id, label, Icon]) => {
                const current = id === section;
                const isHidden = extras.hiddenSections.includes(id);
                const title = extras.sectionTitles[id] ?? label;
                return (
                  <div key={id} className="group relative">
                    <button type="button" onClick={() => setSection(id)} aria-current={current ? "true" : undefined} className={cn(NAV_ITEM, current ? "bg-sel text-content" : NAV_ITEM_IDLE, isHidden && "opacity-45")}>
                      <Icon className="size-3.5 text-n35" aria-hidden="true" />
                      <span>{title || label}</span>
                    </button>
                    {id !== "import" ? <IconTooltip label={isHidden ? `Show ${title}` : `Hide ${title}`}><button type="button" onClick={() => toggleSectionHidden(id)} aria-label={isHidden ? `Show ${title}` : `Hide ${title}`} className={cn(HOVER_CONTROL, "absolute right-1 top-1")}>{isHidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</button></IconTooltip> : null}
                  </div>
                );
              })}
              <div aria-hidden="true" className="my-1.5 border-t border-n92" />
              {extras.sections.map(({ id, title }) => {
                const current = id === section;
                const isHidden = extras.hiddenSections.includes(id);
                return (
                  <div key={id} className="group relative">
                    <button type="button" onClick={() => setSection(id)} aria-current={current ? "true" : undefined} className={cn(NAV_ITEM, current ? "bg-sel text-content" : NAV_ITEM_IDLE, isHidden && "opacity-45")}>
                      <SquareDashed className="size-3.5 shrink-0 text-n35" aria-hidden="true" />
                      <span className="truncate">{title || "Untitled section"}</span>
                    </button>
                    <IconTooltip label={isHidden ? "Show section" : "Hide section"}><button type="button" onClick={() => toggleSectionHidden(id)} aria-label={isHidden ? "Show section" : "Hide section"} className={cn(HOVER_CONTROL, "absolute right-1 top-1")}>{isHidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</button></IconTooltip>
                  </div>
                );
              })}
              <button type="button" onClick={addSection} className={cn(NAV_ITEM, "text-n35 hover:bg-n95 hover:text-content")}>
                <Plus className="size-3.5" aria-hidden="true" />
                <span>Add section</span>
              </button>
            </nav>
            {/* Remounting on section change resets every uncommitted draft, so a
                field never shows the value of the record it replaced. */}
            <section key={section} className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-4 pt-0">
              <FieldVisibilityContext.Provider value={{ hiddenIds: extras.hiddenFields[section] ?? [], toggle: (id) => toggleFieldHidden(section, id) }}>
              <div className="sticky top-0 z-10 -mx-5 flex min-h-10 items-center gap-2 border-b border-n92 bg-white px-5 py-1">
                {section === "import" ? <h3 className="px-1.5 text-[13px] font-semibold text-content">Import resume</h3> : <EditablePanelTitle title={panelTitle} placeholder="Untitled section" ariaLabel="Section title" onSave={savePanelTitle} />}
                <div className="ml-auto flex shrink-0 items-center gap-1">
                  {addLabel ? <button type="button" onClick={addFromHeader} className={GHOST_ADD_BUTTON}><Plus className="size-3.5" />{addLabel}</button> : null}
                  {custom ? <IconTooltip label="Remove section"><button type="button" onClick={() => removeSection(custom.id)} aria-label="Remove section" className={cn(ICON_BUTTON, "mt-0")}><Trash2 className="size-3.5" /></button></IconTooltip> : null}
                </div>
              </div>
              {body}
              {section !== "import" ? <ExtraFields
                fields={extras.fields[section] ?? []}
                divided={!custom && section !== "profile"}
                empty={custom ? "No fields yet." : undefined}
                onAdd={section === "profile" ? () => addField(section) : undefined}
                onEdit={(id, patch) => editField(section, id, patch)}
                onRemove={(id) => removeField(section, id)}
                onDuplicate={(id) => duplicateField(section, id)}
                onHide={(id) => toggleFieldHidden(section, id)}
                hiddenIds={extras.hiddenFields[section] ?? []}
              /> : null}
              </FieldVisibilityContext.Provider>
            </section>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    </TooltipProvider>
  );
}

function IconTooltip({ label, children }: { label: string; children: ReactNode }) {
  return <Tooltip><TooltipTrigger asChild>{children}</TooltipTrigger><TooltipContent>{label}</TooltipContent></Tooltip>;
}

function normalizeExtras(value: ProfileExtras | null | undefined): ProfileExtras {
  return {
    ...EMPTY_PROFILE_EXTRAS,
    ...(value ?? {}),
    sections: value?.sections ?? [],
    skillGroups: value?.skillGroups ?? [],
    ungroupedSkillTitle: value?.ungroupedSkillTitle ?? "",
    sectionTitles: value?.sectionTitles ?? {},
    fields: value?.fields ?? {},
    hiddenSections: value?.hiddenSections ?? [],
    hiddenFields: value?.hiddenFields ?? {},
  };
}

/** A panel title reads like plain text until the person intentionally edits it. */
function EditablePanelTitle({ title, placeholder, ariaLabel, onSave }: {
  title: string;
  placeholder: string;
  ariaLabel: string;
  onSave: (title: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const finish = () => {
    const next = draft.trim();
    if (next !== title) onSave(next);
    setEditing(false);
  };
  if (!editing) {
    return <button type="button" onClick={() => { setDraft(title); setEditing(true); }} aria-label={`Edit ${ariaLabel}`} className="inline-flex h-8 max-w-full shrink-0 items-center rounded-[6px] px-1.5 text-left text-[13px] font-semibold text-content outline-none transition-colors hover:bg-n95 focus:outline-none focus-visible:ring-0">{title || placeholder}</button>;
  }
  return <input autoFocus value={draft} aria-label={ariaLabel} placeholder={placeholder} style={{ width: `${Math.max(12, draft.length + 1)}ch` }} className="h-8 max-w-full rounded-[6px] border-0 bg-n95 px-1.5 text-[13px] font-semibold text-content outline-none placeholder:text-n80 focus:outline-none focus-visible:ring-0" onChange={(event) => setDraft(event.target.value)} onBlur={finish} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); if (event.key === "Escape") { setDraft(title); setEditing(false); } }} />;
}

function SkillsEditor({ skills, groups, ungroupedTitle, onRenameGroup, onRenameUngrouped, onRemoveGroup, onAddSkill, onSave, onRemoveSkill, onMoveSkill }: {
  skills: Vault["skills"];
  groups: ProfileExtras["skillGroups"];
  ungroupedTitle: string;
  onRenameGroup: (id: string, title: string) => void;
  onRenameUngrouped: (title: string) => void;
  onRemoveGroup: (id: string) => void;
  onAddSkill: (groupId: string) => void;
  onSave: (id: string, value: string) => void;
  onRemoveSkill: (id: string) => void;
  onMoveSkill: (id: string, groupId: string, beforeId?: string) => void;
}) {
  const [draggingSkill, setDraggingSkill] = useState<string | null>(null);
  const [dropSkill, setDropSkill] = useState<string | null>(null);
  const ungrouped = skills.filter((skill) => !skill.group_id);
  const groupRows = (groupId: string) => skills.filter((skill) => skill.group_id === groupId);
  const group = (id: string, title: string, rows: Vault["skills"], removable = true) => {
    const destination = removable ? id : "";
    const dropAtEnd = (event: React.DragEvent) => {
      event.preventDefault();
      const skillId = event.dataTransfer.getData("application/x-folio-skill");
      if (skillId) onMoveSkill(skillId, destination);
      setDraggingSkill(null);
      setDropSkill(null);
    };
    return (
    <div key={id} onDragOver={(event) => event.preventDefault()} onDrop={dropAtEnd} className="group border-b border-n92 py-3 first:pt-0 last:border-0">
      <div className={ROW}>
        <div className="group/field flex min-w-0 items-center gap-1.5">
          {removable ? <EditablePanelTitle title={title} placeholder="Untitled skill section" ariaLabel="Skill section title" onSave={(next) => onRenameGroup(id, next)} /> : <EditablePanelTitle title={title} placeholder="Other skills" ariaLabel="Other skills title" onSave={onRenameUngrouped} />}
          {removable ? <IconTooltip label="Remove skill section"><button type="button" onClick={() => onRemoveGroup(id)} aria-label="Remove skill section" className={FIELD_HOVER_CONTROL}><Trash2 className="size-3.5" /></button></IconTooltip> : null}
        </div>
        <div>
          <div className="space-y-1.5">
            {rows.map((skill) => <div key={skill.id} draggable onDragStart={(event) => { event.dataTransfer.setData("application/x-folio-skill", skill.id); event.dataTransfer.effectAllowed = "move"; setDraggingSkill(skill.id); }} onDragEnd={() => { setDraggingSkill(null); setDropSkill(null); }} onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = "move"; if (draggingSkill !== skill.id) setDropSkill(skill.id); }} onDrop={(event) => { event.preventDefault(); event.stopPropagation(); const dragged = event.dataTransfer.getData("application/x-folio-skill"); if (dragged && dragged !== skill.id) onMoveSkill(dragged, destination, skill.id); setDraggingSkill(null); setDropSkill(null); }} className={cn("group/skill relative flex items-start gap-1.5 rounded-[6px] transition-opacity", draggingSkill === skill.id ? "cursor-grabbing opacity-40" : "cursor-grab")}>{dropSkill === skill.id ? <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-1 z-10 h-[2px] bg-brand" /> : null}<TextBox defaultValue={skill.name} aria-label="Skill" className={FIELD_WIDTH} onBlur={(event) => { if (event.target.value !== skill.name) onSave(skill.id, event.target.value); }} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} /><div className={ACTION_RAIL}><IconTooltip label="Drag skill"><span className="grid size-6 shrink-0 cursor-grab place-items-center rounded-[6px] text-n35 opacity-0 transition-opacity group-hover/skill:opacity-60 active:cursor-grabbing"><GripVertical className="size-3.5" /></span></IconTooltip><IconTooltip label={`Remove ${skill.name || "skill"}`}><button type="button" onClick={() => onRemoveSkill(skill.id)} aria-label={`Remove ${skill.name || "skill"}`} className="grid size-6 place-items-center rounded-[6px] text-n35 opacity-0 outline-none transition-colors group-hover/skill:opacity-100 hover:bg-n92 hover:text-content focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand/45"><Trash2 className="size-3.5" /></button></IconTooltip></div></div>)}
          </div>
          <button type="button" onClick={() => onAddSkill(removable ? id : "")} className={cn(GHOST_ADD_BUTTON, "mt-1")}><Plus className="size-3.5" />Add skill</button>
        </div>
      </div>
    </div>
  );
  };
  return <div>{groups.map((item) => group(item.id, item.title, groupRows(item.id)))}{ungrouped.length || !groups.length ? group("ungrouped", ungroupedTitle, ungrouped, false) : null}</div>;
}

/** The rows the schema never knew about, in the row language of the ones it did. */
function ExtraFields({ fields, divided, empty, onAdd, onEdit, onRemove, onDuplicate, onHide, hiddenIds }: {
  fields: ProfileField[];
  divided: boolean;
  empty?: string;
  onAdd?: () => void;
  onEdit: (id: string, patch: Partial<ProfileField>) => void;
  onRemove: (id: string) => void;
  onDuplicate: (id: string) => void;
  onHide: (id: string) => void;
  hiddenIds: string[];
}) {
  return (
    <div className={cn(divided && fields.length > 0 && "mt-3 border-t border-n92 pt-3")}>
      {!fields.length && empty ? <p className="py-2 text-[11px] text-n35">{empty}</p> : null}
      {fields.map((field) => (
        <div key={field.id} className={cn(ROW, "group", hiddenIds.includes(field.id) && "opacity-45")}>
          <input
            defaultValue={field.label}
            aria-label="Field label"
            placeholder="Label"
            className={EDITABLE_LABEL}
            onBlur={(event) => { if (event.target.value !== field.label) onEdit(field.id, { label: event.target.value }); }}
            onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
          />
          <div className="flex items-start gap-1.5">
            <TextBox
              defaultValue={field.value}
              aria-label={field.label || "Field value"}
              className={FIELD_WIDTH}
              onBlur={(event) => { if (event.target.value !== field.value) onEdit(field.id, { value: event.target.value }); }}
              onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
            />
            <div className={ACTION_RAIL}><IconTooltip label={hiddenIds.includes(field.id) ? "Show field" : "Hide field"}><button type="button" onClick={() => onHide(field.id)} aria-label={hiddenIds.includes(field.id) ? "Show field" : "Hide field"} className={HOVER_CONTROL}>{hiddenIds.includes(field.id) ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</button></IconTooltip><IconTooltip label="Duplicate field"><button type="button" onClick={() => onDuplicate(field.id)} aria-label="Duplicate field" className={HOVER_CONTROL}><Copy className="size-3.5" /></button></IconTooltip><IconTooltip label="Remove field"><button type="button" onClick={() => onRemove(field.id)} aria-label="Remove field" className={HOVER_CONTROL}><Trash2 className="size-3.5" /></button></IconTooltip></div>
          </div>
        </div>
      ))}
      {onAdd ? <button type="button" onClick={onAdd} className={cn(GHOST_ADD_BUTTON, "ml-[136px] mt-1")}><Plus className="size-3.5" aria-hidden="true" />Add field</button> : null}
    </div>
  );
}

/** Each record is a block of fields with a rule under it — one per record, not
 *  one per section, so a long list stays legible as separate people/jobs. */
function Records<T extends { id: string }>({ items, empty, render, addLabel, onAdd, onMove, showMoveHandle = false }: {
  items: T[];
  empty: string;
  render: (item: T, controls: { collapsed: boolean; onToggleCollapse: () => void }) => ReactNode;
  addLabel?: string;
  onAdd?: () => void;
  onMove?: (id: string, beforeId?: string) => void;
  showMoveHandle?: boolean;
}) {
  const [collapsedIds, setCollapsedIds] = useState<string[]>([]);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropId, setDropId] = useState<string | null>(null);
  return (
    <div>
      {!items.length ? <p className="py-2 text-[11px] text-n35">{empty}</p> : null}
      {items.map((item, index) => (
        <div key={item.id} draggable={Boolean(onMove)} onDragStart={(event) => { if (!onMove) return; event.dataTransfer.setData("application/x-folio-record", item.id); event.dataTransfer.effectAllowed = "move"; setDraggingId(item.id); }} onDragEnd={() => { setDraggingId(null); setDropId(null); }} onDragOver={(event) => { if (!onMove) return; event.preventDefault(); event.dataTransfer.dropEffect = "move"; if (draggingId !== item.id) setDropId(item.id); }} onDrop={(event) => { if (!onMove) return; event.preventDefault(); const dragged = event.dataTransfer.getData("application/x-folio-record"); if (dragged && dragged !== item.id) onMove(dragged, item.id); setDraggingId(null); setDropId(null); }} className={cn("group/record relative py-3", onMove && "cursor-grab active:cursor-grabbing", draggingId === item.id && "opacity-40", index < items.length - 1 && "border-b border-n92", index === 0 && "pt-0")}>
          {dropId === item.id ? <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[2px] bg-brand" /> : null}
          {showMoveHandle && onMove ? <IconTooltip label="Drag to reorder"><span aria-hidden="true" className="absolute right-[30px] top-1 grid size-6 cursor-grab place-items-center rounded-[6px] text-n35 opacity-0 transition-opacity group-hover/record:opacity-60 active:cursor-grabbing"><GripVertical className="size-3.5" /></span></IconTooltip> : null}
          {render(item, { collapsed: collapsedIds.includes(item.id), onToggleCollapse: () => setCollapsedIds((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id]) })}
        </div>
      ))}
      {addLabel && onAdd ? <button type="button" onClick={onAdd} className={cn(ADD_BUTTON, items.length && "mt-3")}><Plus className="size-3.5" />{addLabel}</button> : null}
    </div>
  );
}

/** Primary record names use the same quiet click-to-edit treatment as headings. */
function RecordTitleField({ label, value, onSave, onRemove, collapsed, onToggleCollapse }: {
  label: string;
  value: string;
  onSave: (value: string) => void;
  onRemove: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}) {
  return (
    <div className="group/field flex min-w-0 items-center gap-1.5 py-1">
      <EditablePanelTitle title={value} placeholder={`Untitled ${label.toLowerCase()}`} ariaLabel={label} onSave={onSave} />
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <IconTooltip label="Drag to reorder"><span className="grid size-6 cursor-grab place-items-center rounded-[6px] text-n35 opacity-0 transition-opacity group-hover/field:opacity-60 active:cursor-grabbing"><GripVertical className="size-3.5" /></span></IconTooltip>
        <IconTooltip label={`Remove ${label.toLowerCase()}`}><button type="button" onClick={onRemove} aria-label={`Remove ${label.toLowerCase()}`} className={FIELD_HOVER_CONTROL}><Trash2 className="size-3.5" /></button></IconTooltip>
        <IconTooltip label={collapsed ? "Expand" : "Collapse"}><button type="button" onClick={onToggleCollapse} aria-label={collapsed ? "Expand record" : "Collapse record"} className={FIELD_HOVER_CONTROL}>{collapsed ? <ChevronDown className="size-3.5" /> : <ChevronUp className="size-3.5" />}</button></IconTooltip>
      </div>
    </div>
  );
}

function Field({ label, value, onSave, multiline = false, rows = 3, hint, onRemove, removeLabel }: {
  label: string;
  value: string;
  onSave: (value: string) => void;
  multiline?: boolean;
  rows?: number;
  hint?: string;
  onRemove?: () => void;
  removeLabel?: string;
}) {
  // Uncontrolled: the vault actions revalidate `/compose`, and a controlled
  // value fed from that round trip would fight whatever is being typed.
  const commit = (next: string) => { if (next !== value) onSave(next); };
  const visibility = useContext(FieldVisibilityContext);
  const isHidden = visibility?.hiddenIds.includes(label) ?? false;
  if (isHidden) {
    return <div className={ROW}><span className={ROW_LABEL}>{label}</span><button type="button" onClick={() => visibility?.toggle(label)} className="h-[27px] text-left text-[11px] text-n35 hover:text-content">Show hidden field</button></div>;
  }
  return (
    <div className={cn(ROW, "group")}>
      <span className={ROW_LABEL}>{label}</span>
      <div className="flex min-w-0 items-start gap-1.5">
        {multiline ? (
          <TextArea rows={rows} defaultValue={value} aria-label={label} placeholder={hint} className={FIELD_WIDTH} onBlur={(event) => commit(event.target.value)} />
        ) : (
          <TextBox defaultValue={value} aria-label={label} placeholder={hint} className={FIELD_WIDTH} onBlur={(event) => commit(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />
        )}
        <div className={ACTION_RAIL}>{visibility ? <IconTooltip label={`Hide ${label}`}><button type="button" onClick={() => visibility.toggle(label)} aria-label={`Hide ${label}`} className={HOVER_CONTROL}><Eye className="size-3.5" /></button></IconTooltip> : null}{onRemove ? <IconTooltip label={removeLabel ?? `Remove ${label}`}><button type="button" onClick={onRemove} aria-label={removeLabel ?? `Remove ${label}`} className={HOVER_CONTROL}><Trash2 className="size-3.5" /></button></IconTooltip> : null}</div>
      </div>
    </div>
  );
}
