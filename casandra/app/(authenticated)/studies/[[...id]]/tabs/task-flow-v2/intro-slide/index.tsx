"use client";

import { useCallback } from "react";
import type { Study } from "@/lib/api";
import { useFocusModeSafe } from "@/lib/focus-mode-context";
import {
  ContextMenu,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useIntroSlide } from "./hooks";
import { IntroHeader, CoverPanel, ContentPanel, IntroSlideContextMenu } from "./components";

interface IntroSlideProps {
  study: Study;
  totalTasks: number;
  onUpdate?: () => void;
  canScrollPrev?: boolean;
  canScrollNext?: boolean;
  onPrevious?: () => void;
  onNext?: () => void;
}

export function IntroSlide({
  study,
  totalTasks,
  onUpdate,
  canScrollPrev = false,
  canScrollNext = false,
  onPrevious,
  onNext,
}: IntroSlideProps) {
  // Focus mode
  const focusMode = useFocusModeSafe();
  const isFocusMode = focusMode?.isFocusMode ?? false;

  const {
    // Welcome message
    welcomeMessage,
    setWelcomeMessage,
    isEditingWelcome,
    setIsEditingWelcome,
    welcomeTextareaRef,
    handleSaveWelcome,
    handleWelcomeKeyDown,

    // Instructions
    instructions,
    setInstructions,
    isEditingInstructions,
    setIsEditingInstructions,
    textareaRef,
    handleSaveInstructions,
    handleInstructionsKeyDown,

    // Background
    backgroundSeed,
    isRegenerating,
    handleRegenerateBackground,

    // Cover
    coverType,
    coverImageUrl,
    isUploadingCover,
    coverImageLoaded,
    setCoverImageLoaded,
    fileInputRef,
    handleCoverTypeChange,
    handleCoverImageUpload,
    handlePasteCoverImage,
    handleRemoveCoverImage,
    handleReplaceCoverImage,
    handleCopyCoverImage,

    // Layout
    introLayout,
    handleLayoutChange,

    // Loading state
    isSaving,
  } = useIntroSlide({ study, onUpdate });

  // Check if currently editing text - allow native context menu when editing
  const isEditingText = isEditingWelcome || isEditingInstructions;

  // Handler for context menu - prevent custom menu when editing text
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    if (isEditingText) {
      // Allow native browser context menu for text editing
      e.stopPropagation();
    }
  }, [isEditingText]);

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild disabled={isEditingText}>
        <div
          className="h-full flex flex-col bg-background overflow-hidden rounded-lg border-[0.5px] border-neutral-700"
          onContextMenu={handleContextMenu}
        >
          {/* Hidden file input for cover image upload */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleCoverImageUpload}
            className="hidden"
          />

          {/* Header Bar */}
          <IntroHeader
            introLayout={introLayout}
            coverType={coverType}
            coverImageUrl={coverImageUrl}
            isUploadingCover={isUploadingCover}
            onCoverTypeChange={handleCoverTypeChange}
            onLayoutChange={handleLayoutChange}
            onUploadClick={handleReplaceCoverImage}
            onPasteClick={handlePasteCoverImage}
            onCopyClick={handleCopyCoverImage}
            onDeleteClick={handleRemoveCoverImage}
            onFocusMode={() => focusMode?.toggleFocusMode()}
          />

          {/* Slide Content */}
          <div className="flex-1 min-h-0 flex flex-row">
            {/* Left Panel - Generative Background or Cover Image (in split or media layout) */}
            {(introLayout === "split" || introLayout === "media") && (
              <CoverPanel
                coverType={coverType}
                backgroundSeed={backgroundSeed}
                coverImageUrl={coverImageUrl}
                coverImageLoaded={coverImageLoaded}
                isUploadingCover={isUploadingCover}
                isRegenerating={isRegenerating}
                isFullwidth={introLayout === "media"}
                onCoverImageLoaded={() => setCoverImageLoaded(true)}
                onRegenerateBackground={handleRegenerateBackground}
                onUploadClick={handleReplaceCoverImage}
                onPasteClick={handlePasteCoverImage}
                onCopyClick={handleCopyCoverImage}
                onRemoveClick={handleRemoveCoverImage}
              />
            )}

            {/* Right Panel - Content (only in split or form layout) */}
            {introLayout !== "media" && (
              <ContentPanel
                introLayout={introLayout}
                totalTasks={totalTasks}
                welcomeMessage={welcomeMessage}
                instructions={instructions}
                isEditingWelcome={isEditingWelcome}
                isEditingInstructions={isEditingInstructions}
                isSaving={isSaving}
                welcomeTextareaRef={welcomeTextareaRef}
                textareaRef={textareaRef}
                onWelcomeChange={setWelcomeMessage}
                onInstructionsChange={setInstructions}
                onWelcomeKeyDown={handleWelcomeKeyDown}
                onInstructionsKeyDown={handleInstructionsKeyDown}
                onSaveWelcome={handleSaveWelcome}
                onSaveInstructions={handleSaveInstructions}
                onStartEditWelcome={() => setIsEditingWelcome(true)}
                onStartEditInstructions={() => setIsEditingInstructions(true)}
              />
            )}
          </div>
        </div>
      </ContextMenuTrigger>

      <IntroSlideContextMenu
        introLayout={introLayout}
        coverType={coverType}
        coverImageUrl={coverImageUrl}
        isUploadingCover={isUploadingCover}
        isFocusMode={isFocusMode}
        canScrollPrev={canScrollPrev}
        canScrollNext={canScrollNext}
        onPrevious={onPrevious}
        onNext={onNext}
        onUploadClick={handleReplaceCoverImage}
        onPasteClick={handlePasteCoverImage}
        onCopyClick={handleCopyCoverImage}
        onDeleteClick={handleRemoveCoverImage}
        onToggleFocusMode={() => focusMode?.toggleFocusMode()}
      />
    </ContextMenu>
  );
}
