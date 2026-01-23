"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Loading03Icon, LockPasswordIcon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import type { User } from "@/lib/api";

interface LoadingStateProps {
  message?: string;
}

export function LoadingState({ message = "Loading study..." }: LoadingStateProps) {
  return (
    <div className="h-screen w-screen bg-background flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <HugeiconsIcon icon={Loading03Icon} className="size-10 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{message}</p>
      </div>
    </div>
  );
}

interface NoStudyStateProps {
  title?: string;
  description?: string;
}

export function NoStudyState({
  title = "No study selected",
  description = "Please select a study to preview.",
}: NoStudyStateProps) {
  return (
    <div className="h-screen w-screen bg-background flex items-center justify-center">
      <div className="text-center space-y-4">
        <p className="text-lg font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

interface AccessDeniedStateProps {
  message: string;
  user: User | null;
}

export function AccessDeniedState({ message, user }: AccessDeniedStateProps) {
  return (
    <div className="h-screen w-screen bg-background flex items-center justify-center">
      <div className="max-w-md text-center space-y-6 p-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-muted">
          <HugeiconsIcon icon={LockPasswordIcon} className="size-8 text-muted-foreground" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-semibold">Access Restricted</h1>
          <p className="text-sm text-muted-foreground">{message}</p>
        </div>
        <div className="flex flex-col gap-2">
          {!user ? (
            <>
              <Link href="/login">
                <Button className="w-full cursor-pointer">Log In</Button>
              </Link>
              <p className="text-xs text-muted-foreground">
                Don&apos;t have an account?{" "}
                <Link href="/signup" className="text-foreground hover:underline">
                  Sign up
                </Link>
              </p>
            </>
          ) : (
            <Link href="/my-studies">
              <Button variant="outline" className="w-full cursor-pointer">
                View My Studies
              </Button>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export function StudyNotFoundState() {
  return (
    <div className="h-screen w-screen bg-background flex items-center justify-center">
      <div className="text-center space-y-4">
        <p className="text-lg font-medium">Study not found</p>
        <p className="text-sm text-muted-foreground">
          This study may have been deleted or is no longer available.
        </p>
      </div>
    </div>
  );
}
