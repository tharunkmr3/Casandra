"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  UploadCircle01Icon,
  ClipboardIcon,
  Copy01Icon,
  Delete02Icon,
} from "@hugeicons/core-free-icons";
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
} from "@/components/ui/context-menu";
import { SHORTCUTS, getShortcutText } from "@/lib/keyboard-shortcuts";
import type { CoverType, IntroLayout } from "../hooks";

interface IntroSlideContextMenuProps {
  introLayout: IntroLayout;
  coverType: CoverType;
  coverImageUrl: string | null;
  isUploadingCover: boolean;
  isFocusMode: boolean;
  canScrollPrev: boolean;
  canScrollNext: boolean;
  onPrevious?: () => void;
  onNext?: () => void;
  onUploadClick: () => void;
  onPasteClick: () => void;
  onCopyClick: () => void;
  onDeleteClick: () => void;
  onToggleFocusMode: () => void;
}

export function IntroSlideContextMenu({
  introLayout,
  coverType,
  coverImageUrl,
  isUploadingCover,
  isFocusMode,
  canScrollPrev,
  canScrollNext,
  onPrevious,
  onNext,
  onUploadClick,
  onPasteClick,
  onCopyClick,
  onDeleteClick,
  onToggleFocusMode,
}: IntroSlideContextMenuProps) {
  const showCoverOptions = (introLayout === "split" || introLayout === "media") && coverType === "media";

  return (
    <ContextMenuContent className="w-56">
      {/* Navigation */}
      <ContextMenuItem
        onClick={onPrevious}
        disabled={!canScrollPrev}
        className="cursor-pointer"
      >
        Previous slide
        <ContextMenuShortcut>←</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem
        onClick={onNext}
        disabled={!canScrollNext}
        className="cursor-pointer"
      >
        Next slide
        <ContextMenuShortcut>→</ContextMenuShortcut>
      </ContextMenuItem>

      {/* Cover options - only show when in split/media layout with media cover type */}
      {showCoverOptions && (
        <>
          <ContextMenuSeparator />
          <ContextMenuItem
            onClick={onUploadClick}
            disabled={isUploadingCover}
            className="cursor-pointer"
          >
            <HugeiconsIcon icon={UploadCircle01Icon} size={14} className="text-muted-foreground" />
            <span className="flex-1">{coverImageUrl ? "Change cover" : "Upload cover"}</span>
            <ContextMenuShortcut>{getShortcutText(SHORTCUTS.MEDIA.UPLOAD)}</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem
            onClick={onPasteClick}
            disabled={isUploadingCover}
            className="cursor-pointer"
          >
            <HugeiconsIcon icon={ClipboardIcon} size={14} className="text-muted-foreground" />
            <span className="flex-1">Paste cover</span>
            <ContextMenuShortcut>{getShortcutText(SHORTCUTS.MEDIA.PASTE)}</ContextMenuShortcut>
          </ContextMenuItem>
          {coverImageUrl && (
            <>
              <ContextMenuItem
                onClick={onCopyClick}
                disabled={isUploadingCover}
                className="cursor-pointer"
              >
                <HugeiconsIcon icon={Copy01Icon} size={14} className="text-muted-foreground" />
                <span className="flex-1">Copy cover</span>
                <ContextMenuShortcut>{getShortcutText(SHORTCUTS.MEDIA.COPY)}</ContextMenuShortcut>
              </ContextMenuItem>
              <ContextMenuSeparator />
              <ContextMenuItem
                onClick={onDeleteClick}
                disabled={isUploadingCover}
                className="cursor-pointer"
              >
                <HugeiconsIcon icon={Delete02Icon} size={14} className="text-muted-foreground" />
                <span className="flex-1">Delete cover</span>
                <ContextMenuShortcut>{getShortcutText(SHORTCUTS.MEDIA.DELETE)}</ContextMenuShortcut>
              </ContextMenuItem>
            </>
          )}
        </>
      )}

      {/* Focus mode */}
      <ContextMenuSeparator />
      <ContextMenuItem onClick={onToggleFocusMode} className="cursor-pointer">
        {isFocusMode ? "Exit focus mode" : "Enter focus mode"}
        <ContextMenuShortcut>{getShortcutText(SHORTCUTS.FOCUS_MODE)}</ContextMenuShortcut>
      </ContextMenuItem>
    </ContextMenuContent>
  );
}
