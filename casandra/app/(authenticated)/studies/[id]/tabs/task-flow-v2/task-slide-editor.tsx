"use client";

import { useState, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Image01Icon,
  PlayIcon,
  CurvyRightDirectionIcon,
  Add01Icon,
  Cancel01Icon,
  Loading03Icon,
  ArrowReloadHorizontalIcon,
} from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { TaskFlowNode, TaskQuestion, MediaItem } from "./types";

interface TaskSlideEditorProps {
  task: TaskFlowNode;
  studyId: string;
  onSave: (updates: Partial<TaskFlowNode["data"]>) => void;
}

export function TaskSlideEditor({ task, studyId, onSave }: TaskSlideEditorProps) {
  const [instructions, setInstructions] = useState(task.data.instructions || "");
  const [questions, setQuestions] = useState<TaskQuestion[]>(task.data.questions || []);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>(task.data.mediaItems || []);
  const [prototypeUrl, setPrototypeUrl] = useState(task.data.prototypeUrl || "");
  const [newMediaUrl, setNewMediaUrl] = useState("");
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [isReplacingMedia, setIsReplacingMedia] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const isMediaType = task.data.type === "media";
  const isPrototypeType = task.data.type === "prototype";
  const hasMedia = isMediaType && mediaItems.length > 0;
  const hasPrototype = isPrototypeType && prototypeUrl;

  // Auto-save on change
  const handleSave = (updates: Partial<TaskFlowNode["data"]>) => {
    onSave(updates);
  };

  // Media handling
  const handleAddMediaFromUrl = () => {
    if (!newMediaUrl.trim()) return;
    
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

  // Render media upload/preview section
  const renderMediaSection = () => {
    if (hasMedia) {
      // Show existing media with change button
      const activeItem = mediaItems[0];
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          {activeItem.type === "video" ? (
            <video
              src={activeItem.url}
              className="max-w-full max-h-full rounded-lg object-contain"
              poster={activeItem.thumbnail}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={activeItem.url}
              alt=""
              className="max-w-full max-h-full rounded-lg object-contain"
            />
          )}
          
          {/* Media list thumbnails */}
          {mediaItems.length > 1 && (
            <div className="absolute bottom-16 left-1/2 -translate-x-1/2 flex gap-2 p-2 rounded-lg bg-black/50 backdrop-blur-sm">
              {mediaItems.map((item, index) => (
                <div
                  key={item.id}
                  className={cn(
                    "relative w-12 h-9 rounded overflow-hidden border-2 transition-all",
                    index === 0 ? "border-white" : "border-transparent opacity-60"
                  )}
                >
                  {item.type === "video" ? (
                    <div className="w-full h-full bg-muted flex items-center justify-center">
                      <HugeiconsIcon icon={PlayIcon} size={12} className="text-white" />
                    </div>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.thumbnail || item.url} alt="" className="w-full h-full object-cover" />
                  )}
                </div>
              ))}
            </div>
          )}
          
          {/* Change button */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setIsReplacingMedia(true);
                fileInputRef.current?.click();
              }}
              className="cursor-pointer gap-2"
            >
              <HugeiconsIcon icon={ArrowReloadHorizontalIcon} size={14} />
              Change Media
            </Button>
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
    }

    // Show upload UI
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-6 gap-4">
        {/* Upload dropzone */}
        <div
          className="w-full max-w-md border-2 border-dashed border-border rounded-xl p-8 text-center cursor-pointer transition-colors hover:border-primary/50 hover:bg-muted/30"
          onClick={() => fileInputRef.current?.click()}
        >
          {uploadingMedia ? (
            <div className="flex items-center justify-center gap-3 py-4">
              <HugeiconsIcon icon={Loading03Icon} size={24} className="animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Uploading...</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="size-12 rounded-full bg-muted flex items-center justify-center">
                <HugeiconsIcon icon={Image01Icon} size={24} className="text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Click to upload</p>
                <p className="text-xs text-muted-foreground mt-1">PNG, JPG, GIF, MP4, WebM up to 100MB</p>
              </div>
            </div>
          )}
        </div>
        
        {/* URL input */}
        <div className="w-full max-w-md">
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
            <div className="flex-1 h-px bg-border" />
            <span>or paste URL</span>
            <div className="flex-1 h-px bg-border" />
          </div>
          <div className="flex gap-2">
            <Input
              value={newMediaUrl}
              onChange={(e) => setNewMediaUrl(e.target.value)}
              placeholder="https://..."
              onKeyDown={(e) => e.key === "Enter" && handleAddMediaFromUrl()}
              className="text-sm"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={handleAddMediaFromUrl}
              disabled={!newMediaUrl.trim()}
              className="cursor-pointer shrink-0"
            >
              Add
            </Button>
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
    if (hasPrototype) {
      const embedUrl = prototypeUrl.includes("<iframe")
        ? prototypeUrl.match(/src=["']([^"']+)["']/)?.[1] || ""
        : prototypeUrl;
      
      const isValid = embedUrl.includes("embed.figma.com");
      
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          {isValid ? (
            <iframe
              src={embedUrl}
              className="w-full h-full rounded-lg border-0"
              allowFullScreen
            />
          ) : (
            <div className="flex flex-col items-center gap-3 text-muted-foreground">
              <HugeiconsIcon icon={CurvyRightDirectionIcon} size={48} />
              <p className="text-sm">Figma Prototype</p>
              <p className="text-xs text-center max-w-[200px]">
                {prototypeUrl ? "Invalid embed code" : "Paste Figma embed code"}
              </p>
            </div>
          )}
          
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

    // Show embed input UI
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-6 gap-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="size-12 rounded-full bg-purple-500/10 flex items-center justify-center">
            <HugeiconsIcon icon={CurvyRightDirectionIcon} size={24} className="text-purple-500" />
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">Figma Prototype</p>
            <p className="text-xs text-muted-foreground mt-1">Paste the embed code from Figma</p>
          </div>
        </div>
        
        <div className="w-full max-w-md space-y-3">
          <Textarea
            value={prototypeUrl}
            onChange={(e) => {
              setPrototypeUrl(e.target.value);
              handleSave({ prototypeUrl: e.target.value });
            }}
            placeholder='<iframe src="https://embed.figma.com/proto/..." allowfullscreen></iframe>'
            className="min-h-[100px] resize-none font-mono text-xs"
          />
          <p className="text-xs text-muted-foreground">
            In Figma: Share → Get embed code → Copy the iframe
          </p>
        </div>
      </div>
    );
  };

  // Render right section (instructions + questions)
  const renderRightSection = () => {
    return (
      <div className="h-full overflow-y-auto p-5 space-y-5">
        {/* Instructions */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Instructions</Label>
          <Textarea
            value={instructions}
            onChange={(e) => {
              setInstructions(e.target.value);
              handleSave({ instructions: e.target.value });
            }}
            placeholder="Enter instructions for this task..."
            className="min-h-[80px] resize-none text-sm"
          />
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
                <div key={question.id} className="p-3 bg-muted/50 rounded-lg space-y-2">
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
        
        {/* Existing media list for media type */}
        {isMediaType && mediaItems.length > 1 && (
          <div className="space-y-2 pt-3 border-t border-border">
            <Label className="text-xs font-medium">Media Items ({mediaItems.length})</Label>
            <div className="space-y-2">
              {mediaItems.map((item, index) => (
                <div key={item.id} className="flex items-center gap-3 p-2 rounded-lg border border-border bg-muted/30 group">
                  <div className="relative w-12 h-9 rounded overflow-hidden shrink-0 bg-neutral-200 dark:bg-neutral-800">
                    {item.type === "video" ? (
                      <div className="w-full h-full flex items-center justify-center">
                        <HugeiconsIcon icon={PlayIcon} size={12} className="text-muted-foreground" />
                      </div>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.thumbnail || item.url} alt="" className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-foreground truncate">
                      {item.type === "video" ? "Video" : "Image"} {index + 1}
                    </p>
                  </div>
                  <button
                    onClick={() => handleRemoveMediaItem(item.id)}
                    className="size-6 rounded flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer hover:bg-destructive/10 text-destructive"
                  >
                    <HugeiconsIcon icon={Cancel01Icon} size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Layout based on task type
  if (isMediaType || isPrototypeType) {
    return (
      <div className="flex flex-col lg:flex-row flex-1 min-h-0 bg-black">
        {/* Left Panel - Media/Prototype */}
        <div className="lg:w-[60%] bg-black flex items-center justify-center">
          {isMediaType ? renderMediaSection() : renderPrototypeSection()}
        </div>
        
        {/* Right Panel - Instructions & Questions */}
        <div className="lg:w-[40%] border-t lg:border-t-0 lg:border-l border-border/30 bg-black">
          {renderRightSection()}
        </div>
      </div>
    );
  }

  // Questionnaire type - full width
  return (
    <div className="flex-1 min-h-0 bg-black">
      {renderRightSection()}
    </div>
  );
}

