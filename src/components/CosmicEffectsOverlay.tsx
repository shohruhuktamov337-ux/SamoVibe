import { useEffect, useRef } from 'react';
import {
  COSMIC_PALETTES,
  type AudioAnalysisData,
  type CosmicPaletteId,
  type RoomReactionEmoji,
  type VisualFxSettings,
} from '../types/universe';

export interface FloatingReactionBurst {
  id: string;
  emoji: RoomReactionEmoji;
  sender?: string;
}

interface CosmicEffectsOverlayProps {
  paletteId: CosmicPaletteId;
  visualFx: VisualFxSettings;
  sleepDimOpacity: number;
  reactionBurst: FloatingReactionBurst | null;
  getAudioSnapshot: () => AudioAnalysisData | null;
}

interface CometParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  hueColor: string;
}

interface FloatingReaction {
  emoji: string;
  sender?: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  life: number;
  maxLife: number;
  swayPhase: number;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function CosmicEffectsOverlay({
  paletteId,
  visualFx,
  sleepDimOpacity,
  reactionBurst,
  getAudioSnapshot,
}: CosmicEffectsOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paletteRef = useRef(COSMIC_PALETTES[paletteId]);
  paletteRef.current = COSMIC_PALETTES[paletteId];
  const visualFxRef = useRef(visualFx);
  visualFxRef.current = visualFx;
  const getAudioRef = useRef(getAudioSnapshot);
  getAudioRef.current = getAudioSnapshot;

  const particlesRef = useRef<CometParticle[]>([]);
  const reactionsRef = useRef<FloatingReaction[]>([]);
  const lastBurstIdRef = useRef<string | null>(null);

  // Spawn floating cosmic reactions whenever a new burst arrives
  useEffect(() => {
    if (!reactionBurst || reactionBurst.id === lastBurstIdRef.current) return;
    lastBurstIdRef.current = reactionBurst.id;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const baseX = w * (0.24 + Math.random() * 0.52);

    // Spawn 1 hero reaction with sender name + 2 trailing mini sparkles
    reactionsRef.current.push({
      emoji: reactionBurst.emoji,
      sender: reactionBurst.sender,
      x: baseX,
      y: h - 70,
      vx: (Math.random() - 0.5) * 24,
      vy: -(95 + Math.random() * 45),
      scale: 1,
      life: 0,
      maxLife: 3.2,
      swayPhase: Math.random() * Math.PI * 2,
    });
    for (let i = 0; i < 2; i++) {
      reactionsRef.current.push({
        emoji: reactionBurst.emoji,
        x: baseX + (Math.random() - 0.5) * 70,
        y: h - 55 + Math.random() * 20,
        vx: (Math.random() - 0.5) * 35,
        vy: -(75 + Math.random() * 55),
        scale: 0.68 + Math.random() * 0.2,
        life: 0,
        maxLife: 2.4 + Math.random() * 0.6,
        swayPhase: Math.random() * Math.PI * 2,
      });
    }
    if (reactionsRef.current.length > 48) {
      reactionsRef.current.splice(0, reactionsRef.current.length - 48);
    }
  }, [reactionBurst]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let lastX = -1;
    let lastY = -1;

    const spawnStardust = (x: number, y: number, speed: number, burstCount: number) => {
      if (!visualFxRef.current.cometTrail || reducedMotion) return;
      const p = paletteRef.current;
      const colors = [p.coreColor, p.innerArmColor, p.nebulaAccent, p.atmosphereColor];
      for (let i = 0; i < burstCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const mag = 12 + Math.random() * (28 + Math.min(speed * 1.4, 90));
        particlesRef.current.push({
          x: x + (Math.random() - 0.5) * 6,
          y: y + (Math.random() - 0.5) * 6,
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag,
          size: 1.4 + Math.random() * 2.8,
          alpha: 0.72 + Math.random() * 0.25,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.55,
          hueColor: colors[Math.floor(Math.random() * colors.length)],
        });
      }
      if (particlesRef.current.length > 180) {
        particlesRef.current.splice(0, particlesRef.current.length - 180);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!visualFxRef.current.cometTrail || reducedMotion) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('aside, header, [role="dialog"]')) return;
      const dx = lastX >= 0 ? e.clientX - lastX : 0;
      const dy = lastY >= 0 ? e.clientY - lastY : 0;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        spawnStardust(e.clientX, e.clientY, dist, dist > 26 ? 3 : 2);
        lastX = e.clientX;
        lastY = e.clientY;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!visualFxRef.current.cometTrail || reducedMotion) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('aside, header, [role="dialog"]')) return;
      spawnStardust(e.clientX, e.clientY, 55, 10);
      lastX = e.clientX;
      lastY = e.clientY;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const delta = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += delta;

      ctx.clearRect(0, 0, width, height);

      const palette = paletteRef.current;
      const audio = getAudioRef.current();
      const bass = audio?.bass ?? 0;
      const mid = audio?.mid ?? 0;
      const treble = audio?.treble ?? 0;
      const energy = audio?.energy ?? 0;

      // 1. Subtle rhythm-reactive aurora horizon ribbons (top & bottom edges)
      if (visualFxRef.current.auroraWaves && !reducedMotion) {
        const waveStrength = 0.085 + energy * 0.14 + bass * 0.08;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        for (let band = 0; band < 2; band++) {
          const isTop = band === 0;
          const baseY = isTop ? height * 0.045 : height * 0.965;
          const amp = (14 + mid * 24 + bass * 18) * (isTop ? 1 : -1);
          const colorHex = isTop ? palette.atmosphereColor : palette.nebulaAccent;

          const grad = ctx.createLinearGradient(0, isTop ? 0 : height - 120, 0, isTop ? 130 : height);
          grad.addColorStop(0, hexToRgba(colorHex, isTop ? waveStrength : 0));
          grad.addColorStop(0.5, hexToRgba(palette.innerArmColor, waveStrength * 0.45));
          grad.addColorStop(1, hexToRgba(colorHex, isTop ? 0 : waveStrength));

          ctx.beginPath();
          ctx.moveTo(0, isTop ? 0 : height);
          const steps = 28;
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const x = t * width;
            const y =
              baseY +
              Math.sin(t * 5.2 + elapsed * (0.55 + treble * 0.4) + band * 1.9) * amp +
              Math.cos(t * 2.8 - elapsed * 0.35) * (amp * 0.45);
            ctx.lineTo(x, y);
          }
          ctx.lineTo(width, isTop ? 0 : height);
          ctx.closePath();
          ctx.fillStyle = grad;
          ctx.fill();
        }
        ctx.restore();
      }

      // 2. Interactive pointer comet stardust particles
      const particles = particlesRef.current;
      if (particles.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.life += delta;
          if (pt.life >= pt.maxLife) {
            particles.splice(i, 1);
            continue;
          }
          pt.x += pt.vx * delta;
          pt.y += pt.vy * delta;
          pt.vx *= Math.pow(0.28, delta);
          pt.vy *= Math.pow(0.28, delta);

          const progress = pt.life / pt.maxLife;
          const fade = Math.sin(Math.min(1, progress) * Math.PI);
          const radius = pt.size * (1 - progress * 0.45);
          const alpha = pt.alpha * fade;

          const glow = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, radius * 3.2);
          glow.addColorStop(0, hexToRgba(pt.hueColor, alpha));
          glow.addColorStop(0.45, hexToRgba(pt.hueColor, alpha * 0.35));
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, radius * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 3. Floating cosmic room reactions
      const reactions = reactionsRef.current;
      if (reactions.length > 0) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = reactions.length - 1; i >= 0; i--) {
          const r = reactions[i];
          r.life += delta;
          if (r.life >= r.maxLife) {
            reactions.splice(i, 1);
            continue;
          }
          const progress = r.life / r.maxLife;
          r.x += (r.vx + Math.sin(elapsed * 3.2 + r.swayPhase) * 24) * delta;
          r.y += r.vy * delta;

          const alpha =
            progress < 0.14
              ? progress / 0.14
              : progress > 0.72
                ? Math.max(0, (1 - progress) / 0.28)
                : 1;
          const popScale =
            progress < 0.18
              ? 0.65 + (progress / 0.18) * 0.45
              : 1.1 - progress * 0.15;
          const sizePx = Math.round(28 * r.scale * popScale);

          ctx.globalAlpha = alpha;
          ctx.font = `${sizePx}px sans-serif`;
          ctx.fillText(r.emoji, r.x, r.y);

          if (r.sender) {
            ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
            ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
            ctx.fillText(r.sender.slice(0, 20), r.x, r.y + sizePx * 0.72);
          }
        }
        ctx.restore();
      }
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[5] h-full w-full"
      />
      {sleepDimOpacity > 0.005 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[6] bg-[#020308] transition-opacity duration-300"
          style={{ opacity: Math.min(0.88, sleepDimOpacity) }}
        />
      )}
    </>
  );
}
