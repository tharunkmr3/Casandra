"use client";

import { useState, useCallback } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Loading03Icon,
  Settings01Icon,
  UserMultiple02Icon,
  Mail01Icon,
  Cancel01Icon,
  GiftIcon,
} from "@hugeicons/core-free-icons";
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
import { cn } from "@/lib/utils";
import { useFocusModeSafe } from "@/lib/focus-mode-context";
import { TaskFlowV2Tab } from "./tabs/task-flow-v2-tab";
import { ResponsesTab } from "./tabs/responses-tab";
import { InsightsTab } from "./tabs/insights-tab";
import { OverviewTab } from "./tabs/overview-tab";
import { useStudyDetail } from "./hooks";
import { StudyHeaderActions, DeleteStudyDialog } from "./components";

type ConfigTab = "participants" | "email" | "configuration" | "rewards";

const configSidebarItems = [
  { id: "participants" as ConfigTab, label: "Participants", icon: UserMultiple02Icon },
  { id: "email" as ConfigTab, label: "Invitation Template", icon: Mail01Icon },
  { id: "configuration" as ConfigTab, label: "Configuration", icon: Settings01Icon },
  { id: "rewards" as ConfigTab, label: "Rewards", icon: GiftIcon },
];

export default function StudyDetailClient() {
  const focusMode = useFocusModeSafe();
  const isFocusMode = focusMode?.isFocusMode ?? false;
  const [activeConfigTab, setActiveConfigTab] = useState<ConfigTab>("participants");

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
    handleDelete,
    handlePreview,
    handleCopyLink,
    handleRename,
    handleDuplicate,
    handleMoveStudy,
    handleStartStudyClick,
    handleStartComplete,
    handleTitleDoubleClick,
    handleTitleEditComplete,
    handleTitleEditCancel,
  } = useStudyDetail();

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
            onCopyLink={handleCopyLink}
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
          <SheetHeader className="h-14 flex flex-row items-center justify-between px-4 border-b-[0.5px] border-border shrink-0">
            <SheetTitle className="text-sm font-semibold">Study Configuration</SheetTitle>
            <div className="flex items-center gap-2">
              {study.status === "active" ? (
                <Button
                  size="lg"
                  className="cursor-pointer bg-red-600 text-white hover:bg-red-700 rounded-sm"
                  onClick={handleEndStudy}
                  disabled={isUpdating}
                >
                  {isUpdating && (
                    <HugeiconsIcon icon={Loading03Icon} className="size-4 animate-spin" />
                  )}
                  End Study
                </Button>
              ) : (
                <Button
                  size="lg"
                  className="cursor-pointer bg-blue-600 text-white hover:bg-blue-700 rounded-sm disabled:bg-blue-600/70 disabled:text-white/70"
                  onClick={handleStartStudyClick}
                  disabled={study.status === "completed" || study.status === "archived"}
                >
                  Start study
                </Button>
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
            <div className="w-[180px] shrink-0 border-r-[0.5px] border-border p-4">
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
                onStartComplete={handleStartComplete}
                onSectionChange={setActiveConfigTab}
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
