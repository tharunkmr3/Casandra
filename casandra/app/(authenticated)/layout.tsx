"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/dashboard";
import { useAuth } from "@/lib/auth-context";
import { FocusModeProvider, useFocusModeSafe } from "@/lib/focus-mode-context";
import { NotificationProvider } from "@/lib/notification-context";
import { ResearcherNotificationProvider } from "@/lib/researcher-notification-context";
import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push("/login");
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading) {
    return (
      <div className="flex h-screen w-full">
        {/* Sidebar skeleton */}
        <div className="hidden w-64 flex-col gap-4 border-r-[0.5px] border-border p-4 md:flex">
          <div className="flex items-center gap-2">
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="h-5 w-24" />
          </div>
          <div className="space-y-2 pt-4">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
          <div className="mt-auto space-y-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <div className="flex items-center gap-2 pt-4">
              <Skeleton className="size-8 rounded-full" />
              <div className="space-y-1">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-2 w-32" />
              </div>
            </div>
          </div>
        </div>
        {/* Main content skeleton */}
        <div className="flex flex-1 flex-col">
          <div className="flex h-14 items-center gap-4 border-b-[0.5px] border-border px-4">
            <Skeleton className="size-8 md:hidden" />
            <Skeleton className="h-5 w-32" />
          </div>
          <div className="flex-1 p-6">
            <div className="space-y-6">
              <Skeleton className="h-8 w-48" />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Skeleton className="h-32 rounded-lg" />
                <Skeleton className="h-32 rounded-lg" />
                <Skeleton className="h-32 rounded-lg" />
                <Skeleton className="h-32 rounded-lg" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <FocusModeProvider>
      <NotificationProvider>
        <ResearcherNotificationProvider>
          <TooltipProvider delayDuration={0}>
            <SidebarProvider>
              <DashboardContent>{children}</DashboardContent>
            </SidebarProvider>
          </TooltipProvider>
        </ResearcherNotificationProvider>
      </NotificationProvider>
    </FocusModeProvider>
  );
}

function DashboardContent({ children }: { children: React.ReactNode }) {
  const focusMode = useFocusModeSafe();
  const isFocusMode = focusMode?.isFocusMode ?? false;

  return (
    <>
      <div
        className="transition-all duration-300 ease-in-out"
        style={{
          width: isFocusMode ? 0 : "auto",
          minWidth: isFocusMode ? 0 : "auto",
          opacity: isFocusMode ? 0 : 1,
          pointerEvents: isFocusMode ? "none" : "auto",
          overflow: isFocusMode ? "hidden" : "visible",
        }}
      >
        <AppSidebar />
      </div>
      <SidebarInset 
        className="overflow-hidden min-w-0 h-svh transition-all duration-300 ease-in-out"
      >
        {children}
      </SidebarInset>
    </>
  );
}

