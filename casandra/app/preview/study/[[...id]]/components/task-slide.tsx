"use client";

import { useState, useRef, useEffect } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  InformationCircleIcon,
  CurvyRightDirectionIcon,
} from "@hugeicons/core-free-icons";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { ParticipantMediaViewer } from "./media-viewer-modal";
import gsap from "gsap";

// Time helper functions
function generateTimeOptions(): string[] {
  const times: string[] = [];
  for (let hour = 0; hour < 24; hour++) {
    for (let minute = 0; minute < 60; minute += 30) {
      const h = hour.toString().padStart(2, "0");
      const m = minute.toString().padStart(2, "0");
      times.push(`${h}:${m}`);
    }
  }
  return times;
}

function formatTimeDisplay(time: string): string {
  if (!time) return "";
  const [hours, minutes] = time.split(":");
  const hour = parseInt(hours);
  const ampm = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minutes} ${ampm}`;
}

interface TaskQuestion {
  id: string;
  text: string;
  type: "text" | "rating" | "choice" | "datetime";
  options?: string[];
  isOptional?: boolean;
  maxRating?: 5 | 10;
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
    layout?: "form" | "split" | "media";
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
  const isMediaLayout = task.data.layout === "media";
  const isSplitLayout = task.data.layout === "split" ||
    (task.data.layout === undefined && (task.data.type === "media" || task.data.type === "prototype"));
  const isMediaContent = task.data.mediaType === "media" ||
    (task.data.mediaType === undefined && task.data.type === "media");

  const hasMedia = (task.data.mediaItems?.length || 0) > 0;
  const hasPrototype = !!task.data.prototypeUrl;
  // For fullwidth slides, we don't show questions even if they exist
  const questions = isMediaLayout ? [] : (task.data.questions || []);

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

  // Fullwidth layout - Media only (no questions)
  if (isMediaLayout) {
    const embedUrl = task.data.prototypeUrl ? getEmbedUrl(task.data.prototypeUrl) : "";
    const isValidEmbed = embedUrl.includes("embed.figma.com");

    return (
      <div className="h-full flex flex-col bg-background overflow-hidden">
        <div className="flex-1 min-h-0 bg-neutral-50 dark:bg-neutral-800 overflow-hidden flex flex-col">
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
      </div>
    );
  }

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
          <RatingSlider
            value={value as number | undefined}
            onChange={onChange}
            maxRating={question.maxRating || 5}
            error={error}
          />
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
          <DateTimeSelector
            value={(value as string) || ""}
            onChange={onChange}
            error={error}
          />
        )}
      </div>
    </div>
  );
}

// DateTime Selector Component - matches availability page style
interface DateTimeSelectorProps {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

function DateTimeSelector({ value, onChange, error }: DateTimeSelectorProps) {
  const timeOptions = generateTimeOptions();

  // Parse datetime value into date and time parts
  const parseValue = (val: string): { date: string; time: string } => {
    if (!val) return { date: "", time: "" };
    // Handle both "2025-01-22T14:30" and "2025-01-22" formats
    if (val.includes("T")) {
      const [datePart, timePart] = val.split("T");
      return { date: datePart, time: timePart?.slice(0, 5) || "" };
    }
    return { date: val, time: "" };
  };

  const { date, time } = parseValue(value);

  const handleDateChange = (newDate: Date | undefined) => {
    if (!newDate) {
      onChange("");
      return;
    }
    const dateStr = newDate.toISOString().split("T")[0];
    if (time) {
      onChange(`${dateStr}T${time}`);
    } else {
      onChange(dateStr);
    }
  };

  const handleTimeChange = (newTime: string) => {
    if (date) {
      onChange(`${date}T${newTime}`);
    } else {
      // If no date selected yet, use today
      const today = new Date().toISOString().split("T")[0];
      onChange(`${today}T${newTime}`);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <DatePicker
        value={date ? new Date(date) : undefined}
        onChange={handleDateChange}
        placeholder="Select date"
        minDate={new Date()}
        className={cn("flex-1", error && "border-destructive")}
      />
      <Select value={time} onValueChange={handleTimeChange}>
        <SelectTrigger className={cn("w-[130px]", error && "border-destructive")}>
          <SelectValue placeholder="Select time">
            {time ? formatTimeDisplay(time) : "Select time"}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="max-h-[200px]">
          {timeOptions.map((t) => (
            <SelectItem key={t} value={t}>
              {formatTimeDisplay(t)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

// Rating Slider Component with marks and micro-interactions
interface RatingSliderProps {
  value: number | undefined;
  onChange: (value: number) => void;
  maxRating: 5 | 10;
  error?: string;
}

function RatingSlider({ value, onChange, maxRating, error }: RatingSliderProps) {
  const [localValue, setLocalValue] = useState<number>(value || 1);
  const markRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Sync local value with prop
  useEffect(() => {
    if (value !== undefined) {
      setLocalValue(value);
    }
  }, [value]);

  const handleCommit = (newValue: number[]) => {
    const finalValue = newValue[0];
    onChange(finalValue);

    // Animate the selected mark
    const markEl = markRefs.current[finalValue - 1];
    if (markEl) {
      gsap.fromTo(
        markEl,
        { scale: 1.3 },
        { scale: 1, duration: 0.3, ease: "back.out(2)" }
      );
    }
  };

  const handleValueChange = (newValue: number[]) => {
    setLocalValue(newValue[0]);
  };

  const handleMarkClick = (num: number) => {
    setLocalValue(num);
    onChange(num);

    // Animate the clicked mark
    const markEl = markRefs.current[num - 1];
    if (markEl) {
      gsap.fromTo(
        markEl,
        { scale: 0.8 },
        { scale: 1, duration: 0.4, ease: "elastic.out(1, 0.4)" }
      );
    }
  };

  // Calculate thumb position percentage
  const thumbPosition = ((localValue - 1) / (maxRating - 1)) * 100;

  return (
    <div className="space-y-1 py-2">
      {/* Custom slider track with marks */}
      <div className="relative h-10 flex items-center">
        {/* Track background */}
        <div
          className={cn(
            "absolute inset-x-0 h-2 rounded-full bg-neutral-200 dark:bg-neutral-600",
            error && "bg-destructive/20"
          )}
        />

        {/* Track fill - blue */}
        <div
          className="absolute left-0 h-2 rounded-full bg-blue-500 transition-all duration-150 ease-out"
          style={{ width: `${thumbPosition}%` }}
        />

        {/* Marks on track */}
        <div className="absolute inset-x-0 flex justify-between px-[2px]">
          {Array.from({ length: maxRating }, (_, i) => i + 1).map((num) => (
            <div
              key={num}
              className={cn(
                "size-2 rounded-full transition-all duration-150",
                num <= localValue
                  ? "bg-white"
                  : "bg-neutral-400 dark:bg-neutral-500"
              )}
            />
          ))}
        </div>

        {/* Interactive slider overlay */}
        <Slider
          value={[localValue]}
          onValueChange={handleValueChange}
          onValueCommit={handleCommit}
          max={maxRating}
          min={1}
          step={1}
          className={cn(
            "absolute inset-0 cursor-pointer",
            "[&_[data-slot=slider-track]]:bg-transparent [&_[data-slot=slider-track]]:h-10",
            "[&_[data-slot=slider-range]]:bg-transparent",
            "[&_[data-slot=slider-thumb]]:size-5 [&_[data-slot=slider-thumb]]:rounded-full",
            "[&_[data-slot=slider-thumb]]:border-2 [&_[data-slot=slider-thumb]]:border-blue-500",
            "[&_[data-slot=slider-thumb]]:bg-white [&_[data-slot=slider-thumb]]:shadow-md",
            "[&_[data-slot=slider-thumb]]:transition-transform [&_[data-slot=slider-thumb]]:duration-150",
            "[&_[data-slot=slider-thumb]:hover]:scale-110",
            "[&_[data-slot=slider-thumb]:active]:scale-95",
            error && "[&_[data-slot=slider-thumb]]:border-destructive"
          )}
        />
      </div>

      {/* Scale labels */}
      <div className="flex justify-between">
        {Array.from({ length: maxRating }, (_, i) => i + 1).map((num) => (
          <button
            key={num}
            ref={(el) => { markRefs.current[num - 1] = el; }}
            type="button"
            onClick={() => handleMarkClick(num)}
            className={cn(
              "text-sm font-medium transition-all duration-150 cursor-pointer rounded-md px-2 py-1 -mx-1",
              "hover:bg-blue-50 dark:hover:bg-blue-900/20 active:scale-95",
              localValue === num
                ? "text-blue-500"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {num}
          </button>
        ))}
      </div>
    </div>
  );
}
