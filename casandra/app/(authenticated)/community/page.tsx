"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { GlobeIcon } from "@hugeicons/core-free-icons";
import { PageHeader, MainPanel } from "@/components/dashboard";

export default function CommunityPage() {
  return (
    <div className="flex flex-col h-full">
      <PageHeader title="Community" />
      <MainPanel>
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="p-4 rounded-full bg-muted mb-4">
            <HugeiconsIcon
              icon={GlobeIcon}
              size={32}
              className="text-muted-foreground"
            />
          </div>
          <h3 className="text-lg font-medium mb-2">Community</h3>
          <p className="text-sm text-muted-foreground max-w-sm">
            Connect with other researchers and participants. Coming soon.
          </p>
        </div>
      </MainPanel>
    </div>
  );
}
