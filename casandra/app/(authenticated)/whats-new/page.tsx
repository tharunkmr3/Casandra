"use client";

import { useRef, useEffect } from "react";
import gsap from "gsap";
import { PageHeader, MainPanel } from "@/components/dashboard";
import { Card } from "@/components/ui/card";
import { ProgressiveBlur } from "@/components/motion-primitives/progressive-blur";
import { GenerativeCardBg } from "@/components/ui/generative-card-bg";

interface ChangelogEntry {
  id: string;
  date: string;
  title: string;
  description: string;
  seed: string;
}

const changelogEntries: ChangelogEntry[] = [
  {
    id: "1",
    date: "January 7, 2026",
    title: "Trash & Global Search",
    description: "Added trash functionality for studies - deleted studies are now moved to trash and permanently removed after 30 days. Introduced global search (⌘K) to quickly find studies, participants, and products across your workspace.",
    seed: "trash-search-feature",
  },
  {
    id: "2",
    date: "January 5, 2026",
    title: "Improved Study Editor",
    description: "Enhanced the task flow editor with better drag-and-drop support, new question types including datetime picker, and improved prototype viewer for Figma embeds.",
    seed: "study-editor-v2",
  },
  {
    id: "3",
    date: "December 28, 2025",
    title: "Participant Management",
    description: "New participant groups feature lets you organize participants into custom groups. Added bulk actions for managing multiple participants at once, and improved filtering options.",
    seed: "participant-groups",
  },
  {
    id: "4",
    date: "December 15, 2025",
    title: "Response Analytics",
    description: "View detailed analytics for your study responses including completion rates, average time spent, and daily response trends. Export responses to CSV for further analysis.",
    seed: "response-analytics",
  },
  {
    id: "5",
    date: "December 1, 2025",
    title: "Welcome to Casandra",
    description: "Initial release of Casandra - your all-in-one platform for user testing. Create studies, manage participants, collect feedback, and analyze results in one place.",
    seed: "initial-release",
  },
];

export default function WhatsNewPage() {
  const contentRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (!hasAnimated.current && contentRef.current) {
      hasAnimated.current = true;
      
      gsap.fromTo(
        contentRef.current.children,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.5,
          stagger: 0.08,
          ease: "power3.out",
        }
      );
    }
  }, []);

  return (
    <div className="flex flex-col h-full">
      <PageHeader title="What's New" />
      <MainPanel>
        <div ref={contentRef} className="max-w-2xl mx-auto space-y-6 py-4">
          {changelogEntries.map((entry) => (
            <Card key={entry.id} className="p-0 overflow-hidden">
              {/* Cover image with gradient */}
              <div className="relative h-32 overflow-hidden">
                <GenerativeCardBg seed={entry.seed} isHovered={false} />
                <ProgressiveBlur
                  className="pointer-events-none absolute bottom-0 left-0 h-[70%] w-full"
                  blurIntensity={4}
                />
                <div className="absolute bottom-4 left-4 right-4">
                  <p className="text-xs text-white/70">{entry.date}</p>
                  <h3 className="text-lg font-semibold text-white mt-0.5">{entry.title}</h3>
                </div>
              </div>
              
              {/* Description */}
              <div className="p-4 pt-3">
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {entry.description}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </MainPanel>
    </div>
  );
}

