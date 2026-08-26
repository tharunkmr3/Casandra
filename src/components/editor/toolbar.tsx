"use client";

import { useEffect, useRef, useState } from "react";
import * as RadixPopover from "@radix-ui/react-popover";
import {
  ALargeSmall,
  BetweenVerticalStart,
  Bold,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ClipboardPaste,
  Copy,
  Files,
  EyeOff,
  Frame,
  Italic,
  LayoutTemplate,
  Link2,
  MousePointer2,
  MoveHorizontal,
  MoveVertical,
  Redo2,
  RotateCw,
  Strikethrough,
  Trash2,
  Type,
  Underline,
  Undo2,
} from "lucide-react";
import { DOCUMENT_BASE_FONT_SIZE, resolveDocTemplate, type Templates } from "@/lib/templates";
import type { DocPageSize } from "@/lib/types";
import { cn } from "@/lib/utils";
import { RangeSlider } from "@/components/ui/range-slider";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { PANEL_HEADER } from "./editor-ui";
import { TemplatesModal } from "./templates-modal";
import { PageColorPicker } from "./inspector";

/**
 * The toolbar is a row in the canvas column, directly beneath the canvas
 * header, so it borrows the shared header band rather than floating over the
 * page. It holds tools only — text properties live in the inspector, where
 * everything else about the selection is.
 *
 * It also owns every editor shortcut. They live here rather than in the canvas
 * because this is the one place that already knows which commands currently
 * apply, so a key and a button can never disagree about what is possible.
 *
 * The segmented shapes mirror the inspector's so the two read as one tool.
 */

const SEGMENT_GROUP = "flex items-center gap-0.5 rounded-[7px] border border-n92 bg-n95 p-0.5";
const SEGMENT_BUTTON =
  "grid size-7 place-items-center rounded-[5px] border transition-colors focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/45";
const SEGMENT_ACTIVE = "border-n92 bg-white text-content";
const SEGMENT_IDLE =
  "border-transparent bg-transparent text-n35 hover:bg-n92/70 hover:text-content";
const ICON_BUTTON =
  "grid size-7 place-items-center rounded-[6px] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/45";
const ICON_IDLE = "border-transparent text-n35 hover:bg-n95 hover:text-content";
const ICON_DANGER = "border-transparent text-n35 hover:bg-red-50 hover:text-red-600";
const TOOLBAR_TOOLTIP = "max-w-none rounded-[5px] px-1.5 py-1 text-[10px] leading-none shadow-none";

export type ToolId = "select" | "text";

const TOOLS = [
  { id: "select", label: "Select", shortcut: "V", Icon: MousePointer2 },
  { id: "text", label: "Text", shortcut: "T", Icon: Type },
] as const satisfies readonly { id: ToolId; label: string; shortcut: string; Icon: typeof Type }[];

/** Anywhere a keystroke means text, not a command. */
const TYPING_CONTEXT =
  'input, textarea, select, [contenteditable="true"], [role="textbox"], [role="menu"], [role="dialog"]';

function Rule({ dark = false }: { dark?: boolean }) {
  return <span aria-hidden="true" className={cn("mx-0.5 h-5 w-px shrink-0", dark ? "bg-white/15" : "bg-n92")} />;
}

const BASE_FONT_REFERENCE = DOCUMENT_BASE_FONT_SIZE;
const MIN_FONT_PERCENT = 80;
const MAX_FONT_PERCENT = 128;
const MIN_PAGE_GAP = 0;
const MAX_PAGE_GAP = 32;
// Template defaults span from the dense 24px Ledger frame to Editorial
// Index's 84px horizontal rail. Leave useful room on both sides of those
// authored values so every template can visibly move in either direction.
const MIN_PAGE_MARGIN = 0;
const MAX_PAGE_MARGIN = 144;

function TypeDensityControl({ value, onValueChange }: { value: number; onValueChange: (value: number) => void }) {
  const percent = Math.round((value / BASE_FONT_REFERENCE) * 100);
  const [draft, setDraft] = useState<string | null>(null);

  const commitPercent = (next: number) => {
    const bounded = Math.max(MIN_FONT_PERCENT, Math.min(MAX_FONT_PERCENT, next));
    onValueChange(Number(((bounded / 100) * BASE_FONT_REFERENCE).toFixed(3)));
  };

  return (
    <RadixPopover.Root onOpenChange={(open) => { if (open) setDraft(null); }}>
      <Tooltip>
        <TooltipTrigger asChild>
          <RadixPopover.Trigger asChild>
            <button type="button" aria-label={`Text and spacing, ${percent} percent`} className={cn(ICON_BUTTON, ICON_IDLE)}>
              <ALargeSmall className="size-[18px]" strokeWidth={2.2} aria-hidden="true" />
            </button>
          </RadixPopover.Trigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" className={TOOLBAR_TOOLTIP}>Text & spacing ({percent}%)</TooltipContent>
      </Tooltip>
      <RadixPopover.Portal>
        <RadixPopover.Content side="bottom" align="center" sideOffset={6} collisionPadding={12}
          className="z-50 w-56 rounded-[9px] border border-n92 bg-white p-3 shadow-[0_10px_30px_rgb(13_17_27/0.14)] outline-none">
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="text-[11px] font-medium text-content">Text & spacing</span>
            <label className="flex h-7 items-center rounded-[6px] border border-n92 bg-n95 px-2 focus-within:border-brand/50 focus-within:ring-2 focus-within:ring-brand/20">
              <span className="sr-only">Text and spacing percentage</span>
              <input
                type="number"
                min={MIN_FONT_PERCENT}
                max={MAX_FONT_PERCENT}
                step={1}
                value={draft ?? String(percent)}
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (!event.target.value.trim()) return;
                  const next = Number(event.target.value);
                  if (Number.isFinite(next)) commitPercent(next);
                }}
                onFocus={(event) => event.currentTarget.select()}
                onBlur={() => { commitPercent(Number(draft) || percent); setDraft(null); }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                  if (event.key === "Escape") { setDraft(null); event.currentTarget.blur(); }
                }}
                className="w-9 bg-transparent text-right text-[11px] tabular-nums text-content outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
              <span className="text-[11px] text-n35">%</span>
            </label>
          </div>
          <RangeSlider
            label="Text and spacing percentage"
            min={MIN_FONT_PERCENT}
            max={MAX_FONT_PERCENT}
            step={1}
            ticks={5}
            value={percent}
            valueText={`${percent}%`}
            onValueChange={(next) => { setDraft(null); commitPercent(next); }}
            className="h-7"
          />
          <RadixPopover.Arrow className="fill-white" />
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}

function PageGapControl({ value, onValueChange }: { value: number; onValueChange: (value: number) => void }) {
  const displayedValue = Number.isInteger(value) ? String(value) : value.toFixed(1);
  const [draft, setDraft] = useState<string | null>(null);

  const commitGap = (next: number) => {
    const bounded = Math.max(MIN_PAGE_GAP, Math.min(MAX_PAGE_GAP, next));
    onValueChange(Number((Math.round(bounded * 2) / 2).toFixed(1)));
  };

  return (
    <RadixPopover.Root onOpenChange={(open) => { if (open) setDraft(null); }}>
      <Tooltip>
        <TooltipTrigger asChild>
          <RadixPopover.Trigger asChild>
            <button type="button" aria-label={`Page gap, ${displayedValue} pixels`} className={cn(ICON_BUTTON, ICON_IDLE)}>
              <BetweenVerticalStart className="size-3.5" aria-hidden="true" />
            </button>
          </RadixPopover.Trigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" className={TOOLBAR_TOOLTIP}>Page gap ({displayedValue}px)</TooltipContent>
      </Tooltip>
      <RadixPopover.Portal>
        <RadixPopover.Content side="bottom" align="center" sideOffset={6} collisionPadding={12}
          className="z-50 w-56 rounded-[9px] border border-n92 bg-white p-3 shadow-[0_10px_30px_rgb(13_17_27/0.14)] outline-none">
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="text-[11px] font-medium text-content">Page gap</span>
            <label className="flex h-7 items-center rounded-[6px] border border-n92 bg-n95 px-2 focus-within:border-brand/50 focus-within:ring-2 focus-within:ring-brand/20">
              <span className="sr-only">Page gap in pixels</span>
              <input
                type="number"
                min={MIN_PAGE_GAP}
                max={MAX_PAGE_GAP}
                step={0.5}
                value={draft ?? displayedValue}
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (!event.target.value.trim()) return;
                  const next = Number(event.target.value);
                  if (Number.isFinite(next)) commitGap(next);
                }}
                onFocus={(event) => event.currentTarget.select()}
                onBlur={() => {
                  const next = draft === null || !draft.trim() ? value : Number(draft);
                  commitGap(Number.isFinite(next) ? next : value);
                  setDraft(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                  if (event.key === "Escape") { setDraft(null); event.currentTarget.blur(); }
                }}
                className="w-9 bg-transparent text-right text-[11px] tabular-nums text-content outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
              <span className="text-[11px] text-n35">px</span>
            </label>
          </div>
          <RangeSlider
            label="Page gap between top-level groups"
            min={MIN_PAGE_GAP}
            max={MAX_PAGE_GAP}
            step={0.5}
            ticks={5}
            value={value}
            valueText={`${displayedValue}px`}
            onValueChange={(next) => { setDraft(null); commitGap(next); }}
            className="h-7"
          />
          <RadixPopover.Arrow className="fill-white" />
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}

type PageMarginMode = "all" | "horizontal" | "vertical";

function PageMarginControl({
  horizontal,
  vertical,
  onValueChange,
}: {
  horizontal: number;
  vertical: number;
  onValueChange: (mode: PageMarginMode, value: number) => void;
}) {
  const [mode, setMode] = useState<PageMarginMode>("all");
  const [draft, setDraft] = useState<string | null>(null);
  const mixed = mode === "all" && horizontal !== vertical;
  const value = mode === "horizontal"
    ? horizontal
    : mode === "vertical"
      ? vertical
      : mixed
        ? Math.round((horizontal + vertical) / 2)
        : horizontal;
  const displayedValue = String(Math.round(value));
  const equalMargins = horizontal === vertical;
  const modeLabel = mode === "horizontal" ? "Left–right" : mode === "vertical" ? "Top–bottom" : "All sides";

  const commitMargin = (next: number) => {
    const bounded = Math.max(MIN_PAGE_MARGIN, Math.min(MAX_PAGE_MARGIN, next));
    onValueChange(mode, Math.round(bounded));
  };

  return (
    <RadixPopover.Root onOpenChange={(open) => { if (open) setDraft(null); }}>
      <Tooltip>
        <TooltipTrigger asChild>
          <RadixPopover.Trigger asChild>
            <button
              type="button"
              aria-label={equalMargins
                ? `Page margin, ${Math.round(horizontal)} pixels`
                : `Page margins, ${Math.round(horizontal)} pixels left and right, ${Math.round(vertical)} pixels top and bottom`}
              className={cn(ICON_BUTTON, ICON_IDLE)}
            >
              <Frame className="size-3.5" aria-hidden="true" />
            </button>
          </RadixPopover.Trigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" className={TOOLBAR_TOOLTIP}>
          {equalMargins ? `Page margin (${Math.round(horizontal)}px)` : `Page margins (L–R ${Math.round(horizontal)}px · T–B ${Math.round(vertical)}px)`}
        </TooltipContent>
      </Tooltip>
      <RadixPopover.Portal>
        <RadixPopover.Content side="bottom" align="center" sideOffset={6} collisionPadding={12}
          className="z-50 w-56 rounded-[9px] border border-n92 bg-white p-3 shadow-[0_10px_30px_rgb(13_17_27/0.14)] outline-none">
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="text-[11px] font-medium text-content">Page margin</span>
            <label className="flex h-7 items-center rounded-[6px] border border-n92 bg-n95 px-2 focus-within:border-brand/50 focus-within:ring-2 focus-within:ring-brand/20">
              <span className="sr-only">{modeLabel} page margin in pixels</span>
              <input
                aria-label={`${modeLabel} page margin in pixels`}
                type="number"
                min={MIN_PAGE_MARGIN}
                max={MAX_PAGE_MARGIN}
                step={1}
                value={draft ?? (mixed ? "" : displayedValue)}
                placeholder={mixed ? "Mixed" : undefined}
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (!event.target.value.trim()) return;
                  const next = Number(event.target.value);
                  if (Number.isFinite(next)) commitMargin(next);
                }}
                onFocus={(event) => event.currentTarget.select()}
                onBlur={() => {
                  if (draft !== null && draft.trim()) {
                    const next = Number(draft);
                    if (Number.isFinite(next)) commitMargin(next);
                  }
                  setDraft(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                  if (event.key === "Escape") { setDraft(null); event.currentTarget.blur(); }
                }}
                className="w-11 bg-transparent text-right text-[11px] tabular-nums text-content outline-none placeholder:text-n80 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
              <span className="text-[11px] text-n35">px</span>
            </label>
          </div>
          <div role="radiogroup" aria-label="Margin sides" className="mb-2 grid grid-cols-3 gap-0.5 rounded-[7px] border border-n92 bg-n95 p-0.5">
            {([
              { id: "all", label: "All", ariaLabel: "All sides", Icon: Frame },
              { id: "horizontal", label: "L–R", ariaLabel: "Left and right", Icon: MoveHorizontal },
              { id: "vertical", label: "T–B", ariaLabel: "Top and bottom", Icon: MoveVertical },
            ] as const).map(({ id, label, ariaLabel, Icon }) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-label={ariaLabel}
                aria-checked={mode === id}
                onClick={() => { setMode(id); setDraft(null); }}
                className={cn(
                  "flex h-7 items-center justify-center gap-1 rounded-[5px] border text-[9.5px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand/45",
                  mode === id ? SEGMENT_ACTIVE : SEGMENT_IDLE,
                )}
              >
                <Icon className="size-3" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <RangeSlider
            label={`${modeLabel} page margin`}
            min={MIN_PAGE_MARGIN}
            max={MAX_PAGE_MARGIN}
            step={1}
            ticks={5}
            value={value}
            valueText={mixed ? `Mixed, average ${displayedValue}px` : `${displayedValue}px`}
            onValueChange={(next) => { setDraft(null); commitMargin(next); }}
            className="h-7"
          />
          <RadixPopover.Arrow className="fill-white" />
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}

function PageSizeControl({ value, onValueChange }: { value: DocPageSize; onValueChange: (value: DocPageSize) => void }) {
  const label = value === "a4" ? "A4" : "Letter";
  const [open, setOpen] = useState(false);
  return (
    <RadixPopover.Root open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <RadixPopover.Trigger asChild>
            <button type="button" aria-label={`Page size, ${label}`} className={cn(ICON_BUTTON, ICON_IDLE, "flex w-auto items-center gap-0.5 px-1.5 text-[9px] font-semibold")}>
              <span>{value === "a4" ? "A4" : "LTR"}</span>
              <ChevronDown className="size-2.5 text-n80" aria-hidden="true" />
            </button>
          </RadixPopover.Trigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" className={TOOLBAR_TOOLTIP}>Page size: {label}</TooltipContent>
      </Tooltip>
      <RadixPopover.Portal>
        <RadixPopover.Content side="bottom" align="start" sideOffset={6} collisionPadding={12}
          className="z-50 w-36 rounded-[9px] border border-n92 bg-white p-1.5 shadow-[0_10px_30px_rgb(13_17_27/0.14)] outline-none">
          <div className="px-2 pb-1.5 pt-1 text-[10px] font-medium text-n35">Page size</div>
          {(["a4", "letter"] as const).map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => { onValueChange(size); setOpen(false); }}
              className={cn(
                "flex h-8 w-full items-center rounded-[6px] px-2 text-left text-[11px] outline-none transition-colors hover:bg-n95 focus-visible:ring-2 focus-visible:ring-brand/45",
                value === size ? "font-medium text-content" : "text-n35",
              )}
            >
              <span>{size === "a4" ? "A4" : "Letter"}</span>
              {value === size ? <Check className="ml-auto size-3.5 text-brand" aria-hidden="true" /> : null}
            </button>
          ))}
          <RadixPopover.Arrow className="fill-white" />
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}

function FloatingLinkField({ label, value, placeholder, onSave, className }: { label: string; value: string; placeholder: string; onSave: (value: string) => void; className: string }) {
  const inputRef = useRef<HTMLInputElement>(null);

  const commit = () => {
    const next = inputRef.current?.value.trim() ?? "";
    if (next !== value) onSave(next);
  };

  return (
    <input
      ref={inputRef}
      aria-label={label}
      defaultValue={value}
      placeholder={placeholder}
      spellCheck={false}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        } else if (event.key === "Escape") {
          event.preventDefault();
          event.currentTarget.value = value;
          event.currentTarget.blur();
        }
      }}
      className={cn("min-w-0 bg-transparent px-2 text-[11px] text-white outline-none placeholder:text-white/30", className)}
    />
  );
}

function FloatingLinkEditor({ label, value, onLabelSave, onSave }: { label?: string; value: string; onLabelSave?: (value: string) => void; onSave: (value: string) => void }) {
  return (
    <div className="flex h-8 shrink-0 items-center rounded-[7px] border border-white/10 bg-white/[0.06] text-white/65 focus-within:border-white/25 focus-within:bg-white/[0.09]">
      <Link2 className="ml-2 size-3.5 shrink-0" aria-hidden="true" />
      {label !== undefined && onLabelSave ? (
        <FloatingLinkField label="Link text" value={label} placeholder="Link text" onSave={onLabelSave} className="w-28 border-r border-white/10" />
      ) : null}
      <FloatingLinkField label="Link URL" value={value} placeholder="https://" onSave={onSave} className="w-48" />
    </div>
  );
}

export function Toolbar({
  tool,
  onTool,
  templates,
  onTemplates,
  selectionLabel,
  onCopy,
  onPaste,
  onDuplicate,
  onDelete,
  onHide,
  onMoveUp,
  onMoveDown,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  format,
  link,
  baseFontSize,
  onBaseFontSize,
  pageGap,
  onPageGap,
  pageMarginHorizontal,
  pageMarginVertical,
  onPageMarginChange,
  background,
  onBackground,
  fontColor,
  onFontColor,
  pageSize,
  onPageSize,
  onUpdateFromProfile,
  profileUpdateAvailable = false,
  updatingFromProfile = false,
  profileUpdateError = null,
  variant = "page",
}: {
  tool: ToolId;
  onTool: (tool: ToolId) => void;
  templates: Templates;
  /** Part of the call-site contract; the picker renders its own specimen pages. */
  onTemplates: (next: Templates) => void;
  /** What is selected, already humanised ("Role", "Bullet"). Null when nothing is. */
  selectionLabel: string | null;
  /** Each is null when it does not apply right now. */
  onCopy: (() => void) | null;
  onPaste: (() => void) | null;
  onDuplicate: (() => void) | null;
  onDelete: (() => void) | null;
  onHide: (() => void) | null;
  onMoveUp: (() => void) | null;
  onMoveDown: (() => void) | null;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** Formatting for the current canvas selection. */
  format?: {
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strike: boolean;
    onBold: (next: boolean) => void;
    onItalic: (next: boolean) => void;
    onUnderline: (next: boolean) => void;
    onStrike: (next: boolean) => void;
  } | null;
  /** URL editor shown when the selected canvas item is a link. */
  link?: { id: string; label?: string; value: string; onLabelSave?: (value: string) => void; onSave: (value: string) => void } | null;
  /** Global page presentation controls live in the canvas toolbar. */
  baseFontSize: number;
  onBaseFontSize: (value: number) => void;
  pageGap: number;
  onPageGap: (value: number) => void;
  pageMarginHorizontal: number;
  pageMarginVertical: number;
  onPageMarginChange: (mode: PageMarginMode, value: number) => void;
  background: string;
  onBackground: (value: string) => void;
  fontColor: string;
  onFontColor: (value: string) => void;
  pageSize: DocPageSize;
  onPageSize: (value: DocPageSize) => void;
  /** Explicitly replace this document's preserved master-profile snapshot. */
  onUpdateFromProfile?: () => void;
  profileUpdateAvailable?: boolean;
  updatingFromProfile?: boolean;
  profileUpdateError?: string | null;
  variant?: "page" | "floating";
}) {
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [isApple, setIsApple] = useState(false);
  const activeTemplate = resolveDocTemplate(templates.doc);
  const toolButtons = useRef<(HTMLButtonElement | null)[]>([]);

  // Deferred to an effect: the server has no platform to read, so deciding
  // between ⌘ and Ctrl during render would mismatch on hydration.
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      setIsApple(/Mac|iPhone|iPad/.test(navigator.platform)),
    );
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (variant !== "page") return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest(TYPING_CONTEXT)) return;
      const key = event.key.toLowerCase();

      if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey) {
        if (key === "z") {
          if (!canUndo) return;
          event.preventDefault();
          onUndo();
          return;
        }
        if (key === "y") {
          if (!canRedo) return;
          event.preventDefault();
          onRedo();
          return;
        }
        const run =
          key === "c" ? onCopy : key === "v" ? onPaste : key === "d" ? onDuplicate : null;
        if (!run) return;
        event.preventDefault();
        run();
        return;
      }

      if ((event.metaKey || event.ctrlKey) && event.shiftKey && key === "z") {
        if (!canRedo) return;
        event.preventDefault();
        onRedo();
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;

      if (key === "v" || key === "t") {
        event.preventDefault();
        onTool(key === "v" ? "select" : "text");
        return;
      }

      if (key === "delete" || key === "backspace") {
        if (!onDelete) return;
        event.preventDefault();
        onDelete();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [variant, onTool, onCopy, onPaste, onDuplicate, onDelete, canUndo, canRedo, onUndo, onRedo]);

  const moveTool = (from: number, delta: number) => {
    const next = (from + delta + TOOLS.length) % TOOLS.length;
    onTool(TOOLS[next].id);
    toolButtons.current[next]?.focus();
  };

  const mod = isApple ? "⌘" : "Ctrl+";
  const subject = selectionLabel ? ` ${selectionLabel.toLowerCase()}` : "";
  const actions = [
    { id: "move-up", label: "Move up", shortcut: "", Icon: ArrowUp, run: onMoveUp, subject },
    { id: "move-down", label: "Move down", shortcut: "", Icon: ArrowDown, run: onMoveDown, subject },
    { id: "copy", label: "Copy", shortcut: `${mod}C`, Icon: Copy, run: onCopy, subject },
    { id: "paste", label: "Paste", shortcut: `${mod}V`, Icon: ClipboardPaste, run: onPaste, subject: "" },
    { id: "duplicate", label: "Duplicate", shortcut: `${mod}D`, Icon: Files, run: onDuplicate, subject },
    { id: "delete", label: "Delete", shortcut: "Del", Icon: Trash2, run: onDelete, subject },
    { id: "hide", label: "Hide", shortcut: "", Icon: EyeOff, run: onHide, subject },
  ].filter((action): action is typeof action & { run: () => void } => action.run !== null);
  const floating = variant === "floating";
  const segmentGroup = floating
    ? "flex items-center gap-0.5 rounded-[8px] border border-white/10 bg-white/[0.04] p-0.5"
    : SEGMENT_GROUP;
  const segmentActive = floating ? "border-brand bg-brand text-white" : SEGMENT_ACTIVE;
  const segmentIdle = floating
    ? "border-transparent bg-transparent text-white/65 hover:bg-white/10 hover:text-white"
    : SEGMENT_IDLE;
  const iconIdle = floating
    ? "border-transparent text-white/65 hover:bg-white/10 hover:text-white"
    : ICON_IDLE;
  const iconDanger = floating
    ? "border-transparent text-white/65 hover:bg-red-500/20 hover:text-red-300"
    : ICON_DANGER;

  return (
    <TooltipProvider>
      <div data-editor-toolbar data-toolbar-variant={variant} className={cn(
        "no-print gap-1.5",
        floating
          ? "flex h-11 items-center rounded-[14px] border border-white/10 bg-[#1e1e1f] px-2.5 text-white shadow-[0_14px_36px_rgb(13_17_27/0.28)]"
          : cn(PANEL_HEADER, "no-scrollbar w-full overflow-x-auto px-2"),
      )}>
        {!floating ? <>
        <PageSizeControl value={pageSize} onValueChange={onPageSize} />
        <Rule />
        <div role="radiogroup" aria-label="Tool" className="flex shrink-0 items-center gap-1">
          {TOOLS.map(({ id, label, shortcut, Icon }, index) => {
            const active = id === tool;
            return (
              <Tooltip key={id}>
                <TooltipTrigger asChild>
                  <button
                    ref={(node) => {
                      toolButtons.current[index] = node;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={`${label} tool`}
                    tabIndex={active ? 0 : -1}
                    onClick={() => onTool(id)}
                    onKeyDown={(event) => {
                      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                        event.preventDefault();
                        moveTool(index, 1);
                      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                        event.preventDefault();
                        moveTool(index, -1);
                      }
                    }}
                    className={cn(ICON_BUTTON, active ? "border-transparent bg-n95 text-brand" : ICON_IDLE)}
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className={TOOLBAR_TOOLTIP}>
                  {label} ({shortcut})
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>

        <Rule />
        <Tooltip>
          <TooltipTrigger asChild><button type="button" disabled={!canUndo} aria-label="Undo" onClick={onUndo} className={cn(ICON_BUTTON, ICON_IDLE, "disabled:pointer-events-none disabled:opacity-30")}><Undo2 className="size-3.5" aria-hidden="true" /></button></TooltipTrigger>
          <TooltipContent side="bottom" className={TOOLBAR_TOOLTIP}>Undo ({mod}Z)</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild><button type="button" disabled={!canRedo} aria-label="Redo" onClick={onRedo} className={cn(ICON_BUTTON, ICON_IDLE, "disabled:pointer-events-none disabled:opacity-30")}><Redo2 className="size-3.5" aria-hidden="true" /></button></TooltipTrigger>
          <TooltipContent side="bottom" className={TOOLBAR_TOOLTIP}>Redo ({mod}Shift+Z)</TooltipContent>
        </Tooltip></> : null}

        {floating ? <>{link ? (
          <>
            <FloatingLinkEditor key={`${link.id}:${link.label ?? ""}:${link.value}`} label={link.label} value={link.value} onLabelSave={link.onLabelSave} onSave={link.onSave} />
            {(actions.length > 0 || format) ? <Rule dark /> : null}
          </>
        ) : null}

        {actions.length > 0 ? (
          <>
            {actions.map(({ id, label, shortcut, Icon, run, subject: actionSubject }) => (
              <Tooltip key={id}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={`${label}${actionSubject}`}
                    onClick={run}
                    className={cn(ICON_BUTTON, id === "delete" ? iconDanger : iconIdle)}
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className={TOOLBAR_TOOLTIP}>
                  {shortcut ? `${label} (${shortcut})` : label}
                </TooltipContent>
              </Tooltip>
            ))}
          </>
        ) : null}

        {format ? (
          <>
            {actions.length && !link ? <Rule dark /> : null}
            <div className={segmentGroup} role="group" aria-label="Text formatting">
              {[
                { id: "bold", label: "Bold", shortcut: `${mod}B`, active: format.bold, Icon: Bold, run: () => format.onBold(!format.bold) },
                { id: "italic", label: "Italic", shortcut: `${mod}I`, active: format.italic, Icon: Italic, run: () => format.onItalic(!format.italic) },
                { id: "underline", label: "Underline", shortcut: `${mod}U`, active: format.underline, Icon: Underline, run: () => format.onUnderline(!format.underline) },
                { id: "strike", label: "Strikethrough", shortcut: `${mod}Shift+X`, active: format.strike, Icon: Strikethrough, run: () => format.onStrike(!format.strike) },
              ].map(({ id, label, shortcut, active, Icon, run }) => (
                <Tooltip key={id}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label={label}
                      aria-pressed={active}
                      onPointerDown={(event) => event.preventDefault()}
                      onClick={run}
                      className={cn(SEGMENT_BUTTON, active ? segmentActive : segmentIdle)}
                    >
                      <Icon className="size-3.5" aria-hidden="true" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className={TOOLBAR_TOOLTIP}>{label} ({shortcut})</TooltipContent>
                </Tooltip>
              ))}
            </div>
          </>
        ) : null}

        </> : null}

        {!floating ? <><Rule />
        <div className="flex shrink-0 items-center gap-1" aria-label="Page presentation">
          <TypeDensityControl value={baseFontSize} onValueChange={onBaseFontSize} />
          <PageGapControl value={pageGap} onValueChange={onPageGap} />
          <PageMarginControl
            horizontal={pageMarginHorizontal}
            vertical={pageMarginVertical}
            onValueChange={onPageMarginChange}
          />
          <PageColorPicker
            value={fontColor}
            onValueChange={onFontColor}
            label="Font color"
            indicator="text"
            compact
          />
          <PageColorPicker
            value={background}
            onValueChange={onBackground}
            label="Page background"
            compact
          />
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          {onUpdateFromProfile ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={profileUpdateAvailable ? "Update this resume from the master profile, changes available" : "Update this resume from the master profile"}
                  disabled={updatingFromProfile}
                  onClick={onUpdateFromProfile}
                  className={cn(ICON_BUTTON, ICON_IDLE, "relative disabled:cursor-wait disabled:opacity-60")}
                >
                  <RotateCw className={cn("size-3.5", updatingFromProfile && "animate-spin")} aria-hidden="true" />
                  {profileUpdateAvailable ? <span className="absolute right-0 top-0 size-1.5 rounded-full bg-orange-500 ring-2 ring-white" aria-hidden="true" /> : null}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className={TOOLBAR_TOOLTIP}>
                {profileUpdateError ?? "Use the latest master profile content"}
              </TooltipContent>
            </Tooltip>
          ) : null}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={`Template, currently ${activeTemplate.name}`}
                aria-haspopup="dialog"
                onClick={() => setTemplatesOpen(true)}
                className={cn(ICON_BUTTON, ICON_IDLE)}
              >
                <LayoutTemplate className="size-3.5" aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className={TOOLBAR_TOOLTIP}>Change template</TooltipContent>
          </Tooltip>
        </div>
        </> : null}
      </div>

      {!floating ? <TemplatesModal
        open={templatesOpen}
        onOpenChange={setTemplatesOpen}
        templates={templates}
        onChange={onTemplates}
      /> : null}
    </TooltipProvider>
  );
}
