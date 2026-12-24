import { useCallback, useEffect, useRef, useState } from 'react';
import { KitekinLogo } from './KitekinLogo.tsx';

interface IntroSplashProps {
  reducedMotion: boolean;
  onComplete: () => void;
}

/**
 * Animated splash screen showing the Gust & Glide name & logo
 * while a paper kite flies across the sky and its thread cleanly snaps/cuts
 * right before opening the main menu.
 */
export function IntroSplash({
  reducedMotion,
  onComplete,
}: IntroSplashProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const [fadingOut, setFadingOut] = useState(false);
  const [threadCut, setThreadCut] = useState(false);

  const triggerExit = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setFadingOut(true);
    exitTimerRef.current = window.setTimeout(() => {
      onComplete();
    }, 210);
  }, [onComplete]);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        triggerExit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [triggerExit]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cutAtMs = reducedMotion ? 450 : 1280;
    const exitAtMs = reducedMotion ? 950 : 2250;
    const startTime = performance.now();
    let cutFlagSet = false;
    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, window.innerWidth);
      const h = Math.max(320, window.innerHeight);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const drawCloud = (cx: number, cy: number, scale: number, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx, cy, 24 * scale, 0, Math.PI * 2);
      ctx.arc(cx + 22 * scale, cy - 8 * scale, 20 * scale, 0, Math.PI * 2);
      ctx.arc(cx + 46 * scale, cy, 22 * scale, 0, Math.PI * 2);
      ctx.arc(cx + 24 * scale, cy + 8 * scale, 18 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawDiamondKite = (x: number, y: number, angle: number, sway: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      // Soft warm glow behind kite
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
      glow.addColorStop(0, 'rgba(255, 226, 153, 0.45)');
      glow.addColorStop(1, 'rgba(255, 226, 153, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 46, 0, Math.PI * 2);
      ctx.fill();

      // Tail ribbon trailing behind bottom tip
      ctx.beginPath();
      ctx.moveTo(0, 26);
      ctx.bezierCurveTo(
        -12 + sway * 10,
        44,
        10 - sway * 12,
        62,
        -6 + sway * 14,
        82,
      );
      ctx.strokeStyle = '#FFE484';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.stroke();

      // 4-quadrant paper kite body
      // Top-left
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(-22, -2);
      ctx.lineTo(0, -2);
      ctx.closePath();
      ctx.fillStyle = '#E05236';
      ctx.fill();

      // Top-right
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(22, -2);
      ctx.lineTo(0, -2);
      ctx.closePath();
      ctx.fillStyle = '#F5B041';
      ctx.fill();

      // Bottom-left
      ctx.beginPath();
      ctx.moveTo(-22, -2);
      ctx.lineTo(0, 26);
      ctx.lineTo(0, -2);
      ctx.closePath();
      ctx.fillStyle = '#2F7A78';
      ctx.fill();

      // Bottom-right
      ctx.beginPath();
      ctx.moveTo(22, -2);
      ctx.lineTo(0, 26);
      ctx.lineTo(0, -2);
      ctx.closePath();
      ctx.fillStyle = '#F06A4D';
      ctx.fill();

      // Crisp outline & bamboo cross spars
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(22, -2);
      ctx.lineTo(0, 26);
      ctx.lineTo(-22, -2);
      ctx.closePath();
      ctx.strokeStyle = '#183247';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(0, 26);
      ctx.moveTo(-22, -2);
      ctx.lineTo(22, -2);
      ctx.strokeStyle = 'rgba(250, 246, 238, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();
    };

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const w = Math.max(320, window.innerWidth);
      const h = Math.max(320, window.innerHeight);

      if (elapsed >= cutAtMs && !cutFlagSet) {
        cutFlagSet = true;
        setThreadCut(true);
      }

      // Sunlit sky backdrop
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#3D84B8');
      sky.addColorStop(0.58, '#7DC0E2');
      sky.addColorStop(1, '#FAF6EE');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Soft drifting clouds
      const drift = reducedMotion ? 0 : (elapsed * 0.018) % (w + 220);
      drawCloud(((w * 0.15 + drift) % (w + 220)) - 110, h * 0.2, 1.15, 0.7);
      drawCloud(((w * 0.65 + drift * 0.7) % (w + 220)) - 110, h * 0.34, 0.9, 0.55);
      drawCloud(((w * 0.38 + drift * 1.2) % (w + 220)) - 110, h * 0.76, 1.0, 0.45);

      const spoolX = w * 0.24;
      const spoolY = h * 0.88;

      const preCutT = Math.min(1, elapsed / cutAtMs);
      const postCutMs = Math.max(0, elapsed - cutAtMs);
      const postCutT = Math.min(1, postCutMs / (exitAtMs - cutAtMs));
      const easeOut = 1 - Math.pow(1 - preCutT, 2.2);

      // Kite position: glides up toward upper-right, then soars higher once cut!
      const sway = reducedMotion ? 0 : Math.sin(elapsed * 0.008);
      const baseX = w * 0.26 + easeOut * w * 0.36;
      const baseY = h * 0.72 - easeOut * h * 0.42 + sway * 7;

      const kiteX = baseX + (cutFlagSet && !reducedMotion ? Math.pow(postCutT, 1.35) * w * 0.24 : 0);
      const kiteY = baseY - (cutFlagSet && !reducedMotion ? Math.pow(postCutT, 1.25) * h * 0.22 : 0);
      const kiteAngle = cutFlagSet
        ? 0.22 + postCutT * 0.18 + sway * 0.05
        : 0.32 + sway * 0.06;

      // Kite bridle attachment point in screen space
      const attachX = kiteX - Math.sin(kiteAngle) * 6;
      const attachY = kiteY + Math.cos(kiteAngle) * 8;

      if (!cutFlagSet) {
        // Draw taut curved kite thread before cut
        const midX = (spoolX + attachX) * 0.52;
        const midY = (spoolY + attachY) * 0.5 + 24;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(spoolX, spoolY);
        ctx.quadraticCurveTo(midX, midY, attachX, attachY);
        ctx.strokeStyle = 'rgba(250, 246, 238, 0.92)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Subtle wind glint travelling up the string just before cut
        if (!reducedMotion && preCutT > 0.72) {
          const glintP = (preCutT - 0.72) / 0.28;
          const gx = spoolX + (midX - spoolX) * 0.95;
          const gy = spoolY + (midY - spoolY) * 0.95;
          ctx.beginPath();
          ctx.arc(gx, gy, 5 + glintP * 5, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 226, 153, ${0.85 * (1 - glintP * 0.3)})`;
          ctx.fill();
        }
        ctx.restore();
      } else {
        // Thread has cut! Draw lower recoiling thread + short upper trailing tail
        const cutOriginX = (spoolX + baseX) * 0.52;
        const cutOriginY = (spoolY + baseY) * 0.5 + 18;

        // Cut lower string whipping smoothly downward and fading
        const dropY = cutOriginY + postCutT * 95;
        const lowerAlpha = Math.max(0, 1 - postCutT * 1.15);
        if (lowerAlpha > 0.02) {
          ctx.save();
          ctx.globalAlpha = lowerAlpha;
          ctx.beginPath();
          ctx.moveTo(spoolX, spoolY);
          ctx.quadraticCurveTo(
            spoolX + (cutOriginX - spoolX) * 0.45,
            spoolY - 22 + postCutT * 52,
            cutOriginX - postCutT * 24,
            dropY,
          );
          ctx.strokeStyle = '#FAF6EE';
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.restore();
        }

        // Short cut thread fluttering beneath the freed kite
        ctx.save();
        ctx.globalAlpha = Math.max(0.2, 1 - postCutT * 0.5);
        ctx.beginPath();
        ctx.moveTo(attachX, attachY);
        ctx.quadraticCurveTo(
          attachX - 18,
          attachY + 34 + sway * 6,
          attachX - 38,
          attachY + 62 - postCutT * 16,
        );
        ctx.strokeStyle = '#FAF6EE';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();

        // Crisp golden snap spark at cut point (first 380ms after cut)
        if (postCutMs < 380 && !reducedMotion) {
          const sparkP = postCutMs / 380;
          ctx.save();
          ctx.globalAlpha = 1 - sparkP;
          ctx.strokeStyle = '#FFE484';
          ctx.lineWidth = 2.2;
          const r = 8 + sparkP * 24;
          for (let i = 0; i < 6; i += 1) {
            const a = (Math.PI / 3) * i + 0.3;
            ctx.beginPath();
            ctx.moveTo(cutOriginX + Math.cos(a) * (r * 0.4), cutOriginY + Math.sin(a) * (r * 0.4));
            ctx.lineTo(cutOriginX + Math.cos(a) * r, cutOriginY + Math.sin(a) * r);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      drawDiamondKite(kiteX, kiteY, kiteAngle, sway);

      if (elapsed >= exitAtMs) {
        triggerExit();
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [reducedMotion, triggerExit]);

  return (
    <div
      onClick={triggerExit}
      role="region"
      aria-label="Gust & Glide welcome animation"
      className={`fixed inset-0 z-40 flex flex-col items-center justify-center transition-opacity duration-200 cursor-pointer ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />

      <div className="relative z-10 flex flex-col items-center px-6 text-center drop-shadow-[0_2px_12px_rgba(255,255,255,0.55)]">
        <KitekinLogo nightMode={false} size="md" />
        <p className="mt-2.5 text-sm font-bold text-[#183247]/90">
          {threadCut ? 'Thread cut · Ready for takeoff…' : 'Catch the breeze…'}
        </p>
      </div>
    </div>
  );
}
