"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { BriefcaseBusiness, FolderKanban, GraduationCap, Link2, Plus, Sparkles, SquareDashed, Trash2, UserRound, X } from "lucide-react";
import { EMPTY_PROFILE_EXTRAS, type Achievement, type ProfileExtras, type ProfileField, type Vault } from "@/lib/types";
import { cn, dateRange } from "@/lib/utils";
import { updateLink, updateProfile, updateProfileExtras, updateStructuredText } from "@/app/(app)/vault/actions";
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
const ADD_BUTTON = "inline-flex h-7 items-center gap-1.5 rounded-[6px] border border-n92 px-2 text-[11px] font-medium text-n35 outline-none transition-colors hover:bg-n95 hover:text-content focus-visible:ring-2 focus-visible:ring-brand/45";
const ICON_BUTTON = "mt-0.5 grid size-6 shrink-0 place-items-center rounded-[6px] text-n35 outline-none transition-colors hover:bg-n95 hover:text-content focus-visible:ring-2 focus-visible:ring-brand/45";
/** A label the person writes: reads as a label until it is being edited. */
const EDITABLE_LABEL = "h-[27px] w-full rounded-[6px] border border-transparent bg-transparent px-1.5 text-[11px] font-medium text-content outline-none transition-colors placeholder:text-n80 hover:border-n92 focus:border-n92 focus-visible:ring-2 focus-visible:ring-brand/45";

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
  /** A built-in section key, or a custom section's id. */
  const [section, setSection] = useState<string>("profile");
  const [extras, setExtras] = useState<ProfileExtras>(vault.profile.extras ?? EMPTY_PROFILE_EXTRAS);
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
  const renameSection = (id: string, title: string) =>
    editExtras((current) => ({
      ...current,
      sections: current.sections.map((item) => (item.id === id ? { ...item, title } : item)),
    }));
  const removeSection = (id: string) => {
    editExtras((current) => {
      const fields = { ...current.fields };
      delete fields[id];
      return { sections: current.sections.filter((item) => item.id !== id), fields };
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

  const descriptionsFor = (predicate: (item: Achievement) => boolean) =>
    vault.achievements.filter(predicate).map((item, index) => {
      const label = `Description ${index + 1}`;
      return (
        <div key={item.id} className={ROW}>
          <span className={ROW_LABEL}>{label}</span>
          <TextArea rows={2} defaultValue={item.headline} aria-label={label} className={FIELD_WIDTH} onBlur={(event) => { if (event.target.value !== item.headline) saveText("achievement", item.id, "headline", event.target.value); }} />
        </div>
      );
    });

  const custom = extras.sections.find((item) => item.id === section);

  const body = custom ? null : (() => {
    switch (section as SectionId) {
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
                {descriptionsFor((item) => item.role_id === role.id && !item.project_id)}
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
                {descriptionsFor((item) => item.project_id === project.id)}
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
        {/* Fixed height, not max-height: a dialog that resized per section moved
            the nav out from under the pointer mid-click. */}
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex h-[min(680px,calc(100dvh-40px))] w-[min(900px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[16px] border border-n92 bg-white shadow-2xl focus:outline-none">
          <header className="flex shrink-0 items-start justify-between border-b border-n92 px-5 py-4">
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
              <div aria-hidden="true" className="my-1.5 border-t border-n92" />
              {extras.sections.map(({ id, title }) => {
                const current = id === section;
                return (
                  <button key={id} type="button" onClick={() => setSection(id)} aria-current={current ? "true" : undefined} className={cn(NAV_ITEM, current ? "bg-sel text-content" : NAV_ITEM_IDLE)}>
                    <SquareDashed className="size-3.5 shrink-0 text-n35" aria-hidden="true" />
                    <span className="truncate">{title || "Untitled section"}</span>
                  </button>
                );
              })}
              <button type="button" onClick={addSection} className={cn(NAV_ITEM, "text-n35 hover:bg-n95 hover:text-content")}>
                <Plus className="size-3.5" aria-hidden="true" />
                <span>Add section</span>
              </button>
            </nav>
            {/* Remounting on section change resets every uncommitted draft, so a
                field never shows the value of the record it replaced. */}
            <section key={section} className="min-h-0 overflow-y-auto overscroll-contain px-5 py-4">
              {custom ? (
                <div className="mb-2 flex items-center gap-2">
                  <input
                    defaultValue={custom.title}
                    aria-label="Section title"
                    placeholder="Untitled section"
                    className="h-8 min-w-0 flex-1 rounded-[6px] border border-transparent bg-transparent px-1.5 text-[13px] font-semibold text-content outline-none transition-colors placeholder:text-n80 hover:border-n92 focus:border-n92 focus-visible:ring-2 focus-visible:ring-brand/45"
                    onBlur={(event) => { if (event.target.value !== custom.title) renameSection(custom.id, event.target.value); }}
                    onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
                  />
                  <button type="button" onClick={() => removeSection(custom.id)} aria-label="Remove section" className={cn(ICON_BUTTON, "mt-0")}><Trash2 className="size-3.5" /></button>
                </div>
              ) : null}
              {body}
              <ExtraFields
                fields={extras.fields[section] ?? []}
                divided={!custom}
                empty={custom ? "No fields yet." : undefined}
                onAdd={() => addField(section)}
                onEdit={(id, patch) => editField(section, id, patch)}
                onRemove={(id) => removeField(section, id)}
              />
            </section>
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

/** The rows the schema never knew about, in the row language of the ones it did. */
function ExtraFields({ fields, divided, empty, onAdd, onEdit, onRemove }: {
  fields: ProfileField[];
  divided: boolean;
  empty?: string;
  onAdd: () => void;
  onEdit: (id: string, patch: Partial<ProfileField>) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className={cn(divided && "mt-3 border-t border-n92 pt-3")}>
      {!fields.length && empty ? <p className="py-2 text-[11px] text-n35">{empty}</p> : null}
      {fields.map((field) => (
        <div key={field.id} className={ROW}>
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
            <button type="button" onClick={() => onRemove(field.id)} aria-label="Remove field" className={ICON_BUTTON}><Trash2 className="size-3.5" /></button>
          </div>
        </div>
      ))}
      <button type="button" onClick={onAdd} className={cn(ADD_BUTTON, "mt-2")}>
        <Plus className="size-3.5" aria-hidden="true" />
        <span>Add field</span>
      </button>
    </div>
  );
}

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
