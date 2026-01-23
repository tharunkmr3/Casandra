"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

interface Testimonial {
  id: number;
  quote: string;
  author: string;
  role: string;
  company: string;
  avatar: string;
  rating: number;
}

const TESTIMONIALS: Testimonial[] = [
  {
    id: 1,
    quote:
      "Casandra completely transformed our research workflow. What used to take weeks now takes days. The AI insights are genuinely helpful, not just gimmicks.",
    author: "Sarah Chen",
    role: "Head of Product",
    company: "TechCorp",
    avatar: "SC",
    rating: 5,
  },
  {
    id: 2,
    quote:
      "The participant management alone is worth it. We've built an engaged community of testers who actually enjoy participating. The rewards system is brilliant.",
    author: "Marcus Johnson",
    role: "UX Research Lead",
    company: "DesignLab",
    avatar: "MJ",
    rating: 5,
  },
  {
    id: 3,
    quote:
      "Finally, a research tool that doesn't feel like it was designed in 2005. Beautiful interface, powerful features, and our team actually uses it.",
    author: "Emily Rodriguez",
    role: "Product Designer",
    company: "Startup.io",
    avatar: "ER",
    rating: 5,
  },
  {
    id: 4,
    quote:
      "We switched from three different tools to just Casandra. Everything we need in one place - surveys, prototype testing, analytics, and participant management.",
    author: "David Kim",
    role: "VP of Product",
    company: "Enterprise Co",
    avatar: "DK",
    rating: 5,
  },
  {
    id: 5,
    quote:
      "The visual study builder is intuitive enough for our PMs to use, but powerful enough for our researchers. That balance is rare.",
    author: "Lisa Thompson",
    role: "Senior Researcher",
    company: "Research Inc",
    avatar: "LT",
    rating: 5,
  },
];

function TestimonialCard({
  testimonial,
  isActive,
  position,
}: {
  testimonial: Testimonial;
  isActive: boolean;
  position: number;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!cardRef.current || !isActive) return;
      const rect = cardRef.current.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      setTilt({ x: y * 6, y: -x * 6 });
    },
    [isActive]
  );

  const handleMouseLeave = useCallback(() => {
    setTilt({ x: 0, y: 0 });
  }, []);

  // Gradient mask - fade towards outer edge
  const getMaskGradient = () => {
    if (isActive) return undefined;

    if (position < 0) {
      return "linear-gradient(to left, black 0%, black 40%, transparent 100%)";
    }
    if (position > 0) {
      return "linear-gradient(to right, black 0%, black 40%, transparent 100%)";
    }
    return undefined;
  };

  const translateX = position * 105;
  const scale = isActive ? 1 : 0.9;
  const rotateY = position * -12;
  const zIndex = 10 - Math.abs(position);

  return (
    <div
      ref={cardRef}
      className={cn(
        "absolute inset-0 m-auto w-full max-w-md h-fit",
        isActive ? "pointer-events-auto" : "pointer-events-none"
      )}
      style={{
        zIndex,
        transform: `
          translateX(${translateX}%)
          scale(${scale})
          rotateY(${rotateY}deg)
          ${isActive ? `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` : ""}
        `,
        transition: "transform 0.6s cubic-bezier(0.4, 0, 0.2, 1)",
        perspective: "1000px",
        transformStyle: "preserve-3d",
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <div
        className={cn(
          "relative p-6 md:p-8 rounded-2xl border border-[0.5px] overflow-hidden",
          isActive
            ? "bg-background border-primary/30 shadow-2xl shadow-primary/10"
            : "bg-muted border-border/50"
        )}
        style={{
          maskImage: getMaskGradient(),
          WebkitMaskImage: getMaskGradient(),
          transition: "all 0.6s cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      >
        {/* Rating */}
        <div className="flex gap-0.5 mb-4">
          {[...Array(5)].map((_, i) => (
            <Star
              key={i}
              className={cn(
                "h-4 w-4",
                i < testimonial.rating
                  ? "text-yellow-500 fill-yellow-500"
                  : "text-muted-foreground"
              )}
            />
          ))}
        </div>

        {/* Quote text */}
        <p className="text-foreground leading-relaxed mb-6 text-sm md:text-base">
          &ldquo;{testimonial.quote}&rdquo;
        </p>

        {/* Author */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary text-sm font-medium flex-shrink-0">
            {testimonial.avatar}
          </div>
          <div className="min-w-0">
            <p className="font-medium text-foreground truncate">
              {testimonial.author}
            </p>
            <p className="text-sm text-muted-foreground truncate">
              {testimonial.role} at {testimonial.company}
            </p>
          </div>
        </div>

        {/* Decorative gradient */}
        {isActive && (
          <div className="absolute -bottom-px -right-px w-1/3 h-1/3 bg-gradient-to-tl from-primary/10 to-transparent rounded-br-2xl pointer-events-none" />
        )}
      </div>
    </div>
  );
}

export function TestimonialsSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);

  useEffect(() => {
    if (!isAutoPlaying) return;

    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % TESTIMONIALS.length);
    }, 5000);

    return () => clearInterval(interval);
  }, [isAutoPlaying]);

  const handlePrev = () => {
    setIsAutoPlaying(false);
    setActiveIndex(
      (prev) => (prev - 1 + TESTIMONIALS.length) % TESTIMONIALS.length
    );
  };

  const handleNext = () => {
    setIsAutoPlaying(false);
    setActiveIndex((prev) => (prev + 1) % TESTIMONIALS.length);
  };

  const handleDotClick = (index: number) => {
    setIsAutoPlaying(false);
    setActiveIndex(index);
  };

  useEffect(() => {
    if (!sectionRef.current) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".testimonials-header",
        { opacity: 0, y: 30 },
        {
          opacity: 1,
          y: 0,
          duration: 0.8,
          ease: "power2.out",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 80%",
            toggleActions: "play none none none",
          },
        }
      );
    });

    return () => ctx.revert();
  }, []);

  // Get visible cards with proper continuous wrapping
  const getVisibleCards = () => {
    const visible: {
      testimonial: Testimonial;
      position: number;
    }[] = [];
    const total = TESTIMONIALS.length;

    for (let offset = -1; offset <= 1; offset++) {
      let index = activeIndex + offset;
      if (index < 0) index = total + index;
      if (index >= total) index = index - total;

      visible.push({
        testimonial: TESTIMONIALS[index],
        position: offset,
      });
    }

    return visible;
  };

  return (
    <section
      ref={sectionRef}
      className="relative py-24 md:py-32 px-4 overflow-hidden"
    >
      {/* Background */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/[0.02] to-transparent" />

      <div className="mx-auto max-w-6xl relative">
        {/* Header */}
        <div className="testimonials-header text-center mb-12 md:mb-16">
          <p className="text-sm font-medium text-primary uppercase tracking-widest mb-4">
            Testimonials
          </p>
          <h2 className="text-3xl md:text-4xl font-semibold text-foreground mb-4">
            Loved by research teams
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            See what product teams and researchers say about their experience
            with Casandra.
          </p>
        </div>

        {/* Carousel with arrows */}
        <div className="relative flex items-center justify-center gap-4 md:gap-8">
          {/* Left Arrow */}
          <button
            onClick={handlePrev}
            className="relative z-20 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-background/90 border border-[0.5px] border-border/50 text-muted-foreground hover:text-foreground hover:bg-background hover:border-primary/30 transition-all duration-300 cursor-pointer backdrop-blur-sm"
            aria-label="Previous testimonial"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          {/* Cards container */}
          <div
            className="relative w-full max-w-lg h-[280px] md:h-[260px]"
            style={{ perspective: "1000px" }}
          >
            {getVisibleCards().map(({ testimonial, position }) => (
              <TestimonialCard
                key={`${testimonial.id}-${activeIndex}`}
                testimonial={testimonial}
                isActive={position === 0}
                position={position}
              />
            ))}
          </div>

          {/* Right Arrow */}
          <button
            onClick={handleNext}
            className="relative z-20 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-background/90 border border-[0.5px] border-border/50 text-muted-foreground hover:text-foreground hover:bg-background hover:border-primary/30 transition-all duration-300 cursor-pointer backdrop-blur-sm"
            aria-label="Next testimonial"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Dots indicator */}
        <div className="flex justify-center gap-2 mt-8">
          {TESTIMONIALS.map((_, index) => (
            <button
              key={index}
              onClick={() => handleDotClick(index)}
              className={cn(
                "h-2 rounded-full transition-all duration-500 cursor-pointer",
                index === activeIndex
                  ? "w-8 bg-primary"
                  : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/50"
              )}
              aria-label={`Go to testimonial ${index + 1}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
