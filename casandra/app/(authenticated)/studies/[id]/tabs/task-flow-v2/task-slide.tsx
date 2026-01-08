"use client";

import { useState, useEffect, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  InformationCircleIcon,
  Delete02Icon,
} from "@hugeicons/core-free-icons";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { TaskFlowNode } from "./types";
import { MediaViewer } from "./media-viewer";
import { PrototypeViewer } from "./prototype-viewer";
import { QuestionPreview } from "./question-preview";
import { TaskSlideEditor } from "./task-slide-editor";

interface TaskSlideProps {
  task: TaskFlowNode;
  index: number;
  totalTasks: number;
  studyId: string;
  isEditing?: boolean;
  onUpdateLabel?: (label: string) => void;
  onFinishEditing?: () => void;
  onDelete?: () => void;
  onUpdateTask?: (updates: Partial<TaskFlowNode["data"]>) => void;
  showEditor?: boolean;
  onStartEditing?: () => void;
}

export function TaskSlide({ 
  task, 
  index, 
  totalTasks, 
  studyId,
  isEditing, 
  onUpdateLabel, 
  onFinishEditing, 
  onDelete,
  onUpdateTask,
  showEditor = true,
  onStartEditing
}: TaskSlideProps) {
  const [isEditingLocal, setIsEditingLocal] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  
  // Use task label directly when not editing, local state when editing
  const taskLabel = task.data.label || "Untitled Task";
  const [localEditValue, setLocalEditValue] = useState(taskLabel);
  
  // The displayed/edited value: use local state when editing, otherwise use prop
  const editValue = isEditingLocal ? localEditValue : taskLabel;
  
  // Wrapper to update local state
  const setEditValue = (value: string) => {
    setLocalEditValue(value);
  };
  
  // Combined editing state (external or local)
  const isCurrentlyEditing = isEditing || isEditingLocal;
  
  const hasMedia = task.data.type === "media" && (task.data.mediaItems?.length || 0) > 0;
  const hasPrototype = task.data.type === "prototype" && task.data.prototypeUrl;
  const hasContent = hasMedia || hasPrototype;
  const questions = task.data.questions || [];
  
  // Focus and select input when editing starts
  useEffect(() => {
    if (isCurrentlyEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isCurrentlyEditing]);
  
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      onUpdateLabel?.(editValue);
      setIsEditingLocal(false);
      onFinishEditing?.();
    } else if (e.key === "Escape") {
      setEditValue(task.data.label || "Untitled Task");
      setIsEditingLocal(false);
      onFinishEditing?.();
    }
  };
  
  const handleBlur = () => {
    onUpdateLabel?.(editValue);
    setIsEditingLocal(false);
    onFinishEditing?.();
  };
  
  const handleDoubleClick = () => {
    setLocalEditValue(taskLabel); // Sync local state with current prop before editing
    setIsEditingLocal(true);
    onStartEditing?.();
  };

  // Render editor view
  if (showEditor) {
    return (
      <div className="aspect-video border-b border-border rounded-md overflow-hidden flex flex-col group/slide">
        {/* Slide Header */}
        <div className="py-1 flex items-center justify-between bg-background/50 shrink-0">
          <div className="flex items-center gap-1">
            <div>
              {isCurrentlyEditing ? (
                <input
                  ref={inputRef}
                  type="text"
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onBlur={handleBlur}
                  className="font-semibold text-[12px] text-blue-500 bg-transparent border-none outline-none"
                  placeholder="Enter task name..."
                />
              ) : (
                <h3 
                  className="font-semibold text-[12px] text-foreground cursor-pointer hover:text-blue-500 transition-colors select-none"
                  onDoubleClick={handleDoubleClick}
                  title="Double-click to rename"
                >
                  {task.data.label || "Untitled Task"}
                </h3>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[12px] text-muted-foreground">
              Task {index + 1} of {totalTasks}
            </span>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={onDelete}
                    className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all cursor-pointer"
                  >
                    <HugeiconsIcon icon={Delete02Icon} size={14} />
                  </button>
                </TooltipTrigger>
                <TooltipContent>Delete task</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>

        {/* Editor Content */}
        <TaskSlideEditor 
          task={task}
          studyId={studyId}
          onSave={(updates) => onUpdateTask?.(updates)} 
        />
      </div>
    );
  }

  // Render preview view (original preview code)
  return (
    <div className="aspect-video border-b border-border rounded-md overflow-hidden flex flex-col group/slide">
      {/* Slide Header */}
      <div className="py-1 flex items-center justify-between bg-background/50 shrink-0">
        <div className="flex items-center gap-1">
          <div>
            {isCurrentlyEditing ? (
              <input
                ref={inputRef}
                type="text"
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onKeyDown={handleKeyDown}
                onBlur={handleBlur}
                className="font-semibold text-[12px] text-blue-500 bg-transparent border-none outline-none"
                placeholder="Enter task name..."
              />
            ) : (
              <h3 
                className="font-semibold text-[12px] text-foreground cursor-pointer hover:text-blue-500 transition-colors select-none"
                onDoubleClick={handleDoubleClick}
                title="Double-click to rename"
              >
                {task.data.label || "Untitled Task"}
              </h3>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[12px] text-muted-foreground">
            Task {index + 1} of {totalTasks}
          </span>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={onDelete}
                  className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all cursor-pointer"
                >
                  <HugeiconsIcon icon={Delete02Icon} size={14} />
                </button>
              </TooltipTrigger>
              <TooltipContent>Delete task</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      {/* Slide Content - Preview Mode */}
      {hasContent ? (
        <div className="flex flex-col lg:flex-row flex-1 min-h-0 bg-neutral-100 dark:bg-neutral-800 shadow-md">
          {/* Left Panel - Media/Prototype */}
          <div className="lg:w-[50%] p-6 flex items-center justify-center bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-700/50 transition-colors">
            {hasMedia && <MediaViewer mediaItems={task.data.mediaItems || []} />}
            {hasPrototype && <PrototypeViewer url={task.data.prototypeUrl || ""} />}
          </div>

          {/* Right Panel - Instructions & Questions */}
          <div className="lg:w-[50%] p-10 border-t lg:border-t-0 lg:border-l border-border/30 overflow-y-auto bg-neutral-100 dark:bg-neutral-800 flex items-center">
            <div className="w-full max-w-md">
              {/* Instructions */}
              {task.data.instructions && (
                <div className="mb-6">
                  <div className="flex items-center gap-2 text-sm font-medium mb-3">
                    <HugeiconsIcon icon={InformationCircleIcon} size={16} className="text-blue-500" />
                    Instructions
                  </div>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed text-left">
                    {task.data.instructions}
                  </p>
                </div>
              )}

              {/* Questions */}
              {questions.length > 0 && (
                <div>
                  {task.data.instructions && <div className="border-t border-border/30 mb-6" />}
                  <p className="text-sm font-medium mb-5 text-left">
                    Questions <span className="text-muted-foreground font-normal">({questions.length})</span>
                  </p>
                  <div className="space-y-5">
                    {questions.map((question, qIndex) => (
                      <QuestionPreview key={question.id} question={question} index={qIndex} />
                    ))}
                  </div>
                </div>
              )}

              {!task.data.instructions && questions.length === 0 && (
                <p className="text-sm text-muted-foreground italic text-left">
                  No instructions or questions added for this task.
                </p>
              )}
            </div>
          </div>
        </div>
      ) : (
        // Centered layout for questionnaire-only tasks
        <div className="p-10 bg-neutral-100 dark:bg-neutral-800 shadow-md flex-1 min-h-0 overflow-y-auto flex items-center justify-center">
          <div className="w-full max-w-md mx-auto">
            {/* Instructions */}
            {task.data.instructions && (
              <div className="mb-8">
                <div className="flex items-center gap-2 text-sm font-medium mb-4">
                  <HugeiconsIcon icon={InformationCircleIcon} size={16} className="text-blue-500" />
                  Instructions
                </div>
                <div className="bg-muted/50 rounded-lg p-5">
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                    {task.data.instructions}
                  </p>
                </div>
              </div>
            )}

            {/* Questions */}
            {questions.length > 0 && (
              <div className="max-w-md mx-auto">
                <p className="text-sm font-medium mb-5">
                  Questions <span className="text-muted-foreground font-normal">({questions.length})</span>
                </p>
                <div className="space-y-5">
                  {questions.map((question, qIndex) => (
                    <QuestionPreview key={question.id} question={question} index={qIndex} />
                  ))}
                </div>
              </div>
            )}

            {!task.data.instructions && questions.length === 0 && (
              <div className="h-full flex items-center justify-center">
                <p className="text-sm text-muted-foreground italic">
                  No content added for this task yet.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
