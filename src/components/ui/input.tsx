import * as React from "react";
import { cn } from "@/lib/utils";

const fieldBase =
  "w-full bg-paper border border-line-strong rounded-well text-ink " +
  "placeholder:text-faint transition-[border-color,box-shadow] " +
  "focus:outline-none focus:border-accent focus:ring-4 focus:ring-accent/10 " +
  "disabled:opacity-50 disabled:bg-sunken";

function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      data-slot="input"
      className={cn(fieldBase, "h-10 px-3.5 text-sm", className)}
      {...props}
    />
  );
}

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(fieldBase, "px-3.5 py-2.5 text-sm leading-relaxed resize-y", className)}
      {...props}
    />
  );
}

function Label({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      className={cn(
        "block text-[12px] font-medium text-muted mb-1.5 tracking-[0.01em]",
        className,
      )}
      {...props}
    />
  );
}

function Field({
  label,
  hint,
  children,
  className,
}: {
  label?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      {label ? <Label>{label}</Label> : null}
      {children}
      {hint ? <p className="mt-1.5 text-[12px] text-faint">{hint}</p> : null}
    </div>
  );
}

function Select({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      className={cn(
        fieldBase,
        "h-10 pl-3.5 pr-9 text-sm appearance-none cursor-pointer",
        "bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 fill=%22none%22 stroke=%22%236b7686%22 stroke-width=%221.6%22><path d=%22M2.5 4.5L6 8l3.5-3.5%22/></svg>')] bg-no-repeat bg-[right_0.85rem_center]",
        className,
      )}
      {...props}
    />
  );
}

export { Input, Textarea, Label, Field, Select };
