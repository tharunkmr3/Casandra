"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon, Delete02Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { InterviewAvailability } from "@/lib/api";

interface AvailabilitySlideProps {
  interviewInterested: boolean | null;
  interviewAvailability: InterviewAvailability[];
  onInterestChange: (value: boolean | null) => void;
  onAvailabilityChange: (value: InterviewAvailability[]) => void;
}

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

export function AvailabilitySlide({
  interviewInterested,
  interviewAvailability,
  onInterestChange,
  onAvailabilityChange,
}: AvailabilitySlideProps) {
  const timeOptions = generateTimeOptions();

  const addAvailabilitySlot = () => {
    onAvailabilityChange([...interviewAvailability, { date: "", time: "" }]);
  };

  const removeAvailabilitySlot = (index: number) => {
    if (interviewAvailability.length > 1) {
      onAvailabilityChange(interviewAvailability.filter((_, i) => i !== index));
    }
  };

  const updateAvailabilitySlot = (index: number, field: "date" | "time", value: string) => {
    const updated = [...interviewAvailability];
    updated[index] = { ...updated[index], [field]: value };
    onAvailabilityChange(updated);
  };

  return (
    <div className="h-full flex flex-col bg-background overflow-hidden">
      <div className="flex-1 flex flex-row min-h-0">
        {/* Left Panel - Background image */}
        <div
          className="w-[60%] bg-neutral-200 dark:bg-neutral-700"
          style={{
            backgroundImage: 'url(/bg_empty_state.svg)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />

        {/* Right Panel - Content */}
        <div className="w-[40%] bg-neutral-100 dark:bg-neutral-800 border-l border-border overflow-y-auto flex items-center justify-center">
          <div className="w-full max-w-md p-8 lg:p-12 space-y-6 text-left">
            {/* Header */}
            <div className="space-y-3">
              <p className="text-sm font-medium text-foreground/70">One last thing!</p>
              <h1 className="text-2xl font-semibold text-foreground">
                Will you be interested in participating in an interview if needed?
              </h1>
            </div>

            {/* Yes/No Selection */}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => onInterestChange(true)}
                className={cn(
                  "px-6 py-3 rounded-lg text-sm font-medium transition-all cursor-pointer",
                  interviewInterested === true
                    ? "bg-primary text-primary-foreground"
                    : "bg-primary/10 text-primary hover:bg-primary/20"
                )}
              >
                Yes, I&apos;m interested
              </button>
              <button
                type="button"
                onClick={() => onInterestChange(false)}
                className={cn(
                  "px-6 py-3 rounded-lg text-sm font-medium transition-all cursor-pointer",
                  interviewInterested === false
                    ? "bg-neutral-300 dark:bg-neutral-600 text-foreground"
                    : "bg-neutral-200 dark:bg-neutral-700 text-muted-foreground hover:bg-neutral-300 dark:hover:bg-neutral-600 hover:text-foreground"
                )}
              >
                No, thanks
              </button>
            </div>

            {/* Availability Slots */}
            {interviewInterested === true && (
              <div className="space-y-4 pt-4 border-t-[0.5px] border-border">
                <p className="text-sm font-medium text-foreground/70">
                  Please provide your available time slots for an interview
                </p>

                <div className="space-y-3">
                  {interviewAvailability.map((slot, index) => (
                    <div key={index} className="flex items-center gap-2 placeholder:text-neutral-400">
                      <DatePicker
                        value={slot.date ? new Date(slot.date) : undefined}
                        onChange={(date) => updateAvailabilitySlot(index, "date", date ? date.toISOString().split("T")[0] : "")}
                        placeholder="Select date"
                        minDate={new Date()}
                        className="flex-1"
                      />
                      <Select
                        value={slot.time}
                        onValueChange={(value) => updateAvailabilitySlot(index, "time", value)}
                      >
                        <SelectTrigger className="w-[130px]">
                          <SelectValue placeholder="Select time">
                            {slot.time ? formatTimeDisplay(slot.time) : "Select time"}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent className="max-h-[200px]">
                          {timeOptions.map((time) => (
                            <SelectItem key={time} value={time}>
                              {formatTimeDisplay(time)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {interviewAvailability.length > 1 && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeAvailabilitySlot(index)}
                          className="shrink-0 size-9 h-4 cursor-pointer text-neutral-400 hover:text-destructive"
                        >
                          <HugeiconsIcon icon={Delete02Icon} size={16} />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={addAvailabilitySlot}
                  className="w-full cursor-pointer h-8 hover:bg-neutral-200 dark:hover:bg-neutral-700"
                >
                  <HugeiconsIcon icon={Add01Icon} size={14} />
                  Add another availability
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
