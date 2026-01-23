"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Alert02Icon } from "@hugeicons/core-free-icons";

interface EmailCheckResult {
  exists: boolean;
}

interface EmailStatusBadgeProps {
  isCheckingEmail: boolean;
  emailCheckResult: EmailCheckResult | null;
}

export function EmailStatusBadge({ isCheckingEmail, emailCheckResult }: EmailStatusBadgeProps) {
  if (isCheckingEmail) {
    return <span className="text-[11px] text-muted-foreground">Checking...</span>;
  }

  if (!emailCheckResult) return null;

  if (emailCheckResult.exists) {
    return (
      <div className="flex items-center gap-2">
        <div
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px]"
          style={{ backgroundColor: "rgba(234, 179, 8, 0.15)" }}
        >
          <HugeiconsIcon icon={Alert02Icon} size={12} className="text-yellow-600" />
          <span className="text-yellow-600">Already exists</span>
        </div>
        <span className="text-[11px] text-muted-foreground">
          This email is already in your participants list
        </span>
      </div>
    );
  }

  return null;
}
