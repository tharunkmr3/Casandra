"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function HomeHeader({ children }: { children: ReactNode }) {
  const [isPinned, setIsPinned] = useState(false);

  useEffect(() => {
    const hero = document.getElementById("home-hero");
    if (!hero) return;

    const observer = new IntersectionObserver(([entry]) => {
      setIsPinned(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
    });

    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="h-0">
      <header
        data-home-header
        data-pinned={isPinned ? "true" : "false"}
        className={cn(
          "group/home-header inset-x-0 top-0 z-50 w-full border-b",
          isPinned
            ? "fixed border-line/80 bg-paper/88 shadow-card backdrop-blur-md"
            : "absolute border-transparent bg-transparent text-white",
        )}
      >
        {children}
      </header>
    </div>
  );
}
