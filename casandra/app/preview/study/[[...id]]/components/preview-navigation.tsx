"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Loading03Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PreviewStep } from "../hooks";

interface PreviewNavigationProps {
  currentStep: PreviewStep;
  currentTaskIndex: number;
  totalTasks: number;
  isSubmitting: boolean;
  isLastStepBeforeSubmit: boolean;
  interviewInterested: boolean | null;
  onBack: () => void;
  onNext: () => void;
}

export function PreviewNavigation({
  currentStep,
  currentTaskIndex,
  totalTasks,
  isSubmitting,
  isLastStepBeforeSubmit,
  interviewInterested,
  onBack,
  onNext,
}: PreviewNavigationProps) {
  if (currentStep === "intro" || currentStep === "completed") {
    return null;
  }

  const canGoBack = currentStep !== "task" || currentTaskIndex > 0;
  const isNextDisabled = isSubmitting || (currentStep === "availability" && interviewInterested === null);

  return (
    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3 px-3 py-2 rounded-full bg-neutral-900/80 backdrop-blur-md border-[0.5px] border-white/10 shadow-lg">
      {/* Previous Button */}
      <Button
        variant="ghost"
        size="sm"
        onClick={onBack}
        disabled={!canGoBack}
        className={cn(
          "h-8 px-3 rounded-full cursor-pointer",
          !canGoBack
            ? "text-white/20"
            : "text-white/70 hover:text-white hover:bg-white/10"
        )}
      >
        <ChevronLeft className="size-4 mr-1" />
        Back
      </Button>

      {/* Step indicator */}
      <div className="flex items-center gap-2 px-3">
        {currentStep === "task" && (
          <span className="text-xs text-white/60">
            Task {currentTaskIndex + 1} of {totalTasks}
          </span>
        )}
        {currentStep === "availability" && (
          <span className="text-xs text-white/60">
            Interview availability
          </span>
        )}
      </div>

      {/* Next/Finish Button */}
      <Button
        size="sm"
        onClick={onNext}
        disabled={isNextDisabled}
        className="h-8 px-4 rounded-full cursor-pointer"
      >
        {isSubmitting ? (
          <>
            <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin mr-1" />
            Submitting...
          </>
        ) : isLastStepBeforeSubmit ? (
          <>
            Submit
            <HugeiconsIcon icon={Tick02Icon} size={14} className="ml-1" />
          </>
        ) : (
          <>
            Next
            <ChevronRight className="size-4 ml-1" />
          </>
        )}
      </Button>
    </div>
  );
}
