import { resolveGlowColors } from './atmosphere.ts';
import { resolveBodyColor, resolveBorderColor, resolveTailColors } from './catalog.ts';
import { generateProceduralPatternPalette } from './rng.ts';
import type { GlowPreferences, KiteCustomization, KiteDesignId, RibbonPoint } from './types.ts';

export interface KiteDrawOptions {
  x: number;
  y: number;
  rotation: number;
  squashY: number;
  wingPhase: number;
  elapsedTime: number;
  reducedMotion: boolean;
  isCrashed: boolean;
  isBlinking: boolean;
  invulnerable?: boolean;
  hasShield?: boolean;
  isBoosted?: boolean;
  isGhost?: boolean;
  isRival?: boolean;
  rivalName?: string;
  entranceProgress?: number;
  customization: KiteCustomization;
  glow: GlowPreferences;
  applyGlow: boolean;
  ribbon?: readonly RibbonPoint[];
  scale?: number;
}

/**
 * Trace the outer path for any of the 11 original KITE designs (strictly kites, zero birds).
 */
export function traceKiteOutline(
  ctx: CanvasRenderingContext2D,
  design: KiteDesignId,
): void {
  ctx.beginPath();
  switch (design) {
    case 'patang':
      // Classic Indian Makar Sankranti Patang fighter kite (crisp wide diamond)
      ctx.moveTo(21, 0);
      ctx.lineTo(-1, -17);
      ctx.lineTo(-18, 0);
      ctx.lineTo(-1, 17);
      ctx.closePath();
      break;
    case 'tukkal':
      // Wide scalloped royal Indian Tukkal kite
      ctx.moveTo(22, 0);
      ctx.lineTo(10, -14);
      ctx.lineTo(-6, -18);
      ctx.lineTo(-17, -9);
      ctx.lineTo(-14, 0);
      ctx.lineTo(-17, 9);
      ctx.lineTo(-6, 18);
      ctx.lineTo(10, 14);
      ctx.closePath();
      break;
    case 'tricolor':
      // Crisp ceremonial diamond kite with slight swept flare
      ctx.moveTo(22, 0);
      ctx.lineTo(2, -16);
      ctx.lineTo(-16, -6);
      ctx.lineTo(-19, 0);
      ctx.lineTo(-16, 6);
      ctx.lineTo(2, 16);
      ctx.closePath();
      break;
    case 'phoenix_paper':
      // Geometric origami solar paper kite (folded triangular facets — NOT a bird)
      ctx.moveTo(24, 0);
      ctx.lineTo(6, -11);
      ctx.lineTo(-14, -19);
      ctx.lineTo(-7, -5);
      ctx.lineTo(-20, 0);
      ctx.lineTo(-7, 5);
      ctx.lineTo(-14, 19);
      ctx.lineTo(6, 11);
      ctx.closePath();
      break;
    case 'prism_secret':
      // Crystalline faceted prism kite
      ctx.moveTo(22, 0);
      ctx.lineTo(10, -12);
      ctx.lineTo(-2, -18);
      ctx.lineTo(-14, -11);
      ctx.lineTo(-20, 0);
      ctx.lineTo(-14, 11);
      ctx.lineTo(-2, 18);
      ctx.lineTo(10, 12);
      ctx.closePath();
      break;
    case 'delta':
      ctx.moveTo(22, 0);
      ctx.lineTo(-14, -18);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-14, 18);
      ctx.closePath();
      break;
    case 'hex':
      ctx.moveTo(19, 0);
      ctx.lineTo(8, -14);
      ctx.lineTo(-10, -14);
      ctx.lineTo(-19, 0);
      ctx.lineTo(-10, 14);
      ctx.lineTo(8, 14);
      ctx.closePath();
      break;
    case 'box':
      ctx.moveTo(18, -9);
      ctx.lineTo(22, 0);
      ctx.lineTo(18, 9);
      ctx.lineTo(-15, 13);
      ctx.lineTo(-19, 0);
      ctx.lineTo(-15, -13);
      ctx.closePath();
      break;
    case 'star': {
      const spikes = 8;
      for (let i = 0; i < spikes * 2; i += 1) {
        const angle = (i * Math.PI) / spikes;
        const r = i % 2 === 0 ? 19 : 9.5;
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * r * 0.9;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case 'royal':
      ctx.moveTo(22, 0);
      ctx.lineTo(7, -14);
      ctx.lineTo(-6, -18);
      ctx.lineTo(-19, -7);
      ctx.lineTo(-14, 0);
      ctx.lineTo(-19, 7);
      ctx.lineTo(-6, 18);
      ctx.lineTo(7, 14);
      ctx.closePath();
      break;
    case 'holly_star': {
      // Sculpted 8-point Christmas star kite with elongated cardinal points
      for (let i = 0; i < 16; i += 1) {
        const angle = (i * Math.PI) / 8;
        const r =
          i % 4 === 0
            ? 22.5
            : i % 2 === 0
              ? 16.5
              : 8.8;
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * r * 0.86;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case 'firework_star': {
      // 12-point radiating New Year celebration starburst kite
      for (let i = 0; i < 24; i += 1) {
        const angle = (i * Math.PI) / 12;
        const r = i % 4 === 0 ? 23.5 : i % 2 === 0 ? 17.2 : 9.2;
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * r * 0.88;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case 'classic':
    default:
      ctx.moveTo(-18, 0);
      ctx.lineTo(-1, -15);
      ctx.lineTo(20, 1);
      ctx.lineTo(-3, 14);
      ctx.closePath();
      break;
  }
}

function getTailLengthCount(lengthId: KiteCustomization['tailLength'], rawLength: number): number {
  if (lengthId === 'short') return Math.max(2, Math.floor(rawLength * 0.65));
  if (lengthId === 'long') return rawLength;
  return Math.max(2, Math.floor(rawLength * 0.85));
}

export function drawKiteTail(
  ctx: CanvasRenderingContext2D,
  pts: readonly RibbonPoint[],
  elapsedTime: number,
  customization: KiteCustomization,
  glowColor: { core: string; glowRgb: string; ribbon: string; secondaryRgb: string | null } | null,
  tailGlowEnabled: boolean,
  starTrailEnabled: boolean,
  isGhost: boolean,
): void {
  const usableLen = getTailLengthCount(customization.tailLength, pts.length);
  if (usableLen < 2) return;
  const tailPalette = resolveTailColors(customization.tailColor);
  const useGlow = glowColor !== null && tailGlowEnabled && !isGhost;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (isGhost) {
    ctx.globalAlpha = 0.36;
    ctx.setLineDash([5, 6]);
  }

  if (useGlow && glowColor) {
    ctx.strokeStyle = `rgba(${glowColor.glowRgb}, 0.34)`;
    ctx.lineWidth = customization.tailId === 'streamer' ? 12 : 9;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < usableLen; i += 1) {
      const wave = Math.sin(elapsedTime * 11 - i * 0.7) * (i * 0.28);
      ctx.lineTo(pts[i].x, pts[i].y + wave);
    }
    ctx.stroke();
  }

  const primaryStroke = isGhost
    ? '#E6F5FF'
    : useGlow && glowColor
      ? glowColor.ribbon
      : tailPalette.hex;
  const altStroke = isGhost
    ? '#B7D9F2'
    : useGlow && glowColor?.secondaryRgb
      ? `rgb(${glowColor.secondaryRgb})`
      : useGlow
        ? '#FFFFFF'
        : tailPalette.alt;

  if (customization.tailId === 'streamer') {
    ctx.strokeStyle = primaryStroke;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < usableLen; i += 1) {
      const wave = Math.sin(elapsedTime * 10 - i * 0.65) * (i * 0.32);
      ctx.lineTo(pts[i].x, pts[i].y + wave);
    }
    ctx.stroke();

    ctx.strokeStyle = altStroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < usableLen - 1; i += 1) {
      const wave = Math.sin(elapsedTime * 10 - i * 0.65) * (i * 0.32);
      ctx.lineTo(pts[i].x, pts[i].y + wave);
    }
    ctx.stroke();
  } else if (customization.tailId === 'triple') {
    const offsets = [-4.5, 0, 4.5];
    offsets.forEach((off, idx) => {
      ctx.strokeStyle = idx === 1 ? primaryStroke : altStroke;
      ctx.lineWidth = idx === 1 ? 3.4 : 2.1;
      ctx.globalAlpha = isGhost ? 0.26 : idx === 1 ? 0.95 : 0.78;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y + off);
      for (let i = 1; i < usableLen - (idx === 1 ? 0 : 1); i += 1) {
        const wave = Math.sin(elapsedTime * (10 + idx) - i * 0.7 + idx * 0.9) * (i * 0.32);
        ctx.lineTo(pts[i].x, pts[i].y + off + wave);
      }
      ctx.stroke();
    });
  } else {
    ctx.strokeStyle = primaryStroke;
    ctx.lineWidth = customization.tailId === 'braid' ? 3.2 : 4;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y - 2);
    for (let i = 1; i < usableLen; i += 1) {
      const wave = Math.sin(elapsedTime * 11 - i * 0.7) * (i * 0.28);
      ctx.lineTo(pts[i].x, pts[i].y - 2 + wave);
    }
    ctx.stroke();

    ctx.strokeStyle = altStroke;
    ctx.globalAlpha = isGhost ? 0.26 : useGlow ? 0.8 : 1;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y + 3);
    for (let i = 1; i < Math.max(2, usableLen - 2); i += 1) {
      const wave = Math.cos(elapsedTime * 10 - i * 0.75) * (i * 0.34);
      ctx.lineTo(pts[i].x, pts[i].y + 3 + wave);
    }
    ctx.stroke();
  }

  // Decorative kite tail attachments (strictly kite crafts)
  if (!isGhost) {
    ctx.globalAlpha = 1;
    if (customization.tailId === 'braid') {
      ctx.fillStyle = altStroke;
      for (let i = 3; i < usableLen; i += 3) {
        const wave = Math.sin(elapsedTime * 11 - i * 0.7) * (i * 0.28);
        ctx.beginPath();
        ctx.ellipse(pts[i].x, pts[i].y + wave, 3.2, 5.2, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (customization.tailId === 'festival_tassel') {
      const colors = ['#FF9933', '#FFD94D', '#FF4F9A', '#138808', '#40D2DA'];
      for (let i = 2; i < usableLen; i += 2) {
        const wave = Math.sin(elapsedTime * 11.5 - i * 0.72) * (i * 0.3);
        const tx = pts[i].x;
        const ty = pts[i].y + wave;
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx - 4.5, ty - 4.5);
        ctx.lineTo(tx - 2.5, ty + 4.5);
        ctx.closePath();
        ctx.fill();
      }
    } else if (customization.tailId === 'holly_bells') {
      for (let i = 3; i < usableLen; i += 3) {
        const wave = Math.sin(elapsedTime * 11.2 - i * 0.72) * (i * 0.3);
        const hx = pts[i].x;
        const hy = pts[i].y + wave;
        // Twin holly leaves
        ctx.fillStyle = '#1E6F4A';
        ctx.beginPath();
        ctx.ellipse(hx - 3.6, hy - 2.6, 4.2, 2.1, -0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(hx + 3.2, hy - 2.4, 4.2, 2.1, 0.55, 0, Math.PI * 2);
        ctx.fill();
        // Tiny crimson berries
        ctx.fillStyle = '#D63232';
        ctx.beginPath();
        ctx.arc(hx - 1.3, hy - 0.5, 1.5, 0, Math.PI * 2);
        ctx.arc(hx + 1.3, hy - 0.5, 1.5, 0, Math.PI * 2);
        ctx.fill();
        // Brass bell charm below the holly
        ctx.fillStyle = useGlow && glowColor ? glowColor.core : '#F2C14E';
        ctx.strokeStyle = '#7A520B';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(hx, hy + 3.4, 2.6, Math.PI, 0, false);
        ctx.lineTo(hx + 3.2, hy + 6.2);
        ctx.lineTo(hx - 3.2, hy + 6.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (customization.tailId === 'lantern') {
      for (let i = 4; i < usableLen; i += 4) {
        const wave = Math.sin(elapsedTime * 11 - i * 0.7) * (i * 0.28);
        const lx = pts[i].x;
        const ly = pts[i].y + wave;
        ctx.fillStyle = useGlow && glowColor ? glowColor.core : '#FFE299';
        ctx.strokeStyle = primaryStroke;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(lx, ly - 5);
        ctx.lineTo(lx + 4, ly);
        ctx.lineTo(lx, ly + 5);
        ctx.lineTo(lx - 4, ly);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (customization.tailId === 'firework_spark') {
      const sparkPalette = ['#FFE599', '#D96B8C', '#6CE8FF', '#FFFFFF'];
      for (let i = 2; i < usableLen; i += 2) {
        const wave = Math.sin(elapsedTime * 13 - i * 0.82) * (i * 0.34);
        const px = pts[i].x + Math.sin(elapsedTime * 10 + i * 1.4) * 3.4;
        const py = pts[i].y + wave + Math.cos(elapsedTime * 8 + i * 1.2) * 4.2;
        const col = sparkPalette[i % sparkPalette.length];
        const fade = Math.max(0.28, 1 - i / usableLen);
        ctx.globalAlpha = fade * 0.45;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(px, py, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = fade;
        ctx.beginPath();
        ctx.moveTo(px, py - 4.4);
        ctx.lineTo(px + 1.2, py - 1.2);
        ctx.lineTo(px + 4.4, py);
        ctx.lineTo(px + 1.2, py + 1.2);
        ctx.lineTo(px, py + 4.4);
        ctx.lineTo(px - 1.2, py + 1.2);
        ctx.lineTo(px - 4.4, py);
        ctx.lineTo(px - 1.2, py - 1.2);
        ctx.closePath();
        ctx.fill();
      }
    } else if (customization.tailId === 'spark' || (useGlow && starTrailEnabled)) {
      for (let i = 2; i < usableLen; i += 2) {
        const wave = Math.sin(elapsedTime * 13 - i * 0.8) * (i * 0.36);
        const px = pts[i].x + Math.sin(elapsedTime * 9 + i) * 3;
        const py = pts[i].y + wave + Math.cos(elapsedTime * 7 + i) * 4;
        ctx.fillStyle = useGlow && glowColor ? glowColor.core : '#FFF3C4';
        ctx.globalAlpha = Math.max(0.25, 1 - i / usableLen);
        if (starTrailEnabled && useGlow) {
          ctx.beginPath();
          ctx.moveTo(px, py - 3.6);
          ctx.lineTo(px + 1.1, py - 1.1);
          ctx.lineTo(px + 3.6, py);
          ctx.lineTo(px + 1.1, py + 1.1);
          ctx.lineTo(px, py + 3.6);
          ctx.lineTo(px - 1.1, py + 1.1);
          ctx.lineTo(px - 3.6, py);
          ctx.lineTo(px - 1.1, py - 1.1);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(px, py, 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  ctx.restore();
}

export function drawCustomKite(ctx: CanvasRenderingContext2D, opts: KiteDrawOptions): void {
  const {
    x,
    y,
    rotation,
    squashY,
    wingPhase,
    elapsedTime,
    reducedMotion,
    isCrashed,
    isBlinking,
    invulnerable = false,
    hasShield = false,
    isBoosted = false,
    isGhost = false,
    isRival = false,
    rivalName,
    entranceProgress = 1,
    customization,
    glow,
    applyGlow,
    ribbon,
    scale = 1,
  } = opts;

  const activeGlow =
    applyGlow && glow.enabled && !isGhost && !isRival
      ? resolveGlowColors(
          glow.colorId,
          elapsedTime,
          reducedMotion,
          glow.style === 'dual' || glow.style === 'gradient' ? glow.secondaryColorId : undefined,
        )
      : null;

  if (ribbon && ribbon.length >= 2 && !reducedMotion && !isRival) {
    drawKiteTail(
      ctx,
      ribbon,
      elapsedTime,
      customization,
      activeGlow,
      glow.tailGlow,
      glow.starTrail,
      isGhost,
    );
  }

  const body = resolveBodyColor(customization.bodyColor);
  const border = resolveBorderColor(customization.borderId);

  const ent = Math.max(0, Math.min(1, entranceProgress));
  const entranceScale = ent < 1 ? 0.68 + 0.32 * (1 - (1 - ent) * (1 - ent)) : 1;

  ctx.save();
  ctx.translate(x, y);

  if (isRival && rivalName) {
    ctx.save();
    ctx.font = '700 9.5px "Avenir Next", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(24, 50, 71, 0.78)';
    ctx.beginPath();
    ctx.roundRect(-22, -34, 44, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#FFF8E6';
    ctx.fillText(rivalName, 0, -23.5);
    ctx.restore();
  }

  const finalScale = scale * entranceScale;
  if (finalScale !== 1) {
    ctx.scale(finalScale, finalScale);
  }

  if (isGhost) {
    ctx.globalAlpha = 0.42;
  } else if (isRival) {
    ctx.globalAlpha = 0.82;
  } else if (invulnerable && !reducedMotion && Math.floor(elapsedTime * 18) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  // Night-mode / user-enabled luminous glow halo (supports single, pulse, dual, gradient)
  if (activeGlow) {
    const pulseWave =
      reducedMotion
        ? 1
        : glow.style === 'pulse'
          ? 0.8 + 0.25 * Math.sin(elapsedTime * 6.2)
          : 0.94 + 0.06 * Math.sin(elapsedTime * 4.2);
    const intensity = Math.max(0.4, Math.min(1.4, glow.intensity));
    const outerR = (glow.style === 'soft' ? 48 : glow.style === 'pulse' ? 72 : 64) * pulseWave;
    const halo = ctx.createRadialGradient(0, 0, 5, 0, 0, outerR);
    halo.addColorStop(0, `rgba(${activeGlow.glowRgb}, ${(0.64 * intensity).toFixed(3)})`);
    if ((glow.style === 'dual' || glow.style === 'gradient') && activeGlow.secondaryRgb) {
      halo.addColorStop(0.42, `rgba(${activeGlow.secondaryRgb}, ${(0.34 * intensity).toFixed(3)})`);
    } else {
      halo.addColorStop(0.36, `rgba(${activeGlow.glowRgb}, ${(0.28 * intensity).toFixed(3)})`);
    }
    halo.addColorStop(0.72, `rgba(${activeGlow.glowRgb}, ${(0.09 * intensity).toFixed(3)})`);
    halo.addColorStop(1, `rgba(${activeGlow.glowRgb}, 0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle orbiting glow particles around the kite
    if (glow.particles && !reducedMotion) {
      for (let i = 0; i < 4; i += 1) {
        const a = elapsedTime * 2.2 + (i * Math.PI) / 2;
        const dist = 25 + Math.sin(elapsedTime * 3.1 + i) * 4;
        ctx.fillStyle =
          i % 2 === 1 && activeGlow.secondaryRgb
            ? `rgb(${activeGlow.secondaryRgb})`
            : activeGlow.core;
        ctx.globalAlpha = 0.58 * Math.min(1, intensity);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist * 0.72, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = invulnerable && Math.floor(elapsedTime * 18) % 2 === 0 ? 0.55 : 1;
    }
  }

  // Power-up reactive aura: Boost trail
  if (isBoosted && !isGhost) {
    const bg = ctx.createLinearGradient(-46, 0, 24, 0);
    bg.addColorStop(0, 'rgba(255, 194, 72, 0)');
    bg.addColorStop(0.6, 'rgba(255, 194, 72, 0.48)');
    bg.addColorStop(1, 'rgba(255, 246, 196, 0.78)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-44, -17);
    ctx.lineTo(-30, 0);
    ctx.lineTo(-44, 17);
    ctx.closePath();
    ctx.fill();
  }

  ctx.rotate(rotation);
  const sy = reducedMotion ? 1 : squashY;
  const sx = reducedMotion ? 1 : 1 / Math.sqrt(Math.max(0.75, sy));
  ctx.scale(sx, sy);

  const wingOffset = reducedMotion ? 0 : Math.sin(wingPhase) * 3.6;

  // Rear folded kite stabilizer fin (pure paper kite fold, NOT a bird wing)
  if (!isGhost) {
    ctx.fillStyle = activeGlow ? `rgb(${activeGlow.glowRgb})` : body.dark;
    ctx.strokeStyle = activeGlow ? '#FFFFFF' : border;
    ctx.lineWidth = 1.9;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, 2);
    ctx.lineTo(-22, -6 + wingOffset * 0.75);
    ctx.lineTo(-14, 12 + wingOffset * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Main kite body fill (special authentic tricolor stripes when 'tricolor' design is equipped)
  traceKiteOutline(ctx, customization.designId);
  if (isGhost) {
    ctx.fillStyle = 'rgba(220, 244, 255, 0.65)';
  } else if (activeGlow && (glow.style === 'gradient' || glow.style === 'dual') && activeGlow.secondaryRgb) {
    const grad = ctx.createLinearGradient(-18, -14, 22, 14);
    grad.addColorStop(0, activeGlow.ribbon);
    grad.addColorStop(1, `rgb(${activeGlow.secondaryRgb})`);
    ctx.fillStyle = grad;
  } else if (activeGlow) {
    ctx.fillStyle = activeGlow.ribbon;
  } else {
    ctx.fillStyle = body.hex;
  }
  ctx.fill();

  // Clipped sail patterns inside the kite silhouette
  if (!isGhost) {
    ctx.save();
    traceKiteOutline(ctx, customization.designId);
    ctx.clip();

    const highlightColor = activeGlow ? activeGlow.core : '#FCF6EA';
    const accentColor = activeGlow ? '#FFFFFF' : body.light;

    if (customization.designId === 'tricolor' && !activeGlow) {
      ctx.fillStyle = '#FF9933';
      ctx.fillRect(-24, -20, 48, 13.5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-24, -6.5, 48, 13);
      ctx.fillStyle = '#138808';
      ctx.fillRect(-24, 6.5, 48, 14);
      ctx.strokeStyle = '#000080';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(1, 0, 4.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (customization.patternId === 'solid') {
      ctx.fillStyle = highlightColor;
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(-1, -20);
      ctx.lineTo(24, 1);
      ctx.lineTo(1, 0);
      ctx.closePath();
      ctx.fill();
    } else if (customization.patternId === 'split') {
      ctx.fillStyle = highlightColor;
      ctx.fillRect(-24, -22, 24, 22);
      ctx.fillRect(0, 0, 24, 22);
    } else if (customization.patternId === 'stripes') {
      ctx.fillStyle = highlightColor;
      ctx.fillRect(-24, -10, 48, 5);
      ctx.fillRect(-24, 2, 48, 5);
      ctx.fillStyle = accentColor;
      ctx.fillRect(-24, -17, 48, 4);
    } else if (customization.patternId === 'chevron') {
      ctx.strokeStyle = highlightColor;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-14, -14);
      ctx.lineTo(0, 0);
      ctx.lineTo(-14, 14);
      ctx.moveTo(-2, -14);
      ctx.lineTo(12, 0);
      ctx.lineTo(-2, 14);
      ctx.stroke();
    } else if (customization.patternId === 'stars') {
      ctx.fillStyle = highlightColor;
      const pts = [[-6, -6], [4, -5], [-2, 5], [8, 4]];
      for (const [px, py] of pts) {
        ctx.beginPath();
        ctx.arc(px, py, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (customization.patternId === 'gradient') {
      const gg = ctx.createLinearGradient(-20, -16, 22, 16);
      gg.addColorStop(0, highlightColor);
      gg.addColorStop(0.55, accentColor);
      gg.addColorStop(1, activeGlow?.secondaryRgb ? `rgb(${activeGlow.secondaryRgb})` : body.dark);
      ctx.fillStyle = gg;
      ctx.fillRect(-26, -22, 52, 44);
    } else if (customization.patternId === 'rainbow') {
      const bands = ['#FF595E', '#FFCA3A', '#8AC926', '#1982C4', '#6A4C93'];
      bands.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(-24, -18 + i * 7.4, 50, 7.6);
      });
    } else if (customization.patternId === 'metallic') {
      const mg = ctx.createLinearGradient(-20, -18, 22, 18);
      mg.addColorStop(0, '#FFFFFF');
      mg.addColorStop(0.28, accentColor);
      mg.addColorStop(0.52, '#FFFFFF');
      mg.addColorStop(0.75, body.dark);
      mg.addColorStop(1, '#FFF3CC');
      ctx.fillStyle = mg;
      ctx.fillRect(-26, -22, 52, 44);
    } else if (customization.patternId === 'translucent') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.fillRect(-26, -22, 52, 44);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-18, -12);
      ctx.lineTo(18, 12);
      ctx.moveTo(-18, 12);
      ctx.lineTo(18, -12);
      ctx.stroke();
    } else if (customization.patternId === 'mandala') {
      ctx.strokeStyle = highlightColor;
      ctx.lineWidth = 1.6;
      for (let r = 5; r <= 13; r += 4) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let a = 0; a < 8; a += 1) {
        const ang = (a * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * 16, Math.sin(ang) * 16);
        ctx.stroke();
      }
    } else if (customization.patternId === 'animated_wave') {
      const shift = reducedMotion ? 0 : (elapsedTime * 22) % 14;
      ctx.strokeStyle = highlightColor;
      ctx.lineWidth = 3.2;
      for (let w = -28; w <= 28; w += 14) {
        ctx.beginPath();
        ctx.moveTo(w + shift - 6, -20);
        ctx.quadraticCurveTo(w + shift + 4, 0, w + shift - 6, 20);
        ctx.stroke();
      }
    } else if (customization.patternId === 'candy_stripe') {
      ctx.save();
      ctx.rotate(-0.55);
      ctx.fillStyle = '#FFF8F0';
      ctx.fillRect(-34, -34, 68, 68);
      ctx.fillStyle = activeGlow ? activeGlow.ribbon : '#C82B2B';
      for (let sx = -32; sx <= 32; sx += 11) {
        ctx.fillRect(sx, -34, 5.2, 68);
      }
      ctx.fillStyle = '#1E6F4A';
      for (let sx = -26.5; sx <= 32; sx += 22) {
        ctx.fillRect(sx, -34, 1.5, 68);
      }
      ctx.restore();
    } else if (customization.patternId === 'confetti_burst') {
      const confettiPalette = ['#FFE599', '#D96B8C', '#6CE8FF', '#FFF8E8'];
      const specks: Array<[number, number, number]> = [
        [-11, -7, 0.3],
        [-3, -10, -0.5],
        [6, -7, 0.8],
        [12, -2, -0.2],
        [-8, 3, 0.5],
        [1, 1, -0.4],
        [8, 6, 0.2],
        [-2, 9, 0.9],
        [-13, 1, -0.6],
      ];
      specks.forEach(([sx, sy, rot], idx) => {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rot + (reducedMotion ? 0 : Math.sin(elapsedTime * 2 + idx) * 0.15));
        ctx.fillStyle = confettiPalette[idx % confettiPalette.length];
        if (idx % 2 === 0) {
          ctx.beginPath();
          ctx.moveTo(0, -3.2);
          ctx.lineTo(2.4, 0);
          ctx.lineTo(0, 3.2);
          ctx.lineTo(-2.4, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-2.4, -1.3, 4.8, 2.6);
        }
        ctx.restore();
      });
    } else if (customization.patternId === 'procedural') {
      const proc = generateProceduralPatternPalette(customization.patternSeed || 1337);
      const count = proc.count;
      ctx.globalAlpha = 0.85;
      if (proc.motif === 'waves' || proc.motif === 'rings') {
        ctx.fillStyle = proc.primary;
        ctx.fillRect(-24, -24, 48, 48);
        ctx.strokeStyle = proc.secondary;
        ctx.lineWidth = 2.2;
        for (let b = 0; b < count; b += 1) {
          ctx.beginPath();
          if (proc.motif === 'rings') {
            ctx.arc(0, 0, 4 + b * (14 / count), 0, Math.PI * 2);
          } else {
            const x = -18 + (b * 36) / Math.max(1, count - 1);
            ctx.moveTo(x, -20);
            ctx.quadraticCurveTo(x + 6, 0, x, 20);
          }
          ctx.stroke();
        }
      } else if (proc.motif === 'rays' || proc.motif === 'petals') {
        for (let ray = 0; ray < count + 2; ray += 1) {
          const a0 = (ray * Math.PI * 2) / (count + 2);
          const a1 = a0 + Math.PI / (count + 2);
          ctx.fillStyle = ray % 2 === 0 ? proc.primary : proc.accent;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, 28, a0, a1);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        // diamonds
        ctx.fillStyle = proc.primary;
        ctx.fillRect(-24, -24, 48, 48);
        ctx.fillStyle = proc.secondary;
        for (let r = -1; r <= 1; r += 1) {
          for (let c = -1; c <= 1; c += 1) {
            if ((r + c) % 2 !== 0) continue;
            const cx = c * 10;
            const cy = r * 10;
            ctx.beginPath();
            ctx.moveTo(cx, cy - 5);
            ctx.lineTo(cx + 5, cy);
            ctx.lineTo(cx, cy + 5);
            ctx.lineTo(cx - 5, cy);
            ctx.closePath();
            ctx.fill();
          }
        }
      }
      ctx.strokeStyle = proc.accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Subtle 3D-style crease depth shading + leading edge sunlit sheen
    const depthGrad = ctx.createLinearGradient(-16, -14, 18, 14);
    depthGrad.addColorStop(0, 'rgba(255, 255, 255, 0.2)');
    depthGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
    depthGrad.addColorStop(1, 'rgba(10, 18, 32, 0.22)');
    ctx.fillStyle = depthGrad;
    ctx.fillRect(-28, -28, 56, 56);

    ctx.fillStyle = accentColor;
    ctx.globalAlpha = 0.48;
    ctx.beginPath();
    ctx.moveTo(2, -13);
    ctx.lineTo(22, 1);
    ctx.lineTo(10, 2);
    ctx.lineTo(0, -6);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  // Outer kite border frame (reactive for Shield, Boost, Neon Edge, Animated RGB)
  traceKiteOutline(ctx, customization.designId);
  const animatedHue = Math.floor((elapsedTime * 120) % 360);
  if (isGhost) {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
  } else if (hasShield) {
    ctx.strokeStyle = '#7CE8FF';
    ctx.lineWidth = 2.8;
  } else if (isBoosted) {
    ctx.strokeStyle = '#FFE07A';
    ctx.lineWidth = 2.6;
  } else if (customization.borderId === 'animated_rgb') {
    ctx.strokeStyle = reducedMotion ? '#FF78AC' : `hsl(${animatedHue}, 95%, 68%)`;
    ctx.lineWidth = 2.8;
  } else if (customization.borderId === 'neon_glow' || (activeGlow && glow.neonOutline)) {
    ctx.strokeStyle = activeGlow ? activeGlow.core : '#55EEFF';
    ctx.lineWidth = 2.8;
  } else if (customization.borderId === 'tinsel_gold') {
    const twinkle = reducedMotion ? 0 : Math.sin(elapsedTime * 7) * 0.4;
    ctx.strokeStyle = activeGlow ? activeGlow.core : '#F2C14E';
    ctx.lineWidth = 2.9 + twinkle;
    ctx.setLineDash([4, 2]);
  } else if (customization.borderId === 'sparkler_rim') {
    const shimmer = reducedMotion ? 0 : Math.sin(elapsedTime * 11) * 0.45;
    ctx.strokeStyle = activeGlow ? activeGlow.core : '#FFE599';
    ctx.lineWidth = 3.0 + shimmer;
    ctx.setLineDash([5, 2, 1.5, 2]);
  } else if (activeGlow) {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
  } else {
    ctx.strokeStyle = border;
    ctx.lineWidth = 2.2;
  }
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.setLineDash([]);

  // Internal crossed bamboo/brass kite spars
  ctx.strokeStyle = isGhost
    ? 'rgba(255,255,255,0.75)'
    : activeGlow
      ? `rgba(${activeGlow.glowRgb}, 0.92)`
      : '#E0A43B';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(19, 1);
  ctx.moveTo(-1, -13);
  ctx.lineTo(-3, 13);
  ctx.stroke();

  // Fluttering upper paper sail corner
  if (!isGhost) {
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.lineTo(-15, -13 - wingOffset * 0.9);
    ctx.lineTo(-10, 3 - wingOffset * 0.45);
    ctx.closePath();
    ctx.fillStyle = activeGlow ? activeGlow.core : '#E3D5BF';
    ctx.fill();
    ctx.strokeStyle = activeGlow ? '#FFFFFF' : border;
    ctx.lineWidth = 1.7;
    ctx.stroke();

    // Nose brass rivet
    ctx.fillStyle = activeGlow ? '#FFFFFF' : '#E0A43B';
    ctx.beginPath();
    ctx.arc(17.5, 1, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Expressive friendly kite character eye
    if (isCrashed) {
      ctx.strokeStyle = '#183247';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(4.5, -5.5);
      ctx.lineTo(8.5, -1.5);
      ctx.moveTo(8.5, -5.5);
      ctx.lineTo(4.5, -1.5);
      ctx.stroke();
    } else if (isBlinking) {
      ctx.strokeStyle = '#183247';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(4.5, -3.5);
      ctx.lineTo(9, -3.5);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#183247';
      ctx.beginPath();
      ctx.arc(6.8, -3.6, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(7.5, -4.3, 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Active Wind Shield bubble
  if (hasShield && !isGhost) {
    const pulse = reducedMotion ? 1 : 0.94 + 0.06 * Math.sin(elapsedTime * 7);
    const sr = 26 * pulse;
    ctx.strokeStyle = '#6AE4FF';
    ctx.lineWidth = 2.6;
    ctx.fillStyle = 'rgba(69, 211, 255, 0.16)';
    ctx.beginPath();
    ctx.arc(0, 0, sr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}
