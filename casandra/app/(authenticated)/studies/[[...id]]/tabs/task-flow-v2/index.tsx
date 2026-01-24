"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, Alert02Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { type Study } from "@/lib/api";
import { useFocusModeSafe } from "@/lib/focus-mode-context";
import { SHORTCUTS, getShortcutText } from "@/lib/keyboard-shortcuts";
import { hasClipboardMedia, getClipboardMedia, showEmptyClipboardToast } from "@/lib/task-flow-clipboard";
import type { MediaItem } from "./types";
import { AddStepDivider } from "./add-step-divider";
import { IntroSlide } from "./intro-slide";
import { TaskSlide } from "./task-slide";
import { useTaskFlow, useKeyboardNavigation } from "./hooks";
import { TaskFlowLoading } from "./components/task-flow-loading";
import { TaskFlowContextMenu } from "./components/task-flow-context-menu";
import { BottomNavigation } from "./components/bottom-navigation";

interface TaskFlowV2TabProps {
  study: Study;
  onUpdate: () => void;
}

export function TaskFlowV2Tab({ study, onUpdate }: TaskFlowV2TabProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const slidesRef = useRef<Record<number, HTMLDivElement>>({});

  // Context menu coordination
  const [mediaMenuKey, setMediaMenuKey] = useState(0);

  const handleMainContextMenuOpen = useCallback(() => {
    setMediaMenuKey(prev => prev + 1);
  }, []);

  // Check if a text input is currently focused (for native context menu support)
  const isTextInputFocused = useCallback(() => {
    const activeElement = document.activeElement;
    if (!activeElement) return false;

    const tagName = activeElement.tagName.toLowerCase();
    const isContentEditable = activeElement.getAttribute("contenteditable") === "true";

    return tagName === "input" || tagName === "textarea" || isContentEditable;
  }, []);

  // Focus mode
  const focusMode = useFocusModeSafe();
  const isFocusMode = focusMode?.isFocusMode ?? false;

  // Task flow state and operations
  const {
    tasks,
    isLoading,
    activeStep,
    emblaRef,
    canScrollPrev,
    canScrollNext,
    goToPrevious,
    goToNext,
    scrollTo,
    getCurrentTask,
    moveTask,
    addStep,
    duplicateTask,
    softDeleteTask,
    updateTask,
  } = useTaskFlow(study, onUpdate);

  // Keyboard navigation
  useKeyboardNavigation({
    goToPrevious,
    goToNext,
    getCurrentTask,
    moveTask,
    softDeleteTask,
    duplicateTask,
    tasks,
  });

  // Animate slides on load
  useEffect(() => {
    if (!isLoading) {
      const slideElements = Object.values(slidesRef.current).filter(Boolean);
      if (slideElements.length > 0) {
        gsap.fromTo(
          slideElements,
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.4, stagger: 0.08, ease: "power2.out" }
        );
      }
    }
  }, [isLoading, tasks.length]);

  // Upload media to current slide - triggers file input
  const handleUploadMedia = useCallback(() => {
    const currentTask = getCurrentTask();
    if (!currentTask) {
      toast.error("Select a task slide to upload media");
      return;
    }

    // Find the file input in the current task slide and click it
    const taskIndex = tasks.findIndex(t => t.id === currentTask.id);
    if (taskIndex >= 0) {
      const slideElement = slidesRef.current[taskIndex + 1];
      if (slideElement) {
        const fileInput = slideElement.querySelector('input[type="file"]') as HTMLInputElement;
        if (fileInput) {
          fileInput.click();
        }
      }
    }
  }, [getCurrentTask, tasks]);

  // Paste media to current slide
  const handlePasteMedia = useCallback(() => {
    const currentTask = getCurrentTask();
    if (!currentTask) {
      toast.error("Select a task slide to paste media");
      return;
    }

    if (!hasClipboardMedia()) {
      showEmptyClipboardToast();
      return;
    }

    const clipboardItems = getClipboardMedia();
    if (!clipboardItems || clipboardItems.length === 0) {
      showEmptyClipboardToast();
      return;
    }

    const existingMedia = currentTask.data.mediaItems || [];
    const newMedia = clipboardItems as MediaItem[];
    const updatedMedia = [...existingMedia, ...newMedia];

    updateTask(currentTask.id, { mediaItems: updatedMedia });
    toast.success(`Pasted ${newMedia.length} item${newMedia.length > 1 ? "s" : ""}`);
  }, [getCurrentTask, updateTask]);

  // Exit focus mode
  const handleExitFocusMode = useCallback(() => {
    focusMode?.setFocusMode(false);
  }, [focusMode]);

  // Current task for context menu
  const currentTask = getCurrentTask();
  const currentTaskIndex = currentTask ? tasks.findIndex(t => t.id === currentTask.id) : -1;
  const canMoveCurrentLeft = currentTaskIndex > 0;
  const canMoveCurrentRight = currentTaskIndex >= 0 && currentTaskIndex < tasks.length - 1;

  if (isLoading) {
    return <TaskFlowLoading />;
  }

  // Empty state
  if (tasks.length === 0) {
    return (
      <div ref={containerRef} className="absolute inset-0 flex flex-col overflow-hidden bg-black">
        {isFocusMode && (
          <div className="absolute top-4 right-4 z-50">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExitFocusMode}
                    className="bg-neutral-900/80 border-neutral-700 hover:bg-neutral-800 text-white cursor-pointer"
                  >
                    <HugeiconsIcon icon={Cancel01Icon} size={16} className="mr-1.5" />
                    Exit Focus Mode
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <span>Exit focus mode</span>
                  <span className="ml-2 text-muted-foreground">{getShortcutText(SHORTCUTS.FOCUS_MODE)}</span>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        )}

        <div className={`flex-1 overflow-hidden py-12 ${isFocusMode ? 'flex items-center justify-center' : ''}`}>
          <div className={`flex h-full justify-center px-6 ${isFocusMode ? 'max-h-[85vh]' : ''}`}>
            <div className="relative flex-[0_0_95%] max-w-[95%] h-full">
              <div className="h-full">
                <IntroSlide
                  study={study}
                  totalTasks={0}
                  onUpdate={onUpdate}
                  canScrollPrev={false}
                  canScrollNext={false}
                />
              </div>
              <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 z-20">
                <AddStepDivider position={0} onAddStep={addStep} orientation="vertical" />
              </div>
            </div>
          </div>
        </div>

        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 px-4 py-2 rounded-full bg-neutral-900/70 backdrop-blur-md border-[0.5px] border-white/10 shadow-lg">
          <div className="flex items-center gap-2.5">
            <div className="size-2.5 rounded-full bg-white" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          ref={containerRef}
          className="absolute inset-0 flex flex-col overflow-hidden bg-neutral-700"
          onContextMenu={handleMainContextMenuOpen}
        >
          {isFocusMode && (
            <div className="absolute top-4 right-4 z-50">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleExitFocusMode}
                      className="bg-neutral-900/80 border-neutral-700 hover:bg-neutral-800 text-white cursor-pointer"
                    >
                      <HugeiconsIcon icon={Cancel01Icon} size={16} className="mr-1.5" />
                      Exit Focus Mode
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <span>Exit focus mode</span>
                    <span className="ml-2 text-muted-foreground">{getShortcutText(SHORTCUTS.FOCUS_MODE)}</span>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          )}

          {/* Warning bar when study has responses */}
          {study.total_responses > 0 && (
            <div className="w-full px-4 py-2.5 bg-orange-500/10 border-b border-orange-500/20 flex items-center gap-2">
              <HugeiconsIcon icon={Alert02Icon} size={16} className="text-orange-600 dark:text-orange-400 shrink-0" />
              <p className="text-xs text-orange-700 dark:text-orange-300">
                This study has collected responses. Editing questions or answer types may result in data loss or inconsistencies.
              </p>
            </div>
          )}

          {/* Embla Carousel Container */}
          <div className="flex-1 overflow-hidden py-12 w-full" ref={emblaRef}>
            <div className={`flex h-full w-full pl-[2.5%] ${isFocusMode ? 'max-h-[85vh] mx-auto' : ''}`}>
              {/* Intro Slide */}
              <div
                className={`relative flex-[0_0_95%] min-w-0 px-3 ${activeStep !== 0 ? 'cursor-pointer' : ''}`}
                onClick={() => activeStep !== 0 && scrollTo(0)}
                onContextMenu={(e) => {
                  // Stop propagation so IntroSlide's context menu is used, not the global one
                  if (activeStep === 0) {
                    e.stopPropagation();
                  }
                }}
              >
                <div
                  ref={(el) => { if (el) slidesRef.current[0] = el; }}
                  className={`h-full transition-opacity duration-300 shadow-md rounded-lg ${activeStep !== 0 ? 'opacity-40' : 'opacity-100'}`}
                >
                  <IntroSlide
                    study={study}
                    totalTasks={tasks.length}
                    onUpdate={onUpdate}
                    canScrollPrev={canScrollPrev}
                    canScrollNext={canScrollNext}
                    onPrevious={goToPrevious}
                    onNext={goToNext}
                  />
                </div>
                <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 z-20">
                  <AddStepDivider position={0} onAddStep={addStep} orientation="vertical" />
                </div>
              </div>

              {/* Task Slides */}
              <AnimatePresence mode="popLayout">
                {tasks.map((task, index) => (
                  <motion.div
                    key={task.id}
                    layout
                    initial={{ opacity: 0, scale: 0.9, x: 50 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.9, x: -50 }}
                    transition={{
                      layout: { type: "spring", stiffness: 300, damping: 30 },
                      opacity: { duration: 0.2 },
                      scale: { duration: 0.2 },
                    }}
                    className={`relative flex-[0_0_95%] min-w-0 px-3 ${activeStep !== index + 1 ? 'cursor-pointer' : ''}`}
                    onClick={() => activeStep !== index + 1 && scrollTo(index + 1)}
                    onContextMenu={(e) => {
                      // Allow native browser context menu when a text input is focused
                      if (isTextInputFocused()) {
                        e.stopPropagation();
                      }
                    }}
                  >
                    <div
                      ref={(el) => { if (el) slidesRef.current[index + 1] = el; }}
                      className={`h-full transition-opacity duration-300 shadow-md rounded-lg ${activeStep !== index + 1 ? 'opacity-40' : 'opacity-100'}`}
                    >
                      <TaskSlide
                        task={task}
                        studyId={study.id}
                        onDelete={() => softDeleteTask(task.id)}
                        onDuplicate={() => duplicateTask(task.id)}
                        onUpdateTask={(updates) => updateTask(task.id, updates)}
                        onMoveLeft={index > 0 ? () => moveTask(task.id, "left") : undefined}
                        onMoveRight={index < tasks.length - 1 ? () => moveTask(task.id, "right") : undefined}
                        canMoveLeft={index > 0}
                        canMoveRight={index < tasks.length - 1}
                        showEditor={true}
                        isActive={activeStep === index + 1}
                        onMediaContextMenuOpen={() => {}}
                        closeMediaContextMenu={mediaMenuKey}
                        onMediaContextMenuClosed={() => {}}
                      />
                    </div>
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 z-20">
                      <AddStepDivider position={index + 1} onAddStep={addStep} orientation="vertical" />
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* Spacer */}
              <div className="flex-[0_0_2.5%] min-w-0" />
            </div>
          </div>

          <BottomNavigation
            tasks={tasks}
            activeStep={activeStep}
            canScrollPrev={canScrollPrev}
            canScrollNext={canScrollNext}
            onPrevious={goToPrevious}
            onNext={goToNext}
            onScrollTo={scrollTo}
          />
        </div>
      </ContextMenuTrigger>

      <TaskFlowContextMenu
        currentTask={currentTask}
        canScrollPrev={canScrollPrev}
        canScrollNext={canScrollNext}
        canMoveLeft={canMoveCurrentLeft}
        canMoveRight={canMoveCurrentRight}
        isFocusMode={isFocusMode}
        activeStep={activeStep}
        onPrevious={goToPrevious}
        onNext={goToNext}
        onMoveLeft={() => currentTask && moveTask(currentTask.id, "left")}
        onMoveRight={() => currentTask && moveTask(currentTask.id, "right")}
        onDuplicate={() => currentTask && duplicateTask(currentTask.id)}
        onDelete={() => currentTask && softDeleteTask(currentTask.id)}
        onUploadMedia={handleUploadMedia}
        onPasteMedia={handlePasteMedia}
        onToggleFocusMode={() => focusMode?.toggleFocusMode()}
      />
    </ContextMenu>
  );
}
