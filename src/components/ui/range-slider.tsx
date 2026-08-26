"use client";

import * as React from "react";
import { motion, useReducedMotion, useSpring, useTransform } from "motion/react";
import { cn } from "@/lib/utils";

export type RangeSliderProps = {
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  showTicks?: boolean;
  disabled?: boolean;
  className?: string;
  /** Existing editor-compatible accessible label. */
  label?: string;
  "aria-label"?: string;
  valueText?: string;
  /** Existing editor-compatible explicit tick density. */
  ticks?: number;
};

export function RangeSlider({
  value,
  defaultValue,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  showTicks,
  disabled = false,
  className,
  label,
  "aria-label": ariaLabel,
  valueText,
  ticks,
}: RangeSliderProps) {
  const controlled = value !== undefined;
  const [internalValue, setInternalValue] = React.useState(defaultValue ?? min);
  const [active, setActive] = React.useState(false);
  const reduceMotion = useReducedMotion();
  const rawValue = controlled ? value : internalValue;
  const bounded = Math.max(min, Math.min(max, rawValue));
  const percent = max === min ? 0 : ((bounded - min) / (max - min)) * 100;
  const animatedPercent = useSpring(percent, {
    stiffness: 420,
    damping: 38,
    mass: 0.55,
  });
  const fillWidth = useTransform(animatedPercent, (latest) => `${latest}%`);
  const thumbLeft = useTransform(
    animatedPercent,
    (latest) => `calc(3px + (100% - 6px) * ${latest / 100})`,
  );

  React.useEffect(() => {
    if (reduceMotion) animatedPercent.jump(percent);
    else animatedPercent.set(percent);
  }, [animatedPercent, percent, reduceMotion]);

  const commit = React.useCallback((next: number) => {
    const clamped = Math.max(min, Math.min(max, Number(next.toFixed(6))));
    if (!controlled) setInternalValue(clamped);
    onValueChange?.(clamped);
  }, [controlled, max, min, onValueChange]);

  const valueAt = (clientX: number, element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const raw = min + ratio * (max - min);
    commit(Math.round((raw - min) / step) * step + min);
  };

  const nudge = (delta: number) => commit(bounded + delta);
  const tickCount = ticks ?? (showTicks ? 5 : 0);

  return (
    <div
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel ?? label ?? "Range slider"}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={bounded}
      aria-valuetext={valueText}
      aria-disabled={disabled || undefined}
      onKeyDown={(event) => {
        if (disabled) return;
        const largeStep = step * 5;
        if (event.key === "ArrowRight" || event.key === "ArrowUp") nudge(step);
        else if (event.key === "ArrowLeft" || event.key === "ArrowDown") nudge(-step);
        else if (event.key === "PageUp") nudge(largeStep);
        else if (event.key === "PageDown") nudge(-largeStep);
        else if (event.key === "Home") commit(min);
        else if (event.key === "End") commit(max);
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}
      onPointerDown={(event) => {
        if (disabled || event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.focus({ preventScroll: true });
        event.currentTarget.setPointerCapture(event.pointerId);
        setActive(true);
        valueAt(event.clientX, event.currentTarget);
      }}
      onPointerMove={(event) => {
        if (disabled || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
        valueAt(event.clientX, event.currentTarget);
      }}
      onPointerUp={(event) => {
        setActive(false);
        if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={(event) => {
        setActive(false);
        if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onLostPointerCapture={() => setActive(false)}
      className={cn(
        "group/range relative h-7 w-full touch-none cursor-ew-resize overflow-hidden rounded-[8px] border border-n92 bg-n95 outline-none",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand/60",
        disabled && "cursor-not-allowed opacity-45",
        className,
      )}
    >
      <motion.span aria-hidden className="absolute inset-y-0 left-0 bg-[var(--slider-fill)]" style={{ width: fillWidth }} />
      {tickCount > 1 ? (
        <span aria-hidden className="absolute inset-x-2 top-1/2 -translate-y-1/2">
          {Array.from({ length: tickCount }, (_, index) => (
            <span key={index} className="absolute top-1/2 size-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-n80/90" style={{ left: `${(index / (tickCount - 1)) * 100}%` }} />
          ))}
        </span>
      ) : null}
      <motion.span
        aria-hidden
        className="absolute top-1/2 h-[21px] w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--slider-thumb)]"
        style={{ left: thumbLeft, transformOrigin: "center" }}
        animate={{ scaleY: active ? 1.12 : 1 }}
        transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 30 }}
      />
    </div>
  );
}
