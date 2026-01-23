"use client";

import { cn } from "@/lib/utils";
import type { IntroLayout } from "../hooks";
import { useAutoResize } from "../hooks";

interface ContentPanelProps {
  introLayout: IntroLayout;
  totalTasks: number;
  welcomeMessage: string;
  instructions: string;
  isEditingWelcome: boolean;
  isEditingInstructions: boolean;
  isSaving: boolean;
  welcomeTextareaRef: React.RefObject<HTMLTextAreaElement | null>;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onWelcomeChange: (value: string) => void;
  onInstructionsChange: (value: string) => void;
  onWelcomeKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onInstructionsKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onSaveWelcome: () => void;
  onSaveInstructions: () => void;
  onStartEditWelcome: () => void;
  onStartEditInstructions: () => void;
}

export function ContentPanel({
  introLayout,
  totalTasks,
  welcomeMessage,
  instructions,
  isEditingWelcome,
  isEditingInstructions,
  isSaving,
  welcomeTextareaRef,
  textareaRef,
  onWelcomeChange,
  onInstructionsChange,
  onWelcomeKeyDown,
  onInstructionsKeyDown,
  onSaveWelcome,
  onSaveInstructions,
  onStartEditWelcome,
  onStartEditInstructions,
}: ContentPanelProps) {
  // Auto-resize for welcome textarea (max ~4 rows at 32px line height = ~128px)
  useAutoResize(welcomeTextareaRef, welcomeMessage, 40, 128);

  // Auto-resize for instructions textarea
  useAutoResize(textareaRef, instructions, 100, 200);

  return (
    <div
      className={cn(
        "flex items-center justify-center p-12 bg-neutral-100 dark:bg-neutral-800",
        introLayout === "split" ? "w-[40%]" : "w-full"
      )}
    >
      <div className="w-full max-w-md space-y-4 px-4">
        {/* Welcome Message - Editable */}
        <div className="text-left">
          {isEditingWelcome ? (
            <textarea
              ref={welcomeTextareaRef}
              value={welcomeMessage}
              onChange={(e) => onWelcomeChange(e.target.value)}
              onKeyDown={onWelcomeKeyDown}
              onBlur={onSaveWelcome}
              placeholder="Enter message for your participants"
              className="text-2xl font-semibold w-full bg-transparent border-2 border-border rounded-md focus:border-foreground/50 focus:outline-none py-2 px-2 transition-colors resize-none leading-8"
              style={{ minHeight: "40px" }}
              disabled={isSaving}
            />
          ) : (
            <h1
              onClick={onStartEditWelcome}
              className="text-2xl font-semibold text-foreground cursor-pointer px-2 py-1 -ml-2 rounded-md transition-colors duration-200 hover:bg-neutral-200 dark:hover:bg-neutral-700 whitespace-pre-wrap"
            >
              {welcomeMessage || "Enter message for your participants"}
            </h1>
          )}
        </div>

        {/* Instructions - Editable */}
        <div className="space-y-2">
          {isEditingInstructions ? (
            <div className="space-y-2">
              <textarea
                ref={textareaRef}
                value={instructions}
                onChange={(e) => onInstructionsChange(e.target.value)}
                onKeyDown={onInstructionsKeyDown}
                onBlur={onSaveInstructions}
                placeholder="Add instructions for participants..."
                className="w-full resize-none text-sm text-foreground/90 leading-relaxed bg-transparent focus:outline-none border-border border-2 rounded-md px-2 py-1 transition-colors overflow-hidden"
                style={{ minHeight: "100px" }}
                disabled={isSaving}
              />
              <p className="text-xs text-muted-foreground text-left">
                Press Escape to cancel • Click outside to save
              </p>
            </div>
          ) : instructions ? (
            <p
              onClick={onStartEditInstructions}
              className="text-sm text-foreground/90 whitespace-pre-wrap leading-relaxed text-left cursor-pointer px-2 py-1 -ml-2 rounded-md transition-colors duration-200 hover:bg-neutral-200 dark:hover:bg-neutral-700"
            >
              {instructions}
            </p>
          ) : (
            <p
              onClick={onStartEditInstructions}
              className="text-sm text-muted-foreground cursor-pointer px-2 py-1 -ml-2 rounded-md transition-colors duration-200 hover:bg-neutral-200 dark:hover:bg-neutral-700"
            >
              Click to add instructions for participants
            </p>
          )}
        </div>

        {/* Study Stats */}
        <div className="flex justify-start gap-4 text-sm w-full">
          <div className="text-left">
            <span className="text-muted-foreground font-medium">Tasks</span>{" "}
            <span className="font-medium text-foreground ml-1">{totalTasks}</span>
          </div>
          <div className="text-left">
            <span className="text-muted-foreground font-medium">Est. time</span>{" "}
            <span className="font-medium text-foreground ml-1">
              {Math.max(totalTasks * 2, 5)} min
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
