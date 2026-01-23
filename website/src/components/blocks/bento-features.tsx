"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  FileText,
  Users,
  BarChart3,
  Sparkles,
  Gift,
  Layers,
  ArrowRight,
  Play,
  Check,
} from "lucide-react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

interface FeatureCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  className?: string;
  visual?: React.ReactNode;
  delay?: number;
}

function FeatureCard({
  icon,
  title,
  description,
  className,
  visual,
  delay = 0,
}: FeatureCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    if (!cardRef.current) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        cardRef.current,
        {
          opacity: 0,
          y: 40,
          scale: 0.95,
        },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.7,
          delay: delay * 0.1,
          ease: "power3.out",
          scrollTrigger: {
            trigger: cardRef.current,
            start: "top 85%",
            toggleActions: "play none none none",
          },
        }
      );
    });

    return () => ctx.revert();
  }, [delay]);

  return (
    <div
      ref={cardRef}
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-[0.5px] border-border/50 bg-gradient-to-br from-muted/30 to-muted/10 p-6 transition-all duration-500",
        "hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5",
        className
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Gradient overlay on hover */}
      <div
        className={cn(
          "absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 transition-opacity duration-500",
          isHovered && "opacity-100"
        )}
      />

      {/* Content */}
      <div className="relative z-10 flex flex-col h-full">
        <div
          className={cn(
            "mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform duration-500",
            isHovered && "scale-110"
          )}
        >
          {icon}
        </div>

        <h3 className="mb-2 text-lg font-semibold text-foreground">{title}</h3>
        <p className="text-sm text-muted-foreground leading-relaxed flex-1">
          {description}
        </p>

        {visual && (
          <div className="mt-4 flex-1 min-h-[120px]">{visual}</div>
        )}
      </div>

      {/* Corner accent */}
      <div
        className={cn(
          "absolute -right-12 -top-12 h-24 w-24 rounded-full bg-primary/10 blur-2xl transition-all duration-700",
          isHovered && "scale-150 bg-primary/20"
        )}
      />
    </div>
  );
}

// Mini visual components for each feature card
function StudyBuilderVisual() {
  const [activeStep, setActiveStep] = useState<number | null>(null);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    setActiveStep(0);

    const interval = setInterval(() => {
      setActiveStep((prev) => ((prev ?? 0) + 1) % 4);
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  const steps = ["Survey", "Prototype", "A/B Test", "Media"];

  return (
    <div className="flex items-center justify-center gap-2 mt-4">
      {steps.map((step, index) => (
        <div
          key={step}
          className={cn(
            "px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-300 border border-[0.5px]",
            isMounted && activeStep === index
              ? "bg-primary text-primary-foreground border-primary scale-105"
              : "bg-muted/50 text-muted-foreground border-border/50"
          )}
        >
          {step}
        </div>
      ))}
    </div>
  );
}

function ParticipantVisual() {
  return (
    <div className="flex -space-x-3 mt-4 justify-center">
      {[...Array(6)].map((_, i) => (
        <div
          key={i}
          className={cn(
            "h-10 w-10 rounded-full border-2 border-background flex items-center justify-center text-xs font-medium transition-transform duration-300 hover:scale-110 hover:z-10",
            i % 3 === 0 && "bg-blue-500/20 text-blue-500",
            i % 3 === 1 && "bg-green-500/20 text-green-500",
            i % 3 === 2 && "bg-purple-500/20 text-purple-500"
          )}
          style={{ animationDelay: `${i * 100}ms` }}
        >
          {String.fromCharCode(65 + i)}
        </div>
      ))}
    </div>
  );
}

function AnalyticsVisual() {
  const bars = [65, 80, 45, 90, 70, 85, 55];

  return (
    <div className="flex items-end justify-center gap-1.5 h-16 mt-4">
      {bars.map((height, i) => (
        <div
          key={i}
          className="w-4 rounded-t bg-gradient-to-t from-primary/40 to-primary/80 transition-all duration-500 hover:from-primary/60 hover:to-primary"
          style={{
            height: `${height}%`,
            animationDelay: `${i * 100}ms`,
          }}
        />
      ))}
    </div>
  );
}

function AIInsightsVisual() {
  const [dots, setDots] = useState("");
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    const interval = setInterval(() => {
      setDots((prev) => (prev.length >= 3 ? "" : prev + "."));
    }, 500);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="mt-4 space-y-2">
      <div className="flex items-center gap-2 text-xs">
        <Sparkles className="h-3.5 w-3.5 text-primary animate-pulse" />
        <span className="text-muted-foreground">
          Analyzing responses{isMounted ? dots : "..."}
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
        <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-primary/60 to-primary animate-pulse" />
      </div>
    </div>
  );
}

function RewardsVisual() {
  return (
    <div className="mt-4 flex items-center justify-center gap-4">
      <div className="flex flex-col items-center">
        <div className="text-2xl font-semibold text-green-500">$25</div>
        <div className="text-xs text-muted-foreground">Avg. reward</div>
      </div>
      <div className="h-8 w-px bg-border" />
      <div className="flex flex-col items-center">
        <div className="text-2xl font-semibold text-primary">94%</div>
        <div className="text-xs text-muted-foreground">Completion</div>
      </div>
    </div>
  );
}

function IntegrationsVisual() {
  const tools = ["Figma", "Slack", "Notion"];

  return (
    <div className="mt-4 flex items-center justify-center gap-3">
      {tools.map((tool, i) => (
        <div
          key={tool}
          className="flex items-center gap-1.5 px-2 py-1 rounded bg-muted/50 text-xs"
        >
          <div className="h-4 w-4 rounded bg-primary/20" />
          <span className="text-muted-foreground">{tool}</span>
        </div>
      ))}
    </div>
  );
}

export function BentoFeaturesSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!titleRef.current) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        titleRef.current,
        { opacity: 0, y: 30 },
        {
          opacity: 1,
          y: 0,
          duration: 0.8,
          ease: "power2.out",
          scrollTrigger: {
            trigger: titleRef.current,
            start: "top 85%",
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
      id="features"
      className="relative py-24 md:py-32 px-4"
    >
      <div className="mx-auto max-w-container">
        {/* Section header */}
        <div ref={titleRef} className="text-center mb-16">
          <p className="text-sm font-medium text-primary uppercase tracking-widest mb-4">
            Features
          </p>
          <h2 className="text-3xl md:text-4xl font-semibold text-foreground mb-4">
            Everything you need for
            <br />
            <span className="bg-gradient-to-r from-primary to-blue-400 bg-clip-text text-transparent">
              exceptional user research
            </span>
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            From study creation to insights delivery, Casandra provides all the
            tools to understand your users deeply.
          </p>
        </div>

        {/* Bento grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {/* Large card - Study Builder */}
          <FeatureCard
            icon={<FileText className="h-5 w-5" />}
            title="Visual Study Builder"
            description="Create surveys, prototype tests, A/B tests, and media studies with our intuitive drag-and-drop editor. No coding required."
            className="lg:col-span-2 lg:row-span-1"
            visual={<StudyBuilderVisual />}
            delay={0}
          />

          {/* Participant Management */}
          <FeatureCard
            icon={<Users className="h-5 w-5" />}
            title="Participant Management"
            description="Build and manage your participant database. Create groups, send targeted invitations, and track engagement."
            visual={<ParticipantVisual />}
            delay={1}
          />

          {/* AI Insights */}
          <FeatureCard
            icon={<Sparkles className="h-5 w-5" />}
            title="AI-Powered Insights"
            description="Let AI analyze your responses and surface key patterns, sentiment, and actionable recommendations automatically."
            visual={<AIInsightsVisual />}
            delay={2}
          />

          {/* Analytics */}
          <FeatureCard
            icon={<BarChart3 className="h-5 w-5" />}
            title="Real-time Analytics"
            description="Watch responses come in with live dashboards. Track completion rates, time metrics, and response distributions."
            visual={<AnalyticsVisual />}
            delay={3}
          />

          {/* Rewards */}
          <FeatureCard
            icon={<Gift className="h-5 w-5" />}
            title="Built-in Rewards"
            description="Incentivize participation with cash rewards and gift cards. Automated payouts keep participants coming back."
            visual={<RewardsVisual />}
            delay={4}
          />

          {/* Large card - Integrations */}
          <FeatureCard
            icon={<Layers className="h-5 w-5" />}
            title="Seamless Integrations"
            description="Connect with your favorite tools. Import prototypes from Figma, share results to Slack, and sync insights to Notion."
            className="lg:col-span-2"
            visual={<IntegrationsVisual />}
            delay={5}
          />
        </div>
      </div>
    </section>
  );
}
