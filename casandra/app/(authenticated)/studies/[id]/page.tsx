"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Loading03Icon,
  Delete02Icon,
} from "@hugeicons/core-free-icons";
import { PageHeader, MainPanel } from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { api, type Study } from "@/lib/api";
import { ShareStudyModal } from "@/components/studies";
import { TaskFlowTab } from "./tabs/task-flow-tab";
import { ResponsesTab } from "./tabs/responses-tab";
import { AnalysisTab } from "./tabs/analysis-tab";
import { OverviewTab } from "./tabs/overview-tab";

export default function StudyDetailPage() {
  const params = useParams();
  const router = useRouter();
  const studyId = params.id as string;

  const [study, setStudy] = useState<Study | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("task-flow");
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  // Title editing state
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editingTitle, setEditingTitle] = useState("");

  const tabsRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);

  const fetchStudy = useCallback(async () => {
    try {
      const response = await api.getStudy(studyId);
      if (response.success && response.data) {
        setStudy(response.data);
      }
    } catch {
      // Handle error
    } finally {
      setIsLoading(false);
    }
  }, [studyId]);

  useEffect(() => {
    fetchStudy();
  }, [fetchStudy]);

  useEffect(() => {
    if (!isLoading && !hasAnimated.current && tabsRef.current) {
      hasAnimated.current = true;
      gsap.fromTo(
        tabsRef.current,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.4, ease: "power3.out" }
      );
    }
  }, [isLoading]);

  const handlePauseStudy = async () => {
    if (!study || study.status !== "active") return;
    setIsUpdating(true);
    try {
      const response = await api.updateStudy(study.id, { status: "paused" });
      if (response.success && response.data) {
        setStudy(response.data);
      }
    } catch {
      // Handle error
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDelete = async () => {
    if (!study) return;
    setIsDeleting(true);
    try {
      const response = await api.deleteStudy(study.id);
      if (response.success) {
        // Navigate to product page or home
        if (study.product_id) {
          router.push(`/products/${study.product_id}`);
        } else {
          router.push("/home");
        }
      }
    } catch {
      // Handle error
    } finally {
      setIsDeleting(false);
    }
  };

  const handlePreview = () => {
    // Open preview in new tab
    window.open(`/preview/study/${studyId}`, "_blank");
  };

  // Title editing handlers
  const handleTitleDoubleClick = () => {
    if (study) {
      setEditingTitle(study.name);
      setIsEditingTitle(true);
    }
  };

  const handleTitleEditComplete = async () => {
    if (!study || !editingTitle.trim()) {
      setIsEditingTitle(false);
      return;
    }

    if (editingTitle.trim() === study.name) {
      setIsEditingTitle(false);
      return;
    }

    try {
      const response = await api.updateStudy(study.id, { name: editingTitle.trim() });
      if (response.success && response.data) {
        setStudy(response.data);
      }
    } catch {
      // Handle error
    } finally {
      setIsEditingTitle(false);
    }
  };

  const handleTitleEditCancel = () => {
    setIsEditingTitle(false);
    setEditingTitle("");
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { variant: "default" | "secondary" | "outline" | "destructive"; label: string }> = {
      draft: { variant: "secondary", label: "Draft" },
      active: { variant: "default", label: "Live" },
      paused: { variant: "outline", label: "Paused" },
      completed: { variant: "secondary", label: "Completed" },
      archived: { variant: "outline", label: "Archived" },
    };
    const config = statusConfig[status] || { variant: "outline", label: status };
    return (
      <Badge variant={config.variant} className="text-xs">
        {config.label}
      </Badge>
    );
  };

  // Get product name for breadcrumb
  const getProductBreadcrumb = () => {
    if (study?.product) {
      return { label: study.product.name, href: `/products/${study.product_id}` };
    }
    return { label: "Products", href: "/home" };
  };

  if (isLoading) {
    return (
      <>
        <PageHeader title="Loading..." />
        <MainPanel noPadding>
          <div className="px-4 py-2 border-b border-border/30">
            <div className="flex gap-2">
              <Skeleton className="h-9 w-24" />
              <Skeleton className="h-9 w-24" />
              <Skeleton className="h-9 w-24" />
              <Skeleton className="h-9 w-24" />
            </div>
          </div>
          <div className="h-[calc(100vh-160px)] flex items-center justify-center">
            <HugeiconsIcon
              icon={Loading03Icon}
              className="size-8 animate-spin text-muted-foreground"
            />
          </div>
        </MainPanel>
      </>
    );
  }

  if (!study) {
    return (
      <>
        <PageHeader title="Study not found" />
        <MainPanel>
          <div className="flex flex-col items-center justify-center h-64 space-y-4">
            <p className="text-muted-foreground">Study not found or was deleted.</p>
            <Button onClick={() => router.push("/home")} className="cursor-pointer">
              Back to Home
            </Button>
          </div>
        </MainPanel>
      </>
    );
  }

  return (
    <>
      <PageHeader
        breadcrumbs={[
          getProductBreadcrumb(),
          { label: study.name },
        ]}
        onTitleDoubleClick={handleTitleDoubleClick}
        isEditingTitle={isEditingTitle}
        editingValue={editingTitle}
        onEditingValueChange={setEditingTitle}
        onEditingComplete={handleTitleEditComplete}
        onEditingCancel={handleTitleEditCancel}
      >
        <div className="flex items-center gap-2">
          {/* Status badge in header */}
          {getStatusBadge(study.status)}
          
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 cursor-pointer"
                onClick={() => setShowDeleteDialog(true)}
              >
                <HugeiconsIcon icon={Delete02Icon} size={16} strokeWidth={2} className="text-destructive" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Delete study</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="lg" className="cursor-pointer rounded-sm" onClick={handlePreview}>
                Preview
              </Button>
            </TooltipTrigger>
            <TooltipContent>Preview study as participant</TooltipContent>
          </Tooltip>

          {/* Show Pause button only when study is active */}
          {study.status === "active" && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="lg"
                  className="cursor-pointer rounded-sm"
                  onClick={handlePauseStudy}
                  disabled={isUpdating}
                >
                  {isUpdating ? (
                    <HugeiconsIcon icon={Loading03Icon} className="size-4 animate-spin" />
                  ) : (
                    ""
                  )}
                  Pause Study
                </Button>
              </TooltipTrigger>
              <TooltipContent>Pause the study</TooltipContent>
            </Tooltip>
          )}

          {/* Share is the primary action - opens modal for audience/rewards config and start */}
          <Button
            size="lg"
            className="cursor-pointer bg-blue-600 text-white hover:bg-blue-700 rounded-sm"
            onClick={() => setShowShareModal(true)}
            disabled={study.status === "completed" || study.status === "archived"}
          >
            Publish
          </Button>
        </div>
      </PageHeader>

      <MainPanel noPadding>
        {/* Tabs directly below header */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full w-full flex flex-col gap-0! min-w-0">
          <div ref={tabsRef} className="border-b border-border bg-background px-4 py-1.5">
            <TabsList variant="line" className="h-auto p-0 gap-6">
              <TabsTrigger
                value="overview"
                className="px-1 py-4.5 text-sm cursor-pointer after:bg-blue-500!"
              >
                Overview
              </TabsTrigger>
              <TabsTrigger
                value="task-flow"
                className="px-1 py-4.5 text-sm cursor-pointer after:bg-blue-500!"
              >
                Task Flow
              </TabsTrigger>
              <TabsTrigger
                value="responses"
                className="px-1 py-4.5 text-sm cursor-pointer after:bg-blue-500!"
              >
                Responses
              </TabsTrigger>
              <TabsTrigger
                value="analysis"
                className="px-1 py-4.5 text-sm cursor-pointer after:bg-blue-500!"
              >
                Analysis
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Tab content - full height canvas */}
          <TabsContent value="overview" className="flex-1 m-0 overflow-auto">
            <OverviewTab study={study} onUpdate={fetchStudy} />
          </TabsContent>
          <TabsContent value="task-flow" className="flex-1 m-0">
            <TaskFlowTab study={study} onUpdate={fetchStudy} />
          </TabsContent>
          <TabsContent value="responses" className="flex-1 m-0 overflow-hidden min-w-0">
            <ResponsesTab study={study} />
          </TabsContent>
          <TabsContent value="analysis" className="flex-1 m-0 overflow-auto">
            <AnalysisTab study={study} />
          </TabsContent>
        </Tabs>
      </MainPanel>

      {/* Delete Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Study</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &ldquo;{study.name}&rdquo;? This action cannot be undone.
              All responses and data will be permanently lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 cursor-pointer"
              disabled={isDeleting}
            >
              {isDeleting ? (
                <HugeiconsIcon icon={Loading03Icon} className="size-4 animate-spin mr-2" />
              ) : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Share Modal */}
      <ShareStudyModal
        study={study}
        open={showShareModal}
        onOpenChange={setShowShareModal}
        onUpdate={fetchStudy}
      />
    </>
  );
}
