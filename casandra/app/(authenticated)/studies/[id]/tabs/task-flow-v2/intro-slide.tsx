"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import type { Study } from "@/lib/api";

interface IntroSlideProps {
  study: Study;
  totalTasks: number;
}

export function IntroSlide({ study, totalTasks }: IntroSlideProps) {
  return (
    <div className="aspect-video border-b border-border rounded-md overflow-hidden flex flex-col bg-background">
      {/* Slide Header */}
      <div className="py-1 flex items-center justify-between bg-background/50 shrink-0">
        <div className="flex items-center gap-1">
          <div className="flex items-center justify-center size-4 rounded-sm bg-blue-500/10 text-blue-500">
            <HugeiconsIcon icon={InformationCircleIcon} size={10} />
          </div>
          <div>
            <h3 className="font-semibold text-[12px] text-foreground">Introduction</h3>
          </div>
        </div>
        <span className="text-[12px] text-muted-foreground">
          {totalTasks} tasks to complete
        </span>
      </div>

      {/* Slide Content */}
      <div className="flex-1 min-h-0 flex items-center justify-center p-8 bg-black">
        <div className="w-full max-w-2xl space-y-6">
          {/* Study Name */}
          <div className="text-center">
            <h1 className="text-2xl font-semibold text-foreground">{study.name}</h1>
          </div>

          {/* Instructions */}
          {study.instructions && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <HugeiconsIcon icon={InformationCircleIcon} size={16} className="text-blue-500" />
                <span>Instructions</span>
              </div>
              <div className="bg-muted/50 rounded-lg p-4">
                <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                  {study.instructions}
                </p>
              </div>
            </div>
          )}

          {/* Study Stats */}
          <div className="flex justify-center gap-8 text-sm text-center pt-4 border-t border-border/50">
            <div>
              <span className="text-muted-foreground block">Tasks</span>
              <p className="font-medium text-foreground">{totalTasks}</p>
            </div>
            <div>
              <span className="text-muted-foreground block">Est. time</span>
              <p className="font-medium text-foreground">{Math.max(totalTasks * 2, 5)} min</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

