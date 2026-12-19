'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import {
  CheckCircle2,
  Compass,
  Cpu,
  Globe,
  Layers,
  MapPin,
  Server,
  ShieldCheck,
  Smartphone,
  Workflow,
} from 'lucide-react';

gsap.registerPlugin(ScrollTrigger, SplitText);

const ORBIT_NODES = [
  {
    id: 'portals',
    label: 'Enterprise Portals',
    sub: 'Scalable Web & Cloud',
    icon: Globe,
    position: 'top-2 left-1/2 -translate-x-1/2',
  },
  {
    id: 'gis',
    label: 'GIS Intelligence',
    sub: 'Spatial & KML Telemetry',
    icon: Compass,
    position: 'top-16 right-1 sm:top-20 sm:right-3',
  },
  {
    id: 'security',
    label: 'ISO Security',
    sub: '9001 · 20000-1 · 27001',
    icon: ShieldCheck,
    position: 'top-1/2 -translate-y-1/2 right-0 sm:right-1',
  },
  {
    id: 'ai',
    label: 'AI & Automation',
    sub: 'Biometric & Smart Ops',
    icon: Cpu,
    position: 'bottom-16 right-1 sm:bottom-20 sm:right-3',
  },
  {
    id: 'cloud',
    label: 'Cloud Infra',
    sub: 'High-Availability APIs',
    icon: Server,
    position: 'bottom-2 left-1/2 -translate-x-1/2',
  },
  {
    id: 'field',
    label: 'Offline-First Apps',
    sub: 'Zero-Drop Field Sync',
    icon: Layers,
    position: 'bottom-16 left-1 sm:bottom-20 sm:left-3',
  },
  {
    id: 'erp',
    label: 'ERP & Workflows',
    sub: 'Unified Operations',
    icon: Workflow,
    position: 'top-1/2 -translate-y-1/2 left-0 sm:left-1',
  },
  {
    id: 'mobile',
    label: 'Mobile & Field',
    sub: 'Android & iOS Native',
    icon: Smartphone,
    position: 'top-16 left-1 sm:top-20 sm:left-3',
  },
];

export function AboutPartnerShowcase() {
  const [activeNode, setActiveNode] = useState<string | null>(null);
  const copyColRef = useRef<HTMLDivElement>(null);
  const eyebrowLineRef = useRef<HTMLSpanElement>(null);
  const eyebrowTextRef = useRef<HTMLSpanElement>(null);
  const headlinePrimaryRef = useRef<HTMLSpanElement>(null);
  const headlineScriptRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const container = copyColRef.current;
    if (!container) return;

    const mm = gsap.matchMedia();
    let splitPrimary: SplitText | null = null;

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const paragraphs = container.querySelectorAll<HTMLElement>('[data-text-land]');
      const badges = container.querySelectorAll<HTMLElement>('[data-badge-land]');

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: container,
          start: 'top 85%',
          end: 'bottom 15%',
          toggleActions: 'play reverse play reverse',
        },
      });

      if (eyebrowLineRef.current) {
        tl.from(eyebrowLineRef.current, {
          scaleX: 0,
          transformOrigin: 'left center',
          duration: 0.45,
          ease: 'expo.out',
        });
      }

      if (eyebrowTextRef.current) {
        tl.from(
          eyebrowTextRef.current,
          {
            opacity: 0,
            x: -10,
            duration: 0.45,
            ease: 'power3.out',
          },
          '-=0.3'
        );
      }

      if (headlinePrimaryRef.current) {
        splitPrimary = new SplitText(headlinePrimaryRef.current, { type: 'words' });
        gsap.set(headlinePrimaryRef.current, { perspective: 800 });
        tl.from(
          splitPrimary.words,
          {
            opacity: 0,
            y: 22,
            rotateX: -40,
            duration: 0.6,
            stagger: 0.045,
            ease: 'expo.out',
          },
          '-=0.25'
        );
      }

      if (headlineScriptRef.current) {
        tl.from(
          headlineScriptRef.current,
          {
            opacity: 0,
            y: 24,
            scale: 0.95,
            duration: 0.65,
            ease: 'expo.out',
          },
          '-=0.35'
        );
      }

      if (paragraphs.length > 0) {
        tl.from(
          paragraphs,
          {
            opacity: 0,
            y: 16,
            duration: 0.55,
            stagger: 0.09,
            ease: 'power3.out',
          },
          '-=0.35'
        );
      }

      if (badges.length > 0) {
        tl.from(
          badges,
          {
            opacity: 0,
            y: 12,
            scale: 0.96,
            duration: 0.45,
            stagger: 0.07,
            ease: 'power2.out',
          },
          '-=0.25'
        );
      }
    });

    return () => {
      splitPrimary?.revert();
      mm.revert();
    };
  }, []);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
      {/* Right Editorial Copy */}
      <div ref={copyColRef} className="lg:col-span-6 lg:order-2 space-y-5">
        <div className="inline-flex items-center gap-3 text-[11px] font-mono font-semibold tracking-[0.2em] uppercase text-[#5B4E53]">
          <span
            ref={eyebrowLineRef}
            className="h-[1.5px] w-7 bg-[#641B34]/75"
            aria-hidden="true"
          />
          <span ref={eyebrowTextRef}>A NEW WAY OF THINKING</span>
        </div>

        <h2
          style={{ fontFamily: 'var(--font-jakarta), "Plus Jakarta Sans", sans-serif', textWrap: 'balance' }}
          className="font-extrabold text-4xl sm:text-5xl lg:text-[56px] text-[#1A1115] tracking-[-0.035em] leading-[1.04]"
        >
          <span ref={headlinePrimaryRef} className="block">
            A different
          </span>
          <span className="block overflow-visible">
            <span
              ref={headlineScriptRef}
              className="font-script font-bold text-[#641B34] text-[1.22em] leading-[0.85] tracking-normal inline-block pr-1"
            >
              perspective.
            </span>
          </span>
        </h2>

        <div className="space-y-3.5 text-[#5B4E53] text-base sm:text-[17px] leading-relaxed">
          <p data-text-land className="text-[#1A1115]/90 font-medium">
            Technology should do more than solve problems. It should open possibilities, create
            connections and move businesses forward.
          </p>
          <p data-text-land>
            <strong className="font-semibold text-[#1A1115]">PugArch Technology Pvt. Ltd.</strong> is an
            IT solutions provider specializing in website and application development, technology
            consultancy, and resource augmentation.
          </p>
          <p data-text-land>
            Every project we ship is held to strict standards for performance, ISO-aligned security,
            and long-term maintainability.
          </p>
        </div>

        {/* Clean Trust & Delivery Proof Strip */}
        <div className="pt-2 flex flex-wrap items-center gap-2.5">
          <span
            data-badge-land
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFDFA]/95 border border-[#E8DFD5] shadow-2xs text-xs font-medium text-[#1A1115]"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#641B34]" aria-hidden="true" />
            <span>ISO 9001 · 20000-1 · 27001</span>
          </span>
          <span
            data-badge-land
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFDFA]/95 border border-[#E8DFD5] shadow-2xs text-xs font-medium text-[#1A1115]"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-[#641B34]" aria-hidden="true" />
            <span>Enterprise &amp; GovTech Ready</span>
          </span>
          <span
            data-badge-land
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFDFA]/95 border border-[#E8DFD5] shadow-2xs text-xs font-medium text-[#5B4E53]"
          >
            <MapPin className="w-3.5 h-3.5 text-[#641B34]" aria-hidden="true" />
            <span>Nagpur &amp; Mumbai</span>
          </span>
        </div>
      </div>

      {/* Left Interactive Architectural Connection Orbit */}
      <div className="lg:col-span-6 lg:order-1">
        <div className="relative h-[430px] sm:h-[470px] w-full flex items-center justify-center overflow-hidden">
          {/* Warm Champagne & Burgundy Ambient Glow */}
          <div
            className="pointer-events-none absolute inset-0 m-auto w-[340px] sm:w-[400px] aspect-square rounded-full blur-3xl opacity-80"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, rgba(196, 155, 118, 0.28), rgba(100, 27, 52, 0.08) 55%, transparent 78%)',
            }}
            aria-hidden="true"
          />

          {/* Concentric Architectural Orbital Rings */}
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
            className="pointer-events-none absolute w-[290px] sm:w-[340px] aspect-square rounded-full border border-dashed border-[#C49B76]/55"
            aria-hidden="true"
          />
          <motion.div
            animate={{ rotate: -360 }}
            transition={{ duration: 36, repeat: Infinity, ease: 'linear' }}
            className="pointer-events-none absolute w-[210px] sm:w-[248px] aspect-square rounded-full border border-[#D9CFC5]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute w-[132px] sm:w-[152px] aspect-square rounded-full border border-[#641B34]/20"
            aria-hidden="true"
          />

          {/* 8-Way Connection Lines */}
          <svg
            viewBox="0 0 400 400"
            className="pointer-events-none absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            <line
              x1="95"
              y1="95"
              x2="305"
              y2="305"
              stroke="#C49B76"
              strokeOpacity="0.35"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <line
              x1="305"
              y1="95"
              x2="95"
              y2="305"
              stroke="#641B34"
              strokeOpacity="0.25"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <line
              x1="200"
              y1="45"
              x2="200"
              y2="355"
              stroke="#C49B76"
              strokeOpacity="0.3"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <line
              x1="45"
              y1="200"
              x2="355"
              y2="200"
              stroke="#641B34"
              strokeOpacity="0.22"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          </svg>

          {/* Center Brand Medallion */}
          <div className="relative z-10 w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#FFFDFA] border border-[#E8DFD5] shadow-[0_20px_50px_-14px_rgba(100,27,52,0.18),0_0_0_8px_rgba(255,253,250,0.55)] flex flex-col items-center justify-center text-center px-2">
            <span className="font-script font-bold text-xl sm:text-2xl text-[#641B34] leading-none">
              PugArch
            </span>
            <span className="text-[8.5px] font-mono uppercase tracking-[0.18em] text-[#8C7A6B] mt-1.5">
              Core Stack
            </span>
          </div>

          {/* 8 Floating Capability Nodes */}
          {ORBIT_NODES.map((node) => {
            const Icon = node.icon;
            const isActive = activeNode === node.id;

            return (
              <motion.div
                key={node.id}
                onMouseEnter={() => setActiveNode(node.id)}
                onMouseLeave={() => setActiveNode(null)}
                whileHover={{ y: -2, scale: 1.03 }}
                transition={{ duration: 0.2 }}
                className={`absolute z-20 ${node.position} max-w-[144px] sm:max-w-[164px] rounded-2xl px-2.5 py-2 sm:px-3 sm:py-2.5 backdrop-blur-md border transition-all duration-200 cursor-default ${
                  isActive
                    ? 'bg-[#641B34] border-[#641B34] text-[#FFFDFA] shadow-[0_16px_36px_-10px_rgba(100,27,52,0.40)]'
                    : 'bg-[#FFFDFA]/92 border-[#E8DFD5] text-[#1A1115] shadow-[0_12px_28px_-12px_rgba(26,17,21,0.12)]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <div
                    className={`w-6 h-6 sm:w-7 sm:h-7 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      isActive
                        ? 'bg-[#FFFDFA]/15 text-[#FFFDFA]'
                        : 'bg-[#FAF6F0] text-[#641B34] border border-[#E8DFD5]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-[11px] sm:text-xs leading-tight truncate">
                      {node.label}
                    </div>
                    <div
                      className={`text-[9.5px] leading-tight mt-0.5 truncate ${
                        isActive ? 'text-[#E8DFD5]' : 'text-[#5B4E53]'
                      }`}
                    >
                      {node.sub}
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
