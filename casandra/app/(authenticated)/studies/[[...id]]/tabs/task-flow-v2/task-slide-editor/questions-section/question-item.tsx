"use client";

import { useState, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Delete02Icon } from "@hugeicons/core-free-icons";
import type { TaskQuestion } from "../types";
import { useAutoResize } from "./hooks";
import { RESPONSE_TYPES } from "./constants";

interface QuestionItemProps {
  question: TaskQuestion;
  isExpanded: boolean;
  onExpand: () => void;
  onCollapse: () => void;
  onUpdate: (id: string, updates: Partial<TaskQuestion>) => void;
  onRemove: (id: string) => void;
}

export function QuestionItem({
  question,
  isExpanded,
  onExpand,
  onCollapse,
  onUpdate,
  onRemove,
}: QuestionItemProps) {
  const [isAddingHint, setIsAddingHint] = useState(false);
  const questionTextareaRef = useRef<HTMLTextAreaElement>(null);

  const hasContent = !!question.text;

  // Auto-resize for question textarea
  useAutoResize(questionTextareaRef, question.text, 81, 200);

  // Handle cmd+enter to exit focus mode
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      (e.target as HTMLElement).blur();
      if (hasContent) {
        onCollapse();
      }
    }
  };

  // Collapsed view - when question has content and is not expanded
  if (hasContent && !isExpanded) {
    return (
      <div
        data-question-item
        onClick={onExpand}
        className="flex flex-col gap-[11px] p-4 rounded-lg cursor-pointer transition-colors bg-neutral-700/15 hover:bg-neutral-700/25"
      >
        <div className="flex gap-[10px] items-center w-full">
          <div className="flex-1 flex flex-col gap-[2px] min-w-0">
            <p className="text-sm leading-[20px] text-[#fdfdfd]">{question.text}</p>
            {question.hint && (
              <p className="text-xs leading-[16px] text-[#a7a7a7] tracking-[0.5px]">
                {question.hint}
              </p>
            )}
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRemove(question.id);
            }}
            className="shrink-0 size-4 text-[#939393] hover:text-foreground transition-colors cursor-pointer"
          >
            <HugeiconsIcon icon={Delete02Icon} size={16} />
          </button>
        </div>

        {/* Response type badge */}
        <div className="flex items-center px-[6px] py-[2px] border-[0.5px] border-blue-500 rounded-[6px] w-fit">
          <span className="text-sm leading-[20px] text-blue-500">
            {RESPONSE_TYPES.find((t) => t.value === question.type)?.label || "Text box"}
          </span>
        </div>
      </div>
    );
  }

  // Expanded edit view with card layout
  return (
    <div
      data-question-item
      className="flex flex-col gap-[11px] p-4 rounded-lg bg-neutral-700/20 hover:bg-neutral-700/25 transition-colors"
    >
      {/* Question input section */}
      <div className="flex flex-col gap-[11px]">
        {/* Label row with delete */}
        <div className="flex gap-[10px] items-center w-full">
          <span className="flex-1 text-sm leading-[20px] text-[#939393]">Your question</span>
          <button
            onClick={() => onRemove(question.id)}
            className="shrink-0 size-4 text-[#939393] hover:text-foreground transition-colors cursor-pointer"
          >
            <HugeiconsIcon icon={Delete02Icon} size={16} />
          </button>
        </div>

        {/* Question textarea with glass effect */}
        <div className="relative w-full">
          <div className="absolute inset-0 rounded-[12px] pointer-events-none">
            <div className="absolute inset-0 bg-neutral-500/40 mix-blend-luminosity rounded-[12px]" />
            <div className="absolute inset-0 bg-neutral-700/50 mix-blend-overlay rounded-[12px]" />
          </div>
          <textarea
            ref={questionTextareaRef}
            value={question.text}
            onChange={(e) => onUpdate(question.id, { text: e.target.value })}
            onKeyDown={handleKeyDown}
            placeholder="Choose all that apply to the design"
            className="relative w-full px-3 py-[10px] bg-transparent text-sm leading-[20px] text-white placeholder:text-[#a9a9a9] rounded-[12px] resize-none focus:outline-none focus:ring-[1px] focus:ring-blue-500/50 overflow-hidden"
            style={{ minHeight: "81px" }}
          />
        </div>

        {/* Hint section */}
        {question.hint || isAddingHint ? (
          <div className="relative flex items-center w-full border-[0.5px] border-[#404040] rounded-lg px-3 py-[5px] focus-within:ring-[1px] focus-within:ring-blue-500/50">
            <input
              type="text"
              value={question.hint || ""}
              onChange={(e) => onUpdate(question.id, { hint: e.target.value })}
              onKeyDown={handleKeyDown}
              onBlur={() => {
                if (!question.hint) {
                  setIsAddingHint(false);
                }
              }}
              placeholder="Add hint text here"
              autoFocus={isAddingHint}
              className="flex-1 bg-transparent text-sm leading-[20px] text-white placeholder:text-[#747474] focus:outline-none"
            />
            <button
              onClick={() => {
                onUpdate(question.id, { hint: undefined });
                setIsAddingHint(false);
              }}
              className="shrink-0 size-4 text-[#939393] hover:text-foreground transition-colors cursor-pointer"
            >
              <HugeiconsIcon icon={Delete02Icon} size={16} />
            </button>
          </div>
        ) : (
          <button
            onClick={() => setIsAddingHint(true)}
            className="text-xs leading-[16px] text-[#a7a7a7] tracking-[0.5px] text-right w-full cursor-pointer hover:text-foreground/70 transition-colors"
          >
            + Add hint for users
          </button>
        )}
      </div>

      {/* Response type selection */}
      <div className="flex flex-col gap-[11px]">
        <span className="text-sm leading-[20px] text-[#939393]">Select response type</span>
        <div className="relative">
          {/* Fade edge to indicate scroll */}
          <div className="absolute right-0 top-0 bottom-1 w-6 bg-linear-to-l from-[#2e2d2d] to-transparent pointer-events-none z-10" />
          <div className="flex gap-[6px] overflow-x-auto scrollbar-none pb-1 pr-2">
            {RESPONSE_TYPES.map((type) => (
              <button
                key={type.value}
                onClick={() => onUpdate(question.id, { type: type.value })}
                className={`relative px-[8px] py-1 rounded-[30px] cursor-pointer transition-colors shrink-0 ${
                  question.type === type.value ? "bg-[#636364]" : ""
                }`}
              >
                {question.type !== type.value && (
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

      {/* Rating scale selection */}
      {question.type === "rating" && (
        <div className="flex flex-col gap-[11px]">
          <span className="text-sm leading-[20px] text-[#939393]">Scale</span>
          <div className="flex gap-[6px]">
            {([5, 10] as const).map((scale) => (
              <button
                key={scale}
                onClick={() => onUpdate(question.id, { maxRating: scale })}
                className={`relative px-[12px] py-1 rounded-[30px] cursor-pointer transition-colors shrink-0 ${
                  (question.maxRating || 5) === scale ? "bg-[#636364]" : ""
                }`}
              >
                {(question.maxRating || 5) !== scale && (
                  <div className="absolute inset-0 rounded-[30px] pointer-events-none">
                    <div className="absolute inset-0 bg-neutral-500/40 mix-blend-luminosity rounded-[30px]" />
                    <div className="absolute inset-0 bg-neutral-700/50 mix-blend-overlay rounded-[30px]" />
                  </div>
                )}
                <span className="relative text-[13px] leading-[20px] text-white whitespace-nowrap">
                  Out of {scale}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Multiple choice options */}
      {question.type === "choice" && (
        <div className="flex flex-col gap-[11px]">
          <span className="text-sm leading-[20px] text-white">Options</span>

          {(question.options || []).map((option, optIndex) => (
            <div
              key={optIndex}
              className="flex items-center justify-between w-full border-[0.5px] border-[#404040] rounded-lg px-3 py-[5px] focus-within:ring-[1px] focus-within:ring-blue-500/50"
            >
              <input
                type="text"
                value={option}
                onChange={(e) => {
                  const newOptions = [...(question.options || [])];
                  newOptions[optIndex] = e.target.value;
                  onUpdate(question.id, { options: newOptions });
                }}
                onKeyDown={handleKeyDown}
                placeholder="Enter option"
                className="flex-1 bg-transparent text-sm leading-[20px] text-white placeholder:text-[#747474] focus:outline-none"
              />
              <button
                onClick={() => {
                  const newOptions = (question.options || []).filter((_, i) => i !== optIndex);
                  onUpdate(question.id, { options: newOptions });
                }}
                className="shrink-0 size-4 text-[#939393] hover:text-foreground transition-colors cursor-pointer"
              >
                <HugeiconsIcon icon={Delete02Icon} size={16} />
              </button>
            </div>
          ))}

          {/* Add option button */}
          <button
            onClick={() => {
              const newOptions = [...(question.options || []), ""];
              onUpdate(question.id, { options: newOptions });
            }}
            className="w-full border-[0.5px] border-[#404040] rounded-lg py-1 text-sm leading-[20px] text-[#c5c5c5] hover:bg-neutral-700/30 transition-colors cursor-pointer"
          >
            + Add option
          </button>
        </div>
      )}
    </div>
  );
}
