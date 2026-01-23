"use client";

import { useEffect, useRef, useState } from "react";

interface SmoothScrollProviderProps {
  children: React.ReactNode;
}

export function SmoothScrollProvider({ children }: SmoothScrollProviderProps) {
  const [isMounted, setIsMounted] = useState(false);
  const lenisRef = useRef<unknown>(null);
  const rafCallbackRef = useRef<((time: number) => void) | null>(null);

  useEffect(() => {
    setIsMounted(true);

    // Dynamically import Lenis and GSAP only on client
    const initSmoothScroll = async () => {
      const [{ default: Lenis }, { gsap }, { ScrollTrigger }] = await Promise.all([
        import("lenis"),
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);

      gsap.registerPlugin(ScrollTrigger);

      const lenis = new Lenis({
        duration: 1.2,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: "vertical",
        gestureOrientation: "vertical",
        smoothWheel: true,
        touchMultiplier: 2,
      });

      lenisRef.current = lenis;

      const rafCallback = (time: number) => {
        lenis.raf(time * 1000);
      };
      rafCallbackRef.current = rafCallback;

      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(rafCallback);
      gsap.ticker.lagSmoothing(0);
    };

    initSmoothScroll();

    return () => {
      if (rafCallbackRef.current) {
        import("gsap").then(({ gsap }) => {
          gsap.ticker.remove(rafCallbackRef.current!);
        });
      }
      if (lenisRef.current) {
        (lenisRef.current as { destroy: () => void }).destroy();
      }
    };
  }, []);

  return <>{children}</>;
}
