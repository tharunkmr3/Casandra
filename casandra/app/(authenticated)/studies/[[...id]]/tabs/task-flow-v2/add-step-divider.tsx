"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon } from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface AddStepDividerProps {
  position: number;
  onAddStep: (position: number) => void;
  orientation?: "horizontal" | "vertical";
}

export function AddStepDivider({ position, onAddStep, orientation = "horizontal" }: AddStepDividerProps) {
  // Horizontal layout (original)
  if (orientation === "horizontal") {
    return (
      <div className="relative h-10 flex items-center justify-center mx-8 ml-0">
        {/* Line indicator */}
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-border/50" />

        {/* Add button */}
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => onAddStep(position)}
                className={cn(
                  "relative z-10 flex items-center gap-1.5 px-4 py-2 rounded-full",
                  "bg-background border border-border/50 hover:border-foreground/30",
                  "text-muted-foreground hover:text-foreground",
                  "transition-colors cursor-pointer"
                )}
              >
                <HugeiconsIcon icon={Add01Icon} size={14} />
                <span className="text-xs font-medium">Add task</span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Add a new task</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    );
  }

  // Vertical layout (for horizontal slides)
  return (
    <div className="relative w-12 h-48 flex items-center justify-center">
      {/* Line indicator */}
      <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-border" />

      {/* Add button */}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => onAddStep(position)}
              className={cn(
                "relative z-10 flex items-center justify-center",
                "w-9 h-9 rounded-full bg-muted border border-border",
                "text-foreground hover:text-foreground hover:bg-muted hover:border-foreground/50",
                "transition-colors cursor-pointer"
              )}
            >
              <HugeiconsIcon icon={Add01Icon} size={16} />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom">Add a new task</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}


