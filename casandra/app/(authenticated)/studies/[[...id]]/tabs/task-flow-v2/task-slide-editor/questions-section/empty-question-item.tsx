"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Delete02Icon } from "@hugeicons/core-free-icons";
import { RESPONSE_TYPES } from "./constants";

interface EmptyQuestionItemProps {
  onAddQuestion: () => void;
}

export function EmptyQuestionItem({ onAddQuestion }: EmptyQuestionItemProps) {
  return (
    <div
      data-question-item
      className="flex flex-col gap-[11px] p-4 rounded-lg bg-neutral-700/20 hover:bg-neutral-700/25 transition-colors"
    >
      {/* Label row */}
      <div className="flex gap-[10px] items-center w-full">
        <span className="flex-1 text-sm leading-[20px] text-[#939393]">Your question</span>
        <span className="shrink-0 size-4 text-[#939393]">
          <HugeiconsIcon icon={Delete02Icon} size={16} />
        </span>
      </div>

      {/* Empty textarea with glass effect - clicking adds a question */}
      <button onClick={onAddQuestion} className="relative w-full text-left cursor-pointer">
        <div className="absolute inset-0 rounded-[12px] pointer-events-none">
          <div className="absolute inset-0 bg-neutral-500/40 mix-blend-luminosity rounded-[12px]" />
          <div className="absolute inset-0 bg-neutral-700/50 mix-blend-overlay rounded-[12px]" />
        </div>
        <div className="relative w-full h-[81px] px-3 py-[10px] rounded-[12px]">
          <span className="text-sm leading-[20px] text-[#a9a9a9]">
            Choose all that apply to the design
          </span>
        </div>
      </button>

      {/* Add hint text */}
      <span className="text-xs leading-[16px] text-[#a7a7a7] tracking-[0.5px] text-right w-full">
        + Add hint for users
      </span>

      {/* Response type selection */}
      <div className="flex flex-col gap-[11px]">
        <span className="text-sm leading-[20px] text-[#939393]">Select response type</span>
        <div className="relative">
          {/* Fade edge to indicate scroll */}
          <div className="absolute right-0 top-0 bottom-1 w-6 bg-linear-to-l from-[#2e2d2d] to-transparent pointer-events-none z-10" />
          <div className="flex gap-[6px] overflow-x-auto scrollbar-none pb-1 pr-2">
            {RESPONSE_TYPES.map((type, index) => (
              <button
                key={type.value}
                onClick={onAddQuestion}
                className={`relative px-[8px] py-1 rounded-[30px] cursor-pointer shrink-0 ${
                  index === 1 ? "bg-[#636364]" : ""
                }`}
              >
                {index !== 1 && (
                  <div className="absolute inset-0 rounded-[30px] pointer-events-none">
                    <div className="absolute inset-0 bg-neutral-500/40 mix-blend-luminosity rounded-[30px]" />
                    <div className="absolute inset-0 bg-neutral-700/50 mix-blend-overlay rounded-[30px]" />
                  </div>
                )}
                <span className="relative text-[13px] leading-[20px] text-white whitespace-nowrap">
                  {type.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
