"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import { Mail01Icon } from "@hugeicons/core-free-icons";
import { PageHeader, MainPanel } from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMyStudies } from "./hooks";
import { StudyListItem } from "./components";

export default function MyStudiesPage() {
  const contentRef = useRef<HTMLDivElement>(null);

  const { studies, isLoading, error } = useMyStudies();

  // Animate content on load
  useEffect(() => {
    if (!isLoading && contentRef.current) {
      gsap.fromTo(
        contentRef.current.querySelectorAll(".animate-item"),
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.4,
          stagger: 0.08,
          ease: "power2.out",
        }
      );
    }
  }, [isLoading, studies.length]);

  if (isLoading) {
    return (
      <div className="flex flex-col h-full">
        <PageHeader title="My Studies" />
        <MainPanel>
          <div className="max-w-2xl mx-auto">
            <div className="divide-y divide-border">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-4 py-4">
                  <Skeleton className="size-14 rounded-lg" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </MainPanel>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col h-full">
        <PageHeader title="My Studies" />
        <MainPanel>
          <div className="flex-1 flex flex-col items-center justify-center text-center">
            <div className="max-w-md space-y-4">
              <p className="text-muted-foreground">{error}</p>
              <Button onClick={() => window.location.reload()}>Try Again</Button>
            </div>
          </div>
        </MainPanel>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <PageHeader title="My Studies" />
      <MainPanel>
        <div ref={contentRef} className="max-w-2xl mx-auto">
          {studies.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center animate-item">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
                <HugeiconsIcon icon={Mail01Icon} className="size-8 text-muted-foreground" />
              </div>
              <h2 className="text-lg font-semibold mb-2">No studies yet</h2>
              <p className="text-sm text-muted-foreground max-w-sm">
                When researchers invite you to participate in studies, they&apos;ll appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border animate-item">
              {studies.map((study) => (
                <StudyListItem key={study.id} study={study} />
              ))}
            </div>
          )}
        </div>
      </MainPanel>
    </div>
  );
}
