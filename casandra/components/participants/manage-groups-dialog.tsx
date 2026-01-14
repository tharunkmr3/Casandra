"use client";

import { useState, useEffect } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Delete02Icon,
  PencilEdit02Icon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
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
import { api, type ParticipantGroup } from "@/lib/api";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface ManageGroupsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  groups: ParticipantGroup[];
  onGroupsChange: () => void;
}

const PRESET_COLORS = [
  "#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899",
  "#06B6D4", "#84CC16", "#F97316", "#6366F1", "#14B8A6", "#A855F7",
];

// Group Form Dialog Component (for both create and edit)
function GroupFormDialog({
  isOpen,
  onClose,
  onSave,
  group,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
  group?: ParticipantGroup | null;
}) {
  const [name, setName] = useState("");
  const [color, setColor] = useState(PRESET_COLORS[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isEditing = !!group;

  useEffect(() => {
    if (isOpen) {
      if (group) {
        setName(group.name);
        setColor(group.color || PRESET_COLORS[0]);
      } else {
        setName("");
        setColor(PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)]);
      }
    }
  }, [isOpen, group]);

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("Group name is required");
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEditing && group) {
        const result = await api.updateParticipantGroup(group.id, {
          name: name.trim(),
          color,
        });
        if (result.success) {
          toast.success("Group updated successfully");
          onSave();
          onClose();
        } else {
          toast.error(result.message || "Failed to update group");
        }
      } else {
        const result = await api.createParticipantGroup({
          name: name.trim(),
          color,
        });
        if (result.success) {
          toast.success("Group created successfully");
          onSave();
          onClose();
        } else {
          toast.error(result.message || "Failed to create group");
        }
      }
    } catch (error) {
      console.error("Failed to save group:", error);
      toast.error(isEditing ? "Failed to update group" : "Failed to create group");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-[400px]">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Group" : "Create New Group"}</DialogTitle>
          <DialogDescription>
            {isEditing 
              ? "Update the group name and color."
              : "Create a new group to organize your participants."
            }
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="group-name" className="text-xs">Group Name</Label>
            <Input
              id="group-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter group name"
              className="text-[13px] h-9"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter" && !isSubmitting) {
                  handleSubmit();
                }
              }}
            />
          </div>

          <div className="space-y-2">
            <Label className="text-xs">Color</Label>
            <div className="flex flex-wrap gap-2">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={cn(
                    "size-7 rounded-md border-2 transition-all",
                    color === c
                      ? "border-foreground scale-110"
                      : "border-border hover:border-foreground/50"
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting || !name.trim()}>
            {isSubmitting ? "Saving..." : isEditing ? "Save Changes" : "Create Group"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ManageGroupsDialog({
  isOpen,
  onClose,
  groups,
  onGroupsChange,
}: ManageGroupsDialogProps) {
  const [localGroups, setLocalGroups] = useState<ParticipantGroup[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<ParticipantGroup | null>(null);
  const [deleteGroupId, setDeleteGroupId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setLocalGroups([...groups]);
      setIsFormOpen(false);
      setEditingGroup(null);
    }
  }, [isOpen, groups]);

  const handleOpenCreate = () => {
    setEditingGroup(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (group: ParticipantGroup) => {
    setEditingGroup(group);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingGroup(null);
  };

  const handleFormSave = () => {
    onGroupsChange();
  };

  const handleDeleteGroup = async () => {
    if (!deleteGroupId) return;

    setIsDeleting(true);
    try {
      await api.deleteParticipantGroup(deleteGroupId);
      toast.success("Group deleted successfully");
      setDeleteGroupId(null);
      onGroupsChange();
    } catch (error) {
      console.error("Failed to delete group:", error);
      toast.error("Failed to delete group");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-[500px] max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Manage Groups</DialogTitle>
            <DialogDescription>
              Create and manage participant groups. Groups help organize your participants.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto">
            {/* Groups List */}
            <div className="space-y-1">
              {localGroups.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">
                  No groups yet. Create your first group to get started.
                </p>
              ) : (
                localGroups.map((group) => (
                  <div
                    key={group.id}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-md hover:bg-muted/50 transition-colors"
                  >
                    <div
                      className="size-3 rounded-full shrink-0"
                      style={{ backgroundColor: group.color || "#3B82F6" }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{group.name}</p>
                      {group.participant_count !== undefined && (
                        <p className="text-xs text-muted-foreground">
                          {group.participant_count} participant{group.participant_count !== 1 ? "s" : ""}
                        </p>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 cursor-pointer shrink-0"
                      onClick={() => handleOpenEdit(group)}
                    >
                      <HugeiconsIcon icon={PencilEdit02Icon} size={14} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 cursor-pointer shrink-0 text-destructive hover:text-destructive"
                      onClick={() => setDeleteGroupId(group.id)}
                    >
                      <HugeiconsIcon icon={Delete02Icon} size={14} />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-2 pt-4 border-t border-border">
            <Button size="sm" onClick={handleOpenCreate}>
              <HugeiconsIcon icon={Add01Icon} size={14} className="mr-1" />
              Add Group
            </Button>
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Group Form Dialog (Create/Edit) */}
      <GroupFormDialog
        isOpen={isFormOpen}
        onClose={handleCloseForm}
        onSave={handleFormSave}
        group={editingGroup}
      />

      {/* Delete Confirmation */}
      <AlertDialog
        open={!!deleteGroupId}
        onOpenChange={(open) => !open && setDeleteGroupId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Group</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this group? All participants in this
              group will have their group assignment removed. This action cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteGroup}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
