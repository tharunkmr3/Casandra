"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  CaseSensitive,
  Copy,
  LayoutTemplate,
  MousePointer2,
  Trash2,
  Type,
} from "lucide-react";
import { resolveDocTemplate, type Templates } from "@/lib/templates";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { PANEL_HEADER } from "./editor-ui";
import { TemplatesModal } from "./templates-modal";

/**
 * The toolbar is a row in the canvas column, directly beneath the canvas
 * header, so it borrows the shared header band rather than floating over the
 * page. Tools on the left never change; the middle is only ever as wide as the
 * current selection justifies, which is what keeps the bar quiet when nothing
 * is selected.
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
const ICON_ACTIVE = "border-n92 bg-n95 text-content";
const TOOLBAR_TOOLTIP = "max-w-none rounded-[5px] px-1.5 py-1 text-[10px] leading-none shadow-none";

export type ToolId = "select" | "text";

type Align = "left" | "center" | "right" | "justify";

const TOOLS = [
  { id: "select", label: "Select", shortcut: "V", Icon: MousePointer2 },
  { id: "text", label: "Text", shortcut: "T", Icon: Type },
] as const satisfies readonly { id: ToolId; label: string; shortcut: string; Icon: typeof Type }[];

const ALIGNMENTS = [
  { id: "left", label: "Align left", Icon: AlignLeft },
  { id: "center", label: "Align centre", Icon: AlignCenter },
  { id: "right", label: "Align right", Icon: AlignRight },
  { id: "justify", label: "Justify", Icon: AlignJustify },
] as const satisfies readonly { id: Align; label: string; Icon: typeof AlignLeft }[];

/** Anywhere a keystroke means text, not a command. */
const TYPING_CONTEXT =
  'input, textarea, select, [contenteditable="true"], [role="textbox"], [role="menu"], [role="dialog"]';

function Rule() {
  return <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-n92" />;
}

export function Toolbar({
  tool,
  onTool,
  templates,
  onTemplates,
  selectionLabel,
  format,
  onDelete,
  onDuplicate,
}: {
  tool: ToolId;
  onTool: (tool: ToolId) => void;
  templates: Templates;
  /** Part of the call-site contract; the picker renders its own specimen pages. */
  onTemplates: (next: Templates) => void;
  /** What is selected, already humanised (e.g. "Role", "Bullet"). Null when nothing is. */
  selectionLabel: string | null;
  /** Null when the selection has no text to format. */
  format: {
    bold: boolean;
    onBold: (next: boolean) => void;
    uppercase: boolean;
    onUppercase: (next: boolean) => void;
    align: Align;
    onAlign: (next: Align) => void;
  } | null;
  onDelete: (() => void) | null;
  onDuplicate: (() => void) | null;
}) {
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const activeTemplate = resolveDocTemplate(templates.doc);
  const toolButtons = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const target = event.target;
      if (target instanceof Element && target.closest(TYPING_CONTEXT)) return;
      const key = event.key.toLowerCase();
      if (key !== "v" && key !== "t") return;
      event.preventDefault();
      onTool(key === "v" ? "select" : "text");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onTool]);

  const moveTool = (from: number, delta: number) => {
    const next = (from + delta + TOOLS.length) % TOOLS.length;
    onTool(TOOLS[next].id);
    toolButtons.current[next]?.focus();
  };

  const contextual = selectionLabel !== null;

  return (
    <TooltipProvider>
      <div
        data-editor-toolbar
        className={cn(PANEL_HEADER, "no-print gap-1 px-2")}
      >
        <div role="radiogroup" aria-label="Tool" className={SEGMENT_GROUP}>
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
                    className={cn(SEGMENT_BUTTON, active ? SEGMENT_ACTIVE : SEGMENT_IDLE)}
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

        {contextual ? (
          <>
            <Rule />
            <span className="shrink-0 truncate text-[11px] text-n35">{selectionLabel}</span>

            {format ? (
              <>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label="Bold"
                      aria-pressed={format.bold}
                      onClick={() => format.onBold(!format.bold)}
                      className={cn(ICON_BUTTON, format.bold ? ICON_ACTIVE : ICON_IDLE)}
                    >
                      <Bold className="size-3.5" aria-hidden="true" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className={TOOLBAR_TOOLTIP}>Bold (⌘B)</TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label="Uppercase"
                      aria-pressed={format.uppercase}
                      onClick={() => format.onUppercase(!format.uppercase)}
                      className={cn(ICON_BUTTON, format.uppercase ? ICON_ACTIVE : ICON_IDLE)}
                    >
                      <CaseSensitive className="size-4" aria-hidden="true" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className={TOOLBAR_TOOLTIP}>Uppercase</TooltipContent>
                </Tooltip>

                <div className={SEGMENT_GROUP} role="group" aria-label="Text alignment">
                  {ALIGNMENTS.map(({ id, label, Icon }) => {
                    const active = format.align === id;
                    return (
                      <Tooltip key={id}>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            aria-label={label}
                            aria-pressed={active}
                            onClick={() => format.onAlign(id)}
                            className={cn(SEGMENT_BUTTON, active ? SEGMENT_ACTIVE : SEGMENT_IDLE)}
                          >
                            <Icon className="size-3.5" aria-hidden="true" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom" className={TOOLBAR_TOOLTIP}>{label}</TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
              </>
            ) : null}

            {onDuplicate ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Duplicate ${selectionLabel.toLowerCase()}`}
                    onClick={onDuplicate}
                    className={cn(ICON_BUTTON, ICON_IDLE)}
                  >
                    <Copy className="size-3.5" aria-hidden="true" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className={TOOLBAR_TOOLTIP}>Duplicate</TooltipContent>
              </Tooltip>
            ) : null}

            {onDelete ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Delete ${selectionLabel.toLowerCase()}`}
                    onClick={onDelete}
                    className={cn(
                      ICON_BUTTON,
                      "border-transparent text-n35 hover:bg-red-50 hover:text-red-600",
                    )}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className={TOOLBAR_TOOLTIP}>Delete</TooltipContent>
              </Tooltip>
            ) : null}
          </>
        ) : null}

        <div className="ml-auto flex shrink-0 items-center">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={`Template, currently ${activeTemplate.name}`}
                aria-haspopup="dialog"
                onClick={() => setTemplatesOpen(true)}
                className="flex h-7 items-center gap-1.5 rounded-[6px] border border-n92 px-2 text-[11px] text-n35 outline-none transition-colors hover:bg-n95 hover:text-content focus-visible:ring-2 focus-visible:ring-brand/45"
              >
                <LayoutTemplate className="size-3.5" aria-hidden="true" />
                <span>Template</span>
                <span className="text-n80">·</span>
                <span className="max-w-[96px] truncate text-content">{activeTemplate.name}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className={TOOLBAR_TOOLTIP}>Change template</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <TemplatesModal
        open={templatesOpen}
        onOpenChange={setTemplatesOpen}
        templates={templates}
        onChange={onTemplates}
      />
    </TooltipProvider>
  );
}
