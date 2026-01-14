"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { toast } from "sonner";
import type { TaskSlideEditorProps, TaskQuestion, MediaItem, SlideLayout, MediaType } from "./types";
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
import { SHORTCUTS, matchesShortcut } from "@/lib/keyboard-shortcuts";
import { 
  copyMediaToClipboard, 
  getClipboardMedia, 
  showEmptyClipboardToast,
  hasClipboardMedia,
} from "@/lib/task-flow-clipboard";
import { pushAction } from "@/lib/task-flow-history";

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
  
  // Context menu coordination state
  // Pass closeMediaContextMenu directly to media section as the trigger key
  
  // Refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleTextareaRef = useRef<HTMLTextAreaElement>(null);
  const instructionsTextareaRef = useRef<HTMLTextAreaElement>(null);
  const mediaSectionRef = useRef<HTMLDivElement>(null);
  const lastAddedMediaIdRef = useRef<string | null>(null);

  // Focus inputs when editing starts
  useEffect(() => {
    if (isEditingTitle && titleTextareaRef.current) {
      titleTextareaRef.current.focus();
    }
  }, [isEditingTitle]);

  useEffect(() => {
    if (isEditingInstructions && instructionsTextareaRef.current) {
      instructionsTextareaRef.current.focus();
    }
  }, [isEditingInstructions]);

  // Scroll to newly added media
  useEffect(() => {
    if (lastAddedMediaIdRef.current && mediaSectionRef.current) {
      const mediaElement = mediaSectionRef.current.querySelector(
        `[data-media-id="${lastAddedMediaIdRef.current}"]`
      );
      if (mediaElement) {
        mediaElement.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      lastAddedMediaIdRef.current = null;
    }
  }, [mediaItems]);

  // Clear media selection when clicking outside media section
  const handleClickOutside = useCallback((event: MouseEvent) => {
    if (selectedMediaIds.size === 0) return;
    
    const target = event.target as HTMLElement;
    
    // Check if click is inside media section
    if (mediaSectionRef.current?.contains(target)) return;
    
    // Check if click is on a context menu
    if (target.closest('[role="menu"]')) return;
    
    // Check if click is on the selection actions toolbar (buttons in header)
    if (target.closest('[data-media-toolbar]')) return;
    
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

  // Save handler (task.data is only used for type inference, not runtime)
  const handleSave = useCallback((updates: Partial<typeof task.data>) => {
    onSave(updates);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onSave]);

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

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape") {
      setTitle(task.data.label || "");
      setIsEditingTitle(false);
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
      const previousItems = [...mediaItems];
      
      // Step 1: Create placeholder items immediately with local blob URLs
      const placeholderItems: MediaItem[] = [];
      const filesList = Array.from(files);
      
      for (let i = 0; i < filesList.length; i++) {
        const file = filesList[i];
        const isVideo = file.type.startsWith("video/");
        const localUrl = URL.createObjectURL(file);
        
        placeholderItems.push({
          id: `media-${Date.now()}-${i}`,
          type: isVideo ? "video" : "image",
          url: localUrl,
          thumbnail: isVideo ? undefined : localUrl,
        });
      }
      
      // Step 2: Add placeholders to state immediately and scroll to first one
      if (placeholderItems.length > 0) {
        lastAddedMediaIdRef.current = placeholderItems[0].id;
      }
      
      const updatedWithPlaceholders = [...mediaItems, ...placeholderItems];
      setMediaItems(updatedWithPlaceholders);
      
      // Step 3: Upload files in background and update URLs
      const uploadPromises = filesList.map(async (file, i) => {
        const itemId = placeholderItems[i].id;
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

          if (response.ok && result.success && result.data) {
            return { itemId, url: result.data.url, isVideo };
          }
        } catch (error) {
          console.error("Upload error:", error);
        }
        return null; // Keep local URL on failure
      });
      
      // Wait for all uploads and update URLs
      const results = await Promise.all(uploadPromises);
      
      setMediaItems(currentItems => {
        const finalItems = currentItems.map(item => {
          const uploadResult = results.find(r => r && r.itemId === item.id);
          if (uploadResult) {
            return {
              ...item,
              url: uploadResult.url,
              thumbnail: uploadResult.isVideo ? undefined : uploadResult.url,
            };
          }
          return item;
        });
        handleSave({ mediaItems: finalItems });
        return finalItems;
      });
      
      // Push to history
      pushAction({
        type: "media-add",
        description: `Added ${placeholderItems.length} media item${placeholderItems.length > 1 ? "s" : ""}`,
        undo: () => {
          setMediaItems(previousItems);
          handleSave({ mediaItems: previousItems });
        },
        redo: () => {
          setMediaItems(() => {
            const redoItems = [...previousItems, ...placeholderItems];
            handleSave({ mediaItems: redoItems });
            return redoItems;
          });
        },
      });
    }
    
    setUploadingMedia(false);
    if (event.target) {
      event.target.value = "";
    }
  };

  const handlePasteMedia = useCallback(async () => {
    try {
      const clipboardItems = await navigator.clipboard.read();
      let foundImage = false;

      for (const item of clipboardItems) {
        const imageType = item.types.find(type => type.startsWith('image/'));
        if (imageType) {
          foundImage = true;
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

      if (!foundImage) {
        showEmptyClipboardToast();
      }
    } catch (error) {
      console.error('Failed to paste from clipboard:', error);
      showEmptyClipboardToast();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  // Copy selected media to app clipboard (for cross-slide paste)
  const handleCopyToAppClipboard = useCallback(() => {
    const ids = Array.from(selectedMediaIds);
    const itemsToCopy = mediaItems.filter(item => ids.includes(item.id));
    
    if (itemsToCopy.length > 0) {
      copyMediaToClipboard(itemsToCopy);
    }
  }, [selectedMediaIds, mediaItems]);

  // Paste from app clipboard (for cross-slide paste)
  const handlePasteFromAppClipboard = useCallback(() => {
    if (!hasClipboardMedia()) {
      // Try system clipboard for images
      handlePasteMedia();
      return;
    }
    
    const clipboardItems = getClipboardMedia();
    if (!clipboardItems || clipboardItems.length === 0) {
      showEmptyClipboardToast();
      return;
    }
    
    // Store for undo
    const previousItems = [...mediaItems];
    const newItems = clipboardItems as MediaItem[];
    const updated = [...mediaItems, ...newItems];
    
    // Track first pasted item for scrolling
    if (newItems.length > 0) {
      lastAddedMediaIdRef.current = newItems[0].id;
    }
    
    setMediaItems(updated);
    handleSave({ mediaItems: updated });
    
    // Push to history
    pushAction({
      type: "media-paste",
      description: `Pasted ${newItems.length} media item${newItems.length > 1 ? "s" : ""}`,
      undo: () => {
        setMediaItems(previousItems);
        handleSave({ mediaItems: previousItems });
      },
      redo: () => {
        setMediaItems(updated);
        handleSave({ mediaItems: updated });
      },
    });
    
    toast.success(`Pasted ${newItems.length} item${newItems.length > 1 ? "s" : ""}`);
  }, [mediaItems, handleSave, handlePasteMedia]);

  const handleCopyMedia = useCallback(async (itemIds?: string[]) => {
    const ids = itemIds || Array.from(selectedMediaIds);
    const itemsToCopy = mediaItems.filter(item => ids.includes(item.id));
    
    // Copy to app clipboard for cross-slide paste
    if (itemsToCopy.length > 0) {
      copyMediaToClipboard(itemsToCopy);
    }
    
    // Also copy URLs to system clipboard as fallback
    const urls = itemsToCopy.map(item => item.url);
    try {
      await navigator.clipboard.writeText(urls.join('\n'));
    } catch (error) {
      console.error('Failed to copy to system clipboard:', error);
    }
  }, [selectedMediaIds, mediaItems]);

  // Paste from clipboard to replace a specific media item
  const handlePasteToReplace = useCallback((itemId: string) => {
    if (!hasClipboardMedia()) {
      showEmptyClipboardToast();
      return;
    }
    
    const clipboardItems = getClipboardMedia();
    if (!clipboardItems || clipboardItems.length === 0) {
      showEmptyClipboardToast();
      return;
    }
    
    // Use the first clipboard item to replace the target
    const replacementItem = {
      ...clipboardItems[0],
      id: itemId, // Keep the same ID
    };
    
    const previousItems = [...mediaItems];
    const updated = mediaItems.map(item => 
      item.id === itemId ? replacementItem : item
    );
    
    setMediaItems(updated);
    handleSave({ mediaItems: updated });
    
    // Push to history
    pushAction({
      type: "media-replace",
      description: "Replaced media item",
      undo: () => {
        setMediaItems(previousItems);
        handleSave({ mediaItems: previousItems });
      },
      redo: () => {
        setMediaItems(updated);
        handleSave({ mediaItems: updated });
      },
    });
    
    toast.success("Media replaced");
  }, [mediaItems, handleSave]);

  const handleReplaceMedia = (itemId: string) => {
    setReplacingMediaId(itemId);
    fileInputRef.current?.click();
  };

  const handleDeleteMedia = useCallback((itemIds?: string[]) => {
    const ids = itemIds || Array.from(selectedMediaIds);
    const deletedItems = mediaItems.filter(item => ids.includes(item.id));
    const updatedItems = mediaItems.filter(item => !ids.includes(item.id));
    const previousItems = [...mediaItems];
    
    setMediaItems(updatedItems);
    handleSave({ mediaItems: updatedItems });
    setSelectedMediaIds(new Set());
    
    // Push to history
    pushAction({
      type: "media-delete",
      description: `Deleted ${deletedItems.length} media item${deletedItems.length > 1 ? "s" : ""}`,
      undo: () => {
        setMediaItems(previousItems);
        handleSave({ mediaItems: previousItems });
      },
      redo: () => {
        setMediaItems(updatedItems);
        handleSave({ mediaItems: updatedItems });
      },
    });
  }, [selectedMediaIds, mediaItems, handleSave]);

  // Keyboard shortcuts for media operations
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only handle shortcuts when this slide is active
      if (!isActive) {
        return;
      }
      
      // Don't handle shortcuts when typing in inputs
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) {
        return;
      }
      
      // Only handle media shortcuts in split layout with media content
      if (layout !== "split" || mediaType !== "media") {
        return;
      }
      
      // Upload shortcut (Cmd+U)
      if (matchesShortcut(e, SHORTCUTS.MEDIA.UPLOAD)) {
        e.preventDefault();
        fileInputRef.current?.click();
        return;
      }
      
      // Paste shortcut (Cmd+V) - paste from app clipboard
      if (matchesShortcut(e, SHORTCUTS.MEDIA.PASTE)) {
        e.preventDefault();
        handlePasteFromAppClipboard();
        return;
      }
      
      // Copy shortcut (Cmd+C) - copy selected media to app clipboard
      if (matchesShortcut(e, SHORTCUTS.MEDIA.COPY)) {
        if (selectedMediaIds.size > 0) {
          e.preventDefault();
          handleCopyToAppClipboard();
        }
        return;
      }
      
      // Delete shortcut (Backspace/Delete without modifiers)
      if (matchesShortcut(e, SHORTCUTS.MEDIA.DELETE)) {
        if (selectedMediaIds.size > 0) {
          e.preventDefault();
          handleDeleteMedia();
        }
        return;
      }
      
      // Select all (Cmd+A)
      if (matchesShortcut(e, SHORTCUTS.MEDIA.SELECT_ALL)) {
        e.preventDefault();
        setSelectedMediaIds(new Set(mediaItems.map(item => item.id)));
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isActive, layout, mediaType, selectedMediaIds, mediaItems, handlePasteFromAppClipboard, handleCopyToAppClipboard, handleDeleteMedia]);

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
                onPasteMedia={handlePasteFromAppClipboard}
                selectedMediaIds={selectedMediaIds}
                mediaItems={mediaItems}
                onCopyMedia={() => handleCopyMedia()}
                onReplaceMedia={handleReplaceMedia}
                onDeleteMedia={() => handleDeleteMedia()}
                onMoveMedia={handleMoveMedia}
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
          </div>
          {/* Right - Slide controls */}
          <SlideControls 
            layout={layout} 
            onLayoutChange={handleLayoutChange} 
            onDelete={onDelete}
            onDuplicate={onDuplicate}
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

  // Single layout - Questions only (centered)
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

