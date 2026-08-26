"use client";

import * as React from "react";
import { ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Dense primitives for the editor, matching the Figma: 12px type, 24px rows,
 * 4px row radius, 6px field radius, a neutral grey scale and one blue.
 * Deliberately separate from the marketing components, which use the softer
 * Acctual language.
 */

/* --- sidebar scaffolding --------------------------------------------------- */

/**
 * One header band across the whole editor. The canvas and every panel sit
 * side by side, so their headers have to line up exactly or the app reads as
 * three tools bolted together rather than one.
 */
export const PANEL_HEADER =
  "flex h-10 shrink-0 items-center border-b border-n92 bg-n100";

export function PanelLabel({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex h-8 w-full items-center px-2">
      <span className="text-[12px] font-medium text-content">{children}</span>
      {action ? <span className="ml-auto flex items-center">{action}</span> : null}
    </div>
  );
}

/** A 24px tree row: [grip] [indent] label [controls] */
export function TreeRow({
  label,
  icon,
  depth = 0,
  active,
  dimmed,
  onSelect,
  controls,
  grip,
  draggable,
  onDragStart,
  onDragOver,
  onDrop,
  dropEdge,
}: {
  label: string;
  icon?: React.ReactNode;
  depth?: 0 | 1;
  active?: boolean;
  dimmed?: boolean;
  onSelect?: () => void;
  controls?: React.ReactNode;
  grip?: React.ReactNode;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  dropEdge?: "top" | "bottom" | null;
}) {
  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={cn(
        "group/row flex h-6 w-full items-center gap-2 rounded-row px-2",
        active ? "bg-sel" : "hover:bg-n95",
        dropEdge === "top" && "shadow-[inset_0_2px_0_0_var(--color-brand)]",
        dropEdge === "bottom" && "shadow-[inset_0_-2px_0_0_var(--color-brand)]",
      )}
    >
      {/* The grip only appears on hover, exactly as in the design. */}
      <span
        className={cn(
          "flex size-6 shrink-0 items-center justify-center",
          draggable
            ? "cursor-grab opacity-0 transition-opacity group-hover/row:opacity-50 active:cursor-grabbing"
            : "opacity-50",
        )}
      >
        {grip ?? icon}
      </span>

      {depth === 1 ? <span aria-hidden className="w-4 shrink-0" /> : null}

      <button
        type="button"
        onClick={onSelect}
        className={cn(
          "min-w-0 flex-1 truncate text-left text-[12px]",
          active ? "font-medium text-content" : "text-n20",
          dimmed && "line-through opacity-45",
        )}
      >
        {label}
      </button>

      {controls ? (
        <span className="flex shrink-0 items-center">{controls}</span>
      ) : null}
    </div>
  );
}

/** 24px icon button used for the eye toggles. */
export function RowIconButton({
  onClick,
  label,
  active,
  children,
}: {
  onClick?: () => void;
  label: string;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "flex size-6 items-center justify-center rounded-row transition-opacity hover:bg-n92",
        active
          ? "opacity-50"
          : "opacity-0 group-hover/row:opacity-50 focus-visible:opacity-100",
      )}
    >
      {children}
    </button>
  );
}

/* --- inspector fields ------------------------------------------------------ */

/** Label on the left, control on the right — the Figma "Data fields" pattern. */
export function DataField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2 px-2 py-[3px]">
      <span className="w-[80px] shrink-0 text-[12px] text-n35">{label}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function TextBox({
  className,
  ...props
}: React.ComponentProps<"input">) {
  return (
    <input
      {...props}
      className={cn(
        "h-[27px] w-[calc(100%-2.75rem)] rounded-field bg-n95 px-2 text-[12px] text-content",
        "placeholder:text-n80 focus:bg-n92 focus:outline-none",
        "focus-visible:ring-2 focus-visible:ring-brand/40",
        className,
      )}
    />
  );
}

export function TextArea({
  className,
  ...props
}: React.ComponentProps<"textarea">) {
  return (
    <textarea
      {...props}
      className={cn(
        "w-[calc(100%-2.75rem)] resize-y rounded-field bg-n95 px-2 py-1.5 text-[12px] leading-relaxed text-content",
        "placeholder:text-n80 focus:bg-n92 focus:outline-none",
        "focus-visible:ring-2 focus-visible:ring-brand/40",
        className,
      )}
    />
  );
}

export function InspectorSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className="border-b border-n92">
      <div className="flex h-8 items-center px-2">
        <h2 className="text-[12px] font-medium text-content">{title}</h2>
        {action ? <div className="ml-auto">{action}</div> : null}
      </div>
      {children ? <div className="pb-2">{children}</div> : null}
    </section>
  );
}

/* --- toolbar --------------------------------------------------------------- */

/** A control in the floating dark toolbar. */
export function ToolbarSelect<T extends string>({
  icon,
  label,
  value,
  options,
  onChange,
  emphasis,
}: {
  icon: React.ReactNode;
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  emphasis?: boolean;
}) {
  const current = options.find((o) => o.value === value);

  return (
    <div
      className={cn(
        "relative flex h-8 items-center gap-2 rounded-[7px] pl-2 pr-2",
        emphasis ? "bg-n20" : "hover:bg-n20/60",
      )}
    >
      <span className="text-n80 [&_svg]:size-4">{icon}</span>
      <span className="truncate text-[12px] text-white">
        {current?.label ?? label}
      </span>
      <ChevronsUpDown className="size-3 shrink-0 text-n80" />

      {/* The native select carries the interaction so keyboard and mobile work. */}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
