"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { api, type Study } from "@/lib/api";
import { toast } from "sonner";

export type CoverType = "generative" | "media";
export type IntroLayout = "form" | "split" | "media";

interface UseIntroSlideProps {
  study: Study;
  onUpdate?: () => void;
}

export function useIntroSlide({ study, onUpdate }: UseIntroSlideProps) {
  const [welcomeMessage, setWelcomeMessage] = useState(study.welcome_message || "");
  const [instructions, setInstructions] = useState(study.instructions || "");
  const [backgroundSeed, setBackgroundSeed] = useState(study.background_seed || study.id);
  const [isEditingWelcome, setIsEditingWelcome] = useState(false);
  const [isEditingInstructions, setIsEditingInstructions] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const welcomeTextareaRef = useRef<HTMLTextAreaElement>(null);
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
  }, [
    study.welcome_message,
    study.instructions,
    study.background_seed,
    study.id,
    study.cover_type,
    study.cover_image_url,
    study.intro_layout,
  ]);

  // Focus inputs when editing starts
  useEffect(() => {
    if (isEditingWelcome && welcomeTextareaRef.current) {
      welcomeTextareaRef.current.focus();
      const len = welcomeTextareaRef.current.value.length;
      welcomeTextareaRef.current.setSelectionRange(len, len);
    }
  }, [isEditingWelcome]);

  useEffect(() => {
    if (isEditingInstructions && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isEditingInstructions]);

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

  const handleWelcomeKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape") {
      setWelcomeMessage(study.welcome_message || "");
      setIsEditingWelcome(false);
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

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"}/api/uploads/study-media`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        }
      );

      let result;
      try {
        result = await response.json();
      } catch {
        result = { success: false };
      }

      const uploadedUrl =
        response.ok && result.success && result.data ? result.data.url : URL.createObjectURL(file);
      setCoverImageUrl(uploadedUrl);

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

  const handlePasteCoverImage = async () => {
    // Check if clipboard API is available
    if (!navigator.clipboard?.read) {
      toast.error("Clipboard access not supported in this browser");
      return;
    }

    try {
      const clipboardItems = await navigator.clipboard.read();

      for (const item of clipboardItems) {
        const imageType = item.types.find((type) => type.startsWith("image/"));
        if (imageType) {
          const blob = await item.getType(imageType);
          const file = new File([blob], `cover-image-${Date.now()}.png`, { type: imageType });

          const dataTransfer = new DataTransfer();
          dataTransfer.items.add(file);
          const fakeEvent = {
            target: { files: dataTransfer.files, value: "" },
          } as unknown as React.ChangeEvent<HTMLInputElement>;

          await handleCoverImageUpload(fakeEvent);
          return;
        }
      }

      toast.error("No image found in clipboard");
    } catch (error) {
      // Handle permission denied or other errors gracefully (don't log to console)
      if (error instanceof Error && error.name === "NotAllowedError") {
        toast.error("Clipboard access denied. Please allow access or use Cmd+V.");
      } else {
        toast.error("Failed to paste image. Try using Cmd+V instead.");
      }
    }
  };

  // Handle keyboard paste (Cmd+V / Ctrl+V) for cover images
  useEffect(() => {
    const handleKeyboardPaste = async (e: ClipboardEvent) => {
      // Only handle if we're not editing text fields
      if (isEditingWelcome || isEditingInstructions) return;

      // Only handle if cover type is media
      if (coverType !== "media") return;

      const items = e.clipboardData?.items;
      if (!items) return;

      for (const item of items) {
        if (item.type.startsWith("image/")) {
          e.preventDefault();
          const blob = item.getAsFile();
          if (!blob) return;

          setIsUploadingCover(true);
          setCoverImageLoaded(false);
          const token = localStorage.getItem("access_token");

          try {
            const formData = new FormData();
            formData.append("file", blob);
            formData.append("studyId", study.id);
            formData.append("nodeId", "intro-slide");

            const response = await fetch(
              `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"}/api/uploads/study-media`,
              {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
                body: formData,
              }
            );

            let result;
            try {
              result = await response.json();
            } catch {
              result = { success: false };
            }

            const uploadedUrl =
              response.ok && result.success && result.data ? result.data.url : URL.createObjectURL(blob);
            setCoverImageUrl(uploadedUrl);

            await api.updateStudy(study.id, { cover_image_url: uploadedUrl });
            onUpdate?.();
            toast.success("Cover image uploaded");
          } catch (error) {
            console.error("Upload error:", error);
            toast.error("Failed to upload cover image");
          } finally {
            setIsUploadingCover(false);
          }
          return;
        }
      }
    };

    document.addEventListener("paste", handleKeyboardPaste);
    return () => document.removeEventListener("paste", handleKeyboardPaste);
  }, [isEditingWelcome, isEditingInstructions, coverType, study.id, onUpdate]);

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

  const handleReplaceCoverImage = () => {
    fileInputRef.current?.click();
  };

  const handleCopyCoverImage = async () => {
    if (!coverImageUrl) return;

    try {
      const response = await fetch(coverImageUrl);
      const blob = await response.blob();
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
      toast.success("Cover image copied to clipboard");
    } catch (error) {
      console.error("Failed to copy cover image:", error);
      toast.error("Failed to copy cover image");
    }
  };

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

  return {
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
  };
}
