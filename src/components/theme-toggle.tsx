"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const THEME_KEY = "folio-theme";

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const dark = useSyncExternalStore(
    (notify) => {
      window.addEventListener("folio-theme-change", notify);
      return () => window.removeEventListener("folio-theme-change", notify);
    },
    () => document.documentElement.dataset.theme === "dark",
    () => false,
  );

  const toggle = () => {
    const next = document.documentElement.dataset.theme !== "dark";
    document.documentElement.dataset.theme = next ? "dark" : "light";
    window.dispatchEvent(new Event("folio-theme-change"));
    try {
      localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {
      // The visual preference still works for this visit if storage is blocked.
    }
  };

  const label = dark ? "Use light mode" : "Use dark mode";
  const Icon = dark ? Sun : Moon;
  const button = (
    <button
      type="button"
      aria-label={label}
      aria-pressed={dark}
      onClick={toggle}
      className={cn(
        "outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand/45",
        compact
          ? "grid size-7 place-items-center rounded-[6px] text-n35 hover:bg-n95 hover:text-content"
          : "flex h-8 w-full items-center gap-2 rounded-[7px] px-2.5 text-left text-[11px] font-medium text-n25 hover:bg-n95",
      )}
    >
      <Icon className="size-3.5 text-n35" aria-hidden="true" />
      {!compact ? <><span>Dark mode</span><span aria-hidden="true" className={cn("ml-auto flex h-4 w-7 items-center rounded-full p-0.5 transition-colors", dark ? "bg-n80" : "bg-n92")}><span className={cn("size-3 rounded-full bg-n100 shadow-sm transition-transform", dark && "translate-x-3")} /></span></> : null}
    </button>
  );

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent side="right" className="max-w-none rounded-[5px] px-1.5 py-1 text-[10px] leading-none shadow-none">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
