import { useEffect, useRef } from 'react';
import { drawCustomKite } from '../game/kiteDraw.ts';
import type { GlowPreferences, KiteCustomization } from '../game/types.ts';

interface KitePreviewCanvasProps {
  customization: KiteCustomization;
  glow: GlowPreferences;
  nightBg?: boolean;
  width?: number;
  height?: number;
  scale?: number;
  reducedMotion?: boolean;
  className?: string;
}

/**
 * Live animated Canvas 2D preview using the exact same `drawCustomKite` renderer
 * as active gameplay so players see every shape, pattern, border, tail, and glow hue live.
 */
export function KitePreviewCanvas({
  customization,
  glow,
  nightBg = false,
  width = 180,
  height = 110,
  scale = 1.25,
  reducedMotion = false,
  className = '',
}: KitePreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    let rafId = 0;
    const start = performance.now();

    const renderFrame = (now: number) => {
      const elapsed = (now - start) / 1000;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (nightBg) {
        const g = ctx.createLinearGradient(0, 0, 0, height);
        g.addColorStop(0, '#0D1630');
        g.addColorStop(1, '#243C68');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = 'rgba(255,248,227,0.75)';
        ctx.beginPath();
        ctx.arc(width * 0.16, height * 0.24, 1.3, 0, Math.PI * 2);
        ctx.arc(width * 0.84, height * 0.2, 1.6, 0, Math.PI * 2);
        ctx.arc(width * 0.72, height * 0.76, 1.1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const g = ctx.createLinearGradient(0, 0, 0, height);
        g.addColorStop(0, '#62A8D8');
        g.addColorStop(1, '#DAEAF4');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      }

      const cx = width * 0.56;
      const cy = height * 0.5 + (reducedMotion ? 0 : Math.sin(elapsed * 2.6) * 4.5);
      const rot = reducedMotion ? -0.05 : Math.cos(elapsed * 2.6) * 0.08 - 0.05;

      const ribbon = Array.from({ length: 10 }, (_, idx) => ({
        x: cx - 18 * scale - idx * 6.5 * scale,
        y: cy + (reducedMotion ? 0 : Math.sin(elapsed * 5.2 - idx * 0.55) * (idx * 0.55)),
      }));

      drawCustomKite(ctx, {
        x: cx,
        y: cy,
        rotation: rot,
        squashY: 1,
        wingPhase: elapsed * 5,
        elapsedTime: elapsed,
        reducedMotion,
        isCrashed: false,
        isBlinking: false,
        customization,
        glow,
        applyGlow: nightBg ? glow.enabled : glow.enabled && glow.allowOutsideNight,
        ribbon,
        scale,
      });

      ctx.restore();
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [customization, glow, nightBg, width, height, scale, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      className={`block rounded-xl border border-black/10 ${className}`}
      aria-label="Live kite preview"
    />
  );
}
