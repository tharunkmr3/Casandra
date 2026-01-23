"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import type { QuestionsSectionProps } from "../types";
import { useAutoResize } from "./hooks";
import { QuestionItem } from "./question-item";
import { EmptyQuestionItem } from "./empty-question-item";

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
  const getInitialExpanded = () => {
    const emptyQuestion = questions.find((q) => !q.text);
    return emptyQuestion?.id ?? null;
  };

  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(getInitialExpanded);
  const containerRef = useRef<HTMLDivElement>(null);
  const pendingExpandRef = useRef<boolean>(false);

  // Auto-resize for title and instructions textareas
  useAutoResize(titleTextareaRef, title, 36, 112);
  useAutoResize(instructionsTextareaRef, instructions, 60, 200);

  // Handle click outside to collapse expanded question
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!expandedQuestionId) return;

      const target = event.target as HTMLElement;

      // Check if click is inside a question card
      if (target.closest("[data-question-item]")) return;

      // Check if click is on the container itself (but not on a question)
      if (containerRef.current?.contains(target) && !target.closest("[data-question-item]")) {
        setExpandedQuestionId(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [expandedQuestionId]);

  // Check if we need to expand a newly added question
  useEffect(() => {
    if (pendingExpandRef.current) {
      const emptyQuestion = questions.find((q) => !q.text);
      if (emptyQuestion) {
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
              style={{ minHeight: "36px" }}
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
              style={{ minHeight: "60px" }}
            />
          ) : (
            <p
              onClick={() => onSetEditingInstructions(true)}
              className="text-sm leading-[20px] text-foreground/90 cursor-pointer px-2 py-1 -ml-2 rounded-md transition-colors duration-200 hover:bg-neutral-200 dark:hover:bg-neutral-700 whitespace-pre-wrap"
            >
              {instructions || (
                <span className="text-muted-foreground">Click to add instructions</span>
              )}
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
          {questions.length === 0 && <EmptyQuestionItem onAddQuestion={handleAddQuestion} />}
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
