"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface AnimatedTextProps {
  text: string;
  className?: string;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  delay?: number;
  staggerDelay?: number;
  gradient?: boolean;
}

export function AnimatedText({
  text,
  className,
  as: Component = "h1",
  delay = 0,
  staggerDelay = 80,
  gradient = true,
}: AnimatedTextProps) {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), 50);
    return () => clearTimeout(timer);
  }, []);

  const words = text.split(" ");

  return (
    <Component
      ref={ref as React.RefObject<HTMLHeadingElement>}
      className={cn("flex flex-wrap justify-center gap-x-[0.25em]", className)}
    >
      {words.map((word, index) => (
        <span
          key={index}
          className="inline-block overflow-hidden py-1"
        >
          <span
            className={cn(
              "inline-block transition-all duration-700 ease-out",
              gradient && "bg-gradient-to-r from-foreground to-muted-foreground bg-clip-text text-transparent",
              isVisible
                ? "translate-y-0 opacity-100 blur-0"
                : "translate-y-[110%] opacity-0 blur-[4px]"
            )}
            style={{
              transitionDelay: isVisible ? `${delay + index * staggerDelay}ms` : "0ms",
            }}
          >
            {word}
          </span>
        </span>
      ))}
    </Component>
  );
}

interface AnimatedParagraphProps {
  text: string;
  className?: string;
  delay?: number;
}

export function AnimatedParagraph({
  text,
  className,
  delay = 0,
}: AnimatedParagraphProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), 50);
    return () => clearTimeout(timer);
  }, []);

  return (
    <p
      className={cn(
        "transition-all duration-700 ease-out",
        isVisible
          ? "translate-y-0 opacity-100 blur-0"
          : "translate-y-4 opacity-0 blur-[4px]",
        className
      )}
      style={{
        transitionDelay: isVisible ? `${delay}ms` : "0ms",
      }}
    >
      {text}
    </p>
  );
}
