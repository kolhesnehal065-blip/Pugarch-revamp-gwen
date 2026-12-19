'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  FileText,
  Layers,
  MapPin,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Trees,
  X,
} from 'lucide-react';
import { PRODUCT_TILES, ProductTile, PrototypeKey, RouteKey } from '../data/pugarchData';
import {
  Circular3DCarousel,
  Circular3DCarouselCardControls,
  Circular3DCarouselItem,
} from './Circular3DCarousel';
import { SplitHeadline } from './SplitHeadline';
import { StaggerReveal } from './StaggerReveal';
import dynamic from 'next/dynamic';

const AgencyLaptopSite = dynamic(
  () => import('./agency/AgencyLaptopSite').then((m) => m.AgencyLaptopSite),
  { ssr: false }
);
const LuxonnLaptopSite = dynamic(
  () => import('./luxonn/LuxonnLaptopSite').then((m) => m.LuxonnLaptopSite),
  { ssr: false }
);
const BasilicoLaptopSite = dynamic(
  () => import('./basilico/BasilicoLaptopSite').then((m) => m.BasilicoLaptopSite),
  { ssr: false }
);
const NorthlineLaptopSite = dynamic(
  () => import('./northline/NorthlineLaptopSite').then((m) => m.NorthlineLaptopSite),
  { ssr: false }
);

gsap.registerPlugin(ScrollTrigger);

interface ProductShowcasesProps {
  onOpenSandbox: (proto: PrototypeKey) => void;
  onNavigate: (route: RouteKey) => void;
  sectionLabel?: string;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

interface FeaturedProduct extends ProductTile {
  features: string[];
  accentColor: string;
  uiKind: 'fsm' | 'facility' | 'ems' | 'forest';
}

const FEATURED_PRODUCTS: FeaturedProduct[] = [
  {
    ...(PRODUCT_TILES.find((p) => p.key === 'fsm') ?? PRODUCT_TILES[1]),
    index: '01 / 04',
    badge: 'Field Operations',
    title: 'Field Management Solution',
    subtitle: '"Revolutionizing On-Field Operations"',
    description:
      'Perfect for sales, service, and inspection teams needing real-time coordination and tracking.',
    metricsLabel: 'Real-Time Field Suite',
    tags: ['Face Recognition', 'Route Mapping', 'Offline Mode'],
    accentColor: '#DC2626',
    uiKind: 'fsm',
    features: [
      'Attendance with face recognition',
      'Route planning & mapping',
      'Tour & marketing activity logging',
      'Expense claim submission',
      'Custom data collection forms',
      'SOS emergency alerts',
      'Offline mode functionality',
    ],
  },
  {
    ...(PRODUCT_TILES.find((p) => p.key === 'facility') ?? PRODUCT_TILES[3]),
    index: '02 / 04',
    badge: 'Facility Oversight',
    title: 'Facility Management Solution',
    subtitle: '"Effortless Facility Oversight"',
    description:
      'Manage workforce, assets, and maintenance schedules with one smart system.',
    metricsLabel: 'Smart Asset Control',
    tags: ['Workforce Tracking', 'Asset & Inventory', 'Multi-Location'],
    accentColor: '#2563EB',
    uiKind: 'facility',
    features: [
      'Real-time workforce tracking',
      'Asset & inventory management',
      'Maintenance scheduling & alerts',
      'Incident reporting & tracking',
      'Compliance & vendor management',
      'Multi-location dashboards',
    ],
  },
  {
    ...(PRODUCT_TILES.find((p) => p.key === 'ems') ?? PRODUCT_TILES[0]),
    index: '03 / 04',
    badge: 'Workforce Suite',
    title: 'Employee Management Solution',
    subtitle: '"Smarter Employee Management in One Dashboard"',
    description:
      'A complete workforce platform to manage attendance, schedules, performance, and documentation with ease.',
    metricsLabel: 'Unified HR & Payroll',
    tags: ['Face Recognition', 'GPS Check-In', 'Payroll & Roster'],
    accentColor: '#DC2626',
    uiKind: 'ems',
    features: [
      'Face recognition attendance tracking',
      'GPS-based check-in/out',
      'Field visit scheduling & tracking',
      'Payroll integration',
      'Shift & roster management',
      'Performance & appraisal modules',
      'Employee self-service portal',
      'Document repository',
    ],
  },
  {
    ...(PRODUCT_TILES.find((p) => p.key === 'forest') ?? PRODUCT_TILES[2]),
    index: '04 / 04',
    badge: 'Conservation GIS',
    title: 'Forest Management Solution',
    subtitle: '"Smart Conservation Management"',
    description:
      'A dedicated platform for forest departments to manage operations, safety, and environmental monitoring.',
    metricsLabel: 'Offline Sync & KML',
    tags: ['Beat Attendance', 'KML Mapping', 'Wildlife Logs'],
    accentColor: '#2563EB',
    uiKind: 'forest',
    features: [
      'Beat-wise attendance with face recognition',
      'Beat inspection logs',
      'Wildlife monitoring',
      'KML-based territory mapping',
      'Foot patrolling logs',
      'Incident reporting with photo/video proof',
      'Offline sync-enabled dashboard',
    ],
  },
];

interface LaptopProductScreenProps {
  product: FeaturedProduct;
  isActive: boolean;
  isPaused: boolean;
  reducedMotion: boolean;
  onComplete: () => void;
}

function LaptopProductScreen({
  product,
  isActive,
  isPaused,
  reducedMotion,
  onComplete,
}: LaptopProductScreenProps) {
  const screenRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const isPausedRef = useRef(isPaused);
  const onCompleteRef = useRef(onComplete);

  isPausedRef.current = isPaused;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const root = screenRef.current;
    if (!root) return;

    timelineRef.current?.kill();
    timelineRef.current = null;

    if (!isActive || reducedMotion || product.uiKind === 'fsm') return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        paused: isPausedRef.current,
        onComplete: () => {
          onCompleteRef.current();
        },
      });

      const progressEl = root.querySelector('[data-demo-progress]');
      const cards = root.querySelectorAll('[data-demo-card]');
      const bars = root.querySelectorAll('[data-demo-bar]');
      const routePath = root.querySelector<SVGPathElement>('[data-demo-route]');
      const nodes = root.querySelectorAll('[data-demo-node]');
      const scanBeam = root.querySelector('[data-demo-scan]');
      const badge = root.querySelector('[data-demo-badge]');

      if (progressEl) {
        gsap.set(progressEl, { scaleX: 0, transformOrigin: 'left center' });
        tl.to(progressEl, { scaleX: 1, duration: 5.2, ease: 'none' }, 0);
      } else {
        tl.to({}, { duration: 5.2 }, 0);
      }

      if (cards.length > 0) {
        tl.fromTo(
          cards,
          { y: 10, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.55, stagger: 0.12, ease: 'power3.out' },
          0.1
        );
      }

      if (bars.length > 0) {
        tl.fromTo(
          bars,
          { scaleX: 0, transformOrigin: 'left center' },
          { scaleX: 1, duration: 0.9, stagger: 0.14, ease: 'expo.out' },
          0.35
        );
      }

      if (routePath) {
        const len = routePath.getTotalLength?.() || 180;
        gsap.set(routePath, { strokeDasharray: len, strokeDashoffset: len });
        tl.to(routePath, { strokeDashoffset: 0, duration: 1.5, ease: 'power2.inOut' }, 0.3);
      }

      if (nodes.length > 0) {
        tl.fromTo(
          nodes,
          { scale: 0, opacity: 0, transformOrigin: 'center center' },
          { scale: 1, opacity: 1, duration: 0.4, stagger: 0.25, ease: 'back.out(2)' },
          0.45
        );
      }

      if (scanBeam) {
        tl.fromTo(
          scanBeam,
          { y: -26, opacity: 0.2 },
          { y: 26, opacity: 0.95, duration: 1.15, repeat: 2, yoyo: true, ease: 'sine.inOut' },
          0.35
        );
      }

      if (badge) {
        tl.fromTo(
          badge,
          { scale: 0.9, opacity: 0.6 },
          { scale: 1, opacity: 1, duration: 0.45, ease: 'back.out(1.8)' },
          1.35
        );
      }

      timelineRef.current = tl;
    }, root);

    return () => {
      timelineRef.current?.kill();
      timelineRef.current = null;
      ctx.revert();
    };
  }, [isActive, reducedMotion, product.uiKind]);

  useEffect(() => {
    if (!timelineRef.current) return;
    if (isPaused) {
      timelineRef.current.pause();
    } else {
      timelineRef.current.play();
    }
  }, [isPaused]);

  const isRed = product.accentColor === '#DC2626';
  const accentText = isRed ? 'text-[#DC2626]' : 'text-[#2563EB]';
  const accentBg = isRed ? 'bg-[#DC2626]' : 'bg-[#2563EB]';
  const accentSoft = isRed ? 'bg-red-50/80 border-red-200/70' : 'bg-blue-50/80 border-blue-200/70';

  return (
    <div
      ref={screenRef}
      className="relative w-full h-full bg-[#FFFDFA] flex flex-col overflow-hidden select-none"
    >
      {/* Minimal Workspace Grid */}
      <div className="flex-1 grid grid-cols-12 min-h-0">
        {/* Compact Left Navigation Rail */}
        <div className="col-span-3 border-r border-slate-200/80 bg-[#F8FAFC] p-2.5 sm:p-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${accentBg}`} />
              <span className="font-jakarta text-[10px] sm:text-[11px] font-bold text-slate-900 truncate">
                {product.uiKind === 'fsm'
                  ? 'FieldPulse'
                  : product.uiKind === 'facility'
                    ? 'FacilityOps'
                    : product.uiKind === 'ems'
                      ? 'PugArch EMS'
                      : 'VanRakshak'}
              </span>
            </div>
            <div className="text-[8.5px] font-mono text-slate-400 mt-0.5 uppercase tracking-wider truncate">
              {product.badge}
            </div>

            <div className="mt-3 space-y-1">
              {product.tags.slice(0, 3).map((tag, i) => (
                <div
                  key={tag}
                  className={`px-2 py-1 rounded-md text-[9px] font-medium truncate ${i === 0
                    ? 'bg-white text-slate-900 border border-slate-200/90 shadow-2xs'
                    : 'text-slate-500'
                    }`}
                >
                  {tag}
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200/70">
            <div className="inline-flex items-center gap-1 text-[8.5px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/80 rounded-full px-2 py-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Synced</span>
            </div>
          </div>
        </div>

        {/* Main Animated Product Canvas */}
        <div className="col-span-9 p-2.5 sm:p-3.5 flex flex-col justify-between gap-2 bg-[#FFFDFA] min-h-0">
          {product.uiKind === 'fsm' && (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[9px] font-mono uppercase tracking-wider text-slate-400">
                    Live Beat Telemetry
                  </div>
                  <div className="font-jakarta text-xs sm:text-sm font-bold text-slate-900">
                    Wardha Beat 04 · 18 / 22 Outlets
                  </div>
                </div>
                <span
                  data-demo-badge
                  className={`px-2 py-0.5 rounded-full text-[9px] font-semibold text-white ${accentBg}`}
                >
                  82% Done
                </span>
              </div>

              <div className="grid grid-cols-12 gap-2 flex-1 min-h-0">
                {/* Animated SVG Route Map */}
                <div
                  data-demo-card
                  className="col-span-7 rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-2 relative overflow-hidden flex items-center justify-center"
                >
                  <svg viewBox="0 0 200 105" className="w-full h-full">
                    <path
                      d="M 18 82 Q 62 20, 102 55 T 182 24"
                      fill="none"
                      stroke="#CBD5E1"
                      strokeWidth="2"
                      strokeDasharray="4 4"
                    />
                    <path
                      data-demo-route
                      d="M 18 82 Q 62 20, 102 55 T 182 24"
                      fill="none"
                      stroke="#DC2626"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <circle data-demo-node cx="18" cy="82" r="4.5" fill="#1A1115" />
                    <circle data-demo-node cx="102" cy="55" r="4.5" fill="#DC2626" />
                    <circle data-demo-node cx="182" cy="24" r="5" fill="#10B981" />
                  </svg>
                  <span className="absolute bottom-1.5 left-2 text-[8.5px] font-mono text-slate-500">
                    GPS Route · 1.8 km next
                  </span>
                </div>

                {/* Live Feed Cards */}
                <div className="col-span-5 flex flex-col justify-between gap-1.5">
                  <div
                    data-demo-card
                    className={`rounded-xl border p-2 ${accentSoft}`}
                  >
                    <div className="text-[8.5px] font-medium text-slate-600">Today&apos;s Sales</div>
                    <div className="font-jakarta text-sm font-extrabold text-slate-900 tabular-nums">
                      ₹1.42L
                    </div>
                    <div className="w-full h-1 rounded-full bg-white mt-1.5 overflow-hidden">
                      <div data-demo-bar className={`h-full w-[82%] rounded-full ${accentBg}`} />
                    </div>
                  </div>
                  <div
                    data-demo-card
                    className="rounded-xl border border-slate-200/80 bg-white p-2 flex items-center justify-between"
                  >
                    <div className="min-w-0">
                      <div className="text-[9.5px] font-semibold text-slate-900 truncate">
                        Vidarbha AgroMart
                      </div>
                      <div className="text-[8px] text-slate-500">GPS Check-in · 12m</div>
                    </div>
                    <MapPin className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                  </div>
                </div>
              </div>
            </>
          )}

          {product.uiKind === 'facility' && (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[9px] font-mono uppercase tracking-wider text-slate-400">
                    Mumbai Tech Park · Tower B
                  </div>
                  <div className="font-jakarta text-xs sm:text-sm font-bold text-slate-900">
                    Active SLA Compliance · 99.1%
                  </div>
                </div>
                <span
                  data-demo-badge
                  className="px-2 py-0.5 rounded-full text-[9px] font-semibold text-white bg-[#2563EB]"
                >
                  On Track
                </span>
              </div>

              <div data-demo-card className={`rounded-xl border p-2.5 ${accentSoft}`}>
                <div className="flex items-center justify-between text-[9px] font-medium text-slate-700">
                  <span>348 Assets Monitored · 86 Staff On-Site</span>
                  <span className="font-bold tabular-nums text-slate-900">99%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white mt-1.5 overflow-hidden">
                  <div data-demo-bar className="h-full w-[99%] rounded-full bg-[#2563EB]" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 flex-1 min-h-0">
                <div
                  data-demo-card
                  className="rounded-xl border border-slate-200/80 bg-white p-2 flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[9.5px] font-semibold text-slate-900">HVAC Chiller #04</span>
                    <span className="text-[8px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                      Healthy
                    </span>
                  </div>
                  <div className="text-[8.5px] text-slate-500">10:30 AM · Auto-Audit OK</div>
                </div>
                <div
                  data-demo-card
                  className="rounded-xl border border-slate-200/80 bg-white p-2 flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[9.5px] font-semibold text-slate-900">DG Set #02</span>
                    <span className="text-[8px] px-1.5 py-0.5 rounded bg-blue-50 text-[#2563EB] font-semibold">
                      3 Open
                    </span>
                  </div>
                  <div className="text-[8.5px] text-slate-500">Preventive Schedule Ready</div>
                </div>
              </div>
            </>
          )}

          {product.uiKind === 'ems' && (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[9px] font-mono uppercase tracking-wider text-slate-400">
                    Biometric Attendance &amp; Roster
                  </div>
                  <div className="font-jakarta text-xs sm:text-sm font-bold text-slate-900">
                    AI Face-ID · 99.4% Match
                  </div>
                </div>
                <span
                  data-demo-badge
                  className="px-2 py-0.5 rounded-full text-[9px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200"
                >
                  Verified
                </span>
              </div>

              <div className="grid grid-cols-12 gap-2 flex-1 min-h-0">
                {/* Animated Face-ID Scanner */}
                <div
                  data-demo-card
                  className="col-span-5 rounded-xl border border-slate-200/80 bg-slate-950 p-2 relative overflow-hidden flex flex-col items-center justify-center"
                >
                  <ScanFace className="w-9 h-9 text-slate-200 stroke-[1.5]" />
                  <div
                    data-demo-scan
                    className="absolute inset-x-3 h-[2px] bg-gradient-to-r from-transparent via-[#DC2626] to-transparent shadow-[0_0_8px_#DC2626]"
                  />
                  <span className="mt-1.5 text-[8px] font-mono text-slate-300">
                    100m Geofence OK
                  </span>
                </div>

                {/* Shift Bars */}
                <div className="col-span-7 flex flex-col justify-between gap-1.5">
                  <div
                    data-demo-card
                    className="rounded-xl border border-slate-200/80 bg-white p-2 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[9px]">
                      <span className="font-semibold text-slate-800">On Time</span>
                      <span className="font-bold tabular-nums text-slate-900">136 / 162</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div data-demo-bar className="h-full w-[84%] rounded-full bg-[#DC2626]" />
                    </div>
                  </div>
                  <div
                    data-demo-card
                    className="rounded-xl border border-slate-200/80 bg-white p-2 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-1.5">
                      <Activity className={`w-3.5 h-3.5 ${accentText}`} />
                      <span className="text-[9px] font-semibold text-slate-800">
                        Payroll Export Ready
                      </span>
                    </div>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  </div>
                </div>
              </div>
            </>
          )}

          {product.uiKind === 'forest' && (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[9px] font-mono uppercase tracking-wider text-slate-400">
                    Pench Range · Beat 04
                  </div>
                  <div className="font-jakarta text-xs sm:text-sm font-bold text-slate-900">
                    Patrol Distance · 14.6 km
                  </div>
                </div>
                <span
                  data-demo-badge
                  className="px-2 py-0.5 rounded-full text-[9px] font-semibold text-white bg-[#2563EB]"
                >
                  Offline OK
                </span>
              </div>

              <div className="grid grid-cols-12 gap-2 flex-1 min-h-0">
                <div
                  data-demo-card
                  className="col-span-7 rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-2 relative overflow-hidden flex items-center justify-center"
                >
                  <svg viewBox="0 0 200 100" className="w-full h-full">
                    <path
                      d="M 22 75 C 55 25, 110 85, 145 35 S 178 45, 184 22"
                      fill="none"
                      stroke="#CBD5E1"
                      strokeWidth="1.5"
                      strokeDasharray="3 3"
                    />
                    <path
                      data-demo-route
                      d="M 22 75 C 55 25, 110 85, 145 35 S 178 45, 184 22"
                      fill="none"
                      stroke="#2563EB"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <circle data-demo-node cx="22" cy="75" r="4" fill="#2563EB" />
                    <circle data-demo-node cx="105" cy="60" r="4" fill="#2563EB" />
                    <circle data-demo-node cx="184" cy="22" r="4.5" fill="#10B981" />
                  </svg>
                  <span className="absolute bottom-1.5 left-2 text-[8.5px] font-mono text-slate-500">
                    KML Topo Cached
                  </span>
                </div>

                <div className="col-span-5 flex flex-col justify-between gap-1.5">
                  <div data-demo-card className={`rounded-xl border p-2 ${accentSoft}`}>
                    <div className="text-[8.5px] font-medium text-slate-600">Checkpoints</div>
                    <div className="font-jakarta text-sm font-extrabold text-slate-900 tabular-nums">
                      10 / 12
                    </div>
                    <div className="w-full h-1 rounded-full bg-white mt-1.5 overflow-hidden">
                      <div data-demo-bar className="h-full w-[84%] rounded-full bg-[#2563EB]" />
                    </div>
                  </div>
                  <div
                    data-demo-card
                    className="rounded-xl border border-slate-200/80 bg-white p-2 flex items-center justify-between"
                  >
                    <span className="text-[9px] font-semibold text-slate-800 truncate">
                      4 Sighting Logs
                    </span>
                    <Trees className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Minimal Video Playback Timeline Bar */}
      <div className="h-[2.5px] w-full bg-slate-200/80 shrink-0">
        <div
          data-demo-progress
          className={`h-full w-full ${accentBg}`}
          style={{ transform: isActive && !reducedMotion ? 'scaleX(0)' : 'scaleX(1)' }}
        />
      </div>
    </div>
  );
}

export function ProductShowcases({
  onOpenSandbox,
  onNavigate,
  sectionLabel = '03. Company Product Suite',
}: ProductShowcasesProps) {
  const [selectedProduct, setSelectedProduct] = useState<FeaturedProduct | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  const [isInView, setIsInView] = useState(false);

  const reducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setIsInView(entry.isIntersecting),
      { rootMargin: '250px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const headlineLineRef = useRef<HTMLSpanElement>(null);
  const modalBackdropRef = useRef<HTMLDivElement>(null);
  const modalCardRef = useRef<HTMLDivElement>(null);

  // Masked Line-by-Line Headline Reveal
  useEffect(() => {
    if (reducedMotion || !rootRef.current || !headlineLineRef.current) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        headlineLineRef.current,
        { yPercent: 100 },
        {
          yPercent: 0,
          duration: 0.8,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: headlineLineRef.current,
            start: 'top 88%',
            once: true,
          },
        }
      );
    }, rootRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  // GSAP Open Animation for Product Modal
  useEffect(() => {
    if (!selectedProduct || reducedMotion) return;

    const ctx = gsap.context(() => {
      if (modalBackdropRef.current) {
        gsap.fromTo(
          modalBackdropRef.current,
          { opacity: 0 },
          { opacity: 1, duration: 0.25, ease: 'power2.out' }
        );
      }
      if (modalCardRef.current) {
        gsap.fromTo(
          modalCardRef.current,
          { opacity: 0, scale: 0.9, y: 28, rotateX: 6 },
          {
            opacity: 1,
            scale: 1,
            y: 0,
            rotateX: 0,
            duration: 0.42,
            ease: 'power3.out',
          }
        );
      }
    });

    return () => ctx.revert();
  }, [selectedProduct, reducedMotion]);

  // GSAP Close Animation
  const handleCloseModal = useCallback(() => {
    if (!selectedProduct || isClosing) return;

    if (reducedMotion || !modalCardRef.current) {
      setSelectedProduct(null);
      return;
    }

    setIsClosing(true);
    const tl = gsap.timeline({
      onComplete: () => {
        setIsClosing(false);
        setSelectedProduct(null);
      },
    });

    tl.to(modalCardRef.current, {
      opacity: 0,
      scale: 0.92,
      y: 18,
      duration: 0.24,
      ease: 'power2.in',
    });

    if (modalBackdropRef.current) {
      tl.to(modalBackdropRef.current, { opacity: 0, duration: 0.2, ease: 'power2.in' }, '<');
    }
  }, [selectedProduct, isClosing, reducedMotion]);

  useEffect(() => {
    if (!selectedProduct) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedProduct, handleCloseModal]);

  const carouselItems: Circular3DCarouselItem[] = FEATURED_PRODUCTS.map((product) => ({
    id: product.key,
    title: product.title,
    accentColor: product.accentColor,
    renderCard: (isFront: boolean, controls: Circular3DCarouselCardControls) => (
      <div
        className="relative w-full h-full mx-auto flex flex-col justify-end transition-transform duration-500"
        style={{
          transformStyle: 'preserve-3d',
        }}
      >
        {/* Soft Studio Desk Contact Shadow */}
        <div
          className={`pointer-events-none absolute -bottom-5 left-1/2 -translate-x-1/2 w-[98%] h-8 rounded-full blur-lg transition-all duration-300 ${isFront ? 'scale-100 opacity-90' : 'scale-80 opacity-45'
            }`}
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(10,12,18,0.48) 0%, rgba(10,12,18,0.18) 52%, transparent 78%)',
          }}
          aria-hidden="true"
        />

        {/* Open MacBook Lid (Slim Space Gray Aluminum Rim + Pure Black Glass Bezel + Edge-to-Edge Screen) */}
        <div
          className={`relative w-full flex-1 min-h-0 rounded-t-[13px] sm:rounded-t-[16px] p-[2px] bg-gradient-to-b from-[#525866] via-[#2B303B] to-[#1A1D24] transition-all duration-300 ${isFront
            ? 'shadow-[0_28px_60px_-14px_rgba(10,12,18,0.58)]'
            : 'shadow-[0_16px_34px_-12px_rgba(10,12,18,0.35)] opacity-95'
            }`}
        >
          {/* Extruded Space Gray Aluminum Lid Thickness */}
          <div
            className="pointer-events-none absolute inset-0 rounded-t-[13px] sm:rounded-t-[16px] bg-gradient-to-b from-[#3E4451] to-[#1A1D24]"
            style={{ transform: 'translateZ(-4px)' }}
            aria-hidden="true"
          />

          <div className="relative w-full h-full rounded-t-[11px] sm:rounded-t-[14px] p-[5px] sm:p-[6px] pb-[11px] sm:pb-[13px] bg-[#060709] flex flex-col">
            {/* Full-Bleed Edge-to-Edge Laptop Screen Viewport */}
            <div className="relative flex-1 rounded-[4px] sm:rounded-[5px] overflow-hidden bg-[#050505] flex flex-col ring-1 ring-white/5">
              {/* Animated Website / Product Demo (only mount active front site when section is in view) */}
              <div className="relative flex-1 min-h-0">
                {!isInView || !isFront ? (
                  <div className="w-full h-full bg-gradient-to-br from-[#0B0F1A] via-[#101626] to-[#070912] flex flex-col items-center justify-center p-6 text-center">
                    <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/50">
                      {product.category}
                    </span>
                    <span className="mt-2 text-sm sm:text-base font-semibold text-white/90">
                      {product.title}
                    </span>
                  </div>
                ) : product.uiKind === 'fsm' ? (
                  <AgencyLaptopSite
                    isActive={isFront}
                    isPaused={controls.isPaused}
                    reducedMotion={reducedMotion}
                    onComplete={controls.onScrollComplete}
                  />
                ) : product.uiKind === 'facility' ? (
                  <LuxonnLaptopSite
                    isActive={isFront}
                    isPaused={controls.isPaused}
                    reducedMotion={reducedMotion}
                    onComplete={controls.onScrollComplete}
                  />
                ) : product.uiKind === 'ems' ? (
                  <BasilicoLaptopSite
                    isActive={isFront}
                    isPaused={controls.isPaused}
                    reducedMotion={reducedMotion}
                    onComplete={controls.onScrollComplete}
                  />
                ) : product.uiKind === 'forest' ? (
                  <NorthlineLaptopSite
                    isActive={isFront}
                    isPaused={controls.isPaused}
                    reducedMotion={reducedMotion}
                    onComplete={controls.onScrollComplete}
                  />
                ) : (
                  <LaptopProductScreen
                    product={product}
                    isActive={isFront}
                    isPaused={controls.isPaused}
                    reducedMotion={reducedMotion}
                    onComplete={controls.onScrollComplete}
                  />
                )}
              </div>

              {/* Subtle Diagonal Glass Screen Reflection */}
              <div
                className="pointer-events-none absolute inset-0 z-20"
                style={{
                  background:
                    'linear-gradient(125deg, rgba(255,255,255,0.08) 0%, transparent 38%)',
                }}
                aria-hidden="true"
              />
            </div>

            {/* Bottom Chin Bezel MacBook Wordmark */}
            <div
              className="pointer-events-none absolute bottom-[2px] sm:bottom-[3px] left-1/2 -translate-x-1/2 text-[6.5px] sm:text-[7.5px] font-medium tracking-[0.16em] text-slate-400/70 select-none"
              aria-hidden="true"
            >
              MacBook
            </div>
          </div>
        </div>
      </div>
    ),
  }));

  return (
    <div ref={rootRef} className="min-h-[540px] sm:min-h-[600px] pt-4 sm:pt-8 pb-10 sm:pb-16 space-y-6 sm:space-y-8 relative">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <StaggerReveal className="max-w-2xl" stagger={0.12}>
          <div data-reveal className="text-xs font-mono font-semibold text-[#641B34] tracking-wider uppercase">
            {sectionLabel}
          </div>
          <SplitHeadline
            as="h2"
            mode="words"
            className="font-display font-extrabold text-3xl sm:text-5xl text-[#1A1115] mt-2 tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Our{' '}
            <span ref={headlineLineRef} className="font-script font-bold text-[#641B34] text-[1.16em] leading-[0.88] inline-block pr-1">
              Products.
            </span>
          </SplitHeadline>
          <p data-reveal className="text-sm sm:text-base text-[#5B4E53] mt-3 leading-relaxed">
            Spin through our 4 core solutions in 3D, or click any laptop to explore its full
            capabilities and interactive sandbox.
          </p>
        </StaggerReveal>

        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#641B34]/8 border border-[#641B34]/20 text-[#641B34] text-xs font-mono font-semibold self-start md:self-auto whitespace-nowrap shrink-0">
          <Sparkles className="w-3.5 h-3.5 text-[#641B34]" aria-hidden="true" />
          <span>4 Interactive Product Demos</span>
        </div>
      </div>

      {/* 3D Circular Cylinder Carousel */}
      <Circular3DCarousel
        items={carouselItems}
        onSelectFront={(idx) => setSelectedProduct(FEATURED_PRODUCTS[idx])}
        reducedMotion={reducedMotion}
        ariaLabel="Our Products 3D Circular Carousel"
      />

      {/* GSAP Product Inspector Modal */}
      {selectedProduct && (
        <div
          ref={modalBackdropRef}
          onClick={handleCloseModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4 perspective-[1200px]"
        >
          <div
            ref={modalCardRef}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-slate-200 shadow-2xl"
          >
            {/* Gradient Header */}
            <div
              className={`relative p-6 sm:p-7 text-white bg-gradient-to-br ${selectedProduct.accentGradient}`}
            >
              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="Close product preview"
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/25 hover:bg-black/40 border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>

              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/25 border border-white/20 text-xs font-mono font-semibold">
                <span>
                  {selectedProduct.index} · {selectedProduct.badge}
                </span>
              </div>

              <h4
                id="product-modal-title"
                className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight mt-3"
              >
                {selectedProduct.title}
              </h4>
              <div className="text-xs font-mono text-white/90 mt-1">
                {selectedProduct.subtitle} · {selectedProduct.metricsLabel}
              </div>
            </div>

            {/* Body */}
            <div className="p-6 sm:p-8 space-y-5">
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {selectedProduct.description}
              </p>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {selectedProduct.features.map((feat) => (
                  <li
                    key={feat}
                    className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700"
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#5D297D] mt-1.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const key = selectedProduct.key;
                      handleCloseModal();
                      onOpenSandbox(key);
                    }}
                    className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer whitespace-nowrap ${selectedProduct.buttonClasses}`}
                  >
                    <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Launch Live Sandbox</span>
                  </button>

                  {selectedProduct.liveUrl ? (
                    <a
                      href={selectedProduct.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <span>Visit Live Portal</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        handleCloseModal();
                        onNavigate('contact');
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Request Demo</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
