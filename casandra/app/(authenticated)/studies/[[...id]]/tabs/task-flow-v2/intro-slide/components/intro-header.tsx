"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  Image01Icon,
  SparklesIcon,
  UploadCircle01Icon,
  ClipboardIcon,
  Delete02Icon,
  Copy01Icon,
  PencilEdit02Icon,
  FullScreenIcon,
} from "@hugeicons/core-free-icons";
import { FormSlideIcon, SplitSlideIcon, MediaSlideIcon } from "@/components/icons/layout-icons";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { SHORTCUTS, getShortcutText } from "@/lib/keyboard-shortcuts";
import type { CoverType, IntroLayout } from "../hooks";

interface IntroHeaderProps {
  introLayout: IntroLayout;
  coverType: CoverType;
  coverImageUrl: string | null;
  isUploadingCover: boolean;
  onCoverTypeChange: (type: CoverType) => void;
  onLayoutChange: (layout: IntroLayout) => void;
  onUploadClick: () => void;
  onPasteClick: () => void;
  onCopyClick: () => void;
  onDeleteClick: () => void;
  onFocusMode?: () => void;
}

export function IntroHeader({
  introLayout,
  coverType,
  coverImageUrl,
  isUploadingCover,
  onCoverTypeChange,
  onLayoutChange,
  onUploadClick,
  onPasteClick,
  onCopyClick,
  onDeleteClick,
  onFocusMode,
}: IntroHeaderProps) {
  return (
    <div className="flex items-center justify-between px-2 py-1.5 bg-neutral-100 dark:bg-neutral-800 border-b border-border z-10">
      {/* Left - Cover type toggle and actions (only in split/media layout) or Title (in form layout) */}
      <div className="flex items-center gap-1.5">
        {/* Show slide title when in form layout */}
        {introLayout === "form" && (
          <span className="text-xs font-medium text-foreground/80 px-1.5">Intro</span>
        )}
        {/* Cover Type Toggle - only show in split or media layout */}
        {(introLayout === "split" || introLayout === "media") && (
          <>
            <div className="flex items-center gap-px p-px h-[28px]">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => onCoverTypeChange("generative")}
                      className={cn(
                        "flex items-center gap-1.5 px-2.5 h-[26px] rounded-sm transition-all cursor-pointer text-xs font-medium hover:bg-neutral-700/50",
                        coverType === "generative"
                          ? "text-blue-500"
                          : "text-neutral-300 hover:text-foreground"
                      )}
                    >
                      <HugeiconsIcon icon={SparklesIcon} size={14} />
                      <span>Generative</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Use generative background</TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => onCoverTypeChange("media")}
                      className={cn(
                        "flex items-center gap-1.5 px-2.5 h-[26px] rounded-sm transition-all cursor-pointer text-xs font-medium hover:bg-neutral-700/50",
                        coverType === "media"
                          ? "text-blue-500"
                          : "text-neutral-300 hover:text-foreground"
                      )}
                    >
                      <HugeiconsIcon icon={Image01Icon} size={14} />
                      <span>Cover Image</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Use custom cover image</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>

            {/* Edit dropdown - shown when coverType is media */}
            {coverType === "media" && (
              <DropdownMenu>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <DropdownMenuTrigger asChild>
                        <button className="flex items-center gap-1.5 px-2.5 h-[26px] rounded-sm transition-all cursor-pointer text-neutral-300 hover:text-foreground hover:bg-neutral-700 text-xs font-medium">
                          <HugeiconsIcon icon={PencilEdit02Icon} size={14} />
                          <span>Edit</span>
                        </button>
                      </DropdownMenuTrigger>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">
                      <span>Edit options</span>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
                <DropdownMenuContent align="start" className="w-56">
                  <DropdownMenuItem
                    onClick={onUploadClick}
                    disabled={isUploadingCover}
                    className="cursor-pointer"
                  >
                    <HugeiconsIcon icon={UploadCircle01Icon} size={14} className="mr-2 text-muted-foreground" />
                    <span className="flex-1">{coverImageUrl ? "Change cover" : "Upload cover"}</span>
                    <span className="text-xs text-muted-foreground">{getShortcutText(SHORTCUTS.MEDIA.UPLOAD)}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={onPasteClick}
                    disabled={isUploadingCover}
                    className="cursor-pointer"
                  >
                    <HugeiconsIcon icon={ClipboardIcon} size={14} className="mr-2 text-muted-foreground" />
                    <span className="flex-1">Paste cover</span>
                    <span className="text-xs text-muted-foreground">{getShortcutText(SHORTCUTS.MEDIA.PASTE)}</span>
                  </DropdownMenuItem>
                  {coverImageUrl && (
                    <DropdownMenuItem
                      onClick={onCopyClick}
                      disabled={isUploadingCover}
                      className="cursor-pointer"
                    >
                      <HugeiconsIcon icon={Copy01Icon} size={14} className="mr-2 text-muted-foreground" />
                      <span className="flex-1">Copy cover</span>
                      <span className="text-xs text-muted-foreground">{getShortcutText(SHORTCUTS.MEDIA.COPY)}</span>
                    </DropdownMenuItem>
                  )}
                  {coverImageUrl && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={onDeleteClick}
                        disabled={isUploadingCover}
                        className="cursor-pointer"
                      >
                        <HugeiconsIcon icon={Delete02Icon} size={14} className="mr-2 text-muted-foreground" />
                        <span className="flex-1">Delete cover</span>
                        <span className="text-xs text-muted-foreground">{getShortcutText(SHORTCUTS.MEDIA.DELETE)}</span>
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </>
        )}
      </div>

      {/* Right - Layout toggle and focus mode */}
      <div className="flex items-center">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => onLayoutChange("media")}
                className={cn(
                  "flex items-center justify-center w-7 h-7 rounded-sm transition-all cursor-pointer hover:bg-neutral-700",
                  introLayout === "media"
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
                  introLayout === "split"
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
                  introLayout === "form"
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
        <div className="w-px h-4 bg-border/50 mx-0.5" />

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
      </div>
    </div>
  );
}
