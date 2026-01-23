"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { ViewIcon, ViewOffIcon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { VisibilityState } from "@tanstack/react-table";

const STANDARD_COLUMNS = [
  { id: "full_name", name: "Name" },
  { id: "email", name: "Email" },
  { id: "phone", name: "Phone" },
  { id: "status", name: "Status" },
  { id: "group", name: "Group" },
  { id: "products", name: "Products" },
  { id: "tests", name: "Tests" },
  { id: "earnings", name: "Earnings" },
];

interface StandardColumnsSectionProps {
  columnVisibility: VisibilityState;
  onToggleVisibility: (columnId: string) => void;
}

export function StandardColumnsSection({
  columnVisibility,
  onToggleVisibility,
}: StandardColumnsSectionProps) {
  return (
    <section>
      <h3 className="text-xs font-medium mb-3 text-muted-foreground uppercase tracking-wider">
        Standard Columns
      </h3>
      <div className="space-y-1">
        {STANDARD_COLUMNS.map((column) => {
          const isVisible = columnVisibility[column.id] !== false;
          return (
            <div
              key={column.id}
              className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted/50 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{column.name}</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "h-7 w-7 cursor-pointer",
                  isVisible ? "text-foreground" : "text-muted-foreground"
                )}
                onClick={() => onToggleVisibility(column.id)}
              >
                <HugeiconsIcon icon={isVisible ? ViewIcon : ViewOffIcon} size={14} />
              </Button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
