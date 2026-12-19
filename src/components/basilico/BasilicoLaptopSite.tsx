'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CustomCursor } from './CustomCursor';
import { Navbar } from './Navbar';
import { Hero } from './Hero';
import { FeaturedDishes } from './FeaturedDishes';
import { About } from './About';
import { TastingMenu } from './TastingMenu';
import { ImmersiveExperience } from './ImmersiveExperience';
import { Testimonials } from './Testimonials';
import { Reservations } from './Reservations';
import { Gallery } from './Gallery';
import { Footer } from './Footer';

gsap.registerPlugin(ScrollTrigger);

interface BasilicoLaptopSiteProps {
  isActive: boolean;
  isPaused: boolean;
  reducedMotion: boolean;
  onComplete?: () => void;
}

const VIRTUAL_WIDTH = 1280;

export function BasilicoLaptopSite({
  isActive,
  isPaused,
  reducedMotion,
  onComplete,
}: BasilicoLaptopSiteProps) {
  const outerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const [viewport, setViewport] = useState({ width: 460, height: 230 });
  const [contentHeight, setContentHeight] = useState(4400);
  const [isHovered, setIsHovered] = useState(false);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const scrollEl = scrollRef.current;
    const contentEl = contentRef.current;
    if (!scrollEl || !contentEl) return;

    const updateSizes = () => {
      const w = scrollEl.clientWidth || 460;
      const h = scrollEl.clientHeight || 230;
      const sh = contentEl.scrollHeight || 4400;
      setViewport((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      setContentHeight((prev) => (prev === sh ? prev : sh));
    };

    updateSizes();

    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateSizes);
    ro.observe(scrollEl);
    ro.observe(contentEl);
    return () => ro.disconnect();
  }, []);

  // Nested Lenis loop removed to avoid continuous offscreen rAF ticks and global ScrollTrigger churn

  const scale = viewport.width / VIRTUAL_WIDTH;
  const virtualViewportHeight = Math.max(
    560,
    Math.round(viewport.height / Math.max(scale, 0.1))
  );
  const scaledHeight = Math.round(contentHeight * scale);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !isActive || isPaused || reducedMotion || isHovered) return;

    let rafId = 0;
    let startTime: number | null = null;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);

    if (maxScroll > 0 && el.scrollTop >= maxScroll - 8) {
      el.scrollTop = 0;
    }

    const initialScroll = el.scrollTop;
    const remaining = Math.max(0, maxScroll - initialScroll);
    const totalDurationMs = Math.max(
      7000,
      (remaining / Math.max(maxScroll, 1)) * 18000
    );
    const holdAtTopMs = initialScroll < 10 ? 1100 : 0;

    const step = (ts: number) => {
      if (startTime === null) startTime = ts;
      const elapsed = ts - startTime;

      if (elapsed < holdAtTopMs) {
        rafId = requestAnimationFrame(step);
        return;
      }

      const activeElapsed = elapsed - holdAtTopMs;
      const progress = Math.min(1, activeElapsed / totalDurationMs);
      const eased = -(Math.cos(Math.PI * progress) - 1) / 2;
      el.scrollTop = initialScroll + remaining * eased;
      ScrollTrigger.update();

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        window.setTimeout(() => {
          if (scrollRef.current) {
            scrollRef.current.scrollTop = 0;
          }
          onCompleteRef.current?.();
        }, 1200);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isActive, isPaused, reducedMotion, isHovered, scaledHeight]);

  const handleNavigateSection = useCallback((id: string) => {
    const container = scrollRef.current;
    const target = document.getElementById(id);
    if (!container || !target) return;
    const containerRect = container.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const nextTop = container.scrollTop + (targetRect.top - containerRect.top);
    container.scrollTo({ top: nextTop, behavior: 'smooth' });
  }, []);

  return (
    <div
      ref={outerRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="relative w-full h-full bg-[#070707] text-white font-sans font-light overflow-hidden"
    >
      <CustomCursor containerRef={outerRef} />

      <div
        ref={scrollRef}
        onWheel={(e) => {
          if (Math.abs(e.deltaY) >= Math.abs(e.deltaX) && !e.shiftKey) {
            e.stopPropagation();
          }
        }}
        className="relative w-full h-full overflow-y-auto overflow-x-hidden bg-[#070707] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div
          style={{
            width: '100%',
            height: `${scaledHeight}px`,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div
            ref={contentRef}
            style={{
              width: `${VIRTUAL_WIDTH}px`,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
            className="min-h-screen bg-[#070707] text-white"
          >
            <Navbar onNavigateSection={handleNavigateSection} />
            <main className="max-w-[1280px] mx-auto">
              <Hero
                viewportHeightPx={virtualViewportHeight}
                onNavigateSection={handleNavigateSection}
              />
              <FeaturedDishes scrollContainerRef={scrollRef} />
              <About scrollContainerRef={scrollRef} />
              <TastingMenu scrollContainerRef={scrollRef} />
              <ImmersiveExperience scrollContainerRef={scrollRef} />
              <Testimonials />
              <Reservations />
              <Gallery />
            </main>
            <Footer />
          </div>
        </div>
      </div>

      {/* Subtle Gold Progress Line */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-40 h-[2px] bg-white/10">
        <div
          className="h-full w-full bg-gradient-to-r from-[#D9A35F] to-[#C97A2B]"
          style={{
            transformOrigin: 'left center',
            transform: isActive ? 'scaleX(1)' : 'scaleX(0.2)',
            transition: 'transform 0.5s ease',
          }}
        />
      </div>
    </div>
  );
}
