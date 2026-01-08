"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  CurvyRightDirectionIcon,
  Image01Icon,
  TextIcon,
} from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";

interface AddStepDividerProps {
  position: number;
  onAddStep: (type: "questionnaire" | "media" | "prototype", position: number) => void;
}

export function AddStepDivider({ position, onAddStep }: AddStepDividerProps) {
  const stepTypes = [
    { type: "questionnaire" as const, icon: TextIcon, label: "Questionnaire" },
    { type: "media" as const, icon: Image01Icon, label: "Media" },
    { type: "prototype" as const, icon: CurvyRightDirectionIcon, label: "Prototype" },
  ];

  const handleAddStep = (type: "questionnaire" | "media" | "prototype") => {
    onAddStep(type, position);
  };

  return (
    <div className="relative h-10 flex items-center justify-center mx-8 ml-0">
      {/* Line indicator */}
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-border/50" />

      {/* Add buttons - always visible */}
      <div className="relative z-10 flex items-center gap-1 px-2 py-1 rounded-full bg-background border border-border/50">
        <span className="text-xs text-muted-foreground px-2">Add task</span>
        {stepTypes.map((step) => (
          <button
            key={step.type}
            onClick={() => handleAddStep(step.type)}
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium",
              "bg-muted/50 hover:bg-foreground/10 text-muted-foreground hover:text-foreground",
              "transition-colors cursor-pointer"
            )}
          >
            <HugeiconsIcon icon={step.icon} size={12} />
            {step.label}
          </button>
        ))}
      </div>
    </div>
  );
}


