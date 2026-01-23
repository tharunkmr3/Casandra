"use client";

import { cn } from "@/lib/utils";

interface ShaderBackgroundProps {
  className?: string;
  height?: string;
}

export function ShaderBackground({ className, height = "70vh" }: ShaderBackgroundProps) {
  return (
    <div
      className={cn("absolute inset-x-0 top-0 overflow-hidden", className)}
      style={{ height }}
    >
      {/* Animated gradient background using CSS only */}
      <div className="absolute inset-0 bg-background">
        {/* Primary gradient blob */}
        <div
          className="absolute top-1/4 left-1/4 w-[600px] h-[600px] rounded-full opacity-20 blur-[120px] animate-blob"
          style={{ background: "hsl(var(--primary))" }}
        />

        {/* Secondary gradient blob */}
        <div
          className="absolute top-1/3 right-1/4 w-[500px] h-[500px] rounded-full opacity-15 blur-[100px] animate-blob animation-delay-2000"
          style={{ background: "hsl(30, 95%, 55%)" }}
        />

        {/* Tertiary gradient blob */}
        <div
          className="absolute bottom-1/4 left-1/3 w-[400px] h-[400px] rounded-full opacity-10 blur-[80px] animate-blob animation-delay-4000"
          style={{ background: "hsl(35, 90%, 75%)" }}
        />
      </div>

      {/* Bottom fade gradient */}
      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-background to-transparent" />
    </div>
  );
}
