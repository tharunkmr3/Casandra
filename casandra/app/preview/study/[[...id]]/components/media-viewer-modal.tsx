"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { 
  ArrowDown01Icon,
} from "@hugeicons/core-free-icons";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface MediaItem {
  id: string;
  type: "image" | "video";
  url: string;
  thumbnail?: string;
}

interface ParticipantMediaViewerProps {
  mediaItems: MediaItem[];
}

export function ParticipantMediaViewer({ mediaItems }: ParticipantMediaViewerProps) {
  // Scroll container ref
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [showScrollIndicator, setShowScrollIndicator] = useState(false);
  
  // Lightbox state
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  
  // Zoom and pan state for lightbox
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  
  // Track loaded images
  const [loadedImageIds, setLoadedImageIds] = useState<Set<string>>(new Set());
  const [failedImageIds, setFailedImageIds] = useState<Set<string>>(new Set());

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

  // Open lightbox on single click
  const handleImageClick = useCallback((index: number) => {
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

  // Prevent body scroll when modal is open
  useEffect(() => {
    if (lightboxOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [lightboxOpen]);

  // Current lightbox item
  const currentLightboxItem = mediaItems[lightboxIndex];

  const handleImageLoad = (itemId: string) => {
    setLoadedImageIds(prev => new Set(prev).add(itemId));
  };

  const handleImageError = (itemId: string) => {
    setFailedImageIds(prev => new Set(prev).add(itemId));
  };

  // Check if scroll indicator should be shown
  const checkScrollIndicator = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    
    const { scrollTop, scrollHeight, clientHeight } = container;
    // Show indicator if there's more content below (with 50px threshold)
    const hasMoreContent = scrollHeight - scrollTop - clientHeight > 50;
    setShowScrollIndicator(hasMoreContent && mediaItems.length > 1);
  }, [mediaItems.length]);

  // Check scroll indicator on mount and when images load
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    checkScrollIndicator();
    // Re-check after a delay to account for image loading
    const timer = setTimeout(checkScrollIndicator, 500);
    return () => clearTimeout(timer);
  }, [checkScrollIndicator, loadedImageIds]);

  // Scroll down handler
  const handleScrollDown = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    
    container.scrollBy({
      top: container.clientHeight * 0.8,
      behavior: 'smooth'
    });
  }, []);

  return (
    <div className="relative w-full h-full flex flex-col">
      {/* Media content area - vertical scrollable list like builder */}
      <div 
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto p-4 flex flex-col gap-6"
        onScroll={checkScrollIndicator}
      >
        {mediaItems.map((item, index) => {
          const isInvalidOrFailed = failedImageIds.has(item.id) || !isValidUrl(item.url);
          
          return (
            <div 
              key={item.id}
              className="relative shrink-0 rounded-md overflow-hidden cursor-pointer transition-all hover:ring-2 hover:ring-primary/50"
              onClick={() => item.type === "image" && handleImageClick(index)}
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
                  onError={() => handleImageError(item.id)}
                />
              ) : (
                <div className="relative group">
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
                    onError={() => handleImageError(item.id)}
                    onLoad={() => handleImageLoad(item.id)}
                  />
                  {/* Click hint overlay */}
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors rounded-md flex items-center justify-center">
                    <span className="text-xs text-white/0 group-hover:text-white/90 bg-black/0 group-hover:bg-black/60 px-3 py-1.5 rounded-full transition-all">
                      Click to enlarge
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Scroll down indicator */}
      {showScrollIndicator && (
        <button
          onClick={handleScrollDown}
          className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 px-4 py-2 rounded-full bg-black/60 hover:bg-black/80 text-white text-sm font-medium transition-all cursor-pointer animate-bounce shadow-lg"
        >
          <span>Scroll for more</span>
          <HugeiconsIcon icon={ArrowDown01Icon} size={16} />
        </button>
      )}

      {/* Fullscreen Lightbox Modal - same as builder */}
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
