import React, { useEffect, useRef } from 'react';

export interface CelebrationTriggerEvent {
  nonce: number;
  streak: number;
  grand?: boolean;
  kind?: 'correct' | 'wrong';
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  delay: number;
  trail: Array<{ x: number; y: number }>;
}

interface Spark {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  age: number;
  maxAge: number;
  drag: number;
  gravity: number;
  twinkleSeed: number;
}

interface ShockRing {
  x: number;
  y: number;
  color: string;
  age: number;
  maxAge: number;
  maxRadius: number;
  delay?: number;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  angle: number;
  spin: number;
  tilt: number;
  tiltSpeed: number;
  flutterPhase: number;
  age: number;
  maxAge: number;
}

interface FloatingGlyph {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'star' | 'note';
  glyph: string;
  color: string;
  size: number;
  angle: number;
  spin: number;
  gravity: number;
  flutterPhase: number;
  age: number;
  maxAge: number;
}

interface EdgeGlowPulse {
  age: number;
  maxAge: number;
  colorRgb: string;
  maxAlpha: number;
}

const PALETTE = [
  '#FBBF24', // Conservatory Gold
  '#34D399', // Emerald
  '#38BDF8', // Sky Sapphire
  '#F472B6', // Rose Pink
  '#A78BFA', // Amethyst
  '#FB923C', // Warm Tangerine
  '#FEF08A', // Champagne Spark
];

const WRONG_NOTE_PALETTE = ['#FDA4AF', '#FB7185', '#F2DCAC', '#FBBF24'];
const NOTE_GLYPHS = ['♪', '♫'];

function drawFivePointStar(
  ctx: CanvasRenderingContext2D,
  outerR: number,
  innerR: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

interface FireworkCelebrationOverlayProps {
  event: CelebrationTriggerEvent | null;
}

/**
 * Full-viewport non-blocking high-DPI Canvas 2D feedback overlay for the main 2D MİYO app:
 * - Correct answers: exploding fireworks, stars, musical notes & metallic confetti
 * - Wrong answers (Option 1 + 3): warm rose-amber edge glow wave, softly falling pale coral notes,
 *   gentle warm dust sparks, and a delayed golden guiding shimmer toward the highlighted right answer
 * Automatically stops its animation loop when idle (zero background CPU usage).
 */
export const FireworkCelebrationOverlay: React.FC<FireworkCelebrationOverlayProps> = ({
  event,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const activeRef = useRef<boolean>(false);
  const lastHandledNonceRef = useRef<number>(0);

  const rocketsRef = useRef<Rocket[]>([]);
  const sparksRef = useRef<Spark[]>([]);
  const ringsRef = useRef<ShockRing[]>([]);
  const confettiRef = useRef<ConfettiPiece[]>([]);
  const glyphsRef = useRef<FloatingGlyph[]>([]);
  const edgePulsesRef = useRef<EdgeGlowPulse[]>([]);

  // Keep canvas sized cleanly to viewport
  useEffect(() => {
    const syncSize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
    };

    syncSize();
    window.addEventListener('resize', syncSize);
    return () => {
      window.removeEventListener('resize', syncSize);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      activeRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!event || event.nonce === lastHandledNonceRef.current) return;
    lastHandledNonceRef.current = event.nonce;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const minDim = Math.min(w, h);
    const scale = Math.max(0.7, Math.min(1.25, minDim / 720));
    const isReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isWrong = event.kind === 'wrong';
    const isGrand = !isWrong && (Boolean(event.grand) || event.streak >= 3);

    const spawnBurst = (cx: number, cy: number, primaryColor: string, count: number, speedMult = 1) => {
      const secondaryColor = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      ringsRef.current.push({
        x: cx,
        y: cy,
        color: primaryColor,
        age: 0,
        maxAge: 0.62,
        maxRadius: (115 + Math.random() * 55) * scale * speedMult,
      });

      for (let i = 0; i < count; i++) {
        const isInner = i % 3 === 0;
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
        const speed =
          (isInner ? 120 + Math.random() * 110 : 210 + Math.random() * 195) *
          scale *
          speedMult;
        sparksRef.current.push({
          x: cx,
          y: cy,
          px: cx,
          py: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 24 * scale,
          color: i % 7 === 0 ? '#FFFBEB' : isInner ? secondaryColor : primaryColor,
          size: (isInner ? 2.6 : 3.4 + Math.random() * 1.8) * scale,
          age: 0,
          maxAge: 0.95 + Math.random() * 0.58,
          drag: 2.35,
          gravity: 215 * scale,
          twinkleSeed: Math.random() * 40,
        });
      }
    };

    if (isWrong) {
      // Option 1 + 3: Conservatory Warm Rose-Amber Edge Wave + Falling Pale Coral Notes + Golden Guiding Shimmer
      edgePulsesRef.current.push({
        age: 0,
        maxAge: 0.88,
        colorRgb: '244, 63, 94',
        maxAlpha: 0.24,
      });

      if (!isReducedMotion) {
        // Gentle rose-amber & delayed golden guiding rings
        ringsRef.current.push({
          x: w * 0.5,
          y: h * 0.44,
          color: '#FB7185',
          age: 0,
          maxAge: 0.72,
          maxRadius: 145 * scale,
        });
        ringsRef.current.push({
          x: w * 0.5,
          y: h * 0.62,
          color: '#E2C07D',
          age: 0,
          maxAge: 0.92,
          maxRadius: 175 * scale,
          delay: 0.26,
        });

        // 10 pale coral-amber musical notes drifting wistfully downward
        const noteCount = 10;
        for (let i = 0; i < noteCount; i++) {
          const frac = (i / (noteCount - 1)) * 2 - 1;
          glyphsRef.current.push({
            x: w * 0.5 + frac * w * 0.32 + (Math.random() - 0.5) * 30,
            y: h * 0.24 + Math.random() * h * 0.14,
            vx: frac * 28 * scale,
            vy: (35 + Math.random() * 55) * scale,
            kind: 'note',
            glyph: NOTE_GLYPHS[i % NOTE_GLYPHS.length],
            color: WRONG_NOTE_PALETTE[i % WRONG_NOTE_PALETTE.length],
            size: (20 + Math.random() * 10) * scale,
            angle: (Math.random() - 0.5) * 0.35,
            spin: (Math.random() - 0.5) * 1.4,
            gravity: 115 * scale,
            flutterPhase: Math.random() * Math.PI * 2,
            age: 0,
            maxAge: 1.45 + Math.random() * 0.45,
          });
        }

        // Soft drifting warm coral & golden dust embers
        for (let i = 0; i < 34; i++) {
          const sx = w * (0.18 + Math.random() * 0.64);
          const sy = h * (0.28 + Math.random() * 0.34);
          sparksRef.current.push({
            x: sx,
            y: sy,
            px: sx,
            py: sy,
            vx: (Math.random() - 0.5) * 75 * scale,
            vy: (15 + Math.random() * 75) * scale,
            color: i % 3 === 0 ? '#E2C07D' : '#FDA4AF',
            size: (2.0 + Math.random() * 1.6) * scale,
            age: 0,
            maxAge: 0.95 + Math.random() * 0.55,
            drag: 1.8,
            gravity: 95 * scale,
            twinkleSeed: Math.random() * 30,
          });
        }
      }
    } else if (isReducedMotion) {
      // Gentle, dignified single golden shimmer for prefers-reduced-motion
      spawnBurst(w * 0.5, h * 0.36, '#FBBF24', 24, 0.72);
    } else {
      // 1. Instant twin foreground chrysanthemum bursts (left & right of upper-center)
      spawnBurst(w * 0.32, h * 0.34, PALETTE[0], isGrand ? 64 : 52, 1.0);
      spawnBurst(w * 0.68, h * 0.32, PALETTE[1], isGrand ? 64 : 52, 1.0);

      // 2. Staggered rising firework rockets climbing across the viewport
      const rocketSpecs = [
        { xFrac: 0.2, targetYFrac: 0.24, color: PALETTE[2], delay: 0.06 },
        { xFrac: 0.8, targetYFrac: 0.25, color: PALETTE[3], delay: 0.14 },
        { xFrac: 0.5, targetYFrac: 0.2, color: PALETTE[0], delay: 0.22 },
        { xFrac: 0.38, targetYFrac: 0.28, color: PALETTE[4], delay: 0.34 },
      ];
      if (isGrand) {
        rocketSpecs.push(
          { xFrac: 0.63, targetYFrac: 0.23, color: PALETTE[5], delay: 0.42 },
          { xFrac: 0.5, targetYFrac: 0.3, color: PALETTE[6], delay: 0.52 }
        );
      }

      rocketSpecs.forEach((spec) => {
        const startX = w * spec.xFrac + (Math.random() - 0.5) * w * 0.06;
        const startY = h * 0.92;
        const targetY = h * (spec.targetYFrac + (Math.random() - 0.5) * 0.06);
        rocketsRef.current.push({
          x: startX,
          y: startY,
          vx: (Math.random() - 0.5) * 85 * scale,
          vy: -(880 + Math.random() * 220) * scale,
          targetY,
          color: spec.color,
          delay: spec.delay,
          trail: [],
        });
      });

      // 3. Tumbling metallic confetti ribbons shooting up from left & right cannons
      const confettiCount = isGrand ? 62 : 42;
      for (let i = 0; i < confettiCount; i++) {
        const fromLeft = i % 2 === 0;
        const originX = fromLeft ? w * 0.14 : w * 0.86;
        const originY = h * 0.62;
        const spreadAngle = fromLeft
          ? -Math.PI * 0.36 + (Math.random() - 0.5) * 0.65
          : -Math.PI * 0.64 + (Math.random() - 0.5) * 0.65;
        const speed = (320 + Math.random() * 380) * scale;
        confettiRef.current.push({
          x: originX + (Math.random() - 0.5) * 40,
          y: originY + (Math.random() - 0.5) * 36,
          vx: Math.cos(spreadAngle) * speed,
          vy: Math.sin(spreadAngle) * speed,
          w: (9 + Math.random() * 7) * scale,
          h: (4.5 + Math.random() * 3.5) * scale,
          color: PALETTE[i % PALETTE.length],
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 11,
          tilt: Math.random() * Math.PI,
          tiltSpeed: 5 + Math.random() * 7,
          flutterPhase: Math.random() * Math.PI * 2,
          age: 0,
          maxAge: 1.9 + Math.random() * 0.75,
        });
      }

      // 4. Gleaming golden 5-point stars & musical eighth-notes arcing across the center
      const starCount = isGrand ? 16 : 12;
      for (let i = 0; i < starCount; i++) {
        const frac = (i / Math.max(1, starCount - 1)) * 2 - 1;
        glyphsRef.current.push({
          x: w * 0.5 + frac * w * 0.24,
          y: h * 0.48 + (Math.random() - 0.5) * 50,
          vx: frac * (140 + Math.random() * 140) * scale,
          vy: -(240 + Math.random() * 210) * scale,
          kind: i % 3 === 0 ? 'note' : 'star',
          glyph: NOTE_GLYPHS[i % NOTE_GLYPHS.length],
          color: PALETTE[i % PALETTE.length],
          size: (i % 3 === 0 ? 22 + Math.random() * 10 : 10 + Math.random() * 7) * scale,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 5.5,
          gravity: 320 * scale,
          flutterPhase: 0,
          age: 0,
          maxAge: 1.55 + Math.random() * 0.5,
        });
      }
    }

    const startLoop = () => {
      if (activeRef.current) return;
      activeRef.current = true;
      lastTimeRef.current = performance.now();

      const tick = (now: number) => {
        const c = canvasRef.current;
        if (!c) {
          activeRef.current = false;
          return;
        }
        const ctx = c.getContext('2d');
        if (!ctx) {
          activeRef.current = false;
          return;
        }

        const dt = Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000));
        lastTimeRef.current = now;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const curScale = Math.max(0.7, Math.min(1.25, Math.min(vw, vh) / 720));

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, vw, vh);

        // 0. Soft Radial Edge Glow Pulses (gentle warm rose-amber frame wave on wrong answer)
        const pulses = edgePulsesRef.current;
        for (let i = pulses.length - 1; i >= 0; i--) {
          const p = pulses[i];
          p.age += dt;
          const t = p.age / p.maxAge;
          if (t >= 1) {
            pulses.splice(i, 1);
            continue;
          }
          const envelope = Math.sin(t * Math.PI);
          const alpha = p.maxAlpha * envelope;
          const outerR = Math.hypot(vw, vh) * 0.58;
          const innerR = outerR * 0.42;
          const grad = ctx.createRadialGradient(
            vw * 0.5,
            vh * 0.5,
            innerR,
            vw * 0.5,
            vh * 0.5,
            outerR
          );
          grad.addColorStop(0, `rgba(${p.colorRgb}, 0)`);
          grad.addColorStop(0.68, `rgba(${p.colorRgb}, ${(alpha * 0.35).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${p.colorRgb}, ${alpha.toFixed(3)})`);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, vw, vh);
        }

        // 1. Rockets
        const rockets = rocketsRef.current;
        for (let i = rockets.length - 1; i >= 0; i--) {
          const r = rockets[i];
          if (r.delay > 0) {
            r.delay -= dt;
            continue;
          }
          r.trail.push({ x: r.x, y: r.y });
          if (r.trail.length > 7) r.trail.shift();

          r.x += r.vx * dt;
          r.y += r.vy * dt;
          r.vy += 320 * curScale * dt;

          if (r.trail.length > 1) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = '#FEF3C7';
            ctx.lineCap = 'round';
            for (let j = 1; j < r.trail.length; j++) {
              const alpha = j / r.trail.length;
              ctx.globalAlpha = alpha * 0.85;
              ctx.lineWidth = (1.5 + alpha * 2.5) * curScale;
              ctx.beginPath();
              ctx.moveTo(r.trail[j - 1].x, r.trail[j - 1].y);
              ctx.lineTo(r.trail[j].x, r.trail[j].y);
              ctx.stroke();
            }
            ctx.fillStyle = r.color;
            ctx.globalAlpha = 1;
            ctx.beginPath();
            ctx.arc(r.x, r.y, 4 * curScale, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          if (r.y <= r.targetY || r.vy >= -40) {
            spawnBurst(r.x, r.y, r.color, 58, 1.05);
            rockets.splice(i, 1);
          }
        }

        // 2. Luminous Shockwave Rings
        const rings = ringsRef.current;
        if (rings.length > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let i = rings.length - 1; i >= 0; i--) {
            const ring = rings[i];
            if (ring.delay && ring.delay > 0) {
              ring.delay -= dt;
              continue;
            }
            ring.age += dt;
            const t = ring.age / ring.maxAge;
            if (t >= 1) {
              rings.splice(i, 1);
              continue;
            }
            const ease = 1 - Math.pow(1 - t, 3);
            const radius = 12 + ease * ring.maxRadius;
            ctx.strokeStyle = ring.color;
            ctx.globalAlpha = (1 - t) * 0.68;
            ctx.lineWidth = Math.max(1, (1 - t) * 5.2 * curScale);
            ctx.beginPath();
            ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }

        // 3. Firework Sparks & Soft Embers
        const sparks = sparksRef.current;
        if (sparks.length > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i];
            s.age += dt;
            const t = s.age / s.maxAge;
            if (t >= 1) {
              sparks.splice(i, 1);
              continue;
            }
            s.px = s.x;
            s.py = s.y;
            const damp = Math.exp(-s.drag * dt);
            s.vx *= damp;
            s.vy = s.vy * damp + s.gravity * dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;

            const twinkle = 0.78 + 0.22 * Math.sin(s.age * 38 + s.twinkleSeed);
            const alpha = Math.max(0, (1 - t * t) * twinkle);

            ctx.strokeStyle = s.color;
            ctx.globalAlpha = alpha * 0.82;
            ctx.lineWidth = Math.max(1, s.size * (1 - t * 0.45));
            ctx.beginPath();
            ctx.moveTo(s.px, s.py);
            ctx.lineTo(s.x, s.y);
            ctx.stroke();

            ctx.fillStyle = '#FFFBEB';
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(s.x, s.y, Math.max(0.8, s.size * 0.52 * (1 - t * 0.4)), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // 4. Fluttering Metallic Confetti Ribbons
        const confetti = confettiRef.current;
        for (let i = confetti.length - 1; i >= 0; i--) {
          const cf = confetti[i];
          cf.age += dt;
          const t = cf.age / cf.maxAge;
          if (t >= 1) {
            confetti.splice(i, 1);
            continue;
          }
          cf.vx *= Math.exp(-1.35 * dt);
          cf.vy = cf.vy * Math.exp(-0.65 * dt) + 340 * curScale * dt;
          cf.x += cf.vx * dt + Math.sin(cf.age * 7.5 + cf.flutterPhase) * 38 * curScale * dt;
          cf.y += cf.vy * dt;
          cf.angle += cf.spin * dt;
          cf.tilt += cf.tiltSpeed * dt;

          const alpha = t > 0.74 ? Math.max(0, (1 - t) / 0.26) : 1;
          const tiltScaleY = Math.max(0.22, Math.abs(Math.cos(cf.tilt)));

          ctx.save();
          ctx.translate(cf.x, cf.y);
          ctx.rotate(cf.angle);
          ctx.scale(1, tiltScaleY);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = cf.color;
          ctx.fillRect(-cf.w * 0.5, -cf.h * 0.5, cf.w, cf.h);
          ctx.restore();
        }

        // 5. Gleaming Stars & Rising/Falling Musical Notes
        const glyphs = glyphsRef.current;
        for (let i = glyphs.length - 1; i >= 0; i--) {
          const g = glyphs[i];
          g.age += dt;
          const t = g.age / g.maxAge;
          if (t >= 1) {
            glyphs.splice(i, 1);
            continue;
          }
          g.vx *= Math.exp(-0.9 * dt);
          g.vy += g.gravity * dt;
          g.x += g.vx * dt;
          if (g.flutterPhase > 0) {
            g.x += Math.sin(g.age * 4.5 + g.flutterPhase) * 36 * curScale * dt;
          }
          g.y += g.vy * dt;
          g.angle += g.spin * dt;

          let popScale = 1;
          if (g.age < 0.2) {
            const u = g.age / 0.2;
            popScale = (1 + Math.sin(u * Math.PI) * 0.35) * Math.min(1, u * 1.6);
          } else if (t > 0.72) {
            popScale = Math.max(0.05, (1 - t) / 0.28);
          }
          const alpha = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 0.92;

          ctx.save();
          ctx.translate(g.x, g.y);
          ctx.rotate(g.kind === 'note' ? g.angle * 0.28 : g.angle);
          ctx.scale(popScale, popScale);
          ctx.globalAlpha = alpha;
          ctx.shadowColor = g.color;
          ctx.shadowBlur = 12 * curScale;
          ctx.fillStyle = g.color;

          if (g.kind === 'star') {
            drawFivePointStar(ctx, g.size, g.size * 0.44);
          } else {
            ctx.font = `700 ${Math.round(g.size)}px system-ui, -apple-system, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(g.glyph, 0, 0);
          }
          ctx.restore();
        }

        const hasWork =
          pulses.length > 0 ||
          rockets.length > 0 ||
          rings.length > 0 ||
          sparks.length > 0 ||
          confetti.length > 0 ||
          glyphs.length > 0;

        if (hasWork) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          ctx.clearRect(0, 0, vw, vh);
          activeRef.current = false;
          rafRef.current = 0;
        }
      };

      rafRef.current = requestAnimationFrame(tick);
    };

    startLoop();
  }, [event]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[75] w-full h-full pointer-events-none"
    />
  );
};
