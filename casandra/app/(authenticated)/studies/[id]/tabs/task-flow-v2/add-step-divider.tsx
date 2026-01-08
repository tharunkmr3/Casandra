"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CurvyRightDirectionIcon,
  Image01Icon,
  TextIcon,
  Add01Icon,
} from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "motion/react";

interface AddStepDividerProps {
  position: number;
  onAddStep: (type: "questionnaire" | "media" | "prototype", position: number) => void;
  orientation?: "horizontal" | "vertical";
}

export function AddStepDivider({ position, onAddStep, orientation = "horizontal" }: AddStepDividerProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  const stepTypes = [
    { type: "questionnaire" as const, icon: TextIcon, label: "Questionnaire" },
    { type: "media" as const, icon: Image01Icon, label: "Media" },
    { type: "prototype" as const, icon: CurvyRightDirectionIcon, label: "Prototype" },
  ];

  const handleAddStep = (type: "questionnaire" | "media" | "prototype") => {
    onAddStep(type, position);
    setIsExpanded(false);
  };

  // Horizontal layout (original)
  if (orientation === "horizontal") {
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

  // Vertical layout (for horizontal slides)
  return (
    <div 
      className="relative w-12 h-48 flex items-center justify-center"
      onMouseEnter={() => setIsExpanded(true)}
      onMouseLeave={() => setIsExpanded(false)}
    >
      {/* Line indicator */}
      <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-border" />

      {/* Compact add button */}
      <AnimatePresence mode="wait">
        {!isExpanded ? (
          <motion.button
            key="compact"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.15 }}
            className={cn(
              "relative z-10 flex items-center justify-center",
              "w-9 h-9 rounded-full bg-muted border border-border",
              "text-foreground hover:text-foreground hover:bg-muted hover:border-foreground/50",
              "transition-colors cursor-pointer"
            )}
          >
            <HugeiconsIcon icon={Add01Icon} size={16} />
          </motion.button>
        ) : (
          <motion.div
            key="expanded"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 flex flex-col items-center gap-2 px-2.5 py-3 rounded-xl bg-background border border-border shadow-lg"
          >
            <span className="text-[10px] text-muted-foreground font-medium">Add</span>
            {stepTypes.map((step) => (
              <button
                key={step.type}
                onClick={() => handleAddStep(step.type)}
                className={cn(
                  "flex items-center justify-center",
                  "w-9 h-9 rounded-full text-xs font-medium",
                  "bg-muted hover:bg-foreground/10 text-muted-foreground hover:text-foreground",
                  "transition-colors cursor-pointer"
                )}
                title={step.label}
              >
                <HugeiconsIcon icon={step.icon} size={16} />
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}


