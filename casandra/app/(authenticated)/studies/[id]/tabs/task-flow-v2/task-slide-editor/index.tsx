"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import type { TaskSlideEditorProps, TaskQuestion, MediaItem, SlideLayout, MediaType } from "./types";
import { SlideControls } from "./slide-controls";
import { 
  MediaTypeToggle, 
  UploadButtons, 
  SelectionActions,
  AddIframeButton,
  FigmaUrlDisplay,
} from "./media-toolbar";
import { MediaSection } from "./media-section";
import { PrototypeSection } from "./prototype-section";
import { QuestionsSection } from "./questions-section";

export function TaskSlideEditor({ 
  task, 
  studyId, 
  onSave, 
  autoFocusTitle, 
  onDelete,
  onMoveLeft,
  onMoveRight,
  canMoveLeft = true,
  canMoveRight = true,
}: TaskSlideEditorProps) {
  // Title and instructions state
  const [title, setTitle] = useState(task.data.label || "");
  const [instructions, setInstructions] = useState(task.data.instructions || "");
  const [isEditingTitle, setIsEditingTitle] = useState(autoFocusTitle || false);
  const [isEditingInstructions, setIsEditingInstructions] = useState(false);
  
  // Questions state
  const [questions, setQuestions] = useState<TaskQuestion[]>(task.data.questions || []);
  
  // Media state
  const [mediaItems, setMediaItems] = useState<MediaItem[]>(task.data.mediaItems || []);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [failedImageIds, setFailedImageIds] = useState<Set<string>>(new Set());
  const [loadedImageIds, setLoadedImageIds] = useState<Set<string>>(new Set());
  const [selectedMediaIds, setSelectedMediaIds] = useState<Set<string>>(new Set());
  const [replacingMediaId, setReplacingMediaId] = useState<string | null>(null);
  
  // Prototype state
  const [prototypeUrl, setPrototypeUrl] = useState(task.data.prototypeUrl || "");
  const [iframePopoverOpen, setIframePopoverOpen] = useState(false);
  const [iframeInput, setIframeInput] = useState("");
  
  // Layout and media type state
  const [layout, setLayout] = useState<SlideLayout>(task.data.layout || "split");
  const [mediaType, setMediaType] = useState<MediaType>(task.data.mediaType || "media");
  
  // Refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const instructionsTextareaRef = useRef<HTMLTextAreaElement>(null);
  const mediaSectionRef = useRef<HTMLDivElement>(null);

  // Focus inputs when editing starts
  useEffect(() => {
    if (isEditingTitle && titleInputRef.current) {
      titleInputRef.current.focus();
    }
  }, [isEditingTitle]);

  useEffect(() => {
    if (isEditingInstructions && instructionsTextareaRef.current) {
      instructionsTextareaRef.current.focus();
    }
  }, [isEditingInstructions]);

  // Clear media selection when clicking outside media section
  const handleClickOutside = useCallback((event: MouseEvent) => {
    if (selectedMediaIds.size === 0) return;
    
    const target = event.target as HTMLElement;
    
    // Check if click is inside media section
    if (mediaSectionRef.current?.contains(target)) return;
    
    // Check if click is on a context menu
    if (target.closest('[role="menu"]')) return;
    
    // Clear selection when clicking outside
    setSelectedMediaIds(new Set());
  }, [selectedMediaIds.size]);

  useEffect(() => {
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [handleClickOutside]);

  // Derived state
  const isSplitLayout = layout === "split";
  const isMediaContent = mediaType === "media";
  const hasPrototype = !!prototypeUrl;

  // Save handler
  const handleSave = (updates: Partial<typeof task.data>) => {
    onSave(updates);
  };

  // Layout handlers
  const handleLayoutChange = (newLayout: SlideLayout) => {
    setLayout(newLayout);
    handleSave({ layout: newLayout });
  };

  const handleMediaTypeChange = (newMediaType: MediaType) => {
    setMediaType(newMediaType);
    handleSave({ mediaType: newMediaType });
  };

  // Title handlers
  const handleSaveTitle = () => {
    if (title !== task.data.label) {
      handleSave({ label: title });
    }
    setIsEditingTitle(false);
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setTitle(task.data.label || "");
      setIsEditingTitle(false);
    } else if (e.key === "Enter") {
      handleSaveTitle();
    }
  };

  // Instructions handlers
  const handleSaveInstructions = () => {
    if (instructions !== task.data.instructions) {
      handleSave({ instructions });
    }
    setIsEditingInstructions(false);
  };

  const handleInstructionsKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape") {
      setInstructions(task.data.instructions || "");
      setIsEditingInstructions(false);
    }
  };

  // Media handlers
  const handleImageError = (itemId: string) => {
    setFailedImageIds(prev => new Set(prev).add(itemId));
  };

  const handleImageLoad = (itemId: string) => {
    setLoadedImageIds(prev => new Set(prev).add(itemId));
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setUploadingMedia(true);
    const token = localStorage.getItem("access_token");
    
    if (replacingMediaId) {
      const file = files[0];
      const isVideo = file.type.startsWith("video/");
      
      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("studyId", studyId);
        formData.append("nodeId", task.id);
        
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"}/api/uploads/study-media`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });

        let result;
        try {
          result = await response.json();
        } catch {
          result = { success: false };
        }

        const newItem: MediaItem = {
          id: replacingMediaId,
          type: isVideo ? "video" : "image",
          url: response.ok && result.success && result.data ? result.data.url : URL.createObjectURL(file),
          thumbnail: isVideo ? undefined : (response.ok && result.success && result.data ? result.data.url : undefined),
        };
        
        const updated = mediaItems.map(item => 
          item.id === replacingMediaId ? newItem : item
        );
        setMediaItems(updated);
        handleSave({ mediaItems: updated });
      } catch (error) {
        console.error("Upload error:", error);
        const localUrl = URL.createObjectURL(file);
        const newItem: MediaItem = {
          id: replacingMediaId,
          type: file.type.startsWith("video/") ? "video" : "image",
          url: localUrl,
        };
        const updated = mediaItems.map(item => 
          item.id === replacingMediaId ? newItem : item
        );
        setMediaItems(updated);
        handleSave({ mediaItems: updated });
      }
      setReplacingMediaId(null);
    } else {
      const newItems: MediaItem[] = [];
      
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const isVideo = file.type.startsWith("video/");
        
        try {
          const formData = new FormData();
          formData.append("file", file);
          formData.append("studyId", studyId);
          formData.append("nodeId", task.id);
          
          const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"}/api/uploads/study-media`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: formData,
          });

          let result;
          try {
            result = await response.json();
          } catch {
            result = { success: false };
          }

          const newItem: MediaItem = {
            id: `media-${Date.now()}-${i}`,
            type: isVideo ? "video" : "image",
            url: response.ok && result.success && result.data ? result.data.url : URL.createObjectURL(file),
            thumbnail: isVideo ? undefined : (response.ok && result.success && result.data ? result.data.url : undefined),
          };
          newItems.push(newItem);
        } catch (error) {
          console.error("Upload error:", error);
          const localUrl = URL.createObjectURL(file);
          const newItem: MediaItem = {
            id: `media-${Date.now()}-${i}`,
            type: file.type.startsWith("video/") ? "video" : "image",
            url: localUrl,
          };
          newItems.push(newItem);
        }
      }
      
      const updated = [...mediaItems, ...newItems];
      setMediaItems(updated);
      handleSave({ mediaItems: updated });
    }
    
    setUploadingMedia(false);
    if (event.target) {
      event.target.value = "";
    }
  };

  const handlePasteMedia = async () => {
    try {
      const clipboardItems = await navigator.clipboard.read();
      for (const item of clipboardItems) {
        const imageType = item.types.find(type => type.startsWith('image/'));
        if (imageType) {
          const blob = await item.getType(imageType);
          const file = new File([blob], `pasted-image-${Date.now()}.png`, { type: imageType });
          
          const dataTransfer = new DataTransfer();
          dataTransfer.items.add(file);
          const fakeEvent = {
            target: { files: dataTransfer.files, value: '' }
          } as unknown as React.ChangeEvent<HTMLInputElement>;
          
          await handleFileUpload(fakeEvent);
          return;
        }
      }
    } catch (error) {
      console.error('Failed to paste from clipboard:', error);
    }
  };

  // Selection handlers
  const toggleMediaSelection = (itemId: string, event?: React.MouseEvent) => {
    setSelectedMediaIds(prev => {
      const newSet = new Set(prev);
      if (event?.shiftKey || event?.metaKey || event?.ctrlKey) {
        if (newSet.has(itemId)) {
          newSet.delete(itemId);
        } else {
          newSet.add(itemId);
        }
      } else {
        if (newSet.has(itemId) && newSet.size === 1) {
          newSet.clear();
        } else {
          newSet.clear();
          newSet.add(itemId);
        }
      }
      return newSet;
    });
  };

  const handleCopyMedia = async (itemIds?: string[]) => {
    const ids = itemIds || Array.from(selectedMediaIds);
    const urls = mediaItems
      .filter(item => ids.includes(item.id))
      .map(item => item.url);
    
    try {
      await navigator.clipboard.writeText(urls.join('\n'));
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  };

  const handleReplaceMedia = (itemId: string) => {
    setReplacingMediaId(itemId);
    fileInputRef.current?.click();
  };

  const handleDeleteMedia = (itemIds?: string[]) => {
    const ids = itemIds || Array.from(selectedMediaIds);
    const updatedItems = mediaItems.filter(item => !ids.includes(item.id));
    setMediaItems(updatedItems);
    handleSave({ mediaItems: updatedItems });
    setSelectedMediaIds(new Set());
  };

  const handleMoveMedia = (itemId: string, direction: "up" | "down") => {
    const currentIndex = mediaItems.findIndex(item => item.id === itemId);
    if (currentIndex === -1) return;
    
    const newIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (newIndex < 0 || newIndex >= mediaItems.length) return;
    
    const updatedItems = [...mediaItems];
    const [movedItem] = updatedItems.splice(currentIndex, 1);
    updatedItems.splice(newIndex, 0, movedItem);
    
    setMediaItems(updatedItems);
    handleSave({ mediaItems: updatedItems });
  };

  const clearSelection = () => {
    setSelectedMediaIds(new Set());
  };

  // Questions handlers
  const handleAddQuestion = () => {
    const newQuestion: TaskQuestion = {
      id: `q-${Date.now()}`,
      text: "",
      type: "text",
    };
    const updated = [...questions, newQuestion];
    setQuestions(updated);
    handleSave({ questions: updated });
  };

  const handleUpdateQuestion = (id: string, updates: Partial<TaskQuestion>) => {
    const updated = questions.map((q) =>
      q.id === id ? { ...q, ...updates } : q
    );
    setQuestions(updated);
    handleSave({ questions: updated });
  };

  const handleRemoveQuestion = (id: string) => {
    const updated = questions.filter((q) => q.id !== id);
    setQuestions(updated);
    handleSave({ questions: updated });
  };

  // Iframe handlers
  const handleAddIframe = () => {
    if (iframeInput.trim()) {
      setPrototypeUrl(iframeInput);
      handleSave({ prototypeUrl: iframeInput });
      setIframeInput("");
      setIframePopoverOpen(false);
    }
  };

  const handleRemovePrototype = () => {
    setPrototypeUrl("");
    handleSave({ prototypeUrl: "" });
  };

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
                onPasteMedia={handlePasteMedia} 
              />
            ) : (
              hasPrototype ? (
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
              )
            )}
            {/* Selection actions */}
            {isMediaContent && (
              <SelectionActions
                selectedMediaIds={selectedMediaIds}
                mediaItems={mediaItems}
                onCopyMedia={() => handleCopyMedia()}
                onReplaceMedia={handleReplaceMedia}
                onDeleteMedia={() => handleDeleteMedia()}
                onMoveMedia={handleMoveMedia}
              />
            )}
          </div>
          {/* Right - Slide controls */}
          <SlideControls 
            layout={layout} 
            onLayoutChange={handleLayoutChange} 
            onDelete={onDelete}
            onMoveLeft={onMoveLeft}
            onMoveRight={onMoveRight}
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
              onReplaceMedia={handleReplaceMedia}
              onDeleteMedia={handleDeleteMedia}
              onMoveMedia={handleMoveMedia}
              onImageError={handleImageError}
              onImageLoad={handleImageLoad}
              onFileUpload={handleFileUpload}
            />
          ) : (
            <PrototypeSection prototypeUrl={prototypeUrl} />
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
              titleInputRef={titleInputRef}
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

  // Single layout - Questions only (centered)
  return (
    <div className="relative flex flex-col flex-1 min-h-0 shadow-md group/slide">
      {/* Unified Header Bar */}
      <div className="flex items-center justify-end px-2 py-1.5 bg-neutral-100 dark:bg-neutral-800 border-b border-border z-10">
        <SlideControls 
          layout={layout} 
          onLayoutChange={handleLayoutChange} 
          onDelete={onDelete}
          onMoveLeft={onMoveLeft}
          onMoveRight={onMoveRight}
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
            titleInputRef={titleInputRef}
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

