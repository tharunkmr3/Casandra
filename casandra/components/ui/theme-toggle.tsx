"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import { Sun02Icon, Moon02Icon } from "@hugeicons/core-free-icons";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useTheme } from "@/lib/theme-context";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const iconRef = useRef<HTMLDivElement>(null);

  const toggleTheme = () => {
    const newTheme = resolvedTheme === "dark" ? "light" : "dark";
    
    // Animate icon
    if (iconRef.current) {
      gsap.to(iconRef.current, {
        rotate: 360,
        scale: 0.8,
        duration: 0.2,
        ease: "power2.in",
        onComplete: () => {
          setTheme(newTheme);
          gsap.to(iconRef.current, {
            rotate: 0,
            scale: 1,
            duration: 0.3,
            ease: "back.out(1.7)",
          });
        },
      });
    } else {
      setTheme(newTheme);
    }
  };

  useEffect(() => {
    // Initial animation
    if (iconRef.current) {
      gsap.fromTo(
        iconRef.current,
        { scale: 0.5, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.3, ease: "back.out(1.7)" }
      );
    }
  }, [resolvedTheme]);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          ref={buttonRef}
          onClick={toggleTheme}
          className="flex size-8 items-center justify-center cursor-pointer group"
          aria-label={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`}
        >
          <div ref={iconRef}>
            <HugeiconsIcon
              icon={resolvedTheme === "dark" ? Sun02Icon : Moon02Icon}
              size={16}
              strokeWidth={2}
              className="text-muted-foreground/60 transition-colors group-hover:text-foreground"
            />
          </div>
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        <p>Switch to {resolvedTheme === "dark" ? "light" : "dark"} mode</p>
      </TooltipContent>
    </Tooltip>
  );
}

