"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlayIcon } from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";
import type { MediaItem } from "./types";

interface MediaViewerProps {
  mediaItems: MediaItem[];
}

export function MediaViewer({ mediaItems }: MediaViewerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeItem = mediaItems[activeIndex];

  return (
    <div className="w-full max-w-full flex flex-col items-center gap-4">
      {/* Main viewer */}
      <div className="w-full">
        {activeItem.type === "video" ? (
          <video
            src={activeItem.url}
            controls
            className="w-full h-auto rounded-lg shadow-sm max-h-[500px] object-contain"
            poster={activeItem.thumbnail}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={activeItem.url}
            alt=""
            className="w-full h-auto rounded-lg shadow-sm max-h-[500px] object-contain"
          />
        )}
      </div>

      {/* Thumbnails */}
      {mediaItems.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-2">
          {mediaItems.map((item, index) => (
            <button
              key={item.id}
              onClick={() => setActiveIndex(index)}
              className={cn(
                "relative w-16 h-12 rounded overflow-hidden shrink-0 border-2 transition-all cursor-pointer",
                index === activeIndex
                  ? "border-primary ring-2 ring-primary/20"
                  : "border-transparent hover:border-border opacity-60 hover:opacity-100"
              )}
            >
              {item.type === "video" ? (
                <>
                  {item.thumbnail ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.thumbnail} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-muted flex items-center justify-center">
                      <HugeiconsIcon icon={PlayIcon} size={12} className="text-muted-foreground" />
                    </div>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="size-5 rounded-full bg-black/60 flex items-center justify-center">
                      <HugeiconsIcon icon={PlayIcon} size={10} className="text-white" />
                    </div>
                  </div>
                </>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.thumbnail || item.url} alt="" className="w-full h-full object-cover" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}


