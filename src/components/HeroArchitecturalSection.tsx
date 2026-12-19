'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ArrowUpRight } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { RouteKey } from '../data/pugarchData';

gsap.registerPlugin(ScrollTrigger, SplitText);

interface HeroArchitecturalSectionProps {
  onNavigate: (route: RouteKey) => void;
  onExploreSolutions: () => void;
}

const JSON_LD_SCHEMA = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      name: 'PugArch Technology Pvt. Ltd.',
      url: 'https://www.pugarch.in',
      description:
        'ISO 9001, 20000-1 & 27001 certified enterprise software, GIS, and e-procurement engineering company in Nagpur and Mumbai, India.',
      areaServed: 'IN',
      address: [
        {
          '@type': 'PostalAddress',
          addressLocality: 'Nagpur',
          addressRegion: 'Maharashtra',
          addressCountry: 'IN',
        },
        {
          '@type': 'PostalAddress',
          addressLocality: 'Mumbai',
          addressRegion: 'Maharashtra',
          addressCountry: 'IN',
        },
      ],
    },
    {
      '@type': 'SoftwareApplication',
      name: 'jsgSmile SHG e-Procurement',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      provider: {
        '@type': 'Organization',
        name: 'PugArch Technology Pvt. Ltd.',
      },
    },
    {
      '@type': 'SoftwareApplication',
      name: 'Forest & Field GIS (KML Patrol)',
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Android, Web',
      provider: {
        '@type': 'Organization',
        name: 'PugArch Technology Pvt. Ltd.',
      },
    },
    {
      '@type': 'SoftwareApplication',
      name: 'AI Face-ID EMS & Offline FSM',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Android, iOS, Web',
      provider: {
        '@type': 'Organization',
        name: 'PugArch Technology Pvt. Ltd.',
      },
    },
  ],
};

function createSculptedRingGeometry(
  outerRadius: number,
  innerRadius: number,
  depth: number,
  bevelSize = 0.045
) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerRadius, 0, Math.PI * 2, false);

  const hole = new THREE.Path();
  hole.absarc(0, 0, innerRadius, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    curveSegments: 48,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

export function HeroArchitecturalSection({
  onNavigate,
  onExploreSolutions,
}: HeroArchitecturalSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasMountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const mount = canvasMountRef.current;
    if (!section || !mount) return;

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

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isSmallMobile = window.innerWidth < 640;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.25 : 1.5));
    renderer.shadowMap.enabled = !isSmallMobile;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.domElement.style.pointerEvents = 'auto';
    renderer.domElement.style.touchAction = 'pan-y';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50);
    camera.position.set(0, 0.35, 9.2);
    camera.lookAt(0, 0, 0);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.rotateSpeed = 0.68;
    renderer.domElement.style.touchAction = 'pan-y';

    // Warm Champagne Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight('#FFFDF9', '#D6B99B', 1.35);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF7EC', 1.55);
    keyLight.position.set(5.5, 7.5, 6.5);
    keyLight.castShadow = !isSmallMobile;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 24;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#F3DFC8', 0.65);
    fillLight.position.set(-5, -2.5, 4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#FFEAD4', 0.55);
    rimLight.position.set(-3, 5, -6);
    scene.add(rimLight);

    const assembly = new THREE.Group();
    scene.add(assembly);

    let baseScale = 1;
    const animState = {
      introScale: reducedMotion ? 1 : 0.68,
      introSpin: reducedMotion ? 0 : Math.PI * 0.65,
      ringExpand: 0,
      scrollRotY: 0,
      scrollRotX: 0,
      scrollY: 0,
    };

    const updateFraming = () => {
      const rect = mount.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.25 : 1.5));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.clearViewOffset();

      baseScale =
        window.innerWidth >= 1280
          ? 1.06
          : window.innerWidth >= 1024
            ? 0.98
            : window.innerWidth >= 640
              ? 0.94
              : 0.88;
      assembly.scale.setScalar(baseScale * animState.introScale);
      camera.updateProjectionMatrix();
    };

    // Central Luminous Pearl Sphere
    const sphereGeo = new THREE.SphereGeometry(0.92, 32, 32);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: '#F7EFE4',
      roughness: 0.34,
      metalness: 0.04,
      emissive: '#5C3A21',
      emissiveIntensity: 0.04,
    });
    const pearlSphere = new THREE.Mesh(sphereGeo, sphereMat);
    pearlSphere.castShadow = true;
    pearlSphere.receiveShadow = true;
    assembly.add(pearlSphere);

    // Three Sculpted Champagne Orbital Rings
    const ringConfigs = [
      {
        outer: 2.52,
        inner: 2.18,
        depth: 0.18,
        color: '#D7B594',
        roughness: 0.38,
        rot: new THREE.Euler(0.46, -0.52, 0.72),
        speed: { x: 0.09, y: 0.14, z: 0.04 },
      },
      {
        outer: 2.24,
        inner: 1.94,
        depth: 0.24,
        color: '#C59C76',
        roughness: 0.34,
        rot: new THREE.Euler(-0.38, 0.56, -0.58),
        speed: { x: -0.07, y: 0.11, z: -0.05 },
      },
      {
        outer: 1.98,
        inner: 1.72,
        depth: 0.28,
        color: '#E5CEB6',
        roughness: 0.3,
        rot: new THREE.Euler(0.68, 0.38, 0.34),
        speed: { x: 0.06, y: -0.1, z: 0.07 },
      },
    ];

    const ringEntries = ringConfigs.map((cfg, index) => {
      const geo = createSculptedRingGeometry(cfg.outer, cfg.inner, cfg.depth);
      const mat = new THREE.MeshStandardMaterial({
        color: cfg.color,
        roughness: cfg.roughness,
        metalness: 0.08,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.copy(cfg.rot);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      assembly.add(mesh);
      return {
        mesh,
        geo,
        mat,
        baseRot: cfg.rot.clone(),
        speed: cfg.speed,
        introScale: reducedMotion ? 1 : 0.4,
        index,
      };
    });

    updateFraming();

    // Landing & Vertical Scroll-Down / Scroll-Up Choreography for the 3D Sculpture
    let gsapCtx: gsap.Context | null = null;
    if (!reducedMotion) {
      gsapCtx = gsap.context(() => {
        // 1. Landing entrance + replay when scrolling back into view
        const landingTl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top 80%',
            end: 'bottom 20%',
            toggleActions: 'play reverse play reverse',
          },
          defaults: { ease: 'expo.out' },
        });

        landingTl
          .fromTo(
            mount,
            { opacity: 0, y: 28 },
            { opacity: 1, y: 0, duration: 0.95 },
            0
          )
          .fromTo(
            animState,
            { introScale: 0.68, introSpin: Math.PI * 0.65 },
            { introScale: 1, introSpin: 0, duration: 1.25 },
            0
          )
          .fromTo(
            pearlSphere.scale,
            { x: 0.01, y: 0.01, z: 0.01 },
            { x: 1, y: 1, z: 1, duration: 0.9, ease: 'back.out(1.6)' },
            0.08
          )
          .to(
            ringEntries,
            {
              introScale: 1,
              duration: 1.05,
              stagger: 0.12,
              ease: 'back.out(1.25)',
            },
            0.12
          );

        // 2. Scrubbed vertical scroll-down / scroll-up orbital rotation & ring expansion
        gsap.to(animState, {
          scrollRotY: Math.PI * 0.85,
          scrollRotX: -0.32,
          ringExpand: 0.16,
          scrollY: -0.45,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.8,
          },
        });
      }, section);
    }

    // Gentle Pointer Parallax
    let targetTiltX = 0;
    let targetTiltY = 0;
    let currentTiltX = 0;
    let currentTiltY = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = mount.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
      targetTiltY = THREE.MathUtils.clamp(nx * 0.18, -0.2, 0.2);
      targetTiltX = THREE.MathUtils.clamp(ny * 0.14, -0.16, 0.16);
    };

    const handlePointerLeave = () => {
      targetTiltX = 0;
      targetTiltY = 0;
    };

    mount.addEventListener('pointermove', handlePointerMove, { passive: true });
    mount.addEventListener('pointerleave', handlePointerLeave, { passive: true });

    let elapsed = 0;
    let lastTime = performance.now();
    let rafId = 0;
    let isVisible = true;

    const updateScene = (t: number) => {
      pearlSphere.position.y = Math.sin(t * 1.15) * 0.065;

      for (const ring of ringEntries) {
        const expandFactor = 1 + animState.ringExpand * (ring.index * 0.35 + 0.4);
        ring.mesh.scale.setScalar(ring.introScale * expandFactor);
        ring.mesh.rotation.x =
          ring.baseRot.x +
          Math.sin(t * 0.55 + ring.baseRot.z) * 0.09 +
          t * ring.speed.x * 0.35 +
          animState.introSpin * (ring.index % 2 === 0 ? 0.35 : -0.35);
        ring.mesh.rotation.y =
          ring.baseRot.y + t * ring.speed.y * 0.45 + animState.introSpin;
        ring.mesh.rotation.z =
          ring.baseRot.z + Math.cos(t * 0.48 + ring.baseRot.x) * 0.07;
      }

      currentTiltX += (targetTiltX - currentTiltX) * 0.06;
      currentTiltY += (targetTiltY - currentTiltY) * 0.06;
      assembly.scale.setScalar(baseScale * animState.introScale);
      assembly.position.y = animState.scrollY;
      assembly.rotation.x = currentTiltX + animState.scrollRotX;
      assembly.rotation.y = currentTiltY + animState.scrollRotY;
    };

    const renderLoop = (now: number) => {
      if (!isVisible) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      updateScene(elapsed);
      controls.update();
      renderer.render(scene, camera);

      rafId = requestAnimationFrame(renderLoop);
    };

    if (reducedMotion) {
      updateScene(0);
      renderer.render(scene, camera);
    } else {
      lastTime = performance.now();
      rafId = requestAnimationFrame(renderLoop);
    }

    const ro = new ResizeObserver(() => {
      updateFraming();
      if (reducedMotion) {
        renderer.render(scene, camera);
      }
    });
    ro.observe(mount);

    const io = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible && !reducedMotion && !rafId) {
          lastTime = performance.now();
          rafId = requestAnimationFrame(renderLoop);
        }
      },
      { threshold: 0.02 }
    );
    io.observe(section);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      gsapCtx?.revert();
      mount.removeEventListener('pointermove', handlePointerMove);
      mount.removeEventListener('pointerleave', handlePointerLeave);
      ro.disconnect();
      io.disconnect();

      controls.dispose();
      sphereGeo.dispose();
      sphereMat.dispose();
      for (const ring of ringEntries) {
        ring.geo.dispose();
        ring.mat.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  const heroTextRef = useRef<HTMLDivElement>(null);

  // First-page editorial GSAP + SplitText + ScrollTrigger landing choreography
  useEffect(() => {
    const section = sectionRef.current;
    const textRoot = heroTextRef.current;
    if (!section || !textRoot) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const splits: SplitText[] = [];

    const ctx = gsap.context(() => {
      const splitTargets = textRoot.querySelectorAll<HTMLElement>('[data-hero-split]');
      const allChars: Element[] = [];

      splitTargets.forEach((el) => {
        const split = new SplitText(el, { type: 'words' });
        splits.push(split);
        allChars.push(...split.words);
      });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 80%',
          end: 'bottom 20%',
          toggleActions: 'play reverse play reverse',
        },
        defaults: {
          ease: 'expo.out',
        },
      });

      tl.fromTo(
        '[data-hero-rule]',
        { scaleX: 0, transformOrigin: 'left center' },
        { scaleX: 1, duration: 0.55 },
        0
      )
        .fromTo(
          '[data-hero-eyebrow]',
          { x: -14, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.55 },
          0.06
        )
        .fromTo(
          allChars,
          { y: 26, rotateX: -45, opacity: 0, transformOrigin: '50% 100%' },
          { y: 0, rotateX: 0, opacity: 1, duration: 0.65, stagger: 0.02 },
          0.12
        )
        .fromTo(
          '[data-hero-script]',
          { y: 24, rotateZ: -3, scale: 0.92, opacity: 0, filter: 'blur(4px)' },
          { y: 0, rotateZ: 0, scale: 1, opacity: 1, filter: 'blur(0px)', duration: 0.72 },
          0.32
        )
        .fromTo(
          '[data-hero-dot]',
          { scale: 0, opacity: 0, transformOrigin: 'center center' },
          { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(2.2)' },
          0.56
        )
        .fromTo(
          '[data-hero-sub]',
          { y: 18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out' },
          0.48
        )
        .fromTo(
          '[data-hero-cta]',
          { y: 16, scale: 0.96, opacity: 0 },
          { y: 0, scale: 1, opacity: 1, duration: 0.55, stagger: 0.09, ease: 'power3.out' },
          0.6
        );
    }, textRoot);

    return () => {
      splits.forEach((s) => s.revert());
      ctx.revert();
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-label="PugArch Technology Overview"
      className="relative min-h-[84vh] sm:min-h-[90vh] hero-mesh-bg border-b border-[#E8DFD5] overflow-hidden flex flex-col justify-between"
    >
      {/* Organization + SoftwareApplication JSON-LD Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD_SCHEMA) }}
      />

      {/* Right-Edge Editorial Index Marker */}
      <div
        aria-hidden="true"
        className="hidden xl:flex items-center gap-2.5 absolute right-7 top-1/2 -translate-y-1/2 z-20 pointer-events-none select-none"
      >
        <span className="text-[11px] font-mono tracking-[0.22em] text-[#8C7A6B]">01</span>
        <span className="w-5 h-[1px] bg-[#C4B2A0]" />
      </div>

      {/* Editorial Foreground Content */}
      <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 lg:pt-16 pb-12 sm:pb-16 flex-1 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-12 items-center">
          <div ref={heroTextRef} className="flex flex-col items-start text-left">
            {/* Editorial Eyebrow */}
            <div className="inline-flex items-center gap-3 max-w-full">
              <span
                data-hero-rule
                className="w-7 h-[1.5px] bg-[#641B34]/75 shrink-0 will-change-transform"
                aria-hidden="true"
              />
              <span
                data-hero-eyebrow
                className="text-[10.5px] sm:text-[11px] font-mono font-semibold tracking-[0.18em] sm:tracking-[0.22em] uppercase text-[#5B4E53] will-change-transform"
              >
                TECHNOLOGY WITH INTENTION
              </span>
            </div>

            {/* Primary H1 Headline — Minimal Editorial Sans + Burgundy Script */}
            <h1
              style={{
                fontFamily: 'var(--font-jakarta), "Plus Jakarta Sans", sans-serif',
                perspective: '600px',
              }}
              className="mt-5 sm:mt-6 font-extrabold text-4xl sm:text-6xl lg:text-[68px] text-[#1A1115] tracking-[-0.038em] leading-[1.02]"
            >
              <span className="block">
                <span data-hero-split className="block">
                  Ideas that
                </span>
              </span>
              <span className="block">
                <span className="block">
                  <span data-hero-split className="inline-block">
                    move
                  </span>{' '}
                  <span
                    data-hero-script
                    className="font-script font-bold text-[#641B34] text-[1.22em] leading-[0.85] tracking-normal inline-block pr-1 will-change-transform"
                  >
                    beyond
                  </span>
                </span>
              </span>
              <span className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
                <span className="block">
                  <span data-hero-split className="inline-block">
                    boundaries
                  </span>
                  <span data-hero-dot className="text-[#641B34] inline-block will-change-transform">
                    .
                  </span>
                </span>
              </span>
            </h1>

            {/* Answer-First Subheadline */}
            <p
              data-hero-sub
              className="mt-5 max-w-xl text-base sm:text-lg text-[#5B4E53] leading-relaxed will-change-transform"
            >
              We turn ambitious ideas into meaningful digital experiences — enterprise software,
              AI-driven platforms, and scalable infrastructure built with precision.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="mt-7 sm:mt-8 w-full sm:w-auto flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 sm:gap-3.5">
              <button
                type="button"
                data-hero-cta
                onClick={() => onNavigate('talk-to-us')}
                className="group inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#1A1115] hover:bg-[#641B34] text-white text-sm font-semibold shadow-[0_10px_24px_-6px_rgba(26,17,21,0.28)] hover:shadow-[0_14px_30px_-6px_rgba(100,27,52,0.38)] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer will-change-transform"
              >
                <span>Request a Demo</span>
                <ArrowUpRight
                  className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                data-hero-cta
                onClick={onExploreSolutions}
                className="group inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#FFFDFA]/95 backdrop-blur-xs border border-[#D9CFC5] hover:border-[#641B34] hover:bg-white text-[#1A1115] text-sm font-semibold shadow-xs hover:-translate-y-0.5 transition-all duration-200 cursor-pointer will-change-transform"
              >
                <span>Explore Platforms</span>
                <ArrowUpRight
                  className="w-4 h-4 text-[#5B4E53] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {/* Right Column: Champagne Orbital Rings & Pearl Sphere 3D Sculpture */}
          <div className="flex flex-col items-center justify-center w-full">
            <div className="relative w-full h-[310px] sm:h-[460px] lg:h-[min(62vh,560px)] xl:h-[min(66vh,620px)] flex items-center justify-center">
              {/* Warm Champagne Ambient Aura */}
              <div
                className="pointer-events-none absolute inset-0 m-auto w-[320px] sm:w-[420px] lg:w-[500px] aspect-square rounded-full opacity-75 blur-3xl"
                style={{
                  background:
                    'radial-gradient(circle at 48% 48%, rgba(214, 178, 142, 0.34), rgba(196, 155, 118, 0.16) 46%, rgba(244, 234, 222, 0.06) 72%, transparent 84%)',
                }}
                aria-hidden="true"
              />

              {/* Interactive 3D WebGL Sculpture Layer */}
              <div
                ref={canvasMountRef}
                className="relative z-10 w-full h-full cursor-grab active:cursor-grabbing"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
