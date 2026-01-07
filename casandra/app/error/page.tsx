"use client";

import { useRouter } from "next/navigation";
import { AuthLayout, AuthCard } from "@/components/auth";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";

export default function AuthErrorPage() {
  const router = useRouter();

  return (
    <AuthLayout>
      <AuthCard>
        <div className="flex flex-col items-center justify-center space-y-4 py-8 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
            <HugeiconsIcon
              icon={Cancel01Icon}
              className="size-8 text-destructive"
            />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              Verification failed
            </h1>
            <p className="text-sm text-muted-foreground">
              The verification link may have expired or is invalid. Please try
              again.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Button
              className="cursor-pointer"
              onClick={() => router.push("/signup")}
            >
              Sign up again
            </Button>
            <Button
              variant="outline"
              className="cursor-pointer"
              onClick={() => router.push("/login")}
            >
              Back to login
            </Button>
          </div>
        </div>
      </AuthCard>
    </AuthLayout>
  );
}

