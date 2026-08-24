"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { compose } from "@/lib/engine/compose";
import { BEHAVIOR_LIST } from "@/lib/engine/behaviors";
import { ResumeDocument } from "@/components/resume-document";
import { SAMPLE_JD, SAMPLE_VAULT } from "@/lib/sample";
import type { LayoutBehavior } from "@/lib/types";

/**
 * The landing page demo runs the actual composition engine in the browser.
 * Switching the behavior recomposes the document from the same vault, which is
 * the entire argument the product is making.
 */
export function LiveDemo() {
  const [behavior, setBehavior] = useState<LayoutBehavior>("designer");

  const doc = useMemo(
    () =>
      compose(SAMPLE_VAULT, {
        behavior,
        company: "Stripe",
        role: "Product Designer, Payments",
        jd: SAMPLE_JD,
      }),
    [behavior],
  );

  return (
    <div>
      {/* --- controls --- */}
      <div className="mb-6 flex flex-col items-center gap-4">
        <div className="flex flex-wrap justify-center gap-1.5">
          {BEHAVIOR_LIST.filter((b) => b.id !== "generalist").map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBehavior(b.id)}
              aria-pressed={b.id === behavior}
              className={cn(
                "rounded-pill px-4 py-2 text-[13px] font-medium transition-all",
                b.id === behavior
                  ? "bg-ink text-white shadow-[0_1px_2px_rgb(13_17_27/0.16)]"
                  : "border border-line-strong bg-paper text-muted hover:text-ink",
              )}
            >
              {b.name}
            </button>
          ))}
        </div>

        <p className="max-w-[52ch] text-center text-[12.5px] leading-relaxed text-faint">
          Same vault, same evidence — only the priorities change. This is the
          real engine running in your browser.
        </p>
      </div>

      {/* --- the document --- */}
      <ResumeDocument doc={doc} />
    </div>
  );
}
