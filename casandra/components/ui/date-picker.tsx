"use client";

import * as React from "react";
import { format, startOfDay } from "date-fns";
import { HugeiconsIcon } from "@hugeicons/react";
import { Calendar03Icon } from "@hugeicons/core-free-icons";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface DatePickerProps {
  value?: Date;
  onChange?: (date: Date | undefined) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  minDate?: Date;
  maxDate?: Date;
}

export function DatePicker({
  value,
  onChange,
  placeholder = "Select date",
  className,
  disabled = false,
  minDate,
  maxDate,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false);

  // Normalize minDate and maxDate to start of day for proper comparison
  const normalizedMinDate = minDate ? startOfDay(minDate) : undefined;
  const normalizedMaxDate = maxDate ? startOfDay(maxDate) : undefined;

  const handleSelect = (date: Date | undefined) => {
    if (date) {
      // Ensure we're working with local date at midnight
      const localDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      onChange?.(localDate);
    } else {
      onChange?.(undefined);
    }
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild disabled={disabled}>
        <button
          type="button"
          className={cn(
            "flex items-center gap-2 h-8 px-2.5 text-xs border-[0.5px] border-border rounded-md bg-muted/40 dark:bg-white/5 transition-colors cursor-pointer",
            "hover:bg-muted/60 dark:hover:bg-white/10",
            "focus:outline-none focus:ring-1 focus:ring-ring",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            !value && "text-muted-foreground",
            className
          )}
        >
          <HugeiconsIcon
            icon={Calendar03Icon}
            size={14}
            strokeWidth={2}
            className="text-muted-foreground shrink-0"
          />
          <span className={cn("flex-1 text-left", value ? "text-foreground" : "text-muted-foreground")}>
            {value ? format(value, "MMM d, yyyy") : placeholder}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={value}
          onSelect={handleSelect}
          disabled={(date) => {
            const normalizedDate = startOfDay(date);
            if (normalizedMinDate && normalizedDate < normalizedMinDate) return true;
            if (normalizedMaxDate && normalizedDate > normalizedMaxDate) return true;
            return false;
          }}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  );
}



