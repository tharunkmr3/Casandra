"use client";

import { useEffect } from "react";
import { SHORTCUTS, matchesShortcut } from "@/lib/keyboard-shortcuts";
import { undo, redo } from "@/lib/task-flow-history";
import type { TaskFlowNode } from "../types";

interface UseKeyboardNavigationProps {
  goToPrevious: () => void;
  goToNext: () => void;
  getCurrentTask: () => TaskFlowNode | null;
  moveTask: (taskId: string, direction: "left" | "right") => void;
  softDeleteTask: (taskId: string) => void;
  duplicateTask: (taskId: string) => void;
  tasks: TaskFlowNode[];
}

export function useKeyboardNavigation({
  goToPrevious,
  goToNext,
  getCurrentTask,
  moveTask,
  softDeleteTask,
  duplicateTask,
  tasks,
}: UseKeyboardNavigationProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't handle shortcuts when typing in inputs
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) {
        return;
      }

      // Undo (Cmd+Z)
      if (matchesShortcut(e, SHORTCUTS.HISTORY.UNDO)) {
        e.preventDefault();
        undo();
        return;
      }

      // Redo (Cmd+Shift+Z)
      if (matchesShortcut(e, SHORTCUTS.HISTORY.REDO)) {
        e.preventDefault();
        redo();
        return;
      }

      // Slide move shortcuts (Ctrl+Shift+Arrow)
      if (matchesShortcut(e, SHORTCUTS.SLIDE.MOVE_LEFT)) {
        e.preventDefault();
        const currentTask = getCurrentTask();
        if (currentTask) {
          const currentIndex = tasks.findIndex(t => t.id === currentTask.id);
          if (currentIndex > 0) {
            moveTask(currentTask.id, "left");
          }
        }
        return;
      }

      if (matchesShortcut(e, SHORTCUTS.SLIDE.MOVE_RIGHT)) {
        e.preventDefault();
        const currentTask = getCurrentTask();
        if (currentTask) {
          const currentIndex = tasks.findIndex(t => t.id === currentTask.id);
          if (currentIndex < tasks.length - 1) {
            moveTask(currentTask.id, "right");
          }
        }
        return;
      }

      // Delete shortcut (Shift + Backspace)
      if (matchesShortcut(e, SHORTCUTS.SLIDE.DELETE)) {
        e.preventDefault();
        const currentTask = getCurrentTask();
        if (currentTask) {
          softDeleteTask(currentTask.id);
        }
        return;
      }

      // Duplicate shortcut (Cmd+D)
      if (matchesShortcut(e, SHORTCUTS.SLIDE.DUPLICATE)) {
        e.preventDefault();
        const currentTask = getCurrentTask();
        if (currentTask) {
          duplicateTask(currentTask.id);
        }
        return;
      }

      // Navigation shortcuts (plain arrows - no modifiers)
      if (e.key === "ArrowLeft" && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        goToPrevious();
        return;
      }

      if (e.key === "ArrowRight" && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        goToNext();
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [goToPrevious, goToNext, getCurrentTask, moveTask, tasks, softDeleteTask, duplicateTask]);
}
