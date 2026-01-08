"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { CurvyRightDirectionIcon } from "@hugeicons/core-free-icons";

interface PrototypeViewerProps {
  url: string;
}

export function PrototypeViewer({ url }: PrototypeViewerProps) {
  const getEmbedUrl = (input: string): string => {
    if (input.includes("<iframe")) {
      const srcMatch = input.match(/src=["']([^"']+)["']/);
      if (srcMatch && srcMatch[1]) {
        return srcMatch[1];
      }
    }
    if (input.includes("embed.figma.com")) {
      return input.trim();
    }
    return input.trim();
  };

  const embedUrl = getEmbedUrl(url);
  const isValidEmbed = embedUrl.includes("embed.figma.com");

  if (!isValidEmbed) {
    return (
      <div className="w-full aspect-video rounded-lg bg-muted/50 flex items-center justify-center">
        <div className="text-center p-6">
          <HugeiconsIcon icon={CurvyRightDirectionIcon} size={32} className="text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-medium text-foreground mb-1">Invalid Figma Embed</p>
          <p className="text-xs text-muted-foreground max-w-[280px]">
            The prototype embed code appears to be invalid.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full aspect-video">
      <iframe
        src={embedUrl}
        className="w-full h-full rounded-lg border-0 shadow-sm"
        allowFullScreen
      />
    </div>
  );
}


