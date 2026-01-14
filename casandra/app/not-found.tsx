"use client";

import { useRouter } from "next/navigation";
import { AuthLayout, AuthCard } from "@/components/auth";
import { HugeiconsIcon } from "@hugeicons/react";
import { Search01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  const router = useRouter();

  return (
    <AuthLayout>
      <AuthCard>
        <div className="flex flex-col items-center justify-center space-y-4 py-8 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <HugeiconsIcon
              icon={Search01Icon}
              className="size-8 text-muted-foreground"
            />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              Page not found
            </h1>
            <p className="text-sm text-muted-foreground">
              The page you&apos;re looking for doesn&apos;t exist or has been moved.
            </p>
          </div>
          <Button
            className="cursor-pointer"
            onClick={() => router.push("/")}
          >
            Go Home
          </Button>
        </div>
      </AuthCard>
    </AuthLayout>
  );
}
