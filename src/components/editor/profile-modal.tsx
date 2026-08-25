"use client";

import { useState, useTransition, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { BriefcaseBusiness, FolderKanban, GraduationCap, Link2, Sparkles, UserRound, X } from "lucide-react";
import type { Achievement, Vault } from "@/lib/types";
import { cn, dateRange } from "@/lib/utils";
import { updateAchievement, updateLink, updateProfile, updateStructuredText } from "@/app/(app)/vault/actions";
import { TextArea, TextBox } from "./editor-ui";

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
const ROW = "grid grid-cols-[120px_minmax(0,1fr)] items-start gap-4 py-1";
const ROW_LABEL = "pt-1.5 text-[11px] font-medium text-content";
/** `TextBox`/`TextArea` are sized for the narrow inspector; here there is room. */
const FIELD_WIDTH = "w-full";

const SECTIONS = [
  ["profile", "Profile", UserRound],
  ["links", "Links", Link2],
  ["experience", "Experience", BriefcaseBusiness],
  ["projects", "Projects", FolderKanban],
  ["skills", "Skills", Sparkles],
  ["education", "Education", GraduationCap],
] as const;

type SectionId = (typeof SECTIONS)[number][0];

export function ProfileModal({ vault, trigger }: { vault: Vault; trigger: ReactNode }) {
  const [section, setSection] = useState<SectionId>("profile");
  const [, startTransition] = useTransition();
  const profileId = vault.profile.id;

  const post = (action: (data: FormData) => Promise<void>, entries: Record<string, string>) => {
    const fd = new FormData();
    for (const [key, value] of Object.entries(entries)) fd.set(key, value);
    startTransition(() => { void action(fd); });
  };
  const saveProfile = (field: string, value: string) =>
    post(updateProfile, { profile_id: profileId, [field]: value });
  const saveLink = (id: string, field: "label" | "url", value: string) =>
    post(updateLink, { profile_id: profileId, id, [field]: value });
  const saveText = (kind: string, id: string, field: string, value: string) =>
    post(updateStructuredText, { profile_id: profileId, kind, id, field, value });
  const saveAchievement = (id: string, field: "headline" | "detail", value: string) =>
    post(updateAchievement, { id, [field]: value });

  const evidenceFor = (predicate: (item: Achievement) => boolean) => vault.achievements.filter(predicate);

  const evidenceList = (items: Achievement[]) => items.length ? (
    <div className="mt-2 space-y-2 border-l border-n92 pl-3">
      {items.map((item) => (
        <div key={item.id}>
          <div className={ROW}>
            <span className={ROW_LABEL}>Evidence</span>
            <TextArea rows={2} defaultValue={item.headline} aria-label="Evidence headline" className={FIELD_WIDTH} onBlur={(event) => { if (event.target.value !== item.headline) saveAchievement(item.id, "headline", event.target.value); }} />
          </div>
          <div className={ROW}>
            <span className={cn(ROW_LABEL, "text-n35")}>Detail</span>
            <TextArea rows={2} defaultValue={item.detail} aria-label="Evidence detail" placeholder="The story behind the line" className={FIELD_WIDTH} onBlur={(event) => { if (event.target.value !== item.detail) saveAchievement(item.id, "detail", event.target.value); }} />
          </div>
        </div>
      ))}
    </div>
  ) : null;

  const body = (() => {
    switch (section) {
      case "profile":
        return (
          <Records
            items={[vault.profile]}
            empty="No profile yet."
            render={(profile) => (
              <>
                <Field label="Name" value={profile.full_name} onSave={(value) => saveProfile("full_name", value)} />
                <Field label="Headline" value={profile.headline} onSave={(value) => saveProfile("headline", value)} />
                <Field label="Summary" value={profile.summary} multiline rows={5} onSave={(value) => saveProfile("summary", value)} />
                <Field label="Location" value={profile.location} onSave={(value) => saveProfile("location", value)} />
                <Field label="Email" value={profile.email} onSave={(value) => saveProfile("email", value)} />
                <Field label="Phone" value={profile.phone} onSave={(value) => saveProfile("phone", value)} />
                <Field label="Website" value={profile.website} onSave={(value) => saveProfile("website", value)} />
              </>
            )}
          />
        );
      case "links":
        return (
          <Records
            items={vault.links}
            empty="No links yet."
            render={(link) => (
              <>
                <Field label="Label" value={link.label} onSave={(value) => saveLink(link.id, "label", value)} />
                <Field label="URL" value={link.url} onSave={(value) => saveLink(link.id, "url", value)} />
              </>
            )}
          />
        );
      case "experience":
        return (
          <Records
            items={vault.roles}
            empty="No roles yet."
            render={(role) => (
              <>
                <Field label="Company" value={role.company} onSave={(value) => saveText("role", role.id, "company", value)} />
                <Field label="Title" value={role.title} onSave={(value) => saveText("role", role.id, "title", value)} />
                <Field label="Location" value={role.location} onSave={(value) => saveText("role", role.id, "location", value)} />
                <Field label="Dates" value={dateRange(role.start_date, role.end_date)} hint="Mar 2021 — Present" onSave={(value) => saveText("role", role.id, "dates", value)} />
                {evidenceList(evidenceFor((item) => item.role_id === role.id && !item.project_id))}
              </>
            )}
          />
        );
      case "projects":
        return (
          <Records
            items={vault.projects}
            empty="No projects yet."
            render={(project) => (
              <>
                <Field label="Name" value={project.name} onSave={(value) => saveText("project", project.id, "name", value)} />
                <Field label="Your role" value={project.your_role} onSave={(value) => saveText("project", project.id, "your_role", value)} />
                <Field label="Summary" value={project.summary} multiline rows={3} onSave={(value) => saveText("project", project.id, "summary", value)} />
                <Field label="Dates" value={project.start_date ? dateRange(project.start_date, project.end_date) : ""} hint="Mar 2021 — Present" onSave={(value) => saveText("project", project.id, "dates", value)} />
                {evidenceList(evidenceFor((item) => item.project_id === project.id))}
              </>
            )}
          />
        );
      case "skills":
        return (
          <Records
            items={vault.skills}
            empty="No skills yet."
            // A skill is one editable word, so its category carries the label
            // slot rather than a row that would only ever read "Name".
            render={(skill) => (
              <Field label={SKILL_CATEGORIES[skill.category] ?? "Skill"} value={skill.name} onSave={(value) => saveText("skill", skill.id, "name", value)} />
            )}
          />
        );
      case "education":
        return (
          <Records
            items={vault.education}
            empty="No education yet."
            render={(entry) => (
              <>
                <Field label="School" value={entry.school} onSave={(value) => saveText("education", entry.id, "school", value)} />
                <Field label="Degree" value={entry.degree} onSave={(value) => saveText("education", entry.id, "degree", value)} />
                <Field label="Field" value={entry.field} onSave={(value) => saveText("education", entry.id, "field", value)} />
                <Field label="Dates" value={entry.start_date ? dateRange(entry.start_date, entry.end_date) : ""} hint="Sep 2016 — Jun 2020" onSave={(value) => saveText("education", entry.id, "dates", value)} />
              </>
            )}
          />
        );
    }
  })();

  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[min(760px,calc(100dvh-32px))] w-[min(900px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[16px] border border-n92 bg-white shadow-2xl focus:outline-none">
          <header className="flex items-start justify-between border-b border-n92 px-5 py-4">
            <div>
              <Dialog.Title className="text-[18px] font-semibold">Profile</Dialog.Title>
              <Dialog.Description className="mt-1 text-[11px] text-n35">Your master resume. Every targeted resume is composed from what you keep here, and edits save as you leave each field.</Dialog.Description>
            </div>
            <Dialog.Close aria-label="Close profile" className="grid size-8 place-items-center rounded-[7px] text-n35 hover:bg-n95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/45"><X className="size-4" /></Dialog.Close>
          </header>
          <div className="grid min-h-0 flex-1 grid-cols-[180px_minmax(0,1fr)] divide-x divide-n92">
            <nav className="space-y-0.5 overflow-y-auto p-2.5" aria-label="Profile sections">
              {SECTIONS.map(([id, label, Icon]) => {
                const current = id === section;
                return (
                  <button key={id} type="button" onClick={() => setSection(id)} aria-current={current ? "true" : undefined} className={cn(NAV_ITEM, current ? "bg-sel text-content" : NAV_ITEM_IDLE)}>
                    <Icon className="size-3.5 text-n35" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
            {/* Remounting on section change resets every uncommitted draft, so a
                field never shows the value of the record it replaced. */}
            <section key={section} className="min-h-0 overflow-y-auto overscroll-contain px-5 py-4">{body}</section>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const SKILL_CATEGORIES: Record<string, string> = {
  language: "Language",
  framework: "Framework",
  tool: "Tool",
  platform: "Platform",
  domain: "Domain",
  craft: "Craft",
  leadership: "Leadership",
};

/** Each record is a block of fields with a rule under it — one per record, not
 *  one per section, so a long list stays legible as separate people/jobs. */
function Records<T extends { id: string }>({ items, empty, render }: {
  items: T[];
  empty: string;
  render: (item: T) => ReactNode;
}) {
  if (!items.length) return <p className="py-2 text-[11px] text-n35">{empty}</p>;
  return (
    <div>
      {items.map((item, index) => (
        <div key={item.id} className={cn("py-3", index < items.length - 1 && "border-b border-n92", index === 0 && "pt-0")}>
          {render(item)}
        </div>
      ))}
    </div>
  );
}

function Field({ label, value, onSave, multiline = false, rows = 3, hint }: {
  label: string;
  value: string;
  onSave: (value: string) => void;
  multiline?: boolean;
  rows?: number;
  hint?: string;
}) {
  // Uncontrolled: the vault actions revalidate `/compose`, and a controlled
  // value fed from that round trip would fight whatever is being typed.
  const commit = (next: string) => { if (next !== value) onSave(next); };
  return (
    <div className={ROW}>
      <span className={ROW_LABEL}>{label}</span>
      {multiline ? (
        <TextArea rows={rows} defaultValue={value} aria-label={label} placeholder={hint} className={FIELD_WIDTH} onBlur={(event) => commit(event.target.value)} />
      ) : (
        <TextBox defaultValue={value} aria-label={label} placeholder={hint} className={FIELD_WIDTH} onBlur={(event) => commit(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />
      )}
    </div>
  );
}
