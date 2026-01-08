"use client";

import { useState, useEffect, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { InformationCircleIcon, RefreshIcon } from "@hugeicons/core-free-icons";
import { api, type Study } from "@/lib/api";
import { GenerativeCardBg } from "@/components/ui/generative-card-bg";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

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

  // Sync with study prop changes
  useEffect(() => {
    setWelcomeMessage(study.welcome_message || "");
    setInstructions(study.instructions || "");
    setBackgroundSeed(study.background_seed || study.id);
  }, [study.welcome_message, study.instructions, study.background_seed, study.id]);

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

  const handleSaveWelcome = async () => {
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
  };

  const handleSaveInstructions = async () => {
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
  };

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

  return (
    <div className="aspect-video border-b border-border rounded-md overflow-hidden flex flex-col bg-background">
      {/* Slide Header */}
      <div className="py-1 flex items-center justify-between bg-background/50 shrink-0">
        <div className="flex items-center gap-1">
          <div className="flex items-center justify-center size-4 rounded-sm bg-blue-500/10 text-blue-500">
            <HugeiconsIcon icon={InformationCircleIcon} size={10} />
          </div>
          <div>
            <h3 className="font-semibold text-[12px] text-foreground">Introduction</h3>
          </div>
        </div>
        <span className="text-[12px] text-muted-foreground">
          {totalTasks} tasks to complete
        </span>
      </div>

      {/* Slide Content - Split Layout */}
      <div className="flex-1 min-h-0 flex flex-row shadow-md">
        {/* Left Panel - Generative Background */}
        <div className="w-[60%] relative overflow-hidden group/bg">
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
              <TooltipContent>Regenerate background</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        {/* Right Panel - Content */}
        <div className="w-[40%] flex items-center justify-center p-12 bg-neutral-100 dark:bg-neutral-800">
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
                    className="w-full min-h-[100px] resize-none text-sm text-foreground/90 leading-relaxed bg-transparent focus:outline-none border-border border-2 rounded-md px-2 py-1 transition-colors"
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

