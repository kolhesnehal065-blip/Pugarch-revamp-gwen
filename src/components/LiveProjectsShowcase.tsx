'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';
import { ArrowUpRight, ChevronLeft, ChevronRight, Globe, Layers, Maximize2, X } from 'lucide-react';
import { LIVE_PROJECTS, LiveProject, PrototypeKey, RouteKey } from '../data/pugarchData';
import { StaggerReveal } from './StaggerReveal';

gsap.registerPlugin(ScrollTrigger);

interface LiveProjectsShowcaseProps {
  onNavigate: (route: RouteKey) => void;
  onOpenSandbox: (proto: PrototypeKey) => void;
}

function ProjectThreeCanvas({
  accent,
  reducedMotion,
}: {
  accent: 'red' | 'blue';
  reducedMotion: boolean;
}) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 200;

    const isMobile = window.innerWidth < 768;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    camera.position.set(0, 0, 8.5);

    const primaryHex = accent === 'red' ? 0xdc2626 : 0x2563eb;
    const secondaryHex = accent === 'red' ? 0x2563eb : 0xdc2626;

    const group = new THREE.Group();
    scene.add(group);

    const globeGeom = new THREE.IcosahedronGeometry(2.1, 1);
    const globeMat = new THREE.MeshBasicMaterial({
      color: primaryHex,
      wireframe: true,
      transparent: true,
      opacity: 0.42,
    });
    const globeMesh = new THREE.Mesh(globeGeom, globeMat);
    group.add(globeMesh);

    const ringGeom = new THREE.TorusGeometry(2.75, 0.025, 12, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: secondaryHex,
      transparent: true,
      opacity: 0.5,
    });
    const ringMesh = new THREE.Mesh(ringGeom, ringMat);
    ringMesh.rotation.x = Math.PI / 2.6;
    ringMesh.rotation.y = Math.PI / 6;
    group.add(ringMesh);

    const count = 72;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = (i / count) * Math.PI * 2 * 3.1;
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const r = 2.4 + (i % 4) * 0.45;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.65;
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const ptsGeom = new THREE.BufferGeometry();
    ptsGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const ptsMat = new THREE.PointsMaterial({
      color: primaryHex,
      size: 0.11,
      transparent: true,
      opacity: 0.75,
    });
    const points = new THREE.Points(ptsGeom, ptsMat);
    group.add(points);

    const onResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let disposed = false;
    let isVisible = false;
    let rafId = 0;
    const clock = new THREE.Clock();

    const tick = () => {
      if (disposed || !isVisible) {
        rafId = 0;
        return;
      }
      const t = clock.getElapsedTime();

      if (!reducedMotion) {
        globeMesh.rotation.y = t * 0.25;
        globeMesh.rotation.x = Math.sin(t * 0.35) * 0.15;
        ringMesh.rotation.z = t * 0.18;
        points.rotation.y = -t * 0.16;
      }

      renderer.render(scene, camera);
      if (!reducedMotion) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible && !rafId) {
          rafId = requestAnimationFrame(tick);
        }
      },
      { threshold: 0.01 }
    );
    io.observe(container);

    return () => {
      disposed = true;
      io.disconnect();
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      globeGeom.dispose();
      globeMat.dispose();
      ringGeom.dispose();
      ringMat.dispose();
      ptsGeom.dispose();
      ptsMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [accent, reducedMotion]);

  return <div ref={mountRef} className="absolute inset-0 w-full h-full" aria-hidden="true" />;
}

const ORBIT_TIER_OFFSETS = [
  -1.0, 1.0, -0.78, 0.78, -0.92, 0.92, -0.68, 0.68, -0.85, 0.85, -0.72, 0.72,
];

export function LiveProjectsShowcase({
  onNavigate,
  onOpenSandbox,
}: LiveProjectsShowcaseProps) {
  const [selectedProject, setSelectedProject] = useState<LiveProject | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isAutoScrollPaused, setIsAutoScrollPaused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const [hoveredCardKey, setHoveredCardKey] = useState<string | null>(null);
  const cardsTrackRef = useRef<HTMLDivElement>(null);
  const floatScrollRef = useRef(0);
  const cardDragRef = useRef({ isDown: false, startX: 0, scrollLeft: 0, didDrag: false });

  // Build 12 orbital slots (2 passes of LIVE_PROJECTS) for a full 360° 3D cloud around the center text
  const orbitalItems = useMemo(
    () =>
      Array.from({ length: 2 }, (_, passIdx) =>
        LIVE_PROJECTS.map((project, projIdx) => ({
          project,
          projIdx,
          slotKey: `${project.id}-orbit-${passIdx}`,
        }))
      ).flat(),
    []
  );

  const modalBackdropRef = useRef<HTMLDivElement>(null);
  const modalCardRef = useRef<HTMLDivElement>(null);
  const originRectRef = useRef<DOMRect | null>(null);
  const centerHeadingRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const orbitAngleRef = useRef(0.35);
  const orbitTargetOffsetRef = useRef(0);
  const dragTargetDeltaRef = useRef(0);
  const orbitDirectionRef = useRef<1 | -1>(1);
  const orbitSpeedRef = useRef(0.34);
  const orbitMomentumRef = useRef(0);
  const smoothedDtRef = useRef(1 / 60);
  const isDraggingRef = useRef(false);
  const didDragRef = useRef(false);
  const dragStartXRef = useRef(0);
  const lastDragXRef = useRef(0);
  const dragStartYRef = useRef(0);
  const dragLockRef = useRef<'none' | 'pending' | 'horizontal' | 'vertical'>('none');
  const lastDragTimeRef = useRef(0);
  const dragVelocityRef = useRef(0);
  const frontHalfRef = useRef<boolean[]>([]);
  const stageSizeRef = useRef({ width: 1280, height: 680 });
  const isAutoScrollPausedRef = useRef(false);
  const selectedProjectRef = useRef<LiveProject | null>(null);
  const lastCardStateRef = useRef<
    Array<{ zIndex: number; pointerEvents: string }>
  >([]);
  const manualPauseTimeoutRef = useRef<number | null>(null);

  const openProjectLightbox = useCallback((project: LiveProject, sourceEl?: HTMLElement | null) => {
    originRectRef.current = sourceEl ? sourceEl.getBoundingClientRect() : null;
    setSelectedProject(project);
  }, []);

  useEffect(() => {
    isAutoScrollPausedRef.current = isAutoScrollPaused;
  }, [isAutoScrollPaused]);

  useEffect(() => {
    selectedProjectRef.current = selectedProject;
  }, [selectedProject]);

  const scrollToCardIndex = useCallback((nextIdx: number) => {
    const clamped = ((nextIdx % LIVE_PROJECTS.length) + LIVE_PROJECTS.length) % LIVE_PROJECTS.length;
    setActiveCardIndex(clamped);
    const track = cardsTrackRef.current;
    const child = track?.children[clamped] as HTMLElement | undefined;
    if (track && child) {
      const targetLeft = child.offsetLeft - Math.max(0, (track.clientWidth - child.offsetWidth) / 2);
      track.scrollTo({ left: targetLeft, behavior: 'smooth' });
    }
  }, []);

  const scrollProjects = useCallback(
    (direction: 'left' | 'right') => {
      const next =
        direction === 'left'
          ? (activeCardIndex - 1 + LIVE_PROJECTS.length) % LIVE_PROJECTS.length
          : (activeCardIndex + 1) % LIVE_PROJECTS.length;
      scrollToCardIndex(next);

      setIsAutoScrollPaused(true);
      if (manualPauseTimeoutRef.current !== null) {
        window.clearTimeout(manualPauseTimeoutRef.current);
      }
      manualPauseTimeoutRef.current = window.setTimeout(() => {
        setIsAutoScrollPaused(false);
      }, 2600);
    },
    [activeCardIndex, scrollToCardIndex]
  );

  // Continuous smooth automatic horizontal scrolling loop (only while visible; caches halfWidth)
  useEffect(() => {
    const track = cardsTrackRef.current;
    if (!track || reducedMotion || isDragging || isAutoScrollPaused || selectedProject) return;

    floatScrollRef.current = track.scrollLeft;
    let halfWidth = track.scrollWidth / 2;
    let isVisible = false;
    let rafId = 0;
    let lastTs: number | null = null;
    const speedPxPerSec = 62;

    const ro = new ResizeObserver(() => {
      halfWidth = track.scrollWidth / 2;
    });
    ro.observe(track);

    const tick = (ts: number) => {
      if (!isVisible) {
        rafId = 0;
        lastTs = null;
        return;
      }
      if (lastTs === null) lastTs = ts;
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;

      if (halfWidth > 0) {
        floatScrollRef.current += speedPxPerSec * dt;
        if (floatScrollRef.current >= halfWidth) {
          floatScrollRef.current -= halfWidth;
        }
        track.scrollLeft = floatScrollRef.current;
      }
      rafId = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible && !rafId) {
          lastTs = null;
          rafId = requestAnimationFrame(tick);
        }
      },
      { threshold: 0.01 }
    );
    io.observe(track);

    return () => {
      io.disconnect();
      ro.disconnect();
      cancelAnimationFrame(rafId);
    };
  }, [isAutoScrollPaused, isDragging, reducedMotion, selectedProject]);

  useEffect(() => {
    return () => {
      if (manualPauseTimeoutRef.current !== null) {
        window.clearTimeout(manualPauseTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Bidirectional scroll-triggered word landing animation for centered heading + subtext
  useEffect(() => {
    const container = centerHeadingRef.current;
    if (!container || reducedMotion) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: container,
          start: 'top 85%',
          end: 'bottom 15%',
          toggleActions: 'play reverse play reverse',
        },
        defaults: {
          duration: 0.72,
          ease: 'power3.out',
        },
      });

      tl.fromTo(
        '[data-hero-eyebrow]',
        { y: -14, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.55 },
        0
      )
        .fromTo(
          '[data-hero-projects]',
          { x: -55, opacity: 0, filter: 'blur(6px)' },
          { x: 0, opacity: 1, filter: 'blur(0px)' },
          0.06
        )
        .fromTo(
          '[data-hero-engineered]',
          { x: 35, y: -30, opacity: 0 },
          { x: 0, y: 0, opacity: 1 },
          0.14
        )
        .fromTo(
          '[data-hero-live]',
          { x: -30, y: 32, opacity: 0 },
          { x: 0, y: 0, opacity: 1 },
          0.22
        )
        .fromTo(
          '[data-hero-subtext]',
          { y: 18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.6 },
          0.34
        );
    }, container);

    return () => ctx.revert();
  }, [reducedMotion]);

  // Continuous 3D orbital cloud around centered headline with smooth depth-of-field & z-layering
  useEffect(() => {
    const count = orbitalItems.length;
    const stageEl = stageRef.current;

    const updateStageSize = () => {
      if (!stageEl) return;
      stageSizeRef.current = {
        width: stageEl.clientWidth || window.innerWidth,
        height: stageEl.clientHeight || 680,
      };
    };
    updateStageSize();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && stageEl) {
      ro = new ResizeObserver(updateStageSize);
      ro.observe(stageEl);
    } else {
      window.addEventListener('resize', updateStageSize, { passive: true });
    }

    const layoutCards = () => {
      const stageW = stageSizeRef.current.width;
      const stageH = stageSizeRef.current.height;
      const isMobile = stageW < 640;
      const rx = isMobile ? stageW * 0.43 : Math.min(stageW * 0.45, 620);
      const ry = isMobile ? stageH * 0.36 : stageH * 0.37;
      const safeRx = isMobile ? Math.min(stageW * 0.42, 230) : 390;
      const safeRy = isMobile ? 145 : 175;

      for (let i = 0; i < count; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;

        const theta = (i / count) * Math.PI * 2 + orbitAngleRef.current;
        const zNorm = Math.cos(theta); // -1 (far back) .. +1 (front)
        const depth01 = (zNorm + 1) * 0.5; // 0 .. 1

        const tier = ORBIT_TIER_OFFSETS[i % ORBIT_TIER_OFFSETS.length];
        const x = Math.sin(theta) * rx;
        let y =
          tier * ry +
          Math.sin(theta * 2 + i * 1.15) * (isMobile ? 10 : 16);

        // Smooth C1-continuous elliptical safe-zone push around the center heading (blended cleanly with smoothstep)
        const normX = x / safeRx;
        const normY = y / safeRy;
        const radialSq = normX * normX + normY * normY;
        if (radialSq < 1.45) {
          const minY = safeRy * Math.sqrt(Math.max(0, 1 - normX * normX));
          const signY = y >= 0 ? 1 : -1;
          const absY = Math.abs(y);
          const softness = 32;
          const diff = absY - minY;
          const smoothMaxY = 0.5 * (absY + minY + Math.sqrt(diff * diff + softness * softness));
          const t = Math.max(0, Math.min(1, (1.45 - radialSq) / 0.55));
          const blend = t * t * (3 - 2 * t);
          y = y * (1 - blend) + signY * smoothMaxY * blend;
        }

        const scale = (isMobile ? 0.56 : 0.58) + depth01 * 0.48;
        const isFrontHalf = zNorm >= 0 && scale >= 0.82;
        frontHalfRef.current[i] = isFrontHalf;

        const opacity = 0.34 + depth01 * 0.66;

        // Strict depth-sorted layering: back half (0..49) behind center heading (50), front half (51..100) in front
        const zIndex = isFrontHalf
          ? Math.max(51, Math.round(depth01 * 100))
          : Math.min(49, Math.round(depth01 * 100));

        const nextPointerEvents = isFrontHalf ? 'auto' : 'none';

        el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(4)})`;
        el.style.opacity = opacity.toFixed(3);

        const prev = lastCardStateRef.current[i];
        if (!prev || prev.zIndex !== zIndex) {
          el.style.zIndex = String(zIndex);
        }
        if (!prev || prev.pointerEvents !== nextPointerEvents) {
          el.style.pointerEvents = nextPointerEvents;
          el.tabIndex = isFrontHalf ? 0 : -1;
        }
        lastCardStateRef.current[i] = {
          zIndex,
          pointerEvents: nextPointerEvents,
        };
      }
    };

    if (reducedMotion) {
      layoutCards();
      return () => {
        ro?.disconnect();
        window.removeEventListener('resize', updateStageSize);
      };
    }

    let rafId = 0;
    let lastTime = 0;
    let isStageVisible = true;

    const onWheelNative = (e: WheelEvent) => {
      const horizontalDelta =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
      if (Math.abs(horizontalDelta) < 1.5) return;
      e.preventDefault();
      orbitTargetOffsetRef.current -= horizontalDelta * 0.0024;
    };

    stageEl?.addEventListener('wheel', onWheelNative, { passive: false });

    const tick = (now: number) => {
      if (!isStageVisible) {
        rafId = 0;
        return;
      }
      if (lastTime === 0) lastTime = now;
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Damped frame delta eliminates micro-jitter from vsync variance
      smoothedDtRef.current += (rawDt - smoothedDtRef.current) * 0.22;
      const dt = smoothedDtRef.current;

      const shouldPause =
        isAutoScrollPausedRef.current ||
        isDraggingRef.current ||
        selectedProjectRef.current !== null;
      const targetSpeed = shouldPause ? 0 : 0.28 * orbitDirectionRef.current;
      orbitSpeedRef.current += (targetSpeed - orbitSpeedRef.current) * (1 - Math.exp(-4.0 * dt));

      if (!isDraggingRef.current && selectedProjectRef.current === null) {
        orbitAngleRef.current += orbitSpeedRef.current * dt;
      }

      if (Math.abs(dragTargetDeltaRef.current) > 0.0001) {
        const dragStep = dragTargetDeltaRef.current * (1 - Math.exp(-28 * dt));
        orbitAngleRef.current += dragStep;
        dragTargetDeltaRef.current -= dragStep;
      }

      if (Math.abs(orbitMomentumRef.current) > 0.001) {
        orbitAngleRef.current += orbitMomentumRef.current * dt;
        orbitMomentumRef.current *= Math.exp(-3.2 * dt);
      } else {
        orbitMomentumRef.current = 0;
      }

      if (Math.abs(orbitTargetOffsetRef.current) > 0.0003) {
        const stepDelta = orbitTargetOffsetRef.current * (1 - Math.exp(-7.0 * dt));
        orbitAngleRef.current += stepDelta;
        orbitTargetOffsetRef.current -= stepDelta;
      }

      layoutCards();
      rafId = requestAnimationFrame(tick);
    };

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined' && stageEl) {
      io = new IntersectionObserver(
        ([entry]) => {
          isStageVisible = entry.isIntersecting;
          if (isStageVisible && !rafId) {
            lastTime = 0;
            rafId = requestAnimationFrame(tick);
          }
        },
        { threshold: 0.01 }
      );
      io.observe(stageEl);
    }

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      io?.disconnect();
      stageEl?.removeEventListener('wheel', onWheelNative);
      ro?.disconnect();
      window.removeEventListener('resize', updateStageSize);
    };
  }, [orbitalItems.length, reducedMotion]);

  // GSAP FLIP-style Zoom-In Animation when selectedProject mounts (00:05-00:06 in reference)
  useEffect(() => {
    if (!selectedProject || reducedMotion) return;

    const ctx = gsap.context(() => {
      if (modalBackdropRef.current) {
        gsap.fromTo(
          modalBackdropRef.current,
          { opacity: 0 },
          { opacity: 1, duration: 0.32, ease: 'power2.out' }
        );
      }
      if (modalCardRef.current) {
        const originRect = originRectRef.current;
        const targetRect = modalCardRef.current.getBoundingClientRect();

        if (originRect && targetRect.width > 0 && targetRect.height > 0) {
          const dx =
            originRect.left +
            originRect.width / 2 -
            (targetRect.left + targetRect.width / 2);
          const dy =
            originRect.top +
            originRect.height / 2 -
            (targetRect.top + targetRect.height / 2);
          const fromScale = Math.max(0.32, Math.min(0.85, originRect.width / targetRect.width));

          gsap.fromTo(
            modalCardRef.current,
            { x: dx, y: dy, scale: fromScale, opacity: 0.72 },
            {
              x: 0,
              y: 0,
              scale: 1,
              opacity: 1,
              duration: 0.48,
              ease: 'power3.out',
              clearProps: 'transform',
            }
          );
        } else {
          gsap.fromTo(
            modalCardRef.current,
            { opacity: 0, scale: 0.86, y: 24 },
            {
              opacity: 1,
              scale: 1,
              y: 0,
              duration: 0.42,
              ease: 'power3.out',
            }
          );
        }

        const items = modalCardRef.current.querySelectorAll('[data-modal-stagger]');
        gsap.fromTo(
          items,
          { y: 10, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.32, stagger: 0.04, delay: 0.14, ease: 'power2.out' }
        );
      }
    });

    return () => ctx.revert();
  }, [selectedProject, reducedMotion]);

  // GSAP FLIP-style Zoom-Out Animation before unmounting
  const handleCloseModal = useCallback(() => {
    if (!selectedProject || isClosing) return;

    if (reducedMotion || !modalCardRef.current) {
      originRectRef.current = null;
      setSelectedProject(null);
      return;
    }

    setIsClosing(true);
    const tl = gsap.timeline({
      onComplete: () => {
        originRectRef.current = null;
        setIsClosing(false);
        setSelectedProject(null);
      },
    });

    const originRect = originRectRef.current;
    const targetRect = modalCardRef.current.getBoundingClientRect();

    if (originRect && targetRect.width > 0) {
      const dx =
        originRect.left +
        originRect.width / 2 -
        (targetRect.left + targetRect.width / 2);
      const dy =
        originRect.top +
        originRect.height / 2 -
        (targetRect.top + targetRect.height / 2);
      const toScale = Math.max(0.32, Math.min(0.85, originRect.width / targetRect.width));

      tl.to(modalCardRef.current, {
        x: dx,
        y: dy,
        scale: toScale,
        opacity: 0,
        duration: 0.3,
        ease: 'power2.inOut',
      });
    } else {
      tl.to(modalCardRef.current, {
        opacity: 0,
        scale: 0.88,
        y: 14,
        duration: 0.24,
        ease: 'power2.in',
      });
    }

    if (modalBackdropRef.current) {
      tl.to(modalBackdropRef.current, { opacity: 0, duration: 0.24, ease: 'power2.in' }, '<');
    }
  }, [selectedProject, isClosing, reducedMotion]);

  useEffect(() => {
    if (!selectedProject) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedProject, handleCloseModal]);

  return (
    <div className="bg-transparent rounded-2xl p-1 sm:p-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2 relative z-40">
        <StaggerReveal stagger={0.08}>
          <div
            data-reveal
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFFDFA]/80 border border-[#641B34]/20 text-[#641B34] text-[11px] font-mono font-semibold tracking-wider uppercase shadow-2xs"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#641B34]" />
            <span>Live Client Portals &amp; Deployed Applications</span>
          </div>
        </StaggerReveal>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollProjects('left')}
              aria-label="Scroll projects left"
              className="w-9 h-9 rounded-full bg-[#FFFDFA]/85 border border-[#D4BC96] text-[#1A1115] hover:border-[#641B34] hover:text-[#641B34] shadow-2xs flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollProjects('right')}
              aria-label="Scroll projects right"
              className="w-9 h-9 rounded-full bg-[#FFFDFA]/85 border border-[#D4BC96] text-[#1A1115] hover:border-[#641B34] hover:text-[#641B34] shadow-2xs flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#641B34]/8 border border-[#641B34]/20 text-[#641B34] text-xs font-mono font-semibold whitespace-nowrap">
            <span>Deployed Portals &amp; Live Systems</span>
          </div>
        </div>
      </div>

      {/* 2-Column Split: Mindset Typography (Left) + Fanned Card Stack (Center-to-Left) */}
      <div
        className="mt-3 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center pt-2 pb-4 sm:pt-3 sm:pb-6"
      >
        {/* Left: Mindset Typography & Card Stepper */}
        <div
          ref={centerHeadingRef}
          className="lg:col-span-4 lg:pl-10 xl:pl-16 flex flex-col items-start text-left overflow-visible"
        >
          <div
            data-hero-eyebrow
            className="text-[10.5px] font-mono font-semibold tracking-[0.22em] uppercase text-[#5B4E53] mb-3 will-change-transform"
          >
            THE PUGARCH MINDSET
          </div>
          <h3
            style={{ fontFamily: 'var(--font-jakarta), "Plus Jakarta Sans", sans-serif' }}
            className="font-extrabold text-4xl sm:text-5xl lg:text-[3.5rem] tracking-[-0.03em] leading-[1.06] overflow-visible [text-wrap:balance]"
          >
            <span className="block text-[#1A1115]">
              <span data-hero-projects className="inline-block will-change-transform">
                Think
              </span>{' '}
              <span data-hero-engineered className="inline-block will-change-transform">
                beyond
              </span>
            </span>
            <span className="block mt-1">
              <span
                data-hero-live
                className="inline-block font-script font-bold text-[#641B34] text-[1.22em] leading-[0.88] tracking-normal pr-1 will-change-transform"
              >
                the expected.
              </span>
            </span>
          </h3>
          <p
            data-hero-subtext
            className="text-sm sm:text-base font-medium text-[#4A3D42] mt-4 max-w-md leading-relaxed [text-wrap:balance] will-change-transform"
          >
            Ideas deserve the freedom to become something extraordinary.
          </p>

          <div className="mt-7 flex items-center gap-3">
            <button
              type="button"
              onClick={() => scrollProjects('right')}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#1A1115] hover:bg-[#641B34] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <span>Next Card</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Right: Horizontal Scrolling Cards One by One */}
        <div className="lg:col-span-8 min-w-0 relative">
          {/* Left Progressive Blur Overlay */}
          <div
            aria-hidden="true"
            style={{
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
              maskImage: 'linear-gradient(to right, black 0%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(to right, black 0%, transparent 100%)',
            }}
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-[90px]"
          />

          {/* Right Progressive Blur Overlay */}
          <div
            aria-hidden="true"
            style={{
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
              maskImage: 'linear-gradient(to left, black 0%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(to left, black 0%, transparent 100%)',
            }}
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-[90px]"
          />

          <div
            style={{
              maskImage: 'linear-gradient(to right, transparent 0%, black 12%, black 88%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 12%, black 88%, transparent 100%)',
            }}
          >
          <div
            ref={cardsTrackRef}
            onScroll={() => {
              const track = cardsTrackRef.current;
              if (!track) return;
              const center = track.scrollLeft + track.clientWidth / 2;
              let closest = 0;
              let minDist = Infinity;
              Array.from(track.children).forEach((child, idx) => {
                const el = child as HTMLElement;
                const elCenter = el.offsetLeft + el.offsetWidth / 2;
                const dist = Math.abs(elCenter - center);
                if (dist < minDist) {
                  minDist = dist;
                  closest = idx;
                }
              });
              setActiveCardIndex(closest);
            }}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('button, a')) return;
              const track = cardsTrackRef.current;
              if (!track) return;
              cardDragRef.current = {
                isDown: true,
                startX: e.clientX,
                scrollLeft: track.scrollLeft,
                didDrag: false,
              };
              setIsDragging(true);
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!cardDragRef.current.isDown || !cardsTrackRef.current) return;
              const dx = e.clientX - cardDragRef.current.startX;
              if (Math.abs(dx) > 5) cardDragRef.current.didDrag = true;
              cardsTrackRef.current.scrollLeft = cardDragRef.current.scrollLeft - dx;
            }}
            onPointerUp={() => {
              cardDragRef.current.isDown = false;
              setIsDragging(false);
            }}
            onPointerCancel={() => {
              cardDragRef.current.isDown = false;
              setIsDragging(false);
            }}
            onMouseLeave={() => {
              setHoveredCardKey(null);
              setIsAutoScrollPaused(false);
            }}
            className={`flex items-center gap-5 overflow-x-auto py-8 px-3 select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
          >
            {[...LIVE_PROJECTS, ...LIVE_PROJECTS].map((project, rawIdx) => {
              const idx = rawIdx % LIVE_PROJECTS.length;
              const cardKey = `${project.id}-${rawIdx}`;
              const isCurrent = idx === activeCardIndex;
              const isHovered = hoveredCardKey === cardKey;

              return (
                <motion.div
                  key={cardKey}
                  onMouseEnter={() => {
                    setHoveredCardKey(cardKey);
                    setIsAutoScrollPaused(true);
                  }}
                  onMouseLeave={() => {
                    setHoveredCardKey((prev) => (prev === cardKey ? null : prev));
                    setIsAutoScrollPaused(false);
                  }}
                  style={{
                    zIndex: isHovered ? 30 : isCurrent ? 10 : 1,
                  }}
                  animate={{
                    scale: isHovered ? 1.07 : isCurrent ? 1 : 0.96,
                    y: isHovered ? -6 : 0,
                    opacity: 1,
                  }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  onClick={(e) => {
                    if (cardDragRef.current.didDrag) return;
                    if (!isCurrent) {
                      scrollToCardIndex(idx);
                    } else {
                      openProjectLightbox(project, e.currentTarget);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`${project.name} — inspect project details`}
                  className={`relative w-[260px] sm:w-[310px] h-[270px] sm:h-[310px] shrink-0 rounded-3xl overflow-hidden border border-white/60 bg-slate-900 flex flex-col justify-between cursor-pointer transition-shadow duration-300 ${
                    isHovered
                      ? 'shadow-[0_28px_60px_-14px_rgba(15,23,42,0.42)] ring-2 ring-[#641B34]/35'
                      : 'shadow-[0_18px_42px_-14px_rgba(15,23,42,0.24)]'
                  }`}
                >
                  {project.image && (
                    <img
                      src={project.image}
                      alt={project.name}
                      loading="eager"
                      decoding="async"
                      className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover"
                    />
                  )}

                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-slate-950/15"
                    aria-hidden="true"
                  />

                  <div className="relative z-10 p-5 flex items-center justify-start gap-2">
                    <span className="inline-flex items-center bg-white/92 text-[11px] font-semibold text-slate-800 border border-white/70 rounded-full px-3 py-1 shadow-2xs">
                      {project.category}
                    </span>
                  </div>

                  {/* Bottom Row: Title + Domain + 3D / Visit Actions */}
                  <div className="relative z-10 p-4 sm:p-5 flex items-end justify-between gap-2.5">
                    <div className="min-w-0">
                      <h4 className="font-display font-bold text-base sm:text-lg tracking-tight text-white leading-snug line-clamp-2">
                        {project.name}
                      </h4>
                      <div className="text-[11px] font-mono text-white/80 leading-tight truncate mt-0.5">
                        {project.domain}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openProjectLightbox(project, e.currentTarget.closest('[role="button"]') as HTMLElement | null);
                        }}
                        aria-label={`Inspect ${project.name} in 3D`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-slate-900/65 hover:bg-slate-900/85 text-white border border-white/30 text-[11px] font-semibold transition-colors cursor-pointer"
                      >
                        <Maximize2 className="w-3 h-3" aria-hidden="true" />
                        <span>3D</span>
                      </button>
                      <a
                        href={project.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Visit ${project.name}`}
                        className="group/visit inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-r from-[#DC2626] to-[#2563EB] hover:opacity-95 text-white text-[11px] font-semibold shadow-[0_4px_12px_-2px_rgba(37,99,235,0.4)] transition-all"
                      >
                        <span>Visit</span>
                        <ArrowUpRight
                          className="w-3 h-3 transition-transform duration-200 group-hover/visit:translate-x-0.5 group-hover/visit:-translate-y-0.5"
                          aria-hidden="true"
                        />
                      </a>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
          </div>
        </div>
      </div>

      {/* Ramp-Style Light Frosted Zoom Lightbox + Three.js 3D Preview */}
      {selectedProject && (
        <div
          ref={modalBackdropRef}
          onClick={handleCloseModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
          className="fixed inset-0 z-50 bg-[#FAFAFC]/82 backdrop-blur-xl flex items-center justify-center p-4 sm:p-6"
        >
          <div
            ref={modalCardRef}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl flex flex-col gap-3"
          >
            {/* Top-left caption + close button (matching 00:06 in reference video) */}
            <div data-modal-stagger className="flex items-center justify-between gap-4 px-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-sm sm:text-base font-display font-semibold text-slate-900 truncate">
                  {selectedProject.name}
                </span>
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-mono font-semibold text-slate-600 uppercase tracking-wider shrink-0">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${selectedProject.accent === 'red' ? 'bg-[#DC2626]' : 'bg-[#2563EB]'
                      }`}
                  />
                  {selectedProject.category}
                </span>
              </div>

              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="Close project preview"
                className="w-9 h-9 rounded-full bg-white hover:bg-slate-100 border border-slate-200/90 text-slate-700 hover:text-slate-950 flex items-center justify-center shadow-xs transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Zoomed Rounded Card Surface */}
            <div className="relative w-full overflow-hidden rounded-[24px] bg-white border border-slate-200/90 shadow-[0_32px_90px_-20px_rgba(15,23,42,0.22)]">
              {/* Visual Header: Project Image + Subtle Three.js 3D Overlay */}
              <div
                className={`relative h-64 sm:h-80 overflow-hidden ${selectedProject.accent === 'red'
                  ? 'bg-gradient-to-br from-slate-900 via-slate-950 to-red-950/80'
                  : 'bg-gradient-to-br from-slate-900 via-slate-950 to-blue-950/80'
                  }`}
              >
                {selectedProject.image && (
                  <img
                    src={selectedProject.image}
                    alt={selectedProject.name}
                    className="absolute inset-0 w-full h-full object-cover opacity-90"
                  />
                )}
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-slate-950/20"
                  aria-hidden="true"
                />
                <div className="pointer-events-none absolute inset-0 opacity-45 mix-blend-screen">
                  <ProjectThreeCanvas
                    accent={selectedProject.accent}
                    reducedMotion={reducedMotion}
                  />
                </div>

                <div className="relative z-10 h-full p-5 sm:p-6 flex flex-col justify-between pointer-events-none">
                  <div
                    data-modal-stagger
                    className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full text-[11px] font-mono font-semibold bg-white/90 backdrop-blur-md border border-white/60 text-slate-800 shadow-xs"
                  >
                    <span>
                      SYS_{selectedProject.index} // LIVE
                    </span>
                  </div>

                  <div data-modal-stagger>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/92 backdrop-blur-md border border-white/60 text-xs font-mono text-slate-800 shadow-xs">
                      <Globe
                        className={`w-3.5 h-3.5 ${selectedProject.accent === 'red' ? 'text-[#DC2626]' : 'text-[#2563EB]'
                          }`}
                        aria-hidden="true"
                      />
                      <span>{selectedProject.domain}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card Body & Actions */}
              <div className="p-5 sm:p-7 space-y-5 bg-white">
                <div data-modal-stagger>
                  <h4
                    id="project-modal-title"
                    className="font-display font-extrabold text-xl sm:text-2xl text-slate-900 tracking-tight"
                  >
                    {selectedProject.name}
                  </h4>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed mt-2">
                    {selectedProject.description}
                  </p>
                </div>

                <div
                  data-modal-stagger
                  className="pt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <a
                      href={selectedProject.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#DC2626] to-[#2563EB] hover:opacity-95 text-white text-xs font-semibold shadow-md transition-opacity whitespace-nowrap"
                    >
                      <span>Open Live Website</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>

                    {selectedProject.protoKey && (
                      <button
                        type="button"
                        onClick={() => {
                          const key = selectedProject.protoKey!;
                          handleCloseModal();
                          onOpenSandbox(key);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200/80 border border-slate-200 text-slate-800 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Layers className="w-3.5 h-3.5 text-[#5D297D]" aria-hidden="true" />
                        <span>Launch Sandbox</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="px-4 py-2.5 rounded-full bg-transparent hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-slate-900 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
