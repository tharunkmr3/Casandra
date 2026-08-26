"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { BriefcaseBusiness, Check, FolderKanban, GraduationCap, LoaderCircle, Plus, Sparkles, Trash2, Upload, UserRound, X } from "lucide-react";
import { createProfile } from "@/app/(app)/vault/actions";
import { EMPTY_PROFILE_IMPORT, type ImportedEducation, type ImportedProject, type ImportedRole, type ProfileImportDraft } from "@/lib/profile-import";
import { cn } from "@/lib/utils";
import { ProfileImportPanel } from "./profile-import-panel";

const NAV_ITEM = "flex h-8 w-full items-center gap-2 rounded-[7px] px-2.5 text-left text-[11px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand/45";
const ROW = "grid grid-cols-[120px_minmax(0,1fr)] items-start gap-4 py-1 pl-1.5";
const LABEL = "pt-1.5 text-[11px] font-medium text-content";
const INPUT = "h-[29px] w-full rounded-[6px] border border-n92 bg-white px-2.5 text-[11.5px] text-content outline-none transition-colors placeholder:text-n80 hover:border-n80 focus:border-brand focus:ring-2 focus:ring-brand/15";
const TEXTAREA = "w-full resize-y rounded-[6px] border border-n92 bg-white px-2.5 py-2 text-[11.5px] leading-relaxed text-content outline-none transition-colors placeholder:text-n80 hover:border-n80 focus:border-brand focus:ring-2 focus:ring-brand/15";
const ADD = "inline-flex h-7 items-center gap-1.5 rounded-[6px] px-1.5 text-[11px] font-medium text-n35 outline-none transition-colors hover:bg-n95 hover:text-content focus-visible:ring-2 focus-visible:ring-brand/45";
const REMOVE = "grid size-7 shrink-0 place-items-center rounded-[6px] text-n35 opacity-0 outline-none transition-colors group-hover:opacity-100 hover:bg-n92 hover:text-content focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand/45";

const SECTIONS = [
  ["import", "Import resume", Upload],
  ["profile", "Profile", UserRound],
  ["experience", "Experience", BriefcaseBusiness],
  ["projects", "Projects", FolderKanban],
  ["education", "Education", GraduationCap],
  ["skills", "Skills", Sparkles],
] as const;

type Section = (typeof SECTIONS)[number][0];

function freshDraft(): ProfileImportDraft {
  return {
    ...EMPTY_PROFILE_IMPORT,
    profile: { ...EMPTY_PROFILE_IMPORT.profile },
    links: [], roles: [], projects: [], education: [], skills: [],
  };
}

const month = (date: string | null) => date?.slice(0, 7) ?? "";
const dateFromMonth = (value: string) => value ? `${value}-01` : null;

export function CreateProfileModal({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const [section, setSection] = useState<Section>("import");
  const [draft, setDraft] = useState<ProfileImportDraft>(freshDraft);
  const [imported, setImported] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const close = (next: boolean) => {
    if (saving) return;
    setError("");
    onOpenChange(next);
  };
  const updateProfile = (field: keyof ProfileImportDraft["profile"], value: string) =>
    setDraft((current) => ({ ...current, profile: { ...current.profile, [field]: value } }));
  const updateRole = (id: string, patch: Partial<ImportedRole>) =>
    setDraft((current) => ({ ...current, roles: current.roles.map((role) => role.id === id ? { ...role, ...patch } : role) }));
  const updateProject = (id: string, patch: Partial<ImportedProject>) =>
    setDraft((current) => ({ ...current, projects: current.projects.map((project) => project.id === id ? { ...project, ...patch } : project) }));
  const updateEducation = (id: string, patch: Partial<ImportedEducation>) =>
    setDraft((current) => ({ ...current, education: current.education.map((entry) => entry.id === id ? { ...entry, ...patch } : entry) }));

  const applyImport = (next: ProfileImportDraft) => {
    setDraft((current) => ({
      profile: Object.fromEntries(Object.entries(current.profile).map(([key, value]) => [key, next.profile[key as keyof typeof next.profile] || value])) as ProfileImportDraft["profile"],
      links: next.links.length ? next.links : current.links,
      roles: next.roles.length ? next.roles : current.roles,
      projects: next.projects.length ? next.projects : current.projects,
      education: next.education.length ? next.education : current.education,
      skills: next.skills.length ? next.skills : current.skills,
    }));
    setImported(true);
    setSection("profile");
    return { ok: true };
  };

  const submit = async () => {
    if (saving) return;
    setSaving(true);
    setError("");
    const formData = new FormData();
    formData.set("draft", JSON.stringify(draft));
    const result = await createProfile(formData);
    if (!result.ok) {
      setSaving(false);
      setError(result.error);
      return;
    }
    onOpenChange(false);
    setDraft(freshDraft());
    setSection("import");
    setImported(false);
    router.push(`/compose?profile=${result.profileId}`);
    router.refresh();
  };

  const body = (() => {
    if (section === "import") return (
      <ProfileImportPanel
        description="We’ll extract readable details into the profile fields. Nothing is created until you review the result and choose Create profile."
        actionLabel="Use these details"
        onApply={applyImport}
      />
    );
    if (section === "profile") return (
      <div className="py-3">
        {imported ? <p className="mb-3 flex items-center gap-2 rounded-[7px] bg-mint-wash px-3 py-2 text-[10.5px] text-mint-ink"><Check className="size-3.5" aria-hidden="true" />Resume details added. Review anything that looks uncertain.</p> : null}
        <DraftField label="Name" value={draft.profile.full_name} onChange={(value) => updateProfile("full_name", value)} placeholder="Profile name" required />
        <DraftField label="Headline" value={draft.profile.headline} onChange={(value) => updateProfile("headline", value)} placeholder="Senior Product Designer" />
        <DraftField label="Summary" value={draft.profile.summary} onChange={(value) => updateProfile("summary", value)} placeholder="A concise professional summary" multiline />
        <DraftField label="Location" value={draft.profile.location} onChange={(value) => updateProfile("location", value)} placeholder="Vancouver, BC" />
        <DraftField label="Email" value={draft.profile.email} onChange={(value) => updateProfile("email", value)} placeholder="you@example.com" type="email" />
        <DraftField label="Phone" value={draft.profile.phone} onChange={(value) => updateProfile("phone", value)} placeholder="+1 604 555 0123" />
        <DraftField label="Website" value={draft.profile.website} onChange={(value) => updateProfile("website", value)} placeholder="https://portfolio.com" type="url" />
        <div className="mt-4 border-t border-n92 pt-3">
          <div className="mb-2 flex items-center justify-between"><h4 className="px-1.5 text-[11px] font-semibold text-content">Links</h4><button type="button" onClick={() => setDraft((current) => ({ ...current, links: [...current.links, { label: "", url: "" }] }))} className={ADD}><Plus className="size-3.5" />Add link</button></div>
          {draft.links.length ? draft.links.map((link, index) => <div key={`${index}-${link.url}`} className="group flex items-start gap-1.5 border-b border-n92 py-2 last:border-0"><div className="min-w-0 flex-1"><DraftField label="Label" value={link.label} onChange={(value) => setDraft((current) => ({ ...current, links: current.links.map((item, itemIndex) => itemIndex === index ? { ...item, label: value } : item) }))} placeholder="LinkedIn" /><DraftField label="URL" value={link.url} onChange={(value) => setDraft((current) => ({ ...current, links: current.links.map((item, itemIndex) => itemIndex === index ? { ...item, url: value } : item) }))} placeholder="https://" type="url" /></div><button type="button" onClick={() => setDraft((current) => ({ ...current, links: current.links.filter((_, itemIndex) => itemIndex !== index) }))} aria-label="Remove link" className={cn(REMOVE, "mt-1")}><Trash2 className="size-3.5" /></button></div>) : <Empty label="No links yet." />}
        </div>
      </div>
    );
    if (section === "experience") return (
      <RecordSection empty="No experience yet." addLabel="Add experience" onAdd={() => setDraft((current) => ({ ...current, roles: [...current.roles, { id: crypto.randomUUID(), company: "", title: "", location: "", start_date: "", end_date: null, summary: "", achievements: [] }] }))}>
        {draft.roles.map((role) => <Record key={role.id} title={role.company || role.title || "Untitled experience"} onRemove={() => setDraft((current) => ({ ...current, roles: current.roles.filter((item) => item.id !== role.id) }))}>
          <DraftField label="Company" value={role.company} onChange={(value) => updateRole(role.id, { company: value })} required />
          <DraftField label="Title" value={role.title} onChange={(value) => updateRole(role.id, { title: value })} required />
          <DraftField label="Location" value={role.location} onChange={(value) => updateRole(role.id, { location: value })} />
          <DateFields start={role.start_date} end={role.end_date} onStart={(value) => updateRole(role.id, { start_date: value ?? "" })} onEnd={(value) => updateRole(role.id, { end_date: value })} />
          <DraftField label="Summary" value={role.summary} onChange={(value) => updateRole(role.id, { summary: value })} multiline />
          <AchievementFields values={role.achievements} onChange={(achievements) => updateRole(role.id, { achievements })} />
        </Record>)}
      </RecordSection>
    );
    if (section === "projects") return (
      <RecordSection empty="No projects yet." addLabel="Add project" onAdd={() => setDraft((current) => ({ ...current, projects: [...current.projects, { id: crypto.randomUUID(), name: "", your_role: "", url: "", summary: "", start_date: null, end_date: null, achievements: [] }] }))}>
        {draft.projects.map((project) => <Record key={project.id} title={project.name || "Untitled project"} onRemove={() => setDraft((current) => ({ ...current, projects: current.projects.filter((item) => item.id !== project.id) }))}>
          <DraftField label="Name" value={project.name} onChange={(value) => updateProject(project.id, { name: value })} required />
          <DraftField label="Your role" value={project.your_role} onChange={(value) => updateProject(project.id, { your_role: value })} />
          <DraftField label="URL" value={project.url} onChange={(value) => updateProject(project.id, { url: value })} type="url" />
          <DateFields start={project.start_date} end={project.end_date} onStart={(value) => updateProject(project.id, { start_date: value })} onEnd={(value) => updateProject(project.id, { end_date: value })} />
          <DraftField label="Summary" value={project.summary} onChange={(value) => updateProject(project.id, { summary: value })} multiline />
          <AchievementFields values={project.achievements} onChange={(achievements) => updateProject(project.id, { achievements })} />
        </Record>)}
      </RecordSection>
    );
    if (section === "education") return (
      <RecordSection empty="No education yet." addLabel="Add education" onAdd={() => setDraft((current) => ({ ...current, education: [...current.education, { id: crypto.randomUUID(), school: "", degree: "", field: "", start_date: null, end_date: null }] }))}>
        {draft.education.map((entry) => <Record key={entry.id} title={entry.school || "Untitled education"} onRemove={() => setDraft((current) => ({ ...current, education: current.education.filter((item) => item.id !== entry.id) }))}>
          <DraftField label="School" value={entry.school} onChange={(value) => updateEducation(entry.id, { school: value })} required />
          <DraftField label="Degree" value={entry.degree} onChange={(value) => updateEducation(entry.id, { degree: value })} />
          <DraftField label="Field" value={entry.field} onChange={(value) => updateEducation(entry.id, { field: value })} />
          <DateFields start={entry.start_date} end={entry.end_date} onStart={(value) => updateEducation(entry.id, { start_date: value })} onEnd={(value) => updateEducation(entry.id, { end_date: value })} />
        </Record>)}
      </RecordSection>
    );
    return (
      <RecordSection empty="No skills yet." addLabel="Add skill" onAdd={() => setDraft((current) => ({ ...current, skills: [...current.skills, ""] }))}>
        {draft.skills.length ? <div className="space-y-1 py-3">{draft.skills.map((skill, index) => <div key={index} className="group flex items-center gap-1.5"><input value={skill} onChange={(event) => setDraft((current) => ({ ...current, skills: current.skills.map((item, itemIndex) => itemIndex === index ? event.target.value : item) }))} placeholder="Skill" aria-label={`Skill ${index + 1}`} className={INPUT} /><button type="button" onClick={() => setDraft((current) => ({ ...current, skills: current.skills.filter((_, itemIndex) => itemIndex !== index) }))} aria-label={`Remove skill ${index + 1}`} className={REMOVE}><Trash2 className="size-3.5" /></button></div>)}</div> : null}
      </RecordSection>
    );
  })();

  const title = SECTIONS.find(([id]) => id === section)?.[1] ?? "Profile";

  return (
    <Dialog.Root open={open} onOpenChange={close}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-black/45 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[91] flex h-[min(680px,calc(100dvh-40px))] w-[min(900px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[16px] border border-n92 bg-white shadow-2xl focus:outline-none">
          <header className="flex shrink-0 items-start justify-between border-b border-n92 px-5 py-4">
            <div><Dialog.Title className="text-[18px] font-semibold">New profile</Dialog.Title><Dialog.Description className="mt-1 max-w-[660px] text-[11px] text-n35">Create a separate master profile. Import a resume to start quickly, or fill in only the sections you need.</Dialog.Description></div>
            <Dialog.Close aria-label="Close new profile" className="grid size-8 place-items-center rounded-[7px] text-n35 outline-none hover:bg-n95 focus-visible:ring-2 focus-visible:ring-brand/45"><X className="size-4" /></Dialog.Close>
          </header>
          <div className="grid min-h-0 flex-1 grid-cols-[180px_minmax(0,1fr)] divide-x divide-n92">
            <nav className="space-y-0.5 overflow-y-auto p-2.5" aria-label="New profile sections">
              {SECTIONS.map(([id, label, Icon], index) => <div key={id}><button type="button" onClick={() => { setSection(id); setError(""); }} aria-current={section === id ? "true" : undefined} className={cn(NAV_ITEM, section === id ? "bg-sel text-content" : "text-n25 hover:bg-n95")}><Icon className="size-3.5 shrink-0 text-n35" aria-hidden="true" /><span className="min-w-0 flex-1 truncate">{label}</span>{id !== "import" ? <span className="text-[9.5px] tabular-nums text-n45">{id === "profile" ? (draft.profile.full_name ? 1 : 0) : id === "experience" ? draft.roles.length : id === "projects" ? draft.projects.length : id === "education" ? draft.education.length : draft.skills.length}</span> : null}</button>{index === 0 ? <div className="my-1.5 border-t border-n92" /> : null}</div>)}
            </nav>
            <section className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-4 pt-0">
              <div className="sticky top-0 z-10 -mx-5 flex min-h-10 items-center border-b border-n92 bg-white px-5 py-1"><h3 className="px-1.5 text-[13px] font-semibold text-content">{title}</h3></div>
              {body}
            </section>
          </div>
          <footer className="flex shrink-0 items-center gap-3 border-t border-n92 bg-n98 px-5 py-3">
            <p className="min-w-0 flex-1 text-[10.5px] text-n35">You can edit this profile later without changing your other profiles.</p>
            {error ? <p role="alert" className="max-w-[300px] text-right text-[10.5px] text-red-700">{error}</p> : null}
            <Dialog.Close asChild><button type="button" disabled={saving} className="h-8 rounded-[7px] px-3 text-[11px] font-medium text-n35 outline-none hover:bg-n92 focus-visible:ring-2 focus-visible:ring-brand/45 disabled:opacity-50">Cancel</button></Dialog.Close>
            <button type="button" onClick={() => void submit()} disabled={saving} className="inline-flex h-8 items-center gap-1.5 rounded-[7px] bg-content px-3.5 text-[11px] font-medium text-white outline-none hover:bg-n20 focus-visible:ring-2 focus-visible:ring-brand/45 focus-visible:ring-offset-2 disabled:opacity-55">{saving ? <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" /> : <Plus className="size-3.5" aria-hidden="true" />}{saving ? "Creating…" : "Create profile"}</button>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function DraftField({ label, value, onChange, placeholder, multiline = false, required = false, type = "text" }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; multiline?: boolean; required?: boolean; type?: string }) {
  return <label className={ROW}><span className={LABEL}>{label}{required ? <span className="ml-0.5 text-red-600">*</span> : null}</span>{multiline ? <textarea rows={4} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className={TEXTAREA} /> : <input type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className={INPUT} />}</label>;
}

function DateFields({ start, end, onStart, onEnd }: { start: string | null; end: string | null; onStart: (value: string | null) => void; onEnd: (value: string | null) => void }) {
  return <div className={ROW}><span className={LABEL}>Dates</span><div className="grid grid-cols-2 gap-2"><label><span className="sr-only">Start date</span><input type="month" value={month(start)} onChange={(event) => onStart(dateFromMonth(event.target.value))} className={INPUT} /></label><label><span className="sr-only">End date</span><input type="month" value={month(end)} onChange={(event) => onEnd(dateFromMonth(event.target.value))} aria-label="End date, leave blank for present" className={INPUT} /></label><span className="col-span-2 px-0.5 text-[9.5px] text-n45">Leave the end date blank for Present.</span></div></div>;
}

function AchievementFields({ values, onChange }: { values: string[]; onChange: (values: string[]) => void }) {
  return <div className={ROW}><span className={LABEL}>Achievements</span><div className="space-y-1.5">{values.map((value, index) => <div key={index} className="group flex items-start gap-1.5"><textarea rows={2} value={value} onChange={(event) => onChange(values.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} aria-label={`Achievement ${index + 1}`} className={TEXTAREA} /><button type="button" onClick={() => onChange(values.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove achievement ${index + 1}`} className={REMOVE}><Trash2 className="size-3.5" /></button></div>)}<button type="button" onClick={() => onChange([...values, ""])} className={ADD}><Plus className="size-3.5" />Add achievement</button></div></div>;
}

function RecordSection({ children, empty, addLabel, onAdd }: { children: ReactNode; empty: string; addLabel: string; onAdd: () => void }) {
  const hasChildren = Array.isArray(children) ? children.length > 0 : Boolean(children);
  return <div>{!hasChildren ? <Empty label={empty} /> : children}<button type="button" onClick={onAdd} className={cn(ADD, "my-3")}><Plus className="size-3.5" />{addLabel}</button></div>;
}

function Record({ title, onRemove, children }: { title: string; onRemove: () => void; children: ReactNode }) {
  return <section className="group border-b border-n92 py-3 first:pt-3"><div className="mb-1 flex items-center gap-2 px-1.5"><h4 className="min-w-0 flex-1 truncate text-[12px] font-semibold text-content">{title}</h4><button type="button" onClick={onRemove} aria-label={`Remove ${title}`} className={REMOVE}><Trash2 className="size-3.5" /></button></div>{children}</section>;
}

function Empty({ label }: { label: string }) {
  return <p className="py-4 text-[11px] text-n35">{label}</p>;
}
