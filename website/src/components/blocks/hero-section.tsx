"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight } from "lucide-react";
import { Mockup, MockupFrame } from "@/components/ui/mockup";
import { Glow } from "@/components/ui/glow";
import { ShaderBackground } from "@/components/ui/shader-background";
import { AnimatedText, AnimatedParagraph } from "@/components/ui/animated-text";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface HeroAction {
  text: string;
  href: string;
  icon?: React.ReactNode;
  variant?: "default" | "glow" | "outline" | "secondary" | "ghost" | "white" | "whiteOutline";
}

interface HeroProps {
  badge?: {
    text: string;
    action?: { text: string; href: string };
  };
  title: string;
  description: string;
  actions: HeroAction[];
  image: {
    src: string;
    alt: string;
  };
}

export function HeroSection({
  badge,
  title,
  description,
  actions,
  image,
}: HeroProps) {
  return (
    <section
      className={cn(
        "relative text-foreground",
        "py-12 sm:py-24 md:py-32 px-4",
        "overflow-hidden pb-0"
      )}
    >
      {/* WebGL Shader Background */}
      <ShaderBackground className="z-0" height="75vh" />

      <div className="relative z-10 mx-auto flex max-w-container flex-col gap-12 pt-16 sm:gap-24">
        <div className="flex flex-col items-center gap-6 text-center sm:gap-12">
          {badge && (
            <Badge variant="outline" className="animate-appear gap-2">
              <span className="text-muted-foreground">{badge.text}</span>
              {badge.action && (
                <a
                  href={badge.action.href}
                  className="flex items-center gap-1 text-foreground hover:text-primary transition-colors cursor-pointer"
                >
                  {badge.action.text}
                  <ArrowRight className="h-3 w-3" />
                </a>
              )}
            </Badge>
          )}

          <AnimatedText
            text={title}
            as="h1"
            className="relative z-10 text-3xl font-semibold leading-tight drop-shadow-2xl sm:text-4xl sm:leading-tight md:text-5xl md:leading-tight max-w-3xl"
            delay={100}
            staggerDelay={60}
          />

          <AnimatedParagraph
            text={description}
            className="text-md relative z-10 max-w-[550px] font-medium text-muted-foreground sm:text-xl"
            delay={500}
          />

          <div className="relative z-10 flex justify-center gap-4 animate-appear opacity-0 [animation-delay:700ms]">
            {actions.map((action, index) => (
              <Button key={index} variant={action.variant} size="lg" asChild>
                <a href={action.href} className="flex items-center gap-2">
                  {action.icon}
                  {action.text}
                </a>
              </Button>
            ))}
          </div>

          <div className="relative pt-12 w-full max-w-5xl">
            <MockupFrame
              className="animate-appear opacity-0 [animation-delay:900ms]"
              size="small"
            >
              <Mockup type="responsive">
                <Image
                  src={image.src}
                  alt={image.alt}
                  width={1248}
                  height={765}
                  priority
                  className="w-full h-auto"
                />
              </Mockup>
            </MockupFrame>
            <Glow
              variant="top"
              className="animate-appear-zoom opacity-0 [animation-delay:1100ms]"
            />
          </div>
        </div>
      </div>

      {/* Fade to background gradient */}
      <div className="relative z-10 h-32 bg-gradient-to-b from-transparent to-background" />
    </section>
  );
}
