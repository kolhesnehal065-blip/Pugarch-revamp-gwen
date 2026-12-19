'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, CheckCircle2, SkipForward } from 'lucide-react';

const ServiceOfficeCanvas = dynamic(
  () => import('./ServiceOfficeCanvas').then((mod) => mod.ServiceOfficeCanvas),
  { ssr: false }
);

interface ServiceShowcaseRow {
  id: string;
  index: string;
  shortLabel: string;
  tag: string;
  title: string;
  description: string;
  bullets: string[];
  targetProgress: number;
}

const SERVICE_ROWS: ServiceShowcaseRow[] = [
  {
    id: 'website-development',
    index: '01',
    shortLabel: '01 Web',
    tag: 'Web Engineering',
    title: 'Website Development',
    description:
      "We design and develop responsive, visually stunning, and performance-optimized websites that elevate your brand's online presence.",
    bullets: [
      'Modern, interactive UI/UX design',
      'SEO-friendly architecture',
      'Fast loading speeds',
      'Secure hosting integration',
      'E-commerce-ready solutions',
    ],
    targetProgress: 0.2,
  },
  {
    id: 'mobile-app-development',
    index: '02',
    shortLabel: '02 Mobile',
    tag: 'iOS & Android',
    title: 'Mobile Application Development',
    description:
      'From Android to iOS and cross-platform, we create mobile apps that are engaging, reliable, and built for scale.',
    bullets: [
      'Native & cross-platform apps',
      'Smooth performance & scalability',
      'Secure payment gateway integration',
      'Backend system integration',
      'User-centric design with offline mode',
    ],
    targetProgress: 0.43,
  },
  {
    id: 'custom-web-app',
    index: '03',
    shortLabel: '03 Enterprise',
    tag: 'Enterprise Systems',
    title: 'Customized Web App Development',
    description:
      'Tailored to your unique workflows and business needs, our web apps improve efficiency, automate processes, and adapt as you grow.',
    bullets: [
      'Fully customized functionality',
      'Scalable architecture',
      'API & third-party integrations',
      'Role-based access control',
      'High-level security & optimization',
    ],
    targetProgress: 0.66,
  },
  {
    id: 'resource-provider',
    index: '04',
    shortLabel: '04 GD Talent',
    tag: 'Dedicated Talent',
    title: 'Resource Provider',
    description:
      'Get skilled developers, designers, and tech professionals to support your projects without long-term hiring commitments.',
    bullets: [
      'Experienced technology experts',
      'Flexible hiring models (short-term/long-term)',
      'Transparent pricing',
      'Quick onboarding process',
    ],
    targetProgress: 0.9,
  },
];

export function OurServicesShowcase() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const scrollProgressRef = useRef<number>(0);

  const [activeStationIndex, setActiveStationIndex] = useState<number | null>(null);
  const [displayedStationIndex, setDisplayedStationIndex] = useState<number>(0);
  const [isWalking, setIsWalking] = useState(false);
  const [atEntrance, setAtEntrance] = useState(true);
  const [shouldMountCanvas, setShouldMountCanvas] = useState(false);
  const [isSceneReady, setIsSceneReady] = useState(false);
  const [jumpTarget, setJumpTarget] = useState<{ stationIdx: number; seq: number } | null>(null);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || shouldMountCanvas) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShouldMountCanvas(true);
          observer.disconnect();
        }
      },
      { rootMargin: '400px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldMountCanvas]);

  useEffect(() => {
    let rafId = 0;
    let totalScrollable = 1;

    const measure = () => {
      const el = wrapperRef.current;
      if (!el) return;
      totalScrollable = Math.max(el.offsetHeight - window.innerHeight, 1);
    };

    const updateScroll = () => {
      rafId = 0;
      const el = wrapperRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const scrolled = Math.min(Math.max(-rect.top, 0), totalScrollable);
      const progress = scrolled / totalScrollable;

      scrollProgressRef.current = progress;
      const nextAtEntrance = progress < 0.04;
      setAtEntrance((prev) => (prev === nextAtEntrance ? prev : nextAtEntrance));
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(updateScroll);
    };

    const onResize = () => {
      measure();
      onScroll();
    };

    measure();
    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const walkToStation = useCallback((stationIndex: number) => {
    const el = wrapperRef.current;
    const row = SERVICE_ROWS[stationIndex];
    if (!el || !row) return;

    const totalScrollable = Math.max(el.offsetHeight - window.innerHeight, 1);
    const elTop = window.scrollY + el.getBoundingClientRect().top;
    const targetY = elTop + row.targetProgress * totalScrollable;

    scrollProgressRef.current = row.targetProgress;
    setAtEntrance(false);
    setJumpTarget((prev) => ({ stationIdx: stationIndex, seq: (prev?.seq ?? 0) + 1 }));

    window.scrollTo({
      top: targetY,
      behavior: 'smooth',
    });
  }, []);

  const skipShowcase = useCallback(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const targetY = window.scrollY + el.getBoundingClientRect().bottom;

    window.scrollTo({
      top: targetY,
      behavior: 'smooth',
    });
  }, []);

  useEffect(() => {
    if (activeStationIndex !== null) {
      setDisplayedStationIndex(activeStationIndex);
    }
  }, [activeStationIndex]);

  const activeService =
    activeStationIndex !== null ? SERVICE_ROWS[activeStationIndex] ?? null : null;
  const displayedService = SERVICE_ROWS[displayedStationIndex] ?? SERVICE_ROWS[0];

  return (
    <div ref={wrapperRef} className="relative w-full h-[245vh] bg-[#f6f4f0]">
      {/* Sticky Full-Bleed 100vh First-Person POV Viewport */}
      <div className="sticky top-0 h-screen w-full overflow-hidden">
        {shouldMountCanvas && (
          <ServiceOfficeCanvas
            scrollProgressRef={scrollProgressRef}
            onStationArrivalChange={setActiveStationIndex}
            onWalkingStateChange={setIsWalking}
            jumpTarget={jumpTarget}
            onReady={() => setIsSceneReady(true)}
          />
        )}

        {/* Inline 3D Studio Loading Veil until GLB characters & scene are ready */}
        <div
          aria-hidden={isSceneReady}
          className={`pointer-events-none absolute inset-0 z-[5] flex flex-col items-center justify-center bg-[#f6f4f0] transition-opacity duration-500 ease-out ${
            isSceneReady ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div className="flex flex-col items-center gap-3 px-6 text-center">
            <div className="w-8 h-8 rounded-full border-2 border-[#E2D4C3] border-t-[#5F1536] animate-spin" />
            <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.18em] text-[#5F1536]">
              Loading 3D Studio...
            </span>
          </div>
        </div>

        {/* HUD Overlay Layer */}
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-4 sm:p-6 lg:p-8">
          {/* Top Studio Header & Wayfinder */}
          <div className="pt-18 sm:pt-20 flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-3">
            {/* Top-Left Live Status Pill */}
            <div className="pointer-events-auto inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-white/85 backdrop-blur-md border border-slate-200 shadow-2xs self-start">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  activeService
                    ? activeStationIndex !== null && activeStationIndex % 2 === 0
                      ? 'bg-[#7e22ce]'
                      : 'bg-[#be185d]'
                    : isWalking
                      ? 'bg-[#7e22ce] animate-pulse'
                      : 'bg-[#0F172A]'
                }`}
                aria-hidden="true"
              />
              <span className="text-[10.5px] sm:text-[11px] font-mono font-semibold tracking-wider uppercase text-[#0F172A]">
                PUGARCH STUDIO // OUR SERVICES
              </span>
              <span className="hidden sm:inline text-slate-300">|</span>
              <span className="hidden sm:inline text-[10.5px] font-mono font-semibold uppercase text-[#475569]">
                {activeService
                  ? `STATION ${activeService.index} • ${activeService.tag}`
                  : isWalking
                    ? 'WALKING CORRIDOR'
                    : 'STUDIO ENTRANCE'}
              </span>
            </div>

            {/* Top-Right Quick-Jump Station Pills & Skip Button */}
            <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 w-full md:w-auto max-w-full">
              <div className="flex-1 md:flex-initial inline-flex items-center gap-1 sm:gap-1.5 p-1 rounded-full bg-white/85 backdrop-blur-md border border-slate-200 shadow-2xs overflow-x-auto no-scrollbar">
                {SERVICE_ROWS.map((row, idx) => {
                  const isActive = activeStationIndex === idx;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => walkToStation(idx)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-mono font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-gradient-to-r from-[#be185d] to-[#7e22ce] text-white shadow-xs'
                          : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-100'
                      }`}
                    >
                      {row.shortLabel}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={skipShowcase}
                aria-label="Skip studio tour"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/85 backdrop-blur-md border border-slate-200 shadow-2xs text-[11px] font-mono font-semibold uppercase tracking-wider text-[#0F172A] hover:bg-white hover:border-slate-300 transition-colors cursor-pointer shrink-0"
              >
                <span>Skip</span>
                <SkipForward className="w-3.5 h-3.5 text-[#7e22ce]" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Bottom Scroll Cue (Visible at Studio Entrance) */}
          <div
            className={`pointer-events-none flex justify-center pb-4 transition-opacity duration-300 ${
              atEntrance && activeService === null ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/85 backdrop-blur-md border border-slate-200 text-xs font-mono font-semibold text-[#0F172A] shadow-2xs">
              <span>Scroll to walk through studio</span>
              <ArrowDown className="w-3.5 h-3.5 text-[#7e22ce] animate-bounce" aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* Proximity-Triggered Arrival Detail Card */}
        <div
          aria-live="polite"
          className={`pointer-events-none absolute z-20 inset-x-4 bottom-4 md:inset-x-auto md:bottom-8 md:right-8 md:w-full md:max-w-md transition-all duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            activeService
              ? 'opacity-100 translate-y-0 scale-100'
              : 'opacity-0 translate-y-4 scale-[0.97]'
          }`}
        >
          <article
            className={`${
              activeService ? 'pointer-events-auto' : 'pointer-events-none'
            } rounded-2xl overflow-hidden bg-white/94 backdrop-blur-xl border border-[#e2e8f0] shadow-[0_24px_60px_-15px_rgba(15,23,42,0.14)] max-h-[44vh] md:max-h-none overflow-y-auto`}
          >
            <div className="h-[3px] w-full bg-gradient-to-r from-[#be185d] to-[#7e22ce]" />
            <div className="p-4 sm:p-6">
              {/* Index & Tag Header */}
              <div className="flex items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2.5">
                  <span className="px-2.5 py-1 rounded-md bg-gradient-to-r from-[#be185d] to-[#7e22ce] text-white text-xs font-mono font-bold tabular-nums shadow-2xs">
                    {displayedService.index}
                  </span>
                  <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#9333ea]">
                    {displayedService.tag}
                  </span>
                </div>
                <span className="w-2 h-2 rounded-full bg-[#059669]" aria-hidden="true" />
              </div>

              {/* Title & Description */}
              <h2
                style={{ fontFamily: 'var(--font-jakarta), "Plus Jakarta Sans", sans-serif' }}
                className="font-extrabold text-lg sm:text-2xl text-[#0F172A] tracking-tight mt-2.5 sm:mt-4"
              >
                {displayedService.title}
              </h2>

              <p className="text-xs sm:text-sm text-[#475569] leading-relaxed mt-2 sm:mt-2.5">
                {displayedService.description}
              </p>

              {/* Bullets */}
              <ul className="mt-3 pt-3 sm:mt-4 sm:pt-4 border-t border-slate-200/80 space-y-1.5 sm:space-y-2">
                {displayedService.bullets.map((bullet, bIdx) => (
                  <li
                    key={bullet}
                    className="flex items-start gap-2 text-xs sm:text-[13px] text-[#0F172A] font-medium"
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        bIdx % 2 === 0 ? 'text-[#7e22ce]' : 'text-[#be185d]'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
