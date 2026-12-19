'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { createLiveScreenTexture, LiveScreenController, LiveScreenType } from './studioScreens';

interface ServiceOfficeCanvasProps {
  scrollProgressRef: React.RefObject<number>;
  onStationArrivalChange: (stationIdx: number | null) => void;
  onWalkingStateChange: (isWalking: boolean) => void;
  jumpTarget?: { stationIdx: number; seq: number } | null;
  onReady?: () => void;
  className?: string;
}

interface PovStop {
  pStart: number;
  pEnd: number;
  pos: THREE.Vector3;
  lookAt: THREE.Vector3;
  stationIdx: number | null;
}

const POV_STOPS: PovStop[] = [
  {
    pStart: 0.0,
    pEnd: 0.07,
    pos: new THREE.Vector3(0, 1.65, 2.0),
    lookAt: new THREE.Vector3(0, 1.35, -8.0),
    stationIdx: null,
  },
  {
    pStart: 0.13,
    pEnd: 0.27,
    pos: new THREE.Vector3(-0.85, 1.62, -1.8),
    lookAt: new THREE.Vector3(-2.25, 1.22, -3.2),
    stationIdx: 0,
  },
  {
    pStart: 0.36,
    pEnd: 0.5,
    pos: new THREE.Vector3(0.85, 1.62, -7.4),
    lookAt: new THREE.Vector3(2.25, 1.22, -8.8),
    stationIdx: 1,
  },
  {
    pStart: 0.59,
    pEnd: 0.73,
    pos: new THREE.Vector3(-0.85, 1.62, -13.0),
    lookAt: new THREE.Vector3(-2.25, 1.22, -14.4),
    stationIdx: 2,
  },
  {
    pStart: 0.82,
    pEnd: 0.98,
    pos: new THREE.Vector3(0, 1.78, -17.2),
    lookAt: new THREE.Vector3(0, 1.18, -21.2),
    stationIdx: 3,
  },
];

interface StudioTextures {
  oakAlbedo: THREE.CanvasTexture;
  oakBump: THREE.CanvasTexture;
  oakRoughness: THREE.CanvasTexture;
  walnutAlbedo: THREE.CanvasTexture;
  walnutBump: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  slatOakAlbedo: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  fabricRoughness: THREE.CanvasTexture;
  hairBump: THREE.CanvasTexture;
  all: THREE.CanvasTexture[];
}

function createStudioTextures(maxAnisotropy: number): StudioTextures {
  const anisotropy = Math.min(8, Math.max(1, maxAnisotropy));

  // Deterministic pseudo-random helper for organic grain & knots
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 1. Engineered Warm Oak Plank Floor (1024x1024: Albedo + Bump + Roughness)
  const oakAlbedoCanvas = document.createElement('canvas');
  const oakBumpCanvas = document.createElement('canvas');
  const oakRoughCanvas = document.createElement('canvas');
  oakAlbedoCanvas.width = oakBumpCanvas.width = oakRoughCanvas.width = 1024;
  oakAlbedoCanvas.height = oakBumpCanvas.height = oakRoughCanvas.height = 1024;

  const aCtx = oakAlbedoCanvas.getContext('2d')!;
  const bCtx = oakBumpCanvas.getContext('2d')!;
  const rCtx = oakRoughCanvas.getContext('2d')!;

  const oakPalette = ['#C8A986', '#BFA07A', '#D1B492', '#B5946E'];
  const cols = 6;
  const rows = 14;
  const plankW = 1024 / cols;
  const plankH = 1024 / rows;

  // Base seam color
  aCtx.fillStyle = '#6E543B';
  aCtx.fillRect(0, 0, 1024, 1024);
  bCtx.fillStyle = '#282828';
  bCtx.fillRect(0, 0, 1024, 1024);
  rCtx.fillStyle = '#E0E0E0';
  rCtx.fillRect(0, 0, 1024, 1024);

  for (let c = 0; c < cols; c++) {
    const stagger = (c % 2) * (plankH * 0.5);
    for (let r = -1; r <= rows; r++) {
      const px = c * plankW;
      const py = r * plankH + stagger;
      const baseHex = oakPalette[Math.floor(rand() * oakPalette.length)];
      const roughVal = Math.floor(110 + rand() * 38); // ~0.43 - 0.58

      aCtx.save();
      bCtx.save();
      rCtx.save();

      // Leave crisp 2px micro-bevel seam
      aCtx.beginPath();
      aCtx.rect(px + 1, py + 1, plankW - 2, plankH - 2);
      aCtx.clip();

      aCtx.fillStyle = baseHex;
      aCtx.fillRect(px + 1, py + 1, plankW - 2, plankH - 2);

      bCtx.fillStyle = '#B8B8B8';
      bCtx.fillRect(px + 1, py + 1, plankW - 2, plankH - 2);

      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(px + 1, py + 1, plankW - 2, plankH - 2);

      // Organic vertical wood-grain fibers
      for (let g = 0; g < 18; g++) {
        const gx = px + 3 + rand() * (plankW - 6);
        const alpha = 0.05 + rand() * 0.08;
        aCtx.strokeStyle = rand() > 0.5 ? `rgba(92, 62, 36, ${alpha})` : `rgba(245, 226, 200, ${alpha})`;
        aCtx.lineWidth = 0.8 + rand() * 1.4;
        aCtx.beginPath();
        aCtx.moveTo(gx, py + 1);
        aCtx.bezierCurveTo(
          gx + (rand() - 0.5) * 6,
          py + plankH * 0.33,
          gx + (rand() - 0.5) * 6,
          py + plankH * 0.66,
          gx + (rand() - 0.5) * 4,
          py + plankH - 1
        );
        aCtx.stroke();

        bCtx.strokeStyle = `rgba(145, 145, 145, ${alpha * 1.6})`;
        bCtx.lineWidth = 1;
        bCtx.beginPath();
        bCtx.moveTo(gx, py + 1);
        bCtx.lineTo(gx, py + plankH - 1);
        bCtx.stroke();
      }

      // Occasional fine oak knot
      if (rand() > 0.72) {
        const kx = px + 18 + rand() * (plankW - 36);
        const ky = py + 14 + rand() * (plankH - 28);
        aCtx.fillStyle = 'rgba(102, 70, 42, 0.28)';
        aCtx.beginPath();
        aCtx.ellipse(kx, ky, 3.5, 7.5, (rand() - 0.5) * 0.25, 0, Math.PI * 2);
        aCtx.fill();
      }

      aCtx.restore();
      bCtx.restore();
      rCtx.restore();
    }
  }

  const oakAlbedo = new THREE.CanvasTexture(oakAlbedoCanvas);
  oakAlbedo.colorSpace = THREE.SRGBColorSpace;
  const oakBump = new THREE.CanvasTexture(oakBumpCanvas);
  const oakRoughness = new THREE.CanvasTexture(oakRoughCanvas);

  for (const t of [oakAlbedo, oakBump, oakRoughness]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 8);
    t.anisotropy = anisotropy;
  }

  // 2. American Walnut Tabletop Texture (1024x1024: Albedo + Bump)
  const walnutAlbedoCanvas = document.createElement('canvas');
  const walnutBumpCanvas = document.createElement('canvas');
  walnutAlbedoCanvas.width = walnutBumpCanvas.width = 1024;
  walnutAlbedoCanvas.height = walnutBumpCanvas.height = 1024;

  const waCtx = walnutAlbedoCanvas.getContext('2d')!;
  const wbCtx = walnutBumpCanvas.getContext('2d')!;

  const walnutGrad = waCtx.createLinearGradient(0, 0, 1024, 0);
  walnutGrad.addColorStop(0, '#4E3220');
  walnutGrad.addColorStop(0.35, '#5A3B26');
  walnutGrad.addColorStop(0.7, '#432A1A');
  walnutGrad.addColorStop(1, '#523522');
  waCtx.fillStyle = walnutGrad;
  waCtx.fillRect(0, 0, 1024, 1024);

  wbCtx.fillStyle = '#A0A0A0';
  wbCtx.fillRect(0, 0, 1024, 1024);

  // Rich horizontal walnut grain streaks
  for (let i = 0; i < 240; i++) {
    const y = rand() * 1024;
    const isDark = rand() > 0.35;
    const alpha = 0.06 + rand() * 0.14;
    waCtx.strokeStyle = isDark
      ? `rgba(34, 18, 10, ${alpha})`
      : `rgba(128, 86, 56, ${alpha * 0.85})`;
    waCtx.lineWidth = 1 + rand() * 3.5;
    waCtx.beginPath();
    waCtx.moveTo(0, y);
    waCtx.bezierCurveTo(
      340,
      y + (rand() - 0.5) * 18,
      680,
      y + (rand() - 0.5) * 18,
      1024,
      y + (rand() - 0.5) * 10
    );
    waCtx.stroke();

    wbCtx.strokeStyle = isDark ? 'rgba(115, 115, 115, 0.25)' : 'rgba(195, 195, 195, 0.2)';
    wbCtx.lineWidth = 1.4;
    wbCtx.beginPath();
    wbCtx.moveTo(0, y);
    wbCtx.lineTo(1024, y);
    wbCtx.stroke();
  }

  const walnutAlbedo = new THREE.CanvasTexture(walnutAlbedoCanvas);
  walnutAlbedo.colorSpace = THREE.SRGBColorSpace;
  const walnutBump = new THREE.CanvasTexture(walnutBumpCanvas);
  for (const t of [walnutAlbedo, walnutBump]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
  }

  // 3. Architectural Lime-Plaster Micro-Grain Bump (1024x1024)
  const plasterCanvas = document.createElement('canvas');
  plasterCanvas.width = 1024;
  plasterCanvas.height = 1024;
  const pCtx = plasterCanvas.getContext('2d')!;
  pCtx.fillStyle = '#909090';
  pCtx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 4500; i++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const v = Math.floor(115 + rand() * 70);
    pCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    pCtx.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 3);
  }
  const plasterBump = new THREE.CanvasTexture(plasterCanvas);
  plasterBump.wrapS = THREE.RepeatWrapping;
  plasterBump.wrapT = THREE.RepeatWrapping;
  plasterBump.repeat.set(4, 4);
  plasterBump.anisotropy = anisotropy;

  // 4. Acoustic Wood-Slat Feature Wall Texture (1024x1024: #B89670 oak slats over #18181B felt)
  const slatCanvas = document.createElement('canvas');
  slatCanvas.width = 1024;
  slatCanvas.height = 1024;
  const sCtx = slatCanvas.getContext('2d')!;
  sCtx.fillStyle = '#18181B';
  sCtx.fillRect(0, 0, 1024, 1024);

  const slatCount = 24;
  const pitch = 1024 / slatCount;
  const slatW = pitch * 0.62;
  for (let i = 0; i < slatCount; i++) {
    const sx = i * pitch + (pitch - slatW) * 0.5;
    const g = sCtx.createLinearGradient(sx, 0, sx + slatW, 0);
    g.addColorStop(0, '#A3815B');
    g.addColorStop(0.5, '#C4A27B');
    g.addColorStop(1, '#9E7C56');
    sCtx.fillStyle = g;
    sCtx.fillRect(sx, 0, slatW, 1024);
    // Subtle vertical wood grain on each slat
    sCtx.strokeStyle = 'rgba(72, 48, 26, 0.14)';
    sCtx.lineWidth = 1;
    sCtx.beginPath();
    sCtx.moveTo(sx + slatW * 0.35, 0);
    sCtx.lineTo(sx + slatW * 0.35, 1024);
    sCtx.stroke();
  }
  const slatOakAlbedo = new THREE.CanvasTexture(slatCanvas);
  slatOakAlbedo.colorSpace = THREE.SRGBColorSpace;
  slatOakAlbedo.wrapS = THREE.RepeatWrapping;
  slatOakAlbedo.wrapT = THREE.RepeatWrapping;
  slatOakAlbedo.anisotropy = anisotropy;

  // 5. Fine Cotton-Oxford & Merino-Knit Fabric Weave Bump + Roughness (512x512)
  const fabricBumpCanvas = document.createElement('canvas');
  const fabricRoughCanvas = document.createElement('canvas');
  fabricBumpCanvas.width = fabricRoughCanvas.width = 512;
  fabricBumpCanvas.height = fabricRoughCanvas.height = 512;
  const fbCtx = fabricBumpCanvas.getContext('2d')!;
  const frCtx = fabricRoughCanvas.getContext('2d')!;

  fbCtx.fillStyle = '#808080';
  fbCtx.fillRect(0, 0, 512, 512);
  frCtx.fillStyle = '#DCDCDC';
  frCtx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 4) {
    fbCtx.fillStyle = y % 8 === 0 ? 'rgba(220,220,220,0.35)' : 'rgba(60,60,60,0.35)';
    fbCtx.fillRect(0, y, 512, 2);
  }
  for (let x = 0; x < 512; x += 4) {
    fbCtx.fillStyle = x % 8 === 0 ? 'rgba(210,210,210,0.3)' : 'rgba(70,70,70,0.3)';
    fbCtx.fillRect(x, 0, 2, 512);
    frCtx.fillStyle = x % 8 === 0 ? 'rgba(205,205,205,0.25)' : 'rgba(240,240,240,0.25)';
    frCtx.fillRect(x, 0, 2, 512);
  }

  const fabricBump = new THREE.CanvasTexture(fabricBumpCanvas);
  const fabricRoughness = new THREE.CanvasTexture(fabricRoughCanvas);
  for (const t of [fabricBump, fabricRoughness]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(5, 5);
    t.anisotropy = anisotropy;
  }

  // 6. Hair Strand Micro-Bump Texture (512x512)
  const hairBumpCanvas = document.createElement('canvas');
  hairBumpCanvas.width = 512;
  hairBumpCanvas.height = 512;
  const hbCtx = hairBumpCanvas.getContext('2d')!;
  hbCtx.fillStyle = '#808080';
  hbCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 650; i++) {
    const hx = rand() * 512;
    const v = Math.floor(70 + rand() * 130);
    hbCtx.strokeStyle = `rgba(${v},${v},${v},0.45)`;
    hbCtx.lineWidth = 1 + rand() * 1.5;
    hbCtx.beginPath();
    hbCtx.moveTo(hx, 0);
    hbCtx.bezierCurveTo(
      hx + (rand() - 0.5) * 14,
      170,
      hx + (rand() - 0.5) * 14,
      340,
      hx + (rand() - 0.5) * 10,
      512
    );
    hbCtx.stroke();
  }
  const hairBump = new THREE.CanvasTexture(hairBumpCanvas);
  hairBump.wrapS = THREE.RepeatWrapping;
  hairBump.wrapT = THREE.RepeatWrapping;
  hairBump.repeat.set(3, 2);
  hairBump.anisotropy = anisotropy;

  return {
    oakAlbedo,
    oakBump,
    oakRoughness,
    walnutAlbedo,
    walnutBump,
    plasterBump,
    slatOakAlbedo,
    fabricBump,
    fabricRoughness,
    hairBump,
    all: [
      oakAlbedo,
      oakBump,
      oakRoughness,
      walnutAlbedo,
      walnutBump,
      plasterBump,
      slatOakAlbedo,
      fabricBump,
      fabricRoughness,
      hairBump,
    ],
  };
}

function createRoleBadgeTexture(label: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 128);

  // Subtle drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;

  // Pill background
  const x = 24;
  const y = 24;
  const w = 464;
  const h = 76;
  const r = 38;

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();

  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // 2px crisp accent border
  ctx.lineWidth = 3;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  // Colored status dot
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.arc(x + 38, y + h / 2, 10, 0, Math.PI * 2);
  ctx.fill();

  // Bold #0F172A label
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 32px "Plus Jakarta Sans", "Inter", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 64, y + h / 2 + 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

interface StudioPersonConfig {
  shirtColor: number;
  trouserColor: number;
  attire: 'sweater' | 'shirt' | 'blazer';
  skinColor: number;
  hairColor: number;
  hairStyle: 'side-part' | 'low-bun' | 'short-fade' | 'layered' | 'neat-crop';
  glasses?: boolean;
  isConference?: boolean;
  offset: number;
}

interface FallbackPersonHandle {
  group: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  isConference: boolean;
  offset: number;
}

interface CharacterSlot {
  parent: THREE.Group;
  position: [number, number, number];
  yaw: number;
  modelType: 'dev' | 'team';
  index: number;
  fallback: FallbackPersonHandle;
  primaryTargetLocal: [number, number, number];
  secondaryTargetsLocal: [number, number, number][];
  skipSeatForwardOffset?: boolean;
}

export function ServiceOfficeCanvas({
  scrollProgressRef,
  onStationArrivalChange,
  onWalkingStateChange,
  jumpTarget,
  onReady,
  className = '',
}: ServiceOfficeCanvasProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const arrivalCbRef = useRef(onStationArrivalChange);
  const walkingCbRef = useRef(onWalkingStateChange);
  const readyCbRef = useRef(onReady);
  const jumpHandlerRef = useRef<((stationIdx: number) => void) | null>(null);

  useEffect(() => {
    arrivalCbRef.current = onStationArrivalChange;
  }, [onStationArrivalChange]);

  useEffect(() => {
    walkingCbRef.current = onWalkingStateChange;
  }, [onWalkingStateChange]);

  useEffect(() => {
    readyCbRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    const isMobileViewport = window.innerWidth < 768;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileViewport || isCoarsePointer ? 1.25 : 1.5));
    renderer.shadowMap.enabled = !isMobileViewport;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf6f4f0);
    scene.fog = new THREE.FogExp2(0xf6f4f0, 0.024);

    const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 90);
    camera.position.copy(POV_STOPS[0].pos);
    const currentLookAt = POV_STOPS[0].lookAt.clone();
    camera.lookAt(currentLookAt);

    // ============================================================
    // LAYERED ARCHITECTURAL LIGHTING RIG (Daylight Fill + 3000K Task)
    // ============================================================
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xcab89e, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6e8, 1.35);
    keyLight.position.set(10, 18, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 65;
    keyLight.shadow.camera.left = -16;
    keyLight.shadow.camera.right = 16;
    keyLight.shadow.camera.top = 18;
    keyLight.shadow.camera.bottom = -28;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    // ============================================================
    // PROCEDURAL PBR TEXTURES & PHYSICALLY GROUNDED MATERIALS
    // ============================================================
    const textures = createStudioTextures(renderer.capabilities.getMaxAnisotropy());
    const disposables: { dispose: () => void }[] = [...textures.all];
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const liveScreens: LiveScreenController[] = [];
    const registerScreen = (screenType: LiveScreenType, stationIndex: number) => {
      const ctrl = createLiveScreenTexture(screenType, { stationIndex, maxAnisotropy });
      liveScreens.push(ctrl);
      disposables.push(ctrl.texture, ctrl.material);
      return ctrl.material;
    };

    const matFloor = new THREE.MeshStandardMaterial({
      map: textures.oakAlbedo,
      bumpMap: textures.oakBump,
      bumpScale: 0.015,
      roughnessMap: textures.oakRoughness,
      roughness: 0.44,
      metalness: 0.04,
    });

    const matWalnut = new THREE.MeshStandardMaterial({
      map: textures.walnutAlbedo,
      bumpMap: textures.walnutBump,
      bumpScale: 0.008,
      roughness: 0.34,
      metalness: 0.05,
    });

    const matPlaster = new THREE.MeshStandardMaterial({
      color: 0xf3f0ea,
      bumpMap: textures.plasterBump,
      bumpScale: 0.004,
      roughness: 0.88,
      metalness: 0.02,
    });

    const matAcousticSlat = new THREE.MeshStandardMaterial({
      map: textures.slatOakAlbedo,
      roughness: 0.62,
      metalness: 0.04,
    });

    const matBronzeInlay = new THREE.MeshStandardMaterial({
      color: 0x8c7355,
      metalness: 0.7,
      roughness: 0.3,
    });

    const matAnodizedTrim = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.78,
      roughness: 0.28,
    });

    const matBrushedChrome = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.82,
      roughness: 0.22,
    });

    const matChairFabric = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.86,
      metalness: 0.02,
    });

    const matDeskMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.9,
      metalness: 0.02,
    });

    const matLaptopSilver = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.75,
      roughness: 0.25,
    });

    const matLaptopDark = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.75,
      roughness: 0.25,
    });

    const matCeramic = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.15,
      metalness: 0.03,
    });

    const matNotebook = new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      roughness: 0.78,
      metalness: 0.02,
    });

    const matConcrete = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.85,
      metalness: 0.02,
    });

    const matPlantDeep = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.55,
      metalness: 0.02,
    });

    const matPlantDark = new THREE.MeshStandardMaterial({
      color: 0x166534,
      roughness: 0.55,
      metalness: 0.02,
    });

    const matFrostedGlass = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.34,
      roughness: 0.18,
      metalness: 0.05,
    });

    const matClearGlass = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.22,
      roughness: 0.08,
      metalness: 0.08,
    });

    const matEspressoCarpet = new THREE.MeshStandardMaterial({
      color: 0x2b211b,
      roughness: 0.92,
      metalness: 0.02,
    });

    const matOakSlatWarm = new THREE.MeshStandardMaterial({
      color: 0xb8926a,
      roughness: 0.58,
      metalness: 0.04,
    });

    const matDarkSlate = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.45,
      metalness: 0.1,
    });

    const matTrousers = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.82,
      metalness: 0.02,
    });

    const matWarmDiffuser = new THREE.MeshStandardMaterial({
      color: 0xfff3db,
      emissive: 0xffcf87,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });

    const matPendantDiffuser = new THREE.MeshStandardMaterial({
      color: 0xfff3db,
      emissive: 0xffd28e,
      emissiveIntensity: 2.4,
      roughness: 0.2,
    });

    const matBlue = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: 0x2563eb,
      emissiveIntensity: 0.3,
      roughness: 0.35,
    });

    const matCrimson = new THREE.MeshStandardMaterial({
      color: 0xbe123c,
      emissive: 0xbe123c,
      emissiveIntensity: 0.3,
      roughness: 0.35,
    });

    disposables.push(
      matFloor,
      matWalnut,
      matPlaster,
      matAcousticSlat,
      matBronzeInlay,
      matAnodizedTrim,
      matBrushedChrome,
      matChairFabric,
      matDeskMat,
      matLaptopSilver,
      matLaptopDark,
      matCeramic,
      matNotebook,
      matConcrete,
      matPlantDeep,
      matPlantDark,
      matFrostedGlass,
      matClearGlass,
      matEspressoCarpet,
      matOakSlatWarm,
      matDarkSlate,
      matTrousers,
      matWarmDiffuser,
      matPendantDiffuser,
      matBlue,
      matCrimson
    );

    const makeBox = (w: number, h: number, d: number, mat: THREE.Material) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      disposables.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };

    // Helper: Walnut desk with dark-anodized aluminum chamfered trim, acoustic modesty divider & props
    const buildWalnutDesk = (
      parent: THREE.Group,
      width: number,
      depth: number,
      withProps = true,
      corridorDividerSide?: 'left' | 'right'
    ) => {
      const top = makeBox(width, 0.06, depth, matWalnut);
      top.position.set(0, 0.76, 0);
      parent.add(top);

      // Chamfered dark-anodized aluminum perimeter trim
      const trimH = 0.045;
      const trimF = makeBox(width + 0.02, trimH, 0.02, matAnodizedTrim);
      trimF.position.set(0, 0.75, depth / 2 + 0.005);
      parent.add(trimF);

      const trimB = makeBox(width + 0.02, trimH, 0.02, matAnodizedTrim);
      trimB.position.set(0, 0.75, -depth / 2 - 0.005);
      parent.add(trimB);

      const trimL = makeBox(0.02, trimH, depth, matAnodizedTrim);
      trimL.position.set(-width / 2 - 0.005, 0.75, 0);
      parent.add(trimL);

      const trimR = makeBox(0.02, trimH, depth, matAnodizedTrim);
      trimR.position.set(width / 2 + 0.005, 0.75, 0);
      parent.add(trimR);

      // Slim chamfered charcoal acoustic desk privacy divider along corridor-facing edge
      if (corridorDividerSide) {
        const divX = corridorDividerSide === 'right' ? width / 2 - 0.02 : -width / 2 + 0.02;
        const divider = makeBox(0.04, 0.36, depth - 0.08, matChairFabric);
        divider.position.set(divX, 0.79 + 0.18, 0);
        parent.add(divider);

        const divCap = makeBox(0.05, 0.02, depth - 0.07, matAnodizedTrim);
        divCap.position.set(divX, 0.79 + 0.365, 0);
        parent.add(divCap);
      }

      // Brushed-steel legs
      for (const [lx, lz] of [
        [-width / 2 + 0.1, -depth / 2 + 0.08],
        [width / 2 - 0.1, -depth / 2 + 0.08],
        [-width / 2 + 0.1, depth / 2 - 0.08],
        [width / 2 - 0.1, depth / 2 - 0.08],
      ]) {
        const leg = makeBox(0.055, 0.74, 0.055, matAnodizedTrim);
        leg.position.set(lx, 0.37, lz);
        parent.add(leg);
      }

      if (withProps) {
        // Matte desk mat
        const mat = makeBox(0.84, 0.008, 0.38, matDeskMat);
        mat.position.set(0, 0.794, 0.16);
        mat.castShadow = false;
        parent.add(mat);

        // White ceramic coffee mug
        const mugGeo = new THREE.CylinderGeometry(0.036, 0.032, 0.085, 16);
        disposables.push(mugGeo);
        const mug = new THREE.Mesh(mugGeo, matCeramic);
        mug.position.set(0.62, 0.832, 0.2);
        mug.castShadow = true;
        parent.add(mug);

        // Spiral notebook
        const nb = makeBox(0.18, 0.016, 0.24, matNotebook);
        nb.position.set(-0.64, 0.798, 0.18);
        nb.rotation.y = 0.12;
        parent.add(nb);
      }
    };

    // Helper: Sleek open working laptop (112° hinge) + wireless mouse on desk mat
    const createOpenLaptop = (
      parent: THREE.Group,
      x: number,
      z: number,
      screenType: LiveScreenType,
      stationIndex: number
    ) => {
      const lapGroup = new THREE.Group();
      lapGroup.position.set(x, 0.798, z);

      // Brushed-aluminum base chassis (#94A3B8)
      const base = makeBox(0.38, 0.014, 0.25, matLaptopSilver);
      base.position.set(0, 0.007, 0);
      lapGroup.add(base);

      // Backlit dark-slate chiclet keyboard deck (#1E293B)
      const kbDeck = makeBox(0.32, 0.004, 0.11, matDeskMat);
      kbDeck.position.set(0, 0.015, -0.025);
      lapGroup.add(kbDeck);

      // Subtle glass trackpad
      const trackpad = makeBox(0.11, 0.003, 0.068, matLaptopDark);
      trackpad.position.set(0, 0.015, 0.074);
      lapGroup.add(trackpad);

      // 112° open lid pivot at back edge of base (rotation.x = -0.384 rad = 22° past vertical)
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.012, -0.12);
      lidPivot.rotation.x = -0.384;
      lapGroup.add(lidPivot);

      // Brushed-aluminum lid shell + slim #0F172A bezel
      const lidShell = makeBox(0.38, 0.24, 0.008, matLaptopSilver);
      lidShell.position.set(0, 0.12, -0.004);
      lidPivot.add(lidShell);

      const bezel = makeBox(0.37, 0.23, 0.006, matDarkSlate);
      bezel.position.set(0, 0.12, 0.002);
      lidPivot.add(bezel);

      const laptopMat = registerScreen(screenType, stationIndex);
      laptopMat.emissiveIntensity = 0.9;
      const scrGeo = new THREE.PlaneGeometry(0.345, 0.205);
      disposables.push(scrGeo);
      const scr = new THREE.Mesh(scrGeo, laptopMat);
      scr.position.set(0, 0.12, 0.006);
      lidPivot.add(scr);

      // Wireless ergonomic mouse (#1E293B) right beside the laptop on the desk mat
      const mouseBody = makeBox(0.056, 0.026, 0.092, matDeskMat);
      mouseBody.position.set(0.28, 0.013, 0.03);
      lapGroup.add(mouseBody);

      const mouseWheel = makeBox(0.008, 0.008, 0.02, matAnodizedTrim);
      mouseWheel.position.set(0.28, 0.026, 0.004);
      lapGroup.add(mouseWheel);

      parent.add(lapGroup);
    };

    // Helper: Cantilevered matte-black architectural desk lamp + 3000K SpotLight
    const stationSpotLights: THREE.SpotLight[] = [];
    const buildDeskTaskLamp = (
      parent: THREE.Group,
      lx: number,
      lz: number,
      aimX = 0,
      aimZ = 0.12
    ) => {
      const base = makeBox(0.14, 0.02, 0.14, matAnodizedTrim);
      base.position.set(lx, 0.8, lz);
      parent.add(base);

      const post = makeBox(0.024, 0.44, 0.024, matAnodizedTrim);
      post.position.set(lx, 1.02, lz);
      parent.add(post);

      const arm = makeBox(0.34, 0.022, 0.035, matAnodizedTrim);
      arm.position.set(lx - Math.sign(lx || 1) * 0.15, 1.24, lz + 0.04);
      parent.add(arm);

      const diffuser = makeBox(0.28, 0.01, 0.026, matWarmDiffuser);
      diffuser.position.set(lx - Math.sign(lx || 1) * 0.16, 1.225, lz + 0.04);
      diffuser.castShadow = false;
      parent.add(diffuser);

      // Local SpotLight omitted to keep active real-time lights <= 2 (avoids shader compile stalls)
    };

    // ============================================================
    // ERGONOMIC STUDIO CHAIRS & IMMEDIATE SEATED DEVELOPER FALLBACK
    // ============================================================
    const characterSlots: CharacterSlot[] = [];
    const fallbackPeople: FallbackPersonHandle[] = [];

    const matCollarLight = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.82,
      metalness: 0.02,
    });
    const matShoeDark = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.45,
      metalness: 0.06,
    });
    const matSoleLight = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.78,
    });
    const matGlassesFrame = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.3,
      metalness: 0.75,
    });
    const matGlassesLens = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.24,
      roughness: 0.08,
      metalness: 0.05,
    });
    disposables.push(
      matCollarLight,
      matShoeDark,
      matSoleLight,
      matGlassesFrame,
      matGlassesLens
    );

    const createErgonomicChair = (
      parent: THREE.Group,
      position: [number, number, number],
      yaw: number
    ) => {
      const chairGroup = new THREE.Group();
      chairGroup.position.set(...position);
      chairGroup.rotation.y = yaw;

      const chairSeat = makeBox(0.48, 0.065, 0.46, matChairFabric);
      chairSeat.position.set(0, 0.48, 0);
      chairGroup.add(chairSeat);

      const chairBack = makeBox(0.44, 0.52, 0.055, matChairFabric);
      chairBack.position.set(0, 0.75, -0.22);
      chairBack.rotation.x = -0.06;
      chairGroup.add(chairBack);

      const chairStemGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.42, 12);
      disposables.push(chairStemGeo);
      const chairStem = new THREE.Mesh(chairStemGeo, matBrushedChrome);
      chairStem.position.set(0, 0.22, 0);
      chairStem.castShadow = true;
      chairGroup.add(chairStem);

      for (let arm = 0; arm < 5; arm++) {
        const angle = (arm / 5) * Math.PI * 2;
        const spoke = makeBox(0.03, 0.026, 0.24, matBrushedChrome);
        spoke.position.set(Math.sin(angle) * 0.12, 0.025, Math.cos(angle) * 0.12);
        spoke.rotation.y = angle;
        chairGroup.add(spoke);
      }

      parent.add(chairGroup);
    };

    const createSeatedStudioPerson = (
      config: StudioPersonConfig,
      position: [number, number, number],
      yaw: number
    ): FallbackPersonHandle => {
      const group = new THREE.Group();
      group.position.set(...position);
      group.rotation.y = yaw;

      const shirtMat = new THREE.MeshStandardMaterial({
        color: config.shirtColor,
        bumpMap: textures.fabricBump,
        bumpScale: 0.005,
        roughnessMap: textures.fabricRoughness,
        roughness: 0.85,
        metalness: 0.02,
      });
      const trouserMat = new THREE.MeshStandardMaterial({
        color: config.trouserColor,
        bumpMap: textures.fabricBump,
        bumpScale: 0.004,
        roughnessMap: textures.fabricRoughness,
        roughness: 0.84,
        metalness: 0.02,
      });
      const skinMat = new THREE.MeshStandardMaterial({
        color: config.skinColor,
        roughness: 0.56,
        metalness: 0.0,
      });
      const hairMat = new THREE.MeshStandardMaterial({
        color: config.hairColor,
        bumpMap: textures.hairBump,
        bumpScale: 0.006,
        roughness: 0.7,
        metalness: 0.04,
      });
      disposables.push(shirtMat, trouserMat, skinMat, hairMat);

      // Seated Legs: hips at y=0.46, knees 90°, feet planted at y=0
      for (const side of [-0.105, 0.105]) {
        const thighCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side, 0.5, -0.02),
          new THREE.Vector3(side, 0.495, 0.16),
          new THREE.Vector3(side, 0.48, 0.32),
        ]);
        const thighGeo = new THREE.TubeGeometry(thighCurve, 8, 0.064, 10, false);
        disposables.push(thighGeo);
        const thigh = new THREE.Mesh(thighGeo, trouserMat);
        thigh.castShadow = true;
        group.add(thigh);

        const calfCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side, 0.48, 0.32),
          new THREE.Vector3(side, 0.27, 0.335),
          new THREE.Vector3(side, 0.08, 0.34),
        ]);
        const calfGeo = new THREE.TubeGeometry(calfCurve, 8, 0.052, 10, false);
        disposables.push(calfGeo);
        const calf = new THREE.Mesh(calfGeo, trouserMat);
        calf.castShadow = true;
        group.add(calf);

        const sole = makeBox(0.094, 0.02, 0.2, matSoleLight);
        sole.position.set(side, 0.01, 0.385);
        group.add(sole);

        const shoe = makeBox(0.09, 0.046, 0.17, matShoeDark);
        shoe.position.set(side, 0.042, 0.38);
        group.add(shoe);
      }

      // Sculpted Tapered Torso (y=0.50 -> 0.94)
      const torsoGroup = new THREE.Group();
      torsoGroup.position.set(0, 0.5, -0.02);
      group.add(torsoGroup);

      const torsoPts = [
        new THREE.Vector2(0.01, 0.0),
        new THREE.Vector2(0.14, 0.02),
        new THREE.Vector2(0.132, 0.12),
        new THREE.Vector2(0.152, 0.25),
        new THREE.Vector2(0.164, 0.36),
        new THREE.Vector2(0.12, 0.42),
        new THREE.Vector2(0.058, 0.445),
      ];
      const torsoGeo = new THREE.LatheGeometry(torsoPts, 18);
      const tPos = torsoGeo.attributes.position;
      for (let i = 0; i < tPos.count; i++) {
        tPos.setXYZ(i, tPos.getX(i) * 1.1, tPos.getY(i), tPos.getZ(i) * 0.68);
      }
      torsoGeo.computeVertexNormals();
      disposables.push(torsoGeo);

      const torsoMesh = new THREE.Mesh(torsoGeo, shirtMat);
      torsoMesh.castShadow = true;
      torsoMesh.receiveShadow = true;
      torsoGroup.add(torsoMesh);

      // Collar / Blazer Lapel detail
      const collarMat = config.attire === 'sweater' ? matCollarLight : shirtMat;
      const collarGeo = new THREE.TorusGeometry(0.066, 0.015, 8, 16, Math.PI * 1.6);
      disposables.push(collarGeo);
      const collar = new THREE.Mesh(collarGeo, collarMat);
      collar.position.set(0, 0.435, 0.01);
      collar.rotation.x = Math.PI / 2 + 0.18;
      collar.rotation.z = Math.PI * 0.7;
      torsoGroup.add(collar);

      if (config.attire === 'blazer') {
        for (const side of [-1, 1]) {
          const lapel = makeBox(0.04, 0.2, 0.015, shirtMat);
          lapel.position.set(side * 0.052, 0.33, 0.11);
          lapel.rotation.z = side * 0.22;
          torsoGroup.add(lapel);
        }
      }

      // Neck & Head Group (total seated height ~1.28 units)
      const neckGeo = new THREE.CylinderGeometry(0.046, 0.058, 0.1, 12);
      disposables.push(neckGeo);
      const neck = new THREE.Mesh(neckGeo, skinMat);
      neck.position.set(0, 0.47, 0.01);
      neck.castShadow = true;
      torsoGroup.add(neck);

      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.61, 0.02);
      torsoGroup.add(headGroup);

      const headGeo = new THREE.SphereGeometry(0.112, 22, 18);
      const hPos = headGeo.attributes.position;
      for (let i = 0; i < hPos.count; i++) {
        let vx = hPos.getX(i);
        const vy = hPos.getY(i) * 1.12;
        let vz = hPos.getZ(i);
        if (vy < 0) {
          const j = Math.min(1, -vy / 0.125);
          vx *= 1 - j * 0.34;
          vz *= 1 - j * 0.16;
        }
        hPos.setXYZ(i, vx, vy, vz);
      }
      headGeo.computeVertexNormals();
      disposables.push(headGeo);

      const headMesh = new THREE.Mesh(headGeo, skinMat);
      headMesh.castShadow = true;
      headGroup.add(headMesh);

      // Sculpted Hair Silhouette
      const crownGeo = new THREE.SphereGeometry(0.118, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
      disposables.push(crownGeo);
      const crown = new THREE.Mesh(crownGeo, hairMat);
      crown.scale.set(1.02, 1.06, 1.04);
      crown.position.set(0, 0.016, -0.012);
      crown.rotation.x = -0.22;
      crown.castShadow = true;
      headGroup.add(crown);

      if (config.hairStyle === 'low-bun') {
        const bunGeo = new THREE.SphereGeometry(0.046, 12, 10);
        disposables.push(bunGeo);
        const bun = new THREE.Mesh(bunGeo, hairMat);
        bun.position.set(0, -0.01, -0.122);
        headGroup.add(bun);
      } else if (config.hairStyle === 'layered') {
        for (const side of [-1, 1]) {
          const lock = makeBox(0.034, 0.17, 0.085, hairMat);
          lock.position.set(side * 0.102, -0.03, -0.02);
          headGroup.add(lock);
        }
      } else if (config.hairStyle === 'side-part') {
        const sweepGeo = new THREE.SphereGeometry(0.075, 14, 10);
        disposables.push(sweepGeo);
        const sweep = new THREE.Mesh(sweepGeo, hairMat);
        sweep.scale.set(1.25, 0.5, 0.85);
        sweep.position.set(0.024, 0.085, 0.035);
        headGroup.add(sweep);
      }

      if (config.glasses) {
        for (const side of [-1, 1]) {
          const rimGeo = new THREE.TorusGeometry(0.019, 0.0025, 8, 16);
          disposables.push(rimGeo);
          const rim = new THREE.Mesh(rimGeo, matGlassesFrame);
          rim.position.set(side * 0.036, 0.012, 0.112);
          headGroup.add(rim);

          const lensGeo = new THREE.CircleGeometry(0.017, 14);
          disposables.push(lensGeo);
          const lens = new THREE.Mesh(lensGeo, matGlassesLens);
          lens.position.set(side * 0.036, 0.012, 0.112);
          headGroup.add(lens);
        }
        const bridge = makeBox(0.022, 0.003, 0.003, matGlassesFrame);
        bridge.position.set(0, 0.014, 0.112);
        headGroup.add(bridge);
      }

      // Articulated Shoulders, Elbows, Forearms & Hands aligned above desk level (y >= 0.76)
      const makeArm = (sideSign: number) => {
        const armGroup = new THREE.Group();
        armGroup.position.set(sideSign * 0.195, 0.38, 0.0);

        const upperCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(sideSign * 0.015, -0.06, 0.04),
          new THREE.Vector3(sideSign * 0.01, -0.1, 0.09),
        ]);
        const upperGeo = new THREE.TubeGeometry(upperCurve, 6, 0.044, 8, false);
        disposables.push(upperGeo);
        const upper = new THREE.Mesh(upperGeo, shirtMat);
        upper.castShadow = true;
        armGroup.add(upper);

        const foreCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sideSign * 0.01, -0.1, 0.09),
          new THREE.Vector3(-sideSign * 0.015, -0.085, 0.22),
          new THREE.Vector3(-sideSign * 0.04, -0.07, 0.34),
        ]);
        const foreGeo = new THREE.TubeGeometry(foreCurve, 6, 0.033, 8, false);
        disposables.push(foreGeo);
        const fore = new THREE.Mesh(foreGeo, skinMat);
        fore.castShadow = true;
        armGroup.add(fore);

        const hand = makeBox(0.058, 0.02, 0.075, skinMat);
        hand.position.set(-sideSign * 0.04, -0.07, 0.375);
        armGroup.add(hand);

        torsoGroup.add(armGroup);
        return armGroup;
      };

      const leftArm = makeArm(-1);
      const rightArm = makeArm(1);

      const handle: FallbackPersonHandle = {
        group,
        torsoGroup,
        headGroup,
        leftArm,
        rightArm,
        isConference: Boolean(config.isConference),
        offset: config.offset,
      };
      fallbackPeople.push(handle);
      return handle;
    };

    // ============================================================
    // 1. COMPACTED STUDIO ARCHITECTURE & ENGINEERED OAK FLOORPLATE (z: +3.2 -> -25.0)
    // ============================================================
    const floor = makeBox(12.0, 0.2, 28.2, matFloor);
    floor.position.set(0, -0.1, -10.9);
    floor.castShadow = false;
    scene.add(floor);

    // Central dark-espresso carpet runner (width: 1.65) guiding the main walkway
    const walkwayInlay = makeBox(1.65, 0.008, 28.2, matEspressoCarpet);
    walkwayInlay.position.set(0, 0.004, -10.9);
    walkwayInlay.castShadow = false;
    scene.add(walkwayInlay);

    // Subtle brushed-bronze & dark-anodized edge trims framing the espresso runner
    for (const bx of [-0.845, 0.845]) {
      const runner = makeBox(0.04, 0.01, 28.2, matBronzeInlay);
      runner.position.set(bx, 0.005, -10.9);
      runner.castShadow = false;
      scene.add(runner);
    }

    // Lime-plaster perimeter walls, dark charcoal baseboards, acoustic wood slats & frosted glass
    const wallSpans: [number, number][] = [
      [-0.4, 5.6],
      [-6.0, 5.6],
      [-11.6, 6.0],
      [-17.6, 7.2],
    ];
    for (const zCol of [-0.4, -6.0, -11.6, -17.6, -24.8]) {
      for (const xCol of [-5.2, 5.2]) {
        const col = makeBox(0.36, 3.4, 0.36, matPlaster);
        col.position.set(xCol, 1.7, zCol);
        scene.add(col);

        const baseBoard = makeBox(0.38, 0.14, 0.38, matAnodizedTrim);
        baseBoard.position.set(xCol, 0.07, zCol);
        scene.add(baseBoard);
      }
    }
    for (const [zStart, spanLen] of wallSpans) {
      const zMid = zStart - spanLen / 2;
      for (const xWall of [-5.2, 5.2]) {
        const glassWall = makeBox(0.04, 2.4, spanLen - 0.36, matFrostedGlass);
        glassWall.position.set(xWall, 1.28, zMid);
        glassWall.castShadow = false;
        scene.add(glassWall);

        const bottomRail = makeBox(0.08, 0.14, spanLen - 0.36, matAnodizedTrim);
        bottomRail.position.set(xWall, 0.07, zMid);
        scene.add(bottomRail);

        const topRail = makeBox(0.08, 0.07, spanLen - 0.36, matAnodizedTrim);
        topRail.position.set(xWall, 2.51, zMid);
        scene.add(topRail);
      }
    }

    // Acoustic Wood-Slat Feature Bays on side walls behind workstations
    for (const [sx, sz] of [
      [-5.02, -3.2],
      [5.02, -8.8],
      [-5.02, -14.4],
    ]) {
      const slatBay = makeBox(0.06, 2.6, 3.8, matAcousticSlat);
      slatBay.position.set(sx, 1.44, sz);
      scene.add(slatBay);
    }

    // ============================================================
    // 1A. MODERN ARCHITECTURAL OFFICE PARTITIONS & GLASS PORTAL
    // ============================================================
    const createOfficePartition = (options: {
      x: number;
      z: number;
      width: number;
      height: number;
      depth: number;
      side: 'left' | 'right';
    }) => {
      const { x, z, width, height, depth, side } = options;
      const group = new THREE.Group();
      group.position.set(x, 0, z);

      const baseH = 0.78;
      const glassH = Math.max(0.2, height - baseH - 0.05);

      // Lower acoustic-felt & walnut modesty base (y: 0 -> 0.78)
      const feltBase = makeBox(width, baseH - 0.06, depth, matChairFabric);
      feltBase.position.set(0, baseH / 2 + 0.03, 0);
      group.add(feltBase);

      const walnutTrim = makeBox(width + 0.01, 0.05, depth + 0.012, matWalnut);
      walnutTrim.position.set(0, baseH, 0);
      group.add(walnutTrim);

      // Warm oak vertical slat accent band on outer/wall half
      const slatBandW = 0.56;
      const slatSign = side === 'left' ? -1 : 1;
      const slatBandX = slatSign * (width / 2 - slatBandW / 2 - 0.14);
      for (let s = 0; s < 5; s++) {
        const slat = makeBox(0.05, baseH - 0.14, depth + 0.02, matOakSlatWarm);
        slat.position.set(slatBandX - slatBandW / 2 + 0.07 + s * 0.105, baseH / 2, 0);
        group.add(slat);
      }

      // Upper frosted-glass privacy screen (y: 0.78 -> 1.48)
      const glassScreen = makeBox(width - 0.06, glassH, 0.024, matFrostedGlass);
      glassScreen.position.set(0, baseH + glassH / 2 + 0.025, 0);
      glassScreen.castShadow = false;
      group.add(glassScreen);

      // Matte-black powder-coated aluminum perimeter frame & top rail
      const bottomFoot = makeBox(width + 0.02, 0.05, depth + 0.02, matAnodizedTrim);
      bottomFoot.position.set(0, 0.025, 0);
      group.add(bottomFoot);

      const topRail = makeBox(width + 0.02, 0.045, depth, matAnodizedTrim);
      topRail.position.set(0, height - 0.0225, 0);
      group.add(topRail);

      for (const postX of [-width / 2 + 0.02, width / 2 - 0.02]) {
        const post = makeBox(0.045, height, depth + 0.01, matAnodizedTrim);
        post.position.set(postX, height / 2, 0);
        group.add(post);
      }

      scene.add(group);
    };

    // Inter-desk pod partitions (z = -6.0 and z = -11.6, leaving x: -1.25 -> +1.25 walkway open)
    for (const zPart of [-6.0, -11.6]) {
      createOfficePartition({
        x: -2.425,
        z: zPart,
        width: 2.35,
        height: 1.48,
        depth: 0.08,
        side: 'left',
      });
      createOfficePartition({
        x: 2.425,
        z: zPart,
        width: 2.35,
        height: 1.48,
        depth: 0.08,
        side: 'right',
      });
    }

    // Floor-to-ceiling (height: 3.85) matte-black mullioned clear glass partition wall at z = -17.6
    // Leaves a 2.3-unit central open portal (x = -1.15 to +1.15)
    const portalWallZ = -17.6;
    const portalHeight = 3.85;
    for (const side of [-1, 1]) {
      // Side spans from |x| = 1.15 to |x| = 5.02 (width = 3.87, center = side * 3.085)
      const panelWidth = 3.87;
      const panelX = side * 3.085;

      const clearGlass = makeBox(panelWidth, portalHeight - 0.14, 0.03, matClearGlass);
      clearGlass.position.set(panelX, portalHeight / 2, portalWallZ);
      clearGlass.castShadow = false;
      scene.add(clearGlass);

      const baseChannel = makeBox(panelWidth + 0.04, 0.08, 0.08, matAnodizedTrim);
      baseChannel.position.set(panelX, 0.04, portalWallZ);
      scene.add(baseChannel);

      const headChannel = makeBox(panelWidth + 0.04, 0.08, 0.08, matAnodizedTrim);
      headChannel.position.set(panelX, portalHeight - 0.04, portalWallZ);
      scene.add(headChannel);

      // Vertical matte-black mullions (portal jamb + mid mullion + wall jamb)
      for (const mx of [side * 1.15, side * 3.08, side * 5.0]) {
        const mullion = makeBox(0.06, portalHeight, 0.08, matAnodizedTrim);
        mullion.position.set(mx, portalHeight / 2, portalWallZ);
        scene.add(mullion);
      }

      // Horizontal transom mullion at door header height (y = 2.65)
      const transom = makeBox(panelWidth, 0.05, 0.07, matAnodizedTrim);
      transom.position.set(panelX, 2.65, portalWallZ);
      scene.add(transom);
    }
    // Portal header beam spanning across the 2.3m opening
    const portalHeader = makeBox(2.36, 0.1, 0.09, matAnodizedTrim);
    portalHeader.position.set(0, portalHeight - 0.05, portalWallZ);
    scene.add(portalHeader);

    // ============================================================
    // 1B. ARCHITECTURAL COFFERED CEILING, SOFFITS & ACOUSTIC CANOPY
    // ============================================================
    const matCeilingPlaster = new THREE.MeshStandardMaterial({
      color: 0xf5f3ee,
      roughness: 0.9,
      metalness: 0.0,
    });
    const matBeamPlaster = new THREE.MeshStandardMaterial({
      color: 0xeae6df,
      roughness: 0.88,
      metalness: 0.0,
    });
    const matCoveStrip = new THREE.MeshStandardMaterial({
      color: 0xfff5e0,
      emissive: 0xffd599,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    const matTrackRail = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      metalness: 0.72,
      roughness: 0.32,
    });
    const matBrushedBrass = new THREE.MeshStandardMaterial({
      color: 0xb08d57,
      metalness: 0.82,
      roughness: 0.24,
    });
    const matSpotBaffle = new THREE.MeshStandardMaterial({
      color: 0xc59b5f,
      metalness: 0.78,
      roughness: 0.26,
    });
    const matSpotLens = new THREE.MeshStandardMaterial({
      color: 0xfff5e0,
      emissive: 0xffd28e,
      emissiveIntensity: 2.6,
      roughness: 0.2,
    });
    const matFanLedCap = new THREE.MeshStandardMaterial({
      color: 0xfff5e0,
      emissive: 0xffdca8,
      emissiveIntensity: 1.1,
      roughness: 0.25,
    });
    disposables.push(
      matCeilingPlaster,
      matBeamPlaster,
      matCoveStrip,
      matTrackRail,
      matBrushedBrass,
      matSpotBaffle,
      matSpotLens,
      matFanLedCap
    );

    // Main full-span matte architectural plaster ceiling (underside at y = 3.95)
    const ceilingSlab = makeBox(11.2, 0.14, 28.4, matCeilingPlaster);
    ceilingSlab.position.set(0, 4.02, -10.9);
    ceilingSlab.castShadow = false;
    scene.add(ceilingSlab);

    // Exposed architectural cross-beams dividing the studio into 4 structural bays
    for (const zBeam of [-6.0, -11.6, -17.6]) {
      const beam = makeBox(10.8, 0.24, 0.32, matBeamPlaster);
      beam.position.set(0, 3.83, zBeam);
      beam.castShadow = false;
      scene.add(beam);
    }

    // Dropped perimeter ceiling soffit bulkheads + 3000K warm-white indirect cove light strips
    for (const side of [-1, 1]) {
      const soffit = makeBox(0.65, 0.28, 28.2, matBeamPlaster);
      soffit.position.set(side * 4.9, 3.68, -10.9);
      soffit.castShadow = false;
      scene.add(soffit);

      const coveStrip = makeBox(0.05, 0.035, 27.8, matCoveStrip);
      coveStrip.position.set(side * 4.56, 3.79, -10.9);
      coveStrip.castShadow = false;
      scene.add(coveStrip);
    }

    // Floating Acoustic Wood-Slat Ceiling Canopy over Station 04 GD Zone
    const gdCeilingCanopy = makeBox(4.4, 0.08, 3.4, matAcousticSlat);
    gdCeilingCanopy.position.set(0, 3.78, -21.2);
    gdCeilingCanopy.castShadow = false;
    scene.add(gdCeilingCanopy);

    // ============================================================
    // 1C. DESIGNER 3-BLADE ARCHITECTURAL CEILING FANS (y = 3.52)
    // ============================================================
    const fanRotors: THREE.Group[] = [];
    const createArchitecturalCeilingFan = (
      x: number,
      y: number,
      z: number,
      initialAngle: number
    ) => {
      const fanGroup = new THREE.Group();
      fanGroup.position.set(x, y, z);

      // Matte-black ceiling canopy + downrod (y = 3.92 down to y = 3.52)
      const canopyGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.05, 16);
      disposables.push(canopyGeo);
      const canopy = new THREE.Mesh(canopyGeo, matAnodizedTrim);
      canopy.position.y = 0.0;
      fanGroup.add(canopy);

      const rodGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.36, 12);
      disposables.push(rodGeo);
      const rod = new THREE.Mesh(rodGeo, matAnodizedTrim);
      rod.position.y = -0.2;
      fanGroup.add(rod);

      // Rotor assembly at y = 3.52 (local y = -0.40)
      const rotor = new THREE.Group();
      rotor.position.y = -0.4;
      rotor.rotation.y = initialAngle;
      fanGroup.add(rotor);

      // Motor housing + brushed-brass accent ring + warm-white LED cap
      const hubGeo = new THREE.CylinderGeometry(0.14, 0.12, 0.09, 20);
      disposables.push(hubGeo);
      const hub = new THREE.Mesh(hubGeo, matAnodizedTrim);
      rotor.add(hub);

      const brassRingGeo = new THREE.TorusGeometry(0.13, 0.012, 8, 24);
      disposables.push(brassRingGeo);
      const brassRing = new THREE.Mesh(brassRingGeo, matBrushedBrass);
      brassRing.rotation.x = Math.PI / 2;
      brassRing.position.y = -0.025;
      rotor.add(brassRing);

      const ledCapGeo = new THREE.CylinderGeometry(0.075, 0.065, 0.02, 16);
      disposables.push(ledCapGeo);
      const ledCap = new THREE.Mesh(ledCapGeo, matFanLedCap);
      ledCap.position.y = -0.05;
      rotor.add(ledCap);

      // 3 Aerodynamic Sculpted Satin-Walnut Blades (radius = 0.92, 4° pitch)
      const bladePitch = THREE.MathUtils.degToRad(4);
      for (let b = 0; b < 3; b++) {
        const arm = new THREE.Group();
        arm.rotation.y = (b / 3) * Math.PI * 2;

        const blade = makeBox(0.8, 0.016, 0.14, matWalnut);
        blade.position.set(0.52, 0, 0);
        blade.rotation.x = bladePitch;
        blade.castShadow = false;
        arm.add(blade);

        const tipGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.016, 12);
        disposables.push(tipGeo);
        const tip = new THREE.Mesh(tipGeo, matWalnut);
        tip.position.set(0.9, 0, 0);
        tip.rotation.x = bladePitch;
        arm.add(tip);

        rotor.add(arm);
      }

      scene.add(fanGroup);
      fanRotors.push(rotor);
    };

    createArchitecturalCeilingFan(0, 3.92, -4.5, 0.0);
    createArchitecturalCeilingFan(0, 3.92, -13.0, 1.1);
    createArchitecturalCeilingFan(0, 3.92, -21.0, 2.3);

    // ============================================================
    // 1D. 3000K ARCHITECTURAL TRACK RAILS & FOCUS SPOTLIGHTS
    // ============================================================
    for (const rx of [-2.2, 2.2]) {
      const rail = makeBox(0.06, 0.045, 23.0, matTrackRail);
      rail.position.set(rx, 3.84, -12.5);
      rail.castShadow = false;
      scene.add(rail);
    }

    const trackConeMaterials: THREE.MeshBasicMaterial[][] = [[], [], [], []];
    const trackFocusLights: THREE.SpotLight[] = [];

    const createTrackSpotlight = (
      railPos: [number, number, number],
      targetPos: [number, number, number],
      stationIndex: number
    ) => {
      const fixture = new THREE.Group();
      fixture.position.set(...railPos);

      // Stem connecting rail to spotlight can
      const stem = makeBox(0.02, 0.08, 0.02, matTrackRail);
      stem.position.y = -0.04;
      stem.castShadow = false;
      fixture.add(stem);

      // Aimed can pivot
      const canPivot = new THREE.Group();
      canPivot.position.y = -0.09;
      fixture.add(canPivot);

      const canGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.18, 16);
      canGeo.rotateX(Math.PI / 2);
      disposables.push(canGeo);
      const can = new THREE.Mesh(canGeo, matAnodizedTrim);
      canPivot.add(can);

      const baffleGeo = new THREE.TorusGeometry(0.048, 0.008, 8, 18);
      disposables.push(baffleGeo);
      const baffle = new THREE.Mesh(baffleGeo, matSpotBaffle);
      baffle.position.z = 0.09;
      canPivot.add(baffle);

      const lensGeo = new THREE.CircleGeometry(0.046, 16);
      disposables.push(lensGeo);
      const lens = new THREE.Mesh(lensGeo, matSpotLens);
      lens.position.z = 0.091;
      canPivot.add(lens);

      // Subtle volumetric 3000K light cone (open-ended ConeGeometry, additive blending)
      const coneLen = 2.85;
      const coneGeo = new THREE.ConeGeometry(0.72, coneLen, 20, 1, true);
      coneGeo.translate(0, -coneLen / 2, 0);
      coneGeo.rotateX(-Math.PI / 2);
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xffe4b5,
        transparent: true,
        opacity: 0.015,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      disposables.push(coneGeo, coneMat);
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.z = 0.095;
      canPivot.add(cone);
      trackConeMaterials[stationIndex].push(coneMat);

      canPivot.lookAt(new THREE.Vector3(...targetPos));
      scene.add(fixture);
    };

    // 2 focus spots aimed onto Desk 01, 02, 03 + 4 onto Station 04 GD Conference Table
    createTrackSpotlight([-2.2, 3.84, -2.5], [-2.25, 0.78, -3.2], 0);
    createTrackSpotlight([-2.2, 3.84, -3.9], [-2.25, 0.78, -3.2], 0);

    createTrackSpotlight([2.2, 3.84, -8.1], [2.25, 0.78, -8.8], 1);
    createTrackSpotlight([2.2, 3.84, -9.5], [2.25, 0.78, -8.8], 1);

    createTrackSpotlight([-2.2, 3.84, -13.7], [-2.25, 0.78, -14.4], 2);
    createTrackSpotlight([-2.2, 3.84, -15.1], [-2.25, 0.78, -14.4], 2);

    createTrackSpotlight([-2.2, 3.84, -20.0], [0, 0.78, -21.2], 3);
    createTrackSpotlight([-2.2, 3.84, -22.4], [0, 0.78, -21.2], 3);
    createTrackSpotlight([2.2, 3.84, -20.0], [0, 0.78, -21.2], 3);
    createTrackSpotlight([2.2, 3.84, -22.4], [0, 0.78, -21.2], 3);

    // Focused 3000K SpotLight pools (castShadow = false for locked 60FPS)
    const trackTargets: [number, number, number, number, number, number][] = [
      [-2.2, 3.72, -3.2, -2.25, 0.78, -3.2],
      [2.2, 3.72, -8.8, 2.25, 0.78, -8.8],
      [-2.2, 3.72, -14.4, -2.25, 0.78, -14.4],
      [0, 3.72, -21.0, 0, 0.78, -21.2],
    ];
    // Local track SpotLights omitted to avoid multiplying forward-rendered shader variants;
    // proximity warmth is represented via trackConeMaterials opacity modulation below.
    void trackTargets;

    // Architectural Planters & Diverse Indoor Office Trees / Plants
    const matTreeBark = new THREE.MeshStandardMaterial({
      color: 0x4a3525,
      roughness: 0.9,
      metalness: 0.04,
    });
    const matPlantOlive = new THREE.MeshStandardMaterial({
      color: 0x4d7c4f,
      roughness: 0.72,
      metalness: 0.04,
    });
    const matPlantLime = new THREE.MeshStandardMaterial({
      color: 0x2f855a,
      roughness: 0.65,
      metalness: 0.05,
    });
    const matPotTerracotta = new THREE.MeshStandardMaterial({
      color: 0xb86b4b,
      roughness: 0.82,
      metalness: 0.05,
    });
    const matPotCharcoal = new THREE.MeshStandardMaterial({
      color: 0x272a30,
      roughness: 0.65,
      metalness: 0.15,
    });
    const matSoil = new THREE.MeshStandardMaterial({
      color: 0x2a1f18,
      roughness: 0.95,
      metalness: 0.02,
    });
    disposables.push(
      matTreeBark,
      matPlantOlive,
      matPlantLime,
      matPotTerracotta,
      matPotCharcoal,
      matSoil
    );

    type OfficeTreeKind = 'fiddle' | 'palm' | 'olive' | 'monstera' | 'snake' | 'bamboo';

    const buildOfficeTree = (
      kind: OfficeTreeKind,
      px: number,
      pz: number,
      scale = 1,
      rotY = 0
    ) => {
      const treeGroup = new THREE.Group();
      treeGroup.position.set(px, 0, pz);
      treeGroup.rotation.y = rotY;
      treeGroup.scale.setScalar(scale);

      const addCylinderPot = (
        topR: number,
        botR: number,
        h: number,
        potMat: THREE.Material,
        withRim = true
      ) => {
        const potGeo = new THREE.CylinderGeometry(topR, botR, h, 18);
        disposables.push(potGeo);
        const pot = new THREE.Mesh(potGeo, potMat);
        pot.position.y = h * 0.5;
        pot.castShadow = true;
        pot.receiveShadow = true;
        treeGroup.add(pot);

        const soilGeo = new THREE.CylinderGeometry(topR * 0.92, topR * 0.9, 0.03, 16);
        disposables.push(soilGeo);
        const soil = new THREE.Mesh(soilGeo, matSoil);
        soil.position.y = h - 0.015;
        treeGroup.add(soil);

        if (withRim) {
          const rimGeo = new THREE.CylinderGeometry(topR * 1.04, topR * 1.04, 0.035, 18);
          disposables.push(rimGeo);
          const rim = new THREE.Mesh(rimGeo, matAnodizedTrim);
          rim.position.y = 0.018;
          treeGroup.add(rim);
        }
        return h;
      };

      const addBranch = (
        x1: number,
        y1: number,
        z1: number,
        x2: number,
        y2: number,
        z2: number,
        r1: number,
        r2: number,
        mat: THREE.Material
      ) => {
        const p1 = new THREE.Vector3(x1, y1, z1);
        const p2 = new THREE.Vector3(x2, y2, z2);
        const dir = new THREE.Vector3().subVectors(p2, p1);
        const len = dir.length();
        const geo = new THREE.CylinderGeometry(r2, r1, len, 8);
        disposables.push(geo);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(p1).addScaledVector(dir, 0.5);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        mesh.castShadow = true;
        treeGroup.add(mesh);
      };

      if (kind === 'fiddle') {
        const potH = addCylinderPot(0.3, 0.23, 0.46, matPotCharcoal);
        addBranch(0, potH - 0.02, 0, 0.02, potH + 0.65, -0.01, 0.036, 0.026, matTreeBark);
        const branches: [number, number, number, number, number, number][] = [
          [0.02, potH + 0.58, -0.01, -0.22, potH + 1.15, 0.12],
          [0.02, potH + 0.62, -0.01, 0.24, potH + 1.22, -0.1],
          [0.02, potH + 0.65, -0.01, 0.02, potH + 1.38, 0.14],
        ];
        for (const [x1, y1, z1, x2, y2, z2] of branches) {
          addBranch(x1, y1, z1, x2, y2, z2, 0.024, 0.014, matTreeBark);
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2;
            const leafGeo = new THREE.SphereGeometry(0.16, 10, 8);
            disposables.push(leafGeo);
            const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? matPlantDeep : matPlantLime);
            leaf.scale.set(0.85, 0.18, 1.35);
            leaf.position.set(
              x2 + Math.cos(a) * 0.16,
              y2 + (i % 3) * 0.07 - 0.04,
              z2 + Math.sin(a) * 0.16
            );
            leaf.rotation.set(0.28, a, 0.18);
            leaf.castShadow = true;
            treeGroup.add(leaf);
          }
        }
      } else if (kind === 'palm') {
        const potH = addCylinderPot(0.29, 0.22, 0.5, matConcrete);
        const frondCount = 9;
        for (let i = 0; i < frondCount; i++) {
          const angle = (i / frondCount) * Math.PI * 2;
          const heightVar = 0.85 + (i % 3) * 0.24;
          const spread = 0.42 + (i % 2) * 0.14;
          const tipX = Math.cos(angle) * spread;
          const tipZ = Math.sin(angle) * spread;
          const midX = tipX * 0.55;
          const midZ = tipZ * 0.55;
          addBranch(
            Math.cos(angle) * 0.04,
            potH - 0.02,
            Math.sin(angle) * 0.04,
            midX,
            potH + heightVar,
            midZ,
            0.016,
            0.01,
            matPlantOlive
          );
          const frondGeo = new THREE.BoxGeometry(0.18, 0.016, 0.58);
          disposables.push(frondGeo);
          const frond = new THREE.Mesh(frondGeo, i % 2 === 0 ? matPlantLime : matPlantDeep);
          frond.position.set(midX + tipX * 0.25, potH + heightVar - 0.04, midZ + tipZ * 0.25);
          frond.rotation.y = -angle + Math.PI * 0.5;
          frond.rotation.x = 0.42;
          frond.castShadow = true;
          treeGroup.add(frond);
        }
      } else if (kind === 'olive') {
        const potH = addCylinderPot(0.32, 0.26, 0.44, matPotTerracotta);
        addBranch(0, potH - 0.02, 0, -0.04, potH + 0.62, 0.03, 0.042, 0.028, matTreeBark);
        const canopyNodes: [number, number, number, number, THREE.Material][] = [
          [-0.22, potH + 1.08, 0.12, 0.26, matPlantOlive],
          [0.24, potH + 1.15, -0.08, 0.25, matPlantDeep],
          [0.02, potH + 1.32, 0.06, 0.3, matPlantOlive],
          [-0.1, potH + 1.24, -0.2, 0.22, matPlantDark],
          [0.18, potH + 0.98, 0.22, 0.2, matPlantOlive],
        ];
        for (const [cx, cy, cz, cr, cMat] of canopyNodes) {
          addBranch(-0.04, potH + 0.58, 0.03, cx * 0.78, cy - 0.14, cz * 0.78, 0.022, 0.011, matTreeBark);
          const puffGeo = new THREE.DodecahedronGeometry(cr, 1);
          disposables.push(puffGeo);
          const puff = new THREE.Mesh(puffGeo, cMat);
          puff.scale.set(1.15, 0.72, 1.1);
          puff.position.set(cx, cy, cz);
          puff.castShadow = true;
          treeGroup.add(puff);
        }
      } else if (kind === 'monstera') {
        const potH = addCylinderPot(0.3, 0.24, 0.38, matPotTerracotta);
        for (let i = 0; i < 8; i++) {
          const angle = (i / 8) * Math.PI * 2 + 0.2;
          const h = 0.42 + (i % 3) * 0.18;
          const r = 0.24 + (i % 2) * 0.12;
          const lx = Math.cos(angle) * r;
          const lz = Math.sin(angle) * r;
          addBranch(0, potH - 0.02, 0, lx, potH + h, lz, 0.012, 0.008, matPlantDeep);
          const leafGeo = new THREE.CylinderGeometry(0.17, 0.13, 0.014, 7);
          disposables.push(leafGeo);
          const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? matPlantDark : matPlantLime);
          leaf.scale.set(1.0, 1.0, 1.3);
          leaf.position.set(lx * 1.15, potH + h, lz * 1.15);
          leaf.rotation.set(0.35, -angle, 0.15);
          leaf.castShadow = true;
          treeGroup.add(leaf);
        }
      } else if (kind === 'snake') {
        const potH = addCylinderPot(0.24, 0.2, 0.42, matPotCharcoal);
        for (let i = 0; i < 11; i++) {
          const angle = (i / 11) * Math.PI * 2;
          const rad = (i % 3) * 0.055 + 0.03;
          const bh = 0.48 + (i % 4) * 0.14;
          const bladeGeo = new THREE.BoxGeometry(0.065, bh, 0.012);
          disposables.push(bladeGeo);
          const blade = new THREE.Mesh(bladeGeo, i % 2 === 0 ? matPlantDeep : matPlantLime);
          blade.position.set(Math.cos(angle) * rad, potH + bh * 0.45, Math.sin(angle) * rad);
          blade.rotation.set((i % 3 - 1) * 0.08, angle, (i % 2 === 0 ? 1 : -1) * 0.06);
          blade.castShadow = true;
          treeGroup.add(blade);
        }
      } else if (kind === 'bamboo') {
        const trough = makeBox(0.86, 0.42, 0.36, matPotCharcoal);
        trough.position.y = 0.21;
        trough.castShadow = true;
        trough.receiveShadow = true;
        treeGroup.add(trough);
        const rim = makeBox(0.9, 0.04, 0.4, matAnodizedTrim);
        rim.position.y = 0.02;
        treeGroup.add(rim);
        const soil = makeBox(0.8, 0.03, 0.3, matSoil);
        soil.position.y = 0.41;
        treeGroup.add(soil);

        for (let i = 0; i < 5; i++) {
          const bx = -0.3 + i * 0.15;
          const bz = (i % 2 === 0 ? 0.04 : -0.04);
          const bh = 1.45 + (i % 3) * 0.22;
          const stalkGeo = new THREE.CylinderGeometry(0.02, 0.024, bh, 8);
          disposables.push(stalkGeo);
          const stalk = new THREE.Mesh(stalkGeo, matPlantOlive);
          stalk.position.set(bx, 0.4 + bh * 0.5, bz);
          stalk.castShadow = true;
          treeGroup.add(stalk);

          for (let k = 0; k < 3; k++) {
            const clusGeo = new THREE.DodecahedronGeometry(0.14, 0);
            disposables.push(clusGeo);
            const clus = new THREE.Mesh(clusGeo, k % 2 === 0 ? matPlantLime : matPlantDeep);
            clus.scale.set(1.25, 0.55, 0.9);
            clus.position.set(
              bx + (k - 1) * 0.08,
              0.4 + bh - 0.12 - k * 0.22,
              bz + (k % 2 === 0 ? 0.06 : -0.06)
            );
            clus.castShadow = true;
            treeGroup.add(clus);
          }
        }
      }

      scene.add(treeGroup);
    };

    const officeTreePlacements: [OfficeTreeKind, number, number, number, number][] = [
      ['fiddle', 4.2, -0.5, 1.05, 0.3],
      ['palm', -4.3, -0.4, 1.0, 0.9],
      ['snake', 3.7, 1.4, 0.95, 0.4],
      ['olive', 4.3, -4.8, 1.02, 1.1],
      ['monstera', 4.2, -5.9, 1.0, -0.5],
      ['bamboo', -4.5, -6.2, 1.0, Math.PI * 0.5],
      ['fiddle', -4.2, -10.8, 1.08, -0.4],
      ['palm', 4.3, -12.2, 1.04, 1.8],
      ['monstera', -4.2, -16.8, 1.05, 0.7],
      ['olive', 4.2, -17.0, 1.06, -0.9],
      ['snake', -4.6, -19.2, 1.0, 0.2],
      ['bamboo', 4.6, -19.2, 0.96, Math.PI * 0.5],
      ['fiddle', -4.6, -23.6, 1.1, 0.6],
      ['palm', 4.6, -23.6, 1.08, -1.2],
    ];
    for (const [kind, px, pz, sc, ry] of officeTreePlacements) {
      buildOfficeTree(kind, px, pz, sc, ry);
    }

    // ============================================================
    // STATION 01 — Website Development (x = -2.25, z = -3.2)
    // ============================================================
    const st1 = new THREE.Group();
    st1.position.set(-2.25, 0, -3.2);
    st1.rotation.y = 0.42;
    scene.add(st1);

    buildWalnutDesk(st1, 2.2, 0.95, true, 'right');
    buildDeskTaskLamp(st1, 0.85, -0.25, 0.1, 0.14);

    const st1PrimaryMat = registerScreen('st1-primary', 0);
    const st1VertMat = registerScreen('st1-vertical', 0);

    const m1Frame = makeBox(1.18, 0.56, 0.05, matDarkSlate);
    m1Frame.position.set(0.05, 1.18, -0.22);
    st1.add(m1Frame);
    const m1Scr = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.48), st1PrimaryMat);
    disposables.push(m1Scr.geometry);
    m1Scr.position.set(0.05, 1.18, -0.193);
    st1.add(m1Scr);

    const m1Vert = makeBox(0.36, 0.6, 0.05, matDarkSlate);
    m1Vert.position.set(-0.76, 1.18, -0.14);
    m1Vert.rotation.y = 0.25;
    st1.add(m1Vert);
    const m1VertScr = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.52), st1VertMat);
    disposables.push(m1VertScr.geometry);
    m1VertScr.position.set(-0.753, 1.18, -0.113);
    m1VertScr.rotation.y = 0.25;
    st1.add(m1VertScr);

    createOpenLaptop(st1, 0.05, 0.14, 'st1-primary', 0);

    createErgonomicChair(st1, [0.05, 0, 0.56], Math.PI);
    const fb1 = createSeatedStudioPerson(
      {
        shirtColor: 0x1d4ed8,
        trouserColor: 0x1e293b,
        attire: 'sweater',
        skinColor: 0xdfb89a,
        hairColor: 0x1c1917,
        hairStyle: 'side-part',
        glasses: true,
        offset: 0.2,
      },
      [0.05, 0, 0.56],
      Math.PI
    );
    st1.add(fb1.group);
    characterSlots.push({
      parent: st1,
      position: [0.05, 0, 0.56],
      yaw: Math.PI,
      modelType: 'dev',
      index: 0,
      fallback: fb1,
      primaryTargetLocal: [0.05, 0.94, 0.02],
      secondaryTargetsLocal: [
        [0.05, 1.18, -0.193],
        [-0.753, 1.18, -0.113],
      ],
    });

    // ============================================================
    // STATION 02 — Mobile Application Development (x = +2.25, z = -8.8)
    // ============================================================
    const st2 = new THREE.Group();
    st2.position.set(2.25, 0, -8.8);
    st2.rotation.y = -0.42;
    scene.add(st2);

    buildWalnutDesk(st2, 2.2, 0.95, true, 'left');
    buildDeskTaskLamp(st2, -0.88, -0.25, -0.1, 0.14);

    const st2LaptopMat = registerScreen('st2-laptop', 1);
    const st2PhoneMats = [
      registerScreen('st2-phone-1', 1),
      registerScreen('st2-phone-2', 1),
      registerScreen('st2-phone-3', 1),
    ];

    // Developer monitor + 3-phone testing dock
    const m2Frame = makeBox(0.95, 0.5, 0.05, matDarkSlate);
    m2Frame.position.set(-0.35, 1.15, -0.22);
    st2.add(m2Frame);
    const m2Scr = new THREE.Mesh(new THREE.PlaneGeometry(0.87, 0.42), st2LaptopMat);
    disposables.push(m2Scr.geometry);
    m2Scr.position.set(-0.35, 1.15, -0.193);
    st2.add(m2Scr);

    const dockBase = makeBox(0.92, 0.05, 0.38, matAnodizedTrim);
    dockBase.position.set(0.55, 0.815, -0.1);
    st2.add(dockBase);
    for (let i = 0; i < 3; i++) {
      const ph = makeBox(0.18, 0.34, 0.03, matDarkSlate);
      ph.position.set(0.28 + i * 0.27, 1.03, -0.1);
      ph.rotation.x = -0.2;
      st2.add(ph);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.29), st2PhoneMats[i]);
      disposables.push(scr.geometry);
      scr.position.set(0.28 + i * 0.27, 1.03, -0.083);
      scr.rotation.x = -0.2;
      st2.add(scr);
    }

    createOpenLaptop(st2, -0.15, 0.14, 'st2-laptop', 1);

    createErgonomicChair(st2, [-0.15, 0, 0.56], Math.PI);
    const fb2 = createSeatedStudioPerson(
      {
        shirtColor: 0xdc2626,
        trouserColor: 0x334155,
        attire: 'sweater',
        skinColor: 0xc69774,
        hairColor: 0x2a1d15,
        hairStyle: 'low-bun',
        offset: 1.4,
      },
      [-0.15, 0, 0.56],
      Math.PI
    );
    st2.add(fb2.group);
    characterSlots.push({
      parent: st2,
      position: [-0.15, 0, 0.56],
      yaw: Math.PI,
      modelType: 'dev',
      index: 1,
      fallback: fb2,
      primaryTargetLocal: [-0.15, 0.94, 0.02],
      secondaryTargetsLocal: [
        [-0.35, 1.15, -0.193],
        [0.55, 1.03, -0.083],
      ],
    });

    // ============================================================
    // STATION 03 — Customized Web App Development (x = -2.25, z = -14.4)
    // ============================================================
    const st3 = new THREE.Group();
    st3.position.set(-2.25, 0, -14.4);
    st3.rotation.y = 0.42;
    scene.add(st3);

    buildWalnutDesk(st3, 2.2, 0.95, true, 'right');
    buildDeskTaskLamp(st3, 0.88, -0.25, 0, 0.14);

    // Triple curved monitors (Left: Microservices, Center: ERP/RBAC, Right: DB & Cloud)
    const st3Monitors: [number, number, number, LiveScreenType][] = [
      [-0.68, -0.14, 0.32, 'st3-left'],
      [0, -0.24, 0, 'st3-center'],
      [0.68, -0.14, -0.32, 'st3-right'],
    ];
    for (const [mx, mz, ry, sType] of st3Monitors) {
      const mGroup = new THREE.Group();
      mGroup.position.set(mx, 1.15, mz);
      mGroup.rotation.y = ry;
      mGroup.add(makeBox(0.6, 0.42, 0.04, matDarkSlate));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.36), registerScreen(sType, 2));
      disposables.push(scr.geometry);
      scr.position.z = 0.022;
      mGroup.add(scr);
      st3.add(mGroup);
    }

    // Adjacent Server Rack Tower with animated LED blades
    const rack = makeBox(0.55, 1.5, 0.55, matAnodizedTrim);
    rack.position.set(-1.45, 0.75, -0.1);
    st3.add(rack);
    const rackLeds: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const led = makeBox(0.32, 0.035, 0.02, i % 2 === 0 ? matBlue : matCrimson);
      led.position.set(-1.45, 0.35 + i * 0.22, 0.19);
      st3.add(led);
      rackLeds.push(led);
    }

    createOpenLaptop(st3, 0, 0.14, 'st3-center', 2);

    createErgonomicChair(st3, [0, 0, 0.56], Math.PI);
    const fb3 = createSeatedStudioPerson(
      {
        shirtColor: 0x1e3a5f,
        trouserColor: 0x1e293b,
        attire: 'shirt',
        skinColor: 0xd8a888,
        hairColor: 0x1c1917,
        hairStyle: 'short-fade',
        glasses: true,
        offset: 2.5,
      },
      [0, 0, 0.56],
      Math.PI
    );
    st3.add(fb3.group);
    characterSlots.push({
      parent: st3,
      position: [0, 0, 0.56],
      yaw: Math.PI,
      modelType: 'dev',
      index: 2,
      fallback: fb3,
      primaryTargetLocal: [0, 0.94, 0.02],
      secondaryTargetsLocal: [
        [0, 1.15, -0.24],
        [-0.68, 1.15, -0.14],
        [0.68, 1.15, -0.14],
      ],
    });

    // ============================================================
    // STATION 04 — GD Conference Table (x = 0, z = -21.2)
    // ============================================================
    const st4 = new THREE.Group();
    st4.position.set(0, 0, -21.2);
    scene.add(st4);

    // Large Designer Walnut Conference Table (3.8 x 1.8) + anodized aluminum trim
    const gdTableWidth = 3.8;
    const gdTableDepth = 1.8;
    const gdHalfW = gdTableWidth / 2;
    const gdHalfD = gdTableDepth / 2;
    const gdOuterClearance = 0.44; // >= 0.42 units outside tableWidth/2 & tableDepth/2
    const gdSideZ = -0.32;
    const gdLeftX = -(gdHalfW + gdOuterClearance);
    const gdRightX = gdHalfW + gdOuterClearance;
    const gdLeftYaw = Math.atan2(0 - gdLeftX, 0 - gdSideZ);
    const gdRightYaw = Math.atan2(0 - gdRightX, 0 - gdSideZ);

    const gdTableTop = makeBox(gdTableWidth, 0.08, gdTableDepth, matWalnut);
    gdTableTop.position.set(0, 0.76, 0);
    st4.add(gdTableTop);

    const gdTrimF = makeBox(gdTableWidth + 0.02, 0.055, 0.025, matAnodizedTrim);
    gdTrimF.position.set(0, 0.75, gdHalfD + 0.005);
    st4.add(gdTrimF);
    const gdTrimB = makeBox(gdTableWidth + 0.02, 0.055, 0.025, matAnodizedTrim);
    gdTrimB.position.set(0, 0.75, -(gdHalfD + 0.005));
    st4.add(gdTrimB);
    const gdTrimL = makeBox(0.025, 0.055, gdTableDepth, matAnodizedTrim);
    gdTrimL.position.set(-(gdHalfW + 0.005), 0.75, 0);
    st4.add(gdTrimL);
    const gdTrimR = makeBox(0.025, 0.055, gdTableDepth, matAnodizedTrim);
    gdTrimR.position.set(gdHalfW + 0.005, 0.75, 0);
    st4.add(gdTrimR);

    for (const px of [-1.25, 1.25]) {
      const ped = makeBox(0.28, 0.73, 0.9, matAnodizedTrim);
      ped.position.set(px, 0.365, 0);
      st4.add(ped);
    }

    // Suspended Minimalist Linear Pendant Fixture (y = 2.88, width = 3.0, depth = 0.16)
    const pendantHousing = makeBox(3.0, 0.07, 0.16, matAnodizedTrim);
    pendantHousing.position.set(0, 2.88, 0);
    st4.add(pendantHousing);

    const pendantDiffuser = makeBox(2.92, 0.015, 0.12, matPendantDiffuser);
    pendantDiffuser.position.set(0, 2.84, 0);
    pendantDiffuser.castShadow = false;
    st4.add(pendantDiffuser);

    for (const rodX of [-1.05, 1.05]) {
      const rodGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.9, 10);
      disposables.push(rodGeo);
      const rod = new THREE.Mesh(rodGeo, matBrushedChrome);
      rod.position.set(rodX, 3.33, 0);
      st4.add(rod);
    }

    const gdPendantLights: THREE.PointLight[] = [];

    // Acoustic Wood-Slat Feature Wall behind GD Conference Zone
    const gdSlatWall = makeBox(4.8, 3.1, 0.14, matAcousticSlat);
    gdSlatWall.position.set(0, 1.55, -3.32);
    st4.add(gdSlatWall);

    const gdBaseboard = makeBox(4.82, 0.14, 0.16, matAnodizedTrim);
    gdBaseboard.position.set(0, 0.07, -3.32);
    st4.add(gdBaseboard);

    // Back-Wall Architectural Presentation Display
    const gdMat = registerScreen('st4-wall', 3);

    const gdScreenFrame = makeBox(3.1, 1.35, 0.08, matDarkSlate);
    gdScreenFrame.position.set(0, 2.42, -3.2);
    st4.add(gdScreenFrame);
    const gdScreenPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.94, 1.2), gdMat);
    disposables.push(gdScreenPlane.geometry);
    gdScreenPlane.position.set(0, 2.42, -3.155);
    st4.add(gdScreenPlane);

    // Sleek Brushed-Silver Laptops with Role-Matched Live UI Screens on GD Table
    const laptopConfigs: [number, number, number, boolean, LiveScreenType][] = [
      [-1.0, 0.48, 0.25, true, 'st4-laptop-fullstack'],
      [1.0, 0.48, -0.25, false, 'st4-laptop-mobile'],
      [-1.66, -0.26, gdLeftYaw + Math.PI, true, 'st4-laptop-uiux'],
      [1.66, -0.26, gdRightYaw + Math.PI, false, 'st4-laptop-qa'],
      [0, -0.55, Math.PI, true, 'st4-laptop-architect'],
    ];
    for (const [lx, lz, lrot, useSilver, lScreenType] of laptopConfigs) {
      const lapGroup = new THREE.Group();
      lapGroup.position.set(lx, 0.805, lz);
      lapGroup.rotation.y = lrot;

      const shellMat = useSilver ? matLaptopSilver : matLaptopDark;
      const base = makeBox(0.36, 0.016, 0.24, shellMat);
      lapGroup.add(base);

      const lid = makeBox(0.36, 0.22, 0.012, shellMat);
      lid.position.set(0, 0.11, -0.12);
      lid.rotation.x = -0.22;
      lapGroup.add(lid);

      const scr = new THREE.Mesh(
        new THREE.PlaneGeometry(0.32, 0.18),
        registerScreen(lScreenType, 3)
      );
      disposables.push(scr.geometry);
      scr.position.set(0, 0.11, -0.112);
      scr.rotation.x = -0.22;
      lapGroup.add(scr);

      st4.add(lapGroup);
    }

    // Two ceramic coffee mugs on the conference table
    for (const [mx, mz] of [
      [-0.45, 0.56],
      [0.52, -0.48],
    ]) {
      const mugGeo = new THREE.CylinderGeometry(0.036, 0.032, 0.085, 16);
      disposables.push(mugGeo);
      const mug = new THREE.Mesh(mugGeo, matCeramic);
      mug.position.set(mx, 0.842, mz);
      mug.castShadow = true;
      st4.add(mug);
    }

    // Angled Mobile Test Device on GD Table for Mobile Engineer (front-right)
    const gdMobileTestStand = makeBox(0.11, 0.015, 0.16, matAnodizedTrim);
    gdMobileTestStand.position.set(0.7, 0.808, 0.52);
    gdMobileTestStand.rotation.y = -0.35;
    st4.add(gdMobileTestStand);

    const gdMobileTestPhone = makeBox(0.085, 0.15, 0.014, matDarkSlate);
    gdMobileTestPhone.position.set(0.7, 0.885, 0.51);
    gdMobileTestPhone.rotation.set(-0.35, -0.35, 0);
    st4.add(gdMobileTestPhone);

    // 5-Seat Symmetrical Arrangement Around the Table (outside rim) + Overhead Role Badges
    const gdTeamConfigs: {
      pos: [number, number, number];
      chairBackOffset?: number;
      yaw: number;
      offset: number;
      roleLabel: string;
      badgeAccent: string;
      badgeHeight: number;
      primaryTargetLocal: [number, number, number];
      secondaryTargetsLocal: [number, number, number][];
    }[] = [
        {
          pos: [-1.07, 0, 1.03],
          yaw: Math.PI - 0.35,
          offset: 0.0,
          roleLabel: 'Full-Stack Dev',
          badgeAccent: '#2563EB',
          badgeHeight: 0.38,
          primaryTargetLocal: [-1.0, 0.915, 0.37],
          secondaryTargetsLocal: [[0, 1.18, -1.33]],
        },
        {
          pos: [gdLeftX, 0, gdSideZ],
          chairBackOffset: 0.14,
          yaw: gdLeftYaw,
          offset: 1.2,
          roleLabel: 'UI/UX Designer',
          badgeAccent: '#BE123C',
          badgeHeight: 0.7,
          primaryTargetLocal: [-1.66, 0.915, -0.26],
          secondaryTargetsLocal: [[0, 1.18, -1.33]],
        },
        {
          pos: [0, 0, -(gdHalfD + 0.43)],
          yaw: 0,
          offset: 2.4,
          roleLabel: 'Solution Architect',
          badgeAccent: '#2563EB',
          badgeHeight: 0.54,
          primaryTargetLocal: [0, 0.915, -0.44],
          secondaryTargetsLocal: [
            [-1.07, 1.15, 1.03],
            [1.07, 1.15, 1.03],
          ],
        },
        {
          pos: [gdRightX, 0, gdSideZ],
          chairBackOffset: 0.14,
          yaw: gdRightYaw,
          offset: 3.6,
          roleLabel: 'QA & DevOps',
          badgeAccent: '#BE123C',
          badgeHeight: 0.7,
          primaryTargetLocal: [1.66, 0.915, -0.26],
          secondaryTargetsLocal: [[0, 1.18, -1.33]],
        },
        {
          pos: [1.07, 0, 1.03],
          yaw: Math.PI + 0.35,
          offset: 4.8,
          roleLabel: 'Mobile Engineer',
          badgeAccent: '#2563EB',
          badgeHeight: 0.38,
          primaryTargetLocal: [1.0, 0.915, 0.37],
          secondaryTargetsLocal: [[0.7, 0.885, 0.51]],
        },
      ];

    const roleBadges: {
      sprite: THREE.Sprite;
      material: THREE.SpriteMaterial;
      basePos: THREE.Vector3;
      currentScale: number;
      headBone?: THREE.Bone | null;
      characterRoot?: THREE.Object3D | null;
    }[] = [];

    const gdFallbackProfiles: Omit<StudioPersonConfig, 'isConference' | 'offset'>[] = [
      {
        shirtColor: 0x1d4ed8,
        trouserColor: 0x1e293b,
        attire: 'sweater',
        skinColor: 0xdfb89a,
        hairColor: 0x1c1917,
        hairStyle: 'short-fade',
      },
      {
        shirtColor: 0xdc2626,
        trouserColor: 0x334155,
        attire: 'sweater',
        skinColor: 0xc69774,
        hairColor: 0x3f2e21,
        hairStyle: 'layered',
      },
      {
        shirtColor: 0xc6ac8f,
        trouserColor: 0x1e293b,
        attire: 'blazer',
        skinColor: 0x8d5b3c,
        hairColor: 0x1c1917,
        hairStyle: 'neat-crop',
        glasses: true,
      },
      {
        shirtColor: 0x334155,
        trouserColor: 0x1e293b,
        attire: 'shirt',
        skinColor: 0xd8a888,
        hairColor: 0x2f2118,
        hairStyle: 'side-part',
      },
      {
        shirtColor: 0x1e3a5f,
        trouserColor: 0x334155,
        attire: 'shirt',
        skinColor: 0xdfb89a,
        hairColor: 0x1c1917,
        hairStyle: 'low-bun',
        glasses: true,
      },
    ];

    gdTeamConfigs.forEach((cfg, idx) => {
      const chairPos: [number, number, number] = cfg.chairBackOffset
        ? [
            cfg.pos[0] - Math.sin(cfg.yaw) * cfg.chairBackOffset,
            cfg.pos[1],
            cfg.pos[2] - Math.cos(cfg.yaw) * cfg.chairBackOffset,
          ]
        : cfg.pos;
      createErgonomicChair(st4, chairPos, cfg.yaw);
      const fb = createSeatedStudioPerson(
        {
          ...gdFallbackProfiles[idx],
          isConference: true,
          offset: cfg.offset,
        },
        cfg.pos,
        cfg.yaw
      );
      st4.add(fb.group);
      characterSlots.push({
        parent: st4,
        position: cfg.pos,
        yaw: cfg.yaw,
        modelType: 'team',
        index: 3 + idx,
        fallback: fb,
        primaryTargetLocal: cfg.primaryTargetLocal,
        secondaryTargetsLocal: cfg.secondaryTargetsLocal,
        skipSeatForwardOffset: Boolean(cfg.chairBackOffset),
      });

      const badgeTex = createRoleBadgeTexture(cfg.roleLabel, cfg.badgeAccent);
      const badgeMat = new THREE.SpriteMaterial({
        map: badgeTex,
        transparent: true,
        opacity: 0,
        depthTest: false,
        depthWrite: false,
      });
      disposables.push(badgeTex, badgeMat);

      const sprite = new THREE.Sprite(badgeMat);
      sprite.renderOrder = 20;
      const basePos = new THREE.Vector3(cfg.pos[0], 1.14 + cfg.badgeHeight, cfg.pos[2]);
      sprite.position.copy(basePos);
      sprite.scale.set(0, 0, 1);
      st4.add(sprite);

      roleBadges.push({
        sprite,
        material: badgeMat,
        basePos,
        currentScale: 0,
      });
    });

    // ============================================================
    // REAL .GLB CHARACTER LOADING (GLTFLoader + DRACOLoader + SkeletonUtils)
    // ============================================================
    let isDisposed = false;
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');

    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);
    gltfLoader.setMeshoptDecoder(MeshoptDecoder);

    const mixers: { mixer: THREE.AnimationMixer; root: THREE.Object3D }[] = [];
    const clonedRoots: THREE.Object3D[] = [];

    interface SeatedRigHandle {
      root: THREE.Object3D;
      stationGroup: THREE.Group;
      baseRootY: number;
      hipsBone: THREE.Bone | null;
      spineBone: THREE.Bone | null;
      neckBone: THREE.Bone | null;
      headBone: THREE.Bone | null;
      leftUpLeg: THREE.Bone | null;
      rightUpLeg: THREE.Bone | null;
      leftLeg: THREE.Bone | null;
      rightLeg: THREE.Bone | null;
      leftArm: THREE.Bone | null;
      rightArm: THREE.Bone | null;
      leftForeArm: THREE.Bone | null;
      rightForeArm: THREE.Bone | null;
      leftHand: THREE.Bone | null;
      rightHand: THREE.Bone | null;
      footBone: THREE.Bone | null;
      restQuats: Map<THREE.Bone, THREE.Quaternion>;
      primaryTargetLocal: THREE.Vector3;
      secondaryTargetsLocal: THREE.Vector3[];
      isConference: boolean;
      index: number;
      lockPoseEveryFrame: boolean;
    }
    const seatedRigs: SeatedRigHandle[] = [];
    const staticSeatedPeople: {
      root: THREE.Object3D;
      baseY: number;
      baseYaw: number;
      index: number;
    }[] = [];

    const loadOptionalGltf = (url: string): Promise<GLTF | null> =>
      new Promise((resolve) => {
        gltfLoader.load(
          url,
          (gltf) => resolve(gltf),
          undefined,
          () => resolve(null)
        );
      });

    const normalizeBoneName = (name: string): string =>
      name
        .toLowerCase()
        .replace(/^(mixamorig[:_]?|armature\||character[_]?|cc_base_|bip01[_ ]?)/g, '')
        .replace(/[\s|]/g, '_');

    const findBoneByPatterns = (bones: THREE.Bone[], patterns: string[]): THREE.Bone | null => {
      for (const pattern of patterns) {
        const match = bones.find((b) => {
          const norm = normalizeBoneName(b.name);
          return norm === pattern || norm.endsWith(pattern) || norm.includes(pattern);
        });
        if (match) return match;
      }
      return null;
    };

    const collectRigBones = (root: THREE.Object3D): THREE.Bone[] => {
      const boneSet = new Set<THREE.Bone>();
      root.traverse((obj) => {
        if (obj instanceof THREE.SkinnedMesh && obj.skeleton) {
          for (const b of obj.skeleton.bones) {
            boneSet.add(b);
          }
        } else if (obj instanceof THREE.Bone) {
          boneSet.add(obj);
        }
      });
      return Array.from(boneSet);
    };

    const getPrimaryChildBone = (bone: THREE.Bone): THREE.Bone | null =>
      (bone.children.find((c) => c instanceof THREE.Bone) as THREE.Bone | undefined) ?? null;

    // Reusable temp objects for axis-independent world-space bone alignment
    const _bonePos = new THREE.Vector3();
    const _childPos = new THREE.Vector3();
    const _curDir = new THREE.Vector3();
    const _targetWorldDir = new THREE.Vector3();
    const _rootWorldQuat = new THREE.Quaternion();
    const _parentWorldQuat = new THREE.Quaternion();
    const _curWorldQuat = new THREE.Quaternion();
    const _deltaQuat = new THREE.Quaternion();
    const _newWorldQuat = new THREE.Quaternion();

    const alignBoneTowardWorldDir = (
      bone: THREE.Bone | null,
      targetCharLocalDir: THREE.Vector3,
      rootWorldQuat: THREE.Quaternion,
      explicitChild?: THREE.Bone | null
    ) => {
      if (!bone || !bone.parent) return;
      const child = explicitChild ?? getPrimaryChildBone(bone);
      if (!child) return;

      bone.updateMatrixWorld(true);
      bone.getWorldPosition(_bonePos);
      child.getWorldPosition(_childPos);
      _curDir.subVectors(_childPos, _bonePos);
      if (_curDir.lengthSq() < 1e-8) return;
      _curDir.normalize();

      _targetWorldDir.copy(targetCharLocalDir).normalize().applyQuaternion(rootWorldQuat).normalize();
      _deltaQuat.setFromUnitVectors(_curDir, _targetWorldDir);

      bone.getWorldQuaternion(_curWorldQuat);
      bone.parent.getWorldQuaternion(_parentWorldQuat);

      _newWorldQuat.multiplyQuaternions(_deltaQuat, _curWorldQuat);
      bone.quaternion.copy(_parentWorldQuat.invert()).multiply(_newWorldQuat);
      bone.updateMatrixWorld(true);
    };

    // Pre-normalized character-space target directions (character faces +Z toward desk/laptop)
    const DIR_THIGH_L = new THREE.Vector3(0.06, -0.05, 1.0).normalize();
    const DIR_THIGH_R = new THREE.Vector3(-0.06, -0.05, 1.0).normalize();
    const DIR_SHIN_L = new THREE.Vector3(0.04, -1.0, 0.08).normalize();
    const DIR_SHIN_R = new THREE.Vector3(-0.04, -1.0, 0.08).normalize();
    const DIR_ARM_L = new THREE.Vector3(-0.08, -0.26, 0.96).normalize();
    const DIR_ARM_R = new THREE.Vector3(0.08, -0.26, 0.96).normalize();
    const DIR_FOREARM_L = new THREE.Vector3(-0.14, 0.04, 0.99).normalize();
    const DIR_FOREARM_R = new THREE.Vector3(0.14, 0.04, 0.99).normalize();
    const DIR_SPINE = new THREE.Vector3(0, 1.0, 0.1).normalize();
    const _lookTargetWorld = new THREE.Vector3();
    const _lookDirLocal = new THREE.Vector3();
    const _rootWorldQuatInv = new THREE.Quaternion();
    const _mouseArmDir = new THREE.Vector3();
    const _mouseForeArmDir = new THREE.Vector3();

    const applySeatedJointAngles = (
      rig: SeatedRigHandle,
      elapsedTime = 0,
      gdSpeakerIdx = 0
    ) => {
      const phase = rig.index * 1.8;

      // 0.26Hz natural upper-body breathing (y +-0.008, spine flex +-0.012 rad)
      const breathWave = Math.sin(elapsedTime * (0.26 * Math.PI * 2) + phase);
      if (rig.baseRootY !== 0) {
        rig.root.position.y = rig.baseRootY + breathWave * 0.008;
      }

      // Reset managed bones to rest quaternions so world-space alignment never drifts
      for (const [bone, restQ] of rig.restQuats.entries()) {
        bone.quaternion.copy(restQ);
      }
      rig.root.updateMatrixWorld(true);
      rig.root.getWorldQuaternion(_rootWorldQuat);
      _rootWorldQuatInv.copy(_rootWorldQuat).invert();

      // Keep torso slightly inclined forward toward laptop/keyboard with 0.26Hz breathing flex
      if (rig.lockPoseEveryFrame && rig.spineBone) {
        const spineTargetChild =
          rig.neckBone ??
          rig.headBone ??
          (rig.spineBone.children.find(
            (c) =>
              c instanceof THREE.Bone &&
              /^(neck|head|spine|chest|torso)/i.test(normalizeBoneName(c.name))
          ) as THREE.Bone | undefined) ??
          null;
        if (spineTargetChild) {
          alignBoneTowardWorldDir(rig.spineBone, DIR_SPINE, _rootWorldQuat, spineTargetChild);
        }
        rig.spineBone.rotateX(breathWave * 0.012);
        rig.spineBone.updateMatrixWorld(true);
      }

      // 1 & 2. Align thighs forward (+Z) and shins straight down (-Y)
      alignBoneTowardWorldDir(rig.leftUpLeg, DIR_THIGH_L, _rootWorldQuat);
      alignBoneTowardWorldDir(rig.leftLeg, DIR_SHIN_L, _rootWorldQuat);
      alignBoneTowardWorldDir(rig.rightUpLeg, DIR_THIGH_R, _rootWorldQuat);
      alignBoneTowardWorldDir(rig.rightLeg, DIR_SHIN_R, _rootWorldQuat);

      if (rig.lockPoseEveryFrame) {
        // Independent work rhythm cycle (typing burst -> mouse/device reach -> brief read pause)
        const cycleSpeed = 0.16 + (rig.index % 3) * 0.025;
        const cycleT = (elapsedTime * cycleSpeed + rig.index * 0.37) % 1;
        const isTypingBurst = cycleT < 0.72;
        const isMouseReach = cycleT >= 0.72 && cycleT < 0.88;
        const mouseReachBlend = isMouseReach
          ? Math.sin(((cycleT - 0.72) / 0.16) * Math.PI)
          : 0;

        // Station 04 role index (0: Full-Stack, 1: UI/UX, 2: Architect, 3: QA, 4: Mobile)
        const gdRoleIdx = rig.isConference ? Math.max(0, rig.index - 3) % 5 : -1;
        const isArchitectGesturing = gdRoleIdx === 2 && gdSpeakerIdx === 2;
        const isMobileCheckingDevice = gdRoleIdx === 4 && isMouseReach;

        // 3 & 4. Align upper arms & forearms over keyboards/laptops (with mouse/gesture offsets)
        alignBoneTowardWorldDir(rig.leftArm, DIR_ARM_L, _rootWorldQuat);
        alignBoneTowardWorldDir(rig.leftForeArm, DIR_FOREARM_L, _rootWorldQuat);

        if (mouseReachBlend > 0.01 && !isArchitectGesturing) {
          const reachX = isMobileCheckingDevice ? 0.18 : -0.24;
          const reachY = isMobileCheckingDevice ? 0.06 : 0.02;
          _mouseArmDir
            .copy(DIR_ARM_R)
            .lerp(new THREE.Vector3(reachX * 0.6, -0.25, 0.95).normalize(), mouseReachBlend);
          _mouseForeArmDir
            .copy(DIR_FOREARM_R)
            .lerp(new THREE.Vector3(reachX, reachY, 0.97).normalize(), mouseReachBlend);
          alignBoneTowardWorldDir(rig.rightArm, _mouseArmDir, _rootWorldQuat);
          alignBoneTowardWorldDir(rig.rightForeArm, _mouseForeArmDir, _rootWorldQuat);
        } else if (isArchitectGesturing) {
          const gestWave = Math.sin(elapsedTime * 3.1 + phase);
          _mouseArmDir.set(-0.14, -0.26 + gestWave * 0.08, 0.95).normalize();
          _mouseForeArmDir.set(-0.12, 0.14 + gestWave * 0.18, 0.96).normalize();
          alignBoneTowardWorldDir(rig.rightArm, _mouseArmDir, _rootWorldQuat);
          alignBoneTowardWorldDir(rig.rightForeArm, _mouseForeArmDir, _rootWorldQuat);
        } else {
          alignBoneTowardWorldDir(rig.rightArm, DIR_ARM_R, _rootWorldQuat);
          alignBoneTowardWorldDir(rig.rightForeArm, DIR_FOREARM_R, _rootWorldQuat);
        }

        // High-frequency asynchronous 6-9Hz typing finger/wrist taps (+-0.008 vertical motion)
        if (isTypingBurst && !isArchitectGesturing) {
          const leftBurst =
            Math.sin(elapsedTime * (2 * Math.PI * 7.2) + phase) * 0.028 +
            Math.cos(elapsedTime * (2 * Math.PI * 8.6) + phase * 1.3) * 0.014;
          const rightBurst =
            Math.cos(elapsedTime * (2 * Math.PI * 7.8) + phase * 0.7) * 0.028 +
            Math.sin(elapsedTime * (2 * Math.PI * 6.4) + phase) * 0.014;

          if (rig.leftForeArm) rig.leftForeArm.rotateX(leftBurst);
          if (rig.rightForeArm) rig.rightForeArm.rotateX(rightBurst);
          if (rig.leftHand) rig.leftHand.rotateX(leftBurst * 1.45);
          if (rig.rightHand) rig.rightHand.rotateX(rightBurst * 1.45);
        } else if (isMouseReach && rig.rightHand) {
          rig.rightHand.rotateX(Math.sin(elapsedTime * 7.5) * 0.045);
        }

        // 5. Dedicated Neck & Head lookAt constraint aimed directly at active monitor/laptop screen
        const activeHead = rig.headBone ?? rig.neckBone;
        if (activeHead) {
          const checkCycle = (elapsedTime * 0.22 + rig.index * 0.41) % 1;
          let targetLocal = rig.primaryTargetLocal;
          if (rig.secondaryTargetsLocal.length > 0 && checkCycle > 0.68) {
            const secIdx =
              Math.floor(elapsedTime * 0.22 + rig.index) % rig.secondaryTargetsLocal.length;
            targetLocal = rig.secondaryTargetsLocal[secIdx];
          }

          _lookTargetWorld.copy(targetLocal).applyMatrix4(rig.stationGroup.matrixWorld);
          activeHead.getWorldPosition(_bonePos);
          _lookDirLocal
            .subVectors(_lookTargetWorld, _bonePos)
            .applyQuaternion(_rootWorldQuatInv)
            .normalize();

          const desiredYaw = THREE.MathUtils.clamp(
            Math.atan2(_lookDirLocal.x, Math.max(0.15, _lookDirLocal.z)),
            -0.55,
            0.55
          );
          const desiredPitch = THREE.MathUtils.clamp(
            -Math.asin(THREE.MathUtils.clamp(_lookDirLocal.y, -0.75, 0.75)),
            -0.25,
            0.48
          );

          const saccadeYaw = Math.sin(elapsedTime * 2.7 + phase) * 0.025;
          const qaNod = gdRoleIdx === 3 ? Math.sin(elapsedTime * 2.2) * 0.045 : 0;

          if (rig.neckBone && rig.headBone && rig.neckBone !== rig.headBone) {
            rig.neckBone.rotateY((desiredYaw + saccadeYaw) * 0.42);
            rig.neckBone.rotateX((desiredPitch + qaNod) * 0.42);
            rig.headBone.rotateY((desiredYaw + saccadeYaw) * 0.58);
            rig.headBone.rotateX((desiredPitch + qaNod) * 0.58);
          } else {
            activeHead.rotateY(desiredYaw + saccadeYaw);
            activeHead.rotateX(desiredPitch + qaNod);
          }
        }
      }
    };

    const detectBonesByPosition = (
      bones: THREE.Bone[],
      root: THREE.Object3D
    ): Partial<Record<'hips' | 'spine' | 'head' | 'leftUpLeg' | 'rightUpLeg' | 'leftLeg' | 'rightLeg' | 'leftArm' | 'rightArm' | 'leftForeArm' | 'rightForeArm', THREE.Bone>> => {
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const minY = box.min.y;
      const height = Math.max(box.max.y - minY, 0.01);
      const centerX = (box.min.x + box.max.x) * 0.5;

      const bonePos = new THREE.Vector3();
      const entries = bones.map((b) => {
        b.getWorldPosition(bonePos);
        return {
          bone: b,
          ny: (bonePos.y - minY) / height,
          bx: bonePos.x - centerX,
          hasChildBone: Boolean(getPrimaryChildBone(b)),
        };
      });

      const pickClosest = (
        candidates: typeof entries,
        targetNy: number
      ): THREE.Bone | undefined => {
        if (candidates.length === 0) return undefined;
        candidates.sort((a, b) => Math.abs(a.ny - targetNy) - Math.abs(b.ny - targetNy));
        return candidates[0].bone;
      };

      const leftThigh = pickClosest(
        entries.filter((e) => e.hasChildBone && e.ny < 0.52 && e.bx > 0.03),
        0.48
      );
      const rightThigh = pickClosest(
        entries.filter((e) => e.hasChildBone && e.ny < 0.52 && e.bx < -0.03),
        0.48
      );
      const leftArm = pickClosest(
        entries.filter((e) => e.hasChildBone && e.ny >= 0.65 && e.ny <= 0.88 && e.bx > 0.14),
        0.78
      );
      const rightArm = pickClosest(
        entries.filter((e) => e.hasChildBone && e.ny >= 0.65 && e.ny <= 0.88 && e.bx < -0.14),
        0.78
      );

      return {
        hips: pickClosest(
          entries.filter((e) => e.ny >= 0.45 && e.ny <= 0.58 && Math.abs(e.bx) < 0.08),
          0.52
        ),
        spine: pickClosest(
          entries.filter((e) => e.hasChildBone && e.ny > 0.56 && e.ny < 0.78 && Math.abs(e.bx) < 0.08),
          0.65
        ),
        head: pickClosest(
          entries.filter((e) => e.ny >= 0.84 && Math.abs(e.bx) < 0.08),
          0.9
        ),
        leftUpLeg: leftThigh,
        rightUpLeg: rightThigh,
        leftLeg: leftThigh ? getPrimaryChildBone(leftThigh) ?? undefined : undefined,
        rightLeg: rightThigh ? getPrimaryChildBone(rightThigh) ?? undefined : undefined,
        leftArm,
        rightArm,
        leftForeArm: leftArm ? getPrimaryChildBone(leftArm) ?? undefined : undefined,
        rightForeArm: rightArm ? getPrimaryChildBone(rightArm) ?? undefined : undefined,
      };
    };

    const applySeatedPoseToRig = (
      clonedScene: THREE.Object3D,
      options: {
        stationGroup: THREE.Group;
        primaryTargetLocal: [number, number, number];
        secondaryTargetsLocal: [number, number, number][];
        isConference: boolean;
        index: number;
        lockPoseEveryFrame: boolean;
      }
    ): SeatedRigHandle | null => {
      const bones = collectRigBones(clonedScene);
      if (bones.length === 0) return null;

      const fallbackPos = detectBonesByPosition(bones, clonedScene);

      const leftUpLeg =
        findBoneByPatterns(bones, [
          'leftupleg',
          'upleg_l',
          'thigh_l',
          'upper_leg_l',
          'l_thigh',
          'left_upper_leg',
        ]) ?? fallbackPos.leftUpLeg ?? null;
      const rightUpLeg =
        findBoneByPatterns(bones, [
          'rightupleg',
          'upleg_r',
          'thigh_r',
          'upper_leg_r',
          'r_thigh',
          'right_upper_leg',
        ]) ?? fallbackPos.rightUpLeg ?? null;

      const leftLeg =
        findBoneByPatterns(bones, [
          'leftleg',
          'leg_l',
          'calf_l',
          'shin_l',
          'lower_leg_l',
          'l_calf',
          'left_lower_leg',
        ]) ??
        (leftUpLeg ? getPrimaryChildBone(leftUpLeg) : null) ??
        fallbackPos.leftLeg ??
        null;
      const rightLeg =
        findBoneByPatterns(bones, [
          'rightleg',
          'leg_r',
          'calf_r',
          'shin_r',
          'lower_leg_r',
          'r_calf',
          'right_lower_leg',
        ]) ??
        (rightUpLeg ? getPrimaryChildBone(rightUpLeg) : null) ??
        fallbackPos.rightLeg ??
        null;

      const leftArm =
        findBoneByPatterns(bones, [
          'leftarm',
          'arm_l',
          'upperarm_l',
          'upper_arm_l',
          'l_upperarm',
          'left_upper_arm',
        ]) ?? fallbackPos.leftArm ?? null;
      const rightArm =
        findBoneByPatterns(bones, [
          'rightarm',
          'arm_r',
          'upperarm_r',
          'upper_arm_r',
          'r_upperarm',
          'right_upper_arm',
        ]) ?? fallbackPos.rightArm ?? null;

      const leftForeArm =
        findBoneByPatterns(bones, [
          'leftforearm',
          'forearm_l',
          'lowerarm_l',
          'lower_arm_l',
          'l_forearm',
          'left_lower_arm',
        ]) ??
        (leftArm ? getPrimaryChildBone(leftArm) : null) ??
        fallbackPos.leftForeArm ??
        null;
      const rightForeArm =
        findBoneByPatterns(bones, [
          'rightforearm',
          'forearm_r',
          'lowerarm_r',
          'lower_arm_r',
          'r_forearm',
          'right_lower_arm',
        ]) ??
        (rightArm ? getPrimaryChildBone(rightArm) : null) ??
        fallbackPos.rightForeArm ??
        null;

      const spineBone =
        findBoneByPatterns(bones, ['spine', 'spine1', 'chest', 'torso']) ??
        fallbackPos.spine ??
        null;
      const neckBone = findBoneByPatterns(bones, ['neck']) ?? null;
      const headBone =
        findBoneByPatterns(bones, ['head', 'neck']) ?? fallbackPos.head ?? null;
      const hipsBone =
        findBoneByPatterns(bones, ['hips', 'pelvis', 'root']) ??
        fallbackPos.hips ??
        null;

      const leftHand =
        findBoneByPatterns(bones, ['lefthand', 'hand_l', 'wrist_l', 'l_hand']) ??
        (leftForeArm ? getPrimaryChildBone(leftForeArm) : null) ??
        null;
      const rightHand =
        findBoneByPatterns(bones, ['righthand', 'hand_r', 'wrist_r', 'r_hand']) ??
        (rightForeArm ? getPrimaryChildBone(rightForeArm) : null) ??
        null;

      const restQuats = new Map<THREE.Bone, THREE.Quaternion>();
      for (const b of [
        spineBone,
        neckBone,
        headBone,
        leftUpLeg,
        rightUpLeg,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm,
        leftForeArm,
        rightForeArm,
        leftHand,
        rightHand,
      ]) {
        if (b && !restQuats.has(b)) {
          restQuats.set(b, b.quaternion.clone());
        }
      }

      const rig: SeatedRigHandle = {
        root: clonedScene,
        stationGroup: options.stationGroup,
        baseRootY: 0,
        hipsBone,
        spineBone,
        neckBone,
        headBone,
        leftUpLeg,
        rightUpLeg,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm,
        leftForeArm,
        rightForeArm,
        leftHand,
        rightHand,
        footBone: findBoneByPatterns(bones, [
          'lefttoebase',
          'righttoebase',
          'leftfoot',
          'rightfoot',
          'foot_l',
          'foot_r',
        ]),
        restQuats,
        primaryTargetLocal: new THREE.Vector3(...options.primaryTargetLocal),
        secondaryTargetsLocal: options.secondaryTargetsLocal.map(
          (t) => new THREE.Vector3(...t)
        ),
        isConference: options.isConference,
        index: options.index,
        lockPoseEveryFrame: options.lockPoseEveryFrame,
      };

      applySeatedJointAngles(rig, 0, 0);
      seatedRigs.push(rig);
      return rig;
    };

    // Vertex-level seating deformation for static / unrigged .GLB meshes (0 bones)
    // Operates in normalized 1.72m meter space before placing/rotating at the chair slot
    const smoothstep = (edge0: number, edge1: number, x: number): number => {
      const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
      return t * t * (3 - 2 * t);
    };

    const deformStaticMeshToSeated = (root: THREE.Object3D) => {
      const prevPos = root.position.clone();
      const prevRot = root.rotation.clone();
      root.position.set(0, 0, 0);
      root.rotation.set(0, 0, 0);
      root.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(root);
      const minY = box.min.y;
      const height = Math.max(box.max.y - minY, 0.01);
      const centerX = (box.min.x + box.max.x) * 0.5;

      const v = new THREE.Vector3();
      const meshToMeter = new THREE.Matrix4();
      const meterToMesh = new THREE.Matrix4();

      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.geometry?.attributes?.position) {
          const geo = obj.geometry.clone();
          obj.geometry = geo;

          meshToMeter.copy(obj.matrixWorld);
          meterToMesh.copy(meshToMeter).invert();

          const pos = geo.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i).applyMatrix4(meshToMeter);
            const yn = (v.y - minY) / height;

            if (yn > 0.5) {
              // Rigid upper body + head: drop hips cleanly onto seat cushion without shearing
              v.y -= 0.42;

              // Smoothly tuck outer arms inward & forward above tabletop (never touching chest)
              const dx = v.x - centerX;
              const armMask =
                smoothstep(0.15, 0.24, Math.abs(dx)) *
                smoothstep(0.5, 0.58, yn) *
                (1 - smoothstep(0.72, 0.8, yn));
              if (armMask > 0.001) {
                v.x = centerX + dx * (1 - 0.32 * armMask);
                v.z += 0.24 * armMask;
                v.y = Math.max(v.y, minY + 0.78 + (yn - 0.55) * 0.34);
              }
            } else if (yn >= 0.28) {
              // Thighs: bend smoothly forward along +Z onto seat cushion (y ~ 0.48)
              const t = (0.5 - yn) / 0.22;
              v.z += Math.sin(t * Math.PI * 0.5) * 0.36;
              v.y = minY + 0.48 - t * 0.04;
            } else {
              // Shins & shoes: drop vertically in front of chair (y = 0.01..0.44)
              v.z += 0.36;
              v.y = minY + 0.01 + (yn / 0.28) * 0.43;
            }

            v.applyMatrix4(meterToMesh);
            pos.setXYZ(i, v.x, v.y, v.z);
          }

          pos.needsUpdate = true;
          geo.computeVertexNormals();
          geo.computeBoundingBox();
          geo.computeBoundingSphere();
        }
      });

      root.position.copy(prevPos);
      root.rotation.copy(prevRot);
      root.updateMatrixWorld(true);
    };

    const computePosedMinMaxY = (root: THREE.Object3D): { minY: number; maxY: number } => {
      let minY = Infinity;
      let maxY = -Infinity;
      const v = new THREE.Vector3();

      root.traverse((obj) => {
        if (obj instanceof THREE.SkinnedMesh && obj.geometry?.attributes?.position) {
          const pos = obj.geometry.attributes.position;
          const step = Math.max(1, Math.floor(pos.count / 450));
          for (let i = 0; i < pos.count; i += step) {
            v.fromBufferAttribute(pos, i);
            obj.applyBoneTransform(i, v);
            v.applyMatrix4(obj.matrixWorld);
            if (v.y < minY) minY = v.y;
            if (v.y > maxY) maxY = v.y;
          }
        } else if (obj instanceof THREE.Mesh && obj.geometry?.attributes?.position) {
          const pos = obj.geometry.attributes.position;
          const step = Math.max(1, Math.floor(pos.count / 200));
          for (let i = 0; i < pos.count; i += step) {
            v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
            if (v.y < minY) minY = v.y;
            if (v.y > maxY) maxY = v.y;
          }
        }
      });

      if (!Number.isFinite(minY)) {
        const b = new THREE.Box3().setFromObject(root);
        return { minY: b.min.y, maxY: b.max.y };
      }
      return { minY, maxY };
    };

    const findSafeSeatedClip = (animations: THREE.AnimationClip[]): THREE.AnimationClip | null => {
      if (!animations || animations.length === 0) return null;
      const bannedRegex = /(run|walk|jog|sprint|jump|locomotion)/i;
      const seatedRegex = /(sit|type|typing|talk|idle_sit)/i;

      const candidate = animations.find(
        (clip) => !bannedRegex.test(clip.name) && seatedRegex.test(clip.name)
      );
      if (!candidate) return null;

      // Mask out hip translation & leg tracks so character stays locked in chair
      const masked = candidate.clone();
      masked.tracks = masked.tracks.filter((track) => {
        const tName = track.name.toLowerCase();
        if (/^(hips|pelvis|root)\.position/.test(tName) || /\.(hips|pelvis|root)\.position/.test(tName)) {
          return false;
        }
        if (/(upleg|thigh|leg|calf|shin|foot|toe)/.test(tName)) {
          return false;
        }
        return true;
      });
      return masked.tracks.length > 0 ? masked : null;
    };

    void (async () => {
      const [manRiggedGltf, womanGltf] = await Promise.all([
        loadOptionalGltf('/assets/service/man-in-t-shirt-rigged.glb'),
        loadOptionalGltf('/assets/service/business-woman.glb'),
      ]);

      if (isDisposed) return;

      const devGltf = manRiggedGltf ?? womanGltf;
      const teamPrimary = womanGltf ?? devGltf;
      const teamSecondary = manRiggedGltf ?? teamPrimary;
      const box = new THREE.Box3();
      const size = new THREE.Vector3();
      const hipsWorldPos = new THREE.Vector3();
      const headWorldPos = new THREE.Vector3();

      for (const slot of characterSlots) {
        const sourceGltf =
          slot.modelType === 'team'
            ? slot.index % 2 === 0
              ? teamPrimary
              : teamSecondary
            : devGltf;
        if (!sourceGltf?.scene) continue;

        // Remove temporary fallback figure once real .glb model mounts
        slot.parent.remove(slot.fallback.group);
        const fbIdx = fallbackPeople.indexOf(slot.fallback);
        if (fbIdx !== -1) fallbackPeople.splice(fbIdx, 1);

        const cloned = SkeletonUtils.clone(sourceGltf.scene);
        cloned.scale.setScalar(1);
        cloned.updateMatrixWorld(true);

        // Calibrate shadows & sRGB color space on all Mesh/SkinnedMesh textures
        cloned.traverse((obj) => {
          if (obj instanceof THREE.Mesh || obj instanceof THREE.SkinnedMesh) {
            obj.castShadow = false;
            obj.receiveShadow = true;
            obj.frustumCulled = true;
            obj.geometry?.computeBoundingSphere();
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const mat of mats) {
              if (!mat) continue;
              if ('map' in mat && mat.map instanceof THREE.Texture) {
                mat.map.colorSpace = THREE.SRGBColorSpace;
                mat.map.needsUpdate = true;
              }
              if ('emissiveMap' in mat && mat.emissiveMap instanceof THREE.Texture) {
                mat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
                mat.emissiveMap.needsUpdate = true;
              }
            }
          }
        });

        const safeClip = findSafeSeatedClip(sourceGltf.animations);
        const isStaticOrFilteredOut = !safeClip;

        // Measure Box3 height at scale=1 and normalize uniformly (1.72 for standing rigs, 1.28 for seated clips)
        box.setFromObject(cloned);
        box.getSize(size);
        const rawHeight = Math.max(size.y, 0.01);
        const targetHeight = safeClip ? 1.28 : 1.72;
        const uniformScale = targetHeight / rawHeight;
        cloned.scale.setScalar(uniformScale);

        const [sx, sy, sz] = slot.position;
        // Position 0.12 units forward from backrest face (-0.1925 + 0.12 = -0.0725 local +Z)
        // unless the chair was already offset 0.14 units behind the character's spine.
        const seatForwardOffset = slot.skipSeatForwardOffset ? 0 : -0.0725;
        const alignedX = sx + Math.sin(slot.yaw) * seatForwardOffset;
        const alignedZ = sz + Math.cos(slot.yaw) * seatForwardOffset;

        cloned.position.set(alignedX, sy, alignedZ);
        cloned.rotation.y = slot.yaw;

        // Apply universal seated bone pose if rigged; otherwise vertex-deform static mesh to seated
        const rig = applySeatedPoseToRig(cloned, {
          stationGroup: slot.parent,
          primaryTargetLocal: slot.primaryTargetLocal,
          secondaryTargetsLocal: slot.secondaryTargetsLocal,
          isConference: slot.modelType === 'team',
          index: slot.index,
          lockPoseEveryFrame: isStaticOrFilteredOut,
        });

        if (!rig) {
          deformStaticMeshToSeated(cloned);
        }

        // Add to parent before world matrix measurement so station transforms are included
        slot.parent.add(cloned);
        cloned.updateMatrixWorld(true);

        // Ground feet cleanly at y = 0.01 and verify hips sit on chair cushion (y = 0.46)
        const posedBounds = computePosedMinMaxY(cloned);
        cloned.position.y += 0.01 - posedBounds.minY;
        cloned.updateMatrixWorld(true);

        if (rig?.hipsBone) {
          rig.hipsBone.getWorldPosition(hipsWorldPos);
          // Elevate hips slightly onto cushion (y = 0.48) so shoulders & elbows clear tabletop (y = 0.79)
          if (hipsWorldPos.y < 0.44 || hipsWorldPos.y > 0.58) {
            cloned.position.y += 0.48 - hipsWorldPos.y;
            cloned.updateMatrixWorld(true);
          }
          rig.baseRootY = cloned.position.y;
        } else if (!rig) {
          staticSeatedPeople.push({
            root: cloned,
            baseY: cloned.position.y,
            baseYaw: slot.yaw,
            index: slot.index,
          });
        } else {
          rig.baseRootY = cloned.position.y;
        }

        if (safeClip) {
          const mixer = new THREE.AnimationMixer(cloned);
          const action = mixer.clipAction(safeClip);
          action.play();
          const speed = 0.9 + ((slot.index * 0.032) % 0.16);
          mixer.timeScale = speed;
          mixer.setTime(slot.index * 1.45);
          mixers.push({ mixer, root: cloned });
        }

        // Anchor Station 04 overhead role badge directly above this character's seated head top (max.y + 0.35)
        if (slot.modelType === 'team') {
          const badgeIdx = slot.index - 3;
          const badge = roleBadges[badgeIdx];
          if (badge) {
            badge.headBone = rig?.headBone ?? null;
            badge.characterRoot = cloned;
            const finalBounds = computePosedMinMaxY(cloned);
            if (rig?.headBone) {
              rig.headBone.getWorldPosition(headWorldPos);
              slot.parent.worldToLocal(headWorldPos);
              badge.basePos.set(headWorldPos.x, finalBounds.maxY + 0.35, headWorldPos.z);
            } else {
              badge.basePos.set(alignedX, finalBounds.maxY + 0.35, alignedZ);
            }
          }
        }

        clonedRoots.push(cloned);
      }
      renderer.shadowMap.needsUpdate = true;
      readyCbRef.current?.();
    })();

    // ============================================================
    // POV WALKING PATH & VR HEAD-LOOK PARALLAX
    // ============================================================
    const headLook = { targetYaw: 0, targetPitch: 0, yaw: 0, pitch: 0 };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || isCoarsePointer || reducedMotion) return;
      const rect = mount.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5) * 2;
      headLook.targetYaw = -nx * THREE.MathUtils.degToRad(7);
      headLook.targetPitch = -ny * THREE.MathUtils.degToRad(4);
    };
    const onPointerLeave = () => {
      headLook.targetYaw = 0;
      headLook.targetPitch = 0;
    };

    if (!isCoarsePointer && !reducedMotion) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      mount.addEventListener('pointerleave', onPointerLeave);
    }

    const handleResize = () => {
      const rect = mount.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = w < 768 ? 62 : 52;
      camera.updateProjectionMatrix();
    };
    handleResize();

    const ro = new ResizeObserver(handleResize);
    ro.observe(mount);

    let rafId = 0;
    let isVisible = false;
    const clock = new THREE.Clock();
    let lastTime = performance.now();
    let elapsed = 0;
    let bobPhase = 0;
    let lastReportedStation: number | null = null;
    let lastReportedWalking = false;

    const desiredPos = new THREE.Vector3().copy(POV_STOPS[0].pos);
    const desiredLook = new THREE.Vector3().copy(POV_STOPS[0].lookAt);
    const prevCamPos = new THREE.Vector3().copy(POV_STOPS[0].pos);
    const lookDir = new THREE.Vector3();
    const lookEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    const tempQuat = new THREE.Quaternion();
    const tempRenderPos = new THREE.Vector3();
    const tempFinalTarget = new THREE.Vector3();
    const tempForward = new THREE.Vector3(0, 0, -1);
    const FORWARD_AXIS = new THREE.Vector3(0, 0, -1);
    let isDirectJumping = false;
    let smoothProgress = scrollProgressRef.current ?? 0;

    // Continuous CatmullRomCurve3 corridor splines between POV stops (avoids partition clipping & linear corners)
    const corridorWaypoints: THREE.Vector3[] = [
      new THREE.Vector3(0, 1.64, 0.2),
      new THREE.Vector3(0, 1.64, -4.6),
      new THREE.Vector3(0, 1.64, -10.2),
      new THREE.Vector3(0, 1.68, -15.4),
    ];
    const corridorLookWaypoints: THREE.Vector3[] = [
      new THREE.Vector3(-0.6, 1.35, -3.5),
      new THREE.Vector3(0.4, 1.32, -7.8),
      new THREE.Vector3(-0.4, 1.32, -13.2),
      new THREE.Vector3(0, 1.24, -19.5),
    ];
    const segmentPosCurves = corridorWaypoints.map((mid, i) => {
      const a = POV_STOPS[i];
      const b = POV_STOPS[i + 1];
      return new THREE.CatmullRomCurve3(
        [a.pos.clone(), mid.clone(), b.pos.clone()],
        false,
        'centripetal'
      );
    });
    const segmentLookCurves = corridorLookWaypoints.map((mid, i) => {
      const a = POV_STOPS[i];
      const b = POV_STOPS[i + 1];
      return new THREE.CatmullRomCurve3(
        [a.lookAt.clone(), mid.clone(), b.lookAt.clone()],
        false,
        'centripetal'
      );
    });

    // Pre-compile all studio materials/shaders on mount for locked 60fps transitions
    renderer.compile(scene, camera);

    jumpHandlerRef.current = (stationIdx: number) => {
      const stop = POV_STOPS.find((s) => s.stationIdx === stationIdx);
      if (!stop) return;

      smoothProgress = (stop.pStart + stop.pEnd) * 0.5;

      let destPosX = stop.pos.x;
      let destPosY = stop.pos.y;
      let destPosZ = stop.pos.z;
      let destLookX = stop.lookAt.x;
      let destLookY = stop.lookAt.y;
      let destLookZ = stop.lookAt.z;

      if (stationIdx === 3) {
        const portalStop = POV_STOPS[4];
        destPosX = portalStop.pos.x;
        destPosY = portalStop.pos.y;
        destPosZ = portalStop.pos.z;
        destLookX = portalStop.lookAt.x;
        destLookY = portalStop.lookAt.y;
        destLookZ = portalStop.lookAt.z;
      }

      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(currentLookAt);

      if (reducedMotion) {
        camera.position.set(destPosX, destPosY, destPosZ);
        currentLookAt.set(destLookX, destLookY, destLookZ);
        isDirectJumping = false;
        return;
      }

      isDirectJumping = true;
      gsap.to(camera.position, {
        x: destPosX,
        y: destPosY,
        z: destPosZ,
        duration: 1.0,
        ease: 'power3.inOut',
        overwrite: 'auto',
        onComplete: () => {
          isDirectJumping = false;
        },
      });
      gsap.to(currentLookAt, {
        x: destLookX,
        y: destLookY,
        z: destLookZ,
        duration: 1.0,
        ease: 'power3.inOut',
        overwrite: 'auto',
      });
    };

    const samplePov = (progress: number) => {
      const p = Math.min(1, Math.max(0, progress));
      // Station 04: GD Conference Room Portal & gentle subtle arc (0.82 -> 1.00)
      if (p >= 0.82) {
        const arcT = Math.min(1, (p - 0.82) / 0.18);
        const smoothArc = arcT * arcT * arcT * (arcT * (arcT * 6 - 15) + 10);
        const theta = THREE.MathUtils.lerp(0, 0.36, smoothArc);
        const orbitRadius = 4.0;
        desiredPos.set(
          Math.sin(theta) * orbitRadius,
          1.78 + Math.sin(smoothArc * Math.PI) * 0.08,
          -21.2 + Math.cos(theta) * orbitRadius
        );
        desiredLook.set(Math.sin(theta) * 0.25, 1.18, -21.2);
        return 3;
      }

      for (let i = 0; i < POV_STOPS.length; i++) {
        const stop = POV_STOPS[i];
        if (p >= stop.pStart && p <= stop.pEnd) {
          desiredPos.copy(stop.pos);
          desiredLook.copy(stop.lookAt);
          return stop.stationIdx;
        }
        const next = POV_STOPS[i + 1];
        if (next && p > stop.pEnd && p < next.pStart) {
          const rawT = (p - stop.pEnd) / Math.max(next.pStart - stop.pEnd, 0.0001);
          const t = rawT * rawT * rawT * (rawT * (rawT * 6 - 15) + 10);
          const posCurve = segmentPosCurves[i];
          const lookCurve = segmentLookCurves[i];
          if (posCurve && lookCurve) {
            posCurve.getPoint(t, desiredPos);
            lookCurve.getPoint(t, desiredLook);
          } else {
            desiredPos.lerpVectors(stop.pos, next.pos, t);
            desiredLook.lerpVectors(stop.lookAt, next.lookAt, t);
          }
          return null;
        }
      }
      return null;
    };

    const tick = (now: number) => {
      if (!isVisible) {
        rafId = 0;
        return;
      }

      const dt = Math.max(0, Math.min((now - lastTime) / 1000, 0.05));
      lastTime = now;
      elapsed += dt;

      const rawProgress = scrollProgressRef.current ?? 0;
      const progressAlpha = reducedMotion ? 1 : 1 - Math.exp(-7.5 * dt);
      smoothProgress = THREE.MathUtils.lerp(smoothProgress, rawProgress, progressAlpha);
      const progress = smoothProgress;
      const targetStation = samplePov(progress);

      prevCamPos.copy(camera.position);
      if (!isDirectJumping) {
        const camLerp = reducedMotion ? 1 : 1 - Math.exp(-8.5 * dt);
        camera.position.lerp(desiredPos, camLerp);
        currentLookAt.lerp(desiredLook, camLerp);
      }

      const moveSpeed = camera.position.distanceTo(prevCamPos) / Math.max(dt, 0.008);
      const isWalking = moveSpeed > 0.35 && targetStation === null;
      if (isWalking !== lastReportedWalking) {
        lastReportedWalking = isWalking;
        walkingCbRef.current(isWalking);
      }

      // Subtle Walking Head-Bob
      let bobY = 0;
      let bobX = 0;
      if (!reducedMotion && moveSpeed > 0.12) {
        bobPhase += dt * Math.min(moveSpeed * 2.2, 11);
        const amp = Math.min(moveSpeed / 5.5, 1) * 0.025;
        bobY = Math.sin(bobPhase) * amp;
        bobX = Math.cos(bobPhase * 0.5) * amp * 0.5;
      }

      // Responsive VR Head-Look Parallax
      const headAlpha = reducedMotion ? 1 : 1 - Math.exp(-10 * dt);
      headLook.yaw = THREE.MathUtils.lerp(headLook.yaw, headLook.targetYaw, headAlpha);
      headLook.pitch = THREE.MathUtils.lerp(headLook.pitch, headLook.targetPitch, headAlpha);

      // Apply camera position + bob + head-look without per-frame allocations
      tempRenderPos.copy(camera.position);
      tempRenderPos.y += bobY;
      tempRenderPos.x += bobX;

      lookDir.subVectors(currentLookAt, tempRenderPos).normalize();
      tempQuat.setFromUnitVectors(FORWARD_AXIS, lookDir);
      lookEuler.setFromQuaternion(tempQuat, 'YXZ');
      lookEuler.y += headLook.yaw;
      lookEuler.x += headLook.pitch;

      tempForward.set(0, 0, -1).applyEuler(lookEuler).multiplyScalar(4);
      tempFinalTarget.copy(tempRenderPos).add(tempForward);
      camera.position.copy(tempRenderPos);
      camera.lookAt(tempFinalTarget);
      // Restore base position without bob for next frame
      camera.position.y -= bobY;
      camera.position.x -= bobX;

      // Proximity Arrival Detection
      let arrivedStation: number | null = null;
      if (targetStation !== null) {
        if (targetStation === 3) {
          if (camera.position.z < -16.4) {
            arrivedStation = 3;
          }
        } else {
          const stop = POV_STOPS.find((s) => s.stationIdx === targetStation);
          if (stop && camera.position.distanceTo(stop.pos) < 0.72) {
            arrivedStation = targetStation;
          }
        }
      }
      if (arrivedStation !== lastReportedStation) {
        lastReportedStation = arrivedStation;
        arrivalCbRef.current(arrivedStation);
      }

      // Proximity Warmth Boost (3000K Task Lights & Track Focus Beams)
      for (let i = 0; i < stationSpotLights.length; i++) {
        const targetInt = i === arrivedStation ? 2.4 : 0.9;
        stationSpotLights[i].intensity = THREE.MathUtils.lerp(
          stationSpotLights[i].intensity,
          targetInt,
          0.08
        );
      }
      for (let i = 0; i < trackConeMaterials.length; i++) {
        const isStationActive = i === arrivedStation;
        if (trackFocusLights[i]) {
          trackFocusLights[i].intensity = THREE.MathUtils.lerp(
            trackFocusLights[i].intensity,
            isStationActive ? 3.0 : 1.1,
            0.08
          );
        }
        const targetOpacity = isStationActive ? 0.042 : 0.015;
        for (const coneMat of trackConeMaterials[i]) {
          coneMat.opacity = THREE.MathUtils.lerp(coneMat.opacity, targetOpacity, 0.08);
        }
      }
      const gdTargetInt = arrivedStation === 3 ? 2.4 : 0.9;
      for (const gdLight of gdPendantLights) {
        gdLight.intensity = THREE.MathUtils.lerp(gdLight.intensity, gdTargetInt, 0.08);
      }

      // Throttled 4 FPS Live Telemetry Updates (only for active/approached station)
      const activeScreenStation = arrivedStation ?? targetStation;
      if (!reducedMotion && activeScreenStation !== null) {
        for (const ctrl of liveScreens) {
          if (ctrl.stationIndex === activeScreenStation) {
            ctrl.update(elapsed);
          }
        }
      }

      // Ceiling Fan Continuous Smooth Rotation (0.85 rad/s, paused on reduced motion)
      if (!reducedMotion) {
        for (const rotor of fanRotors) {
          rotor.rotation.y += 0.85 * dt;
        }
      }

      // Advance Real .GLB Character AnimationMixers, Fallback Micro-Animations & Server LEDs
      if (!reducedMotion) {
        const mixerDelta = Math.min(clock.getDelta(), 0.05);
        for (const entry of mixers) {
          entry.mixer.update(mixerDelta);
        }

        const gdSpeakerIdx = Math.floor(elapsed / 3.2) % 5;

        // Maintain exact seated joint angles every frame before render
        for (const rig of seatedRigs) {
          applySeatedJointAngles(rig, elapsed, gdSpeakerIdx);
        }

        // Subtle 0.26Hz breathing + typing/glance micro-motion for vertex-deformed static seated characters
        for (const sp of staticSeatedPeople) {
          const spPhase = sp.index * 1.8;
          const breath = Math.sin(elapsed * (0.26 * Math.PI * 2) + spPhase) * 0.008;
          const typingPulse = Math.sin(elapsed * 11.5 + spPhase) * 0.002;
          sp.root.position.y = sp.baseY + breath + typingPulse;
          sp.root.rotation.y = sp.baseYaw + Math.sin(elapsed * 0.55 + spPhase) * 0.07;
          sp.root.rotation.x = 0.04 + Math.sin(elapsed * 1.1 + spPhase) * 0.012;
        }

        for (const fb of fallbackPeople) {
          // Gentle 0.28Hz breathing
          fb.torsoGroup.position.y =
            0.5 + Math.sin(elapsed * (0.28 * Math.PI * 2) + fb.offset) * 0.007;

          if (!fb.isConference) {
            // Subtle natural typing hand movements + monitor glance
            fb.leftArm.rotation.x = Math.sin(elapsed * 8.5 + fb.offset) * 0.04;
            fb.rightArm.rotation.x = Math.cos(elapsed * 9.2 + fb.offset) * 0.04;
            fb.headGroup.rotation.y = Math.sin(elapsed * 0.6 + fb.offset) * 0.14;
          } else {
            // Calm head turns & subtle conversational gestures during GD discussion
            const localIdx = Math.round(fb.offset / 1.2) % 5;
            const isSpeaker = localIdx === gdSpeakerIdx;
            const targetYaw = isSpeaker
              ? Math.sin(elapsed * 1.8) * 0.22
              : (localIdx - gdSpeakerIdx) * 0.1;
            fb.headGroup.rotation.y = THREE.MathUtils.lerp(
              fb.headGroup.rotation.y,
              targetYaw,
              0.05
            );
            fb.rightArm.rotation.x = THREE.MathUtils.lerp(
              fb.rightArm.rotation.x,
              isSpeaker ? -0.18 + Math.sin(elapsed * 3.5) * 0.1 : 0,
              0.06
            );
          }
        }

        const activeLed = Math.floor(elapsed * 4) % rackLeds.length;
        rackLeds.forEach((led, idx) => {
          led.scale.x = idx === activeLed ? 1.15 : 0.65;
        });
      }

      // Scroll-Driven Overhead Role Badges (0.80 -> 0.98) anchored to seated head world pos
      roleBadges.forEach((badge, idx) => {
        if (badge.headBone) {
          badge.headBone.getWorldPosition(tempFinalTarget);
          st4.worldToLocal(tempFinalTarget);
          badge.basePos.x = tempFinalTarget.x;
          badge.basePos.z = tempFinalTarget.z;
        }
        const startP = 0.8 + idx * 0.028;
        const endP = startP + 0.04;
        const targetReveal = Math.min(1, Math.max(0, (progress - startP) / (endP - startP)));
        badge.currentScale = reducedMotion
          ? targetReveal
          : THREE.MathUtils.lerp(badge.currentScale, targetReveal, 0.1);

        const s = badge.currentScale;
        badge.sprite.scale.set(0.84 * s, 0.21 * s, 1);
        badge.material.opacity = s;

        const hoverY = !reducedMotion && s > 0.05 ? Math.sin(elapsed * 2.2 + idx * 1.1) * 0.03 : 0;
        badge.sprite.position.set(
          badge.basePos.x,
          badge.basePos.y + hoverY,
          badge.basePos.z
        );
      });

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible && !rafId) {
          lastTime = performance.now();
          rafId = requestAnimationFrame(tick);
        }
      },
      { threshold: 0.01 }
    );
    io.observe(mount);

    return () => {
      isDisposed = true;
      jumpHandlerRef.current = null;
      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(currentLookAt);
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      if (!isCoarsePointer && !reducedMotion) {
        window.removeEventListener('pointermove', onPointerMove);
        mount.removeEventListener('pointerleave', onPointerLeave);
      }

      for (const entry of mixers) {
        entry.mixer.stopAllAction();
        entry.mixer.uncacheRoot(entry.root);
      }
      mixers.length = 0;
      seatedRigs.length = 0;
      staticSeatedPeople.length = 0;
      for (const root of clonedRoots) {
        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh || obj instanceof THREE.SkinnedMesh) {
            obj.geometry?.dispose();
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              if (!m) continue;
              for (const val of Object.values(m)) {
                if (val instanceof THREE.Texture) val.dispose();
              }
              m.dispose();
            }
          }
        });
      }
      dracoLoader.dispose();

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
        }
      });
      for (const d of disposables) {
        d.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [scrollProgressRef]);

  useEffect(() => {
    if (!jumpTarget) return;
    jumpHandlerRef.current?.(jumpTarget.stationIdx);
  }, [jumpTarget]);

  return <div ref={mountRef} className={`w-full h-full ${className}`} aria-hidden="true" />;
}
