"use client";

import { useState, useRef, useEffect } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Cancel01Icon,
  Loading03Icon,
  Delete02Icon,
  ArrowReloadHorizontalIcon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { TaskFlowNode, TaskQuestion, MediaItem } from "./types";

interface TaskSlideEditorProps {
  task: TaskFlowNode;
  studyId: string;
  onSave: (updates: Partial<TaskFlowNode["data"]>) => void;
  autoFocusTitle?: boolean;
  onDelete?: () => void;
}

export function TaskSlideEditor({ task, studyId, onSave, autoFocusTitle, onDelete }: TaskSlideEditorProps) {
  const [title, setTitle] = useState(task.data.label || "");
  const [instructions, setInstructions] = useState(task.data.instructions || "");
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isEditingInstructions, setIsEditingInstructions] = useState(false);
  const [questions, setQuestions] = useState<TaskQuestion[]>(task.data.questions || []);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>(task.data.mediaItems || []);
  const [prototypeUrl, setPrototypeUrl] = useState(task.data.prototypeUrl || "");
  const [newMediaUrl, setNewMediaUrl] = useState("");
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [isReplacingMedia, setIsReplacingMedia] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [failedImageIds, setFailedImageIds] = useState<Set<string>>(new Set());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const instructionsTextareaRef = useRef<HTMLTextAreaElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);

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

  useEffect(() => {
    if (showUrlInput && urlInputRef.current) {
      urlInputRef.current.focus();
    }
  }, [showUrlInput]);

  // Auto-focus title when this is a new task
  useEffect(() => {
    if (autoFocusTitle) {
      setIsEditingTitle(true);
    }
  }, [autoFocusTitle]);
  
  const isMediaType = task.data.type === "media";
  const isPrototypeType = task.data.type === "prototype";
  const hasMedia = isMediaType && mediaItems.length > 0;
  const hasPrototype = isPrototypeType && prototypeUrl;

  // Auto-save on change
  const handleSave = (updates: Partial<TaskFlowNode["data"]>) => {
    onSave(updates);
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

  // Media handling
  const isValidUrl = (url: string): boolean => {
    try {
      const urlObj = new URL(url);
      return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
    } catch {
      return false;
    }
  };

  const handleAddMediaFromUrl = () => {
    if (!newMediaUrl.trim()) return;
    
    // Validate URL format
    if (!isValidUrl(newMediaUrl.trim())) {
      return;
    }
    
    const isVideo = newMediaUrl.match(/\.(mp4|webm|ogg|mov)($|\?)/i) ||
                    newMediaUrl.includes("youtube.com") ||
                    newMediaUrl.includes("vimeo.com");
    
    const newItem: MediaItem = {
      id: `media-${Date.now()}`,
      type: isVideo ? "video" : "image",
      url: newMediaUrl.trim(),
    };
    
    const updated = [...mediaItems, newItem];
    setMediaItems(updated);
    setNewMediaUrl("");
    handleSave({ mediaItems: updated });
  };

  const handleImageError = (itemId: string) => {
    setFailedImageIds(prev => new Set(prev).add(itemId));
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const isVideo = file.type.startsWith("video/");
    setUploadingMedia(true);
    
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("studyId", studyId);
      formData.append("nodeId", task.id);
      
      const token = localStorage.getItem("access_token");
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"}/api/uploads/study-media`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      let result;
      try {
        result = await response.json();
      } catch {
        console.error("Failed to parse upload response");
        result = { success: false, error: "Invalid server response" };
      }

      if (response.ok && result.success && result.data) {
        const newItem: MediaItem = {
          id: `media-${Date.now()}`,
          type: isVideo ? "video" : "image",
          url: result.data.url,
          thumbnail: isVideo ? undefined : result.data.url,
        };
        // If replacing, clear existing media; otherwise add to list
        const updated = isReplacingMedia ? [newItem] : [...mediaItems, newItem];
        setMediaItems(updated);
        handleSave({ mediaItems: updated });
      } else {
        // Fall back to local URL for preview only
        const localUrl = URL.createObjectURL(file);
        const newItem: MediaItem = {
          id: `media-${Date.now()}`,
          type: isVideo ? "video" : "image",
          url: localUrl,
        };
        const updated = isReplacingMedia ? [newItem] : [...mediaItems, newItem];
        setMediaItems(updated);
        handleSave({ mediaItems: updated });
      }
    } catch (error) {
      console.error("Upload error:", error);
      // Fall back to local URL
      const localUrl = URL.createObjectURL(file);
      const newItem: MediaItem = {
        id: `media-${Date.now()}`,
        type: file.type.startsWith("video/") ? "video" : "image",
        url: localUrl,
      };
      // If replacing, clear existing media; otherwise add to list
      const updated = isReplacingMedia ? [newItem] : [...mediaItems, newItem];
      setMediaItems(updated);
      handleSave({ mediaItems: updated });
    } finally {
      setUploadingMedia(false);
      setIsReplacingMedia(false);
      if (event.target) {
        event.target.value = "";
      }
    }
  };

  const handleRemoveMediaItem = (id: string) => {
    const updated = mediaItems.filter((item) => item.id !== id);
    setMediaItems(updated);
    handleSave({ mediaItems: updated });
  };

  // Questions handling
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

  // Handle adding media from URL with reset
  const handleAddMediaFromUrlAndReset = () => {
    if (!newMediaUrl.trim()) return;
    handleAddMediaFromUrl();
    setShowUrlInput(false);
  };

  // Handle cancel URL input
  const handleCancelUrlInput = () => {
    setNewMediaUrl("");
    setShowUrlInput(false);
  };

  // Render media upload/preview section
  const renderMediaSection = () => {
    return (
      <div className="relative w-full h-full flex flex-col">
        {/* Media content area */}
        {hasMedia ? (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {mediaItems.map((item) => {
              // Check if URL is invalid or image has failed to load
              const isInvalidOrFailed = failedImageIds.has(item.id) || !isValidUrl(item.url);
              
      return (
              <div 
                key={item.id} 
                className="relative group"
              >
                {isInvalidOrFailed ? (
                  // Failed/invalid image placeholder
                  <div className="w-full aspect-video bg-neutral-800 dark:bg-neutral-900 rounded-lg flex flex-col items-center justify-center gap-2">
                    <p className="text-sm text-neutral-400">No image found</p>
                    <p className="text-xs text-neutral-500 max-w-[80%] truncate">{item.url}</p>
                  </div>
                ) : item.type === "video" ? (
            <video
                    src={item.url}
                    className="w-full object-contain cursor-pointer"
                    poster={item.thumbnail}
                    controls
                    onClick={(e) => e.stopPropagation()}
                    onError={() => handleImageError(item.id)}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
                    src={item.url}
              alt=""
                    className="w-full object-contain cursor-pointer"
                    onClick={() => fileInputRef.current?.click()}
                    onError={() => handleImageError(item.id)}
            />
          )}
          
                {/* Delete button at right bottom */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveMediaItem(item.id);
                  }}
                  className="absolute bottom-2 right-2 size-8 rounded-md bg-black/60 hover:bg-destructive flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-white"
                >
                  <HugeiconsIcon icon={Delete02Icon} size={16} />
                </button>
              </div>
            );
            })}
                    </div>
                  ) : (
          // Empty state
          <div className="flex-1 flex flex-col items-center justify-center">
            {uploadingMedia && (
              <div className="flex items-center justify-center gap-3">
                <HugeiconsIcon icon={Loading03Icon} size={24} className="animate-spin text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Uploading...</p>
              </div>
            )}
            </div>
          )}
          
        {/* Floating buttons - centered when empty, bottom when has media */}
        <div className={`absolute left-1/2 -translate-x-1/2 z-10 ${
          hasMedia ? 'bottom-8' : 'top-1/2 -translate-y-1/2'
        }`}>
          <div 
            className="flex items-center bg-muted backdrop-blur-sm rounded-lg shadow-xl border border-border/50 overflow-hidden"
            style={{
              width: showUrlInput ? '600px' : '240px',
              padding: '2px',
              transition: 'width 500ms cubic-bezier(0.4, 0, 0.2, 1)',
            }}
          >
            {/* Upload media button - hidden when URL input is shown */}
            <div 
              className={`transition-all duration-500 ease-out overflow-hidden ${
                showUrlInput ? 'w-0 opacity-0 p-0' : 'w-auto opacity-100'
              }`}
            >
              <Button
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
                className="cursor-pointer whitespace-nowrap h-10 px-5 bg-foreground/20! hover:bg-foreground/30!"
              >
                Upload media
            </Button>
          </div>
          
            {/* URL input section - expands when shown */}
        <div
              className={`flex items-center gap-1 transition-all duration-500 ease-out ${
                showUrlInput ? 'flex-1 opacity-100' : 'w-0 opacity-0 overflow-hidden'
              }`}
            >
              {showUrlInput && (
                <>
            <Input
                    ref={urlInputRef}
              value={newMediaUrl}
              onChange={(e) => setNewMediaUrl(e.target.value)}
                    placeholder="Paste url here"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddMediaFromUrlAndReset();
                      if (e.key === "Escape") handleCancelUrlInput();
                    }}
                    className="flex-1 h-10 text-sm border-0 focus-visible:ring-0 bg-muted/50"
            />
            <Button
                    onClick={handleAddMediaFromUrlAndReset}
              disabled={!newMediaUrl.trim()}
                    className="cursor-pointer h-10 px-5 bg-blue-600 hover:bg-blue-700 text-white"
            >
              Add
            </Button>
                  <Button
                    variant="outline"
                    onClick={handleCancelUrlInput}
                    className="cursor-pointer h-10 px-5 bg-foreground/20!"
                  >
                    Cancel
                  </Button>
                </>
              )}
            </div>

            {/* Add from URL button - transforms into input */}
            <div 
              className={`transition-all duration-500 ease-out overflow-hidden ${
                showUrlInput ? 'w-0 opacity-0 p-0' : 'w-auto opacity-100'
              }`}
            >
              <Button
                variant="secondary"
                onClick={() => setShowUrlInput(true)}
                className="cursor-pointer whitespace-nowrap h-10 px-5 hover:bg-foreground/10!"
              >
                Add from url
              </Button>
            </div>
          </div>
        </div>
        
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept="image/*,video/*"
          onChange={handleFileUpload}
        />
      </div>
    );
  };

  // Render prototype section
  const renderPrototypeSection = () => {
      const embedUrl = prototypeUrl.includes("<iframe")
        ? prototypeUrl.match(/src=["']([^"']+)["']/)?.[1] || ""
        : prototypeUrl;
      
      const isValid = embedUrl.includes("embed.figma.com");
      
    if (hasPrototype && isValid) {
      return (
        <div className="relative w-full h-full">
          {/* URL input at top */}
          <div className="absolute top-0 left-0 right-0 z-10">
            <Input
              value={prototypeUrl}
              onChange={(e) => {
                setPrototypeUrl(e.target.value);
                handleSave({ prototypeUrl: e.target.value });
              }}
              placeholder="Paste Figma embed URL or iframe..."
              className="text-sm rounded-none border-0 border-b border-border/50 focus-visible:ring-0 bg-background/80 backdrop-blur-sm font-mono"
            />
          </div>

            <iframe
              src={embedUrl}
            className="w-full h-full border-0 pt-10"
              allowFullScreen
            />
          
          {/* Change button */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setPrototypeUrl("");
                handleSave({ prototypeUrl: "" });
              }}
              className="cursor-pointer gap-2"
            >
              <HugeiconsIcon icon={ArrowReloadHorizontalIcon} size={14} />
              Change Prototype
            </Button>
          </div>
        </div>
      );
    }

    // Show embed input UI - empty or invalid state
    return (
      <div className="relative w-full h-full">
        {/* URL input at top */}
        <div className="absolute top-0 left-0 right-0 z-10">
          <Input
            value={prototypeUrl}
            onChange={(e) => {
              setPrototypeUrl(e.target.value);
              handleSave({ prototypeUrl: e.target.value });
            }}
            placeholder="Paste Figma embed URL or iframe..."
            className="text-sm rounded-none border-0 border-b border-border/50 focus-visible:ring-0 bg-transparent font-mono"
          />
        </div>

        {/* Empty state content */}
        <div className="w-full h-full flex flex-col items-center justify-center">
          <div className="text-center">
            <p className="text-sm font-medium text-foreground">Figma Prototype</p>
            <p className="text-xs text-muted-foreground mt-1">
              {prototypeUrl && !isValid ? "Invalid embed code - use Figma embed URL" : "Paste the embed code above"}
            </p>
            <p className="text-xs text-muted-foreground mt-3">
              In Figma: Share → Get embed code → Copy URL
          </p>
          </div>
        </div>
      </div>
    );
  };

  // Render right section (title + instructions + questions)
  const renderRightSection = () => {
    return (
      <div className="h-full overflow-y-auto p-12 space-y-4">
        {/* Task Title - Editable */}
        <div className="text-left">
          {isEditingTitle ? (
            <input
              ref={titleInputRef}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={handleTitleKeyDown}
              onBlur={handleSaveTitle}
              placeholder="Task name..."
              className="text-xl font-semibold w-full bg-transparent border-0 border-b border-b-foreground/30 focus:border-b-foreground focus:outline-none py-1 px-0 transition-colors"
            />
          ) : (
            <h2
              onClick={() => setIsEditingTitle(true)}
              className="text-xl font-semibold text-foreground cursor-pointer px-2 py-1 -ml-2 rounded-md transition-colors duration-200 hover:bg-neutral-200 dark:hover:bg-neutral-700"
            >
              {title || "Untitled Task"}
            </h2>
          )}
        </div>

        {/* Instructions - Editable */}
        <div className="space-y-2">
          {isEditingInstructions ? (
            <div className="space-y-2">
              <textarea
                ref={instructionsTextareaRef}
            value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                onKeyDown={handleInstructionsKeyDown}
                onBlur={handleSaveInstructions}
                placeholder="Add instructions for this task..."
                className="w-full min-h-[80px] resize-none text-sm text-foreground/90 leading-relaxed bg-transparent focus:outline-none border-border border-2 rounded-md px-2 py-1 transition-colors"
          />
              <p className="text-xs text-muted-foreground text-left">
                Press Escape to cancel • Click outside to save
              </p>
            </div>
          ) : instructions ? (
            <p 
              onClick={() => setIsEditingInstructions(true)}
              className="text-sm text-foreground/90 whitespace-pre-wrap leading-relaxed text-left cursor-pointer px-2 py-1 -ml-2 rounded-md transition-colors duration-200 hover:bg-neutral-200 dark:hover:bg-neutral-700"
            >
              {instructions}
            </p>
          ) : (
            <p 
              onClick={() => setIsEditingInstructions(true)}
              className="text-sm text-muted-foreground cursor-pointer px-2 py-1 -ml-2 rounded-md transition-colors duration-200 hover:bg-neutral-200 dark:hover:bg-neutral-700"
            >
              Click to add instructions
            </p>
          )}
        </div>

        {/* Questions */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-medium">Questions</Label>
            <Button
              variant="outline"
              size="sm"
              onClick={handleAddQuestion}
              className="cursor-pointer h-7 text-xs"
            >
              <HugeiconsIcon icon={Add01Icon} size={12} />
              Add
            </Button>
          </div>
          
          {questions.length === 0 ? (
            <div className="py-6 text-center border-2 border-dashed border-border rounded-lg">
              <p className="text-xs text-muted-foreground">No questions added yet</p>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleAddQuestion}
                className="cursor-pointer mt-2 h-7 text-xs"
              >
                <HugeiconsIcon icon={Add01Icon} size={12} />
                Add Question
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {questions.map((question, index) => (
                <div key={question.id} className="p-3 bg-muted rounded-lg space-y-2">
                  <div className="flex items-start gap-2">
                    <span className="text-xs text-muted-foreground mt-2 w-4">{index + 1}.</span>
                    <div className="flex-1 space-y-2">
                      <Textarea
                        value={question.text}
                        onChange={(e) => handleUpdateQuestion(question.id, { text: e.target.value })}
                        placeholder="Enter your question..."
                        className="min-h-[50px] resize-none text-sm"
                      />
                      <select
                        value={question.type}
                        onChange={(e) => handleUpdateQuestion(question.id, { type: e.target.value as TaskQuestion["type"] })}
                        className="text-xs border border-border rounded-md px-2 py-1.5 bg-background w-full cursor-pointer"
                      >
                        <option value="text">Text response</option>
                        <option value="rating">Rating (1-5)</option>
                        <option value="choice">Multiple choice</option>
                        <option value="datetime">Date & Time</option>
                      </select>
                      
                      {/* Options for Multiple choice */}
                      {question.type === "choice" && (
                        <div className="space-y-2 pt-2 border-t border-border">
                          <Label className="text-xs">Options</Label>
                          {(question.options || []).map((option, optIndex) => (
                            <div key={optIndex} className="flex gap-2 items-center">
                              <Input
                                value={option}
                                onChange={(e) => {
                                  const newOptions = [...(question.options || [])];
                                  newOptions[optIndex] = e.target.value;
                                  handleUpdateQuestion(question.id, { options: newOptions });
                                }}
                                placeholder={`Option ${optIndex + 1}`}
                                className="h-7 text-xs"
                              />
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  const newOptions = (question.options || []).filter((_, i) => i !== optIndex);
                                  handleUpdateQuestion(question.id, { options: newOptions });
                                }}
                                className="size-6 cursor-pointer text-muted-foreground hover:text-destructive shrink-0"
                              >
                                <HugeiconsIcon icon={Cancel01Icon} size={10} />
                              </Button>
                            </div>
                          ))}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const newOptions = [...(question.options || []), ""];
                              handleUpdateQuestion(question.id, { options: newOptions });
                            }}
                            className="cursor-pointer w-full h-7 text-xs"
                          >
                            <HugeiconsIcon icon={Add01Icon} size={10} />
                            Add Option
                          </Button>
                        </div>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveQuestion(question.id)}
                      className="size-6 cursor-pointer text-muted-foreground hover:text-destructive shrink-0"
                    >
                      <HugeiconsIcon icon={Cancel01Icon} size={12} />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  // Layout based on task type
  if (isMediaType || isPrototypeType) {
    return (
      <div className="relative flex flex-col lg:flex-row flex-1 min-h-0 shadow-md group/slide">
        {/* Delete button - visible on hover */}
        {onDelete && (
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
                <TooltipContent>Delete task</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        )}
        
        {/* Left Panel - Media/Prototype (slightly lighter) */}
        <div className="lg:w-[60%] bg-neutral-50 dark:bg-neutral-700">
          {isMediaType ? renderMediaSection() : renderPrototypeSection()}
        </div>
        
        {/* Right Panel - Instructions & Questions */}
        <div className="lg:w-[40%] border-t lg:border-t-0 lg:border-l border-border/30 bg-neutral-100 dark:bg-neutral-800">
          {renderRightSection()}
        </div>
      </div>
    );
  }

  // Questionnaire type - centered with max-width
  return (
    <div className="relative flex-1 min-h-0 bg-neutral-100 dark:bg-neutral-800 shadow-md flex p-8 overflow-y-auto group/slide">
      {/* Delete button - visible on hover */}
      {onDelete && (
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
              <TooltipContent>Delete task</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      )}
      <div className="w-full max-w-xl mx-auto">
        {renderRightSection()}
      </div>
    </div>
  );
}

