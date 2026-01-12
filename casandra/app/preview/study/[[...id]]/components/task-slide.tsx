"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { 
  InformationCircleIcon,
  StarIcon,
  CurvyRightDirectionIcon,
} from "@hugeicons/core-free-icons";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ParticipantMediaViewer } from "./media-viewer-modal";

interface TaskQuestion {
  id: string;
  text: string;
  type: "text" | "rating" | "choice" | "datetime";
  options?: string[];
  isOptional?: boolean;
}

interface MediaItem {
  id: string;
  type: "image" | "video";
  url: string;
  thumbnail?: string;
}

interface TaskFlowNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: {
    label: string;
    type: "questionnaire" | "media" | "prototype";
    layout?: "split" | "single";
    mediaType?: "media" | "figma";
    description?: string;
    instructions?: string;
    mediaItems?: MediaItem[];
    prototypeUrl?: string;
    questions?: TaskQuestion[];
  };
}

interface TaskResponse {
  questionId: string;
  value: string | number | string[];
}

interface ParticipantTaskSlideProps {
  task: TaskFlowNode;
  responses: TaskResponse[];
  validationErrors: Record<string, string>;
  onUpdateResponse: (questionId: string, value: string | number | string[]) => void;
  getResponseValue: (questionId: string) => string | number | string[] | undefined;
}

export function ParticipantTaskSlide({
  task,
  validationErrors,
  onUpdateResponse,
  getResponseValue,
}: ParticipantTaskSlideProps) {
  // Use new layout/mediaType fields, fallback to legacy type for backward compatibility
  const isSplitLayout = task.data.layout === "split" || 
    (task.data.layout === undefined && (task.data.type === "media" || task.data.type === "prototype"));
  const isMediaContent = task.data.mediaType === "media" || 
    (task.data.mediaType === undefined && task.data.type === "media");
  
  const hasMedia = (task.data.mediaItems?.length || 0) > 0;
  const hasPrototype = !!task.data.prototypeUrl;
  const questions = task.data.questions || [];

  // Get embed URL from prototype URL or iframe code
  const getEmbedUrl = (input: string): string => {
    if (input.includes("<iframe")) {
      const srcMatch = input.match(/src=["']([^"']+)["']/);
      if (srcMatch && srcMatch[1]) {
        return srcMatch[1];
      }
    }
    if (input.includes("embed.figma.com")) {
      return input.trim();
    }
    return input.trim();
  };

  // Split layout - Media/Figma + Questions
  if (isSplitLayout) {
    const embedUrl = task.data.prototypeUrl ? getEmbedUrl(task.data.prototypeUrl) : "";
    const isValidEmbed = embedUrl.includes("embed.figma.com");

    return (
      <div className="h-full flex flex-col bg-background overflow-hidden">
        <div className="flex flex-col lg:flex-row flex-1 min-h-0">
          {/* Left Panel - Media/Figma */}
          <div className="lg:w-[60%] bg-neutral-50 dark:bg-neutral-800 overflow-hidden flex flex-col">
            {isMediaContent && hasMedia && (
              <ParticipantMediaViewer mediaItems={task.data.mediaItems || []} />
            )}
            {!isMediaContent && hasPrototype && isValidEmbed && (
              <div className="w-full h-full p-4">
                <iframe
                  src={embedUrl}
                  className="w-full h-full rounded-lg border-0"
                  allowFullScreen
                />
              </div>
            )}
            {!isMediaContent && hasPrototype && !isValidEmbed && (
              <div className="flex-1 flex items-center justify-center p-6">
                <div className="w-full aspect-video rounded-lg bg-muted/50 flex items-center justify-center">
                  <div className="text-center p-6">
                    <HugeiconsIcon icon={CurvyRightDirectionIcon} size={32} className="text-muted-foreground mx-auto mb-3" />
                    <p className="text-sm font-medium text-foreground mb-1">Invalid Figma Embed</p>
                    <p className="text-xs text-muted-foreground max-w-[280px]">
                      The prototype embed code appears to be invalid.
                    </p>
                  </div>
                </div>
              </div>
            )}
            {isMediaContent && !hasMedia && (
              <div className="flex-1 flex items-center justify-center">
                <p className="text-sm text-muted-foreground italic">No media added</p>
              </div>
            )}
            {!isMediaContent && !hasPrototype && (
              <div className="flex-1 flex items-center justify-center">
                <p className="text-sm text-muted-foreground italic">No prototype added</p>
              </div>
            )}
          </div>

          {/* Right Panel - Instructions & Questions */}
          <div className="lg:w-[40%] border-t lg:border-t-0 lg:border-l border-border bg-neutral-100 dark:bg-neutral-800 overflow-y-auto">
            <div className="p-8 space-y-6">
              {/* Task Title */}
              <div>
                <h2 className="text-xl font-semibold text-foreground">
                  {task.data.label || "Task"}
                </h2>
              </div>

              {/* Instructions */}
              {task.data.instructions && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <HugeiconsIcon icon={InformationCircleIcon} size={16} className="text-blue-500" />
                    Instructions
                  </div>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                    {task.data.instructions}
                  </p>
                </div>
              )}

              {/* Questions */}
              {questions.length > 0 && (
                <div className="space-y-5">
                  {task.data.instructions && <div className="border-t-[0.5px] border-border" />}
                  <p className="text-sm font-medium">
                    Questions <span className="text-muted-foreground font-normal">({questions.length})</span>
                  </p>
                  <div className="space-y-5">
                    {questions.map((question, index) => (
                      <QuestionInput
                        key={question.id}
                        question={question}
                        index={index}
                        value={getResponseValue(question.id)}
                        error={validationErrors[question.id]}
                        onChange={(value) => onUpdateResponse(question.id, value)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {!task.data.instructions && questions.length === 0 && (
                <p className="text-sm text-muted-foreground italic">
                  No instructions or questions for this task.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Single layout - Questions only (centered)
  return (
    <div className="h-full flex flex-col bg-background overflow-hidden">
      <div className="flex-1 min-h-0 p-8 bg-neutral-100 dark:bg-neutral-800 overflow-y-auto flex items-center justify-center">
        <div className="w-full max-w-lg space-y-6">
          {/* Task Title */}
          <div className="text-center">
            <h2 className="text-xl font-semibold text-foreground">
              {task.data.label || "Task"}
            </h2>
          </div>

          {/* Instructions */}
          {task.data.instructions && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <HugeiconsIcon icon={InformationCircleIcon} size={16} className="text-blue-500" />
                Instructions
              </div>
              <div className="bg-muted/50 rounded-lg p-4">
                <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                  {task.data.instructions}
                </p>
              </div>
            </div>
          )}

          {/* Questions */}
          {questions.length > 0 && (
            <div className="space-y-5">
              {task.data.instructions && <div className="border-t-[0.5px] border-border" />}
              <p className="text-sm font-medium">
                Questions <span className="text-muted-foreground font-normal">({questions.length})</span>
              </p>
              <div className="space-y-5">
                {questions.map((question, index) => (
                  <QuestionInput
                    key={question.id}
                    question={question}
                    index={index}
                    value={getResponseValue(question.id)}
                    error={validationErrors[question.id]}
                    onChange={(value) => onUpdateResponse(question.id, value)}
                  />
                ))}
              </div>
            </div>
          )}

          {!task.data.instructions && questions.length === 0 && (
            <p className="text-sm text-muted-foreground italic text-center">
              No content for this task.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// Question Input Component for participant responses
interface QuestionInputProps {
  question: TaskQuestion;
  index: number;
  value: string | number | string[] | undefined;
  error?: string;
  onChange: (value: string | number | string[]) => void;
}

function QuestionInput({ question, index, value, error, onChange }: QuestionInputProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2">
        <span className="text-xs text-muted-foreground font-mono shrink-0 mt-0.5">
          {index + 1}.
        </span>
        <div className="flex-1">
          <p className={cn("text-sm", error && "text-destructive")}>
            {question.text || <span className="italic text-muted-foreground">Question</span>}
            {question.isOptional && (
              <span className="text-muted-foreground ml-1">(Optional)</span>
            )}
            {error && (
              <span className="text-destructive text-xs ml-2">• {error}</span>
            )}
          </p>
        </div>
      </div>

      {/* Question Input */}
      <div className="pl-5">
        {question.type === "text" && (
          <Textarea
            value={(value as string) || ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Type your answer..."
            rows={3}
            className={cn("resize-none text-sm", error && "border-destructive")}
          />
        )}

        {question.type === "rating" && (
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((rating) => (
              <button
                key={rating}
                onClick={() => onChange(rating)}
                type="button"
                className={cn(
                  "size-10 rounded-lg border-[0.5px] flex items-center justify-center transition-all cursor-pointer text-sm",
                  value === rating
                    ? "bg-yellow-500/10 border-yellow-500 text-yellow-500"
                    : "border-border hover:border-yellow-500/50 hover:bg-yellow-500/5"
                )}
              >
                <HugeiconsIcon
                  icon={StarIcon}
                  size={18}
                  className={value !== undefined && rating <= (value as number) ? "fill-current" : ""}
                />
              </button>
            ))}
          </div>
        )}

        {question.type === "choice" && question.options && (
          <div className="space-y-2">
            {question.options.map((option, optIndex) => {
              const isSelected = (value as string[])?.includes(option) || value === option;
              return (
                <label
                  key={optIndex}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-lg border-[0.5px] cursor-pointer transition-all text-sm",
                    isSelected
                      ? "bg-primary/5 border-primary"
                      : "border-border hover:border-primary/50"
                  )}
                >
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        onChange(option);
                      } else {
                        onChange("");
                      }
                    }}
                  />
                  <span>{option}</span>
                </label>
              );
            })}
          </div>
        )}

        {question.type === "datetime" && (
          <Input
            type="datetime-local"
            value={(value as string) || ""}
            onChange={(e) => onChange(e.target.value)}
            className={cn("text-sm", error && "border-destructive")}
          />
        )}
      </div>
    </div>
  );
}
