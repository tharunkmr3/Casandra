"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  Search01Icon,
  Loading03Icon,
  CheckmarkCircle02Icon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ProductRole, ProductLocation, Participant } from "@/lib/api";

interface AddParticipantsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  availableParticipants: Participant[];
  isLoading: boolean;
  participantSearch: string;
  onSearchChange: (value: string) => void;
  selectedParticipantIds: string[];
  onToggleSelection: (id: string) => void;
  roles: ProductRole[];
  locations: ProductLocation[];
  addRoleId: string;
  onAddRoleIdChange: (id: string) => void;
  addLocationId: string;
  onAddLocationIdChange: (id: string) => void;
  isSubmitting: boolean;
  onSubmit: () => void;
  onCancel: () => void;
}

export function AddParticipantsDialog({
  open,
  onOpenChange,
  availableParticipants,
  isLoading,
  participantSearch,
  onSearchChange,
  selectedParticipantIds,
  onToggleSelection,
  roles,
  locations,
  addRoleId,
  onAddRoleIdChange,
  addLocationId,
  onAddLocationIdChange,
  isSubmitting,
  onSubmit,
  onCancel,
}: AddParticipantsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add Existing Participants</DialogTitle>
          <DialogDescription>
            Select participants from your global list to add to this product
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="relative">
            <HugeiconsIcon
              icon={Search01Icon}
              size={16}
              strokeWidth={2}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              placeholder="Search participants..."
              value={participantSearch}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="max-h-[300px] overflow-y-auto border-[0.5px] rounded-lg">
            {isLoading ? (
              <div className="p-4 space-y-2">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : availableParticipants.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm text-muted-foreground">
                  No available participants found
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {availableParticipants.map((p) => (
                  <label
                    key={p.id}
                    className="flex items-center gap-3 p-3 cursor-pointer hover:bg-muted/50"
                  >
                    <input
                      type="checkbox"
                      checked={selectedParticipantIds.includes(p.id)}
                      onChange={() => onToggleSelection(p.id)}
                      className="rounded border-border"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {p.full_name ||
                          `${p.first_name || ""} ${p.last_name || ""}`.trim() ||
                          p.email}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {p.email}
                      </p>
                    </div>
                    {selectedParticipantIds.includes(p.id) && (
                      <HugeiconsIcon
                        icon={CheckmarkCircle02Icon}
                        size={16}
                        className="text-primary"
                      />
                    )}
                  </label>
                ))}
              </div>
            )}
          </div>

          {selectedParticipantIds.length > 0 && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Assign Role (optional)</Label>
                <Select value={addRoleId} onValueChange={onAddRoleIdChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((role) => (
                      <SelectItem key={role.id} value={role.id}>
                        <div className="flex items-center gap-2">
                          <div
                            className="size-2 rounded-full"
                            style={{ backgroundColor: role.color }}
                          />
                          {role.name}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Assign Location (optional)</Label>
                <Select value={addLocationId} onValueChange={onAddLocationIdChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select location" />
                  </SelectTrigger>
                  <SelectContent>
                    {locations.map((loc) => (
                      <SelectItem key={loc.id} value={loc.id}>
                        {loc.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} className="cursor-pointer">
            Cancel
          </Button>
          <Button
            onClick={onSubmit}
            disabled={isSubmitting || selectedParticipantIds.length === 0}
            className="cursor-pointer"
          >
            {isSubmitting && (
              <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin" />
            )}
            Add {selectedParticipantIds.length} Participant
            {selectedParticipantIds.length !== 1 ? "s" : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
