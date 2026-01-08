"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatsCardProps {
  title: string;
  value: string | number;
  icon: Parameters<typeof HugeiconsIcon>[0]["icon"];
  description?: string;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  className?: string;
  delay?: number;
}

export function StatsCard({
  title,
  value,
  icon,
  description,
  trend,
  className,
  delay = 0,
}: StatsCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const valueRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Card entrance animation
      gsap.fromTo(
        cardRef.current,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.5,
          delay: delay * 0.1,
          ease: "power3.out",
        }
      );

      // Value count-up animation for numbers
      if (valueRef.current && typeof value === "number") {
        gsap.fromTo(
          { val: 0 },
          { val: value },
          {
            duration: 1.5,
            delay: delay * 0.1 + 0.2,
            ease: "power2.out",
            onUpdate: function () {
              if (valueRef.current) {
                const currentValue = Math.round(this.targets()[0].val);
                valueRef.current.textContent = currentValue.toLocaleString();
              }
            },
          }
        );
      }
    });

    return () => ctx.revert();
  }, [delay, value]);

  return (
    <Card
      ref={cardRef}
      className={cn(
        "relative overflow-hidden rounded-lg border-[0.5px] bg-card transition-all duration-300 hover:shadow-md hover:border-border/80",
        className
      )}
    >
      {/* Subtle gradient background */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/[0.02] to-transparent pointer-events-none" />
      
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              {title}
            </p>
            <p className="text-2xl font-semibold tabular-nums">
              <span ref={valueRef}>
                {typeof value === "number" ? "0" : value}
              </span>
            </p>
            {description && (
              <p className="text-xs text-muted-foreground">{description}</p>
            )}
            {trend && (
              <div
                className={cn(
                  "flex items-center gap-1 text-xs font-medium",
                  trend.isPositive ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
                )}
              >
                <span>{trend.isPositive ? "↑" : "↓"}</span>
                <span>{Math.abs(trend.value)}%</span>
                <span className="text-muted-foreground font-normal">
                  vs last period
                </span>
              </div>
            )}
          </div>
          <div className="flex size-10 items-center justify-center rounded-lg bg-muted/50">
            <HugeiconsIcon
              icon={icon}
              size={20}
              strokeWidth={1.5}
              className="text-muted-foreground"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}



