"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  ChevronsUpDown,
  Eye,
  EyeOff,
  FolderClosed,
  GraduationCap,
  GripVertical,
  Layers,
  Text,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PanelLabel, RowIconButton, TreeRow } from "./editor-ui";
import { BEHAVIORS } from "@/lib/engine/behaviors";
import type { LayoutBehavior, Resume, SectionKey, Vault } from "@/lib/types";

const META: Record<
  SectionKey | "profile",
  { label: string; icon: React.ReactNode; group?: boolean }
> = {
  profile: { label: "Profile", icon: <User className="size-4" /> },
  summary: { label: "Summary", icon: <Text className="size-4" /> },
  experience: {
    label: "Experience",
    icon: <FolderClosed className="size-4" />,
    group: true,
  },
  projects: {
    label: "Selected work",
    icon: <FolderClosed className="size-4" />,
    group: true,
  },
  skills: { label: "Skills", icon: <Layers className="size-4" /> },
  education: { label: "Education", icon: <GraduationCap className="size-4" /> },
};

export type Selection =
  | { kind: "profile" }
  | { kind: "section"; key: SectionKey }
  | { kind: "role"; id: string }
  | { kind: "project"; id: string }
  | { kind: "point"; id: string }
  | { kind: "profileLink"; id: string };

export function SectionsPanel({
  vault,
  resume,
  resumes,
  behavior,
  order,
  hidden,
  onReorder,
  onToggleHidden,
  selection,
  onSelect,
  onPeek,
  peeked,
}: {
  vault: Vault;
  resume: Resume;
  resumes: Resume[];
  behavior: LayoutBehavior;
  order: SectionKey[];
  hidden: SectionKey[];
  onReorder: (next: SectionKey[]) => void;
  onToggleHidden: (key: SectionKey) => void;
  selection: Selection;
  onSelect: (s: Selection) => void;
  onPeek: (id: string | null) => void;
  peeked: string | null;
}) {
  const router = useRouter();
  const [dragging, setDragging] = useState<SectionKey | null>(null);
  const [over, setOver] = useState<{
    key: SectionKey;
    edge: "top" | "bottom";
  } | null>(null);

  const spec = BEHAVIORS[behavior];
  // The tree lists everything the behavior can render, including sections the
  // user has hidden — otherwise there would be no way to bring one back.
  const available = spec.layout.order;
  const ordered = [
    ...order.filter((k) => available.includes(k)),
    ...available.filter((k) => !order.includes(k)),
  ];

  const isHidden = (k: SectionKey) => hidden.includes(k);

  // The dragged key travels on the DataTransfer rather than in React state:
  // state has not necessarily flushed by the time `drop` fires.
  const drop = (
    target: SectionKey,
    source: SectionKey,
    edge: "top" | "bottom",
  ) => {
    setDragging(null);
    setOver(null);
    if (!source || source === target || !available.includes(source)) return;

    const next = ordered.filter((k) => k !== source);
    const at = next.indexOf(target) + (edge === "bottom" ? 1 : 0);
    next.splice(at, 0, source);
    onReorder(next);
  };

  /** Which half of the row the pointer is over, so an item can land last. */
  const edgeFor = (e: React.DragEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return e.clientY > r.top + r.height / 2 ? "bottom" : "top";
  };

  return (
    <aside className="flex w-[200px] shrink-0 flex-col border-r border-n95 bg-n100">
      {/* --- resume switcher --- */}
      <div className="relative flex items-center gap-2 border-b border-n92 p-3">
        <span className="size-6 shrink-0 rounded-full bg-gradient-to-br from-n80 to-n92 ring-1 ring-n92" />
        <span className="min-w-0 flex-1 truncate text-[12px] text-black">
          {resume.target_company || resume.title || "Untitled"}
        </span>
        <ChevronsUpDown className="size-4 shrink-0 opacity-40" />
        <select
          aria-label="Switch resume"
          value={resume.id}
          onChange={(e) => router.push(`/compose/${e.target.value}`)}
          className="absolute inset-0 cursor-pointer opacity-0"
        >
          {resumes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.target_company || r.title || "Untitled"}
            </option>
          ))}
        </select>
      </div>

      {/* --- sections tree --- */}
      <div className="flex flex-col py-2">
        <PanelLabel>Sections</PanelLabel>

        <div className="flex flex-col px-1">
          <TreeRow
            label={META.profile.label}
            icon={META.profile.icon}
            active={selection.kind === "profile"}
            onSelect={() => onSelect({ kind: "profile" })}
          />

          {ordered.map((key) => {
            const meta = META[key];
            const children =
              key === "experience"
                ? vault.roles.map((r) => ({ id: r.id, label: r.company }))
                : key === "projects"
                  ? vault.projects.map((p) => ({ id: p.id, label: p.name }))
                  : [];

            return (
              <div key={key}>
                <TreeRow
                  label={meta.label}
                  icon={meta.icon}
                  grip={<GripVertical className="size-4" />}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", key);
                    e.dataTransfer.effectAllowed = "move";
                    setDragging(key);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    setOver({ key, edge: edgeFor(e) });
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    drop(
                      key,
                      e.dataTransfer.getData("text/plain") as SectionKey,
                      edgeFor(e),
                    );
                  }}
                  dropEdge={
                    over?.key === key && dragging !== key ? over.edge : null
                  }
                  active={selection.kind === "section" && selection.key === key}
                  dimmed={isHidden(key)}
                  onSelect={() => onSelect({ kind: "section", key })}
                  controls={
                    <RowIconButton
                      label={isHidden(key) ? `Show ${meta.label}` : `Hide ${meta.label}`}
                      // Persistently visible when hidden or selected, matching
                      // the design; otherwise it appears on hover.
                      active={
                        isHidden(key) ||
                        (selection.kind === "section" && selection.key === key)
                      }
                      onClick={() => onToggleHidden(key)}
                    >
                      {isHidden(key) ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </RowIconButton>
                  }
                />

                {!isHidden(key) &&
                  children.map((c) => {
                    const sel =
                      (key === "experience" &&
                        selection.kind === "role" &&
                        selection.id === c.id) ||
                      (key === "projects" &&
                        selection.kind === "project" &&
                        selection.id === c.id);

                    return (
                      <TreeRow
                        key={c.id}
                        label={c.label}
                        depth={1}
                        icon={<Briefcase className="size-4" />}
                        active={sel}
                        onSelect={() =>
                          onSelect(
                            key === "experience"
                              ? { kind: "role", id: c.id }
                              : { kind: "project", id: c.id },
                          )
                        }
                        controls={
                          <RowIconButton
                            label="Highlight on the page"
                            active={peeked === c.id}
                            onClick={() => onPeek(peeked === c.id ? null : c.id)}
                          >
                            <Eye
                              className={cn(
                                "size-4",
                                peeked === c.id && "text-brand",
                              )}
                            />
                          </RowIconButton>
                        }
                      />
                    );
                  })}
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
