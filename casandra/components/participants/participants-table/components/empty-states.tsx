"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { UserGroupIcon, Search01Icon, Add01Icon } from "@hugeicons/core-free-icons";
import { EmptyState } from "@/components/shared";

interface NoParticipantsProps {
  onAddParticipant: () => void;
}

export function NoParticipantsEmpty({ onAddParticipant }: NoParticipantsProps) {
  return (
    <div className="flex items-center justify-center h-full p-8">
      <EmptyState
        icon={UserGroupIcon}
        title="No participants yet"
        description="Invite participants to your participant pool to include them in studies"
        action={{
          label: "Invite Participant",
          onClick: onAddParticipant,
          icon: Add01Icon,
        }}
      />
    </div>
  );
}

export function NoMatchingFiltersEmpty() {
  return (
    <div className="flex items-center justify-center py-16">
      <div className="text-center">
        <HugeiconsIcon
          icon={Search01Icon}
          size={32}
          className="mx-auto text-muted-foreground mb-2"
        />
        <p className="text-sm text-muted-foreground">No participants match your filters</p>
      </div>
    </div>
  );
}
