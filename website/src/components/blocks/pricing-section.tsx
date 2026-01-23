"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

interface PricingTier {
  name: string;
  description: string;
  price: {
    monthly: number;
    yearly: number;
  };
  popular?: boolean;
  features: string[];
  cta: string;
  ctaVariant?: "default" | "glow" | "outline";
}

const PRICING_TIERS: PricingTier[] = [
  {
    name: "Starter",
    description: "Perfect for individuals and small teams getting started",
    price: {
      monthly: 0,
      yearly: 0,
    },
    features: [
      "Up to 3 active studies",
      "100 responses per month",
      "Basic analytics",
      "Email support",
      "1 team member",
    ],
    cta: "Start Free",
    ctaVariant: "outline",
  },
  {
    name: "Pro",
    description: "For growing teams that need more power and flexibility",
    price: {
      monthly: 49,
      yearly: 39,
    },
    popular: true,
    features: [
      "Unlimited active studies",
      "1,000 responses per month",
      "Advanced analytics & AI insights",
      "Priority support",
      "5 team members",
      "Custom branding",
      "Participant database",
      "Integrations",
    ],
    cta: "Start Free Trial",
    ctaVariant: "glow",
  },
  {
    name: "Enterprise",
    description: "For organizations with advanced security and scale needs",
    price: {
      monthly: 199,
      yearly: 159,
    },
    features: [
      "Everything in Pro",
      "Unlimited responses",
      "Unlimited team members",
      "SSO / SAML",
      "Dedicated success manager",
      "Custom contracts",
      "SLA guarantee",
      "On-premise option",
    ],
    cta: "Contact Sales",
    ctaVariant: "outline",
  },
];

function PricingCard({
  tier,
  isYearly,
  index,
}: {
  tier: PricingTier;
  isYearly: boolean;
  index: number;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    if (!cardRef.current) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        cardRef.current,
        {
          opacity: 0,
          y: 50,
          scale: 0.95,
        },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.6,
          delay: index * 0.15,
          ease: "power2.out",
          scrollTrigger: {
            trigger: cardRef.current,
            start: "top 85%",
            toggleActions: "play none none none",
          },
        }
      );
    });

    return () => ctx.revert();
  }, [index]);

  const price = isYearly ? tier.price.yearly : tier.price.monthly;
  const isFree = price === 0;

  return (
    <div
      ref={cardRef}
      className={cn(
        "relative flex flex-col rounded-2xl border border-[0.5px] p-8 transition-all duration-500",
        tier.popular
          ? "border-primary/50 bg-gradient-to-b from-primary/10 to-transparent shadow-lg shadow-primary/10"
          : "border-border/50 bg-muted/20 hover:border-border hover:bg-muted/30",
        isHovered && !tier.popular && "scale-[1.02]"
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Popular badge */}
      {tier.popular && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary text-primary-foreground text-xs font-medium">
            <Sparkles className="h-3 w-3" />
            Most Popular
          </div>
        </div>
      )}

      {/* Header */}
      <div className="mb-6">
        <h3 className="text-xl font-semibold text-foreground mb-2">
          {tier.name}
        </h3>
        <p className="text-sm text-muted-foreground">{tier.description}</p>
      </div>

      {/* Price */}
      <div className="mb-6">
        <div className="flex items-baseline gap-2">
          <span className="text-4xl font-semibold text-foreground">
            {isFree ? "Free" : `$${price}`}
          </span>
          {!isFree && (
            <span className="text-muted-foreground">/month</span>
          )}
        </div>
        {!isFree && isYearly && (
          <p className="text-sm text-primary mt-1">
            Save ${(tier.price.monthly - tier.price.yearly) * 12}/year
          </p>
        )}
        {isFree && (
          <p className="text-sm text-muted-foreground mt-1">
            No credit card required
          </p>
        )}
      </div>

      {/* Features */}
      <ul className="space-y-3 mb-8 flex-1">
        {tier.features.map((feature) => (
          <li key={feature} className="flex items-start gap-3">
            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Check className="h-3 w-3" />
            </div>
            <span className="text-sm text-muted-foreground">{feature}</span>
          </li>
        ))}
      </ul>

      {/* CTA */}
      <Button
        variant={tier.ctaVariant}
        size="lg"
        className="w-full"
        asChild
      >
        <a href={tier.name === "Enterprise" ? "#contact" : "#signup"}>
          {tier.cta}
        </a>
      </Button>

      {/* Decorative gradient for popular tier */}
      {tier.popular && (
        <>
          <div className="absolute -inset-px rounded-2xl bg-gradient-to-b from-primary/20 to-transparent opacity-50 -z-10" />
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1/2 h-px bg-gradient-to-r from-transparent via-primary to-transparent" />
        </>
      )}
    </div>
  );
}

export function PricingSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [isYearly, setIsYearly] = useState(true);

  useEffect(() => {
    if (!sectionRef.current) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".pricing-header",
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

  return (
    <section
      ref={sectionRef}
      id="pricing"
      className="relative py-24 md:py-32 px-4"
    >
      <div className="mx-auto max-w-container">
        {/* Header */}
        <div className="pricing-header text-center mb-12">
          <p className="text-sm font-medium text-primary uppercase tracking-widest mb-4">
            Pricing
          </p>
          <h2 className="text-3xl md:text-4xl font-semibold text-foreground mb-4">
            Simple, transparent pricing
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto mb-8">
            Start free and scale as you grow. No hidden fees, no surprises.
          </p>

          {/* Billing toggle */}
          <div className="inline-flex items-center gap-3 p-1 rounded-full bg-muted/50 border border-[0.5px] border-border/50">
            <button
              onClick={() => setIsYearly(false)}
              className={cn(
                "px-4 py-2 rounded-full text-sm font-medium transition-all cursor-pointer",
                !isYearly
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Monthly
            </button>
            <button
              onClick={() => setIsYearly(true)}
              className={cn(
                "px-4 py-2 rounded-full text-sm font-medium transition-all cursor-pointer flex items-center gap-2",
                isYearly
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Yearly
              <span className="px-1.5 py-0.5 rounded text-xs bg-primary/10 text-primary">
                -20%
              </span>
            </button>
          </div>
        </div>

        {/* Pricing cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 max-w-5xl mx-auto">
          {PRICING_TIERS.map((tier, index) => (
            <PricingCard
              key={tier.name}
              tier={tier}
              isYearly={isYearly}
              index={index}
            />
          ))}
        </div>

        {/* Enterprise callout */}
        <div className="mt-16 text-center">
          <p className="text-muted-foreground">
            Need custom pricing or have specific requirements?{" "}
            <a
              href="#contact"
              className="text-primary hover:underline cursor-pointer"
            >
              Let&apos;s talk
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}
