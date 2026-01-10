"use client";

import type { PrototypeSectionProps } from "./types";

interface ExtendedPrototypeSectionProps extends PrototypeSectionProps {
  onEmptyStateClick?: () => void;
}

export function PrototypeSection({ prototypeUrl, onEmptyStateClick }: ExtendedPrototypeSectionProps) {
  const embedUrl = prototypeUrl.includes("<iframe")
    ? prototypeUrl.match(/src=["']([^"']+)["']/)?.[1] || ""
    : prototypeUrl;
  
  const isValid = embedUrl.includes("embed.figma.com");
  const hasValidPrototype = !!prototypeUrl && isValid;
  
  // State 3: Iframe is added - show embedded prototype
  if (hasValidPrototype) {
    return (
      <div className="relative w-full h-full">
        <iframe
          src={embedUrl}
          className="w-full h-full border-0"
          allowFullScreen
        />
      </div>
    );
  }

  // State 1 & 2: Empty state - just show background, clickable to add iframe
  return (
    <div 
      className="relative w-full h-full cursor-pointer"
      style={{
        backgroundImage: 'url(/bg_empty_state.svg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
      onClick={onEmptyStateClick}
    />
  );
}

