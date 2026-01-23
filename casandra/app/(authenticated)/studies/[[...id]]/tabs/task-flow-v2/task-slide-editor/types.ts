"use client";

import type { TaskFlowNode, TaskQuestion, MediaItem, SlideLayout, MediaType } from "../types";

export interface TaskSlideEditorProps {
  task: TaskFlowNode;
  studyId: string;
  onSave: (updates: Partial<TaskFlowNode["data"]>) => void;
  autoFocusTitle?: boolean;
  onDelete?: () => void;
  onDuplicate?: () => void;
  onMoveLeft?: () => void;
  onMoveRight?: () => void;
  canMoveLeft?: boolean;
  canMoveRight?: boolean;
  isActive?: boolean;
  onMediaContextMenuOpen?: () => void;
  closeMediaContextMenu?: number;
  onMediaContextMenuClosed?: () => void;
  onEditingChange?: (isEditing: boolean) => void;
}

export interface MediaSectionProps {
  mediaItems: MediaItem[];
  selectedMediaIds: Set<string>;
  failedImageIds: Set<string>;
  loadedImageIds: Set<string>;
  uploadingMedia: boolean;
  replacingMediaId: string | null;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onToggleSelection: (itemId: string, event?: React.MouseEvent) => void;
  onClearSelection: () => void;
  onCopyMedia: (itemIds?: string[]) => void;
  onPasteMedia: () => void;
  onPasteToReplace: (itemId: string) => void;
  onReplaceMedia: (itemId: string) => void;
  onDeleteMedia: (itemIds?: string[]) => void;
  onMoveMedia: (itemId: string, direction: "up" | "down") => void;
  onImageError: (itemId: string) => void;
  onImageLoad: (itemId: string) => void;
  onFileUpload: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onContextMenuOpen?: () => void;
  closeMenuTrigger?: number;
}

export interface PrototypeSectionProps {
  prototypeUrl: string;
}

export interface QuestionsSectionProps {
  title: string;
  instructions: string;
  questions: TaskQuestion[];
  isEditingTitle: boolean;
  isEditingInstructions: boolean;
  titleTextareaRef: React.RefObject<HTMLTextAreaElement | null>;
  instructionsTextareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onTitleChange: (value: string) => void;
  onInstructionsChange: (value: string) => void;
  onSetEditingTitle: (editing: boolean) => void;
  onSetEditingInstructions: (editing: boolean) => void;
  onSaveTitle: () => void;
  onSaveInstructions: () => void;
  onTitleKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onInstructionsKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onAddQuestion: () => void;
  onUpdateQuestion: (id: string, updates: Partial<TaskQuestion>) => void;
  onRemoveQuestion: (id: string) => void;
}

export interface SlideControlsProps {
  layout: SlideLayout;
  onLayoutChange: (layout: SlideLayout) => void;
  onDelete?: () => void;
  onDuplicate?: () => void;
  onMoveLeft?: () => void;
  onMoveRight?: () => void;
  onFocusMode?: () => void;
  canMoveLeft?: boolean;
  canMoveRight?: boolean;
}

export interface MediaTypeToggleProps {
  mediaType: MediaType;
  onMediaTypeChange: (type: MediaType) => void;
}

export interface UploadButtonsProps {
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onPasteMedia: () => void;
  // Selection action props
  selectedMediaIds: Set<string>;
  mediaItems: MediaItem[];
  onCopyMedia: () => void;
  onReplaceMedia: (itemId: string) => void;
  onDeleteMedia: () => void;
  onMoveMedia: (itemId: string, direction: "up" | "down") => void;
}

export interface SelectionActionsProps {
  selectedMediaIds: Set<string>;
  mediaItems: MediaItem[];
  onCopyMedia: () => void;
  onReplaceMedia: (itemId: string) => void;
  onDeleteMedia: () => void;
  onMoveMedia: (itemId: string, direction: "up" | "down") => void;
}

export interface AddIframeButtonProps {
  iframePopoverOpen: boolean;
  iframeInput: string;
  onOpenChange: (open: boolean) => void;
  onInputChange: (value: string) => void;
  onAddIframe: () => void;
}

export interface FigmaUrlDisplayProps {
  prototypeUrl: string;
  onRemove: () => void;
}

export { TaskFlowNode, TaskQuestion, MediaItem, SlideLayout, MediaType };

