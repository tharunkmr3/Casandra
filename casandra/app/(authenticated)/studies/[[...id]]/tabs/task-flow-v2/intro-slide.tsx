"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { 
  RefreshIcon, 
  Image01Icon, 
  SparklesIcon,
  UploadCircle01Icon,
  ClipboardIcon,
  Delete02Icon,
  LayoutLeftIcon,
  LayoutAlignTopIcon,
  Copy01Icon,
} from "@hugeicons/core-free-icons";
import Image from "next/image";
import { api, type Study } from "@/lib/api";
import { GenerativeCardBg } from "@/components/ui/generative-card-bg";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { 
  ContextMenu, 
  ContextMenuContent, 
  ContextMenuItem, 
  ContextMenuSeparator, 
  ContextMenuTrigger 
} from "@/components/ui/context-menu";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";

type CoverType = "generative" | "media";
type IntroLayout = "split" | "single";

// Hook for auto-expanding textareas
function useAutoResize(
  ref: React.RefObject<HTMLTextAreaElement | null>,
  value: string,
  minHeight: number = 100,
  maxHeight: number = 200
) {
  useEffect(() => {
    const textarea = ref.current;
    if (!textarea) return;
    
    // Reset height to auto to get accurate scrollHeight
    textarea.style.height = 'auto';
    
    // Get the scroll height (content height)
    const scrollHeight = textarea.scrollHeight;
    
    // Calculate new height within bounds
    const newHeight = Math.min(Math.max(scrollHeight, minHeight), maxHeight);
    textarea.style.height = `${newHeight}px`;
    
    // Enable scrolling if content exceeds max height
    if (scrollHeight > maxHeight) {
      textarea.style.overflowY = 'auto';
    } else {
      textarea.style.overflowY = 'hidden';
    }
  }, [ref, value, minHeight, maxHeight]);
}

interface IntroSlideProps {
  study: Study;
  totalTasks: number;
  onUpdate?: () => void;
}

export function IntroSlide({ study, totalTasks, onUpdate }: IntroSlideProps) {
  const [welcomeMessage, setWelcomeMessage] = useState(study.welcome_message || "");
  const [instructions, setInstructions] = useState(study.instructions || "");
  const [backgroundSeed, setBackgroundSeed] = useState(study.background_seed || study.id);
  const [isEditingWelcome, setIsEditingWelcome] = useState(false);
  const [isEditingInstructions, setIsEditingInstructions] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const welcomeInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  
  // Cover image state
  const [coverType, setCoverType] = useState<CoverType>(study.cover_type || "generative");
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(study.cover_image_url || null);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [coverImageLoaded, setCoverImageLoaded] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Layout state
  const [introLayout, setIntroLayout] = useState<IntroLayout>(study.intro_layout || "split");

  // Sync with study prop changes
  useEffect(() => {
    setWelcomeMessage(study.welcome_message || "");
    setInstructions(study.instructions || "");
    setBackgroundSeed(study.background_seed || study.id);
    setCoverType(study.cover_type || "generative");
    setCoverImageUrl(study.cover_image_url || null);
    setIntroLayout(study.intro_layout || "split");
  }, [study.welcome_message, study.instructions, study.background_seed, study.id, study.cover_type, study.cover_image_url, study.intro_layout]);

  // Focus inputs when editing starts
  useEffect(() => {
    if (isEditingWelcome && welcomeInputRef.current) {
      welcomeInputRef.current.focus();
    }
  }, [isEditingWelcome]);

  useEffect(() => {
    if (isEditingInstructions && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isEditingInstructions]);
  
  // Auto-resize for instructions textarea
  useAutoResize(textareaRef, instructions, 100, 200);

  const handleSaveWelcome = useCallback(async () => {
    if (welcomeMessage === study.welcome_message) {
      setIsEditingWelcome(false);
      return;
    }

    setIsSaving(true);
    try {
      await api.updateStudy(study.id, { welcome_message: welcomeMessage });
      onUpdate?.();
    } catch (error) {
      console.error("Failed to save welcome message:", error);
      setWelcomeMessage(study.welcome_message || "");
    } finally {
      setIsSaving(false);
      setIsEditingWelcome(false);
    }
  }, [welcomeMessage, study.welcome_message, study.id, onUpdate]);

  const handleSaveInstructions = useCallback(async () => {
    if (instructions === study.instructions) {
      setIsEditingInstructions(false);
      return;
    }

    setIsSaving(true);
    try {
      await api.updateStudy(study.id, { instructions });
      onUpdate?.();
    } catch (error) {
      console.error("Failed to save instructions:", error);
      setInstructions(study.instructions || "");
    } finally {
      setIsSaving(false);
      setIsEditingInstructions(false);
    }
  }, [instructions, study.instructions, study.id, onUpdate]);

  const handleWelcomeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setWelcomeMessage(study.welcome_message || "");
      setIsEditingWelcome(false);
    } else if (e.key === "Enter") {
      handleSaveWelcome();
    }
  };

  const handleInstructionsKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape") {
      setInstructions(study.instructions || "");
      setIsEditingInstructions(false);
    }
  };

  const handleRegenerateBackground = async () => {
    setIsRegenerating(true);
    const newSeed = `${study.id}-${Date.now()}`;
    setBackgroundSeed(newSeed);
    
    try {
      await api.updateStudy(study.id, { background_seed: newSeed });
      onUpdate?.();
    } catch (error) {
      console.error("Failed to save background:", error);
      setBackgroundSeed(study.background_seed || study.id);
    } finally {
      setIsRegenerating(false);
    }
  };

  // Handle cover type change
  const handleCoverTypeChange = async (newType: CoverType) => {
    setCoverType(newType);
    try {
      await api.updateStudy(study.id, { cover_type: newType });
      onUpdate?.();
    } catch (error) {
      console.error("Failed to save cover type:", error);
      setCoverType(study.cover_type || "generative");
    }
  };

  // Handle cover image upload
  const handleCoverImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file");
      return;
    }

    setIsUploadingCover(true);
    setCoverImageLoaded(false);
    const token = localStorage.getItem("access_token");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("studyId", study.id);
      formData.append("nodeId", "intro-slide");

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

      const uploadedUrl = response.ok && result.success && result.data ? result.data.url : URL.createObjectURL(file);
      setCoverImageUrl(uploadedUrl);

      // Save to study
      await api.updateStudy(study.id, { cover_image_url: uploadedUrl });
      onUpdate?.();
      toast.success("Cover image uploaded");
    } catch (error) {
      console.error("Upload error:", error);
      toast.error("Failed to upload cover image");
    } finally {
      setIsUploadingCover(false);
      if (event.target) {
        event.target.value = "";
      }
    }
  };

  // Handle paste cover image
  const handlePasteCoverImage = async () => {
    try {
      const clipboardItems = await navigator.clipboard.read();
      
      for (const item of clipboardItems) {
        const imageType = item.types.find(type => type.startsWith('image/'));
        if (imageType) {
          const blob = await item.getType(imageType);
          const file = new File([blob], `cover-image-${Date.now()}.png`, { type: imageType });
          
          const dataTransfer = new DataTransfer();
          dataTransfer.items.add(file);
          const fakeEvent = {
            target: { files: dataTransfer.files, value: '' }
          } as unknown as React.ChangeEvent<HTMLInputElement>;
          
          await handleCoverImageUpload(fakeEvent);
          return;
        }
      }
      
      toast.error("No image found in clipboard");
    } catch (error) {
      console.error('Failed to paste from clipboard:', error);
      toast.error("Failed to paste image from clipboard");
    }
  };

  // Handle remove cover image
  const handleRemoveCoverImage = async () => {
    setCoverImageUrl(null);
    setCoverImageLoaded(false);
    try {
      await api.updateStudy(study.id, { cover_image_url: null });
      onUpdate?.();
      toast.success("Cover image removed");
    } catch (error) {
      console.error("Failed to remove cover image:", error);
      setCoverImageUrl(study.cover_image_url || null);
    }
  };

  // Handle replace cover image
  const handleReplaceCoverImage = () => {
    fileInputRef.current?.click();
  };

  // Handle copy cover image
  const handleCopyCoverImage = async () => {
    if (!coverImageUrl) return;
    
    try {
      const response = await fetch(coverImageUrl);
      const blob = await response.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ [blob.type]: blob })
      ]);
      toast.success("Cover image copied to clipboard");
    } catch (error) {
      console.error("Failed to copy cover image:", error);
      toast.error("Failed to copy cover image");
    }
  };

  // Handle layout change
  const handleLayoutChange = async (newLayout: IntroLayout) => {
    setIntroLayout(newLayout);
    try {
      await api.updateStudy(study.id, { intro_layout: newLayout });
      onUpdate?.();
    } catch (error) {
      console.error("Failed to save layout:", error);
      setIntroLayout(study.intro_layout || "split");
    }
  };

  return (
    <div className="h-full flex flex-col bg-background overflow-hidden rounded-lg border-[0.5px] border-neutral-700">
      {/* Hidden file input for cover image upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleCoverImageUpload}
        className="hidden"
      />
      
      {/* Header Bar */}
      <div className="flex items-center justify-between px-2 py-1.5 bg-neutral-100 dark:bg-neutral-800 border-b border-border z-10">
        {/* Left - Cover type toggle and actions (only in split layout) or Title (in single layout) */}
        <div className="flex items-center gap-1.5">
          {/* Show slide title when in single layout */}
          {introLayout === "single" && (
            <span className="text-xs font-medium text-foreground/80 px-1.5">Intro</span>
          )}
          {/* Cover Type Toggle - only show in split layout */}
          {introLayout === "split" && (
          <>
          <div className="flex items-center gap-px p-px h-[28px]">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => handleCoverTypeChange("generative")}
                    className={cn(
                      "flex items-center gap-1.5 px-2.5 h-[26px] rounded-sm transition-all cursor-pointer text-xs font-medium hover:bg-neutral-700/50",
                      coverType === "generative" 
                        ? "text-blue-500" 
                        : "text-neutral-300 hover:text-foreground"
                    )}
                  >
                    <HugeiconsIcon icon={SparklesIcon} size={14} />
                    <span>Generative</span>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Use generative background</TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => handleCoverTypeChange("media")}
                    className={cn(
                      "flex items-center gap-1.5 px-2.5 h-[26px] rounded-sm transition-all cursor-pointer text-xs font-medium hover:bg-neutral-700/50",
                      coverType === "media" 
                        ? "text-blue-500" 
                        : "text-neutral-300 hover:text-foreground"
                    )}
                  >
                    <HugeiconsIcon icon={Image01Icon} size={14} />
                    <span>Cover Image</span>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Use custom cover image</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          
          {/* Media Actions - shown when coverType is media */}
          {coverType === "media" && (
            <>
              <div className="w-px h-4 bg-border/50" />
              <div className="flex items-center gap-px p-px h-[28px]">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploadingCover}
                        className="flex items-center gap-1.5 px-2.5 h-[26px] rounded-sm transition-all cursor-pointer text-neutral-300 hover:text-foreground hover:bg-neutral-700 text-xs font-medium disabled:opacity-50"
                      >
                        <HugeiconsIcon icon={UploadCircle01Icon} size={14} />
                        <span>{coverImageUrl ? "Change Cover" : "Upload"}</span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">{coverImageUrl ? "Change cover image" : "Upload cover image"}</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
                <div className="w-px h-4 bg-border/50" />
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        onClick={handlePasteCoverImage}
                        disabled={isUploadingCover}
                        className="flex items-center gap-1.5 px-2.5 h-[26px] rounded-sm transition-all cursor-pointer text-neutral-300 hover:text-foreground hover:bg-neutral-700 text-xs font-medium disabled:opacity-50"
                      >
                        <HugeiconsIcon icon={ClipboardIcon} size={14} />
                        <span>Paste</span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">Paste image from clipboard</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
                {/* Copy - only shown when there's an image */}
                {coverImageUrl && (
                  <>
                    <div className="w-px h-4 bg-border/50" />
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            onClick={handleCopyCoverImage}
                            disabled={isUploadingCover}
                            className="flex items-center gap-1.5 px-2.5 h-[26px] rounded-sm transition-all cursor-pointer text-neutral-300 hover:text-foreground hover:bg-neutral-700 text-xs font-medium disabled:opacity-50"
                          >
                            <HugeiconsIcon icon={Copy01Icon} size={14} />
                            <span>Copy</span>
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">Copy cover image to clipboard</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </>
                )}
              </div>
              
              {/* Remove button - shown when there's an image */}
              {coverImageUrl && (
                <>
                  <div className="w-px h-4 bg-border/50" />
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          onClick={handleRemoveCoverImage}
                          disabled={isUploadingCover}
                          className="flex items-center justify-center w-7 h-[26px] rounded-sm transition-all cursor-pointer text-muted-foreground hover:text-destructive hover:bg-neutral-700 disabled:opacity-50"
                        >
                          <HugeiconsIcon icon={Delete02Icon} size={14} />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">Remove cover image</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </>
              )}
            </>
          )}
          </>
          )}
        </div>
        
        {/* Right - Layout toggle */}
        <div className="flex items-center">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => handleLayoutChange("single")}
                  className={cn(
                    "flex items-center justify-center w-7 h-7 rounded-sm transition-all cursor-pointer hover:bg-neutral-700",
                    introLayout === "single" 
                      ? "text-blue-400" 
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <HugeiconsIcon icon={LayoutAlignTopIcon} size={14} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Single view (Content only)</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => handleLayoutChange("split")}
                  className={cn(
                    "flex items-center justify-center w-7 h-7 rounded-sm transition-all cursor-pointer hover:bg-neutral-700",
                    introLayout === "split" 
                      ? "text-blue-400" 
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <HugeiconsIcon icon={LayoutLeftIcon} size={14} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Split view (Cover + Content)</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>
      
      {/* Slide Content */}
      <div className="flex-1 min-h-0 flex flex-row">
        {/* Left Panel - Generative Background or Cover Image (only in split layout) */}
        {introLayout === "split" && (
        <div className="w-[60%] relative overflow-hidden group/bg">
          {coverType === "generative" ? (
            <>
          <GenerativeCardBg seed={backgroundSeed} />
          {/* Regenerate button - visible on hover */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={handleRegenerateBackground}
                  disabled={isRegenerating}
                  className="absolute top-3 right-3 z-10 p-2 rounded-md bg-white/10 backdrop-blur-sm text-white/70 hover:bg-white/20 hover:text-white opacity-0 group-hover/bg:opacity-100 transition-all cursor-pointer disabled:opacity-50"
                >
                  <HugeiconsIcon 
                    icon={RefreshIcon} 
                    size={14} 
                    className={isRegenerating ? "animate-spin" : ""} 
                  />
                </button>
              </TooltipTrigger>
                  <TooltipContent side="bottom">Regenerate background</TooltipContent>
            </Tooltip>
          </TooltipProvider>
            </>
          ) : coverImageUrl ? (
            <ContextMenu>
              <ContextMenuTrigger asChild>
                <div 
                  className="w-full h-full relative cursor-pointer"
                  onClick={handleReplaceCoverImage}
                >
                  {!coverImageLoaded && (
                    <Skeleton className="absolute inset-0" />
                  )}
                  <Image
                    src={coverImageUrl}
                    alt="Cover"
                    fill
                    className={cn(
                      "object-cover transition-opacity duration-300",
                      coverImageLoaded ? "opacity-100" : "opacity-0"
                    )}
                    onLoad={() => setCoverImageLoaded(true)}
                    onError={() => {
                      setCoverImageLoaded(true);
                      toast.error("Failed to load cover image");
                    }}
                    unoptimized
                  />
                  {isUploadingCover && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                      <div className="flex items-center gap-2 text-white">
                        <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent" />
                        <span className="text-sm">Uploading...</span>
                      </div>
                    </div>
                  )}
                </div>
              </ContextMenuTrigger>
              <ContextMenuContent>
                <ContextMenuItem onClick={handleReplaceCoverImage}>
                  <HugeiconsIcon icon={UploadCircle01Icon} size={14} />
                  <span>Change Cover</span>
                </ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem onClick={handleCopyCoverImage}>
                  <HugeiconsIcon icon={Copy01Icon} size={14} />
                  <span>Copy</span>
                </ContextMenuItem>
                <ContextMenuItem onClick={handlePasteCoverImage}>
                  <HugeiconsIcon icon={ClipboardIcon} size={14} />
                  <span>Paste</span>
                </ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem onClick={handleRemoveCoverImage} variant="destructive">
                  <HugeiconsIcon icon={Delete02Icon} size={14} />
                  <span>Remove</span>
                </ContextMenuItem>
              </ContextMenuContent>
            </ContextMenu>
          ) : (
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="w-full h-full flex items-center justify-center cursor-pointer group/empty"
              style={{
                backgroundImage: 'url(/bg_empty_state.svg)',
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
              {isUploadingCover && (
                <div className="flex items-center justify-center gap-3 bg-background/60 backdrop-blur-sm rounded-lg px-6 py-4">
                  <div className="animate-spin rounded-full h-5 w-5 border-2 border-muted-foreground border-t-transparent" />
                  <p className="text-sm text-muted-foreground">Uploading...</p>
                </div>
              )}
            </div>
          )}
        </div>
        )}

        {/* Right Panel - Content */}
        <div className={cn(
          "flex items-center justify-center p-12 bg-neutral-100 dark:bg-neutral-800",
          introLayout === "split" ? "w-[40%]" : "w-full"
        )}>
          <div className="w-full max-w-md space-y-4 px-4">
            {/* Welcome Message - Editable */}
            <div className="text-left">
              {isEditingWelcome ? (
                <input
                  ref={welcomeInputRef}
                  type="text"
                  value={welcomeMessage}
                  onChange={(e) => setWelcomeMessage(e.target.value)}
                  onKeyDown={handleWelcomeKeyDown}
                  onBlur={handleSaveWelcome}
                  placeholder="Welcome message..."
                  className="text-2xl font-semibold w-full bg-transparent border-0 border-b border-b-foreground/30 focus:border-b-foreground focus:outline-none py-1 px-0 transition-colors"
                  disabled={isSaving}
                />
              ) : (
                <h1
                  onClick={() => setIsEditingWelcome(true)}
                  className="text-2xl font-semibold text-foreground cursor-pointer px-2 py-1 -ml-2 rounded-md transition-colors duration-200 hover:bg-neutral-200 dark:hover:bg-neutral-700"
                >
                  {welcomeMessage || "Welcome to our study!"}
                </h1>
              )}
            </div>

            {/* Instructions - Editable */}
            <div className="space-y-2">
              {isEditingInstructions ? (
                <div className="space-y-2">
                  <textarea
                    ref={textareaRef}
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    onKeyDown={handleInstructionsKeyDown}
                    onBlur={handleSaveInstructions}
                    placeholder="Add instructions for participants..."
                    className="w-full resize-none text-sm text-foreground/90 leading-relaxed bg-transparent focus:outline-none border-border border-2 rounded-md px-2 py-1 transition-colors overflow-hidden"
                    style={{ minHeight: '100px' }}
                    disabled={isSaving}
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
                  Click to add instructions for participants
                </p>
              )}
            </div>

            {/* Study Stats */}
            <div className="flex justify-start gap-4 text-sm w-full">
              <div className="text-left">
                <span className="text-muted-foreground font-medium">Tasks</span> <span className="font-medium text-foreground ml-1">{totalTasks}</span>
              </div>
              <div className="text-left">
                <span className="text-muted-foreground font-medium">Est. time</span> <span className="font-medium text-foreground ml-1">{Math.max(totalTasks * 2, 5)} min</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

