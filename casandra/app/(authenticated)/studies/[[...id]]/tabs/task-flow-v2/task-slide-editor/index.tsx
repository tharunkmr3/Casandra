"use client";

import { useEffect } from "react";
import type { TaskSlideEditorProps } from "./types";
import { useFocusModeSafe } from "@/lib/focus-mode-context";
import { SlideControls } from "./slide-controls";
import {
  MediaTypeToggle,
  UploadButtons,
  AddIframeButton,
  FigmaUrlDisplay,
} from "./media-toolbar";
import { MediaSection } from "./media-section";
import { PrototypeSection } from "./prototype-section";
import { QuestionsSection } from "./questions-section";
import { useTaskSlideState } from "./hooks";

export function TaskSlideEditor({
  task,
  studyId,
  onSave,
  autoFocusTitle,
  onDelete,
  onDuplicate,
  onMoveLeft,
  onMoveRight,
  canMoveLeft = true,
  canMoveRight = true,
  isActive = false,
  onMediaContextMenuOpen,
  closeMediaContextMenu,
  onEditingChange,
}: TaskSlideEditorProps) {
  // Focus mode
  const focusMode = useFocusModeSafe();

  const {
    title,
    setTitle,
    instructions,
    setInstructions,
    isEditingTitle,
    setIsEditingTitle,
    isEditingInstructions,
    setIsEditingInstructions,
    questions,
    mediaItems,
    selectedMediaIds,
    failedImageIds,
    loadedImageIds,
    uploadingMedia,
    replacingMediaId,
    prototypeUrl,
    iframePopoverOpen,
    setIframePopoverOpen,
    iframeInput,
    setIframeInput,
    layout,
    mediaType,
    isSplitLayout,
    isMediaLayout,
    isMediaContent,
    hasPrototype,
    fileInputRef,
    titleTextareaRef,
    instructionsTextareaRef,
    mediaSectionRef,
    handleLayoutChange,
    handleMediaTypeChange,
    handleSaveTitle,
    handleTitleKeyDown,
    handleSaveInstructions,
    handleInstructionsKeyDown,
    handleImageError,
    handleImageLoad,
    handleFileUpload,
    toggleMediaSelection,
    clearSelection,
    handleCopyMedia,
    handlePasteFromAppClipboard,
    handlePasteToReplace,
    handleReplaceMedia,
    handleDeleteMedia,
    handleMoveMedia,
    handleAddQuestion,
    handleUpdateQuestion,
    handleRemoveQuestion,
    handleAddIframe,
    handleRemovePrototype,
  } = useTaskSlideState({
    task,
    studyId,
    onSave,
    autoFocusTitle,
    isActive,
  });

  // Notify parent when editing state changes
  useEffect(() => {
    const isEditing = isEditingTitle || isEditingInstructions;
    onEditingChange?.(isEditing);
  }, [isEditingTitle, isEditingInstructions, onEditingChange]);

  // Split layout - Media/Figma + Questions
  if (isSplitLayout) {
    return (
      <div className="relative flex flex-col flex-1 min-h-0 shadow-md group/slide">
        {/* Unified Header Bar */}
        <div className="flex items-center justify-between px-2 py-1.5 bg-neutral-100 dark:bg-neutral-800 border-b border-border z-10">
          {/* Left - Media controls */}
          <div className="flex items-center gap-1.5">
            <MediaTypeToggle
              mediaType={mediaType}
              onMediaTypeChange={handleMediaTypeChange}
            />
            {isMediaContent ? (
              <UploadButtons
                fileInputRef={fileInputRef}
                onPasteMedia={handlePasteFromAppClipboard}
                selectedMediaIds={selectedMediaIds}
                mediaItems={mediaItems}
                onCopyMedia={() => handleCopyMedia()}
                onReplaceMedia={handleReplaceMedia}
                onDeleteMedia={() => handleDeleteMedia()}
                onMoveMedia={handleMoveMedia}
              />
            ) : hasPrototype ? (
              <FigmaUrlDisplay
                prototypeUrl={prototypeUrl}
                onRemove={handleRemovePrototype}
              />
            ) : (
              <AddIframeButton
                iframePopoverOpen={iframePopoverOpen}
                iframeInput={iframeInput}
                onOpenChange={setIframePopoverOpen}
                onInputChange={setIframeInput}
                onAddIframe={handleAddIframe}
              />
            )}
          </div>
          {/* Right - Slide controls */}
          <SlideControls
            layout={layout}
            onLayoutChange={handleLayoutChange}
            onDelete={onDelete}
            onDuplicate={onDuplicate}
            onMoveLeft={onMoveLeft}
            onMoveRight={onMoveRight}
            onFocusMode={() => focusMode?.toggleFocusMode()}
            canMoveLeft={canMoveLeft}
            canMoveRight={canMoveRight}
          />
        </div>

        {/* Content area */}
        <div className="flex flex-col lg:flex-row flex-1 min-h-0">
          {/* Left Panel - Media/Figma */}
          <div ref={mediaSectionRef} className="relative lg:w-[60%] bg-neutral-50 dark:bg-neutral-800 overflow-hidden flex flex-col">
            {isMediaContent ? (
              <MediaSection
                mediaItems={mediaItems}
                selectedMediaIds={selectedMediaIds}
                failedImageIds={failedImageIds}
                loadedImageIds={loadedImageIds}
                uploadingMedia={uploadingMedia}
                replacingMediaId={replacingMediaId}
                fileInputRef={fileInputRef}
                onToggleSelection={toggleMediaSelection}
                onClearSelection={clearSelection}
                onCopyMedia={handleCopyMedia}
                onPasteMedia={handlePasteFromAppClipboard}
                onPasteToReplace={handlePasteToReplace}
                onReplaceMedia={handleReplaceMedia}
                onDeleteMedia={handleDeleteMedia}
                onMoveMedia={handleMoveMedia}
                onImageError={handleImageError}
                onImageLoad={handleImageLoad}
                onFileUpload={handleFileUpload}
                onContextMenuOpen={onMediaContextMenuOpen}
                closeMenuTrigger={closeMediaContextMenu}
              />
            ) : (
              <PrototypeSection
                prototypeUrl={prototypeUrl}
                onEmptyStateClick={() => setIframePopoverOpen(true)}
              />
            )}
          </div>

          {/* Right Panel - Instructions & Questions */}
          <div className="lg:w-[40%] border-t lg:border-t-0 lg:border-l border-neutral-700/60 border-[0.5px] bg-neutral-100 dark:bg-neutral-800">
            <QuestionsSection
              title={title}
              instructions={instructions}
              questions={questions}
              isEditingTitle={isEditingTitle}
              isEditingInstructions={isEditingInstructions}
              titleTextareaRef={titleTextareaRef}
              instructionsTextareaRef={instructionsTextareaRef}
              onTitleChange={setTitle}
              onInstructionsChange={setInstructions}
              onSetEditingTitle={setIsEditingTitle}
              onSetEditingInstructions={setIsEditingInstructions}
              onSaveTitle={handleSaveTitle}
              onSaveInstructions={handleSaveInstructions}
              onTitleKeyDown={handleTitleKeyDown}
              onInstructionsKeyDown={handleInstructionsKeyDown}
              onAddQuestion={handleAddQuestion}
              onUpdateQuestion={handleUpdateQuestion}
              onRemoveQuestion={handleRemoveQuestion}
            />
          </div>
        </div>
      </div>
    );
  }

  // Media layout - Media only (no questions panel)
  if (isMediaLayout) {
    return (
      <div className="relative flex flex-col flex-1 min-h-0 shadow-md group/slide">
        {/* Unified Header Bar */}
        <div className="flex items-center justify-between px-2 py-1.5 bg-neutral-100 dark:bg-neutral-800 border-b border-border z-10">
          {/* Left - Media controls */}
          <div className="flex items-center gap-1.5">
            <MediaTypeToggle
              mediaType={mediaType}
              onMediaTypeChange={handleMediaTypeChange}
            />
            {isMediaContent ? (
              <UploadButtons
                fileInputRef={fileInputRef}
                onPasteMedia={handlePasteFromAppClipboard}
                selectedMediaIds={selectedMediaIds}
                mediaItems={mediaItems}
                onCopyMedia={() => handleCopyMedia()}
                onReplaceMedia={handleReplaceMedia}
                onDeleteMedia={() => handleDeleteMedia()}
                onMoveMedia={handleMoveMedia}
              />
            ) : hasPrototype ? (
              <FigmaUrlDisplay
                prototypeUrl={prototypeUrl}
                onRemove={handleRemovePrototype}
              />
            ) : (
              <AddIframeButton
                iframePopoverOpen={iframePopoverOpen}
                iframeInput={iframeInput}
                onOpenChange={setIframePopoverOpen}
                onInputChange={setIframeInput}
                onAddIframe={handleAddIframe}
              />
            )}
          </div>
          {/* Right - Slide controls */}
          <SlideControls
            layout={layout}
            onLayoutChange={handleLayoutChange}
            onDelete={onDelete}
            onDuplicate={onDuplicate}
            onMoveLeft={onMoveLeft}
            onMoveRight={onMoveRight}
            onFocusMode={() => focusMode?.toggleFocusMode()}
            canMoveLeft={canMoveLeft}
            canMoveRight={canMoveRight}
          />
        </div>

        {/* Content area - Full width media */}
        <div className="flex flex-1 min-h-0">
          <div ref={mediaSectionRef} className="relative w-full bg-neutral-50 dark:bg-neutral-800 overflow-hidden flex flex-col">
            {isMediaContent ? (
              <MediaSection
                mediaItems={mediaItems}
                selectedMediaIds={selectedMediaIds}
                failedImageIds={failedImageIds}
                loadedImageIds={loadedImageIds}
                uploadingMedia={uploadingMedia}
                replacingMediaId={replacingMediaId}
                fileInputRef={fileInputRef}
                onToggleSelection={toggleMediaSelection}
                onClearSelection={clearSelection}
                onCopyMedia={handleCopyMedia}
                onPasteMedia={handlePasteFromAppClipboard}
                onPasteToReplace={handlePasteToReplace}
                onReplaceMedia={handleReplaceMedia}
                onDeleteMedia={handleDeleteMedia}
                onMoveMedia={handleMoveMedia}
                onImageError={handleImageError}
                onImageLoad={handleImageLoad}
                onFileUpload={handleFileUpload}
                onContextMenuOpen={onMediaContextMenuOpen}
                closeMenuTrigger={closeMediaContextMenu}
              />
            ) : (
              <PrototypeSection
                prototypeUrl={prototypeUrl}
                onEmptyStateClick={() => setIframePopoverOpen(true)}
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  // Form layout - Questions only (centered)
  return (
    <div className="relative flex flex-col flex-1 min-h-0 shadow-md group/slide">
      {/* Unified Header Bar */}
      <div className="flex items-center justify-between px-2 py-1.5 bg-neutral-100 dark:bg-neutral-800 border-b border-border z-10">
        {/* Left - Slide title */}
        <span className="text-xs font-medium text-muted-foreground px-1.5 truncate max-w-[200px]">
          {title || "Untitled Task"}
        </span>
        {/* Right - Slide controls */}
        <SlideControls
          layout={layout}
          onLayoutChange={handleLayoutChange}
          onDelete={onDelete}
          onDuplicate={onDuplicate}
          onMoveLeft={onMoveLeft}
          onMoveRight={onMoveRight}
          onFocusMode={() => focusMode?.toggleFocusMode()}
          canMoveLeft={canMoveLeft}
          canMoveRight={canMoveRight}
        />
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 bg-neutral-100 dark:bg-neutral-800 p-8 overflow-y-auto flex">
        <div className="w-full max-w-xl mx-auto">
          <QuestionsSection
            title={title}
            instructions={instructions}
            questions={questions}
            isEditingTitle={isEditingTitle}
            isEditingInstructions={isEditingInstructions}
            titleTextareaRef={titleTextareaRef}
            instructionsTextareaRef={instructionsTextareaRef}
            onTitleChange={setTitle}
            onInstructionsChange={setInstructions}
            onSetEditingTitle={setIsEditingTitle}
            onSetEditingInstructions={setIsEditingInstructions}
            onSaveTitle={handleSaveTitle}
            onSaveInstructions={handleSaveInstructions}
            onTitleKeyDown={handleTitleKeyDown}
            onInstructionsKeyDown={handleInstructionsKeyDown}
            onAddQuestion={handleAddQuestion}
            onUpdateQuestion={handleUpdateQuestion}
            onRemoveQuestion={handleRemoveQuestion}
          />
        </div>
      </div>
    </div>
  );
}

// Re-export types for external use
export type { TaskSlideEditorProps } from "./types";
