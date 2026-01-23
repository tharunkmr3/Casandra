"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { PenLine, Send, LineChart, ArrowRight } from "lucide-react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

const STEPS = [
  {
    number: "01",
    icon: PenLine,
    title: "Design Your Study",
    description:
      "Use our visual editor to create engaging research studies. Choose from surveys, prototype tests, A/B comparisons, or media feedback. Add questions, set up task flows, and customize the experience.",
    details: [
      "Drag-and-drop interface",
      "20+ question types",
      "Custom branding options",
      "Preview before launch",
    ],
  },
  {
    number: "02",
    icon: Send,
    title: "Reach Your Audience",
    description:
      "Invite participants from your database or recruit new ones. Send personalized email invitations, share links, or target specific user segments. Set incentives to boost response rates.",
    details: [
      "Participant targeting",
      "Email invitations",
      "Reward automation",
      "Group management",
    ],
  },
  {
    number: "03",
    icon: LineChart,
    title: "Unlock Insights",
    description:
      "Watch responses flow in real-time. Our AI analyzes patterns, surfaces key themes, and generates actionable recommendations. Export reports or share findings with your team instantly.",
    details: [
      "Real-time analytics",
      "AI-powered analysis",
      "Exportable reports",
      "Team collaboration",
    ],
  },
];

export function HowItWorksSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const stepsRef = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (!sectionRef.current || !lineRef.current) return;

    const ctx = gsap.context(() => {
      // Animate the connecting line
      gsap.fromTo(
        lineRef.current,
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: "none",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 60%",
            end: "bottom 60%",
            scrub: 1,
          },
        }
      );

      // Animate each step
      stepsRef.current.forEach((step, index) => {
        if (!step) return;

        // Step content animation
        gsap.fromTo(
          step,
          {
            opacity: 0,
            x: index % 2 === 0 ? -50 : 50,
          },
          {
            opacity: 1,
            x: 0,
            duration: 0.8,
            ease: "power2.out",
            scrollTrigger: {
              trigger: step,
              start: "top 75%",
              toggleActions: "play none none none",
            },
          }
        );

        // Number circle pulse on enter
        const numberEl = step.querySelector(".step-number");
        if (numberEl) {
          gsap.fromTo(
            numberEl,
            { scale: 0.5, opacity: 0 },
            {
              scale: 1,
              opacity: 1,
              duration: 0.5,
              ease: "back.out(1.7)",
              scrollTrigger: {
                trigger: step,
                start: "top 75%",
                toggleActions: "play none none none",
              },
            }
          );
        }
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative py-24 md:py-32 px-4 overflow-hidden"
    >
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/[0.02] to-transparent" />

      <div className="mx-auto max-w-container relative">
        {/* Section header */}
        <div className="text-center mb-20">
          <p className="text-sm font-medium text-primary uppercase tracking-widest mb-4">
            How It Works
          </p>
          <h2 className="text-3xl md:text-4xl font-semibold text-foreground mb-4">
            Research made simple
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Three steps to transform how you understand your users.
          </p>
        </div>

        {/* Steps container */}
        <div className="relative">
          {/* Vertical connecting line */}
          <div className="absolute left-1/2 top-0 bottom-0 w-px -translate-x-1/2 hidden lg:block">
            <div className="h-full w-full bg-border/30" />
            <div
              ref={lineRef}
              className="absolute top-0 left-0 w-full bg-gradient-to-b from-primary via-primary to-primary/50 origin-top"
              style={{ height: "100%" }}
            />
          </div>

          {/* Steps */}
          <div className="space-y-16 lg:space-y-24">
            {STEPS.map((step, index) => (
              <div
                key={step.number}
                ref={(el) => {
                  stepsRef.current[index] = el;
                }}
                className={cn(
                  "relative grid lg:grid-cols-2 gap-8 lg:gap-16 items-center",
                  index % 2 === 1 && "lg:direction-rtl"
                )}
              >
                {/* Number indicator - centered on line */}
                <div className="absolute left-1/2 top-0 -translate-x-1/2 hidden lg:flex items-center justify-center">
                  <div className="step-number relative flex h-14 w-14 items-center justify-center rounded-full bg-background border-2 border-primary text-primary font-semibold text-lg z-10">
                    {step.number}
                    {/* Pulse ring */}
                    <div className="absolute inset-0 rounded-full border-2 border-primary/30 animate-ping" />
                  </div>
                </div>

                {/* Content side */}
                <div
                  className={cn(
                    "space-y-4",
                    index % 2 === 0 ? "lg:pr-20 lg:text-right" : "lg:pl-20 lg:col-start-2 lg:direction-ltr"
                  )}
                >
                  {/* Mobile number */}
                  <div className="lg:hidden flex items-center gap-3 mb-4">
                    <div className="step-number flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary font-semibold text-sm">
                      {step.number}
                    </div>
                    <div className="h-px flex-1 bg-border/50" />
                  </div>

                  <div
                    className={cn(
                      "inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary",
                      index % 2 === 0 ? "lg:ml-auto" : ""
                    )}
                  >
                    <step.icon className="h-6 w-6" />
                  </div>

                  <h3 className="text-2xl font-semibold text-foreground">
                    {step.title}
                  </h3>

                  <p className="text-muted-foreground leading-relaxed">
                    {step.description}
                  </p>

                  {/* Details list */}
                  <ul
                    className={cn(
                      "space-y-2 pt-2",
                      index % 2 === 0 ? "lg:ml-auto lg:text-right" : ""
                    )}
                  >
                    {step.details.map((detail) => (
                      <li
                        key={detail}
                        className={cn(
                          "flex items-center gap-2 text-sm text-muted-foreground",
                          index % 2 === 0 ? "lg:justify-end lg:flex-row-reverse" : ""
                        )}
                      >
                        <ArrowRight className="h-3.5 w-3.5 text-primary" />
                        {detail}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Visual side - placeholder for now */}
                <div
                  className={cn(
                    "relative aspect-[4/3] rounded-2xl border border-[0.5px] border-border/50 bg-gradient-to-br from-muted/50 to-muted/20 overflow-hidden",
                    index % 2 === 1 && "lg:col-start-1 lg:row-start-1"
                  )}
                >
                  {/* Decorative grid */}
                  <div className="absolute inset-0 opacity-30">
                    <div
                      className="h-full w-full"
                      style={{
                        backgroundImage: `
                          linear-gradient(to right, hsl(var(--border) / 0.3) 1px, transparent 1px),
                          linear-gradient(to bottom, hsl(var(--border) / 0.3) 1px, transparent 1px)
                        `,
                        backgroundSize: "40px 40px",
                      }}
                    />
                  </div>

                  {/* Step-specific visual */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-6xl font-semibold text-primary/10">
                      {step.number}
                    </div>
                  </div>

                  {/* Subtle glow */}
                  <div className="absolute -bottom-1/2 -right-1/2 h-full w-full rounded-full bg-primary/5 blur-3xl" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
