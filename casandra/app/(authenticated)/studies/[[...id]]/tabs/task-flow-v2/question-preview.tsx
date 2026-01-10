"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { StarIcon } from "@hugeicons/core-free-icons";
import type { TaskQuestion } from "./types";

interface QuestionPreviewProps {
  question: TaskQuestion;
  index: number;
}

export function QuestionPreview({ question, index }: QuestionPreviewProps) {
  return (
    <div className="space-y-3 max-w-md mx-auto">
      <div className="flex items-start gap-3">
        <span className="text-xs text-muted-foreground font-mono shrink-0 mt-0.5 w-5">
          {index + 1}.
        </span>
        <div className="flex-1">
          <p className="text-sm text-foreground">
            {question.text || <span className="italic text-muted-foreground">No question text</span>}
            {question.isOptional && (
              <span className="text-muted-foreground ml-1">(Optional)</span>
            )}
          </p>
        </div>
      </div>

      {/* Question Input Preview */}
      <div className="pl-8">
        {question.type === "text" && (
          <div className="h-20 rounded-lg border border-border/50 bg-muted/30 flex items-center justify-center">
            <span className="text-xs text-muted-foreground">Text response field</span>
          </div>
        )}

        {question.type === "rating" && (
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((rating) => (
              <div
                key={rating}
                className="size-10 rounded-lg border-[0.5px] border-border flex items-center justify-center bg-muted/30"
              >
                <HugeiconsIcon icon={StarIcon} size={16} className="text-muted-foreground" />
              </div>
            ))}
          </div>
        )}

        {question.type === "choice" && question.options && question.options.length > 0 && (
          <div className="space-y-2">
            {question.options.map((option, optIndex) => (
              <div
                key={optIndex}
                className="flex items-center gap-3 p-3 rounded-lg border-[0.5px] border-border bg-muted/30"
              >
                <div className="size-4 rounded border border-border bg-background" />
                <span className="text-sm text-muted-foreground">{option || `Option ${optIndex + 1}`}</span>
              </div>
            ))}
          </div>
        )}

        {question.type === "datetime" && (
          <div className="h-12 rounded-lg border border-border/50 bg-muted/30 flex items-center justify-center">
            <span className="text-xs text-muted-foreground">Date & Time picker</span>
          </div>
        )}
      </div>
    </div>
  );
}

