"use client";

import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import { Button } from "@/components/ui/button";

interface EmptyStateProps {
  icon: Parameters<typeof HugeiconsIcon>[0]["icon"];
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
    icon?: Parameters<typeof HugeiconsIcon>[0]["icon"];
  };
  children?: ReactNode;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  children,
}: EmptyStateProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const iconRef = useRef<HTMLDivElement>(null);
  const particlesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Main container animation
      gsap.fromTo(
        containerRef.current,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" }
      );

      // Icon animation with subtle float
      if (iconRef.current) {
        gsap.fromTo(
          iconRef.current,
          { scale: 0, rotate: -10 },
          {
            scale: 1,
            rotate: 0,
            duration: 0.5,
            delay: 0.2,
            ease: "back.out(1.7)",
          }
        );

        // Continuous subtle floating animation
        gsap.to(iconRef.current, {
          y: -5,
          duration: 2,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
      }

      // Particle animation
      if (particlesRef.current) {
        const particles = particlesRef.current.children;
        gsap.fromTo(
          particles,
          { opacity: 0, scale: 0 },
          {
            opacity: 0.3,
            scale: 1,
            duration: 0.8,
            stagger: 0.1,
            delay: 0.4,
            ease: "power2.out",
          }
        );

        // Continuous floating for particles
        Array.from(particles).forEach((particle, index) => {
          gsap.to(particle, {
            y: `${-10 + Math.random() * 20}px`,
            x: `${-10 + Math.random() * 20}px`,
            duration: 3 + Math.random() * 2,
            repeat: -1,
            yoyo: true,
            delay: index * 0.2,
            ease: "sine.inOut",
          });
        });
      }
    });

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={containerRef}
      className="flex flex-col items-center justify-center py-16 px-4"
    >
      {/* Decorative particles */}
      <div ref={particlesRef} className="relative">
        <div className="absolute -top-8 -left-8 size-3 rounded-full bg-primary/20" />
        <div className="absolute -top-4 left-12 size-2 rounded-full bg-chart-1/30" />
        <div className="absolute top-4 -right-6 size-4 rounded-full bg-chart-2/20" />
        <div className="absolute -bottom-2 -left-4 size-2 rounded-full bg-chart-3/30" />
        <div className="absolute -bottom-6 right-8 size-3 rounded-full bg-chart-4/20" />

        {/* Icon container with gradient background */}
        <div
          ref={iconRef}
          className="relative flex size-20 items-center justify-center rounded-2xl bg-gradient-to-br from-muted to-muted/50 border-[0.5px] border-border shadow-lg"
        >
          <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-primary/5 to-transparent" />
          <HugeiconsIcon
            icon={icon}
            size={32}
            strokeWidth={1.5}
            className="text-muted-foreground"
          />
        </div>
      </div>

      {/* Text content */}
      <h3 className="mt-6 text-lg font-semibold text-foreground">{title}</h3>
      <p className="mt-2 max-w-sm text-center text-sm text-muted-foreground">
        {description}
      </p>

      {/* Action button */}
      {action && (
        <Button
          onClick={action.onClick}
          className="mt-6 cursor-pointer"
          size="sm"
        >
          {action.icon && (
            <HugeiconsIcon icon={action.icon} size={16} strokeWidth={2} />
          )}
          {action.label}
        </Button>
      )}

      {/* Custom children */}
      {children && <div className="mt-6">{children}</div>}
    </div>
  );
}



