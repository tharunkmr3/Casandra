"use client";

import { useState, useEffect, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  InformationCircleIcon,
  Delete02Icon,
} from "@hugeicons/core-free-icons";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
  showEditor = true
}: TaskSlideProps) {
  const [editValue, setEditValue] = useState(task.data.label || "Untitled Task");
  const inputRef = useRef<HTMLInputElement>(null);
  
  const hasMedia = task.data.type === "media" && (task.data.mediaItems?.length || 0) > 0;
  const hasPrototype = task.data.type === "prototype" && task.data.prototypeUrl;
  const hasContent = hasMedia || hasPrototype;
  const questions = task.data.questions || [];
  
  // Sync editValue when task changes
  useEffect(() => {
    setEditValue(task.data.label || "Untitled Task");
  }, [task.data.label]);
  
  // Focus and select input when editing starts
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);
  
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      onUpdateLabel?.(editValue);
      onFinishEditing?.();
    } else if (e.key === "Escape") {
      setEditValue(task.data.label || "Untitled Task");
      onFinishEditing?.();
    }
  };
  
  const handleBlur = () => {
    onUpdateLabel?.(editValue);
    onFinishEditing?.();
  };

  // Render editor view
  if (showEditor) {
    return (
      <div className="aspect-video border-b border-border rounded-md overflow-hidden flex flex-col group/slide">
        {/* Slide Header */}
        <div className="py-1 flex items-center justify-between bg-background/50 shrink-0">
          <div className="flex items-center gap-1">
            <div>
              {isEditing ? (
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
                  className="font-semibold text-[12px] text-foreground cursor-pointer hover:text-blue-500 transition-colors"
                  onClick={() => {
                    // Make title editable on click
                    if (inputRef.current) {
                      inputRef.current.focus();
                      inputRef.current.select();
                    }
                  }}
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
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button
                  className="opacity-0 group-hover/slide:opacity-100 p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all cursor-pointer"
                >
                  <HugeiconsIcon icon={Delete02Icon} size={14} />
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete task?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Are you sure you want to delete &quot;{task.data.label || "Untitled Task"}&quot;? This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction variant="destructive" onClick={onDelete}>
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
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
            <h3 className="font-semibold text-[12px] text-foreground">{task.data.label || "Untitled Task"}</h3>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[12px] text-muted-foreground">
            Task {index + 1} of {totalTasks}
          </span>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <button
                className="opacity-0 group-hover/slide:opacity-100 p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all cursor-pointer"
              >
                <HugeiconsIcon icon={Delete02Icon} size={14} />
              </button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete task?</AlertDialogTitle>
                <AlertDialogDescription>
                  Are you sure you want to delete &quot;{task.data.label || "Untitled Task"}&quot;? This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={onDelete}>
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {/* Slide Content - Preview Mode */}
      {hasContent ? (
        <div className="flex flex-col lg:flex-row flex-1 min-h-0 bg-black">
          {/* Left Panel - Media/Prototype */}
          <div className="lg:w-[60%] p-6 flex items-center justify-center bg-black">
            {hasMedia && <MediaViewer mediaItems={task.data.mediaItems || []} />}
            {hasPrototype && <PrototypeViewer url={task.data.prototypeUrl || ""} />}
          </div>

          {/* Right Panel - Instructions & Questions */}
          <div className="lg:w-[40%] p-6 border-t lg:border-t-0 lg:border-l border-border/30 overflow-y-auto bg-black">
            {/* Instructions */}
            {task.data.instructions && (
              <div className="mb-6">
                <div className="flex items-center gap-2 text-sm font-medium mb-3">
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
              <div>
                {task.data.instructions && <div className="border-t border-border/30 mb-6" />}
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
              <p className="text-sm text-muted-foreground italic">
                No instructions or questions added for this task.
              </p>
            )}
          </div>
        </div>
      ) : (
        // Full width layout for questionnaire-only tasks
        <div className="p-6 bg-black flex-1 min-h-0 overflow-y-auto">
          {/* Instructions */}
          {task.data.instructions && (
            <div className="mb-6 max-w-3xl">
              <div className="flex items-center gap-2 text-sm font-medium mb-3">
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
            <div className="max-w-3xl">
              <p className="text-sm font-medium mb-4">
                Questions <span className="text-muted-foreground font-normal">({questions.length})</span>
              </p>
              <div className="space-y-4">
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
      )}
    </div>
  );
}
