"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  MoreVerticalIcon,
  Edit02Icon,
  Delete02Icon,
  UserGroupIcon,
  PlayIcon,
  PauseIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Target01Icon,
} from "@hugeicons/core-free-icons";
import { ChevronRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { Study } from "@/lib/api";
import { cn } from "@/lib/utils";

interface StudyCardProps {
  study: Study;
  onEdit: (study: Study) => void;
  onDelete: (study: Study) => void;
  onStatusChange: (study: Study, status: Study["status"]) => void;
  index: number;
}

export function StudyCard({
  study,
  onEdit,
  onDelete,
  onStatusChange,
  index,
}: StudyCardProps) {
  const router = useRouter();
  const cardRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseEnter = () => {
    setIsHovered(true);
    if (cardRef.current) {
      gsap.to(cardRef.current, {
        y: -4,
        duration: 0.2,
        ease: "power2.out",
      });
    }
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    if (cardRef.current) {
      gsap.to(cardRef.current, {
        y: 0,
        duration: 0.2,
        ease: "power2.out",
      });
    }
  };

  const handleCardClick = () => {
    router.push(`/studies/${study.id}`);
  };

  const statusConfig = {
    draft: {
      color: "bg-slate-100 text-slate-700 dark:bg-slate-900/30 dark:text-slate-400",
      icon: Edit02Icon,
    },
    active: {
      color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
      icon: PlayIcon,
    },
    paused: {
      color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
      icon: PauseIcon,
    },
    completed: {
      color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
      icon: CheckmarkCircle02Icon,
    },
    archived: {
      color: "bg-slate-100 text-slate-600 dark:bg-slate-900/30 dark:text-slate-500",
      icon: Clock01Icon,
    },
  };

  const studyTypeLabels = {
    survey: "Survey",
    prototype: "Prototype",
    ab_test: "A/B Test",
    media: "Media",
    combined: "Combined",
  };

  const completionRate = study.completion_rate || 0;

  return (
    <Card
      ref={cardRef}
      className={cn(
        "relative overflow-hidden rounded-lg border-[0.5px] cursor-pointer transition-all duration-200",
        "hover:border-border/80 hover:shadow-lg"
      )}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={handleCardClick}
      style={{
        opacity: 0,
        animation: `fadeInUp 0.5s ease-out ${index * 0.05}s forwards`,
      }}
    >
      {/* Gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/[0.02] to-transparent pointer-events-none" />

      <CardContent className="p-5">
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                {study.product && (
                  <div className="flex size-6 shrink-0 items-center justify-center rounded bg-muted/50 border-[0.5px] border-border">
                    {study.product.logo_url ? (
                      <img
                        src={study.product.logo_url}
                        alt=""
                        className="size-4 rounded object-cover"
                      />
                    ) : (
                      <span className="text-[10px] font-medium text-muted-foreground">
                        {study.product.name.charAt(0)}
                      </span>
                    )}
                  </div>
                )}
                <span className="text-xs text-muted-foreground truncate">
                  {study.product?.name}
                </span>
              </div>
              <h3 className="font-semibold text-sm truncate">{study.name}</h3>
              {study.goal && (
                <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                  {study.goal}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant="secondary"
                className={cn("text-xs capitalize", statusConfig[study.status].color)}
              >
                {study.status}
              </Badge>
              <DropdownMenu>
                <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={cn(
                      "size-7 p-0 opacity-0 transition-opacity",
                      isHovered && "opacity-100"
                    )}
                  >
                    <HugeiconsIcon icon={MoreVerticalIcon} size={16} strokeWidth={2} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  {study.status === "draft" && (
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation();
                        onStatusChange(study, "active");
                      }}
                      className="cursor-pointer"
                    >
                      <HugeiconsIcon icon={PlayIcon} size={16} strokeWidth={2} />
                      <span>Start Study</span>
                    </DropdownMenuItem>
                  )}
                  {study.status === "active" && (
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation();
                        onStatusChange(study, "paused");
                      }}
                      className="cursor-pointer"
                    >
                      <HugeiconsIcon icon={PauseIcon} size={16} strokeWidth={2} />
                      <span>Pause Study</span>
                    </DropdownMenuItem>
                  )}
                  {study.status === "paused" && (
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation();
                        onStatusChange(study, "active");
                      }}
                      className="cursor-pointer"
                    >
                      <HugeiconsIcon icon={PlayIcon} size={16} strokeWidth={2} />
                      <span>Resume Study</span>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(study);
                    }}
                    className="cursor-pointer"
                  >
                    <HugeiconsIcon icon={Edit02Icon} size={16} strokeWidth={2} />
                    <span>Edit Study</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(study);
                    }}
                    className="cursor-pointer text-destructive focus:text-destructive"
                  >
                    <HugeiconsIcon icon={Delete02Icon} size={16} strokeWidth={2} />
                    <span>Delete Study</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Progress */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Progress</span>
              <span className="font-medium tabular-nums">{completionRate}%</span>
            </div>
            <Progress value={completionRate} className="h-1.5" />
          </div>

          {/* Stats row */}
          <div className="flex items-center justify-between pt-2 border-t-[0.5px] border-border">
            <div className="flex items-center gap-4">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <HugeiconsIcon icon={UserGroupIcon} size={14} strokeWidth={2} />
                    <span className="tabular-nums">
                      {study.total_responses}
                      {study.target_responses && `/${study.target_responses}`}
                    </span>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="bottom">Responses collected</TooltipContent>
              </Tooltip>

              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <HugeiconsIcon icon={Target01Icon} size={14} strokeWidth={2} />
                <span>{studyTypeLabels[study.study_type]}</span>
              </div>
            </div>

            {/* View arrow - appears on hover */}
            <div
              className={cn(
                "flex items-center gap-1 text-xs font-medium text-primary transition-all duration-200",
                isHovered ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-2"
              )}
            >
              <span>View</span>
              <ChevronRight className="size-3.5" />
            </div>
          </div>
        </div>
      </CardContent>

      <style jsx>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </Card>
  );
}

