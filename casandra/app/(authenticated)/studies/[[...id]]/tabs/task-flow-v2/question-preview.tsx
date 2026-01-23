"use client";

import { Slider } from "@/components/ui/slider";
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
          <div className="space-y-3">
            <div className="flex items-center gap-4">
              <span className="text-xs text-muted-foreground w-4 text-center">1</span>
              <Slider
                defaultValue={[Math.ceil((question.maxRating || 5) / 2)]}
                max={question.maxRating || 5}
                min={1}
                step={1}
                disabled
                className="flex-1 opacity-60"
              />
              <span className="text-xs text-muted-foreground w-4 text-center">{question.maxRating || 5}</span>
            </div>
            <p className="text-xs text-muted-foreground text-center">
              Rating scale (1-{question.maxRating || 5})
            </p>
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

