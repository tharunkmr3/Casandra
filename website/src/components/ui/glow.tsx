"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface GlowProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "top" | "bottom" | "center";
  color?: string;
}

export function Glow({
  className,
  variant = "center",
  color,
  ...props
}: GlowProps) {
  const positionClasses = {
    top: "top-0 -translate-y-1/2",
    bottom: "bottom-0 translate-y-1/2",
    center: "top-1/2 -translate-y-1/2",
  };

  return (
    <div
      className={cn(
        "pointer-events-none absolute left-1/2 -translate-x-1/2 w-[120%] aspect-[2/1] animate-glow",
        positionClasses[variant],
        className
      )}
      style={{
        background: color
          ? `radial-gradient(ellipse at center, ${color}, transparent 70%)`
          : "radial-gradient(ellipse at center, hsl(var(--primary) / 0.15), hsl(var(--primary) / 0.05) 40%, transparent 70%)",
      }}
      {...props}
    />
  );
}
