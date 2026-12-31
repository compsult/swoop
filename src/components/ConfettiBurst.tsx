import { useEffect, useRef } from 'react';

interface ConfettiBurstProps {
  /** Incrementing trigger key; each positive value launches a fresh confetti burst */
  burstKey: number;
  onComplete?: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  aspect: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  tilt: number;
  tiltSpeed: number;
  shape: 'rect' | 'circle' | 'ribbon';
  gravity: number;
  drag: number;
}

const CONFETTI_COLORS = [
  '#0d9488', // teal
  '#10b981', // emerald
  '#f59e0b', // amber
  '#facc15', // gold
  '#f43f5e', // rose
  '#8b5cf6', // violet
  '#0ea5e9', // sky
  '#ec4899', // pink
];

const DURATION_MS = 3800;

export function ConfettiBurst({ burstKey, onComplete }: ConfettiBurstProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (burstKey <= 0) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      const t = window.setTimeout(() => onCompleteRef.current?.(), 1500);
      return () => window.clearTimeout(t);
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) {
      const t = window.setTimeout(() => onCompleteRef.current?.(), 100);
      return () => window.clearTimeout(t);
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const shapes: Particle['shape'][] = ['rect', 'rect', 'ribbon', 'circle'];
    const particles: Particle[] = [];

    const spawnCannon = (originX: number, originY: number, angleCenter: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = angleCenter + (Math.random() - 0.5) * 0.85;
        const speed = 7 + Math.random() * 11;
        particles.push({
          x: originX + (Math.random() - 0.5) * 24,
          y: originY + (Math.random() - 0.5) * 16,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 6 + Math.random() * 6,
          aspect: 0.45 + Math.random() * 0.55,
          color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.24,
          tilt: Math.random() * Math.PI * 2,
          tiltSpeed: 0.08 + Math.random() * 0.14,
          shape: shapes[Math.floor(Math.random() * shapes.length)],
          gravity: 0.18 + Math.random() * 0.12,
          drag: 0.985 + Math.random() * 0.008,
        });
      }
    };

    // Dual side cannons + top shower
    spawnCannon(width * 0.08, height * 0.35, -Math.PI * 0.28, 42);
    spawnCannon(width * 0.92, height * 0.35, -Math.PI * 0.72, 42);
    spawnCannon(width * 0.5, -10, Math.PI * 0.5, 36);

    const startTime = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const fadeProgress = elapsed > DURATION_MS * 0.7
        ? Math.max(0, 1 - (elapsed - DURATION_MS * 0.7) / (DURATION_MS * 0.3))
        : 1;

      ctx!.clearRect(0, 0, width, height);

      let visibleCount = 0;
      for (const p of particles) {
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx + Math.sin(p.tilt) * 0.6;
        p.y += p.vy;
        p.rotation += p.rotationSpeed;
        p.tilt += p.tiltSpeed;

        if (p.y > height + 40) continue;
        visibleCount++;

        const scaleY = Math.max(0.2, Math.abs(Math.cos(p.tilt)));
        ctx!.save();
        ctx!.globalAlpha = fadeProgress;
        ctx!.translate(p.x, p.y);
        ctx!.rotate(p.rotation);
        ctx!.fillStyle = p.color;

        if (p.shape === 'circle') {
          ctx!.beginPath();
          ctx!.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
          ctx!.fill();
        } else if (p.shape === 'ribbon') {
          ctx!.fillRect(-p.size * 0.85, -p.size * 0.2 * scaleY, p.size * 1.7, p.size * 0.4 * scaleY);
        } else {
          ctx!.fillRect(
            -p.size * 0.5,
            -p.size * p.aspect * 0.5 * scaleY,
            p.size,
            p.size * p.aspect * scaleY
          );
        }
        ctx!.restore();
      }

      if (elapsed < DURATION_MS && visibleCount > 0) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        ctx!.clearRect(0, 0, width, height);
        onCompleteRef.current?.();
      }
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [burstKey]);

  if (burstKey <= 0) return null;

  return (
    <canvas
      ref={canvasRef}
      data-testid="confetti-canvas"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 h-full w-full"
    />
  );
}
