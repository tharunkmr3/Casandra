"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { gsap } from "gsap";

const LOGOS = [
  { name: "Airbnb", width: 100 },
  { name: "Spotify", width: 95 },
  { name: "Stripe", width: 70 },
  { name: "Notion", width: 90 },
  { name: "Figma", width: 75 },
  { name: "Linear", width: 85 },
  { name: "Vercel", width: 90 },
  { name: "Slack", width: 85 },
];

function LogoPlaceholder({ name, width }: { name: string; width: number }) {
  return (
    <div
      className="flex items-center justify-center px-8 py-4 opacity-40 hover:opacity-70 transition-opacity duration-300 cursor-pointer"
      style={{ width: width + 60 }}
    >
      <span className="text-lg font-medium tracking-tight text-foreground/70">
        {name}
      </span>
    </div>
  );
}

export function LogosSection() {
  const containerRef = useRef<HTMLDivElement>(null);
  const track1Ref = useRef<HTMLDivElement>(null);
  const track2Ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!track1Ref.current || !track2Ref.current) return;

    const track1 = track1Ref.current;
    const track2 = track2Ref.current;

    // Calculate track width
    const trackWidth = track1.scrollWidth / 2;

    // Create GSAP context for proper cleanup
    const ctx = gsap.context(() => {
      // First track - moving left
      gsap.to(track1, {
        x: -trackWidth,
        duration: 30,
        ease: "none",
        repeat: -1,
      });

      // Second track - moving right (starts offset)
      gsap.fromTo(
        track2,
        { x: -trackWidth },
        {
          x: 0,
          duration: 35,
          ease: "none",
          repeat: -1,
        }
      );
    });

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={containerRef}
      className="relative py-20 overflow-hidden border-y border-[0.5px] border-border/30"
    >
      {/* Subtle gradient overlays */}
      <div className="absolute inset-y-0 left-0 w-40 bg-gradient-to-r from-background to-transparent z-10 pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-40 bg-gradient-to-l from-background to-transparent z-10 pointer-events-none" />

      <div className="text-center mb-12">
        <p className="text-sm font-medium text-muted-foreground uppercase tracking-widest">
          Trusted by teams at
        </p>
      </div>

      <div className="space-y-8">
        {/* First row - moving left */}
        <div className="relative overflow-hidden">
          <div
            ref={track1Ref}
            className="flex items-center"
            style={{ width: "fit-content" }}
          >
            {[...LOGOS, ...LOGOS].map((logo, index) => (
              <LogoPlaceholder key={`row1-${index}`} {...logo} />
            ))}
          </div>
        </div>

        {/* Second row - moving right */}
        <div className="relative overflow-hidden">
          <div
            ref={track2Ref}
            className="flex items-center"
            style={{ width: "fit-content" }}
          >
            {[...LOGOS.slice().reverse(), ...LOGOS.slice().reverse()].map(
              (logo, index) => (
                <LogoPlaceholder key={`row2-${index}`} {...logo} />
              )
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
