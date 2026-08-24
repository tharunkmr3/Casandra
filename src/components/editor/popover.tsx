"use client";

import * as React from "react";
import * as RadixPopover from "@radix-ui/react-popover";
import { Check, ChevronDown, ChevronRight, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Dark popover language for the floating toolbar, following the Chronicle
 * panels: a near-black card, hairline white dividers, a title row with an
 * optional reset, and controls that read as swatches, segments or theme rows
 * rather than as form fields.
 *
 * The reference screenshots are 2x; these are scaled to the editor's density
 * (12–13px type, 32px controls) so they sit correctly against a 32px toolbar.
 */

const PANEL =
  "z-50 rounded-[12px] border border-white/10 bg-[#1c1d1f] text-white shadow-[0_16px_48px_rgba(0,0,0,0.55)] " +
  "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 " +
  "data-[side=top]:slide-in-from-bottom-1";

export const Popover = RadixPopover.Root;
export const PopoverTrigger = RadixPopover.Trigger;

export function PopoverPanel({
  className,
  width = 260,
  align = "center",
  children,
  ...props
}: React.ComponentProps<typeof RadixPopover.Content> & { width?: number }) {
  return (
    <RadixPopover.Portal>
      <RadixPopover.Content
        side="top"
        align={align}
        sideOffset={10}
        collisionPadding={12}
        className={cn(PANEL, className)}
        style={{ width }}
        {...props}
      >
        {children}
      </RadixPopover.Content>
    </RadixPopover.Portal>
  );
}

export function PanelHeader({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex h-10 items-center border-b border-white/8 px-3">
      <span className="text-[13px] font-medium">{title}</span>
      {action ? (
        <button
          type="button"
          onClick={onAction}
          className="ml-auto text-[13px] text-white/55 transition-colors hover:text-white"
        >
          {action}
        </button>
      ) : null}
    </div>
  );
}

export function PanelSection({
  className,
  divided = true,
  children,
}: {
  className?: string;
  divided?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("p-3", divided && "border-b border-white/8", className)}>
      {children}
    </div>
  );
}

/** The bordered "Color ⌄" style control used inside a panel. */
export function PanelSelect({
  value,
  options,
  onChange,
  label,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <div className="relative flex h-9 items-center rounded-[8px] border border-white/12 px-3">
      <span className="text-[12.5px]">
        {options.find((o) => o.value === value)?.label ?? label}
      </span>
      <ChevronDown className="ml-auto size-3.5 text-white/50" />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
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

/* --- swatches -------------------------------------------------------------- */

export function Swatch({
  color,
  selected,
  onClick,
  label,
  size = 32,
}: {
  color: string;
  selected?: boolean;
  onClick?: () => void;
  label: string;
  size?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={selected}
      style={{ width: size, height: size, background: color }}
      className={cn(
        "rounded-[6px] border border-white/12 transition-transform",
        selected &&
          "ring-2 ring-white ring-offset-2 ring-offset-[#1c1d1f] border-transparent",
      )}
    />
  );
}

export function Disclosure({
  label,
  open,
  onToggle,
  children,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-1.5 text-[12.5px] text-white/75 transition-colors hover:text-white"
      >
        <ChevronRight
          className={cn("size-3.5 transition-transform", open && "rotate-90")}
        />
        {label}
      </button>
      {open ? <div className="mt-2.5">{children}</div> : null}
    </div>
  );
}

/* --- segmented control ----------------------------------------------------- */

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; icon: React.ReactNode; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-label={o.label}
          aria-pressed={value === o.value}
          className={cn(
            "flex h-8 flex-1 items-center justify-center rounded-[7px] border transition-colors",
            value === o.value
              ? "border-white text-white"
              : "border-white/12 text-white/55 hover:text-white",
          )}
        >
          {o.icon}
        </button>
      ))}
    </div>
  );
}

/* --- list rows ------------------------------------------------------------- */

/** The "Neutral light / Neutral dark / Accent" row from the brand kit panel. */
export function ThemeRow({
  label,
  thumb,
  selected,
  onClick,
  onMore,
  meta,
}: {
  label: string;
  thumb: React.ReactNode;
  selected?: boolean;
  onClick?: () => void;
  onMore?: () => void;
  meta?: string;
}) {
  return (
    <div
      className={cn(
        "group/theme flex items-center gap-2.5 rounded-[9px] border p-1.5 transition-colors",
        selected
          ? "border-white bg-white/5"
          : "border-white/10 hover:border-white/20",
      )}
    >
      <button
        type="button"
        onClick={onClick}
        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
      >
        <span className="grid h-[30px] w-[42px] shrink-0 place-items-center overflow-hidden rounded-[5px] border border-white/10">
          {thumb}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[12.5px]">{label}</span>
          {meta ? (
            <span className="block truncate text-[11px] text-white/45">{meta}</span>
          ) : null}
        </span>
      </button>

      {onMore ? (
        <button
          type="button"
          onClick={onMore}
          aria-label={`More options for ${label}`}
          className="mr-1 shrink-0 text-white/40 opacity-0 transition-opacity hover:text-white group-hover/theme:opacity-100"
        >
          <MoreHorizontal className="size-4" />
        </button>
      ) : (
        selected && <Check className="mr-1.5 size-3.5 shrink-0 text-white" />
      )}
    </div>
  );
}

/** Full-width action at the foot of a panel. */
export function PanelButton({
  children,
  onClick,
  icon,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-9 w-full items-center justify-center gap-2 rounded-[8px] bg-white/6 text-[12.5px] text-white transition-colors hover:bg-white/10"
    >
      {icon}
      {children}
    </button>
  );
}

/** A plain option row for simple pick-lists (fonts, resumes). */
export function OptionRow({
  label,
  labelStyle,
  meta,
  selected,
  onClick,
  preview,
}: {
  label: string;
  labelStyle?: React.CSSProperties;
  meta?: string;
  selected?: boolean;
  onClick?: () => void;
  preview?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "flex h-9 w-full items-center gap-2.5 rounded-[7px] px-2 text-left transition-colors",
        selected ? "bg-white/10" : "hover:bg-white/6",
      )}
    >
      {preview ? <span className="shrink-0">{preview}</span> : null}
      <span
        className="min-w-0 flex-1 truncate text-[12.5px]"
        style={labelStyle}
      >
        {label}
      </span>
      {meta ? (
        <span className="shrink-0 text-[11px] text-white/45">{meta}</span>
      ) : null}
      {selected ? <Check className="size-3.5 shrink-0" /> : null}
    </button>
  );
}
