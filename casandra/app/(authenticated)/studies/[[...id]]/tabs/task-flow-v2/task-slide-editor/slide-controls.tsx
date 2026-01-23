"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  Delete02Icon,
  FullScreenIcon,
  Copy01Icon,
} from "@hugeicons/core-free-icons";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { FormSlideIcon, SplitSlideIcon, MediaSlideIcon } from "@/components/icons/layout-icons";
import { cn } from "@/lib/utils";
import { SHORTCUTS, getShortcutText } from "@/lib/keyboard-shortcuts";
import type { SlideControlsProps } from "./types";

export function SlideControls({
  layout,
  onLayoutChange,
  onDelete,
  onDuplicate,
  onMoveLeft,
  onMoveRight,
  onFocusMode,
  canMoveLeft = true,
  canMoveRight = true,
}: SlideControlsProps) {
  return (
    <div className="flex items-center">
      {/* Move buttons */}
      {(onMoveLeft || onMoveRight) && (
        <>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={onMoveLeft}
                  disabled={!canMoveLeft}
                  className={cn(
                    "flex items-center justify-center w-7 h-7 rounded-sm transition-all cursor-pointer",
                    canMoveLeft 
                      ? "text-muted-foreground hover:text-foreground hover:bg-neutral-700" 
                      : "text-muted-foreground/30 cursor-not-allowed"
                  )}
                >
                  <ChevronLeft size={14} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <span>Move slide left</span>
                <span className="ml-2 text-muted-foreground">{getShortcutText(SHORTCUTS.SLIDE.MOVE_LEFT)}</span>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={onMoveRight}
                  disabled={!canMoveRight}
                  className={cn(
                    "flex items-center justify-center w-7 h-7 rounded-sm transition-all cursor-pointer",
                    canMoveRight 
                      ? "text-muted-foreground hover:text-foreground hover:bg-neutral-700" 
                      : "text-muted-foreground/30 cursor-not-allowed"
                  )}
                >
                  <ChevronRight size={14} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <span>Move slide right</span>
                <span className="ml-2 text-muted-foreground">{getShortcutText(SHORTCUTS.SLIDE.MOVE_RIGHT)}</span>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          {/* Separator */}
          <div className="w-px h-4 bg-border/50" />
        </>
      )}

      {/* Layout buttons */}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => onLayoutChange("media")}
              className={cn(
                "flex items-center justify-center w-7 h-7 rounded-sm transition-all cursor-pointer hover:bg-neutral-700",
                layout === "media"
                  ? "text-blue-400"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <MediaSlideIcon size={14} />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <span>Media slide</span>
            <span className="ml-2 text-muted-foreground">{getShortcutText(SHORTCUTS.SLIDE.MEDIA_LAYOUT)}</span>
          </TooltipContent>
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
              <SplitSlideIcon size={14} />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <span>Split slide</span>
            <span className="ml-2 text-muted-foreground">{getShortcutText(SHORTCUTS.SLIDE.SPLIT_LAYOUT)}</span>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => onLayoutChange("form")}
              className={cn(
                "flex items-center justify-center w-7 h-7 rounded-sm transition-all cursor-pointer hover:bg-neutral-700",
                layout === "form"
                  ? "text-blue-400"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <FormSlideIcon size={14} />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <span>Form slide</span>
            <span className="ml-2 text-muted-foreground">{getShortcutText(SHORTCUTS.SLIDE.FORM_LAYOUT)}</span>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      {/* Separator */}
      <div className="w-px h-4 bg-border/50" />
      
      {/* Focus mode button */}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={onFocusMode}
              className="flex items-center justify-center w-7 h-7 rounded-sm transition-all cursor-pointer text-muted-foreground hover:text-foreground hover:bg-neutral-700"
            >
              <HugeiconsIcon icon={FullScreenIcon} size={14} />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <span>Focus mode</span>
            <span className="ml-2 text-muted-foreground">{getShortcutText(SHORTCUTS.SLIDE.FOCUS_MODE)}</span>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      
      {/* Duplicate button */}
      {onDuplicate && (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={onDuplicate}
                className="flex items-center justify-center w-7 h-7 rounded-sm transition-all cursor-pointer text-muted-foreground hover:text-foreground hover:bg-neutral-700"
              >
                <HugeiconsIcon icon={Copy01Icon} size={14} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <span>Duplicate slide</span>
              <span className="ml-2 text-muted-foreground">{getShortcutText(SHORTCUTS.SLIDE.DUPLICATE)}</span>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
      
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
            <TooltipContent side="bottom">
              <span>Delete task</span>
              <span className="ml-2 text-muted-foreground">{getShortcutText(SHORTCUTS.SLIDE.DELETE)}</span>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
    </div>
  );
}
