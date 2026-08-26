"use client";

import { useEffect, useState } from "react";
import * as RadixPopover from "@radix-ui/react-popover";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowUpToLine,
  Check,
  ChevronsUpDown,
  ChevronLeft,
  ChevronRight,
  MoveVertical,
  PanelLeft,
  PanelRight,
  Rows3,
  Search,
} from "lucide-react";
import { type BlockKey } from "@/lib/templates";
import { cn } from "@/lib/utils";
import { fontFamilyCss, fontFamilyName, LOCAL_FONT_OPTIONS } from "@/lib/fonts";
import { DataField, InspectorSection, PANEL_HEADER } from "./editor-ui";
import { RangeSlider } from "@/components/ui/range-slider";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ShareMenu } from "./share-menu";
import type { Selection } from "./selection";
import { BEHAVIORS } from "@/lib/engine/behaviors";
import type {
  BlockGeometry,
  ComposedResume,
  DocFont,
  DocPageSize,
  LayoutBehavior,
  Resume,
} from "@/lib/types";

const SEGMENT_GROUP =
  "flex w-full gap-0.5 rounded-[7px] border border-n92 bg-n95 p-0.5";
const SEGMENT_BUTTON =
  "grid size-7 place-items-center rounded-[5px] border transition-colors focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/45";
const SEGMENT_ACTIVE = "border-n92 bg-white text-content";
const SEGMENT_IDLE =
  "border-transparent bg-transparent text-n35 hover:bg-n92/70 hover:text-content";
const INSPECTOR_TOOLTIP =
  "max-w-none rounded-[5px] px-1.5 py-1 text-[10px] leading-none shadow-none";
const PAGE_BUDGET_LINES: Record<DocPageSize, number> = { a4: 55, letter: 52 };
const FONT_OPTIONS = LOCAL_FONT_OPTIONS;
type CatalogFont = { family: string; category: string };

function FontFamilySelect({
  label,
  value,
  onValueChange,
}: {
  label: string;
  value: DocFont;
  onValueChange: (value: DocFont) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [catalog, setCatalog] = useState<CatalogFont[] | null>(null);

  useEffect(() => {
    if (!open || catalog !== null) return;
    let active = true;
    fetch("/api/fonts")
      .then((response) => {
        if (!response.ok) throw new Error("Font catalog unavailable");
        return response.json() as Promise<{ fonts: CatalogFont[] }>;
      })
      .then(({ fonts }) => { if (active) setCatalog(fonts); })
      .catch(() => { if (active) setCatalog([]); });
    return () => { active = false; };
  }, [catalog, open]);

  const normalized = query.trim().toLowerCase();
  const localFonts = FONT_OPTIONS.filter((font) =>
    !normalized || `${font.label} ${font.meta}`.toLowerCase().includes(normalized),
  );
  const googleFonts = (catalog ?? [])
    .filter((font) => !normalized || `${font.family} ${font.category}`.toLowerCase().includes(normalized))
    .slice(0, 60);
  const previewFonts = googleFonts.slice(0, 12);
  const previewCssUrl = previewFonts.length
    ? `https://fonts.googleapis.com/css2?${previewFonts.map((font) => `family=${encodeURIComponent(font.family).replace(/%20/g, "+")}`).join("&")}&display=swap`
    : null;
  const selectedCss = fontFamilyCss(value);
  const choose = (next: DocFont) => {
    onValueChange(next);
    setOpen(false);
  };

  return (
    <RadixPopover.Root open={open} onOpenChange={setOpen}>
      <RadixPopover.Trigger asChild>
        <button
          type="button"
          aria-label={label}
          aria-haspopup="listbox"
          aria-expanded={open}
          className="flex h-8 w-full min-w-0 items-center gap-2 rounded-[6px] border border-n92 bg-n95 px-2.5 text-left text-[11.5px] text-content outline-none transition-colors hover:bg-n92/70 focus-visible:ring-2 focus-visible:ring-brand/45"
        >
          <span className="min-w-0 flex-1 truncate" style={{ fontFamily: selectedCss }}>{fontFamilyName(value)}</span>
          <ChevronsUpDown className="size-3 shrink-0 text-n35" aria-hidden="true" />
        </button>
      </RadixPopover.Trigger>
      <RadixPopover.Portal>
        <RadixPopover.Content
          side="bottom"
          align="start"
          sideOffset={5}
          collisionPadding={12}
          className="z-50 w-[var(--radix-popover-trigger-width)] min-w-[220px] rounded-[9px] border border-n92 bg-white p-1.5 text-content shadow-[0_10px_30px_rgb(13_17_27/0.14)] outline-none"
        >
          {previewCssUrl ? <link rel="stylesheet" href={previewCssUrl} /> : null}
          <label className="mb-1.5 flex h-8 items-center gap-2 rounded-[6px] border border-n92 bg-n95 px-2">
            <Search className="size-3.5 shrink-0 text-n35" aria-hidden="true" />
            <span className="sr-only">Search fonts</span>
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search fonts"
              className="min-w-0 flex-1 bg-transparent text-[11.5px] outline-none placeholder:text-n35"
            />
          </label>
          <div role="listbox" aria-label={label} className="max-h-64 overflow-y-auto overscroll-contain pr-0.5">
            {localFonts.map((font) => (
              <FontOption key={font.value} label={font.label} meta={font.meta} css={font.css}
                selected={value === font.value} onSelect={() => choose(font.value)} />
            ))}
            {catalog === null ? (
              <p role="status" className="px-2 py-3 text-[11px] text-n35">Loading fonts…</p>
            ) : googleFonts.map((font, index) => {
              const next = `google:${font.family}` as DocFont;
              return <FontOption key={font.family} label={font.family} meta={font.category}
                css={index < previewFonts.length ? `'${font.family}', sans-serif` : undefined}
                selected={value === next} onSelect={() => choose(next)} />;
            })}
            {catalog !== null && !localFonts.length && !googleFonts.length ? (
              <p role="status" className="px-2 py-3 text-[11px] text-n35">No matching fonts</p>
            ) : null}
          </div>
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}

function FontOption({ label, meta, css, selected, onSelect }: { label: string; meta: string; css?: string; selected: boolean; onSelect: () => void }) {
  return (
    <button type="button" role="option" aria-selected={selected} onClick={onSelect}
      className={cn("flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-left hover:bg-n95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40", selected && "bg-n95")}>
      <span className="grid size-6 shrink-0 place-items-center rounded-[5px] bg-n95 text-[11px]" style={{ fontFamily: css }}>Aa</span>
      <span className="min-w-0 flex-1 truncate text-[11.5px]" style={{ fontFamily: css }}>{label}</span>
      <span className="text-[9.5px] text-n35">{meta}</span>
      <Check className={cn("size-3.5 shrink-0", selected ? "opacity-100" : "opacity-0")} aria-hidden="true" />
    </button>
  );
}

type Hsva = { h: number; s: number; v: number; a: number };

const normalizeHex = (input: string) => {
  const raw = input.trim().replace(/^#/, "");
  if (!/^(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(raw)) return null;
  const expanded = raw.length === 3 ? raw.split("").map((character) => character.repeat(2)).join("") : raw;
  return `#${expanded.toUpperCase()}`;
};

const hexToHsva = (hex: string): Hsva => {
  const normalized = normalizeHex(hex) ?? "#FFFFFF";
  const raw = normalized.slice(1);
  const r = parseInt(raw.slice(0, 2), 16) / 255;
  const g = parseInt(raw.slice(2, 4), 16) / 255;
  const b = parseInt(raw.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta) {
    if (max === r) h = 60 * (((g - b) / delta) % 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
  }
  return {
    h: h < 0 ? h + 360 : h,
    s: max ? delta / max : 0,
    v: max,
    a: raw.length === 8 ? parseInt(raw.slice(6, 8), 16) / 255 : 1,
  };
};

const hsvaToHex = ({ h, s, v, a }: Hsva) => {
  const chroma = v * s;
  const x = chroma * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - chroma;
  const [r, g, b] = h < 60 ? [chroma, x, 0]
    : h < 120 ? [x, chroma, 0]
      : h < 180 ? [0, chroma, x]
        : h < 240 ? [0, x, chroma]
          : h < 300 ? [x, 0, chroma]
            : [chroma, 0, x];
  const byte = (channel: number) => Math.round((channel + m) * 255).toString(16).padStart(2, "0");
  const alpha = a < 1 ? Math.round(a * 255).toString(16).padStart(2, "0") : "";
  return `#${byte(r)}${byte(g)}${byte(b)}${alpha}`.toUpperCase();
};

export function PageColorPicker({
  value,
  onValueChange,
  className,
  label = "Page background",
  indicator = "swatch",
  compact = false,
}: {
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
  label?: string;
  indicator?: "swatch" | "text";
  compact?: boolean;
}) {
  const normalizedValue = normalizeHex(value) ?? "#FFFFFF";
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const hsva = hexToHsva(normalizedValue);

  const commitHex = (input: string) => {
    const next = normalizeHex(input);
    if (!next) {
      setInvalid(true);
      return false;
    }
    setDraft(null);
    setInvalid(false);
    if (next !== normalizedValue) onValueChange(next);
    return true;
  };
  const updateHsva = (next: Hsva) => {
    const hex = hsvaToHex(next);
    setDraft(null);
    setInvalid(false);
    onValueChange(hex);
  };
  const updatePlane = (element: HTMLElement, clientX: number, clientY: number) => {
    const rect = element.getBoundingClientRect();
    updateHsva({
      ...hsva,
      s: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      v: Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height)),
    });
  };

  return (
    <RadixPopover.Root>
      <div className={cn(compact ? "shrink-0" : (
        "flex h-8 w-full min-w-0 items-center rounded-[6px] border bg-n95 transition-colors focus-within:ring-2 focus-within:ring-brand/45"
      ), !compact && (invalid ? "border-red-400" : "border-n92 hover:bg-n92/70"), className)}>
        <RadixPopover.Trigger asChild>
          <button type="button" aria-label={`Open ${label.toLowerCase()} picker`} title={compact ? label : undefined} className={cn(
            "grid shrink-0 place-items-center outline-none focus-visible:ring-2 focus-visible:ring-brand/45",
            compact
              ? "size-7 rounded-[6px] border border-transparent text-n35 transition-colors hover:bg-n95 hover:text-content"
              : "h-full w-8 rounded-l-[5px]",
          )}>
            {indicator === "text" ? (
              <span className="border-b-2 text-[13px] font-semibold leading-none text-content" style={{ borderBottomColor: normalizedValue }} aria-hidden="true">A</span>
            ) : (
              <span className="size-3.5 rounded-[3px] border border-black/10" style={{ background: normalizedValue }} aria-hidden="true" />
            )}
          </button>
        </RadixPopover.Trigger>
        {compact ? null : <input
          value={draft ?? normalizedValue}
          onChange={(event) => { setDraft(event.target.value); setInvalid(false); }}
          onBlur={() => { commitHex(draft ?? normalizedValue); }}
          onKeyDown={(event) => {
            if (event.key === "Enter") { event.preventDefault(); commitHex(draft ?? normalizedValue); event.currentTarget.blur(); }
            if (event.key === "Escape") { setDraft(null); setInvalid(false); event.currentTarget.blur(); }
          }}
          aria-label={`${label} hex value`}
          aria-invalid={invalid}
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent pr-2 font-mono text-[11px] uppercase text-content outline-none"
        />}
      </div>
      <RadixPopover.Portal>
        <RadixPopover.Content side="bottom" align="start" sideOffset={5} collisionPadding={12}
          className="z-50 w-[210px] rounded-[9px] border border-n92 bg-white p-2 shadow-[0_10px_30px_rgb(13_17_27/0.14)] outline-none">
          <div className="mb-2 px-0.5 text-[11px] font-medium text-content">{label}</div>
          <div
            role="slider"
            tabIndex={0}
            aria-label={`${label} saturation and brightness`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(hsva.v * 100)}
            aria-valuetext={`${Math.round(hsva.s * 100)}% saturation, ${Math.round(hsva.v * 100)}% brightness`}
            className="relative h-28 touch-none overflow-hidden rounded-[6px] outline-none ring-offset-1 focus-visible:ring-2 focus-visible:ring-brand/50"
            style={{ backgroundColor: `hsl(${hsva.h} 100% 50%)` }}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              updatePlane(event.currentTarget, event.clientX, event.clientY);
            }}
            onPointerMove={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId)) updatePlane(event.currentTarget, event.clientX, event.clientY);
            }}
            onKeyDown={(event) => {
              const step = event.shiftKey ? 0.1 : 0.01;
              let next = hsva;
              if (event.key === "ArrowLeft") next = { ...hsva, s: Math.max(0, hsva.s - step) };
              else if (event.key === "ArrowRight") next = { ...hsva, s: Math.min(1, hsva.s + step) };
              else if (event.key === "ArrowUp") next = { ...hsva, v: Math.min(1, hsva.v + step) };
              else if (event.key === "ArrowDown") next = { ...hsva, v: Math.max(0, hsva.v - step) };
              else return;
              event.preventDefault();
              updateHsva(next);
            }}
          >
            <span className="absolute inset-0 bg-[linear-gradient(to_right,#fff,transparent)]" aria-hidden="true" />
            <span className="absolute inset-0 bg-[linear-gradient(to_top,#000,transparent)]" aria-hidden="true" />
            <span className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white ring-1 ring-black/30"
              style={{ left: `${hsva.s * 100}%`, top: `${(1 - hsva.v) * 100}%` }} aria-hidden="true" />
          </div>
          <label className="mt-2 block">
            <span className="sr-only">{label} hue</span>
            <input type="range" min={0} max={359} value={Math.round(hsva.h)}
              onChange={(event) => updateHsva({ ...hsva, h: Number(event.target.value) })}
              className="h-3 w-full cursor-pointer appearance-none rounded-full border border-black/5 bg-[linear-gradient(to_right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)] accent-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50" />
          </label>
          <label className={cn("mt-2 flex items-center gap-2 rounded-[6px] border bg-n95 px-2 py-1.5", invalid ? "border-red-400" : "border-n92")}>
            <span className="size-3.5 rounded-[3px] border border-black/10" style={{ background: normalizedValue }} aria-hidden="true" />
            <span className="sr-only">{label} hex value</span>
            <input
              value={draft ?? normalizedValue}
              onChange={(event) => { setDraft(event.target.value); setInvalid(false); }}
              onBlur={() => { commitHex(draft ?? normalizedValue); }}
              onKeyDown={(event) => {
                if (event.key === "Enter") { event.preventDefault(); commitHex(draft ?? normalizedValue); event.currentTarget.blur(); }
                if (event.key === "Escape") { setDraft(null); setInvalid(false); event.currentTarget.blur(); }
              }}
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent font-mono text-[10.5px] uppercase text-content outline-none"
            />
          </label>
          <RadixPopover.Arrow className="fill-white" />
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}

function ControlRow({ children, value }: { children: React.ReactNode; value?: React.ReactNode }) {
  return (
    <div className="grid w-full grid-cols-[minmax(0,1fr)_2.25rem] items-center gap-2">
      <div className="min-w-0">{children}</div>
      <div className="text-right text-[11px] tabular-nums text-n35" aria-hidden={value ? undefined : true}>
        {value}
      </div>
    </div>
  );
}

function ResetButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick}
      className="rounded-[4px] px-1.5 py-1 text-[10px] font-medium text-n35 outline-none transition-colors hover:bg-n95 hover:text-content focus-visible:ring-2 focus-visible:ring-brand/45">
      Reset
    </button>
  );
}

export function Inspector({
  resume,
  doc,
  selection,
  behavior,
  pageSize,
  onPageSize,
  primaryFont,
  onPrimaryFont,
  secondaryFont,
  onSecondaryFont,
  baseFontSize,
  onBaseFontSize,
  pageLetterSpacing,
  onPageLetterSpacing,
  displayLetterSpacing,
  onDisplayLetterSpacing,
  background,
  onBackground,
  onResetPage,
  onResetGroup,
  publicUrl,
  geometry,
  onGeometry,
}: {
  resume: Resume;
  doc: ComposedResume;
  selection: Selection | null;
  behavior: LayoutBehavior;
  pageSize: DocPageSize;
  onPageSize: (value: DocPageSize) => void;
  primaryFont: DocFont;
  onPrimaryFont: (value: DocFont) => void;
  secondaryFont: DocFont;
  onSecondaryFont: (value: DocFont) => void;
  baseFontSize: number;
  onBaseFontSize: (value: number) => void;
  pageLetterSpacing: number;
  onPageLetterSpacing: (value: number) => void;
  displayLetterSpacing: number;
  onDisplayLetterSpacing: (value: number) => void;
  background: string;
  onBackground: (value: string) => void;
  onResetPage: () => void;
  onResetGroup: () => void;
  publicUrl: string;
  geometry: BlockGeometry | null;
  onGeometry: (g: BlockGeometry) => void;
}) {

  // Only whole blocks carry a template and geometry; roles and projects are
  // edited through their parent section.
  const blockKey: BlockKey | null =
    selection?.kind === "profile"
      ? "profile"
      : selection?.kind === "section"
        ? selection.key
        : null;
  // A contact chip or a link is not a block, but it does own the alignment and
  // running order of the contact row, so the alignment section has to answer
  // for it too — otherwise selecting one leaves the inspector blank.
  const contactRowSelected = selection?.kind === "profileContact" || selection?.kind === "profileLink";
  const nestedGroupSelected = selection?.kind === "role" || selection?.kind === "project" || selection?.kind === "education" || selection?.kind === "skillGroup" || selection?.kind === "point" || selection?.kind === "custom";
  const groupSelected = Boolean(blockKey || nestedGroupSelected);

  const geo = geometry ?? {
    width: 100,
    spaceAfter: 0,
    spaceBefore: 0,
    spacingMode: "both" as const,
    alignment: "left" as const,
  };
  const spacingMode = geo.spacingMode ?? "both";
  const nameSize = BEHAVIORS[behavior].layout.nameScale === "xl" ? 30 : BEHAVIORS[behavior].layout.nameScale === "lg" ? 26 : 23;
  const textDefaults = selection?.kind === "text"
    ? selection.id === "name"
      ? { fontSize: nameSize, fontWeight: 600, lineHeight: 1.1, letterSpacing: -0.9 }
      : selection.id === "headline"
        ? { fontSize: 13.5, fontWeight: 400, lineHeight: 1.3, letterSpacing: 0 }
        : { fontSize: 12.5, fontWeight: 400, lineHeight: 1.6, letterSpacing: 0 }
    : null;
  const displayText = selection?.kind === "text" && (
    selection.id === "name" ||
    selection.id === "headline" ||
    selection.id.startsWith("heading:") ||
    /^role:[^:]+:(company|title)$/.test(selection.id) ||
    /^project:[^:]+:(name|your_role)$/.test(selection.id)
  );
  const textFont = (geo.fontFamily as DocFont | undefined) ?? (displayText ? secondaryFont : primaryFont);
  const bold = (geo.fontWeight ?? textDefaults?.fontWeight ?? 400) >= 600;
  const italic = geo.fontStyle === "italic";
  const spacingValue =
    spacingMode === "top"
      ? (geo.spaceBefore ?? 0)
      : spacingMode === "both"
        ? Math.max(geo.spaceBefore ?? 0, geo.spaceAfter)
        : geo.spaceAfter;
  const contactOrderIds = [
    ...(doc.header.location ? ["location"] : []),
    ...(doc.header.email ? ["email"] : []),
    ...(doc.header.phone ? ["phone"] : []),
    ...(doc.header.website ? ["website"] : []),
    ...doc.header.links.map((link) => `link:${link.id}`),
  ];
  const selectedContactOrderId =
    selection?.kind === "profileContact" && selection.id !== "row"
      ? selection.id
      : selection?.kind === "profileLink"
        ? ["email", "website"].includes(selection.id)
          ? selection.id
          : `link:${selection.id}`
        : null;
  const orderedContactIds = [
    ...(geo.itemOrder ?? []).filter((item) => contactOrderIds.includes(item)),
    ...contactOrderIds.filter((item) => !(geo.itemOrder ?? []).includes(item)),
  ];
  const moveSelectedContact = (direction: -1 | 1) => {
    if (!selectedContactOrderId) return;
    const ordered = [...orderedContactIds];
    const index = ordered.indexOf(selectedContactOrderId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= ordered.length) return;
    [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
    onGeometry({ ...geo, itemOrder: ordered });
  };
  const selectedContactIndex = selectedContactOrderId
    ? orderedContactIds.indexOf(selectedContactOrderId)
    : -1;
  const contactOrderControls = selectedContactOrderId ? (
    <DataField label="Order">
      <ControlRow><div className={SEGMENT_GROUP} role="group" aria-label="Contact item position">
        <button
          type="button"
          aria-label="Move contact item left"
          disabled={selectedContactIndex <= 0}
          onClick={() => moveSelectedContact(-1)}
          className={cn(SEGMENT_BUTTON, SEGMENT_IDLE, "disabled:cursor-not-allowed disabled:opacity-30")}
        >
          <ChevronLeft className="size-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Move contact item right"
          disabled={selectedContactIndex < 0 || selectedContactIndex >= orderedContactIds.length - 1}
          onClick={() => moveSelectedContact(1)}
          className={cn(SEGMENT_BUTTON, SEGMENT_IDLE, "disabled:cursor-not-allowed disabled:opacity-30")}
        >
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </button>
      </div></ControlRow>
    </DataField>
  ) : null;


  const selectionTitle = (() => {
    if (!selection) return resume.title || resume.target_role || "Resume";
    if (selection.kind === "profile") return "Profile";
    if (selection.kind === "section") return ({ summary: "Summary", experience: "Experience", projects: "Selected work", skills: "Skills", education: "Education" } as Record<string, string>)[selection.key] ?? "Group";
    if (selection.kind === "role") return doc.roles.find((entry) => entry.id === selection.id)?.company || "Role";
    if (selection.kind === "project") return doc.projects.find((entry) => entry.id === selection.id)?.name || "Project";
    if (selection.kind === "education") return doc.education.find((entry) => entry.id === selection.id)?.school || "Education";
    if (selection.kind === "skillGroup") return doc.skills.find((entry) => encodeURIComponent(entry.group) === selection.id)?.group || "Skill group";
    if (selection.kind === "point") return "Bullet";
    if (selection.kind === "custom") return doc.customBlocks?.find((block) => block.id === selection.id)?.kind === "image" ? "Image" : doc.customBlocks?.find((block) => block.id === selection.id)?.kind === "list" ? "Bulleted list" : "Text block";
    if (selection.kind === "profileContact") return selection.id === "row" ? "Contacts" : selection.id === "phone" ? "Phone" : "Location";
    if (selection.kind === "profileLink") return selection.id === "email" ? "Email" : selection.id === "website" ? "Website" : doc.header.links.find((link) => link.id === selection.id)?.label || "Link";
    const id = selection.id;
    if (id === "name") return "Name";
    if (id === "headline") return "Headline";
    if (id === "summary") return "Summary";
    if (id.startsWith("heading:")) return "Heading";
    if (id.startsWith("achievement:")) return "Bullet";
    if (id.startsWith("skillName:")) return "Skill";
    const field = id.split(":").at(-1);
    return ({ company: "Company", title: "Role", location: "Location", dates: "Dates", name: "Project", your_role: "Role", summary: "Summary", school: "School", degree: "Degree", field: "Field" } as Record<string, string>)[field ?? ""] ?? "Text";
  })();


  return (
    <aside className="flex h-full min-h-0 max-h-dvh w-[285px] shrink-0 touch-pan-y flex-col overflow-hidden border-l border-n92 bg-n100">
      <header className={cn(PANEL_HEADER, "gap-2 px-2.5")}>
        <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-content" aria-label={selectionTitle}>
          {selectionTitle}
        </span>
        <ShareMenu url={publicUrl} />
      </header>
      <div className="editor-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3 [scrollbar-gutter:stable]">

      {selection?.kind === "text" && textDefaults ? (
        <InspectorSection title="Text">
          <DataField label="Font">
            <FontFamilySelect value={textFont} onValueChange={(fontFamily) => onGeometry({ ...geo, fontFamily })} label="Selected text font family" />
          </DataField>
          <DataField label="Size">
            <ControlRow value={`${geo.fontSize ?? textDefaults.fontSize}px`}>
              <RangeSlider label="Text size" min={8} max={36} step={0.5}
                ticks={5}
                value={geo.fontSize ?? textDefaults.fontSize}
                valueText={`${geo.fontSize ?? textDefaults.fontSize}px`}
                onValueChange={(fontSize) => onGeometry({ ...geo, fontSize })} />
            </ControlRow>
          </DataField>
          {/* A weight slider asked for a number nobody thinks in. What people
              actually reach for is bold, so that is what this is. */}
          <DataField label="Style">
            <ControlRow><div className={SEGMENT_GROUP} role="group" aria-label="Text style">
              <button
                type="button"
                aria-label="Bold"
                aria-pressed={bold}
                onClick={() => onGeometry({ ...geo, fontWeight: bold ? 400 : 700 })}
                className={cn("h-7 min-w-0 flex-1 rounded-[5px] border px-1.5 text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/45", bold ? SEGMENT_ACTIVE : SEGMENT_IDLE)}
              >
                B
              </button>
              <button
                type="button"
                aria-label="Italic"
                aria-pressed={italic}
                onClick={() => onGeometry({ ...geo, fontStyle: italic ? "normal" : "italic" })}
                className={cn("h-7 min-w-0 flex-1 rounded-[5px] border px-1.5 text-[11px] italic focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/45", italic ? SEGMENT_ACTIVE : SEGMENT_IDLE)}
              >
                I
              </button>
            </div></ControlRow>
          </DataField>
          <DataField label="Height">
            <ControlRow value={(geo.lineHeight ?? textDefaults.lineHeight).toFixed(2)}>
              <RangeSlider label="Line height" min={1} max={2} step={0.05}
                ticks={5}
                value={geo.lineHeight ?? textDefaults.lineHeight}
                valueText={String(geo.lineHeight ?? textDefaults.lineHeight)}
                onValueChange={(lineHeight) => onGeometry({ ...geo, lineHeight })} />
            </ControlRow>
          </DataField>
          <DataField label="Tracking">
            <ControlRow value={geo.letterSpacing ?? textDefaults.letterSpacing}>
              <RangeSlider label="Letter spacing" min={-1} max={2} step={0.1}
                ticks={5}
                value={geo.letterSpacing ?? textDefaults.letterSpacing}
                valueText={`${geo.letterSpacing ?? textDefaults.letterSpacing}px`}
                onValueChange={(letterSpacing) => onGeometry({ ...geo, letterSpacing })} />
            </ControlRow>
          </DataField>
          <DataField label="Case">
            <ControlRow><div className={SEGMENT_GROUP} role="group" aria-label="Text case">
              {([['none','Aa'],['uppercase','AA'],['lowercase','aa'],['capitalize','Ab']] as const).map(([textTransform, label]) => <button key={textTransform} type="button"
                aria-label={`${textTransform} text case`} aria-pressed={(geo.textTransform ?? "none") === textTransform}
                onClick={() => onGeometry({ ...geo, textTransform })}
                className={cn("h-7 min-w-0 flex-1 rounded-[5px] border px-1.5 text-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/45", (geo.textTransform ?? "none") === textTransform ? SEGMENT_ACTIVE : SEGMENT_IDLE)}>{label}</button>)}
            </div></ControlRow>
          </DataField>
          <DataField label="Align">
            <ControlRow><TooltipProvider><div className={SEGMENT_GROUP} role="group" aria-label="Text alignment">
              {([{ id:'left', label:'Left align', Icon:AlignLeft },{ id:'center', label:'Center', Icon:AlignCenter },{ id:'right', label:'Right align', Icon:AlignRight },{ id:'justify', label:'Justify', Icon:AlignJustify }] as const).map(({id,label,Icon}) => <Tooltip key={id}><TooltipTrigger asChild><button type="button" aria-label={label} aria-pressed={(geo.alignment ?? "left") === id} onClick={() => onGeometry({ ...geo, alignment:id })} className={cn(SEGMENT_BUTTON,"min-w-0 flex-1",(geo.alignment ?? "left") === id ? SEGMENT_ACTIVE : SEGMENT_IDLE)}><Icon className="size-3.5" /></button></TooltipTrigger><TooltipContent side="top" className={INSPECTOR_TOOLTIP}>{label}</TooltipContent></Tooltip>)}
            </div></TooltipProvider></ControlRow>
          </DataField>
        </InspectorSection>
      ) : null}

      {/* --- selected section alignment --- */}
      {blockKey || contactRowSelected ? (
        <InspectorSection title="Alignment">
          <DataField label="Align">
          <ControlRow><TooltipProvider>
            <div
              className={SEGMENT_GROUP}
              role="group"
              aria-label="Selected section text alignment"
            >
              {([
                { id: "left", name: "Left", tooltip: "Left align", description: "Align section text to the left.", Icon: AlignLeft },
                { id: "center", name: "Center", tooltip: "Center", description: "Center section text.", Icon: AlignCenter },
                { id: "right", name: "Right", tooltip: "Right align", description: "Align section text to the right.", Icon: AlignRight },
                { id: "justify", name: "Justify", tooltip: "Justify", description: "Distribute body text evenly between both edges.", Icon: AlignJustify },
              ] as const).map(({ id, name, tooltip, description, Icon }) => {
                const active = (geo.alignment ?? "left") === id;
                return (
                  <Tooltip key={id}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        aria-label={`${name}: ${description}`}
                        aria-pressed={active}
                        onClick={() => onGeometry({ ...geo, alignment: id })}
                        className={cn(
                          SEGMENT_BUTTON,
                          active ? SEGMENT_ACTIVE : SEGMENT_IDLE,
                        )}
                      >
                        <Icon className="size-3.5" aria-hidden="true" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className={INSPECTOR_TOOLTIP}>{tooltip}</TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          </TooltipProvider></ControlRow>
          </DataField>
          {contactOrderControls}
        </InspectorSection>
      ) : null}

      {blockKey ? (
        <InspectorSection title="Size">
          <DataField label="Width">
            <ControlRow value={`${geo.width}%`}>
              <RangeSlider
                label="Selected section width"
                min={40}
                max={100}
                value={geo.width}
                valueText={`${geo.width}%`}
                ticks={5}
                onValueChange={(value) => onGeometry({ ...geo, width: value })}
              />
            </ControlRow>
          </DataField>
        </InspectorSection>
      ) : null}

      {!selection ? <InspectorSection title="Page" action={<ResetButton label="Reset page presentation" onClick={onResetPage} />}>
        <div className="px-2 pb-1 text-[9px] font-medium uppercase tracking-wide text-n35">Appearance</div>
        <DataField label="Size">
          <ControlRow><div className={SEGMENT_GROUP} role="group" aria-label="Resume page size">
            {(["a4", "letter"] as const).map((size) => (
              <button
                key={size}
                type="button"
                aria-label={size === "a4" ? "A4 page size" : "Letter page size"}
                aria-pressed={pageSize === size}
                onClick={() => onPageSize(size)}
                className={cn(
                  "h-7 min-w-0 flex-1 rounded-[5px] border px-2 text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/45",
                  pageSize === size ? SEGMENT_ACTIVE : SEGMENT_IDLE,
                )}
              >
                {size === "a4" ? "A4" : "Letter"}
              </button>
            ))}
          </div></ControlRow>
        </DataField>
        <DataField label="Background">
          <ControlRow>
            <PageColorPicker value={background} onValueChange={onBackground} />
          </ControlRow>
        </DataField>
        <div className="mt-2 border-t border-n92 px-2 pt-2 text-[9px] font-medium uppercase tracking-wide text-n35">Typography</div>
        <DataField label="Display">
          <ControlRow>
            <FontFamilySelect label="Display font" value={secondaryFont} onValueChange={onSecondaryFont} />
          </ControlRow>
        </DataField>
        <DataField label="Tracking">
          <ControlRow value={`${displayLetterSpacing.toFixed(2)}px`}>
            <RangeSlider label="Display letter spacing" min={-1} max={2} step={0.05}
              value={displayLetterSpacing} valueText={`${displayLetterSpacing.toFixed(2)} pixels`}
              ticks={7} onValueChange={onDisplayLetterSpacing} />
          </ControlRow>
        </DataField>
        <DataField label="Body">
          <ControlRow>
            <FontFamilySelect label="Body font" value={primaryFont} onValueChange={onPrimaryFont} />
          </ControlRow>
        </DataField>
        <DataField label="Tracking">
          <ControlRow value={`${pageLetterSpacing.toFixed(2)}px`}>
            <RangeSlider label="Page letter spacing" min={-1} max={2} step={0.05}
              value={pageLetterSpacing} valueText={`${pageLetterSpacing.toFixed(2)} pixels`}
              ticks={7} onValueChange={onPageLetterSpacing} />
          </ControlRow>
        </DataField>
        <DataField label="Base size">
          <ControlRow value={`${baseFontSize}px`}>
            <RangeSlider label="Base font size" min={10} max={16} step={0.5}
              value={baseFontSize} valueText={`${baseFontSize}px`}
              ticks={5} onValueChange={onBaseFontSize} />
          </ControlRow>
        </DataField>
      </InspectorSection> : null}

      {groupSelected ? (
        <InspectorSection title="Group" action={<ResetButton label="Reset selected group presentation" onClick={onResetGroup} />}>
            <DataField label="Layout">
              <ControlRow><TooltipProvider>
                <div className={SEGMENT_GROUP} role="group" aria-label="Selected group layout">
                  {([
                    { id: "single", label: "Single column", Icon: Rows3 },
                    { id: "split-right", label: "Split right", Icon: PanelRight },
                    { id: "split-left", label: "Split left", Icon: PanelLeft },
                  ] as const).map(({ id, label, Icon }) => (
                    <Tooltip key={id}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          aria-label={label}
                          aria-pressed={(geo.layout ?? "single") === id}
                          onClick={() => onGeometry({ ...geo, layout: id })}
                          className={cn(
                            SEGMENT_BUTTON,
                            "min-w-0 flex-1",
                            (geo.layout ?? "single") === id ? SEGMENT_ACTIVE : SEGMENT_IDLE,
                          )}
                        >
                          <Icon className="size-3.5" aria-hidden="true" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className={INSPECTOR_TOOLTIP}>{label}</TooltipContent>
                    </Tooltip>
                  ))}
                </div>
              </TooltipProvider></ControlRow>
            </DataField>
            <DataField label="Gap">
              <ControlRow value={`${geo.childGap ?? 0}px`}>
                <RangeSlider
                  label="Gap between direct child items"
                  min={0}
                  max={32}
                  value={geo.childGap ?? 0}
                  valueText={`${geo.childGap ?? 0}px`}
                  ticks={5}
                  onValueChange={(childGap) => onGeometry({ ...geo, childGap })}
                />
              </ControlRow>
            </DataField>
            <DataField label="Sides">
              <ControlRow><TooltipProvider>
                <div
                  className={SEGMENT_GROUP}
                  role="group"
                  aria-label="Selected group outer spacing mode"
                >
                  {([
                    { id: "both", name: "Both", tooltip: "Both sides", description: "Apply the same space above and below the selected group.", Icon: MoveVertical },
                    { id: "top", name: "Top", tooltip: "Top spacing", description: "Add space above the selected group.", Icon: ArrowUpToLine },
                    { id: "bottom", name: "Bottom", tooltip: "Bottom spacing", description: "Add space below the selected group.", Icon: ArrowDownToLine },
                  ] as const).map(({ id, name, tooltip, description, Icon }) => (
                    <Tooltip key={id}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          aria-label={`${name}: ${description}`}
                          aria-pressed={spacingMode === id}
                          onClick={() =>
                            onGeometry({
                              ...geo,
                              spacingMode: id,
                              spaceBefore: id === "bottom" ? 0 : spacingValue,
                              spaceAfter: id === "top" ? 0 : spacingValue,
                            })
                          }
                          className={cn(
                            SEGMENT_BUTTON,
                            "flex-1",
                            spacingMode === id ? SEGMENT_ACTIVE : SEGMENT_IDLE,
                          )}
                        >
                          <Icon className="size-3.5" aria-hidden="true" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className={INSPECTOR_TOOLTIP}>{tooltip}</TooltipContent>
                    </Tooltip>
                  ))}
                </div>
              </TooltipProvider></ControlRow>
            </DataField>
            <DataField label="Spacing">
              <ControlRow value={`${spacingValue}px`}>
                <RangeSlider
                  label={`Selected group ${spacingMode} outer spacing`}
                  min={0}
                  max={48}
                  value={spacingValue}
                  valueText={`${spacingValue}px`}
                  ticks={5}
                  onValueChange={(value) =>
                    onGeometry({
                      ...geo,
                      spaceBefore:
                        spacingMode === "top" || spacingMode === "both"
                          ? value
                          : 0,
                      spaceAfter:
                        spacingMode === "bottom" || spacingMode === "both"
                          ? value
                          : 0,
                    })
                  }
                />
              </ControlRow>
            </DataField>
        </InspectorSection>
      ) : null}

      {/* Content authoring lives in the Content panel; this inspector is
          purely about how the selected part of the document looks. */}
      </div>

      {/* --- fixed page budget footer --- */}
      <div className="shrink-0 border-t border-n92 bg-n100 px-2 py-2">
        <div className="flex items-center justify-between text-[11px] text-n35">
          <span>Budget</span>
          <span>~{doc.meta.estimatedLines} / {PAGE_BUDGET_LINES[pageSize]} lines</span>
        </div>
        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-n92">
          <div
            className={cn(
              "h-full rounded-full",
              doc.meta.estimatedLines > PAGE_BUDGET_LINES[pageSize] ? "bg-[#b45309]" : "bg-brand",
            )}
            style={{
              width: `${Math.min(100, (doc.meta.estimatedLines / PAGE_BUDGET_LINES[pageSize]) * 100)}%`,
            }}
          />
        </div>
      </div>

    </aside>
  );
}
