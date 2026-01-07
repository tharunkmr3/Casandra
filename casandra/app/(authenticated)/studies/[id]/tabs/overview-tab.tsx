"use client";

import { useState, useEffect, useRef } from "react";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Edit02Icon,
  Calendar01Icon,
  Target01Icon,
  UserGroupIcon,
  Clock01Icon,
  GiftIcon,
  Loading03Icon,
} from "@hugeicons/core-free-icons";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { api, type Study } from "@/lib/api";

interface OverviewTabProps {
  study: Study;
  onUpdate: () => void;
}

export function OverviewTab({ study, onUpdate }: OverviewTabProps) {
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({
    name: study.name,
    goal: study.goal || "",
    instructions: study.instructions || "",
  });
  const contentRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);

  // Check if study has audience/rewards config (study has been shared/started)
  const hasAudienceConfig = study.status !== "draft" || 
    study.target_responses !== null || 
    study.end_date !== null || 
    study.tester_group_id !== null;
  
  const hasRewardsConfig = study.status !== "draft" || 
    (study.reward_type !== "none" && study.reward_type !== null);

  useEffect(() => {
    if (!hasAnimated.current && contentRef.current) {
      hasAnimated.current = true;
      const items = contentRef.current.querySelectorAll(".animate-item");
      gsap.fromTo(
        items,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.4,
          stagger: 0.06,
          ease: "power3.out",
        }
      );
    }
  }, []);

  const handleSave = async () => {
    setIsEditing(true);
    try {
      await api.updateStudy(study.id, {
        name: editData.name,
        goal: editData.goal || null,
        instructions: editData.instructions || null,
      });
      setShowEditDialog(false);
      onUpdate();
    } catch {
      // Handle error
    } finally {
      setIsEditing(false);
    }
  };

  const getCompletionRate = () => {
    if (!study.target_responses || study.target_responses === 0) return null;
    return Math.min(100, Math.round((study.total_responses / study.target_responses) * 100));
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "Not set";
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const completionRate = getCompletionRate();

  return (
    <div ref={contentRef} className="p-6 space-y-6 max-w-4xl mx-auto">
      {/* Study Details */}
      <Card className="animate-item">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm">Study Details</CardTitle>
            <CardDescription>Basic information about this study</CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowEditDialog(true)}
            className="cursor-pointer"
          >
            <HugeiconsIcon icon={Edit02Icon} size={16} strokeWidth={2} />
            Edit
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-muted-foreground mb-1">Name</p>
              <p className="text-sm font-medium">{study.name}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Product</p>
              <p className="text-sm font-medium flex items-center gap-2">
                {study.product?.name || "Unknown"}
                <Badge variant="outline" className="text-xs">
                  {study.product?.id?.slice(0, 8)}...
                </Badge>
              </p>
            </div>
          </div>
          {study.goal && (
            <div>
              <p className="text-xs text-muted-foreground mb-1">Goal</p>
              <p className="text-sm">{study.goal}</p>
            </div>
          )}
          {study.instructions && (
            <div>
              <p className="text-xs text-muted-foreground mb-1">Instructions for Testers</p>
              <p className="text-sm whitespace-pre-wrap">{study.instructions}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Progress - Only show when study has started or has responses */}
      {(study.status !== "draft" || study.total_responses > 0) && (
        <Card className="animate-item">
          <CardHeader>
            <CardTitle className="text-sm">Progress</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <HugeiconsIcon icon={UserGroupIcon} size={14} strokeWidth={2} />
                  <span className="text-xs">Responses</span>
                </div>
                <p className="text-2xl font-semibold">{study.total_responses || 0}</p>
              </div>
              {study.target_responses && (
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <HugeiconsIcon icon={Target01Icon} size={14} strokeWidth={2} />
                    <span className="text-xs">Target</span>
                  </div>
                  <p className="text-2xl font-semibold">{study.target_responses}</p>
                </div>
              )}
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <HugeiconsIcon icon={Clock01Icon} size={14} strokeWidth={2} />
                  <span className="text-xs">Avg. Duration</span>
                </div>
                <p className="text-2xl font-semibold">
                  {study.average_completion_time
                    ? `${Math.round(study.average_completion_time / 60)}m`
                    : "--"}
                </p>
              </div>
              {study.end_date && (
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <HugeiconsIcon icon={Calendar01Icon} size={14} strokeWidth={2} />
                    <span className="text-xs">End Date</span>
                  </div>
                  <p className="text-lg font-medium">
                    {new Date(study.end_date).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                </div>
              )}
            </div>

            {completionRate !== null && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Completion</span>
                  <span className="font-medium">{completionRate}%</span>
                </div>
                <Progress value={completionRate} className="h-2" />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Audience Settings - Only show when configured */}
      {hasAudienceConfig && (
        <Card className="animate-item">
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <HugeiconsIcon icon={UserGroupIcon} size={16} strokeWidth={2} />
              Audience
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {study.target_responses && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Target Responses</p>
                  <p className="text-sm font-medium">{study.target_responses}</p>
                </div>
              )}
              {study.end_date && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">End Date</p>
                  <p className="text-sm font-medium">{formatDate(study.end_date)}</p>
                </div>
              )}
              <div>
                <p className="text-xs text-muted-foreground mb-1">Target Group</p>
                <p className="text-sm font-medium">
                  {study.tester_group_id ? "Specific Group" : "All Participants"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Rewards - Only show when configured */}
      {hasRewardsConfig && (
        <Card className="animate-item">
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <HugeiconsIcon icon={GiftIcon} size={16} strokeWidth={2} />
              Rewards
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Type</p>
                <p className="text-sm font-medium capitalize">{study.reward_type || "None"}</p>
              </div>
              {study.reward_type !== "none" && study.reward_amount && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Amount</p>
                  <p className="text-sm font-medium">${study.reward_amount.toFixed(2)}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Timeline */}
      <Card className="animate-item">
        <CardHeader>
          <CardTitle className="text-sm">Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-muted-foreground mb-1">Created</p>
              <p className="text-sm">{formatDate(study.created_at)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Last Updated</p>
              <p className="text-sm">{formatDate(study.updated_at)}</p>
            </div>
            {study.end_date && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">End Date</p>
                <p className="text-sm">{formatDate(study.end_date)}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-muted-foreground mb-1">Status</p>
              <Badge variant="outline" className="capitalize">
                {study.status}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Study</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={editData.name}
                onChange={(e) => setEditData({ ...editData, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="goal">Goal</Label>
              <Textarea
                id="goal"
                value={editData.goal}
                onChange={(e) => setEditData({ ...editData, goal: e.target.value })}
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="instructions">Instructions</Label>
              <Textarea
                id="instructions"
                value={editData.instructions}
                onChange={(e) => setEditData({ ...editData, instructions: e.target.value })}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowEditDialog(false)}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={isEditing} className="cursor-pointer">
              {isEditing && (
                <HugeiconsIcon icon={Loading03Icon} className="size-4 animate-spin" />
              )}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

