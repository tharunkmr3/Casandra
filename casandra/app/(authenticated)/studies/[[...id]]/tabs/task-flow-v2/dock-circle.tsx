"use client";

import { useState, useRef } from "react";
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  AnimatePresence,
} from "motion/react";
import { cn } from "@/lib/utils";

interface DockCircleProps {
  index: number;
  mouseY: ReturnType<typeof useMotionValue<number>>;
  isActive: boolean;
  onClick: () => void;
  label?: string;
}

interface DockCircleHorizontalProps {
  index: number;
  mouseX: ReturnType<typeof useMotionValue<number>>;
  isActive: boolean;
  onClick: () => void;
  label?: string;
}

export function DockCircle({ index, mouseY, isActive, onClick, label }: DockCircleProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const [hovered, setHovered] = useState(false);

  // Base size for circles
  const baseSize = 6;

  // Calculate distance from mouse
  const distance = useTransform(mouseY, (val) => {
    const bounds = ref.current?.getBoundingClientRect() ?? { y: 0, height: 0 };
    return val - bounds.y - bounds.height / 2;
  });

  // Spring-based size transform - subtle expansion when mouse is near
  const sizeSync = useTransform(distance, [-60, 0, 60], [baseSize, 10, baseSize]);
  const size = useSpring(sizeSync, {
    mass: 0.1,
    stiffness: 150,
    damping: 12,
  });

  // Opacity based on distance (active always full opacity)
  const opacitySync = useTransform(distance, [-100, 0, 100], [0.4, 1, 0.4]);
  const opacity = useSpring(opacitySync, {
    mass: 0.1,
    stiffness: 150,
    damping: 12,
  });

  return (
    <div className="relative flex items-center overflow-visible">
      <motion.button
        ref={ref}
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{ width: size, height: size, opacity: isActive ? 1 : opacity }}
        className={cn(
          "rounded-full cursor-pointer transition-colors",
          isActive
            ? "bg-foreground dark:bg-white"
            : "bg-neutral-400 dark:bg-neutral-500 hover:bg-foreground dark:hover:bg-white"
        )}
      />
      
      {/* Hover Label */}
      <AnimatePresence>
        {hovered && (
          <motion.div
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.15 }}
            className="absolute left-full ml-3 whitespace-nowrap px-2.5 py-1 rounded-md bg-neutral-800 text-white text-xs font-medium z-50"
          >
            {label || `Task ${index + 1}`}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function DockCircleHorizontal({ index, mouseX, isActive, onClick, label }: DockCircleHorizontalProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const [hovered, setHovered] = useState(false);

  // Base size for circles
  const baseSize = 6;

  // Calculate distance from mouse (horizontal)
  const distance = useTransform(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - bounds.x - bounds.width / 2;
  });

  // Spring-based size transform - subtle expansion when mouse is near
  const sizeSync = useTransform(distance, [-60, 0, 60], [baseSize, 10, baseSize]);
  const size = useSpring(sizeSync, {
    mass: 0.1,
    stiffness: 150,
    damping: 12,
  });

  // Opacity based on distance (active always full opacity)
  const opacitySync = useTransform(distance, [-100, 0, 100], [0.4, 1, 0.4]);
  const opacity = useSpring(opacitySync, {
    mass: 0.1,
    stiffness: 150,
    damping: 12,
  });

  return (
    <div className="relative flex flex-col items-center overflow-visible">
      <motion.button
        ref={ref}
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{ width: size, height: size, opacity: isActive ? 1 : opacity }}
        className={cn(
          "rounded-full cursor-pointer transition-colors",
          isActive
            ? "bg-foreground dark:bg-white"
            : "bg-neutral-400 dark:bg-neutral-500 hover:bg-foreground dark:hover:bg-white"
        )}
      />
      
      {/* Hover Label - Above the dot */}
      <AnimatePresence>
        {hovered && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.15 }}
            className="absolute bottom-full mb-3 whitespace-nowrap px-2.5 py-1 rounded-md bg-neutral-800 text-white text-xs font-medium z-50"
          >
            {label || `Task ${index + 1}`}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}


