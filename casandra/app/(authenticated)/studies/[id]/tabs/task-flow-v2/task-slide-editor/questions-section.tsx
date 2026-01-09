"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { QuestionsSectionProps, TaskQuestion } from "./types";

export function QuestionsSection({
  title,
  instructions,
  questions,
  isEditingTitle,
  isEditingInstructions,
  titleInputRef,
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
  return (
    <div className="h-full overflow-y-auto p-12 space-y-4">
      {/* Task Title - Editable */}
      <div className="text-left">
        {isEditingTitle ? (
          <input
            ref={titleInputRef}
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            onKeyDown={onTitleKeyDown}
            onBlur={onSaveTitle}
            placeholder="Task name..."
            className="text-xl font-semibold w-full bg-transparent border-0 border-b border-b-foreground/30 focus:border-b-foreground focus:outline-none py-1 px-0 transition-colors"
          />
        ) : (
          <h2
            onClick={() => onSetEditingTitle(true)}
            className="text-xl font-semibold text-foreground cursor-pointer px-2 py-1 -ml-2 rounded-md transition-colors duration-200 hover:bg-neutral-200 dark:hover:bg-neutral-700"
          >
            {title || "Untitled Task"}
          </h2>
        )}
      </div>

      {/* Instructions - Editable */}
      <div className="space-y-2">
        {isEditingInstructions ? (
          <div className="space-y-2">
            <textarea
              ref={instructionsTextareaRef}
              value={instructions}
              onChange={(e) => onInstructionsChange(e.target.value)}
              onKeyDown={onInstructionsKeyDown}
              onBlur={onSaveInstructions}
              placeholder="Add instructions for this task..."
              className="w-full min-h-[80px] resize-none text-sm text-foreground/90 leading-relaxed bg-transparent focus:outline-none border-border border-2 rounded-md px-2 py-1 transition-colors"
            />
            <p className="text-xs text-muted-foreground text-left">
              Press Escape to cancel • Click outside to save
            </p>
          </div>
        ) : instructions ? (
          <p 
            onClick={() => onSetEditingInstructions(true)}
            className="text-sm text-foreground/90 whitespace-pre-wrap leading-relaxed text-left cursor-pointer px-2 py-1 -ml-2 rounded-md transition-colors duration-200 hover:bg-neutral-200 dark:hover:bg-neutral-700"
          >
            {instructions}
          </p>
        ) : (
          <p 
            onClick={() => onSetEditingInstructions(true)}
            className="text-sm text-muted-foreground cursor-pointer px-2 py-1 -ml-2 rounded-md transition-colors duration-200 hover:bg-neutral-200 dark:hover:bg-neutral-700"
          >
            Click to add instructions
          </p>
        )}
      </div>

      {/* Questions */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-medium">Questions</Label>
          <Button
            variant="outline"
            size="sm"
            onClick={onAddQuestion}
            className="cursor-pointer h-7 text-xs"
          >
            <HugeiconsIcon icon={Add01Icon} size={12} />
            Add
          </Button>
        </div>
        
        {questions.length === 0 ? (
          <div className="py-6 text-center border-2 border-dashed border-border rounded-lg">
            <p className="text-xs text-muted-foreground">No questions added yet</p>
            <Button
              variant="ghost"
              size="sm"
              onClick={onAddQuestion}
              className="cursor-pointer mt-2 h-7 text-xs"
            >
              <HugeiconsIcon icon={Add01Icon} size={12} />
              Add Question
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {questions.map((question, index) => (
              <QuestionItem
                key={question.id}
                question={question}
                index={index}
                onUpdate={onUpdateQuestion}
                onRemove={onRemoveQuestion}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface QuestionItemProps {
  question: TaskQuestion;
  index: number;
  onUpdate: (id: string, updates: Partial<TaskQuestion>) => void;
  onRemove: (id: string) => void;
}

function QuestionItem({ question, index, onUpdate, onRemove }: QuestionItemProps) {
  return (
    <div className="p-3 bg-muted rounded-lg space-y-2">
      <div className="flex items-start gap-2">
        <span className="text-xs text-muted-foreground mt-2 w-4">{index + 1}.</span>
        <div className="flex-1 space-y-2">
          <Textarea
            value={question.text}
            onChange={(e) => onUpdate(question.id, { text: e.target.value })}
            placeholder="Enter your question..."
            className="min-h-[50px] resize-none text-sm"
          />
          <select
            value={question.type}
            onChange={(e) => onUpdate(question.id, { type: e.target.value as TaskQuestion["type"] })}
            className="text-xs border border-border rounded-md px-2 py-1.5 bg-background w-full cursor-pointer"
          >
            <option value="text">Text response</option>
            <option value="rating">Rating (1-5)</option>
            <option value="choice">Multiple choice</option>
            <option value="datetime">Date & Time</option>
          </select>
          
          {/* Options for Multiple choice */}
          {question.type === "choice" && (
            <div className="space-y-2 pt-2 border-t border-border">
              <Label className="text-xs">Options</Label>
              {(question.options || []).map((option, optIndex) => (
                <div key={optIndex} className="flex gap-2 items-center">
                  <Input
                    value={option}
                    onChange={(e) => {
                      const newOptions = [...(question.options || [])];
                      newOptions[optIndex] = e.target.value;
                      onUpdate(question.id, { options: newOptions });
                    }}
                    placeholder={`Option ${optIndex + 1}`}
                    className="h-7 text-xs"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      const newOptions = (question.options || []).filter((_, i) => i !== optIndex);
                      onUpdate(question.id, { options: newOptions });
                    }}
                    className="size-6 cursor-pointer text-muted-foreground hover:text-destructive shrink-0"
                  >
                    <HugeiconsIcon icon={Cancel01Icon} size={10} />
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const newOptions = [...(question.options || []), ""];
                  onUpdate(question.id, { options: newOptions });
                }}
                className="cursor-pointer w-full h-7 text-xs"
              >
                <HugeiconsIcon icon={Add01Icon} size={10} />
                Add Option
              </Button>
            </div>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onRemove(question.id)}
          className="size-6 cursor-pointer text-muted-foreground hover:text-destructive shrink-0"
        >
          <HugeiconsIcon icon={Cancel01Icon} size={12} />
        </Button>
      </div>
    </div>
  );
}

