"use client";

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
  studyId: string;
  onDelete?: () => void;
  onDuplicate?: () => void;
  onUpdateTask?: (updates: Partial<TaskFlowNode["data"]>) => void;
  onMoveLeft?: () => void;
  onMoveRight?: () => void;
  canMoveLeft?: boolean;
  canMoveRight?: boolean;
  showEditor?: boolean;
  isActive?: boolean;
  onMediaContextMenuOpen?: () => void;
  closeMediaContextMenu?: number;
  onMediaContextMenuClosed?: () => void;
  onEditingChange?: (isEditing: boolean) => void;
}

export function TaskSlide({
  task,
  studyId,
  onDelete,
  onDuplicate,
  onUpdateTask,
  onMoveLeft,
  onMoveRight,
  canMoveLeft = true,
  canMoveRight = true,
  showEditor = true,
  isActive = false,
  onMediaContextMenuOpen,
  closeMediaContextMenu,
  onMediaContextMenuClosed,
  onEditingChange,
}: TaskSlideProps) {
  // Use new layout/mediaType fields, fallback to legacy type for backward compatibility
  const isSplitLayout = task.data.layout === "split" || 
    (task.data.layout === undefined && (task.data.type === "media" || task.data.type === "prototype"));
  const isMediaContent = task.data.mediaType === "media" || 
    (task.data.mediaType === undefined && task.data.type === "media");
  
  const hasMedia = (task.data.mediaItems?.length || 0) > 0;
  const hasPrototype = !!task.data.prototypeUrl;
  const questions = task.data.questions || [];

  // Render editor view
  if (showEditor) {
    return (
      <div className="h-full flex flex-col group/slide overflow-hidden rounded-lg border-[0.5px] border-neutral-700">
        {/* Editor Content with Delete Button */}
        <TaskSlideEditor
          task={task}
          studyId={studyId}
          onSave={(updates) => onUpdateTask?.(updates)}
          onDelete={onDelete}
          onDuplicate={onDuplicate}
          onMoveLeft={onMoveLeft}
          onMoveRight={onMoveRight}
          canMoveLeft={canMoveLeft}
          canMoveRight={canMoveRight}
          isActive={isActive}
          onMediaContextMenuOpen={onMediaContextMenuOpen}
          closeMediaContextMenu={closeMediaContextMenu}
          onMediaContextMenuClosed={onMediaContextMenuClosed}
          onEditingChange={onEditingChange}
        />
      </div>
    );
  }

  // Render preview view - uses layout-based approach
  // Split layout - Media/Figma + Questions
  if (isSplitLayout) {
    return (
      <div className="relative h-full flex flex-col group/slide overflow-hidden rounded-lg border-[0.5px] border-neutral-700">
        {/* Delete button - visible on hover */}
        <div className="absolute top-4 right-4 opacity-0 group-hover/slide:opacity-100 transition-opacity z-10">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={onDelete}
                  className="p-2 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all cursor-pointer"
                >
                  <HugeiconsIcon icon={Delete02Icon} size={18} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Delete task</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        
        <div className="flex flex-col lg:flex-row flex-1 min-h-0 bg-neutral-100 dark:bg-neutral-800 shadow-md">
          {/* Left Panel - Media/Figma */}
          <div className="lg:w-[50%] p-6 flex items-center justify-center bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-700/50 transition-colors">
            {isMediaContent && hasMedia && <MediaViewer mediaItems={task.data.mediaItems || []} />}
            {!isMediaContent && hasPrototype && <PrototypeViewer url={task.data.prototypeUrl || ""} />}
            {isMediaContent && !hasMedia && (
              <p className="text-sm text-muted-foreground italic">No media added</p>
            )}
            {!isMediaContent && !hasPrototype && (
              <p className="text-sm text-muted-foreground italic">No prototype added</p>
            )}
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
      </div>
    );
  }

  // Single layout - Questions only (centered)
  return (
    <div className="relative h-full flex flex-col group/slide overflow-hidden rounded-lg border border-neutral-700">
      {/* Delete button - visible on hover */}
      <div className="absolute top-4 right-4 opacity-0 group-hover/slide:opacity-100 transition-opacity z-10">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={onDelete}
                className="p-2 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all cursor-pointer"
              >
                <HugeiconsIcon icon={Delete02Icon} size={18} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Delete task</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      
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
    </div>
  );
}
