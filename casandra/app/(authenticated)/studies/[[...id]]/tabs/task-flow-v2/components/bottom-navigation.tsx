"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { motion, useMotionValue } from "motion/react";
import { DockCircleHorizontal } from "../dock-circle";
import type { TaskFlowNode } from "../types";

interface BottomNavigationProps {
  tasks: TaskFlowNode[];
  activeStep: number;
  canScrollPrev: boolean;
  canScrollNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onScrollTo: (index: number) => void;
}

export function BottomNavigation({
  tasks,
  activeStep,
  canScrollPrev,
  canScrollNext,
  onPrevious,
  onNext,
  onScrollTo,
}: BottomNavigationProps) {
  const mouseX = useMotionValue(Infinity);

  return (
    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 px-2 py-1.5 rounded-full bg-neutral-900/70 backdrop-blur-md border-[0.5px] border-white/10 shadow-lg transition-all duration-300 ease-in-out">
      {/* Previous Button */}
      <button
        onClick={onPrevious}
        disabled={!canScrollPrev}
        className={`flex items-center justify-center size-8 rounded-full transition-colors cursor-pointer ${
          canScrollPrev
            ? "text-white/70 hover:text-white hover:bg-white/10"
            : "text-white/20 cursor-not-allowed"
        }`}
      >
        <ChevronLeft className="size-5" />
      </button>

      {/* Dot Navigation */}
      <motion.div
        className="flex items-center gap-2.5 px-2 overflow-visible"
        onMouseMove={(e) => mouseX.set(e.clientX)}
        onMouseLeave={() => mouseX.set(Infinity)}
      >
        <DockCircleHorizontal
          index={0}
          mouseX={mouseX}
          isActive={activeStep === 0}
          onClick={() => onScrollTo(0)}
          label="Intro"
        />
        {tasks.map((task, index) => (
          <DockCircleHorizontal
            key={task.id}
            index={index + 1}
            mouseX={mouseX}
            isActive={index + 1 === activeStep}
            onClick={() => onScrollTo(index + 1)}
            label={task.data.label || `Task ${index + 1}`}
          />
        ))}
      </motion.div>

      {/* Next Button */}
      <button
        onClick={onNext}
        disabled={!canScrollNext}
        className={`flex items-center justify-center size-8 rounded-full transition-colors cursor-pointer ${
          canScrollNext
            ? "text-white/70 hover:text-white hover:bg-white/10"
            : "text-white/20 cursor-not-allowed"
        }`}
      >
        <ChevronRight className="size-5" />
      </button>
    </div>
  );
}
