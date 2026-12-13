import {
  COSMIC_PALETTES,
  type AudioAnalysisData,
  type CameraViewId,
  type CosmicPalette,
  type CosmicPaletteId,
} from '../types/universe';

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface GalaxyStar {
  radius: number;
  baseAngle: number;
  yOffset: number;
  size: number;
  layer: 'core' | 'inner' | 'outer' | 'nebula';
  brightness: number;
  twinklePhase: number;
}

interface DeepStar {
  x: number;
  y: number;
  z: number;
  size: number;
  phase: number;
  tint: string;
}

interface Meteor {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  length: number;
}

interface PlanetDef {
  index: number;
  center: Vec3;
  cameraOffset: Vec3;
  bobSpeed: number;
  bobPhase: number;
  bobAmp: number;
  radius: number;
  bodyHighlight: string;
  bodyMid: string;
  bodyDark: string;
  atmosphere: string;
  bandColors: string[];
  style: 'ringed-giant' | 'ocean' | 'volcanic' | 'ice' | 'mars' | 'gold' | 'violet';
  ring?: {
    innerScale: number;
    outerScale: number;
    tiltX: number;
    tiltZ: number;
    colorA: string;
    colorB: string;
  };
  moons?: Array<{
    distance: number;
    speed: number;
    radius: number;
    color: string;
    phase: number;
  }>;
}

// Exact original PLANET_ANCHORS from universeScene.ts
const PLANET_DEFS: PlanetDef[] = [
  {
    index: 0,
    center: { x: 74.0, y: 9.0, z: 48.0 },
    cameraOffset: { x: -13.5, y: 5.8, z: 17.0 },
    bobSpeed: 0.45,
    bobPhase: 0,
    bobAmp: 0.45,
    radius: 4.8,
    bodyHighlight: '#ffe5bf',
    bodyMid: '#c88c5c',
    bodyDark: '#3d241c',
    atmosphere: '#ffd6a1',
    bandColors: ['rgba(255,226,184,0.34)', 'rgba(173,104,64,0.32)', 'rgba(240,185,126,0.28)'],
    style: 'ringed-giant',
    ring: {
      innerScale: 1.42,
      outerScale: 2.38,
      tiltX: 0.34,
      tiltZ: -0.26,
      colorA: 'rgba(245,214,168,0.62)',
      colorB: 'rgba(196,158,255,0.28)',
    },
    moons: [
      { distance: 10.6, speed: 0.3, radius: 0.72, color: '#dbe4f8', phase: 0.6 },
      { distance: 13.8, speed: -0.2, radius: 0.56, color: '#fde68a', phase: 3.1 },
    ],
  },
  {
    index: 1,
    center: { x: -82.0, y: 11.5, z: 44.0 },
    cameraOffset: { x: 11.5, y: 4.6, z: 13.0 },
    bobSpeed: 0.5,
    bobPhase: 1.57,
    bobAmp: 0.4,
    radius: 3.9,
    bodyHighlight: '#9ce8ff',
    bodyMid: '#2466cc',
    bodyDark: '#0a1c4a',
    atmosphere: '#62c4ff',
    bandColors: ['rgba(68,214,164,0.45)', 'rgba(255,255,255,0.34)', 'rgba(54,190,148,0.35)'],
    style: 'ocean',
    moons: [{ distance: 7.4, speed: 0.28, radius: 0.7, color: '#cbd5e1', phase: 1.4 }],
  },
  {
    index: 2,
    center: { x: 32.0, y: -9.0, z: -86.0 },
    cameraOffset: { x: -10.5, y: 4.8, z: -12.0 },
    bobSpeed: 0.4,
    bobPhase: 1.2,
    bobAmp: 0.4,
    radius: 3.5,
    bodyHighlight: '#ff8a5b',
    bodyMid: '#6b2220',
    bodyDark: '#1c090a',
    atmosphere: '#ff5d3a',
    bandColors: ['rgba(255,140,48,0.65)', 'rgba(255,72,38,0.5)', 'rgba(255,204,92,0.45)'],
    style: 'volcanic',
    ring: {
      innerScale: 1.38,
      outerScale: 1.82,
      tiltX: 0.32,
      tiltZ: 0.22,
      colorA: 'rgba(255,122,74,0.46)',
      colorB: 'rgba(180,58,36,0.22)',
    },
  },
  {
    index: 3,
    center: { x: -48.0, y: -10.5, z: -78.0 },
    cameraOffset: { x: 11.5, y: 5.0, z: -13.0 },
    bobSpeed: 0.42,
    bobPhase: 0.8,
    bobAmp: 0.4,
    radius: 4.1,
    bodyHighlight: '#b9fff4',
    bodyMid: '#26a99a',
    bodyDark: '#0b2d38',
    atmosphere: '#5ef2db',
    bandColors: ['rgba(182,255,244,0.35)', 'rgba(42,148,186,0.32)', 'rgba(128,245,222,0.28)'],
    style: 'ice',
    ring: {
      innerScale: 1.38,
      outerScale: 1.98,
      tiltX: 0.42,
      tiltZ: 0.24,
      colorA: 'rgba(156,247,238,0.48)',
      colorB: 'rgba(84,185,224,0.22)',
    },
    moons: [{ distance: 8.6, speed: 0.26, radius: 0.65, color: '#cffafe', phase: 2.2 }],
  },
  {
    index: 4,
    center: { x: 90.0, y: -7.0, z: -24.0 },
    cameraOffset: { x: -10.0, y: 4.0, z: 10.5 },
    bobSpeed: 0.48,
    bobPhase: 2.1,
    bobAmp: 0.35,
    radius: 3.1,
    bodyHighlight: '#ffbe94',
    bodyMid: '#b84f34',
    bodyDark: '#36130e',
    atmosphere: '#ff8e6b',
    bandColors: ['rgba(244,166,118,0.32)', 'rgba(150,52,32,0.38)', 'rgba(255,235,220,0.35)'],
    style: 'mars',
    moons: [
      { distance: 6.2, speed: 0.42, radius: 0.42, color: '#e2e8f0', phase: 0.4 },
      { distance: 8.0, speed: -0.31, radius: 0.36, color: '#cbd5e1', phase: 2.8 },
    ],
  },
  {
    index: 5,
    center: { x: -94.0, y: 6.0, z: -20.0 },
    cameraOffset: { x: 11.0, y: 4.8, z: 12.5 },
    bobSpeed: 0.38,
    bobPhase: 1.5,
    bobAmp: 0.4,
    radius: 3.7,
    bodyHighlight: '#fff4c4',
    bodyMid: '#d6993a',
    bodyDark: '#472a0b',
    atmosphere: '#ffd87a',
    bandColors: ['rgba(255,245,196,0.42)', 'rgba(218,148,48,0.32)', 'rgba(255,224,138,0.32)'],
    style: 'gold',
    ring: {
      innerScale: 1.35,
      outerScale: 1.88,
      tiltX: 0.28,
      tiltZ: -0.35,
      colorA: 'rgba(255,228,154,0.52)',
      colorB: 'rgba(245,172,78,0.22)',
    },
  },
  {
    index: 6,
    center: { x: 10.0, y: 14.0, z: 96.0 },
    cameraOffset: { x: -12.0, y: 5.4, z: -14.0 },
    bobSpeed: 0.44,
    bobPhase: 3.0,
    bobAmp: 0.45,
    radius: 4.5,
    bodyHighlight: '#e8d0ff',
    bodyMid: '#7948c8',
    bodyDark: '#200f42',
    atmosphere: '#b68aff',
    bandColors: ['rgba(232,202,255,0.34)', 'rgba(116,66,204,0.36)', 'rgba(222,118,192,0.28)'],
    style: 'violet',
    moons: [{ distance: 9.8, speed: 0.24, radius: 0.72, color: '#e9d5ff', phase: 4.1 }],
  },
];

// Exact original camera presets from universeScene.ts
const GALAXY_CAM_POS: Vec3 = { x: 0, y: 54, z: 124 };
const CORE_CAM_POS: Vec3 = { x: 0, y: 9.5, z: 28.0 };

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const n = Number.parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function rgba(rgb: [number, number, number], alpha: number): string {
  return `rgba(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function damp(current: number, target: number, lambda: number, delta: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * delta));
}

function sphericalFromOffset(offset: Vec3): { yaw: number; pitch: number; dist: number } {
  const dist = Math.hypot(offset.x, offset.y, offset.z) || 1;
  const pitch = Math.asin(Math.max(-0.99, Math.min(0.99, offset.y / dist)));
  const yaw = Math.atan2(offset.x, offset.z);
  return { yaw, pitch, dist };
}

export class FallbackUniverse2DController {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sampleAudio: (delta: number) => AudioAnalysisData;
  private onPlanetClick?: (index: number) => void;

  private activeView: CameraViewId;
  private focusedPlanetIndex = 0;

  private targetPalette: CosmicPalette;
  private bgRgb: [number, number, number];
  private coreRgb: [number, number, number];
  private innerRgb: [number, number, number];
  private outerRgb: [number, number, number];
  private nebulaRgb: [number, number, number];
  private atmoRgb: [number, number, number];

  // Camera position/target matching OrbitControls in universeScene.ts
  private camPos: Vec3 = { ...GALAXY_CAM_POS };
  private camTarget: Vec3 = { x: 0, y: 0, z: 0 };
  private desiredCamPos: Vec3 = { ...GALAXY_CAM_POS };
  private desiredCamTarget: Vec3 = { x: 0, y: 0, z: 0 };
  private cameraTransitioning = false;

  private voyageAngle = 0;
  private cinemaTimer = 0;
  private cinemaStage = 0;

  // Exact original swirl phase & star rotation from universeScene.ts
  private galaxySwirlPhase = 0;
  private starRotationY = 0;
  private meteorCooldown = 0;

  private userDragging = false;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private galaxyStars: GalaxyStar[] = [];
  private deepStars: DeepStar[] = [];
  private meteors: Meteor[] = [];
  private lastPlanetScreens: Array<{ index: number; x: number; y: number; r: number; depth: number }> = [];

  private width = 1;
  private height = 1;
  private dpr = 1;
  private elapsed = 0;
  private lastFrameMs = 0;
  private rafId = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    sampleAudio: (delta: number) => AudioAnalysisData,
    initialPalette: CosmicPaletteId,
    initialView: CameraViewId,
    onPlanetClick?: (planetIndex: number) => void,
  ) {
    this.container = container;
    this.sampleAudio = sampleAudio;
    this.onPlanetClick = onPlanetClick;
    this.activeView = initialView;

    const pal = COSMIC_PALETTES[initialPalette] ?? COSMIC_PALETTES.somoni;
    this.targetPalette = pal;
    this.bgRgb = hexToRgb(pal.backgroundHex);
    this.coreRgb = hexToRgb(pal.coreColor);
    this.innerRgb = hexToRgb(pal.innerArmColor);
    this.outerRgb = hexToRgb(pal.outerArmColor);
    this.nebulaRgb = hexToRgb(pal.nebulaAccent);
    this.atmoRgb = hexToRgb(pal.atmosphereColor);

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'block h-full w-full cursor-grab active:cursor-grabbing';
    this.canvas.setAttribute('aria-label', 'Interaktiv 3D koinot sahnasi');
    container.appendChild(this.canvas);

    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D canvas context unavailable');
    }
    this.ctx = ctx;

    this.buildStarfields();
    this.handleResize();
    this.setCameraView(initialView, true);

    window.addEventListener('resize', this.handleResize);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });

    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  private buildStarfields(): void {
    // 4-arm spiral galaxy matching buildSpiralGalaxyAndNebula() in universeScene.ts
    const armCount = 4;
    for (let i = 0; i < 2400; i++) {
      const t = Math.pow(Math.random(), 1.38);
      const radius = 3.0 + t * 122;
      const arm = i % armCount;
      const spiralTwist = radius * 0.058;
      const spread = (Math.random() - 0.5) * (0.42 + t * 1.1);
      const baseAngle = (arm / armCount) * Math.PI * 2 + spiralTwist + spread;
      const thickness = (1 - t * 0.72) * 7.5 + 1.2;
      const yOffset = (Math.random() - 0.5) * 2 * thickness * Math.random();

      let layer: GalaxyStar['layer'] = 'outer';
      if (radius < 20) layer = 'core';
      else if (radius < 58) layer = Math.random() < 0.18 ? 'nebula' : 'inner';
      else layer = Math.random() < 0.14 ? 'nebula' : 'outer';

      this.galaxyStars.push({
        radius,
        baseAngle,
        yOffset,
        size: layer === 'nebula' ? 2.4 + Math.random() * 4.0 : 0.75 + Math.random() * 1.75,
        layer,
        brightness: 0.45 + Math.random() * 0.55,
        twinklePhase: Math.random() * Math.PI * 2,
      });
    }

    // Deep cosmos background stars
    const tints = ['#ffffff', '#dbeafe', '#fef3c7', '#e9d5ff', '#bae6fd'];
    for (let i = 0; i < 420; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 380 + Math.random() * 160;
      this.deepStars.push({
        x: r * Math.sin(phi) * Math.cos(theta),
        y: r * Math.cos(phi),
        z: r * Math.sin(phi) * Math.sin(theta),
        size: 0.6 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        tint: tints[i % tints.length],
      });
    }

    for (let i = 0; i < 6; i++) {
      this.meteors.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        length: 80,
      });
    }
  }

  public setPalette(id: CosmicPaletteId): void {
    this.targetPalette = COSMIC_PALETTES[id] ?? COSMIC_PALETTES.somoni;
  }

  public setCameraView(view: CameraViewId, immediate = false): void {
    this.activeView = view;
    if (view === 'voyage') {
      this.cameraTransitioning = false;
      this.cinemaTimer = 0;
      this.cinemaStage = 0;
      return;
    }
    if (view === 'planet') {
      this.focusPlanet(this.focusedPlanetIndex, immediate);
      return;
    }

    const pos = view === 'core' ? CORE_CAM_POS : GALAXY_CAM_POS;
    this.desiredCamPos = { ...pos };
    this.desiredCamTarget = { x: 0, y: 0, z: 0 };

    if (immediate) {
      this.camPos = { ...this.desiredCamPos };
      this.camTarget = { ...this.desiredCamTarget };
      this.cameraTransitioning = false;
    } else {
      this.cameraTransitioning = true;
    }
  }

  public focusPlanet(index: number, immediate = false): void {
    const safeIdx = ((index % PLANET_DEFS.length) + PLANET_DEFS.length) % PLANET_DEFS.length;
    this.focusedPlanetIndex = safeIdx;
    this.activeView = 'planet';

    const p = PLANET_DEFS[safeIdx];
    this.desiredCamTarget = { ...p.center };
    this.desiredCamPos = {
      x: p.center.x + p.cameraOffset.x,
      y: p.center.y + p.cameraOffset.y,
      z: p.center.z + p.cameraOffset.z,
    };

    if (immediate) {
      this.camPos = { ...this.desiredCamPos };
      this.camTarget = { ...this.desiredCamTarget };
      this.cameraTransitioning = false;
    } else {
      this.cameraTransitioning = true;
    }
  }

  private getPlanetWorldPos(p: PlanetDef, t: number, bass: number): Vec3 {
    const y =
      p.center.y +
      Math.sin(t * p.bobSpeed + p.bobPhase) * (p.bobAmp + bass * 0.35);
    return { x: p.center.x, y, z: p.center.z };
  }

  private getCameraVectors(): {
    pos: Vec3;
    forward: Vec3;
    right: Vec3;
    up: Vec3;
    fovScale: number;
  } {
    const pos = this.camPos;
    const fx = this.camTarget.x - pos.x;
    const fy = this.camTarget.y - pos.y;
    const fz = this.camTarget.z - pos.z;
    const fLen = Math.hypot(fx, fy, fz) || 1;
    const forward = { x: fx / fLen, y: fy / fLen, z: fz / fLen };

    // Right = normalize(forward x worldUp(0,1,0))
    const rx = -forward.z;
    const rz = forward.x;
    const rLen = Math.hypot(rx, rz) || 1;
    const right = { x: rx / rLen, y: 0, z: rz / rLen };

    // Up = right x forward
    const up = {
      x: right.y * forward.z - right.z * forward.y,
      y: right.z * forward.x - right.x * forward.z,
      z: right.x * forward.y - right.y * forward.x,
    };

    // Match PerspectiveCamera(fov=56deg)
    const fovScale = (this.height * 0.5) / Math.tan((56 * Math.PI) / 360);
    return { pos, forward, right, up, fovScale };
  }

  private project(
    world: Vec3,
    cam: ReturnType<FallbackUniverse2DController['getCameraVectors']>,
  ): { x: number; y: number; depth: number; scale: number } | null {
    const dx = world.x - cam.pos.x;
    const dy = world.y - cam.pos.y;
    const dz = world.z - cam.pos.z;

    const depth = dx * cam.forward.x + dy * cam.forward.y + dz * cam.forward.z;
    if (depth <= 1.2) return null;

    const cx = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
    const cy = dx * cam.up.x + dy * cam.up.y + dz * cam.up.z;

    const scale = cam.fovScale / depth;
    return {
      x: this.width * 0.5 + cx * scale,
      y: this.height * 0.5 - cy * scale,
      depth,
      scale,
    };
  }

  private spawnMeteor(): void {
    const slot = this.meteors.find((m) => !m.active);
    if (!slot) return;
    slot.active = true;
    slot.x = Math.random() * this.width * 0.9;
    slot.y = Math.random() * this.height * 0.45;
    const angle = 0.35 + Math.random() * 0.45;
    const speed = 520 + Math.random() * 340;
    slot.vx = Math.cos(angle) * speed;
    slot.vy = Math.sin(angle) * speed;
    slot.life = 0;
    slot.maxLife = 0.55 + Math.random() * 0.45;
    slot.length = 70 + Math.random() * 85;
  }

  private drawPlanetRingHalf(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    screenRadius: number,
    ring: NonNullable<PlanetDef['ring']>,
    frontHalf: boolean,
  ): void {
    const startAngle = frontHalf ? 0 : Math.PI;
    const endAngle = frontHalf ? Math.PI : Math.PI * 2;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ring.tiltZ);

    const layers = 4;
    for (let i = 0; i < layers; i++) {
      const frac = i / (layers - 1);
      const rx = screenRadius * (ring.innerScale + (ring.outerScale - ring.innerScale) * frac);
      const ry = rx * ring.tiltX;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, startAngle, endAngle);
      ctx.strokeStyle = i % 2 === 0 ? ring.colorA : ring.colorB;
      ctx.lineWidth = Math.max(1.1, screenRadius * 0.15);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPlanet(
    ctx: CanvasRenderingContext2D,
    p: PlanetDef,
    worldPos: Vec3,
    screen: { x: number; y: number; depth: number; scale: number },
    audio: AudioAnalysisData,
    cam: ReturnType<FallbackUniverse2DController['getCameraVectors']>,
  ): void {
    const r = Math.max(2.2, p.radius * screen.scale * (1 + audio.bass * 0.035));
    if (
      screen.x + r * 3 < 0 ||
      screen.x - r * 3 > this.width ||
      screen.y + r * 3 < 0 ||
      screen.y - r * 3 > this.height
    ) {
      return;
    }

    this.lastPlanetScreens.push({
      index: p.index,
      x: screen.x,
      y: screen.y,
      r: Math.max(r * 1.25, 14),
      depth: screen.depth,
    });

    const coreProj = this.project({ x: 0, y: 0, z: 0 }, cam);
    let lx = -0.42;
    let ly = -0.35;
    if (coreProj) {
      const ddx = coreProj.x - screen.x;
      const ddy = coreProj.y - screen.y;
      const len = Math.hypot(ddx, ddy) || 1;
      lx = (ddx / len) * 0.42;
      ly = (ddy / len) * 0.42;
    }

    if (p.ring) {
      this.drawPlanetRingHalf(ctx, screen.x, screen.y, r, p.ring, false);
    }

    const halo = ctx.createRadialGradient(screen.x, screen.y, r * 0.86, screen.x, screen.y, r * 1.46);
    halo.addColorStop(0, `${p.atmosphere}55`);
    halo.addColorStop(0.55, `${p.atmosphere}20`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, r * 1.46, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, r, 0, Math.PI * 2);
    ctx.clip();

    const sphereGrad = ctx.createRadialGradient(
      screen.x + lx * r,
      screen.y + ly * r,
      r * 0.08,
      screen.x,
      screen.y,
      r * 1.05,
    );
    sphereGrad.addColorStop(0, p.bodyHighlight);
    sphereGrad.addColorStop(0.48, p.bodyMid);
    sphereGrad.addColorStop(1, p.bodyDark);
    ctx.fillStyle = sphereGrad;
    ctx.fillRect(screen.x - r, screen.y - r, r * 2, r * 2);

    if (r > 6) {
      const drift = (this.elapsed * 0.07 + p.index) % 1;
      ctx.save();
      ctx.translate(screen.x, screen.y);
      ctx.rotate(p.ring ? p.ring.tiltZ : -0.18 + p.index * 0.07);

      if (p.style === 'volcanic') {
        for (let b = 0; b < 5; b++) {
          const y = (-0.65 + b * 0.32) * r;
          ctx.strokeStyle = p.bandColors[b % p.bandColors.length];
          ctx.lineWidth = Math.max(1, r * 0.07);
          ctx.beginPath();
          ctx.moveTo(-r * 1.1, y);
          ctx.quadraticCurveTo(Math.sin(this.elapsed * 0.7 + b) * r * 0.3, y + r * 0.14, r * 1.1, y - r * 0.08);
          ctx.stroke();
        }
      } else {
        for (let b = 0; b < 5; b++) {
          const y = (-0.72 + b * 0.34 + Math.sin(drift * Math.PI * 2 + b) * 0.03) * r;
          ctx.fillStyle = p.bandColors[b % p.bandColors.length];
          ctx.beginPath();
          ctx.ellipse(0, y, r * 1.15, Math.max(1.5, r * 0.14), 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      const shadowGrad = ctx.createRadialGradient(
        screen.x + lx * r * 1.15,
        screen.y + ly * r * 1.15,
        r * 0.32,
        screen.x - lx * r * 0.65,
        screen.y - ly * r * 0.65,
        r * 1.35,
      );
      shadowGrad.addColorStop(0, 'rgba(0,0,0,0)');
      shadowGrad.addColorStop(0.65, 'rgba(2,4,12,0.22)');
      shadowGrad.addColorStop(1, 'rgba(2,4,12,0.78)');
      ctx.fillStyle = shadowGrad;
      ctx.fillRect(screen.x - r, screen.y - r, r * 2, r * 2);
    }

    ctx.strokeStyle = `${p.atmosphere}88`;
    ctx.lineWidth = Math.max(1, r * 0.055);
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, r - 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    if (p.ring) {
      this.drawPlanetRingHalf(ctx, screen.x, screen.y, r, p.ring, true);
    }

    if (p.moons) {
      for (const m of p.moons) {
        const mAngle = this.elapsed * (m.speed + Math.sign(m.speed) * audio.energy * 0.16) + m.phase;
        const moonPos: Vec3 = {
          x: worldPos.x + Math.cos(mAngle) * m.distance,
          y: worldPos.y + Math.sin(mAngle * 0.7) * m.distance * 0.22,
          z: worldPos.z + Math.sin(mAngle) * m.distance,
        };
        const moonScreen = this.project(moonPos, cam);
        if (moonScreen) {
          const mr = Math.max(1.1, m.radius * moonScreen.scale);
          ctx.fillStyle = m.color;
          ctx.beginPath();
          ctx.arc(moonScreen.x, moonScreen.y, mr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  private loop = (now: number): void => {
    if (this.disposed) return;

    const delta = Math.min(Math.max((now - this.lastFrameMs) / 1000, 0.001), 0.1);
    this.lastFrameMs = now;
    this.elapsed += delta;

    const audio = this.sampleAudio(delta);

    // Exact original palette lerp rate (3.2)
    const pLerp = 1 - Math.exp(-3.2 * delta);
    this.bgRgb = lerpRgb(this.bgRgb, hexToRgb(this.targetPalette.backgroundHex), pLerp);
    this.coreRgb = lerpRgb(this.coreRgb, hexToRgb(this.targetPalette.coreColor), pLerp);
    this.innerRgb = lerpRgb(this.innerRgb, hexToRgb(this.targetPalette.innerArmColor), pLerp);
    this.outerRgb = lerpRgb(this.outerRgb, hexToRgb(this.targetPalette.outerArmColor), pLerp);
    this.nebulaRgb = lerpRgb(this.nebulaRgb, hexToRgb(this.targetPalette.nebulaAccent), pLerp);
    this.atmoRgb = lerpRgb(this.atmoRgb, hexToRgb(this.targetPalette.atmosphereColor), pLerp);

    // Exact original swirl & background star speeds from universeScene.ts
    this.starRotationY += delta * (0.004 + audio.treble * 0.014 + audio.beat * 0.008);
    this.galaxySwirlPhase +=
      delta * (0.38 + audio.mid * 1.45 + audio.bass * 0.85 + audio.beat * 0.9);

    // Exact original camera update logic from universeScene.ts
    if (this.activeView === 'voyage') {
      this.voyageAngle += delta * (0.14 + audio.mid * 0.1 + audio.energy * 0.08);
      this.cinemaTimer += delta * (1.0 + audio.energy * 0.35);
      if (this.cinemaTimer >= 9.5) {
        this.cinemaTimer = 0;
        this.cinemaStage = (this.cinemaStage + 1) % (PLANET_DEFS.length + 1);
      }

      if (this.cinemaStage === PLANET_DEFS.length) {
        const r = 82 + Math.sin(this.voyageAngle * 0.6) * 20;
        const targetX = Math.cos(this.voyageAngle) * r;
        const targetZ = Math.sin(this.voyageAngle) * r;
        const targetY = 34.0 + Math.sin(this.voyageAngle * 0.9) * 14.0;
        this.camPos.x = damp(this.camPos.x, targetX, 1.8, delta);
        this.camPos.y = damp(this.camPos.y, targetY, 1.8, delta);
        this.camPos.z = damp(this.camPos.z, targetZ, 1.8, delta);
        this.camTarget.x = damp(this.camTarget.x, 0, 2.2, delta);
        this.camTarget.y = damp(this.camTarget.y, 0, 2.2, delta);
        this.camTarget.z = damp(this.camTarget.z, 0, 2.2, delta);
      } else {
        const anchor = PLANET_DEFS[this.cinemaStage];
        const baseDist = Math.hypot(
          anchor.cameraOffset.x,
          anchor.cameraOffset.y,
          anchor.cameraOffset.z,
        );
        const orbitAngle = this.voyageAngle * 1.15;
        const targetX = anchor.center.x + Math.cos(orbitAngle) * baseDist * 0.92;
        const targetZ = anchor.center.z + Math.sin(orbitAngle) * baseDist * 0.92;
        const targetY = anchor.center.y + 5.2 + Math.sin(orbitAngle * 0.8) * 3.4;
        this.camPos.x = damp(this.camPos.x, targetX, 1.65, delta);
        this.camPos.y = damp(this.camPos.y, targetY, 1.65, delta);
        this.camPos.z = damp(this.camPos.z, targetZ, 1.65, delta);
        this.camTarget.x = damp(this.camTarget.x, anchor.center.x, 2.1, delta);
        this.camTarget.y = damp(this.camTarget.y, anchor.center.y, 2.1, delta);
        this.camTarget.z = damp(this.camTarget.z, anchor.center.z, 2.1, delta);
      }
    } else if (this.cameraTransitioning) {
      const lambda = 4.2;
      this.camPos.x = damp(this.camPos.x, this.desiredCamPos.x, lambda, delta);
      this.camPos.y = damp(this.camPos.y, this.desiredCamPos.y, lambda, delta);
      this.camPos.z = damp(this.camPos.z, this.desiredCamPos.z, lambda, delta);
      this.camTarget.x = damp(this.camTarget.x, this.desiredCamTarget.x, lambda, delta);
      this.camTarget.y = damp(this.camTarget.y, this.desiredCamTarget.y, lambda, delta);
      this.camTarget.z = damp(this.camTarget.z, this.desiredCamTarget.z, lambda, delta);

      const dPos =
        (this.camPos.x - this.desiredCamPos.x) ** 2 +
        (this.camPos.y - this.desiredCamPos.y) ** 2 +
        (this.camPos.z - this.desiredCamPos.z) ** 2;
      const dTgt =
        (this.camTarget.x - this.desiredCamTarget.x) ** 2 +
        (this.camTarget.y - this.desiredCamTarget.y) ** 2 +
        (this.camTarget.z - this.desiredCamTarget.z) ** 2;
      if (dPos < 0.04 && dTgt < 0.04) {
        this.cameraTransitioning = false;
      }
    }

    // Exact original meteor burst timing from universeScene.ts
    this.meteorCooldown -= delta;
    if ((audio.beat > 0.42 && this.meteorCooldown <= 0) || this.meteorCooldown < -2.6) {
      const burstCount = audio.beat > 0.62 ? 2 : 1;
      for (let b = 0; b < burstCount; b++) {
        this.spawnMeteor();
      }
      this.meteorCooldown = audio.isActive ? 0.25 : 1.4;
    }

    this.render(delta, audio);
    this.rafId = window.requestAnimationFrame(this.loop);
  };

  private render(delta: number, audio: AudioAnalysisData): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const cam = this.getCameraVectors();

    // 1. Deep space backdrop
    ctx.fillStyle = rgba(this.bgRgb, 1);
    ctx.fillRect(0, 0, w, h);

    // Soft cosmic nebula wash centered on galactic core
    const coreProj = this.project({ x: 0, y: 0, z: 0 }, cam);
    if (coreProj) {
      const washR = Math.min(w, h) * (0.68 + audio.bass * 0.12);
      const wash = ctx.createRadialGradient(
        coreProj.x,
        coreProj.y,
        washR * 0.04,
        coreProj.x,
        coreProj.y,
        washR,
      );
      wash.addColorStop(0, rgba(this.innerRgb, 0.2 + audio.energy * 0.1));
      wash.addColorStop(0.45, rgba(this.outerRgb, 0.11));
      wash.addColorStop(0.76, rgba(this.nebulaRgb, 0.06));
      wash.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Deep sphere starfield with gentle original Y rotation
    const cosStar = Math.cos(this.starRotationY);
    const sinStar = Math.sin(this.starRotationY);
    for (const s of this.deepStars) {
      const rx = s.x * cosStar - s.z * sinStar;
      const rz = s.x * sinStar + s.z * cosStar;
      const proj = this.project({ x: rx, y: s.y, z: rz }, cam);
      if (!proj || proj.x < -4 || proj.x > w + 4 || proj.y < -4 || proj.y > h + 4) continue;
      const twinkle = 0.72 + 0.28 * Math.sin(this.elapsed * 1.9 + s.phase);
      ctx.globalAlpha = twinkle * 0.85;
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 3. Shooting meteors
    for (const m of this.meteors) {
      if (!m.active) continue;
      m.life += delta;
      if (m.life >= m.maxLife) {
        m.active = false;
        continue;
      }
      m.x += m.vx * delta;
      m.y += m.vy * delta;
      const alpha = Math.sin((m.life / m.maxLife) * Math.PI) * 0.85;
      const speed = Math.hypot(m.vx, m.vy) || 1;
      const tx = m.x - (m.vx / speed) * m.length;
      const ty = m.y - (m.vy / speed) * m.length;
      const grad = ctx.createLinearGradient(m.x, m.y, tx, ty);
      grad.addColorStop(0, `rgba(255,250,240,${alpha.toFixed(2)})`);
      grad.addColorStop(0.35, rgba(this.coreRgb, alpha * 0.55));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }

    // 4. Spiral galaxy stars & nebula dust using exact original Keplerian swirl formula
    const radialBreath = 1.0 + audio.bass * 0.08 + audio.beat * 0.05;
    for (const s of this.galaxyStars) {
      const normR = Math.min(1, s.radius / 125.0);
      const speed = 0.24 / (0.32 + normR * 1.35);
      const ang = s.baseAngle + this.galaxySwirlPhase * speed;
      const rWorld = s.radius * radialBreath;
      const armWave =
        Math.sin(s.baseAngle * 4.0 + this.galaxySwirlPhase * 0.8 + s.radius * 0.09) *
        (0.45 + audio.mid * 3.8 + audio.bass * 2.4) *
        (0.25 + normR * 0.75);

      const proj = this.project(
        {
          x: Math.cos(ang) * rWorld,
          y: s.yOffset + armWave,
          z: Math.sin(ang) * rWorld,
        },
        cam,
      );
      if (!proj || proj.x < -20 || proj.x > w + 20 || proj.y < -20 || proj.y > h + 20) {
        continue;
      }

      const sz = Math.max(
        0.55,
        Math.min(s.layer === 'nebula' ? 22 : 3.4, s.size * proj.scale * 0.14),
      );
      if (s.layer === 'nebula') {
        const alpha = 0.075 * s.brightness * (1 + audio.energy * 0.6);
        ctx.fillStyle = rgba(s.radius < 54 ? this.innerRgb : this.nebulaRgb, alpha);
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, sz * 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const twinkle = 0.72 + 0.28 * Math.sin(this.elapsed * 1.9 + s.twinklePhase);
        const rgb =
          s.layer === 'core'
            ? this.coreRgb
            : s.layer === 'inner'
              ? this.innerRgb
              : this.outerRgb;
        ctx.fillStyle = rgba(rgb, s.brightness * twinkle * 0.92);
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, sz, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Depth-sorted Galactic Core + Harmonic Spectrum Loop + 7 Anchored Planets
    type RenderItem =
      | { kind: 'core'; depth: number }
      | {
          kind: 'planet';
          depth: number;
          def: PlanetDef;
          world: Vec3;
          screen: { x: number; y: number; depth: number; scale: number };
        };

    const items: RenderItem[] = [];
    if (coreProj) {
      items.push({ kind: 'core', depth: coreProj.depth });
    }
    for (const def of PLANET_DEFS) {
      const world = this.getPlanetWorldPos(def, this.elapsed, audio.bass);
      const screen = this.project(world, cam);
      if (screen) {
        items.push({ kind: 'planet', depth: screen.depth, def, world, screen });
      }
    }

    items.sort((a, b) => b.depth - a.depth);
    this.lastPlanetScreens = [];

    for (const item of items) {
      if (item.kind === 'core' && coreProj) {
        this.drawGalacticCoreAndSpectrum(ctx, coreProj, audio, cam);
      } else if (item.kind === 'planet') {
        this.drawPlanet(ctx, item.def, item.world, item.screen, audio, cam);
      }
    }
  }

  private drawGalacticCoreAndSpectrum(
    ctx: CanvasRenderingContext2D,
    coreProj: { x: number; y: number; depth: number; scale: number },
    audio: AudioAnalysisData,
    cam: ReturnType<FallbackUniverse2DController['getCameraVectors']>,
  ): void {
    const coreR = Math.max(7, 11.5 * coreProj.scale * (1 + audio.bass * 0.14 + audio.beat * 0.1));

    const corona = ctx.createRadialGradient(
      coreProj.x,
      coreProj.y,
      coreR * 0.1,
      coreProj.x,
      coreProj.y,
      coreR * 3.4,
    );
    corona.addColorStop(0, 'rgba(255,253,245,0.98)');
    corona.addColorStop(0.2, rgba(this.coreRgb, 0.85));
    corona.addColorStop(0.48, rgba(this.innerRgb, 0.36));
    corona.addColorStop(0.78, rgba(this.nebulaRgb, 0.12));
    corona.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(coreProj.x, coreProj.y, coreR * 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.arc(coreProj.x, coreProj.y, coreR * 0.42, 0, Math.PI * 2);
    ctx.fill();

    // Smooth mirrored 128-segment harmonic 3D spectrum loop matching universeScene.ts
    const segments = 128;
    const baseRadius = 15.8;
    const bins = audio.bins;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= segments; i++) {
      const idx = i % segments;
      const mirrorIdx = idx < 64 ? idx : 127 - idx;
      const amp = bins[mirrorIdx] || 0;
      const angle = (idx / segments) * Math.PI * 2 + this.elapsed * 0.1;
      const idleWave = Math.sin(angle * 6 + this.elapsed * 1.4) * 0.24;
      const r = baseRadius + amp * 5.6 + idleWave;
      const y = (amp * 3.2 - 0.35) * Math.sin(angle * 4 + this.elapsed * 1.8);
      const pt = this.project({ x: Math.cos(angle) * r, y, z: Math.sin(angle) * r }, cam);
      if (!pt) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(pt.x, pt.y);
        started = true;
      } else {
        ctx.lineTo(pt.x, pt.y);
      }
    }
    ctx.strokeStyle = rgba(this.atmoRgb, 0.28 + audio.energy * 0.54);
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  private handleResize = (): void => {
    this.width = Math.max(this.container.clientWidth, window.innerWidth, 1);
    this.height = Math.max(this.container.clientHeight, window.innerHeight, 1);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.userDragging = true;
    this.cameraTransitioning = false;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.userDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    const offset: Vec3 = {
      x: this.camPos.x - this.camTarget.x,
      y: this.camPos.y - this.camTarget.y,
      z: this.camPos.z - this.camTarget.z,
    };
    const sph = sphericalFromOffset(offset);
    const nextYaw = sph.yaw - dx * 0.006;
    const nextPitch = Math.max(-1.35, Math.min(1.35, sph.pitch + dy * 0.006));
    const cosP = Math.cos(nextPitch);
    this.camPos.x = this.camTarget.x + Math.sin(nextYaw) * cosP * sph.dist;
    this.camPos.y = this.camTarget.y + Math.sin(nextPitch) * sph.dist;
    this.camPos.z = this.camTarget.z + Math.cos(nextYaw) * cosP * sph.dist;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.userDragging) return;
    this.userDragging = false;

    const moveDist = Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY);
    if (moveDist > 6) return;

    const rect = this.canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const sorted = [...this.lastPlanetScreens].sort((a, b) => a.depth - b.depth);
    for (const p of sorted) {
      if (Math.hypot(clickX - p.x, clickY - p.y) <= p.r) {
        this.focusPlanet(p.index, false);
        this.onPlanetClick?.(p.index);
        break;
      }
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.cameraTransitioning = false;
    const offset: Vec3 = {
      x: this.camPos.x - this.camTarget.x,
      y: this.camPos.y - this.camTarget.y,
      z: this.camPos.z - this.camTarget.z,
    };
    const dist = Math.hypot(offset.x, offset.y, offset.z) || 1;
    const nextDist = Math.max(6, Math.min(300, dist * (1 + Math.sign(e.deltaY) * 0.1)));
    const ratio = nextDist / dist;
    this.camPos.x = this.camTarget.x + offset.x * ratio;
    this.camPos.y = this.camTarget.y + offset.y * ratio;
    this.camPos.z = this.camTarget.z + offset.z * ratio;
  };

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    if (this.canvas.parentNode === this.container) {
      this.container.removeChild(this.canvas);
    }
  }
}
