"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { RefreshIcon } from "@hugeicons/core-free-icons";
import Image from "next/image";
import { GenerativeCardBg } from "@/components/ui/generative-card-bg";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { CoverType } from "../hooks";

interface CoverPanelProps {
  coverType: CoverType;
  backgroundSeed: string;
  coverImageUrl: string | null;
  coverImageLoaded: boolean;
  isUploadingCover: boolean;
  isRegenerating: boolean;
  isFullwidth?: boolean;
  onCoverImageLoaded: () => void;
  onRegenerateBackground: () => void;
  onUploadClick: () => void;
  onPasteClick: () => void;
  onCopyClick: () => void;
  onRemoveClick: () => void;
}

export function CoverPanel({
  coverType,
  backgroundSeed,
  coverImageUrl,
  coverImageLoaded,
  isUploadingCover,
  isRegenerating,
  isFullwidth = false,
  onCoverImageLoaded,
  onRegenerateBackground,
  onUploadClick,
}: CoverPanelProps) {
  return (
    <div className={cn(
      "relative overflow-hidden group/bg",
      isFullwidth ? "w-full" : "w-[60%]"
    )}>
      {coverType === "generative" ? (
        <>
          <GenerativeCardBg seed={backgroundSeed} />
          {/* Regenerate button - visible on hover */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={onRegenerateBackground}
                  disabled={isRegenerating}
                  className="absolute top-3 right-3 z-10 p-2 rounded-md bg-white/10 backdrop-blur-sm text-white/70 hover:bg-white/20 hover:text-white opacity-0 group-hover/bg:opacity-100 transition-all cursor-pointer disabled:opacity-50"
                >
                  <HugeiconsIcon
                    icon={RefreshIcon}
                    size={14}
                    className={isRegenerating ? "animate-spin" : ""}
                  />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Regenerate background</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </>
      ) : coverImageUrl ? (
        <div className="w-full h-full relative cursor-pointer" onClick={onUploadClick}>
          {!coverImageLoaded && <Skeleton className="absolute inset-0" />}
          <Image
            src={coverImageUrl}
            alt="Cover"
            fill
            className={cn(
              "object-cover transition-opacity duration-300",
              coverImageLoaded ? "opacity-100" : "opacity-0"
            )}
            onLoad={onCoverImageLoaded}
            onError={() => {
              onCoverImageLoaded();
              toast.error("Failed to load cover image");
            }}
            unoptimized
          />
          {isUploadingCover && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <div className="flex items-center gap-2 text-white">
                <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent" />
                <span className="text-sm">Uploading...</span>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div
          onClick={onUploadClick}
          className="w-full h-full flex items-center justify-center cursor-pointer group/empty"
          style={{
            backgroundImage: "url(/bg_empty_state.svg)",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          {isUploadingCover && (
            <div className="flex items-center justify-center gap-3 bg-background/60 backdrop-blur-sm rounded-lg px-6 py-4">
              <div className="animate-spin rounded-full h-5 w-5 border-2 border-muted-foreground border-t-transparent" />
              <p className="text-sm text-muted-foreground">Uploading...</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
