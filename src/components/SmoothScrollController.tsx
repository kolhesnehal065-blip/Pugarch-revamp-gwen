'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * Global smooth momentum scrolling via Lenis, synced to GSAP's ticker and ScrollTrigger.
 * Automatically disables when `prefers-reduced-motion: reduce` is active and preserves
 * native scrolling inside modal dialogs and nested scrollable containers.
 */
export function SmoothScrollController() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const coarsePointer = window.matchMedia('(pointer: coarse)');
    // Preserve native hardware-accelerated touch momentum scrolling on mobile/tablet
    if (reducedMotion.matches || coarsePointer.matches) return;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.5,
      prevent: (node) => {
        if (!(node instanceof HTMLElement)) return false;
        return Boolean(node.closest('[role="dialog"], [data-lenis-prevent]'));
      },
    });

    lenis.on('scroll', ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const onReducedChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        lenis.destroy();
      }
    };
    reducedMotion.addEventListener('change', onReducedChange);

    return () => {
      reducedMotion.removeEventListener('change', onReducedChange);
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);

  return null;
}
