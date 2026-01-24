"use client";

import { useState, useCallback, useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Loading03Icon,
  Settings01Icon,
  UserMultiple02Icon,
  Mail01Icon,
  Cancel01Icon,
  GiftIcon,
  Upload04Icon,
} from "@hugeicons/core-free-icons";
import { ChevronDown } from "lucide-react";
import { PageHeader, MainPanel } from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetClose,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useFocusModeSafe } from "@/lib/focus-mode-context";
import { formatCurrency } from "@/lib/currencies";
import { TaskFlowV2Tab } from "./tabs/task-flow-v2-tab";
import { ResponsesTab } from "./tabs/responses-tab";
import { InsightsTab } from "./tabs/insights-tab";
import { OverviewTab } from "./tabs/overview-tab";
import { useStudyDetail } from "./hooks";
import { StudyHeaderActions, DeleteStudyDialog } from "./components";

type ConfigTab = "participants" | "email" | "configuration" | "rewards";

const configSidebarItems = [
  { id: "participants" as ConfigTab, label: "Participants", icon: UserMultiple02Icon },
  { id: "configuration" as ConfigTab, label: "Configuration", icon: Settings01Icon },
  { id: "rewards" as ConfigTab, label: "Rewards", icon: GiftIcon },
  { id: "email" as ConfigTab, label: "Invitation Template", icon: Mail01Icon },
];

export default function StudyDetailClient() {
  const focusMode = useFocusModeSafe();
  const isFocusMode = focusMode?.isFocusMode ?? false;
  const [activeConfigTab, setActiveConfigTab] = useState<ConfigTab>("participants");
  const [currentEstimatedCost, setCurrentEstimatedCost] = useState<number>(0);
  const [hasUnpublishedChanges, setHasUnpublishedChanges] = useState(false);
  const [hasNewParticipants, setHasNewParticipants] = useState(false);
  const [isAnonymousAccess, setIsAnonymousAccess] = useState(true);
  const [autoPublish, setAutoPublish] = useState(false);
  const [autoInviteAll, setAutoInviteAll] = useState(false);
  const [autoInviteNew, setAutoInviteNew] = useState(false);

  const handleConfigTabClick = useCallback((tabId: ConfigTab) => {
    setActiveConfigTab(tabId);
    const section = document.getElementById(`section-${tabId}`);
    if (section) {
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const {
    study,
    products,
    isLoading,
    isDeleting,
    isUpdating,
    isMoving,
    activeTab,
    autoStartStudy,
    showDeleteDialog,
    showConfigPanel,
    isEditingTitle,
    editingTitle,
    productSearch,
    setActiveTab,
    setShowDeleteDialog,
    setShowConfigPanel,
    setEditingTitle,
    setProductSearch,
    fetchStudy,
    handleEndStudy,
    handleUnpublish,
    handleDelete,
    handlePreview,
    handleRename,
    handleDuplicate,
    handleMoveStudy,
    handleStartStudyClick,
    handleStartComplete,
    handleTitleDoubleClick,
    handleTitleEditComplete,
    handleTitleEditCancel,
  } = useStudyDetail();

  const handlePublishClick = useCallback(() => {
    setAutoPublish(true);
  }, []);

  const handlePublishComplete = useCallback((success: boolean) => {
    setAutoPublish(false);
    if (success) {
      setHasUnpublishedChanges(false);
      // If we were doing publish & invite, trigger invite after publish completes
      if (pendingInviteAfterPublish.current) {
        pendingInviteAfterPublish.current = false;
        setAutoInviteAll(true);
      }
      fetchStudy();
    }
  }, [fetchStudy]);

  const pendingInviteAfterPublish = useRef(false);

  const handlePublishAndInviteClick = useCallback(() => {
    pendingInviteAfterPublish.current = true;
    setAutoPublish(true);
  }, []);

  const handleInviteAllClick = useCallback(() => {
    setAutoInviteAll(true);
  }, []);

  const handleInviteNewClick = useCallback(() => {
    setAutoInviteNew(true);
  }, []);

  const handleInviteComplete = useCallback((success: boolean) => {
    setAutoInviteAll(false);
    setAutoInviteNew(false);
    if (success) {
      fetchStudy();
    }
  }, [fetchStudy]);

  if (isLoading) {
    return (
      <div className="flex flex-col h-full">
        <PageHeader title="Loading...">
          <div className="flex items-center gap-3">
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
            <Button
              onClick={() => (window.location.href = "/home")}
              className="cursor-pointer"
            >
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
          breadcrumbs={[{ label: "Home", href: "/home" }, { label: study.name }]}
          onTitleDoubleClick={handleTitleDoubleClick}
          isEditingTitle={isEditingTitle}
          editingValue={editingTitle}
          onEditingValueChange={setEditingTitle}
          onEditingComplete={handleTitleEditComplete}
          onEditingCancel={handleTitleEditCancel}
        >
          <StudyHeaderActions
            study={study}
            products={products}
            activeTab={activeTab}
            isMoving={isMoving}
            productSearch={productSearch}
            onTabChange={setActiveTab}
            onProductSearchChange={setProductSearch}
            onPreview={handlePreview}
            onRename={handleRename}
            onDuplicate={handleDuplicate}
            onMoveStudy={handleMoveStudy}
            onDelete={() => setShowDeleteDialog(true)}
            onOpenConfig={() => setShowConfigPanel(true)}
          />
        </PageHeader>
      </div>

      <MainPanel noPadding className={isFocusMode ? "h-screen" : ""}>
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="h-full w-full flex flex-col gap-0! min-w-0"
        >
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

      {/* Configuration Panel */}
      <Sheet open={showConfigPanel} onOpenChange={setShowConfigPanel}>
        <SheetContent side="right" className="!w-[60vw] !max-w-none p-0 flex flex-col bg-background" showCloseButton={false}>
          <SheetHeader className="h-14 flex flex-row items-center justify-between px-4 border-b-[0.5px] border-neutral-700/60 shrink-0">
            <SheetTitle className="text-sm font-semibold">Study Configuration</SheetTitle>
            <div className="flex items-center gap-2">
              {/* Estimated Cost */}
              {currentEstimatedCost > 0 && (
                <div className="flex items-center gap-1.5 text-xs mr-2">
                  <span className="text-muted-foreground">Estimated cost:</span>
                  <span className="font-medium text-foreground">
                    {formatCurrency(currentEstimatedCost, study.reward_currency || "USD")}
                  </span>
                </div>
              )}

              {/* Unpublish button - only when active */}
              {study.status === "active" && (
                <Button
                  variant="outline"
                  size="lg"
                  className="cursor-pointer rounded-sm text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/20"
                  onClick={handleUnpublish}
                  disabled={isUpdating}
                >
                  {isUpdating && (
                    <HugeiconsIcon icon={Loading03Icon} className="size-4 animate-spin" />
                  )}
                  Unpublish
                </Button>
              )}

              {/* Publish Button - Simple when anonymous, Dropdown when invite-only */}
              {isAnonymousAccess ? (
                <Button
                  size="lg"
                  className="cursor-pointer bg-blue-600 text-white hover:bg-blue-700 rounded-sm"
                  onClick={handlePublishClick}
                  disabled={autoPublish}
                >
                  {autoPublish && (
                    <HugeiconsIcon icon={Loading03Icon} className="size-4 animate-spin" />
                  )}
                  Publish
                </Button>
              ) : (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      size="lg"
                      className="cursor-pointer bg-blue-600 text-white hover:bg-blue-700 rounded-sm gap-1.5"
                      disabled={autoPublish || autoInviteAll || autoInviteNew}
                    >
                      {(autoPublish || autoInviteAll || autoInviteNew) && (
                        <HugeiconsIcon icon={Loading03Icon} className="size-4 animate-spin" />
                      )}
                      Publish & Invite
                      <ChevronDown className="size-3.5 opacity-80" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-52">
                    <DropdownMenuItem
                      className="cursor-pointer"
                      onSelect={handlePublishAndInviteClick}
                    >
                      <HugeiconsIcon icon={Mail01Icon} size={14} strokeWidth={2} />
                      Publish & Invite all
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="cursor-pointer"
                      onSelect={handleInviteAllClick}
                    >
                      <HugeiconsIcon icon={UserMultiple02Icon} size={14} strokeWidth={2} />
                      Invite all participants
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className={cn("cursor-pointer", !hasNewParticipants && "text-muted-foreground opacity-50")}
                      onSelect={hasNewParticipants ? handleInviteNewClick : undefined}
                      disabled={!hasNewParticipants}
                    >
                      <HugeiconsIcon icon={UserMultiple02Icon} size={14} strokeWidth={2} />
                      Invite newly added
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="cursor-pointer"
                      onSelect={handlePublishClick}
                    >
                      <HugeiconsIcon icon={Upload04Icon} size={14} strokeWidth={2} />
                      Publish only
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              <SheetClose asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="size-7.5 cursor-pointer rounded-sm"
                >
                  <HugeiconsIcon icon={Cancel01Icon} size={18} strokeWidth={2} />
                </Button>
              </SheetClose>
            </div>
          </SheetHeader>
          <div className="flex flex-1 overflow-hidden">
            {/* Left Sidebar Navigation */}
            <div className="w-[180px] shrink-0 border-r-[0.5px] border-neutral-700/60 p-4">
              <div className="space-y-0.5">
                {configSidebarItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleConfigTabClick(item.id)}
                    className={cn(
                      "w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs transition-colors cursor-pointer",
                      activeConfigTab === item.id
                        ? "bg-foreground/10 text-foreground font-medium"
                        : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                    )}
                  >
                    <HugeiconsIcon icon={item.icon} size={14} strokeWidth={2} />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            {/* Content Area */}
            <div className="flex-1 overflow-y-auto">
              <OverviewTab
                study={study}
                onUpdate={fetchStudy}
                autoStart={autoStartStudy}
                autoPublish={autoPublish}
                autoInviteAll={autoInviteAll}
                autoInviteNew={autoInviteNew}
                onStartComplete={handleStartComplete}
                onPublishComplete={handlePublishComplete}
                onInviteComplete={handleInviteComplete}
                onSectionChange={setActiveConfigTab}
                onEstimatedCostChange={setCurrentEstimatedCost}
                onHasChangesChange={setHasUnpublishedChanges}
                onHasNewParticipantsChange={setHasNewParticipants}
                onAnonymousAccessChange={setIsAnonymousAccess}
              />
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Delete Dialog */}
      <DeleteStudyDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        studyName={study.name}
        isDeleting={isDeleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
