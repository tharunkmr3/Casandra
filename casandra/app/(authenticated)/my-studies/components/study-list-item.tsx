"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CheckmarkCircle02Icon,
  Clock01Icon,
  GiftIcon,
  Cancel01Icon,
  LinkSquare02Icon,
} from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";
import { GenerativeCardBg } from "@/components/ui/generative-card-bg";
import type { StudyInvitation } from "@/lib/api";

interface StudyListItemProps {
  study: StudyInvitation;
}

export function StudyListItem({ study }: StudyListItemProps) {
  const rewardText =
    study.reward_type === "none" || !study.reward_type || !study.reward_amount || study.reward_amount === 0
      ? null
      : study.reward_type === "cash"
      ? `$${study.reward_amount.toFixed(2)} cash`
      : study.reward_type === "giftcard"
      ? `$${study.reward_amount.toFixed(2)} gift card`
      : null;

  // Determine if study is accessible (can be opened)
  const isStudyAccessible = study.study_status === "active";
  const isStudyEnded = study.study_status === "ended" || study.study_status === "archived" || study.study_status === "completed";

  const getStatusBadge = () => {
    // Study-level status takes priority
    if (isStudyEnded) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-medium bg-muted text-muted-foreground">
          <HugeiconsIcon icon={Cancel01Icon} size={10} />
          Ended
        </span>
      );
    }

    // User participation status
    if (study.status === "invited") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-medium bg-blue-500/10 text-blue-600 dark:text-blue-400">
          New
        </span>
      );
    }

    if (study.status === "started" || study.status === "viewed") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-medium bg-yellow-500/10 text-yellow-600 dark:text-yellow-400">
          <HugeiconsIcon icon={Clock01Icon} size={10} />
          In Progress
        </span>
      );
    }

    if (study.status === "completed") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-medium bg-green-500/10 text-green-600 dark:text-green-400">
          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={10} />
          Completed
        </span>
      );
    }

    return null;
  };

  const getRewardBadge = () => {
    if (!rewardText) return null;

    if (study.status === "completed" && study.reward_status === "claimed") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-medium bg-green-500/10 text-green-600 dark:text-green-400">
          <HugeiconsIcon icon={GiftIcon} size={10} />
          Claimed
        </span>
      );
    }

    if (study.status === "completed" && study.reward_status === "sent") {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-medium bg-blue-500/10 text-blue-600 dark:text-blue-400">
          <HugeiconsIcon icon={GiftIcon} size={10} />
          Sent
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
        <HugeiconsIcon icon={GiftIcon} size={10} />
        {rewardText}
      </span>
    );
  };

  return (
    <Link
      href={`/preview/study/${study.study_id}`}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "group flex items-center gap-4 py-4 cursor-pointer hover:bg-foreground/5 transition-colors -mx-4 px-4",
        !isStudyAccessible && "opacity-60"
      )}
    >
      {/* Square thumbnail */}
      <div className="relative size-14 rounded-lg overflow-hidden flex-shrink-0">
        {study.study_cover_type === "media" && study.study_cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={study.study_cover_url}
            alt={study.study_name}
            className="w-full h-full object-cover"
          />
        ) : (
          <GenerativeCardBg
            seed={study.study_background_seed || study.study_id}
            className="absolute inset-0"
          />
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <h3 className="text-sm font-medium truncate">{study.study_name}</h3>
          {getStatusBadge()}
        </div>

        {study.study_goal && (
          <p className="text-xs text-muted-foreground truncate">
            {study.study_goal}
          </p>
        )}
      </div>

      {/* Reward badge - right side */}
      <div className="flex-shrink-0">
        {getRewardBadge()}
      </div>

      {/* External link icon */}
      <HugeiconsIcon
        icon={LinkSquare02Icon}
        size={18}
        className="text-muted-foreground/40 group-hover:text-muted-foreground transition-colors flex-shrink-0"
      />
    </Link>
  );
}
