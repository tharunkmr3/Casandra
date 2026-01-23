"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  Twitter,
  Github,
  Linkedin,
  Youtube,
  Mail,
  ArrowUpRight,
  Heart,
} from "lucide-react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

const FOOTER_LINKS = {
  Product: [
    { label: "Features", href: "#features" },
    { label: "Pricing", href: "#pricing" },
    { label: "Changelog", href: "#changelog" },
    { label: "Roadmap", href: "#roadmap" },
    { label: "Download", href: "#download" },
  ],
  Resources: [
    { label: "Documentation", href: "#docs" },
    { label: "API Reference", href: "#api" },
    { label: "Blog", href: "#blog" },
    { label: "Templates", href: "#templates" },
    { label: "Community", href: "#community" },
  ],
  Company: [
    { label: "About", href: "#about" },
    { label: "Careers", href: "#careers", badge: "Hiring" },
    { label: "Press Kit", href: "#press" },
    { label: "Contact", href: "#contact" },
  ],
  Legal: [
    { label: "Privacy Policy", href: "#privacy" },
    { label: "Terms of Service", href: "#terms" },
    { label: "Security", href: "#security" },
    { label: "DPA", href: "#dpa" },
  ],
};

const SOCIAL_LINKS = [
  { icon: Twitter, href: "#twitter", label: "Twitter" },
  { icon: Github, href: "#github", label: "GitHub" },
  { icon: Linkedin, href: "#linkedin", label: "LinkedIn" },
  { icon: Youtube, href: "#youtube", label: "YouTube" },
];

function FooterLink({
  href,
  children,
  badge,
  external,
}: {
  href: string;
  children: React.ReactNode;
  badge?: string;
  external?: boolean;
}) {
  return (
    <a
      href={href}
      className="group flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
      {...(external && { target: "_blank", rel: "noopener noreferrer" })}
    >
      {children}
      {badge && (
        <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary/10 text-primary">
          {badge}
        </span>
      )}
      {external && (
        <ArrowUpRight className="h-3 w-3 opacity-0 -translate-y-1 translate-x-1 group-hover:opacity-100 group-hover:translate-y-0 group-hover:translate-x-0 transition-all" />
      )}
    </a>
  );
}

function NewsletterForm() {
  return (
    <form className="mt-4" onSubmit={(e) => e.preventDefault()}>
      <p className="text-sm text-muted-foreground mb-3">
        Get product updates and research tips delivered to your inbox.
      </p>
      <div className="flex gap-2">
        <input
          type="email"
          placeholder="Enter your email"
          className="flex-1 px-4 py-2 rounded-lg bg-muted/50 border border-[0.5px] border-border/50 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
        />
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors cursor-pointer"
        >
          Subscribe
        </button>
      </div>
    </form>
  );
}

export function Footer() {
  const footerRef = useRef<HTMLElement>(null);
  const topLineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!footerRef.current || !topLineRef.current) return;

    const ctx = gsap.context(() => {
      // Animate top line on scroll
      gsap.fromTo(
        topLineRef.current,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: footerRef.current,
            start: "top 90%",
            toggleActions: "play none none none",
          },
        }
      );

      // Stagger fade in for link columns
      gsap.fromTo(
        ".footer-column",
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          stagger: 0.1,
          ease: "power2.out",
          scrollTrigger: {
            trigger: footerRef.current,
            start: "top 85%",
            toggleActions: "play none none none",
          },
        }
      );

      // Animate bottom section
      gsap.fromTo(
        ".footer-bottom",
        { opacity: 0 },
        {
          opacity: 1,
          duration: 0.6,
          delay: 0.4,
          ease: "power2.out",
          scrollTrigger: {
            trigger: footerRef.current,
            start: "top 85%",
            toggleActions: "play none none none",
          },
        }
      );
    });

    return () => ctx.revert();
  }, []);

  return (
    <footer ref={footerRef} className="relative pt-20 pb-8 px-4">
      {/* Animated top border */}
      <div
        ref={topLineRef}
        className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-container h-px bg-gradient-to-r from-transparent via-border to-transparent origin-center"
      />

      <div className="mx-auto max-w-container">
        {/* Main footer content */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-8 lg:gap-12 mb-16">
          {/* Brand column */}
          <div className="col-span-2 footer-column">
            <a href="/" className="inline-block mb-4 cursor-pointer">
              <img src="/logo.svg" alt="Casandra" className="h-7 w-auto" />
            </a>
            <p className="text-sm text-muted-foreground max-w-xs mb-4">
              AI-powered user research platform for modern product teams. Understand
              your users, make better decisions.
            </p>

            {/* Social links */}
            <div className="flex items-center gap-3">
              {SOCIAL_LINKS.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                  aria-label={social.label}
                >
                  <social.icon className="h-4 w-4" />
                </a>
              ))}
            </div>

            {/* Newsletter */}
            <NewsletterForm />
          </div>

          {/* Link columns */}
          {Object.entries(FOOTER_LINKS).map(([category, links]) => (
            <div key={category} className="footer-column">
              <h4 className="text-sm font-medium text-foreground mb-4">
                {category}
              </h4>
              <ul className="space-y-3">
                {links.map((link) => (
                  <li key={link.label}>
                    <FooterLink href={link.href} badge={(link as { badge?: string }).badge}>
                      {link.label}
                    </FooterLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="footer-bottom pt-8 border-t border-[0.5px] border-border/50">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <span>© 2025 Casandra. All rights reserved.</span>
            </div>

            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <span>Made with</span>
              <Heart className="h-4 w-4 text-red-500 fill-red-500 animate-pulse" />
              <span>for researchers everywhere</span>
            </div>

            <div className="flex items-center gap-4">
              <a
                href="#status"
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                </span>
                All systems operational
              </a>
            </div>
          </div>
        </div>

        {/* Large background text */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 overflow-hidden pointer-events-none select-none">
          <div className="text-[20vw] font-semibold text-muted/[0.03] leading-none whitespace-nowrap">
            CASANDRA
          </div>
        </div>
      </div>
    </footer>
  );
}
