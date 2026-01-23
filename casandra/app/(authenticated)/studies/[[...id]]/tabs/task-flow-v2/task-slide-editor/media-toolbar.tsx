"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  Image01Icon,
  UploadCircle01Icon,
  ClipboardIcon,
  AddCircleIcon,
  Attachment01Icon,
  Delete02Icon,
  Copy01Icon,
  ArrowReloadHorizontalIcon,
  ArrowUp01Icon,
  ArrowDown01Icon,
  PencilEdit02Icon,
} from "@hugeicons/core-free-icons";
import { FigmaIcon } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuShortcut,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { SHORTCUTS, getShortcutText } from "@/lib/keyboard-shortcuts";
import type { 
  MediaTypeToggleProps, 
  UploadButtonsProps, 
  SelectionActionsProps,
  AddIframeButtonProps,
  FigmaUrlDisplayProps,
} from "./types";

export function MediaTypeToggle({ mediaType, onMediaTypeChange }: MediaTypeToggleProps) {
  return (
    <div className="flex items-center gap-px p-px h-[28px]">
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => onMediaTypeChange("media")}
              className={cn(
                "flex items-center gap-1.5 px-2.5 h-[26px] rounded-sm transition-all cursor-pointer text-xs font-medium hover:bg-neutral-700/50",
                mediaType === "media" 
                  ? "text-blue-500" 
                  : "text-neutral-300 hover:text-foreground "
              )}
            >
              <HugeiconsIcon icon={Image01Icon} size={14} />
              <span>Media</span>
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <span>Switch to media</span>
            <span className="ml-2 text-muted-foreground">{getShortcutText(SHORTCUTS.MEDIA.TOGGLE_MEDIA_TYPE)}</span>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => onMediaTypeChange("figma")}
              className={cn(
                "flex items-center gap-1.5 px-2.5 h-[26px] rounded-sm transition-all cursor-pointer text-xs font-medium hover:bg-neutral-700/50",
                mediaType === "figma" 
                  ? "text-blue-500" 
                  : "text-neutral-300 hover:text-foreground "
              )}
            >
              <FigmaIcon size={14} />
              <span>Prototype</span>
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <span>Switch to Figma prototype</span>
            <span className="ml-2 text-muted-foreground">{getShortcutText(SHORTCUTS.MEDIA.TOGGLE_MEDIA_TYPE)}</span>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}

export function UploadButtons({ 
  fileInputRef, 
  onPasteMedia,
  selectedMediaIds,
  mediaItems,
  onCopyMedia,
  onReplaceMedia,
  onDeleteMedia,
  onMoveMedia,
}: UploadButtonsProps) {
  const hasSelection = selectedMediaIds.size > 0;
  const isSingleSelection = selectedMediaIds.size === 1;
  const selectedId = isSingleSelection ? Array.from(selectedMediaIds)[0] : null;
  
  // Get the index of the selected item to determine if move buttons should be disabled
  const selectedIndex = selectedId ? mediaItems.findIndex(item => item.id === selectedId) : -1;
  const canMoveUp = isSingleSelection && selectedIndex > 0;
  const canMoveDown = isSingleSelection && selectedIndex >= 0 && selectedIndex < mediaItems.length - 1;
  
  return (
    <DropdownMenu>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <button
                className="flex items-center gap-1.5 px-2.5 h-[26px] rounded-sm transition-all cursor-pointer text-neutral-300 hover:text-foreground hover:bg-neutral-700 text-xs font-medium"
              >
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
          onClick={() => fileInputRef.current?.click()}
          className="cursor-pointer"
        >
          <HugeiconsIcon icon={UploadCircle01Icon} size={14} className="mr-2 text-muted-foreground" />
          <span className="flex-1">Upload</span>
          <DropdownMenuShortcut>{getShortcutText(SHORTCUTS.MEDIA.UPLOAD)}</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={onPasteMedia}
          className="cursor-pointer"
        >
          <HugeiconsIcon icon={ClipboardIcon} size={14} className="mr-2 text-muted-foreground" />
          <span className="flex-1">Paste</span>
          <DropdownMenuShortcut>{getShortcutText(SHORTCUTS.MEDIA.PASTE)}</DropdownMenuShortcut>
        </DropdownMenuItem>

        {/* Selection actions - only show when media is selected */}
        {hasSelection && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={onCopyMedia}
              className="cursor-pointer"
            >
              <HugeiconsIcon icon={Copy01Icon} size={14} className="mr-2 text-muted-foreground" />
              <span className="flex-1">Copy {selectedMediaIds.size > 1 ? `(${selectedMediaIds.size})` : ''}</span>
              <DropdownMenuShortcut>{getShortcutText(SHORTCUTS.MEDIA.COPY)}</DropdownMenuShortcut>
            </DropdownMenuItem>

            {isSingleSelection && selectedId && (
              <DropdownMenuItem
                onClick={() => onReplaceMedia(selectedId)}
                className="cursor-pointer"
              >
                <HugeiconsIcon icon={ArrowReloadHorizontalIcon} size={14} className="mr-2 text-muted-foreground" />
                <span className="flex-1">Replace</span>
              </DropdownMenuItem>
            )}

            {isSingleSelection && selectedId && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => canMoveUp && onMoveMedia(selectedId, "up")}
                  disabled={!canMoveUp}
                  className={cn("cursor-pointer", !canMoveUp && "opacity-50 cursor-not-allowed")}
                >
                  <HugeiconsIcon icon={ArrowUp01Icon} size={14} className="mr-2 text-muted-foreground" />
                  <span className="flex-1">Move up</span>
                  <DropdownMenuShortcut>{getShortcutText(SHORTCUTS.MEDIA.MOVE_UP)}</DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => canMoveDown && onMoveMedia(selectedId, "down")}
                  disabled={!canMoveDown}
                  className={cn("cursor-pointer", !canMoveDown && "opacity-50 cursor-not-allowed")}
                >
                  <HugeiconsIcon icon={ArrowDown01Icon} size={14} className="mr-2 text-muted-foreground" />
                  <span className="flex-1">Move down</span>
                  <DropdownMenuShortcut>{getShortcutText(SHORTCUTS.MEDIA.MOVE_DOWN)}</DropdownMenuShortcut>
                </DropdownMenuItem>
              </>
            )}

            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={onDeleteMedia}
              className="cursor-pointer"
            >
              <HugeiconsIcon icon={Delete02Icon} size={14} className="mr-2 text-muted-foreground" />
              <span className="flex-1">Delete {selectedMediaIds.size > 1 ? `(${selectedMediaIds.size})` : ''}</span>
              <DropdownMenuShortcut>{getShortcutText(SHORTCUTS.MEDIA.DELETE)}</DropdownMenuShortcut>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SelectionActions({ 
  selectedMediaIds, 
  mediaItems,
  onCopyMedia, 
  onReplaceMedia, 
  onDeleteMedia,
  onMoveMedia,
}: SelectionActionsProps) {
  if (selectedMediaIds.size === 0) return null;
  
  const isSingleSelection = selectedMediaIds.size === 1;
  const selectedId = isSingleSelection ? Array.from(selectedMediaIds)[0] : null;
  
  // Get the index of the selected item to determine if move buttons should be disabled
  const selectedIndex = selectedId ? mediaItems.findIndex(item => item.id === selectedId) : -1;
  const canMoveUp = isSingleSelection && selectedIndex > 0;
  const canMoveDown = isSingleSelection && selectedIndex >= 0 && selectedIndex < mediaItems.length - 1;
  
  return (
    <div className="flex items-center">
      {/* Move up */}
      {isSingleSelection && selectedId && (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => canMoveUp && onMoveMedia(selectedId, "up")}
                className={cn(
                  "flex items-center justify-center w-7 h-[26px] rounded-sm transition-all cursor-pointer",
                  canMoveUp 
                    ? "text-muted-foreground hover:text-foreground hover:bg-neutral-700" 
                    : "text-muted-foreground/30 cursor-not-allowed"
                )}
                disabled={!canMoveUp}
              >
                <HugeiconsIcon icon={ArrowUp01Icon} size={14} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <span>Move up</span>
              <span className="ml-2 text-muted-foreground">{getShortcutText(SHORTCUTS.MEDIA.MOVE_UP)}</span>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
      {/* Move down */}
      {isSingleSelection && selectedId && (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => canMoveDown && onMoveMedia(selectedId, "down")}
                className={cn(
                  "flex items-center justify-center w-7 h-[26px] rounded-sm transition-all cursor-pointer",
                  canMoveDown 
                    ? "text-muted-foreground hover:text-foreground hover:bg-neutral-700" 
                    : "text-muted-foreground/30 cursor-not-allowed"
                )}
                disabled={!canMoveDown}
              >
                <HugeiconsIcon icon={ArrowDown01Icon} size={14} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <span>Move down</span>
              <span className="ml-2 text-muted-foreground">{getShortcutText(SHORTCUTS.MEDIA.MOVE_DOWN)}</span>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
      {/* Separator */}
      {isSingleSelection && <div className="w-px h-4 bg-border/50" />}
      {/* Copy */}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={onCopyMedia}
              className="flex items-center justify-center w-7 h-[26px] rounded-sm transition-all cursor-pointer text-muted-foreground hover:text-foreground hover:bg-neutral-700"
            >
              <HugeiconsIcon icon={Copy01Icon} size={14} />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <span>Copy {selectedMediaIds.size > 1 ? `(${selectedMediaIds.size})` : ''}</span>
            <span className="ml-2 text-muted-foreground">{getShortcutText(SHORTCUTS.MEDIA.COPY)}</span>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      {/* Replace */}
      {isSingleSelection && selectedId && (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => onReplaceMedia(selectedId)}
                className="flex items-center justify-center w-7 h-[26px] rounded-sm transition-all cursor-pointer text-muted-foreground hover:text-foreground hover:bg-neutral-700"
              >
                <HugeiconsIcon icon={ArrowReloadHorizontalIcon} size={14} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Replace</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
      {/* Delete */}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={onDeleteMedia}
              className="flex items-center justify-center w-7 h-[26px] rounded-sm transition-all cursor-pointer text-muted-foreground hover:text-foreground hover:bg-neutral-700"
            >
              <HugeiconsIcon icon={Delete02Icon} size={14} />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <span>Delete {selectedMediaIds.size > 1 ? `(${selectedMediaIds.size})` : ''}</span>
            <span className="ml-2 text-muted-foreground">{getShortcutText(SHORTCUTS.MEDIA.DELETE)}</span>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}

export function AddIframeButton({ 
  iframePopoverOpen, 
  iframeInput, 
  onOpenChange, 
  onInputChange, 
  onAddIframe 
}: AddIframeButtonProps) {
  return (
    <Popover open={iframePopoverOpen} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          className={cn(
            "flex items-center gap-1.5 h-7 px-2.5 rounded-sm border-[0.5px] transition-colors cursor-pointer text-xs font-medium",
            "border-border/50",
            iframePopoverOpen 
              ? "text-blue-500" 
              : "text-neutral-300 hover:text-foreground hover:bg-neutral-700"
          )}
        >
          <HugeiconsIcon icon={AddCircleIcon} size={14} />
          <span>Add iframe</span>
        </button>
      </PopoverTrigger>
      <PopoverContent 
        className="w-[480px] p-0 bg-background border-[#2e2e2e] rounded-xl gap-1"
        align="start"
        sideOffset={8}
      >
        {/* Header */}
        <div className="px-4 py-3">
          <p className="text-xs text-gray-400 leading-relaxed">
            In Figma<br />
            Click Share → Get Embedded Code → Copy the code and paste it below
          </p>
        </div>
        
        
        {/* Textarea */}
        <div className="px-4">
          <Textarea
            value={iframeInput}
            onChange={(e) => onInputChange(e.target.value)}
            placeholder="Paste iframe code here..."
            className="min-h-[110px] bg-transparent border-[0.5px]  resize-none text-sm text-[#e0e0e0] placeholder:text-gray-500 focus-visible:ring-0 border-border"
          />
        </div>

        
        {/* Footer buttons */}
        <div className="flex items-center justify-between px-4 py-3">
          <button
            onClick={() => {
              onInputChange("");
              onOpenChange(false);
            }}
            className="text-xs font-medium text-gray-400 hover:text-white transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={onAddIframe}
            disabled={!iframeInput.trim()}
            className={cn(
              "px-3 py-1 text-xs font-medium transition-colors cursor-pointer rounded-sm ",
              "bg-blue-700 text-white shadow-md",
              "hover:bg-blue-600",
              "disabled:opacity-50 disabled:cursor-not-allowed"
            )}
          >
            Add
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function FigmaUrlDisplay({ prototypeUrl, onRemove }: FigmaUrlDisplayProps) {
  const embedUrl = prototypeUrl.includes("<iframe")
    ? prototypeUrl.match(/src=["']([^"']+)["']/)?.[1] || ""
    : prototypeUrl;
  
  const isValid = embedUrl.includes("embed.figma.com");
  
  if (!prototypeUrl || !isValid) return null;
  
  // Extract truncated display URL
  const displayUrl = embedUrl ? 
    `https://figma.com/${embedUrl.split('/').slice(-2).join('/').substring(0, 12)}...` : 
    "";

  return (
    <div className="flex items-center h-7">
      <div className="flex items-center gap-1.5 px-2.5">
        <HugeiconsIcon icon={Attachment01Icon} size={14} className="text-muted-foreground" />
        <span className="text-xs font-medium text-muted-foreground">{displayUrl}</span>
      </div>
      <div className="w-px h-4 bg-border/50" />
      <button
        onClick={onRemove}
        className="flex items-center justify-center w-7 h-7 hover:bg-neutral-700 rounded-r-sm transition-colors cursor-pointer"
      >
        <HugeiconsIcon icon={Delete02Icon} size={14} className="text-muted-foreground hover:text-foreground" />
      </button>
    </div>
  );
}
