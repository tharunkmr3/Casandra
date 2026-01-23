"use client";

import { useState, useCallback, useEffect } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Loading03Icon,
  Delete02Icon,
  Copy01Icon,
  ClipboardIcon,
  ArrowReloadHorizontalIcon,
  ArrowUp01Icon,
  ArrowDown01Icon,
} from "@hugeicons/core-free-icons";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { SHORTCUTS, getShortcutText } from "@/lib/keyboard-shortcuts";
import type { MediaSectionProps } from "./types";

export function MediaSection({
  mediaItems,
  selectedMediaIds,
  failedImageIds,
  loadedImageIds,
  uploadingMedia,
  replacingMediaId,
  fileInputRef,
  onToggleSelection,
  onClearSelection,
  onCopyMedia,
  onPasteToReplace,
  onReplaceMedia,
  onDeleteMedia,
  onMoveMedia,
  onImageError,
  onImageLoad,
  onFileUpload,
  onContextMenuOpen,
  closeMenuTrigger,
}: MediaSectionProps) {
  const hasMedia = mediaItems.length > 0;
  
  // Use closeMenuTrigger directly in key to force remount when parent wants to close menus
  // This avoids useEffect with setState
  
  // Fullscreen modal state
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  
  // Zoom and pan state for lightbox
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  const isValidUrl = (url: string): boolean => {
    try {
      const urlObj = new URL(url);
      return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
    } catch {
      return false;
    }
  };

  // Reset zoom and pan
  const resetZoomPan = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Open lightbox on double-click
  const handleDoubleClick = useCallback((index: number) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
    resetZoomPan();
  }, [resetZoomPan]);

  // Navigate lightbox
  const goToPrevious = useCallback(() => {
    setLightboxIndex((prev) => (prev > 0 ? prev - 1 : mediaItems.length - 1));
    resetZoomPan();
  }, [mediaItems.length, resetZoomPan]);

  const goToNext = useCallback(() => {
    setLightboxIndex((prev) => (prev < mediaItems.length - 1 ? prev + 1 : 0));
    resetZoomPan();
  }, [mediaItems.length, resetZoomPan]);

  // Handle wheel zoom
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    setZoom((prev) => Math.min(Math.max(prev + delta, 1), 3));
    // Reset pan if zooming back to 1
    if (zoom + delta <= 1) {
      setPan({ x: 0, y: 0 });
    }
  }, [zoom]);

  // Handle pan start
  const handlePanStart = useCallback((e: React.MouseEvent) => {
    if (zoom > 1) {
      setIsPanning(true);
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  }, [zoom, pan]);

  // Handle pan move
  const handlePanMove = useCallback((e: React.MouseEvent) => {
    if (isPanning && zoom > 1) {
      setPan({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y,
      });
    }
  }, [isPanning, zoom, panStart]);

  // Handle pan end
  const handlePanEnd = useCallback(() => {
    setIsPanning(false);
  }, []);

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (!lightboxOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        goToPrevious();
      } else if (e.key === "ArrowRight") {
        goToNext();
      } else if (e.key === "Escape") {
        setLightboxOpen(false);
        resetZoomPan();
      } else if (e.key === "0" || e.key === "r") {
        resetZoomPan();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxOpen, goToPrevious, goToNext, resetZoomPan]);

  // Keyboard handler for moving selected media with arrow keys
  useEffect(() => {
    if (lightboxOpen) return; // Don't handle when lightbox is open
    if (selectedMediaIds.size !== 1) return; // Only for single selection
    
    const selectedId = Array.from(selectedMediaIds)[0];
    const selectedIndex = mediaItems.findIndex(item => item.id === selectedId);
    if (selectedIndex === -1) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowUp" && selectedIndex > 0) {
        e.preventDefault();
        onMoveMedia(selectedId, "up");
      } else if (e.key === "ArrowDown" && selectedIndex < mediaItems.length - 1) {
        e.preventDefault();
        onMoveMedia(selectedId, "down");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxOpen, selectedMediaIds, mediaItems, onMoveMedia]);

  // Current lightbox item
  const currentLightboxItem = mediaItems[lightboxIndex];

  return (
    <div 
      className="relative w-full h-full flex flex-col" 
      onClick={(e) => {
        // Clear selection when clicking on empty area
        if (e.target === e.currentTarget) onClearSelection();
      }}
    >
      {/* Media content area */}
      {hasMedia ? (
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-6">
          {mediaItems.map((item, index) => {
            const isInvalidOrFailed = failedImageIds.has(item.id) || !isValidUrl(item.url);
            const isSelected = selectedMediaIds.has(item.id);
            
            return (
              <ContextMenu 
                key={`${item.id}-${closeMenuTrigger || 0}`}
              >
                <ContextMenuTrigger asChild>
                  <div 
                    data-media-id={item.id}
                    className={cn(
                      "relative shrink-0 rounded-md overflow-hidden cursor-pointer transition-all",
                      isSelected && "ring-2 ring-blue-500 ring-offset-2 ring-offset-neutral-700"
                    )}
                    onClick={(e) => onToggleSelection(item.id, e)}
                    onContextMenu={(e) => {
                      // Stop propagation to prevent triggering parent's context menu handler
                      e.stopPropagation();
                      // Notify parent to close main context menu
                      onContextMenuOpen?.();
                      // Auto-select on right-click if not already selected
                      if (!isSelected) {
                        onToggleSelection(item.id);
                      }
                    }}
                    onDoubleClick={() => handleDoubleClick(index)}
                  >
                    {isInvalidOrFailed ? (
                      <div className="w-full aspect-video bg-neutral-800 dark:bg-neutral-900 rounded-md flex flex-col items-center justify-center gap-2">
                        <p className="text-sm text-neutral-400">No image found</p>
                        <p className="text-xs text-neutral-500 max-w-[80%] truncate">{item.url}</p>
                      </div>
                    ) : item.type === "video" ? (
                      <video
                        src={item.url}
                        className="w-full object-contain rounded-md"
                        poster={item.thumbnail}
                        controls
                        onError={() => onImageError(item.id)}
                      />
                    ) : (
                      <div className="relative">
                        {!loadedImageIds.has(item.id) && (
                          <Skeleton className="w-full aspect-video rounded-md absolute inset-0" />
                        )}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.url}
                          alt=""
                          className={cn(
                            "w-full object-contain rounded-md transition-opacity duration-300",
                            loadedImageIds.has(item.id) ? "opacity-100" : "opacity-0"
                          )}
                          onError={() => onImageError(item.id)}
                          onLoad={() => onImageLoad(item.id)}
                        />
                      </div>
                    )}
                  </div>
                </ContextMenuTrigger>
                <ContextMenuContent className="w-56">
                  {/* Move up */}
                  <ContextMenuItem
                    onClick={() => onMoveMedia(item.id, "up")}
                    className="cursor-pointer"
                    disabled={index === 0}
                  >
                    <HugeiconsIcon icon={ArrowUp01Icon} size={14} className="text-muted-foreground" />
                    <span className="flex-1">Move up</span>
                    <span className="text-xs text-muted-foreground">{getShortcutText(SHORTCUTS.MEDIA.MOVE_UP)}</span>
                  </ContextMenuItem>
                  {/* Move down */}
                  <ContextMenuItem
                    onClick={() => onMoveMedia(item.id, "down")}
                    className="cursor-pointer"
                    disabled={index === mediaItems.length - 1}
                  >
                    <HugeiconsIcon icon={ArrowDown01Icon} size={14} className="text-muted-foreground" />
                    <span className="flex-1">Move down</span>
                    <span className="text-xs text-muted-foreground">{getShortcutText(SHORTCUTS.MEDIA.MOVE_DOWN)}</span>
                  </ContextMenuItem>
                  <ContextMenuItem
                    onClick={() => onCopyMedia([item.id])}
                    className="cursor-pointer"
                  >
                    <HugeiconsIcon icon={Copy01Icon} size={14} className="text-muted-foreground" />
                    <span className="flex-1">Copy</span>
                    <span className="text-xs text-muted-foreground">{getShortcutText(SHORTCUTS.MEDIA.COPY)}</span>
                  </ContextMenuItem>
                  <ContextMenuItem
                    onClick={() => onPasteToReplace(item.id)}
                    className="cursor-pointer"
                  >
                    <HugeiconsIcon icon={ClipboardIcon} size={14} className="text-muted-foreground" />
                    <span className="flex-1">Paste to replace</span>
                    <span className="text-xs text-muted-foreground">{getShortcutText(SHORTCUTS.MEDIA.PASTE)}</span>
                  </ContextMenuItem>
                  <ContextMenuItem
                    onClick={() => onReplaceMedia(item.id)}
                    className="cursor-pointer"
                  >
                    <HugeiconsIcon icon={ArrowReloadHorizontalIcon} size={14} className="text-muted-foreground" />
                    <span className="flex-1">Replace</span>
                    <span className="text-xs text-muted-foreground">{getShortcutText(SHORTCUTS.MEDIA.UPLOAD)}</span>
                  </ContextMenuItem>
                  <ContextMenuItem
                    onClick={() => onDeleteMedia([item.id])}
                    className="cursor-pointer"
                  >
                    <HugeiconsIcon icon={Delete02Icon} size={14} className="text-muted-foreground" />
                    <span className="flex-1">Delete</span>
                    <span className="text-xs text-muted-foreground">{getShortcutText(SHORTCUTS.MEDIA.DELETE)}</span>
                  </ContextMenuItem>
                </ContextMenuContent>
              </ContextMenu>
            );
          })}
        </div>
      ) : (
        <div 
          className="flex-1 flex flex-col items-center justify-center cursor-pointer"
          style={{
            backgroundImage: 'url(/bg_empty_state.svg)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
          onClick={() => fileInputRef.current?.click()}
        >
          {uploadingMedia && (
            <div className="flex items-center justify-center gap-3 bg-background/60 backdrop-blur-sm rounded-lg px-6 py-4">
              <HugeiconsIcon icon={Loading03Icon} size={24} className="animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Uploading...</p>
            </div>
          )}
        </div>
      )}
      
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept="image/*,video/*"
        multiple={!replacingMediaId}
        onChange={onFileUpload}
      />

      {/* Fullscreen Lightbox Modal */}
      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent showCloseButton={false} className="max-w-none! sm:max-w-none! w-screen h-screen max-h-screen p-0 border-none ring-0 bg-black rounded-none">
          <VisuallyHidden>
            <DialogTitle>Media Viewer</DialogTitle>
          </VisuallyHidden>
          
          {/* Close button */}
          <button
            onClick={() => setLightboxOpen(false)}
            className="absolute top-6 right-8 z-50 px-4 py-2 rounded-md bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            Close
          </button>

          {/* Navigation - Previous */}
          {mediaItems.length > 1 && (
            <button
              onClick={goToPrevious}
              className="absolute left-8 top-1/2 -translate-y-1/2 z-50 p-4 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            >
              <ChevronLeft size={32} />
            </button>
          )}

          {/* Navigation - Next */}
          {mediaItems.length > 1 && (
            <button
              onClick={goToNext}
              className="absolute right-8 top-1/2 -translate-y-1/2 z-50 p-4 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            >
              <ChevronRight size={32} />
            </button>
          )}

          {/* Media content */}
          <div 
            className="w-full h-full flex items-center justify-center p-16 overflow-hidden"
            onWheel={handleWheel}
            onMouseDown={handlePanStart}
            onMouseMove={handlePanMove}
            onMouseUp={handlePanEnd}
            onMouseLeave={handlePanEnd}
            style={{ cursor: zoom > 1 ? (isPanning ? 'grabbing' : 'grab') : 'default' }}
          >
            {currentLightboxItem && (
              currentLightboxItem.type === "video" ? (
                <video
                  key={currentLightboxItem.id}
                  src={currentLightboxItem.url}
                  className="max-w-full max-h-full object-contain"
                  poster={currentLightboxItem.thumbnail}
                  controls
                  autoPlay
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={currentLightboxItem.id}
                  src={currentLightboxItem.url}
                  alt=""
                  className="max-w-full max-h-full object-contain select-none"
                  draggable={false}
                  style={{
                    transform: `scale(${zoom}) translate(${pan.x / zoom}px, ${pan.y / zoom}px)`,
                    transition: isPanning ? 'none' : 'transform 0.1s ease-out',
                  }}
                />
              )
            )}
          </div>

          {/* Zoom indicator */}
          {zoom > 1 && (
            <button
              onClick={resetZoomPan}
              className="absolute bottom-8 right-8 z-50 px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              {Math.round(zoom * 100)}% · Reset
            </button>
          )}

          {/* Indicator dots */}
          {mediaItems.length > 1 && (
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-2">
              {mediaItems.map((_, index) => (
                <button
                  key={index}
                  onClick={() => {
                    setLightboxIndex(index);
                    resetZoomPan();
                  }}
                  className={cn(
                    "w-2 h-2 rounded-full transition-all cursor-pointer",
                    index === lightboxIndex
                      ? "bg-white w-6"
                      : "bg-white/40 hover:bg-white/60"
                  )}
                />
              ))}
            </div>
          )}

          {/* Counter */}
          <div className="absolute top-6 left-8 text-white/70 text-sm font-medium">
            {lightboxIndex + 1} / {mediaItems.length}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

