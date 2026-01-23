"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  UploadCircle01Icon,
  ClipboardIcon,
  Copy01Icon,
  Delete02Icon,
} from "@hugeicons/core-free-icons";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
} from "@/components/ui/context-menu";
import { getShortcutText, SHORTCUTS } from "@/lib/keyboard-shortcuts";
import type { TaskFlowNode } from "../types";

interface TaskFlowContextMenuProps {
  currentTask: TaskFlowNode | null;
  canScrollPrev: boolean;
  canScrollNext: boolean;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  isFocusMode: boolean;
  activeStep: number;
  onPrevious: () => void;
  onNext: () => void;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onUploadMedia: () => void;
  onPasteMedia: () => void;
  onToggleFocusMode: () => void;
}

export function TaskFlowContextMenu({
  currentTask,
  canScrollPrev,
  canScrollNext,
  canMoveLeft,
  canMoveRight,
  isFocusMode,
  activeStep,
  onPrevious,
  onNext,
  onMoveLeft,
  onMoveRight,
  onDuplicate,
  onDelete,
  onUploadMedia,
  onPasteMedia,
  onToggleFocusMode,
}: TaskFlowContextMenuProps) {
  // Check if current task supports media (has split or media layout)
  const supportsMedia = currentTask && currentTask.data.layout !== "form";

  return (
    <ContextMenuContent className="w-56">
      <ContextMenuItem onClick={onPrevious} disabled={!canScrollPrev} className="cursor-pointer">
        Previous slide
        <ContextMenuShortcut>←</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem onClick={onNext} disabled={!canScrollNext} className="cursor-pointer">
        Next slide
        <ContextMenuShortcut>→</ContextMenuShortcut>
      </ContextMenuItem>

      {currentTask && (
        <>
          <ContextMenuSeparator />
          <ContextMenuItem
            onClick={onMoveLeft}
            disabled={!canMoveLeft}
            className="cursor-pointer"
          >
            <ChevronLeft size={14} className="text-muted-foreground" />
            <span className="flex-1">Move slide left</span>
            <ContextMenuShortcut>{getShortcutText(SHORTCUTS.SLIDE.MOVE_LEFT)}</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem
            onClick={onMoveRight}
            disabled={!canMoveRight}
            className="cursor-pointer"
          >
            <ChevronRight size={14} className="text-muted-foreground" />
            <span className="flex-1">Move slide right</span>
            <ContextMenuShortcut>{getShortcutText(SHORTCUTS.SLIDE.MOVE_RIGHT)}</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem onClick={onDuplicate} className="cursor-pointer">
            <HugeiconsIcon icon={Copy01Icon} size={14} className="text-muted-foreground" />
            <span className="flex-1">Duplicate slide</span>
            <ContextMenuShortcut>{getShortcutText(SHORTCUTS.SLIDE.DUPLICATE)}</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem onClick={onDelete} className="cursor-pointer">
            <HugeiconsIcon icon={Delete02Icon} size={14} className="text-muted-foreground" />
            <span className="flex-1">Delete slide</span>
            <ContextMenuShortcut>{getShortcutText(SHORTCUTS.SLIDE.DELETE)}</ContextMenuShortcut>
          </ContextMenuItem>
        </>
      )}

      {/* Media options - only show when on a task slide that supports media */}
      {activeStep > 0 && supportsMedia && (
        <>
          <ContextMenuSeparator />
          <ContextMenuItem onClick={onUploadMedia} className="cursor-pointer">
            <HugeiconsIcon icon={UploadCircle01Icon} size={14} className="text-muted-foreground" />
            <span className="flex-1">Upload media</span>
            <ContextMenuShortcut>{getShortcutText(SHORTCUTS.MEDIA.UPLOAD)}</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem onClick={onPasteMedia} className="cursor-pointer">
            <HugeiconsIcon icon={ClipboardIcon} size={14} className="text-muted-foreground" />
            <span className="flex-1">Paste media</span>
            <ContextMenuShortcut>{getShortcutText(SHORTCUTS.MEDIA.PASTE)}</ContextMenuShortcut>
          </ContextMenuItem>
        </>
      )}

      <ContextMenuSeparator />
      <ContextMenuItem onClick={onToggleFocusMode} className="cursor-pointer">
        {isFocusMode ? "Exit focus mode" : "Enter focus mode"}
        <ContextMenuShortcut>{getShortcutText(SHORTCUTS.FOCUS_MODE)}</ContextMenuShortcut>
      </ContextMenuItem>
    </ContextMenuContent>
  );
}
