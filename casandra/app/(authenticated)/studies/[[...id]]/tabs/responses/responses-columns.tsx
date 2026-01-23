"use client";

import Image from "next/image";
import type { ColumnDef } from "@tanstack/react-table";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { Study, StudyResponse } from "@/lib/api";
import type { QuestionInfo } from "./use-responses";

// Format helpers
export const formatDuration = (seconds: number | null) => {
  if (!seconds) return "—";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
};

export const formatDate = (dateStr: string | null) => {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export const formatTime = (dateStr: string | null) => {
  if (!dateStr) return "";
  return new Date(dateStr).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
};

export const getDisplayName = (response: StudyResponse) => {
  if (response.participant?.full_name) return response.participant.full_name;
  if (response.participant?.first_name || response.participant?.last_name) {
    return `${response.participant.first_name || ""} ${response.participant.last_name || ""}`.trim();
  }
  if (response.participant_name) return response.participant_name;
  if (response.participant?.email) return response.participant.email;
  if (response.participant_email) return response.participant_email;
  return "Anonymous";
};

export const getAnswer = (response: StudyResponse, taskId: string, questionId: string) => {
  const taskAnswers = response.answers?.[taskId];
  if (!taskAnswers) return null;
  const answer = taskAnswers[questionId];
  if (!answer) return null;

  const { value, type } = answer;
  if (type === "rating") return String(value);
  if (type === "choice" && Array.isArray(value)) return value.join(", ");
  return String(value);
};

// Status configuration
const STATUS_CONFIG = {
  completed: {
    bg: "bg-[#d1fae5] dark:bg-emerald-900/40",
    text: "text-[#065f46] dark:text-emerald-300",
    label: "Complete",
  },
  in_progress: {
    bg: "bg-[#fef3c7] dark:bg-amber-900/40",
    text: "text-[#92400e] dark:text-amber-300",
    label: "In Progress",
  },
  abandoned: {
    bg: "bg-[#fee2e2] dark:bg-red-900/40",
    text: "text-[#991b1b] dark:text-red-300",
    label: "Abandoned",
  },
};

// Reward status configuration
const REWARD_STATUS_CONFIG = {
  none: {
    bg: "bg-muted",
    text: "text-muted-foreground",
    label: "No Reward",
  },
  locked: {
    bg: "bg-[#fef3c7] dark:bg-amber-900/40",
    text: "text-[#92400e] dark:text-amber-300",
    label: "Pending",
  },
  unlocked: {
    bg: "bg-[#dbeafe] dark:bg-blue-900/40",
    text: "text-[#1e40af] dark:text-blue-300",
    label: "Approved",
  },
  redeemed: {
    bg: "bg-[#f3e8ff] dark:bg-purple-900/40",
    text: "text-[#6b21a8] dark:text-purple-300",
    label: "Redeemed",
  },
  processing: {
    bg: "bg-[#fce7f3] dark:bg-pink-900/40",
    text: "text-[#9d174d] dark:text-pink-300",
    label: "Processing",
  },
  completed: {
    bg: "bg-[#d1fae5] dark:bg-emerald-900/40",
    text: "text-[#065f46] dark:text-emerald-300",
    label: "Paid",
  },
};

// Answer color palette
const ANSWER_COLORS = [
  { bg: "bg-[#dbeafe] dark:bg-blue-900/40", text: "text-[#1e40af] dark:text-blue-300" },
  { bg: "bg-[#f3e8ff] dark:bg-purple-900/40", text: "text-[#6b21a8] dark:text-purple-300" },
  { bg: "bg-[#fce7f3] dark:bg-pink-900/40", text: "text-[#9d174d] dark:text-pink-300" },
  { bg: "bg-[#ccfbf1] dark:bg-teal-900/40", text: "text-[#115e59] dark:text-teal-300" },
  { bg: "bg-[#fef3c7] dark:bg-amber-900/40", text: "text-[#92400e] dark:text-amber-300" },
];

export function createResponseColumns(
  study: Study,
  questions: QuestionInfo[],
  onPlayRecording?: (response: StudyResponse, type: "session" | "screen") => void
): ColumnDef<StudyResponse>[] {
  const baseColumns: ColumnDef<StudyResponse>[] = [
    // Row number column with checkbox
    {
      id: "rowNumber",
      size: 48,
      minSize: 48,
      maxSize: 48,
      enableResizing: false,
      header: ({ table }) => (
        <div className="flex items-center justify-center w-full">
          <Checkbox
            checked={
              table.getIsAllPageRowsSelected() ||
              (table.getIsSomePageRowsSelected() && "indeterminate")
            }
            onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
            aria-label="Select all"
            className="cursor-pointer transition-transform duration-150 active:scale-95"
          />
        </div>
      ),
      cell: ({ row }) => {
        const rowIndex = row.index + 1;
        const isSelected = row.getIsSelected();
        return (
          <div className="flex items-center justify-center relative">
            <span
              className={cn(
                "text-xs text-muted-foreground/50 tabular-nums transition-opacity duration-150",
                "group-hover:opacity-0",
                isSelected && "opacity-0"
              )}
            >
              {rowIndex}
            </span>
            <Checkbox
              checked={isSelected}
              onCheckedChange={(value) => row.toggleSelected(!!value)}
              aria-label="Select row"
              className={cn(
                "cursor-pointer absolute transition-all duration-150 active:scale-95",
                isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
              )}
            />
          </div>
        );
      },
    },
    // Participant column
    {
      id: "participant",
      accessorFn: (row) => getDisplayName(row),
      header: "Name",
      size: 220,
      minSize: 150,
      cell: ({ row }) => (
        <span className="text-[13px] text-foreground font-normal truncate">
          {getDisplayName(row.original)}
        </span>
      ),
    },
    // Status column
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      size: 110,
      minSize: 90,
      cell: ({ row }) => {
        const status = row.original.status;
        const config = STATUS_CONFIG[status as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.abandoned;
        return (
          <span
            className={cn(
              "inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium",
              config.bg,
              config.text
            )}
          >
            {config.label}
          </span>
        );
      },
    },
    // Reward status column - only show if study has rewards
    ...(study.reward_amount && study.reward_amount > 0
      ? [
          {
            id: "reward_status",
            accessorKey: "reward_status",
            header: "Reward",
            size: 100,
            minSize: 80,
            cell: ({ row }: { row: { original: StudyResponse } }) => {
              const rewardStatus = row.original.reward_status || "none";
              const config = REWARD_STATUS_CONFIG[rewardStatus as keyof typeof REWARD_STATUS_CONFIG] || REWARD_STATUS_CONFIG.none;
              const amount = row.original.reward_amount;
              const currency = row.original.reward_currency || study.reward_currency || "USD";

              if (rewardStatus === "none" || !amount) {
                return <span className="text-muted-foreground/40">—</span>;
              }

              return (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span
                      className={cn(
                        "inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium cursor-default",
                        config.bg,
                        config.text
                      )}
                    >
                      {config.label}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{currency} {amount.toFixed(2)}</p>
                  </TooltipContent>
                </Tooltip>
              );
            },
          } as ColumnDef<StudyResponse>,
        ]
      : []),
    // Duration column
    {
      id: "duration",
      accessorKey: "time_spent",
      header: "Duration",
      size: 90,
      minSize: 80,
      cell: ({ row }) => (
        <span className="text-[13px] text-foreground/70 tabular-nums">
          {formatDuration(row.original.time_spent)}
        </span>
      ),
    },
    // Date column
    {
      id: "completed_at",
      accessorKey: "completed_at",
      header: "Completed",
      size: 200,
      minSize: 180,
      cell: ({ row }) => {
        const date = row.original.completed_at || row.original.created_at;
        return (
          <span className="text-[13px] text-foreground/70 whitespace-nowrap">
            {formatDate(date)} · {formatTime(date)}
          </span>
        );
      },
    },
  ];

  // Add recording column if study has recording enabled
  if (study.recording_type && study.recording_type !== "none") {
    baseColumns.push({
      id: "recording",
      header: "Recording",
      size: 100,
      minSize: 80,
      cell: ({ row }) => {
        const hasSessionRecordingInline = row.original.session_recording && Array.isArray(row.original.session_recording) && row.original.session_recording.length > 0;
        const hasSessionRecordingUrl = !!row.original.session_recording_url;
        const hasSessionRecording = hasSessionRecordingInline || hasSessionRecordingUrl;
        const hasScreenRecording = !!row.original.screen_recording_url;

        if (!hasSessionRecording && !hasScreenRecording) {
          return <span className="text-muted-foreground/40">—</span>;
        }

        const recordingType = hasScreenRecording ? "screen" : "session";

        return (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="cursor-pointer hover:opacity-80 transition-opacity"
                onClick={(e) => {
                  e.stopPropagation();
                  onPlayRecording?.(row.original, recordingType);
                }}
              >
                <Image
                  src="/play_button.svg"
                  alt="Play recording"
                  width={16}
                  height={16}
                />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Play {recordingType === "screen" ? "screen" : "session"} recording</p>
            </TooltipContent>
          </Tooltip>
        );
      },
    });
  }

  // Add interview availability column if enabled
  if (study.ask_for_availability) {
    baseColumns.push({
      id: "interview_availability",
      accessorKey: "interview_interested",
      header: "Availability for Interview",
      size: 200,
      minSize: 150,
      cell: ({ row }) => {
        const interested = row.original.interview_interested;
        const availability = row.original.interview_availability;

        if (interested === null || interested === undefined) {
          return <span className="text-muted-foreground/40">—</span>;
        }

        if (!interested) {
          return (
            <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium bg-muted text-muted-foreground">
              No
            </span>
          );
        }

        if (!availability || availability.length === 0) {
          return (
            <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium bg-[#dbeafe] dark:bg-blue-900/40 text-[#1e40af] dark:text-blue-300">
              Yes
            </span>
          );
        }

        return (
          <div className="flex flex-wrap gap-1">
            {availability.slice(0, 3).map((slot, idx) => (
              <span
                key={idx}
                className="inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium bg-[#dbeafe] dark:bg-blue-900/40 text-[#1e40af] dark:text-blue-300"
              >
                {new Date(slot.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                {slot.time && ` ${slot.time}`}
              </span>
            ))}
            {availability.length > 3 && (
              <span className="text-[11px] text-muted-foreground">+{availability.length - 3}</span>
            )}
          </div>
        );
      },
    });
  }

  // Add question columns
  const questionColumns: ColumnDef<StudyResponse>[] = questions.map((q, qIndex) => ({
    id: `q_${q.questionId}`,
    accessorFn: (row) => getAnswer(row, q.taskId, q.questionId),
    header: () => (
      <div className="min-w-0">
        <p className="text-[10px] text-muted-foreground/60 truncate uppercase tracking-wider">
          {q.taskLabel}
        </p>
        <p className="font-medium truncate text-xs text-muted-foreground">{q.questionText}</p>
      </div>
    ),
    size: 180,
    minSize: 120,
    cell: ({ row }) => {
      const answer = getAnswer(row.original, q.taskId, q.questionId);
      if (!answer) return <span className="text-muted-foreground/40">—</span>;

      if (q.questionType === "rating") {
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium bg-[#fef3c7] dark:bg-amber-900/40 text-[#92400e] dark:text-amber-300">
            {answer}
          </span>
        );
      }

      if (q.questionType === "choice") {
        const colorIndex = qIndex % ANSWER_COLORS.length;
        const color = ANSWER_COLORS[colorIndex];
        return (
          <span
            className={cn(
              "inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium",
              color.bg,
              color.text
            )}
          >
            {answer}
          </span>
        );
      }

      return (
        <p className="text-[13px] text-foreground/70 truncate" title={answer}>
          {answer}
        </p>
      );
    },
  }));

  return [...baseColumns, ...questionColumns];
}
