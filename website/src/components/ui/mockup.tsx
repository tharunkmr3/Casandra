"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface MockupFrameProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: "small" | "default" | "large";
}

export function MockupFrame({
  className,
  size = "default",
  children,
  ...props
}: MockupFrameProps) {
  const sizeClasses = {
    small: "p-2 sm:p-3",
    default: "p-3 sm:p-4",
    large: "p-4 sm:p-6",
  };

  return (
    <div
      className={cn(
        "relative rounded-xl border border-[0.5px] border-border/50 bg-gradient-to-b from-muted/50 to-muted/30 backdrop-blur-sm shadow-2xl",
        sizeClasses[size],
        className
      )}
      {...props}
    >
      <div className="absolute left-4 top-3 flex gap-1.5">
        <div className="h-2.5 w-2.5 rounded-full bg-red-500/80" />
        <div className="h-2.5 w-2.5 rounded-full bg-yellow-500/80" />
        <div className="h-2.5 w-2.5 rounded-full bg-green-500/80" />
      </div>
      <div className="pt-4">{children}</div>
    </div>
  );
}

interface MockupProps extends React.HTMLAttributes<HTMLDivElement> {
  type?: "responsive" | "phone" | "browser";
}

export function Mockup({
  className,
  type = "responsive",
  children,
  ...props
}: MockupProps) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg",
        type === "phone" && "max-w-[375px]",
        type === "browser" && "min-h-[400px]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
