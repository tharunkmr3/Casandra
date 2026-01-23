"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { GiftIcon, CheckmarkCircle02Icon, Time02Icon } from "@hugeicons/core-free-icons";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCurrencySymbol } from "@/lib/currencies";
import type { Study } from "@/lib/api";

interface CompletedSlideProps {
  study: Study;
  rewardText: string;
}

export function CompletedSlide({ study, rewardText }: CompletedSlideProps) {
  const hasReward = study.reward_amount && study.reward_amount > 0;
  const currencySymbol = getCurrencySymbol(study.reward_currency || "USD");
  const formattedReward = hasReward
    ? `${currencySymbol}${study.reward_amount?.toFixed(2)} ${study.reward_currency || "USD"}`
    : rewardText;

  return (
    <div className="h-full flex flex-col bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center space-y-6 max-w-md">
          <div className="inline-flex items-center justify-center size-16 rounded-full bg-green-500/10">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={32} className="text-green-500" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold">Thank you!</h1>
            <p className="text-muted-foreground">
              Your responses have been submitted successfully.
            </p>
          </div>

          {/* Reward Card */}
          {hasReward && (
            <div className="p-5 bg-amber-500/5 border-[0.5px] border-amber-500/20 rounded-lg space-y-4">
              <div className="flex items-center gap-3 justify-center">
                <div className="size-10 rounded-full bg-amber-500/10 flex items-center justify-center shrink-0">
                  <HugeiconsIcon icon={GiftIcon} size={20} className="text-amber-600 dark:text-amber-400" />
                </div>
                <div className="text-left">
                  <p className="text-xs text-muted-foreground">Your reward</p>
                  <p className="font-semibold text-amber-600 dark:text-amber-400">
                    {formattedReward}
                  </p>
                </div>
              </div>

              {/* Approval pending message */}
              <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-md">
                <HugeiconsIcon icon={Time02Icon} size={16} className="text-muted-foreground shrink-0" />
                <p className="text-xs text-muted-foreground text-left">
                  Your reward has been submitted for approval. Once approved, you can redeem it as cash or a gift card.
                </p>
              </div>

              <Button className="w-full cursor-pointer" variant="outline" asChild>
                <Link href="/rewards">
                  View My Rewards
                  <ChevronRight className="size-4" />
                </Link>
              </Button>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            You can safely close this window
          </p>
        </div>
      </div>
    </div>
  );
}
