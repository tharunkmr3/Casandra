"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Loading03Icon,
  Delete02Icon,
  MoreHorizontalIcon,
  Edit02Icon,
  Link01Icon,
  Copy01Icon,
  ArrowTurnBackwardIcon,
} from "@hugeicons/core-free-icons";
import { PageHeader, MainPanel } from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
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
import { api, type Study, type Product } from "@/lib/api";
import { useFocusModeSafe } from "@/lib/focus-mode-context";
import { toast } from "sonner";
import { TaskFlowV2Tab } from "./tabs/task-flow-v2-tab";
import { ResponsesTab } from "./tabs/responses-tab";
import { InsightsTab } from "./tabs/insights-tab";
import { OverviewTab } from "./tabs/overview-tab";

export default function StudyDetailClient() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const slugArray = params.id as string[] | undefined;
  const studyId = slugArray?.[0] || "";
  const isNewStudy = searchParams.get("new") === "true";
  const focusMode = useFocusModeSafe();
  const isFocusMode = focusMode?.isFocusMode ?? false;

  const [study, setStudy] = useState<Study | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(() => {
    // Load last selected tab from localStorage (client-side only)
    if (typeof window !== "undefined") {
      return localStorage.getItem(`study-tab-${studyId}`) || "task-flow";
    }
    return "task-flow";
  });
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [autoStartStudy, setAutoStartStudy] = useState(false);

  // Title editing state
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editingTitle, setEditingTitle] = useState("");

  // Move study state
  const [products, setProducts] = useState<Product[]>([]);
  const [isMoving, setIsMoving] = useState(false);
  const [productSearch, setProductSearch] = useState("");

  // Save selected tab to localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem(`study-tab-${studyId}`, activeTab);
    }
  }, [activeTab, studyId]);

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

  // Fetch products for move study feature
  const fetchProducts = useCallback(async () => {
    try {
      const response = await api.getProducts({ limit: 100 });
      if (response.success && response.data) {
        setProducts(response.data.items);
      }
    } catch {
      // Handle error
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Auto-trigger rename mode for newly created studies
  useEffect(() => {
    if (isNewStudy && study && !isLoading) {
      setEditingTitle(study.name);
      setIsEditingTitle(true);
      // Remove the query parameter from URL without triggering navigation
      router.replace(`/studies/${studyId}`, { scroll: false });
    }
  }, [isNewStudy, study, isLoading, studyId, router]);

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
        // Navigate to home page after deletion
        router.push("/home");
      }
    } catch {
      // Handle error
    } finally {
      setIsDeleting(false);
    }
  };

  const handlePreview = () => {
    const previewUrl = `${window.location.origin}/preview/study/${studyId}`;
    
    // Check if running in Electron and use external browser
    if (typeof window !== "undefined" && (window as unknown as { electronAPI?: { openExternal: (url: string) => void } }).electronAPI?.openExternal) {
      (window as unknown as { electronAPI: { openExternal: (url: string) => void } }).electronAPI.openExternal(previewUrl);
    } else {
      // Open in new tab for regular browser
      window.open(previewUrl, "_blank");
    }
  };

  const handleCopyLink = async () => {
    const studyLink = `${window.location.origin}/preview/study/${studyId}`;
    try {
      await navigator.clipboard.writeText(studyLink);
      toast.success("Link copied to clipboard");
    } catch {
      toast.error("Failed to copy link");
    }
  };

  const handleRename = () => {
    if (study) {
      setEditingTitle(study.name);
      setIsEditingTitle(true);
    }
  };

  const handleDuplicate = async () => {
    if (!study) return;
    try {
      const response = await api.createStudy({
        product_id: study.product_id,
        name: `${study.name} (Copy)`,
        study_type: study.study_type,
        goal: study.goal || undefined,
        instructions: study.instructions || undefined,
      });
      if (response.success && response.data) {
        router.push(`/studies/${response.data.id}`);
      }
    } catch {
      // Handle error
    }
  };

  const handleMoveStudy = async (productId: string) => {
    if (!study || productId === study.product_id) return;
    setIsMoving(true);
    try {
      const response = await api.updateStudy(study.id, { product_id: productId });
      if (response.success && response.data) {
        setStudy(response.data);
        const product = products.find(p => p.id === productId);
        toast.success(`Study moved to ${product?.name || "new product"}`);
      }
    } catch {
      toast.error("Failed to move study");
    } finally {
      setIsMoving(false);
    }
  };

  const handleStartStudyClick = () => {
    // Navigate to the start-study tab and trigger auto-start
    setActiveTab("start-study");
    setAutoStartStudy(true);
  };

  const handleStartComplete = (success: boolean) => {
    setAutoStartStudy(false);
    if (success) {
      fetchStudy(); // Refresh study data
    }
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

  const getStatusText = (status: string) => {
    const statusLabels: Record<string, string> = {
      draft: "Draft",
      active: "Live",
      paused: "Paused",
      completed: "Completed",
      archived: "Archived",
    };
    return statusLabels[status] || status;
  };

  if (isLoading) {
    return (
      <div className="flex flex-col h-full">
        <PageHeader title="Loading...">
          <div className="flex items-center gap-3">
            {/* Skeleton toggle group */}
            <Skeleton className="h-8 w-80 rounded-md" />
            <div className="h-5 w-px bg-border/50" />
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-7.5 w-7.5 rounded-sm" />
            <Skeleton className="h-9 w-20 rounded-sm" />
            <Skeleton className="h-9 w-28 rounded-sm" />
          </div>
        </PageHeader>
        <MainPanel noPadding>
          <div className="h-[calc(100vh-60px)] flex items-center justify-center">
            <HugeiconsIcon
              icon={Loading03Icon}
              className="size-8 animate-spin text-muted-foreground"
            />
          </div>
        </MainPanel>
      </div>
    );
  }

  if (!study) {
    return (
      <div className="flex flex-col h-full">
        <PageHeader title="Study not found" />
        <MainPanel>
          <div className="flex flex-col items-center justify-center h-64 space-y-4">
            <p className="text-muted-foreground">Study not found or was deleted.</p>
            <Button onClick={() => router.push("/home")} className="cursor-pointer">
              Back to Home
            </Button>
          </div>
        </MainPanel>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header - hidden in focus mode */}
      <div
        className="transition-all duration-300 ease-in-out overflow-hidden"
        style={{
          maxHeight: isFocusMode ? "0px" : "100px",
          opacity: isFocusMode ? 0 : 1,
        }}
      >
        <PageHeader
          breadcrumbs={[
            { label: "Home", href: "/home" },
            { label: study.name },
          ]}
          onTitleDoubleClick={handleTitleDoubleClick}
          isEditingTitle={isEditingTitle}
          editingValue={editingTitle}
          onEditingValueChange={setEditingTitle}
          onEditingComplete={handleTitleEditComplete}
          onEditingCancel={handleTitleEditCancel}
        >
          <div className="flex items-center gap-3">
            {/* Toggle group tabs in header */}
            <div className="flex items-center bg-muted/50 dark:bg-muted/30 rounded-md p-0.5 border-[0.5px] border-neutral-700 gap-px">
              <button
                onClick={() => setActiveTab("task-flow")}
                className={`px-3 py-1.5 text-xs font-medium rounded-[5px] transition-all cursor-pointer hover:bg-neutral-700/50 ${
                  activeTab === "task-flow"
                    ? "bg-background dark:bg-neutral-700 text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Task Flow
              </button>
              <button
                onClick={() => setActiveTab("responses")}
                className={`px-3 py-1.5 text-xs font-medium rounded-[5px] transition-all cursor-pointer hover:bg-neutral-700/50 ${
                  activeTab === "responses"
                    ? "bg-background dark:bg-neutral-700 text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Responses
              </button>
              <button
                onClick={() => setActiveTab("insights")}
                className={`px-3 py-1.5 text-xs font-medium rounded-[5px] transition-all cursor-pointer hover:bg-neutral-700/50 ${
                  activeTab === "insights"
                    ? "bg-background dark:bg-neutral-700 text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Insights
              </button>
              <button
                onClick={() => setActiveTab("start-study")}
                className={`px-3 py-1.5 text-xs font-medium rounded-[5px] transition-all cursor-pointer hover:bg-neutral-700/50 ${
                  activeTab === "start-study"
                    ? "bg-background dark:bg-neutral-700 text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Configuration
              </button>
            </div>

            {/* Separator */}
            <div className="h-5 w-px bg-border/50" />

            {/* Status text in header */}
            <span className="text-xs text-muted-foreground">{getStatusText(study.status)}</span>

            {/* More dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="size-7.5 cursor-pointer rounded-sm data-[state=open]:bg-foreground/10"
                >
                  <HugeiconsIcon icon={MoreHorizontalIcon} size={18} strokeWidth={2} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="min-w-44 bg-background dark:bg-muted border-[0.5px] border-border rounded-lg shadow-lg"
              >
                <DropdownMenuItem onClick={handleRename} className="cursor-pointer hover:bg-foreground/10!">
                  <HugeiconsIcon icon={Edit02Icon} size={16} strokeWidth={2} />
                  <span>Rename</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleCopyLink} className="cursor-pointer hover:bg-foreground/10!">
                  <HugeiconsIcon icon={Link01Icon} size={16} strokeWidth={2} />
                  <span>Copy link</span>
                </DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="cursor-pointer hover:bg-foreground/10!">
                    <HugeiconsIcon icon={ArrowTurnBackwardIcon} size={16} strokeWidth={2} />
                    <span>Move study</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="min-w-56 bg-background dark:bg-muted border-[0.5px] border-border rounded-lg shadow-lg p-1">
                    <div className="px-2 py-1.5">
                      <Input
                        placeholder="Search products..."
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        className="h-8 text-xs"
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                    <DropdownMenuSeparator />
                    <div className="max-h-[200px] overflow-y-auto">
                      {products
                        .filter(p => p.name.toLowerCase().includes(productSearch.toLowerCase()))
                        .map((product) => (
                          <DropdownMenuItem
                            key={product.id}
                            onClick={() => handleMoveStudy(product.id)}
                            disabled={isMoving || product.id === study.product_id}
                            className="cursor-pointer hover:bg-foreground/10!"
                          >
                            <span className={product.id === study.product_id ? "text-muted-foreground" : ""}>
                              {product.name}
                              {product.id === study.product_id && " (current)"}
                            </span>
                          </DropdownMenuItem>
                        ))}
                      {products.filter(p => p.name.toLowerCase().includes(productSearch.toLowerCase())).length === 0 && (
                        <div className="px-2 py-1.5 text-xs text-muted-foreground">
                          No products found
                        </div>
                      )}
                    </div>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuItem onClick={handleDuplicate} className="cursor-pointer hover:bg-foreground/10!">
                  <HugeiconsIcon icon={Copy01Icon} size={16} strokeWidth={2} />
                  <span>Duplicate</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setShowDeleteDialog(true)} className="cursor-pointer hover:bg-foreground/10!">
                  <HugeiconsIcon icon={Delete02Icon} size={16} strokeWidth={2} />
                  <span>Delete</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="lg" className="cursor-pointer rounded-sm" onClick={handlePreview}>
                  Preview
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Preview study as participant</TooltipContent>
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
                <TooltipContent side="bottom">Pause the study</TooltipContent>
              </Tooltip>
            )}

            {/* Start study - validates and starts the study */}
            <Button
              size="lg"
              className="cursor-pointer bg-blue-600 text-white hover:bg-blue-700 rounded-sm"
              onClick={handleStartStudyClick}
              disabled={study.status === "active" || study.status === "completed" || study.status === "archived"}
            >
              {study.status === "active" ? "Study Running" : "Start study"}
            </Button>
          </div>
        </PageHeader>
      </div>

      <MainPanel noPadding className={isFocusMode ? "h-screen" : ""}>
        {/* Tab content - full height canvas */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full w-full flex flex-col gap-0! min-w-0">
          <TabsContent value="start-study" className="flex-1 m-0 overflow-auto">
            <OverviewTab
              study={study}
              onUpdate={fetchStudy}
              autoStart={autoStartStudy}
              onStartComplete={handleStartComplete}
            />
          </TabsContent>
          <TabsContent value="task-flow" className="flex-1 m-0 overflow-hidden relative">
            <TaskFlowV2Tab study={study} onUpdate={fetchStudy} />
          </TabsContent>
          <TabsContent value="responses" className="flex-1 m-0 overflow-hidden min-w-0">
            <ResponsesTab study={study} />
          </TabsContent>
          <TabsContent value="insights" className="flex-1 m-0 overflow-auto">
            <InsightsTab study={study} />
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

    </div>
  );
}
