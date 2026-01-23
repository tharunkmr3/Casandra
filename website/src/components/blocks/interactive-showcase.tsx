"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import { Play, Pause } from "lucide-react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

interface InteractiveShowcaseProps {
  imageSrc: string;
  imageAlt: string;
}

export function InteractiveShowcase({
  imageSrc = "/app-screenshot.jpg",
  imageAlt = "Casandra App Interface",
}: InteractiveShowcaseProps) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    if (!contentRef.current || !imageRef.current) return;

    const ctx = gsap.context(() => {
      // Content fade in
      gsap.fromTo(
        contentRef.current,
        { opacity: 0, y: 50 },
        {
          opacity: 1,
          y: 0,
          duration: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: contentRef.current,
            start: "top 80%",
            toggleActions: "play none none none",
          },
        }
      );

      // Image scale and reveal
      gsap.fromTo(
        imageRef.current,
        { scale: 0.9, opacity: 0 },
        {
          scale: 1,
          opacity: 1,
          duration: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: imageRef.current,
            start: "top 80%",
            toggleActions: "play none none none",
          },
        }
      );
    });

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative py-24 md:py-32 px-4 overflow-hidden"
    >
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full bg-primary/5 blur-3xl" />
      </div>

      <div className="mx-auto max-w-container relative">
        {/* Section header */}
        <div ref={contentRef} className="text-center mb-16">
          <p className="text-sm font-medium text-primary uppercase tracking-widest mb-4">
            See It In Action
          </p>
          <h2 className="text-3xl md:text-4xl font-semibold text-foreground mb-4">
            Beautiful research experiences
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto mb-8">
            Every detail is designed to make research engaging and enjoyable
            for both researchers and participants.
          </p>
        </div>

        {/* Image container with hover effects */}
        <div ref={imageRef} className="relative max-w-5xl mx-auto">
          {/* Browser frame */}
          <div
            className={cn(
              "relative rounded-2xl border border-[0.5px] border-border/50 bg-gradient-to-b from-muted/50 to-muted/30 p-3 shadow-2xl transition-all duration-500",
              isHovered && "shadow-primary/10 border-primary/20"
            )}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            {/* Browser chrome */}
            <div className="flex items-center gap-2 mb-3">
              <div className="flex gap-1.5">
                <div className="h-2.5 w-2.5 rounded-full bg-red-500/80" />
                <div className="h-2.5 w-2.5 rounded-full bg-yellow-500/80" />
                <div className="h-2.5 w-2.5 rounded-full bg-green-500/80" />
              </div>
              <div className="flex-1 flex justify-center">
                <div className="px-4 py-1 rounded-md bg-muted/50 text-xs text-muted-foreground">
                  app.casandra.io
                </div>
              </div>
              <div className="w-16" />
            </div>

            {/* Image with hover effect */}
            <div className="relative aspect-[16/10] rounded-lg overflow-hidden bg-muted">
              <Image
                src={imageSrc}
                alt={imageAlt}
                fill
                className={cn(
                  "object-cover transition-transform duration-700 ease-out",
                  isHovered && "scale-[1.02]"
                )}
                priority
              />

              {/* Subtle gradient overlay on hover */}
              <div
                className={cn(
                  "absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 transition-opacity duration-500",
                  isHovered && "opacity-100"
                )}
              />

              {/* Play button overlay */}
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className={cn(
                  "absolute bottom-4 right-4 flex items-center gap-2 px-4 py-2 rounded-full",
                  "bg-background/90 backdrop-blur-sm border border-[0.5px] border-border/50",
                  "text-sm font-medium text-foreground",
                  "transition-all duration-300 hover:scale-105 hover:bg-background",
                  "cursor-pointer"
                )}
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-4 w-4" />
                    Pause Demo
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Watch Demo
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Glow effect */}
          <div
            className={cn(
              "absolute -inset-px rounded-2xl bg-gradient-to-b from-primary/20 to-transparent blur-xl -z-10 transition-opacity duration-500",
              isHovered ? "opacity-70" : "opacity-40"
            )}
          />
        </div>
      </div>
    </section>
  );
}
