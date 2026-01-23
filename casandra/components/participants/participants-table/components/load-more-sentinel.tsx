"use client";

import { forwardRef } from "react";

interface LoadMoreSentinelProps {
  isLoadingMore: boolean;
  hasMore: boolean;
  participantsCount: number;
  activeFiltersCount: number;
}

export const LoadMoreSentinel = forwardRef<HTMLDivElement, LoadMoreSentinelProps>(
  function LoadMoreSentinel({ isLoadingMore, hasMore, participantsCount, activeFiltersCount }, ref) {
    return (
      <div ref={ref} className="h-12 flex items-center justify-center">
        {isLoadingMore && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <div className="size-4 border-2 border-muted-foreground/30 border-t-muted-foreground rounded-full animate-spin" />
            Loading more...
          </div>
        )}
        {!hasMore && participantsCount > 0 && (
          <span className="text-xs text-muted-foreground">
            {activeFiltersCount > 0
              ? `${participantsCount} participant${participantsCount !== 1 ? "s" : ""} matching filters`
              : `All ${participantsCount} participants loaded`}
          </span>
        )}
      </div>
    );
  }
);
