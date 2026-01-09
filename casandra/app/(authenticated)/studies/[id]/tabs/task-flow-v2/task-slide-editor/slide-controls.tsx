"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  Delete02Icon,
  LayoutLeftIcon,
  LayoutAlignTopIcon,
  FullScreenIcon,
} from "@hugeicons/core-free-icons";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { SlideControlsProps } from "./types";

export function SlideControls({ layout, onLayoutChange, onDelete }: SlideControlsProps) {
  return (
    <div className="flex items-center rounded-md bg-neutral-900 border-[0.5px] border-border">
      {/* Layout buttons */}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => onLayoutChange("single")}
              className={cn(
                "flex items-center justify-center w-7 h-7 rounded-sm transition-all cursor-pointer hover:bg-neutral-700",
                layout === "single" 
                  ? "text-blue-400" 
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <HugeiconsIcon icon={LayoutAlignTopIcon} size={14} />
            </button>
          </TooltipTrigger>
          <TooltipContent>Single view (Questions only)</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => onLayoutChange("split")}
              className={cn(
                "flex items-center justify-center w-7 h-7 rounded-sm transition-all cursor-pointer hover:bg-neutral-700",
                layout === "split" 
                  ? "text-blue-400" 
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <HugeiconsIcon icon={LayoutLeftIcon} size={14} />
            </button>
          </TooltipTrigger>
          <TooltipContent>Split view (Media + Questions)</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      
      {/* Separator */}
      <div className="w-px h-4 bg-border/50" />
      
      {/* Fullscreen button */}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              className="flex items-center justify-center w-7 h-7 rounded-sm transition-all cursor-pointer text-muted-foreground hover:text-foreground hover:bg-neutral-700"
            >
              <HugeiconsIcon icon={FullScreenIcon} size={14} />
            </button>
          </TooltipTrigger>
          <TooltipContent>Fullscreen</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      
      {/* Delete button */}
      {onDelete && (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={onDelete}
                className="flex items-center justify-center w-7 h-7 rounded-sm transition-all cursor-pointer text-muted-foreground hover:text-destructive hover:bg-neutral-700"
              >
                <HugeiconsIcon icon={Delete02Icon} size={14} />
              </button>
            </TooltipTrigger>
            <TooltipContent>Delete task</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
    </div>
  );
}

