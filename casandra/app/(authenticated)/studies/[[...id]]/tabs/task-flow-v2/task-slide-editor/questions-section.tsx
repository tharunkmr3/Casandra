"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Delete02Icon } from "@hugeicons/core-free-icons";
import type { QuestionsSectionProps, TaskQuestion } from "./types";

// Hook for auto-expanding textareas
function useAutoResize(
  ref: React.RefObject<HTMLTextAreaElement | null>,
  value: string,
  minHeight: number = 60,
  maxHeight: number = 200
) {
  useEffect(() => {
    const textarea = ref.current;
    if (!textarea) return;
    
    // Reset height to auto to get accurate scrollHeight
    textarea.style.height = 'auto';
    
    // Get the scroll height (content height)
    const scrollHeight = textarea.scrollHeight;
    
    // Calculate new height within bounds
    const newHeight = Math.min(Math.max(scrollHeight, minHeight), maxHeight);
    textarea.style.height = `${newHeight}px`;
    
    // Enable scrolling if content exceeds max height
    if (scrollHeight > maxHeight) {
      textarea.style.overflowY = 'auto';
    } else {
      textarea.style.overflowY = 'hidden';
    }
  }, [ref, value, minHeight, maxHeight]);
}

const RESPONSE_TYPES = [
  { value: "text", label: "Text box" },
  { value: "choice", label: "Multiple choice" },
  { value: "rating", label: "Rating scale" },
  { value: "datetime", label: "Date time" },
] as const;

export function QuestionsSection({
  title,
  instructions,
  questions,
  isEditingTitle,
  isEditingInstructions,
  titleTextareaRef,
  instructionsTextareaRef,
  onTitleChange,
  onInstructionsChange,
  onSetEditingTitle,
  onSetEditingInstructions,
  onSaveTitle,
  onSaveInstructions,
  onTitleKeyDown,
  onInstructionsKeyDown,
  onAddQuestion,
  onUpdateQuestion,
  onRemoveQuestion,
}: QuestionsSectionProps) {
  // Track which question is currently expanded (only 1 at a time)
  // Initialize with the first empty question if exists
  const getInitialExpanded = () => {
    const emptyQuestion = questions.find(q => !q.text);
    return emptyQuestion?.id ?? null;
  };
  
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(getInitialExpanded);
  const containerRef = useRef<HTMLDivElement>(null);
  const pendingExpandRef = useRef<boolean>(false);
  
  // Auto-resize for title and instructions textareas
  // Title: max ~4 rows at 28px line height = ~112px
  useAutoResize(titleTextareaRef, title, 36, 112);
  useAutoResize(instructionsTextareaRef, instructions, 60, 200);

  // Handle click outside to collapse expanded question
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!expandedQuestionId) return;
      
      const target = event.target as HTMLElement;
      
      // Check if click is inside a question card
      if (target.closest('[data-question-item]')) return;
      
      // Check if click is on the container itself (but not on a question)
      if (containerRef.current?.contains(target) && !target.closest('[data-question-item]')) {
        setExpandedQuestionId(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [expandedQuestionId]);

  // Check if we need to expand a newly added question
  useEffect(() => {
    if (pendingExpandRef.current) {
      const emptyQuestion = questions.find(q => !q.text);
      if (emptyQuestion) {
        // Use requestAnimationFrame to break out of synchronous execution
        requestAnimationFrame(() => {
          setExpandedQuestionId(emptyQuestion.id);
        });
      }
      pendingExpandRef.current = false;
    }
  }, [questions]);

  const handleAddQuestion = useCallback(() => {
    pendingExpandRef.current = true;
    onAddQuestion();
  }, [onAddQuestion]);

  const handleQuestionClick = (questionId: string) => {
    setExpandedQuestionId(questionId);
  };

  const handleCollapseQuestion = () => {
    setExpandedQuestionId(null);
  };

  return (
    <div ref={containerRef} className="h-full overflow-y-auto p-[50px]">
      <div className="flex flex-col gap-[30px] w-full max-w-[427px]">
        {/* Task Title & Instructions */}
        <div className="flex flex-col gap-[5px]">
          {isEditingTitle ? (
            <textarea
              ref={titleTextareaRef}
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              onKeyDown={onTitleKeyDown}
              onBlur={onSaveTitle}
              placeholder="Enter task title"
              className="text-[22px] font-semibold leading-[28px] text-foreground w-full bg-transparent border-2 border-border rounded-md focus:border-foreground/50 focus:outline-none py-2 px-2 transition-colors resize-none"
              style={{ minHeight: '36px' }}
            />
          ) : (
            <h2
              onClick={() => onSetEditingTitle(true)}
              className="text-[22px] font-semibold leading-[28px] text-foreground cursor-pointer px-2 py-1 -ml-2 rounded-md transition-colors duration-200 hover:bg-neutral-200 dark:hover:bg-neutral-700 whitespace-pre-wrap"
            >
              {title || "Enter task title"}
            </h2>
          )}
          
          {isEditingInstructions ? (
            <textarea
              ref={instructionsTextareaRef}
              value={instructions}
              onChange={(e) => onInstructionsChange(e.target.value)}
              onKeyDown={onInstructionsKeyDown}
              onBlur={onSaveInstructions}
              placeholder="Add instructions for this task..."
              className="w-full resize-none text-sm leading-[20px] text-foreground/90 bg-transparent focus:outline-none border-2 border-border rounded-md focus:border-foreground/50 px-2 py-2 transition-colors"
              style={{ minHeight: '60px' }}
            />
          ) : (
            <p 
              onClick={() => onSetEditingInstructions(true)}
              className="text-sm leading-[20px] text-foreground/90 cursor-pointer px-2 py-1 -ml-2 rounded-md transition-colors duration-200 hover:bg-neutral-200 dark:hover:bg-neutral-700 whitespace-pre-wrap"
            >
              {instructions || <span className="text-muted-foreground">Click to add instructions</span>}
            </p>
          )}
        </div>

        {/* Questions List */}
        <div className="flex flex-col gap-[16px]">
          {questions.map((question) => (
            <QuestionItem
              key={question.id}
              question={question}
              isExpanded={expandedQuestionId === question.id}
              onExpand={() => handleQuestionClick(question.id)}
              onCollapse={handleCollapseQuestion}
              onUpdate={onUpdateQuestion}
              onRemove={onRemoveQuestion}
            />
          ))}
          
          {/* Add new question - empty state */}
          {questions.length === 0 && (
            <EmptyQuestionItem onAddQuestion={handleAddQuestion} />
          )}
        </div>

        {/* Add new button */}
        <button
          onClick={handleAddQuestion}
          className="text-sm leading-[20px] text-foreground/50 hover:text-foreground/70 transition-colors text-left cursor-pointer"
        >
          + Add new
        </button>
      </div>
    </div>
  );
}

interface QuestionItemProps {
  question: TaskQuestion;
  isExpanded: boolean;
  onExpand: () => void;
  onCollapse: () => void;
  onUpdate: (id: string, updates: Partial<TaskQuestion>) => void;
  onRemove: (id: string) => void;
}

function QuestionItem({ question, isExpanded, onExpand, onCollapse, onUpdate, onRemove }: QuestionItemProps) {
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
            <p className="text-sm leading-[20px] text-[#fdfdfd]">
              {question.text}
            </p>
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
            {RESPONSE_TYPES.find(t => t.value === question.type)?.label || "Text box"}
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
          <span className="flex-1 text-sm leading-[20px] text-[#939393]">
            Your question
          </span>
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
            style={{ minHeight: '81px' }}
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
        <span className="text-sm leading-[20px] text-[#939393]">
          Select response type
        </span>
        <div className="relative">
          {/* Fade edge to indicate scroll */}
          <div className="absolute right-0 top-0 bottom-1 w-6 bg-linear-to-l from-[#2e2d2d] to-transparent pointer-events-none z-10" />
          <div className="flex gap-[6px] overflow-x-auto scrollbar-none pb-1 pr-2">
            {RESPONSE_TYPES.map((type) => (
              <button
                key={type.value}
                onClick={() => onUpdate(question.id, { type: type.value })}
                className={`relative px-[8px] py-1 rounded-[30px] cursor-pointer transition-colors shrink-0 ${
                  question.type === type.value
                    ? "bg-[#636364]"
                    : ""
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
      
      {/* Multiple choice options */}
      {question.type === "choice" && (
        <div className="flex flex-col gap-[11px]">
          <span className="text-sm leading-[20px] text-white">
            Options
          </span>
          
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

interface EmptyQuestionItemProps {
  onAddQuestion: () => void;
}

function EmptyQuestionItem({ onAddQuestion }: EmptyQuestionItemProps) {
  return (
    <div 
      data-question-item
      className="flex flex-col gap-[11px] p-4 rounded-lg bg-neutral-700/20 hover:bg-neutral-700/25 transition-colors"
    >
      {/* Label row */}
      <div className="flex gap-[10px] items-center w-full">
        <span className="flex-1 text-sm leading-[20px] text-[#939393]">
          Your question
        </span>
        <span className="shrink-0 size-4 text-[#939393]">
          <HugeiconsIcon icon={Delete02Icon} size={16} />
        </span>
      </div>
      
      {/* Empty textarea with glass effect - clicking adds a question */}
      <button
        onClick={onAddQuestion}
        className="relative w-full text-left cursor-pointer"
      >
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
        <span className="text-sm leading-[20px] text-[#939393]">
          Select response type
        </span>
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
