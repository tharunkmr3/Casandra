"use client";

import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { cn } from "@/lib/utils";

interface MainPanelProps {
  children: ReactNode;
  className?: string;
  noPadding?: boolean;
}

export function MainPanel({ children, className, noPadding }: MainPanelProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (hasAnimated.current) return;
    hasAnimated.current = true;
    
    gsap.fromTo(
      contentRef.current,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.4, ease: "power2.out", delay: 0.1 }
    );
  }, []);

  return (
    <div
      ref={contentRef}
      className={cn("flex-1 overflow-auto min-w-0", !noPadding && "p-6", className)}
    >
      {children}
    </div>
  );
}
