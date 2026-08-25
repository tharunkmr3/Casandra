"use client";

import { useEffect, useRef, useState } from "react";
import {
  ClipboardPaste,
  Copy,
  Files,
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

function Rule() {
  return <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-n92" />;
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
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest(TYPING_CONTEXT)) return;
      const key = event.key.toLowerCase();

      if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey) {
        const run =
          key === "c" ? onCopy : key === "v" ? onPaste : key === "d" ? onDuplicate : null;
        if (!run) return;
        event.preventDefault();
        run();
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
  }, [onTool, onCopy, onPaste, onDuplicate, onDelete]);

  const moveTool = (from: number, delta: number) => {
    const next = (from + delta + TOOLS.length) % TOOLS.length;
    onTool(TOOLS[next].id);
    toolButtons.current[next]?.focus();
  };

  const mod = isApple ? "⌘" : "Ctrl+";
  const subject = selectionLabel ? ` ${selectionLabel.toLowerCase()}` : "";
  const actions = [
    { id: "copy", label: "Copy", shortcut: `${mod}C`, Icon: Copy, run: onCopy, subject },
    { id: "paste", label: "Paste", shortcut: `${mod}V`, Icon: ClipboardPaste, run: onPaste, subject: "" },
    { id: "duplicate", label: "Duplicate", shortcut: `${mod}D`, Icon: Files, run: onDuplicate, subject },
    { id: "delete", label: "Delete", shortcut: "Del", Icon: Trash2, run: onDelete, subject },
  ].filter((action): action is typeof action & { run: () => void } => action.run !== null);

  return (
    <TooltipProvider>
      <div data-editor-toolbar className={cn(PANEL_HEADER, "no-print gap-1 px-2")}>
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

        {actions.length > 0 ? (
          <>
            <Rule />
            {actions.map(({ id, label, shortcut, Icon, run, subject: actionSubject }) => (
              <Tooltip key={id}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={`${label}${actionSubject}`}
                    onClick={run}
                    className={cn(ICON_BUTTON, id === "delete" ? ICON_DANGER : ICON_IDLE)}
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className={TOOLBAR_TOOLTIP}>
                  {label} ({shortcut})
                </TooltipContent>
              </Tooltip>
            ))}
          </>
        ) : null}

        {selectionLabel !== null ? (
          <span className="shrink-0 truncate text-[11px] text-n35">{selectionLabel}</span>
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
