"use client";

import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";

interface AuthLayoutProps {
  children: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Animate the gradient orbs
      gsap.to(".orb-1", {
        x: 50,
        y: -30,
        duration: 8,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      gsap.to(".orb-2", {
        x: -40,
        y: 20,
        duration: 10,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      gsap.to(".orb-3", {
        x: 30,
        y: 40,
        duration: 12,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      // Animate grid fade
      gsap.fromTo(
        gridRef.current,
        { opacity: 0 },
        { opacity: 0.4, duration: 2, ease: "power2.out" }
      );
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background"
    >
      {/* Animated background orbs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="orb-1 absolute -left-32 -top-32 h-96 w-96 rounded-full bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 blur-3xl dark:from-violet-600/10 dark:to-fuchsia-600/10" />
        <div className="orb-2 absolute -right-32 top-1/4 h-80 w-80 rounded-full bg-gradient-to-br from-cyan-500/20 to-blue-500/20 blur-3xl dark:from-cyan-600/10 dark:to-blue-600/10" />
        <div className="orb-3 absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-gradient-to-br from-amber-500/15 to-orange-500/15 blur-3xl dark:from-amber-600/8 dark:to-orange-600/8" />
      </div>

      {/* Grid pattern overlay */}
      <div
        ref={gridRef}
        className="pointer-events-none absolute inset-0 opacity-0"
        style={{
          backgroundImage: `linear-gradient(rgba(128,128,128,0.03) 1px, transparent 1px),
                           linear-gradient(90deg, rgba(128,128,128,0.03) 1px, transparent 1px)`,
          backgroundSize: "60px 60px",
        }}
      />

      {/* Main content */}
      <div className="relative z-10 w-full max-w-md px-4">{children}</div>
    </div>
  );
}




