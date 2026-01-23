"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { toast } from "sonner";
import type { TaskFlowNode, TaskQuestion, MediaItem, SlideLayout, MediaType } from "../../types";
import { SHORTCUTS, matchesShortcut } from "@/lib/keyboard-shortcuts";
import {
  copyMediaToClipboard,
  getClipboardMedia,
  showEmptyClipboardToast,
  hasClipboardMedia,
} from "@/lib/task-flow-clipboard";
import { pushAction } from "@/lib/task-flow-history";

interface UseTaskSlideStateProps {
  task: TaskFlowNode;
  studyId: string;
  onSave: (updates: Partial<TaskFlowNode["data"]>) => void;
  autoFocusTitle?: boolean;
  isActive?: boolean;
}

export function useTaskSlideState({
  task,
  studyId,
  onSave,
  autoFocusTitle,
  isActive = false,
}: UseTaskSlideStateProps) {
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
  const titleTextareaRef = useRef<HTMLTextAreaElement>(null);
  const instructionsTextareaRef = useRef<HTMLTextAreaElement>(null);
  const mediaSectionRef = useRef<HTMLDivElement>(null);
  const lastAddedMediaIdRef = useRef<string | null>(null);

  // Derived state
  const isSplitLayout = layout === "split";
  const isMediaLayout = layout === "media";
  const isMediaContent = mediaType === "media";
  const hasPrototype = !!prototypeUrl;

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

    if (mediaSectionRef.current?.contains(target)) return;
    if (target.closest('[role="menu"]')) return;
    if (target.closest('[data-media-toolbar]')) return;

    setSelectedMediaIds(new Set());
  }, [selectedMediaIds.size]);

  useEffect(() => {
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [handleClickOutside]);

  // Save handler
  const handleSave = useCallback((updates: Partial<typeof task.data>) => {
    onSave(updates);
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

      if (placeholderItems.length > 0) {
        lastAddedMediaIdRef.current = placeholderItems[0].id;
      }

      const updatedWithPlaceholders = [...mediaItems, ...placeholderItems];
      setMediaItems(updatedWithPlaceholders);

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
        return null;
      });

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

  const handleCopyToAppClipboard = useCallback(() => {
    const ids = Array.from(selectedMediaIds);
    const itemsToCopy = mediaItems.filter(item => ids.includes(item.id));

    if (itemsToCopy.length > 0) {
      copyMediaToClipboard(itemsToCopy);
    }
  }, [selectedMediaIds, mediaItems]);

  const handlePasteFromAppClipboard = useCallback(() => {
    if (!hasClipboardMedia()) {
      handlePasteMedia();
      return;
    }

    const clipboardItems = getClipboardMedia();
    if (!clipboardItems || clipboardItems.length === 0) {
      showEmptyClipboardToast();
      return;
    }

    const previousItems = [...mediaItems];
    const newItems = clipboardItems as MediaItem[];
    const updated = [...mediaItems, ...newItems];

    if (newItems.length > 0) {
      lastAddedMediaIdRef.current = newItems[0].id;
    }

    setMediaItems(updated);
    handleSave({ mediaItems: updated });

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

    if (itemsToCopy.length > 0) {
      copyMediaToClipboard(itemsToCopy);
    }

    const urls = itemsToCopy.map(item => item.url);
    try {
      await navigator.clipboard.writeText(urls.join('\n'));
    } catch (error) {
      console.error('Failed to copy to system clipboard:', error);
    }
  }, [selectedMediaIds, mediaItems]);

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

    const replacementItem = {
      ...clipboardItems[0],
      id: itemId,
    };

    const previousItems = [...mediaItems];
    const updated = mediaItems.map(item =>
      item.id === itemId ? replacementItem : item
    );

    setMediaItems(updated);
    handleSave({ mediaItems: updated });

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
      if (!isActive) return;

      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) {
        return;
      }

      if ((layout !== "split" && layout !== "media") || mediaType !== "media") return;

      if (matchesShortcut(e, SHORTCUTS.MEDIA.UPLOAD)) {
        e.preventDefault();
        fileInputRef.current?.click();
        return;
      }

      if (matchesShortcut(e, SHORTCUTS.MEDIA.PASTE)) {
        e.preventDefault();
        handlePasteFromAppClipboard();
        return;
      }

      if (matchesShortcut(e, SHORTCUTS.MEDIA.COPY)) {
        if (selectedMediaIds.size > 0) {
          e.preventDefault();
          handleCopyToAppClipboard();
        }
        return;
      }

      if (matchesShortcut(e, SHORTCUTS.MEDIA.DELETE)) {
        if (selectedMediaIds.size > 0) {
          e.preventDefault();
          handleDeleteMedia();
        }
        return;
      }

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

  return {
    // State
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

    // Derived
    isSplitLayout,
    isMediaLayout,
    isMediaContent,
    hasPrototype,

    // Refs
    fileInputRef,
    titleTextareaRef,
    instructionsTextareaRef,
    mediaSectionRef,

    // Handlers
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
  };
}
