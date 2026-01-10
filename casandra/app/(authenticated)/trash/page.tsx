"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Delete02Icon,
  RefreshIcon,
  Clock02Icon,
  AlertCircleIcon,
} from "@hugeicons/core-free-icons";
import { PageHeader, MainPanel } from "@/components/dashboard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { api, type Study } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ProgressiveBlur } from "@/components/motion-primitives/progressive-blur";
import { GenerativeCardBg } from "@/components/ui/generative-card-bg";

export default function TrashPage() {
  const [trashedStudies, setTrashedStudies] = useState<Study[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isEmptying, setIsEmptying] = useState(false);
  const [hoveredStudyId, setHoveredStudyId] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);

  const fetchTrashedStudies = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await api.getTrashedStudies({ limit: 100 });
      if (response.success && response.data) {
        setTrashedStudies(response.data.items);
      }
    } catch {
      // Handle error
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTrashedStudies();
  }, [fetchTrashedStudies]);

  useEffect(() => {
    if (!isLoading && !hasAnimated.current) {
      hasAnimated.current = true;
      
      if (contentRef.current) {
        gsap.fromTo(
          contentRef.current.children,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.5,
            stagger: 0.05,
            ease: "power3.out",
          }
        );
      }
    }
  }, [isLoading]);

  const handleRestore = async (studyId: string) => {
    try {
      await api.restoreStudy(studyId);
      fetchTrashedStudies();
    } catch {
      // Handle error
    }
  };

  const handlePermanentDelete = async (studyId: string) => {
    try {
      await api.deleteStudy(studyId, true);
      fetchTrashedStudies();
    } catch {
      // Handle error
    }
  };

  const handleEmptyTrash = async () => {
    setIsEmptying(true);
    try {
      await api.emptyTrash();
      fetchTrashedStudies();
    } catch {
      // Handle error
    } finally {
      setIsEmptying(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <PageHeader title="Trash">
        {trashedStudies.length > 0 && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" className="h-8" disabled={isEmptying}>
                <HugeiconsIcon icon={Delete02Icon} size={14} strokeWidth={2} />
                Empty Trash
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Empty Trash?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete all {trashedStudies.length} studies in the trash. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleEmptyTrash}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Delete All
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </PageHeader>
      <MainPanel>
        <div ref={contentRef} className="space-y-4">
          {/* Info banner */}
          <div className="flex items-center gap-3 px-4 py-3 bg-muted/50 rounded-lg border-[0.5px] border-border">
            <HugeiconsIcon
              icon={AlertCircleIcon}
              size={16}
              strokeWidth={2}
              className="text-muted-foreground shrink-0"
            />
            <p className="text-xs text-muted-foreground">
              Studies in trash are automatically deleted after 30 days. Restore them to continue working on them.
            </p>
          </div>

          {/* Trashed Studies Grid */}
          {isLoading ? (
            <div className="grid grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((j) => (
                <Skeleton key={j} className="h-52 rounded-lg" />
              ))}
            </div>
          ) : trashedStudies.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-30 text-center">
              <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center mb-4">
                <HugeiconsIcon
                  icon={Delete02Icon}
                  size={24}
                  strokeWidth={1.5}
                  className="text-muted-foreground"
                />
              </div>
              <h2 className="text-sm mb-2 text-muted-foreground">Trash is empty</h2>
              <p className="text-sm text-muted-foreground max-w-md">
                Deleted studies will appear here. They&apos;ll be permanently removed after 30 days.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-4">
              {trashedStudies.map((study) => {
                const isHovered = hoveredStudyId === study.id;
                
                return (
                  <Card 
                    key={study.id} 
                    className="p-0 overflow-hidden group relative"
                    onMouseEnter={() => setHoveredStudyId(study.id)}
                    onMouseLeave={() => setHoveredStudyId(null)}
                  >
                    <div className="block relative">
                      <div className="relative h-52 overflow-hidden">
                        <GenerativeCardBg seed={study.background_seed || study.id} isHovered={isHovered} />
                        
                        {/* Days remaining badge */}
                        <div className="absolute top-3 left-3 z-10">
                          <span className={cn(
                            "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm text-xs backdrop-blur-sm",
                            study.days_until_deletion && study.days_until_deletion <= 7
                              ? "bg-destructive/20 text-red-300"
                              : "bg-white/10 text-white/70"
                          )}>
                            <HugeiconsIcon icon={Clock02Icon} size={12} strokeWidth={2} />
                            {study.days_until_deletion} days left
                          </span>
                        </div>

                        {/* Action buttons on hover */}
                        <div className="absolute top-3 right-3 z-10 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-7 bg-white/10 hover:bg-white/20 text-white cursor-pointer backdrop-blur-sm"
                                onClick={() => handleRestore(study.id)}
                              >
                                <HugeiconsIcon icon={RefreshIcon} size={14} strokeWidth={2} />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Restore</TooltipContent>
                          </Tooltip>

                          <AlertDialog>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-7 bg-white/10 hover:bg-destructive/80 text-white cursor-pointer backdrop-blur-sm"
                                  >
                                    <HugeiconsIcon icon={Delete02Icon} size={14} strokeWidth={2} />
                                  </Button>
                                </AlertDialogTrigger>
                              </TooltipTrigger>
                              <TooltipContent>Delete permanently</TooltipContent>
                            </Tooltip>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete permanently?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This will permanently delete &quot;{study.name}&quot;. This action cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handlePermanentDelete(study.id)}
                                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>

                        <ProgressiveBlur
                          className="pointer-events-none absolute bottom-0 left-0 h-[60%] w-full"
                          blurIntensity={6}
                        />
                        
                        {/* Card Content */}
                        <div className="absolute bottom-0 left-0 right-0 p-4">
                          <div className="flex-col flex-1 min-w-0">
                            <p className="text-sm font-medium text-white truncate">{study.name}</p>
                            <div className="flex items-center gap-1.5 mt-1.5">
                              <span className="text-xs text-white/80 truncate">
                                {study.product?.name}
                              </span>
                              <span className="w-1 h-1 bg-white/50 rounded-full shrink-0"></span>
                              <span className="text-xs text-white/60 whitespace-nowrap">
                                Deleted {study.deleted_at ? new Date(study.deleted_at).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : ""}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </MainPanel>
    </div>
  );
}

