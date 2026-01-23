"use client";

import { Skeleton } from "@/components/ui/skeleton";

export function TaskFlowLoading() {
  return (
    <div className="absolute inset-0 flex flex-col overflow-hidden bg-black">
      {/* Carousel Skeleton */}
      <div className="flex-1 overflow-hidden flex items-center">
        <div className="flex items-center w-full h-full">
          {/* Peek of previous slide */}
          <div className="shrink-0 w-[4%] h-[70%] rounded-r-lg bg-neutral-200/50 dark:bg-neutral-700/50" />

          {/* Main slide skeleton */}
          <div className="flex-1 px-3 h-full flex items-center">
            <div className="w-full aspect-video rounded-lg border border-border/50 overflow-hidden flex flex-row">
              {/* Left - Generative background placeholder */}
              <div className="w-[60%] bg-neutral-200 dark:bg-neutral-700" />
              {/* Right - Content */}
              <div className="w-[40%] bg-neutral-100 dark:bg-neutral-800 p-12 flex flex-col justify-center gap-4">
                <Skeleton className="h-8 w-48" />
                <Skeleton className="h-4 w-full max-w-sm" />
                <Skeleton className="h-4 w-3/4 max-w-sm" />
                <div className="flex gap-4 mt-4">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-4 w-24" />
                </div>
              </div>
            </div>
          </div>

          {/* Divider skeleton */}
          <div className="shrink-0 w-10 flex items-center justify-center">
            <Skeleton className="size-8 rounded-full" />
          </div>

          {/* Peek of next slide */}
          <div className="shrink-0 w-[4%] h-[70%] rounded-l-lg bg-neutral-200/50 dark:bg-neutral-700/50" />
        </div>
      </div>

      {/* Bottom Navigation Skeleton - Floating Pill */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 px-2 py-1.5 rounded-full bg-neutral-900/70 backdrop-blur-md border-[0.5px] border-white/10">
        <Skeleton className="size-8 rounded-full bg-white/10" />
        <div className="flex gap-2.5 px-2">
          <Skeleton className="size-2.5 rounded-full bg-white/20" />
          <Skeleton className="size-2.5 rounded-full bg-white/10" />
          <Skeleton className="size-2.5 rounded-full bg-white/10" />
        </div>
        <Skeleton className="size-8 rounded-full bg-white/10" />
      </div>
    </div>
  );
}
