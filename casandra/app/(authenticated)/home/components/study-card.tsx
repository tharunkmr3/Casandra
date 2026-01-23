"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ChartLineData03Icon,
  MoreHorizontalIcon,
  Delete02Icon,
  Copy01Icon,
  Edit02Icon,
} from "@hugeicons/core-free-icons";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Study } from "@/lib/api";
import { ProgressiveBlur } from "@/components/motion-primitives/progressive-blur";
import { GenerativeCardBg } from "@/components/ui/generative-card-bg";
import { EditableTitle } from "./editable-title";

interface StudyCardProps {
  study: Study;
  productName: string;
  isEditing: boolean;
  isHovered: boolean;
  isPriorityImage: boolean;
  onHover: (id: string | null) => void;
  onRename: (studyId: string, newName: string) => void;
  onStartRename: (studyId: string, e: React.MouseEvent) => void;
  onDuplicate: (study: Study, e: React.MouseEvent) => void;
  onDelete: (studyId: string, e: React.MouseEvent) => void;
  onCancelEdit: () => void;
}

export function StudyCard({
  study,
  productName,
  isEditing,
  isHovered,
  isPriorityImage,
  onHover,
  onRename,
  onStartRename,
  onDuplicate,
  onDelete,
  onCancelEdit,
}: StudyCardProps) {
  const router = useRouter();

  const CardContent = (
    <div className="relative h-52 overflow-hidden">
      {study.cover_type === "media" && study.cover_image_url ? (
        <Image
          src={study.cover_image_url}
          alt=""
          fill
          className="object-cover"
          unoptimized
          priority={isPriorityImage}
        />
      ) : (
        <GenerativeCardBg seed={study.background_seed || study.id} isHovered={isHovered} />
      )}
      {/* Dark gradient overlay for text readability */}
      <div className="absolute inset-0 bg-linear-to-t from-black/70 via-black/20 to-transparent" />
      {/* Status tag - top left, visible on hover */}
      <div className="absolute top-3 left-3 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
        {study.status === "active" ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-black/50 backdrop-blur-md text-xs tabular-nums text-white">
            {study.total_responses || 0}
            {study.target_responses && (
              <span className="text-white/60">/{study.target_responses}</span>
            )}
          </span>
        ) : (
          <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-xs capitalize bg-black/50 backdrop-blur-md text-white">
            {study.status}
          </span>
        )}
      </div>
      <ProgressiveBlur
        className="pointer-events-none absolute bottom-0 left-0 h-[40%] w-full"
        blurIntensity={6}
      />
      {/* Card Content - overlaid on gradient */}
      <div className="absolute bottom-0 left-0 right-0 p-4 flex justify-between gap-1 items-end">
        <div className="flex-col flex-1 min-w-0">
          {isEditing ? (
            <EditableTitle
              studyId={study.id}
              initialName={study.name}
              isEditing={isEditing}
              onSave={onRename}
              onCancel={onCancelEdit}
            />
          ) : (
            <p className="text-sm font-medium text-white truncate">{study.name}</p>
          )}

          {/* Product name · Edited date */}
          <div className="flex items-center gap-1.5 mt-1.5">
            <span className="text-xs text-white/80 truncate">{productName}</span>
            <span className="w-1 h-1 bg-white/50 rounded-full shrink-0"></span>
            <span className="text-xs text-white/60 whitespace-nowrap">
              Edited{" "}
              {new Date(study.updated_at || study.created_at).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })}
            </span>
          </div>
        </div>
        {/* Menu button - show on hover or when open */}
        {!isEditing && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-lg"
                className="size-7 opacity-0 group-hover:opacity-100 data-[state=open]:opacity-100 data-[state=open]:bg-white/20 hover:bg-white/20 dark:hover:bg-white/10 text-white cursor-pointer transition-opacity"
                onClick={(e) => e.preventDefault()}
              >
                <HugeiconsIcon icon={MoreHorizontalIcon} size={14} strokeWidth={2} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-40 bg-background dark:bg-muted border-[0.5px] border-border"
            >
              <DropdownMenuItem
                className="cursor-pointer text-xs hover:bg-foreground/10!"
                onClick={(e) => {
                  e.preventDefault();
                  router.push(`/studies/${study.id}`);
                }}
              >
                <HugeiconsIcon icon={ChartLineData03Icon} size={14} strokeWidth={2} />
                Open
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer text-xs hover:bg-foreground/10!"
                onClick={(e) => onStartRename(study.id, e)}
              >
                <HugeiconsIcon icon={Edit02Icon} size={14} strokeWidth={2} />
                Rename
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer text-xs hover:bg-foreground/10!"
                onClick={(e) => onDuplicate(study, e)}
              >
                <HugeiconsIcon icon={Copy01Icon} size={14} strokeWidth={2} />
                Duplicate
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="cursor-pointer text-xs hover:bg-foreground/10!"
                onClick={(e) => onDelete(study.id, e)}
              >
                <HugeiconsIcon icon={Delete02Icon} size={14} strokeWidth={2} />
                Move to Trash
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );

  return (
    <Card
      className="p-0 overflow-hidden group transition-transform duration-300 ease-out hover:scale-[1.02]"
      onMouseEnter={() => onHover(study.id)}
      onMouseLeave={() => onHover(null)}
    >
      {isEditing ? (
        <div className="block cursor-default relative">{CardContent}</div>
      ) : (
        <Link href={`/studies/${study.id}`} className="block cursor-pointer relative">
          {CardContent}
        </Link>
      )}
    </Card>
  );
}
