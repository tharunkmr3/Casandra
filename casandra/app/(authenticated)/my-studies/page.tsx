"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CheckmarkCircle02Icon,
  Clock01Icon,
  GiftIcon,
  ArrowRight01Icon,
  UserIcon,
  Cancel01Icon,
  Mail01Icon,
  LinkSquare01Icon,
  MoreHorizontalIcon,
  Delete02Icon,
  BlockedIcon,
} from "@hugeicons/core-free-icons";
import { PageHeader, MainPanel } from "@/components/dashboard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { api, type Study, type LinkedResearcher } from "@/lib/api";
import { useNotifications } from "@/lib/notification-context";
import { cn } from "@/lib/utils";
import { GenerativeCardBg } from "@/components/ui/generative-card-bg";

interface ParticipantStudy extends Omit<Study, "product"> {
  participant_status: "invited" | "not_started" | "in_progress" | "completed" | "abandoned";
  participant_id?: string;
  product?: {
    id: string;
    name: string;
    logo_url?: string | null;
  };
  owner?: {
    id: string;
    email: string;
    name?: string;
  };
  invitation_expires_at?: string;
}

type FilterTab = "invited" | "participated" | "abandoned" | "linked";

interface ActionDialogState {
  isOpen: boolean;
  type: "unlink" | "block" | "reject" | null;
  researcher: LinkedResearcher | null;
}

export default function MyStudiesPage() {
  const searchParams = useSearchParams();
  const { refreshNotifications, subscribeToUpdates } = useNotifications();
  const [studies, setStudies] = useState<ParticipantStudy[]>([]);
  const [linkedResearchers, setLinkedResearchers] = useState<LinkedResearcher[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterTab>("invited");
  const [processingIds, setProcessingIds] = useState<Set<string>>(new Set());
  const [actionDialog, setActionDialog] = useState<ActionDialogState>({
    isOpen: false,
    type: null,
    researcher: null,
  });
  const contentRef = useRef<HTMLDivElement>(null);

  // Check for invitation parameter in URL
  const highlightedInvitation = searchParams.get("invitation");

  const fetchData = useCallback(async () => {
    try {
      // Fetch studies and linked researchers in parallel
      const [studiesResponse, researchersResponse] = await Promise.all([
        api.getMyStudies() as Promise<{
          success: boolean;
          message?: string;
          data?: ParticipantStudy[];
        }>,
        api.getLinkedResearchers(),
      ]);

      if (studiesResponse.success && studiesResponse.data) {
        setStudies(studiesResponse.data);
      } else {
        setError(studiesResponse.message || "Failed to load studies");
      }

      if (researchersResponse.success && researchersResponse.data) {
        setLinkedResearchers(researchersResponse.data);
      }
    } catch (err) {
      setError("Failed to load studies");
      console.error("Fetch my studies error:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Subscribe to real-time notification updates to refresh data
  useEffect(() => {
    const unsubscribe = subscribeToUpdates(() => {
      fetchData();
    });
    return unsubscribe;
  }, [subscribeToUpdates, fetchData]);

  // Accept invitation handler
  const handleAcceptInvitation = async (participantId: string) => {
    setProcessingIds((prev) => new Set(prev).add(participantId));
    try {
      const response = await api.acceptInvitation(participantId);
      if (response.success) {
        await fetchData();
      }
    } catch (err) {
      console.error("Failed to accept invitation:", err);
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(participantId);
        return next;
      });
    }
  };

  // Decline invitation handler
  const handleDeclineInvitation = async (participantId: string) => {
    setProcessingIds((prev) => new Set(prev).add(participantId));
    try {
      const response = await api.declineInvitation(participantId);
      if (response.success) {
        await fetchData();
      }
    } catch (err) {
      console.error("Failed to decline invitation:", err);
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(participantId);
        return next;
      });
    }
  };

  // Unlink from researcher handler
  const handleUnlink = async () => {
    if (!actionDialog.researcher) return;
    const participantId = actionDialog.researcher.participant_id;
    setProcessingIds((prev) => new Set(prev).add(participantId));
    setActionDialog({ isOpen: false, type: null, researcher: null });
    try {
      const response = await api.unlinkFromResearcher(participantId);
      if (response.success) {
        await fetchData();
      }
    } catch (err) {
      console.error("Failed to unlink:", err);
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(participantId);
        return next;
      });
    }
  };

  // Block researcher handler
  const handleBlock = async () => {
    if (!actionDialog.researcher) return;
    const participantId = actionDialog.researcher.participant_id;
    setProcessingIds((prev) => new Set(prev).add(participantId));
    setActionDialog({ isOpen: false, type: null, researcher: null });
    try {
      const response = await api.blockResearcher(participantId);
      if (response.success) {
        await fetchData();
      }
    } catch (err) {
      console.error("Failed to block researcher:", err);
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(participantId);
        return next;
      });
    }
  };

  // Accept researcher invitation handler (from Linked tab)
  const handleAcceptResearcherInvite = async (participantId: string) => {
    setProcessingIds((prev) => new Set(prev).add(participantId));
    try {
      const response = await api.acceptInvitation(participantId);
      if (response.success) {
        await fetchData();
        // Refresh notification count in sidebar
        refreshNotifications();
      }
    } catch (err) {
      console.error("Failed to accept researcher invitation:", err);
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(participantId);
        return next;
      });
    }
  };

  // Reject researcher invitation handler (from Linked tab)
  const handleRejectResearcherInvite = async () => {
    if (!actionDialog.researcher) return;
    const participantId = actionDialog.researcher.participant_id;
    setProcessingIds((prev) => new Set(prev).add(participantId));
    setActionDialog({ isOpen: false, type: null, researcher: null });
    try {
      const response = await api.declineInvitation(participantId);
      if (response.success) {
        await fetchData();
        // Refresh notification count in sidebar
        refreshNotifications();
      }
    } catch (err) {
      console.error("Failed to reject researcher invitation:", err);
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(participantId);
        return next;
      });
    }
  };

  // Animate content on load
  useEffect(() => {
    if (!isLoading && contentRef.current) {
      gsap.fromTo(
        contentRef.current.querySelectorAll(".animate-item"),
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.4,
          stagger: 0.08,
          ease: "power2.out",
        }
      );
    }
  }, [isLoading, studies.length, activeFilter]);

  // Filter studies based on active tab
  const invitedStudies = studies.filter(
    (s) => s.participant_status === "invited" || s.participant_status === "not_started"
  );
  const participatedStudies = studies.filter((s) => s.participant_status === "completed");
  const abandonedStudies = studies.filter((s) => s.participant_status === "abandoned" || s.participant_status === "in_progress");

  const getInitials = (name?: string, email?: string) => {
    if (name) {
      return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
    }
    if (email) {
      return email[0].toUpperCase();
    }
    return "?";
  };

  // Count pending invitations from researchers
  const pendingResearcherInvitations = linkedResearchers.filter(
    (r) => r.status === "pending_invitation"
  ).length;

  const filterTabs = [
    { id: "invited" as FilterTab, label: "Invited", count: invitedStudies.length, icon: Mail01Icon, pendingCount: 0 },
    { id: "participated" as FilterTab, label: "Participated", count: participatedStudies.length, icon: CheckmarkCircle02Icon, pendingCount: 0 },
    { id: "abandoned" as FilterTab, label: "Abandoned", count: abandonedStudies.length, icon: Cancel01Icon, pendingCount: 0 },
    { id: "linked" as FilterTab, label: "Linked to", count: linkedResearchers.length, icon: LinkSquare01Icon, pendingCount: pendingResearcherInvitations },
  ];

  const getFilteredContent = () => {
    switch (activeFilter) {
      case "invited":
        return invitedStudies;
      case "participated":
        return participatedStudies;
      case "abandoned":
        return abandonedStudies;
      default:
        return [];
    }
  };

  const filteredStudies = getFilteredContent();

  if (isLoading) {
    return (
      <div className="flex flex-col h-full">
        <PageHeader title="My Studies" />
        <MainPanel>
          <div className="space-y-4">
            <div className="flex gap-2">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-8 w-24 rounded-sm" />
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-48 rounded-xl" />
              ))}
            </div>
          </div>
        </MainPanel>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col h-full">
        <PageHeader title="My Studies" />
        <MainPanel>
          <div className="flex-1 flex flex-col items-center justify-center text-center">
            <div className="max-w-md space-y-4">
              <p className="text-muted-foreground">{error}</p>
              <Button onClick={() => window.location.reload()}>Try Again</Button>
            </div>
          </div>
        </MainPanel>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <PageHeader title="My Studies" />
      <MainPanel>
        <div ref={contentRef} className="space-y-6">
          {/* Filter Tabs */}
          <div className="flex items-center gap-1 animate-item">
            {filterTabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveFilter(tab.id)}
                className={cn(
                  "relative flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-sm transition-colors cursor-pointer",
                  activeFilter === tab.id
                    ? "bg-foreground/10 text-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                <HugeiconsIcon icon={tab.icon} size={14} />
                {tab.label}
                {tab.count > 0 && (
                  <span className={cn(
                    "ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium",
                    activeFilter === tab.id
                      ? "bg-foreground/20"
                      : "bg-muted"
                  )}>
                    {tab.count}
                  </span>
                )}
                {/* Pending invitation indicator (blue dot) */}
                {tab.pendingCount > 0 && activeFilter !== tab.id && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-500 px-1 text-[9px] font-medium text-white">
                    {tab.pendingCount}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Content based on active filter */}
          {activeFilter === "linked" ? (
            // Linked Researchers View
            <div className="space-y-4 animate-item">
              {linkedResearchers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
                    <HugeiconsIcon icon={LinkSquare01Icon} className="size-8 text-muted-foreground" />
                  </div>
                  <h2 className="text-lg font-semibold mb-2">Not linked to any researchers</h2>
                  <p className="text-sm text-muted-foreground max-w-sm">
                    When researchers add you as a participant, they&apos;ll appear here.
                    This means they have access to your participation data.
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    Researchers who have invited you or you are linked to. Accept invitations to allow them access to your participation data.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {linkedResearchers.map((researcher) => {
                      const isProcessing = processingIds.has(researcher.participant_id);
                      const isPendingInvitation = researcher.status === "pending_invitation";
                      return (
                        <Card key={researcher.participant_id} className={cn("p-4", isProcessing && "opacity-60")}>
                          <div className="flex items-center gap-3">
                            <Avatar className="size-10">
                              <AvatarImage src="" />
                              <AvatarFallback className="text-sm bg-primary/10 text-primary">
                                {getInitials(researcher.name, researcher.email)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm truncate">
                                {researcher.name || "Unknown"}
                              </p>
                              <p className="text-xs text-muted-foreground truncate">
                                {researcher.email}
                              </p>
                            </div>
                            {isPendingInvitation ? (
                              // Pending invitation badge
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-blue-500/10 text-blue-600 dark:text-blue-400">
                                <HugeiconsIcon icon={Mail01Icon} size={12} />
                                Invited
                              </span>
                            ) : (
                              // Linked - show dropdown with Unlink/Block options
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 w-8 p-0 cursor-pointer"
                                    disabled={isProcessing}
                                  >
                                    <HugeiconsIcon icon={MoreHorizontalIcon} size={16} />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-48">
                                  <DropdownMenuItem
                                    onClick={() =>
                                      setActionDialog({ isOpen: true, type: "unlink", researcher })
                                    }
                                    className="cursor-pointer"
                                  >
                                    <HugeiconsIcon icon={Delete02Icon} size={14} className="mr-2" />
                                    Unlink
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() =>
                                      setActionDialog({ isOpen: true, type: "block", researcher })
                                    }
                                    className="cursor-pointer text-destructive focus:text-destructive"
                                  >
                                    <HugeiconsIcon icon={BlockedIcon} size={14} className="mr-2" />
                                    Block Researcher
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </div>
                          {/* Footer with actions or study count */}
                          <div className="mt-3 pt-3 border-t border-border/50">
                            {isPendingInvitation ? (
                              // Accept/Reject buttons for pending invitations
                              <div className="flex items-center gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 flex-1 cursor-pointer text-xs"
                                  onClick={() =>
                                    setActionDialog({ isOpen: true, type: "reject", researcher })
                                  }
                                  disabled={isProcessing}
                                >
                                  Reject
                                </Button>
                                <Button
                                  size="sm"
                                  className="h-7 flex-1 cursor-pointer text-xs"
                                  onClick={() => handleAcceptResearcherInvite(researcher.participant_id)}
                                  disabled={isProcessing}
                                >
                                  {isProcessing ? "..." : "Accept"}
                                </Button>
                              </div>
                            ) : (
                              <p className="text-xs text-muted-foreground">
                                {researcher.study_count || 0} {(researcher.study_count || 0) === 1 ? "study" : "studies"} available
                              </p>
                            )}
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          ) : (
            // Studies View
            <div className="space-y-4 animate-item">
              {filteredStudies.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
                    <HugeiconsIcon
                      icon={activeFilter === "invited" ? Mail01Icon : activeFilter === "participated" ? CheckmarkCircle02Icon : Cancel01Icon}
                      className="size-8 text-muted-foreground"
                    />
                  </div>
                  <h2 className="text-lg font-semibold mb-2">
                    {activeFilter === "invited" && "No pending invitations"}
                    {activeFilter === "participated" && "No completed studies"}
                    {activeFilter === "abandoned" && "No abandoned studies"}
                  </h2>
                  <p className="text-sm text-muted-foreground max-w-sm">
                    {activeFilter === "invited" && "When researchers invite you to participate in studies, they'll appear here."}
                    {activeFilter === "participated" && "Studies you've completed will appear here."}
                    {activeFilter === "abandoned" && "Studies you started but didn't complete will appear here."}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredStudies.map((study) => (
                    <StudyCard
                      key={study.id}
                      study={study}
                      filterType={activeFilter}
                      isProcessing={study.participant_id ? processingIds.has(study.participant_id) : false}
                      isHighlighted={highlightedInvitation === study.participant_id}
                      onAccept={study.participant_id ? () => handleAcceptInvitation(study.participant_id!) : undefined}
                      onDecline={study.participant_id ? () => handleDeclineInvitation(study.participant_id!) : undefined}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Unlink/Block/Reject Confirmation Dialog */}
        <AlertDialog
          open={actionDialog.isOpen}
          onOpenChange={(open) =>
            !open && setActionDialog({ isOpen: false, type: null, researcher: null })
          }
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {actionDialog.type === "unlink" && "Unlink from researcher?"}
                {actionDialog.type === "block" && "Block researcher?"}
                {actionDialog.type === "reject" && "Reject invitation?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {actionDialog.type === "unlink" && (
                  <>
                    You will no longer receive study invitations from{" "}
                    <span className="font-medium">
                      {actionDialog.researcher?.name || actionDialog.researcher?.email}
                    </span>
                    . They can send you a new invitation in the future.
                  </>
                )}
                {actionDialog.type === "block" && (
                  <>
                    <span className="font-medium">
                      {actionDialog.researcher?.name || actionDialog.researcher?.email}
                    </span>{" "}
                    will not be able to send you any invitations in the future. You can manage
                    blocked researchers in your settings.
                  </>
                )}
                {actionDialog.type === "reject" && (
                  <>
                    You are rejecting the invitation from{" "}
                    <span className="font-medium">
                      {actionDialog.researcher?.name || actionDialog.researcher?.email}
                    </span>
                    . They can send you a new invitation in the future.
                  </>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={
                  actionDialog.type === "unlink"
                    ? handleUnlink
                    : actionDialog.type === "reject"
                    ? handleRejectResearcherInvite
                    : handleBlock
                }
                className={cn(
                  "cursor-pointer",
                  actionDialog.type === "block" && "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                )}
              >
                {actionDialog.type === "unlink" && "Unlink"}
                {actionDialog.type === "block" && "Block"}
                {actionDialog.type === "reject" && "Reject"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </MainPanel>
    </div>
  );
}

interface StudyCardProps {
  study: ParticipantStudy;
  filterType: FilterTab;
  isProcessing?: boolean;
  isHighlighted?: boolean;
  onAccept?: () => void;
  onDecline?: () => void;
}

function StudyCard({ study, filterType, isProcessing, isHighlighted, onAccept, onDecline }: StudyCardProps) {
  const rewardText =
    study.reward_type === "none"
      ? null
      : study.reward_type === "cash"
      ? `$${study.reward_amount?.toFixed(2)} cash`
      : study.reward_type === "giftcard"
      ? `$${study.reward_amount?.toFixed(2)} gift card`
      : null;

  const isInvited = filterType === "invited";
  const isCompleted = filterType === "participated";
  const isAbandoned = filterType === "abandoned";

  return (
    <Card
      className={cn(
        "study-card group relative overflow-hidden border-[0.5px] transition-all hover:border-foreground/20",
        isCompleted && "opacity-75",
        isProcessing && "opacity-60 pointer-events-none",
        isHighlighted && "ring-2 ring-primary ring-offset-2"
      )}
    >
      {/* Cover area */}
      <div className="relative h-24 overflow-hidden">
        {study.cover_type === "media" && study.cover_image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={study.cover_image_url}
            alt={study.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <GenerativeCardBg
            seed={study.background_seed || study.id}
            className="absolute inset-0"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />

        {/* Reward badge */}
        {rewardText && (
          <div className="absolute top-2 right-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-green-500/10 text-green-600 dark:text-green-400 backdrop-blur-sm">
              <HugeiconsIcon icon={GiftIcon} size={12} />
              {rewardText}
            </span>
          </div>
        )}

        {/* Status indicator for invited studies */}
        {isInvited && (
          <div className="absolute top-2 left-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-blue-500/10 text-blue-600 dark:text-blue-400 backdrop-blur-sm">
              <HugeiconsIcon icon={Mail01Icon} size={12} />
              New Invitation
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4 space-y-3">
        {/* Product or Owner info */}
        {(study.product || study.owner) && (
          <div className="flex items-center gap-2">
            {study.product?.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={study.product.logo_url}
                alt={study.product.name}
                className="size-5 rounded object-cover"
              />
            ) : study.owner ? (
              <div className="size-5 rounded-full bg-primary/10 flex items-center justify-center">
                <HugeiconsIcon icon={UserIcon} size={12} className="text-primary" />
              </div>
            ) : (
              <div className="size-5 rounded bg-primary/10 flex items-center justify-center text-[10px] font-medium text-primary">
                {study.product?.name.charAt(0)}
              </div>
            )}
            <span className="text-xs text-muted-foreground truncate">
              {study.product?.name || study.owner?.name || study.owner?.email}
            </span>
          </div>
        )}

        {/* Study name */}
        <div className="space-y-1">
          <h3 className="font-medium text-sm line-clamp-2">{study.name}</h3>
          {study.goal && (
            <p className="text-xs text-muted-foreground line-clamp-2">{study.goal}</p>
          )}
        </div>

        {/* Status and action */}
        <div className="flex items-center justify-between pt-2">
          {isCompleted && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-green-500/10 text-green-600 dark:text-green-400">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={12} />
              Completed
            </span>
          )}

          {isAbandoned && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-yellow-500/10 text-yellow-600 dark:text-yellow-400">
              <HugeiconsIcon icon={Clock01Icon} size={12} />
              In Progress
            </span>
          )}

          {isInvited && onAccept && onDecline ? (
            // Accept/Decline buttons for pending invitations
            <div className="flex items-center gap-2 w-full">
              <Button
                size="sm"
                variant="outline"
                className="h-7 flex-1 cursor-pointer text-xs"
                onClick={onDecline}
                disabled={isProcessing}
              >
                Decline
              </Button>
              <Button
                size="sm"
                className="h-7 flex-1 cursor-pointer text-xs"
                onClick={onAccept}
                disabled={isProcessing}
              >
                {isProcessing ? "..." : "Accept"}
              </Button>
            </div>
          ) : isInvited ? (
            <span className="text-[10px] text-muted-foreground">
              Expires if target reached
            </span>
          ) : null}

          {!isCompleted && !isInvited && (
            <Link href={`/preview/study/${study.id}`}>
              <Button size="sm" className="h-7 cursor-pointer">
                {isAbandoned ? "Continue" : "Start"}
                <HugeiconsIcon icon={ArrowRight01Icon} size={14} className="ml-1" />
              </Button>
            </Link>
          )}
        </div>
      </div>
    </Card>
  );
}
