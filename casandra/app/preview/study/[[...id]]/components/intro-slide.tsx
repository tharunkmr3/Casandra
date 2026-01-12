"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { GiftIcon } from "@hugeicons/core-free-icons";
import Image from "next/image";
import { GenerativeCardBg } from "@/components/ui/generative-card-bg";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Study } from "@/lib/api";

interface ParticipantIntroSlideProps {
  study: Study;
  totalTasks: number;
  hasConsented: boolean;
  onConsentChange: (consented: boolean) => void;
  onStart: () => void;
}

export function ParticipantIntroSlide({
  study,
  totalTasks,
  hasConsented,
  onConsentChange,
  onStart,
}: ParticipantIntroSlideProps) {
  const coverType = study.cover_type || "generative";
  const coverImageUrl = study.cover_image_url;
  const introLayout = study.intro_layout || "split";
  const backgroundSeed = study.background_seed || study.id;

  // Format reward text
  const getRewardText = () => {
    if (!study) return "";
    if (study.reward_type === "none") return "No reward";
    if (study.reward_type === "cash") return `$${study.reward_amount?.toFixed(2)} cash`;
    if (study.reward_type === "giftcard") return `$${study.reward_amount?.toFixed(2)} gift card`;
    return "";
  };

  return (
    <div className="h-full flex flex-col bg-background overflow-hidden">
      {/* Slide Content */}
      <div className="flex-1 min-h-0 flex flex-row">
        {/* Left Panel - Generative Background or Cover Image (only in split layout) */}
        {introLayout === "split" && (
          <div className="w-[60%] relative overflow-hidden">
            {coverType === "generative" ? (
              <GenerativeCardBg seed={backgroundSeed} />
            ) : coverImageUrl ? (
              <div className="w-full h-full relative">
                <Image
                  src={coverImageUrl}
                  alt="Cover"
                  fill
                  className="object-cover"
                  unoptimized
                />
              </div>
            ) : (
              <div 
                className="w-full h-full flex items-center justify-center"
                style={{
                  backgroundImage: 'url(/bg_empty_state.svg)',
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}
              />
            )}
          </div>
        )}

        {/* Right Panel - Content */}
        <div className={cn(
          "flex items-center justify-center p-8 lg:p-12 bg-neutral-100 dark:bg-neutral-800",
          introLayout === "split" ? "w-[40%]" : "w-full"
        )}>
          <div className="w-full max-w-md space-y-6">
            {/* Welcome Message */}
            <div className="space-y-2">
              <h1 className="text-2xl font-semibold text-foreground">
                {study.welcome_message || study.name}
              </h1>
              {study.instructions && (
                <p className="text-sm text-foreground/80 whitespace-pre-wrap leading-relaxed">
                  {study.instructions}
                </p>
              )}
            </div>

            {/* Study Stats */}
            <div className="flex gap-6 text-sm">
              <div>
                <span className="text-muted-foreground">Tasks</span>
                <span className="font-medium text-foreground ml-2">{totalTasks}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Est. time</span>
                <span className="font-medium text-foreground ml-2">{Math.max(totalTasks * 2, 5)} min</span>
              </div>
            </div>

            {/* Reward Info */}
            {study.reward_type !== "none" && (
              <div className="flex items-center gap-4 p-4 bg-green-500/5 border-[0.5px] border-green-500/20 rounded-lg">
                <div className="size-10 rounded-full bg-green-500/10 flex items-center justify-center shrink-0">
                  <HugeiconsIcon icon={GiftIcon} size={20} className="text-green-500" />
                </div>
                <div>
                  <p className="font-medium text-green-600 dark:text-green-400">
                    {getRewardText()}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Reward upon completion
                  </p>
                </div>
              </div>
            )}

            {/* Divider */}
            <div className="border-t-[0.5px] border-border" />

            {/* Consent Section */}
            <div className="flex items-start gap-3">
              <Checkbox
                id="consent"
                checked={hasConsented}
                onCheckedChange={(checked) => onConsentChange(checked === true)}
                className="mt-0.5"
              />
              <Label 
                htmlFor="consent" 
                className="text-sm leading-relaxed cursor-pointer text-muted-foreground"
              >
                I understand that my responses will be collected and used for research purposes.
                I agree to participate in this study.
              </Label>
            </div>

            {/* Start Button */}
            <Button
              size="lg"
              onClick={onStart}
              disabled={!hasConsented}
              className="w-full cursor-pointer"
            >
              Start Study
              <ChevronRight className="size-4.5" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
