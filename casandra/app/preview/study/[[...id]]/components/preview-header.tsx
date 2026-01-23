"use client";

import { Progress } from "@/components/ui/progress";
import type { Study } from "@/lib/api";

interface PreviewHeaderProps {
  study: Study;
  currentStepNumber: number;
  totalSteps: number;
  progress: number;
}

export function PreviewHeader({
  study,
  currentStepNumber,
  totalSteps,
  progress,
}: PreviewHeaderProps) {
  return (
    <header className="shrink-0 bg-neutral-800 border-b-[0.5px] border-neutral-600 z-10">
      <div className="px-4 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {study.product?.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={study.product.logo_url}
              alt={study.product.name}
              className="size-5 rounded object-cover"
            />
          ) : (
            <div className="size-5 rounded bg-primary/10 flex items-center justify-center text-[10px] font-medium text-primary">
              {study.product?.name?.charAt(0) || "S"}
            </div>
          )}
          <span className="text-sm font-medium truncate max-w-[200px] text-white">
            {study.name}
          </span>
        </div>
        <div className="text-xs text-neutral-400">
          Step {currentStepNumber} of {totalSteps}
        </div>
      </div>
      <Progress value={progress} className="h-0.5 rounded-none" />
    </header>
  );
}
