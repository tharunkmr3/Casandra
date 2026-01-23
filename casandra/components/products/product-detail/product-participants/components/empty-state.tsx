"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { UserGroupIcon, Mail01Icon, Add01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";

interface EmptyStateProps {
  onInviteClick: () => void;
  onAddClick: () => void;
}

export function EmptyState({ onInviteClick, onAddClick }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center border-[0.5px] border-dashed rounded-lg">
      <div className="flex size-12 items-center justify-center rounded-xl bg-muted/50 mb-3">
        <HugeiconsIcon
          icon={UserGroupIcon}
          size={24}
          strokeWidth={1.5}
          className="text-muted-foreground"
        />
      </div>
      <p className="text-sm font-medium mb-1">No participants yet</p>
      <p className="text-xs text-muted-foreground mb-4">
        Add or invite participants to this product
      </p>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={onInviteClick}
          className="cursor-pointer"
        >
          <HugeiconsIcon icon={Mail01Icon} size={14} strokeWidth={2} />
          Invite by Email
        </Button>
        <Button size="sm" onClick={onAddClick} className="cursor-pointer">
          <HugeiconsIcon icon={Add01Icon} size={14} strokeWidth={2} />
          Add Existing
        </Button>
      </div>
    </div>
  );
}
