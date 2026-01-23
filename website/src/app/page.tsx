import { HeroSection } from "@/components/blocks/hero-section";
import { Header } from "@/components/blocks/header";
import { LogosSection } from "@/components/blocks/logos-section";
import { BentoFeaturesSection } from "@/components/blocks/bento-features";
import { HowItWorksSection } from "@/components/blocks/how-it-works";
import { StatsSection } from "@/components/blocks/stats-section";
import { InteractiveShowcase } from "@/components/blocks/interactive-showcase";
import { TestimonialsSection } from "@/components/blocks/testimonials-section";
import { PricingSection } from "@/components/blocks/pricing-section";
import { CTASection } from "@/components/blocks/cta-section";
import { Footer } from "@/components/blocks/footer";
import { Apple, Play } from "lucide-react";

export default function Home() {
  return (
    <main className="min-h-screen">
      <Header />

      {/* Hero Section */}
      <HeroSection
        badge={{
          text: "Now Available for Mac",
          action: {
            text: "Learn more",
            href: "#features",
          },
        }}
        title="AI-Powered User Research Made Simple"
        description="Create engaging studies, collect authentic feedback, and unlock actionable insights with the power of AI. Transform how you understand your users."
        actions={[
          {
            text: "Download for Mac",
            href: "#download",
            variant: "white",
            icon: <Apple className="h-4 w-4" />,
          },
          {
            text: "Watch Demo",
            href: "#demo",
            variant: "whiteOutline",
            icon: <Play className="h-4 w-4" />,
          },
        ]}
        image={{
          src: "/app-screenshot.jpg",
          alt: "Casandra App - User Research Platform",
        }}
      />

      {/* Social Proof - Logos */}
      <LogosSection />

      {/* Features in Bento Grid */}
      <BentoFeaturesSection />

      {/* How It Works */}
      <HowItWorksSection />

      {/* Stats Section */}
      <StatsSection />

      {/* Interactive Showcase with Cloth Shader */}
      <InteractiveShowcase
        imageSrc="/app-screenshot.jpg"
        imageAlt="Casandra App Interface"
      />

      {/* Testimonials */}
      <TestimonialsSection />

      {/* Pricing */}
      <PricingSection />

      {/* Final CTA */}
      <CTASection />

      {/* Footer */}
      <Footer />
    </main>
  );
}
