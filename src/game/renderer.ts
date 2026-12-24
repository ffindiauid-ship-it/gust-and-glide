import { computeAtmosphere, resolveGlowColors } from './atmosphere.ts';
import type { AtmospherePalette } from './atmosphere.ts';
import { FESTIVAL_EVENTS, getWorldDef, POWER_UP_META } from './catalog.ts';
import { GAME_CONFIG, PALETTE } from './config.ts';
import { drawCustomKite } from './kiteDraw.ts';
import type {
  AirPressureZone,
  BossEncounter,
  Coin,
  FestivalEventId,
  ObstaclePair,
  Player,
  PowerUpItem,
  Preferences,
  SpecialEventItem,
  ViewportTransform,
  WindCyclone,
  WorldState,
} from './types.ts';

export function computeViewportTransform(
  cssWidth: number,
  cssHeight: number,
  devicePixelRatio: number,
): ViewportTransform {
  const safeW = Math.max(240, Number.isFinite(cssWidth) ? cssWidth : 390);
  const safeH = Math.max(320, Number.isFinite(cssHeight) ? cssHeight : 720);
  const dpr = Math.min(
    Math.max(1, Number.isFinite(devicePixelRatio) ? devicePixelRatio : 1),
    GAME_CONFIG.MAX_DEVICE_PIXEL_RATIO,
  );

  const scaleY = safeH / GAME_CONFIG.LOGICAL_HEIGHT;
  const scaleX = safeW / GAME_CONFIG.LOGICAL_WIDTH;
  const safeScale =
    safeW / safeH < GAME_CONFIG.LOGICAL_WIDTH / GAME_CONFIG.LOGICAL_HEIGHT
      ? Math.min(scaleX, scaleY)
      : scaleY;

  const offsetX = (safeW - GAME_CONFIG.LOGICAL_WIDTH * safeScale) / 2;
  const offsetY = (safeH - GAME_CONFIG.LOGICAL_HEIGHT * safeScale) / 2;
  const viewMinX = -offsetX / safeScale;
  const viewMaxX = (safeW - offsetX) / safeScale;

  return {
    cssWidth: safeW,
    cssHeight: safeH,
    dpr,
    scale: safeScale,
    viewMinX,
    viewMaxX,
    offsetX,
    offsetY,
  };
}

export class GameRenderer {
  private readonly ctx: CanvasRenderingContext2D;

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
  }

  public render(
    world: WorldState,
    vp: ViewportTransform,
    prefs: Preferences,
    debugEnabled: boolean,
    lastFrameDt: number,
  ): void {
    const ctx = this.ctx;
    const reducedMotion = prefs.reducedMotion;
    const worldDef = getWorldDef(prefs.worldId);
    const atmo = computeAtmosphere(world.score, prefs.skyMode, prefs.worldId);
    const isChristmas = atmo.worldId === 'christmas' || prefs.festivalEvent === 'christmas';
    const isNewYear = atmo.worldId === 'new_year' || prefs.festivalEvent === 'new_year';

    // Glow activates in Night mode (preserving original behavior), or outside night only when explicitly enabled
    const applyGlow =
      prefs.glow.enabled && (atmo.isNight || prefs.glow.allowOutsideNight);
    const kiteGlow = applyGlow
      ? resolveGlowColors(
          prefs.glow.colorId,
          world.elapsedTime,
          reducedMotion,
          prefs.glow.style === 'dual' || prefs.glow.style === 'gradient'
            ? prefs.glow.secondaryColorId
            : undefined,
        )
      : null;

    ctx.save();
    ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);

    const qualityLow = world.effectiveQuality === 'low';

    // 1. Dynamic Day / Dust / Night / 16-World sky backdrop
    this.drawSkyBackdrop(vp, atmo);

    // Phase 4: Rare Golden Sky ambient sheen & subtle score-reactive horizon glow
    if (world.goldenSkyActive) {
      const gg = ctx.createLinearGradient(0, 0, 0, vp.cssHeight);
      gg.addColorStop(0, 'rgba(255, 210, 96, 0.22)');
      gg.addColorStop(0.55, 'rgba(255, 168, 72, 0.14)');
      gg.addColorStop(1, 'rgba(255, 130, 62, 0.08)');
      ctx.fillStyle = gg;
      ctx.fillRect(0, 0, vp.cssWidth, vp.cssHeight);
    } else if (world.score >= 15 && !reducedMotion) {
      const intensity = Math.min(0.16, (world.score - 15) * 0.0028);
      const rg = ctx.createRadialGradient(
        vp.cssWidth * 0.5,
        vp.cssHeight * 0.28,
        12,
        vp.cssWidth * 0.5,
        vp.cssHeight * 0.28,
        vp.cssHeight * 0.68,
      );
      rg.addColorStop(0, atmo.isNight ? `rgba(120, 225, 255, ${intensity.toFixed(3)})` : `rgba(255, 232, 168, ${intensity.toFixed(3)})`);
      rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, vp.cssWidth, vp.cssHeight);
    }

    // 2. World coordinate transform with subtle shake
    let shakeX = 0;
    let shakeY = 0;
    if (!reducedMotion && world.shakeTimer > 0 && world.shakeMagnitude > 0) {
      const ratio = world.shakeTimer / GAME_CONFIG.SHAKE_DURATION_S;
      const amp = world.shakeMagnitude * ratio;
      shakeX = Math.sin(world.elapsedTime * 72) * amp;
      shakeY = Math.cos(world.elapsedTime * 61) * amp * 0.7;
    }

    ctx.translate(vp.offsetX + shakeX * vp.scale, vp.offsetY + shakeY * vp.scale);
    ctx.scale(vp.scale, vp.scale);

    const viewMinX = vp.viewMinX - 24;
    const viewMaxX = vp.viewMaxX + 24;
    const worldScroll = reducedMotion ? world.scrollDistance * 0.35 : world.scrollDistance;

    // 3. Stars, constellations, aurora, rainbow, celestial bodies, world landmarks & ridges
    if (atmo.starOpacity > 0.01) {
      this.drawStars(atmo.starOpacity, viewMinX, viewMaxX, world.elapsedTime, reducedMotion, atmo.isNight || atmo.worldId === 'space');
    }
    if (atmo.worldId === 'northern_lights') {
      this.drawAuroraRibbons(viewMinX, viewMaxX, world.elapsedTime, reducedMotion);
    }
    if (world.weather === 'rainbow') {
      this.drawRainbowArc(viewMinX, viewMaxX);
    }
    this.drawCelestialAndWorldDetails(worldScroll, viewMinX, viewMaxX, world.elapsedTime, reducedMotion, atmo, isChristmas, isNewYear);
    this.drawFarRidges(worldScroll * 0.1, viewMinX, viewMaxX, atmo, isChristmas, isNewYear);
    this.drawMidCloudsAndLandmarks(worldScroll * 0.24, viewMinX, viewMaxX, world.elapsedTime, reducedMotion, atmo, prefs.festivalEvent);

    // 4. Festival string lights / marigold banners / Christmas pine garlands / New Year gold garlands when active
    if (
      prefs.festivalEvent !== 'none' ||
      atmo.worldId === 'uttarayan' ||
      atmo.worldId === 'christmas' ||
      atmo.worldId === 'new_year' ||
      prefs.gameMode === 'festival'
    ) {
      const festId: FestivalEventId =
        prefs.festivalEvent !== 'none'
          ? prefs.festivalEvent
          : atmo.worldId === 'christmas'
            ? 'christmas'
            : atmo.worldId === 'new_year'
              ? 'new_year'
              : 'uttarayan';
      this.drawFestivalBanners(worldScroll * 0.32, viewMinX, viewMaxX, world.elapsedTime, reducedMotion, festId);
    }

    // 5. Ambient motes & Dust mode wind streaks & speed lines (trimmed on low quality)
    if (!reducedMotion && !qualityLow) {
      this.drawAmbientMotes(world, viewMinX, viewMaxX, atmo, kiteGlow?.core ?? null);
      if (atmo.isDust) {
        this.drawDustStreaks(worldScroll, viewMinX, viewMaxX, world.elapsedTime);
      }
      if (world.state === 'PLAYING' && (world.difficulty.level > 0.22 || world.wind.strength > 0.45)) {
        this.drawSpeedWindLines(
          worldScroll,
          viewMinX,
          viewMaxX,
          Math.max(world.difficulty.level, world.wind.strength),
          atmo.isNight,
        );
      }
    }

    // 5b. Phase 4 Air pressure zones (updraft / downdraft / jetstream)
    for (let i = 0; i < world.pressureZones.length; i += 1) {
      const pz = world.pressureZones[i];
      if (pz.x + pz.width < viewMinX - 24 || pz.x > viewMaxX + 24) continue;
      this.drawPressureZone(pz, world.elapsedTime, reducedMotion, atmo.isNight);
    }

    // 6. Swirling wind cyclones (extended existing system) + incoming edge warning arrow
    for (let i = 0; i < world.cyclones.length; i += 1) {
      const c = world.cyclones[i];
      if (c.x - c.radiusX > viewMaxX - 18 && c.x - c.radiusX < viewMaxX + 160 && !reducedMotion) {
        this.drawCycloneWarningArrow(viewMaxX - 30, c.y, c.variant, world.elapsedTime);
      }
      if (c.x + c.radiusX < viewMinX - 20 || c.x - c.radiusX > viewMaxX + 20) continue;
      this.drawWindCyclone(c, world.elapsedTime, reducedMotion, atmo.isNight);
    }

    // 7. Ceiling wind line + Practice mode center flight guide
    this.drawCeilingBoundary(viewMinX, viewMaxX, worldScroll);
    if (prefs.gameMode === 'practice' && world.state === 'PLAYING') {
      this.drawPracticeGuide(world);
    }

    // 8. Ready breeze guide
    if (world.state === 'READY' && !reducedMotion) {
      this.drawReadyBreezeCue(world.player, world.elapsedTime, kiteGlow?.glowRgb ?? null);
    }

    // 9. Obstacles tailored to world palette & behavior (static/moving/phasing/rotating/bonus)
    for (let i = 0; i < world.obstacles.length; i += 1) {
      const obs = world.obstacles[i];
      if (obs.x + obs.width < viewMinX - 28 || obs.x > viewMaxX + 28) continue;
      const isBestTarget =
        world.previousBestScore > 0 &&
        !world.bestBannerPassed &&
        obs.id === world.previousBestScore + 1;
      this.drawWindGate(obs, atmo, worldDef, isBestTarget, world.elapsedTime, reducedMotion, isChristmas, isNewYear);
    }

    // 10. Special event items (treasure chest, flying ring, mystery box, boost current, safe zone, secret lotus)
    for (let i = 0; i < world.specialEvents.length; i += 1) {
      const ev = world.specialEvents[i];
      if (ev.collected || ev.x + 36 < viewMinX || ev.x - 36 > viewMaxX) continue;
      this.drawSpecialEvent(ev, world.elapsedTime, reducedMotion, isChristmas, isNewYear);
    }

    // 11. Collectible coins & power-ups
    for (let i = 0; i < world.coins.length; i += 1) {
      const coin = world.coins[i];
      if (coin.collected || coin.x + 20 < viewMinX || coin.x - 20 > viewMaxX) continue;
      this.drawCoin(coin, world.elapsedTime, isChristmas, isNewYear);
    }
    for (let i = 0; i < world.powerUps.length; i += 1) {
      const item = world.powerUps[i];
      if (item.collected || item.x + 24 < viewMinX || item.x - 24 > viewMaxX) continue;
      this.drawPowerUpItem(item, world.elapsedTime, reducedMotion);
    }

    // 12. Tempest Guardian Boss (geometric sky-crest titan)
    if (world.boss.active) {
      this.drawBossEncounter(world.boss, world.elapsedTime, reducedMotion);
    }

    // 13. Ground terrace matched to world / Day / Dust / Night / Christmas / New Year
    this.drawGround(world.scrollDistance, viewMinX, viewMaxX, vp, atmo, worldDef, isChristmas, isNewYear);

    // 14. Ground shadow / night light spill & air rings
    this.drawGroundShadow(world.player, kiteGlow?.glowRgb ?? null);
    this.drawAirRings(world);

    // 15. AI Rival kite (local AI — clearly distinct & never blocks view)
    if (world.rival.active && world.state !== 'READY') {
      drawCustomKite(ctx, {
        x: world.rival.x,
        y: world.rival.y,
        rotation: world.rival.rotation,
        squashY: 1,
        wingPhase: world.elapsedTime * 7,
        elapsedTime: world.elapsedTime,
        reducedMotion,
        isCrashed: false,
        isBlinking: false,
        isRival: true,
        rivalName: world.rival.name,
        scale: 0.84,
        customization: {
          ...prefs.customization,
          designId: world.rival.designId,
          bodyColor: world.rival.bodyColor,
          patternId: 'solid',
          borderId: 'ivory',
          tailId: 'twin',
        },
        glow: prefs.glow,
        applyGlow: false,
      });
    }

    // 16. Hero Kitekin glider with full customization, glow, shield & boost
    const hasShield = world.activePowerUps.some((p) => p.type === 'shield');
    const isBoosted = world.activePowerUps.some((p) => p.type === 'wind_boost');

    // Phase 4 active ability visual aura around kite
    if (world.abilityActiveRemainingS > 0 && world.abilityActiveId) {
      ctx.save();
      ctx.translate(world.player.x, world.player.y);
      const pulse = reducedMotion ? 1 : 0.92 + 0.1 * Math.sin(world.elapsedTime * 12);
      if (world.abilityActiveId === 'energy_bubble') {
        ctx.fillStyle = 'rgba(110, 236, 255, 0.18)';
        ctx.strokeStyle = '#7CEEFF';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 32 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (world.abilityActiveId === 'dash') {
        ctx.strokeStyle = 'rgba(255, 224, 118, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 26 * pulse, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();
      } else if (world.abilityActiveId === 'score_surge') {
        ctx.strokeStyle = 'rgba(255, 196, 62, 0.82)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, 30 * pulse, world.elapsedTime * 3, world.elapsedTime * 3 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (world.abilityActiveId === 'wind_surf') {
        ctx.strokeStyle = 'rgba(114, 246, 206, 0.78)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 6, 32 * pulse, 11, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (world.abilityActiveId === 'time_warp') {
        ctx.strokeStyle = 'rgba(176, 146, 255, 0.8)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 34 * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawCustomKite(ctx, {
      x: world.player.x,
      y: world.player.y,
      rotation: world.player.rotation,
      squashY: world.player.squashY,
      wingPhase: world.player.wingPhase,
      elapsedTime: world.elapsedTime,
      reducedMotion,
      isCrashed: world.state === 'GAME_OVER',
      isBlinking: world.player.isBlinking,
      invulnerable: world.player.invulnerableTimer > 0,
      hasShield,
      isBoosted,
      entranceProgress: world.player.entranceProgress,
      customization: prefs.customization,
      glow: prefs.glow,
      applyGlow,
      ribbon: world.ribbon,
    });

    // 18. Particles & floating score pops
    this.drawParticles(world);
    this.drawScorePops(world);

    // 19. Weather foreground overlays (clear & never obscuring obstacles)
    if (!reducedMotion) {
      this.drawWeatherOverlay(world, viewMinX, viewMaxX, isChristmas);
    } else if (world.weather === 'fog') {
      ctx.fillStyle = 'rgba(224, 234, 240, 0.16)';
      ctx.fillRect(viewMinX, -80, viewMaxX - viewMinX, GAME_CONFIG.LOGICAL_HEIGHT + 160);
    }

    // 20. Pause-resume countdown ring
    if (world.state === 'PLAYING' && world.resumeCountdown > 0) {
      this.drawResumeCountdown(world.player, world.resumeCountdown);
    }

    // 21. Slow-motion / Time Warp subtle indigo edge tint + Portal warp flash
    if (world.activePowerUps.some((p) => p.type === 'slow_mo') || world.abilityActiveId === 'time_warp') {
      ctx.fillStyle = 'rgba(130, 110, 255, 0.09)';
      ctx.fillRect(viewMinX, -80, viewMaxX - viewMinX, GAME_CONFIG.LOGICAL_HEIGHT + 160);
    }
    if (!reducedMotion && world.portalWarpTimer > 0.01) {
      const a = Math.min(0.32, world.portalWarpTimer * 0.45);
      ctx.fillStyle = `rgba(92, 238, 255, ${a.toFixed(3)})`;
      ctx.fillRect(viewMinX, -80, viewMaxX - viewMinX, GAME_CONFIG.LOGICAL_HEIGHT + 160);
    }

    // 22. Thunderstorm lightning flash & impact flash
    if (!reducedMotion && world.lightningFlash > 0.01) {
      ctx.fillStyle = `rgba(228, 244, 255, ${(world.lightningFlash * 0.42).toFixed(3)})`;
      ctx.fillRect(viewMinX, -80, viewMaxX - viewMinX, GAME_CONFIG.LOGICAL_HEIGHT + 160);
    }
    if (!reducedMotion && world.flashAlpha > 0.005) {
      ctx.fillStyle = `rgba(255, 248, 232, ${world.flashAlpha.toFixed(3)})`;
      ctx.fillRect(viewMinX, -80, viewMaxX - viewMinX, GAME_CONFIG.LOGICAL_HEIGHT + 160);
    }

    // 23. Optional debug overlay
    if (debugEnabled) {
      this.drawDebugOverlay(world, lastFrameDt);
    }

    ctx.restore();
  }

  private drawSkyBackdrop(vp: ViewportTransform, atmo: AtmospherePalette): void {
    const ctx = this.ctx;
    const g = ctx.createLinearGradient(0, 0, 0, vp.cssHeight);
    g.addColorStop(0, atmo.skyTop);
    g.addColorStop(0.55, atmo.skyMid);
    g.addColorStop(0.87, atmo.skyHorizon);
    g.addColorStop(1, atmo.skyFloor);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, vp.cssWidth, vp.cssHeight);
  }

  private drawStars(
    opacity: number,
    viewMinX: number,
    viewMaxX: number,
    elapsed: number,
    reducedMotion: boolean,
    drawConstellations: boolean,
  ): void {
    const ctx = this.ctx;
    const span = Math.max(480, viewMaxX - viewMinX);
    const pts: { x: number; y: number }[] = [];
    ctx.save();
    for (let i = 0; i < 36; i += 1) {
      const fx = (i * 0.61803398875) % 1;
      const fy = 0.04 + ((i * 0.291) % 0.48);
      const sx = viewMinX + fx * span;
      const sy = fy * GAME_CONFIG.PLAYFIELD_BOTTOM;
      pts.push({ x: sx, y: sy });
      const twinkle = reducedMotion ? 1 : 0.6 + 0.4 * Math.sin(elapsed * 2.1 + i * 1.7);
      const r = i % 5 === 0 ? 2 : 1.15;
      ctx.globalAlpha = opacity * twinkle;
      ctx.fillStyle = '#FFF8E3';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (drawConstellations && pts.length >= 16) {
      ctx.globalAlpha = opacity * 0.16;
      ctx.strokeStyle = '#CBE2FF';
      ctx.lineWidth = 1;
      const pairs: [number, number][] = [
        [2, 7], [7, 12], [12, 15],
        [4, 9], [9, 14],
      ];
      for (const [a, b] of pairs) {
        if (Math.hypot(pts[a].x - pts[b].x, pts[a].y - pts[b].y) < 180) {
          ctx.beginPath();
          ctx.moveTo(pts[a].x, pts[a].y);
          ctx.lineTo(pts[b].x, pts[b].y);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  private drawAuroraRibbons(
    viewMinX: number,
    viewMaxX: number,
    elapsed: number,
    reducedMotion: boolean,
  ): void {
    const ctx = this.ctx;
    ctx.save();
    const bands = [
      { y: 120, color: 'rgba(89, 240, 184, 0.18)', amp: 24, speed: 0.7 },
      { y: 168, color: 'rgba(130, 180, 255, 0.14)', amp: 18, speed: -0.5 },
      { y: 98, color: 'rgba(196, 130, 255, 0.12)', amp: 28, speed: 0.9 },
    ];
    for (const band of bands) {
      const t = reducedMotion ? 0 : elapsed * band.speed;
      ctx.fillStyle = band.color;
      ctx.beginPath();
      ctx.moveTo(viewMinX, band.y);
      for (let x = viewMinX; x <= viewMaxX + 40; x += 40) {
        const wy = band.y + Math.sin(x * 0.012 + t) * band.amp;
        ctx.lineTo(x, wy);
      }
      for (let x = viewMaxX + 40; x >= viewMinX; x -= 40) {
        const wy = band.y + 48 + Math.sin(x * 0.012 + t + 0.6) * band.amp;
        ctx.lineTo(x, wy);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawRainbowArc(viewMinX: number, viewMaxX: number): void {
    const ctx = this.ctx;
    const cx = (viewMinX + viewMaxX) * 0.5;
    const cy = GAME_CONFIG.PLAYFIELD_BOTTOM - 20;
    const colors = [
      'rgba(255, 92, 92, 0.18)',
      'rgba(255, 168, 76, 0.18)',
      'rgba(255, 232, 96, 0.18)',
      'rgba(104, 218, 128, 0.18)',
      'rgba(92, 188, 255, 0.18)',
      'rgba(164, 122, 255, 0.18)',
    ];
    ctx.save();
    colors.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, 320 - i * 10, Math.PI, Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();
  }

  private drawFestivalBanners(
    scroll: number,
    viewMinX: number,
    viewMaxX: number,
    elapsed: number,
    reducedMotion: boolean,
    festivalId: FestivalEventId,
  ): void {
    const ctx = this.ctx;
    const fest = FESTIVAL_EVENTS.find((f) => f.id === festivalId) ?? FESTIVAL_EVENTS[2];
    const colors = fest.bannerColors.length > 0 ? fest.bannerColors : ['#FF9933', '#FFD94D', '#FF4F9A', '#40D2DA'];
    const period = 240;
    const startX = Math.floor((viewMinX + scroll) / period) * period - period;
    const baseY = GAME_CONFIG.PLAYFIELD_BOTTOM - 46;

    ctx.save();
    if (festivalId === 'christmas') {
      const bulbColors = ['#FF4D4D', '#FFD94D', '#3BE08A', '#7CE8FF'];
      for (let tx = startX; tx <= viewMaxX + scroll + period; tx += period) {
        const x0 = tx - scroll;
        const x1 = x0 + period;
        // Plush evergreen pine garland swag
        ctx.strokeStyle = '#185438';
        ctx.lineWidth = 8.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, baseY - 26);
        ctx.quadraticCurveTo(x0 + period * 0.5, baseY + 12, x1, baseY - 26);
        ctx.stroke();
        ctx.strokeStyle = '#2B7D52';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x0, baseY - 27);
        ctx.quadraticCurveTo(x0 + period * 0.5, baseY + 9, x1, baseY - 27);
        ctx.stroke();
        // Twinkling fairy-light bulbs
        for (let i = 1; i < 8; i += 1) {
          const t = i / 8;
          const bx = x0 + period * t;
          const sag = 4 * t * (1 - t) * 38;
          const by = baseY - 24 + sag;
          const col = bulbColors[i % bulbColors.length];
          const twinkle = reducedMotion ? 0.9 : 0.65 + 0.35 * Math.sin(elapsed * 4.5 + i * 1.4 + tx * 0.02);
          ctx.globalAlpha = twinkle * 0.45;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(bx, by + 5, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = twinkle;
          ctx.beginPath();
          ctx.arc(bx, by + 5, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        // Red velvet bow at each swag anchor
        ctx.fillStyle = '#C82B2B';
        ctx.beginPath();
        ctx.ellipse(x0 - 5, baseY - 26, 5, 3, -0.35, 0, Math.PI * 2);
        ctx.ellipse(x0 + 5, baseY - 26, 5, 3, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F2C14E';
        ctx.beginPath();
        ctx.arc(x0, baseY - 26, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    if (festivalId === 'new_year') {
      const bulbColors = ['#FFE599', '#D96B8C', '#6CE8FF', '#FFFFFF'];
      for (let tx = startX; tx <= viewMaxX + scroll + period; tx += period) {
        const x0 = tx - scroll;
        const x1 = x0 + period;
        ctx.strokeStyle = '#D4A237';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(x0, baseY - 26);
        ctx.quadraticCurveTo(x0 + period * 0.5, baseY + 12, x1, baseY - 26);
        ctx.stroke();
        for (let i = 1; i < 8; i += 1) {
          const t = i / 8;
          const bx = x0 + period * t;
          const sag = 4 * t * (1 - t) * 38;
          const by = baseY - 24 + sag;
          const col = bulbColors[i % bulbColors.length];
          const twinkle = reducedMotion ? 0.92 : 0.6 + 0.4 * Math.sin(elapsed * 5.2 + i * 1.5 + tx * 0.02);
          ctx.globalAlpha = twinkle * 0.42;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(bx, by + 5, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = twinkle;
          ctx.beginPath();
          ctx.moveTo(bx, by + 0.5);
          ctx.lineTo(bx + 3.6, by + 5);
          ctx.lineTo(bx, by + 9.5);
          ctx.lineTo(bx - 3.6, by + 5);
          ctx.closePath();
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#FFE599';
        ctx.beginPath();
        ctx.moveTo(x0, baseY - 32);
        ctx.lineTo(x0 + 4.5, baseY - 26);
        ctx.lineTo(x0, baseY - 20);
        ctx.lineTo(x0 - 4.5, baseY - 26);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.55)';
    ctx.lineWidth = 1.4;
    for (let tx = startX; tx <= viewMaxX + scroll + period; tx += period) {
      const x0 = tx - scroll;
      const x1 = x0 + period;
      ctx.beginPath();
      ctx.moveTo(x0, baseY - 22);
      ctx.quadraticCurveTo(x0 + period * 0.5, baseY + 8, x1, baseY - 22);
      ctx.stroke();
      for (let i = 1; i < 8; i += 1) {
        const t = i / 8;
        const bx = x0 + period * t;
        const sag = 4 * t * (1 - t) * 30;
        const by = baseY - 22 + sag;
        const sway = reducedMotion ? 0 : Math.sin(elapsed * 3.5 + i + tx * 0.01) * 2.5;
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.moveTo(bx - 5, by);
        ctx.lineTo(bx + 5, by);
        ctx.lineTo(bx + sway, by + 11);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawCelestialAndWorldDetails(
    scroll: number,
    viewMinX: number,
    viewMaxX: number,
    elapsed: number,
    reducedMotion: boolean,
    atmo: AtmospherePalette,
    isChristmas: boolean,
    isNewYear: boolean,
  ): void {
    const ctx = this.ctx;
    const sunX = Math.min(viewMaxX - 96, GAME_CONFIG.LOGICAL_WIDTH * 0.8);
    const sunY = atmo.isNight ? 114 : 122 + atmo.lanternGlow * 138;
    const [sr, sg, sb] = atmo.sunGlow;

    const haloRadius = atmo.isNight ? 128 : 155;
    const halo = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, haloRadius);
    halo.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, ${atmo.isNight ? '0.44' : '0.72'})`);
    halo.addColorStop(0.45, `rgba(${sr}, ${sg}, ${sb}, ${atmo.isNight ? '0.14' : '0.22'})`);
    halo.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, haloRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = atmo.sunCore;
    ctx.beginPath();
    ctx.arc(sunX, sunY, atmo.worldId === 'space' ? 32 : atmo.isNight ? 27 : 31, 0, Math.PI * 2);
    ctx.fill();

    if (atmo.worldId === 'space') {
      ctx.save();
      ctx.translate(sunX, sunY);
      ctx.rotate(-0.28);
      ctx.strokeStyle = 'rgba(182, 214, 255, 0.55)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 56, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (atmo.isNight && atmo.worldId === 'sanctuary') {
      ctx.fillStyle = atmo.skyTop;
      ctx.beginPath();
      ctx.arc(sunX + 10, sunY - 6, 22, 0, Math.PI * 2);
      ctx.fill();
    }

    // Santa's sleigh & flying reindeer silhouetted across the moonlit Christmas sky
    if (isChristmas) {
      this.drawSantaSleigh(viewMinX, viewMaxX, sunX, sunY, elapsed, reducedMotion);
    }

    // Blooming celebratory New Year 2027 fireworks across the midnight sky
    if (isNewYear) {
      this.drawNewYearFireworks(viewMinX, viewMaxX, elapsed, reducedMotion);
    }

    if (atmo.worldId !== 'underwater' && atmo.worldId !== 'space') {
      const drift = reducedMotion ? 0 : scroll * 0.04 + elapsed * 3.5;
      const period = 480;
      const startTile = Math.floor((viewMinX + drift) / period) * period - period;
      ctx.fillStyle = `rgba(255, 251, 245, ${atmo.cloudFarAlpha.toFixed(3)})`;
      for (let tx = startTile; tx < viewMaxX + drift + period; tx += period) {
        const bx = tx - drift;
        this.drawCirrusStrip(bx + 30, 96, 150, 14);
        this.drawCirrusStrip(bx + 260, 188, 128, 11);
        this.drawCirrusStrip(bx + 140, 268, 92, 9);
      }
    }
  }

  private drawSantaSleigh(
    viewMinX: number,
    viewMaxX: number,
    moonX: number,
    moonY: number,
    elapsed: number,
    reducedMotion: boolean,
  ): void {
    const ctx = this.ctx;
    const span = Math.max(520, viewMaxX - viewMinX) + 180;
    const prog = reducedMotion ? 0.56 : ((elapsed * 0.032) % 1);
    const sx = reducedMotion ? moonX - 24 : viewMinX - 90 + prog * span;
    const sy = (reducedMotion ? moonY - 2 : moonY - 6 + Math.sin(elapsed * 1.1) * 14);

    ctx.save();
    ctx.translate(sx, sy);
    // Faint golden stardust trail behind the sleigh
    if (!reducedMotion) {
      for (let i = 0; i < 6; i += 1) {
        const dx = -24 - i * 11;
        const dy = 2 + Math.sin(elapsed * 4 + i) * 3;
        ctx.fillStyle = `rgba(255, 232, 156, ${(0.55 - i * 0.08).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(dx, dy, 1.8 - i * 0.15, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Silhouette color chosen for crisp readability on both twilight & day skies
    ctx.fillStyle = '#0D1829';
    ctx.strokeStyle = '#0D1829';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Sleigh runners & body
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-22, 6);
    ctx.lineTo(-4, 6);
    ctx.quadraticCurveTo(0, 6, 1, 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-20, 4);
    ctx.lineTo(-18, -4);
    ctx.lineTo(-12, -1);
    ctx.lineTo(-6, -1);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    // Santa silhouette & hat tip
    ctx.beginPath();
    ctx.arc(-13, -5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-16, -7);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-10, -7);
    ctx.closePath();
    ctx.fill();
    // Gift sack in back of sleigh
    ctx.beginPath();
    ctx.arc(-17, -4.5, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Reins connecting sleigh to reindeer team
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(14, -2);
    ctx.lineTo(28, -3);
    ctx.lineTo(42, -2);
    ctx.stroke();

    // Three graceful flying reindeer silhouettes
    const deerOffsets = [13, 27, 41];
    deerOffsets.forEach((dx, idx) => {
      const bob = reducedMotion ? 0 : Math.sin(elapsed * 5.2 + idx * 1.1) * 2.2;
      const dy = -1 + bob;
      ctx.fillStyle = '#0D1829';
      // Body
      ctx.beginPath();
      ctx.ellipse(dx, dy, 4.4, 2.2, -0.15, 0, Math.PI * 2);
      ctx.fill();
      // Neck & head
      ctx.beginPath();
      ctx.moveTo(dx + 2.8, dy - 1);
      ctx.lineTo(dx + 5.6, dy - 4.4);
      ctx.lineTo(dx + 7.2, dy - 3.6);
      ctx.lineTo(dx + 4, dy + 0.5);
      ctx.closePath();
      ctx.fill();
      // Antlers
      ctx.strokeStyle = '#0D1829';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(dx + 5.2, dy - 4.2);
      ctx.lineTo(dx + 4.4, dy - 7.5);
      ctx.moveTo(dx + 5.2, dy - 4.2);
      ctx.lineTo(dx + 6.8, dy - 7.1);
      ctx.stroke();
      // Running legs
      ctx.beginPath();
      ctx.moveTo(dx - 2, dy + 1.5);
      ctx.lineTo(dx - 4.2, dy + 5);
      ctx.moveTo(dx + 2, dy + 1.5);
      ctx.lineTo(dx + 4.2, dy + 4.5);
      ctx.stroke();
      // Glowing red nose on the lead reindeer (Rudolph!)
      if (idx === 2) {
        ctx.fillStyle = '#FF4D4D';
        ctx.beginPath();
        ctx.arc(dx + 7.4, dy - 3.5, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();
  }

  private drawCirrusStrip(x: number, y: number, w: number, h: number): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x + w * 0.18, y - h * 0.65, w * 0.44, h * 0.9, h * 0.45);
    ctx.fill();
  }

  private drawNewYearFireworks(
    viewMinX: number,
    viewMaxX: number,
    elapsed: number,
    reducedMotion: boolean,
  ): void {
    const ctx = this.ctx;
    const span = Math.max(420, viewMaxX - viewMinX);
    const bursts = [
      { fx: 0.16, fy: 118, col: '#FFE599', alt: '#FFF8E1', phase: 0.1, period: 3.6, r: 58 },
      { fx: 0.42, fy: 92, col: '#D96B8C', alt: '#FFD1E0', phase: 1.3, period: 4.1, r: 66 },
      { fx: 0.67, fy: 138, col: '#6CE8FF', alt: '#D9FAFF', phase: 2.2, period: 3.8, r: 54 },
      { fx: 0.86, fy: 108, col: '#F5C451', alt: '#D96B8C', phase: 3.0, period: 4.4, r: 62 },
    ];
    ctx.save();
    for (const b of bursts) {
      const cx = viewMinX + span * b.fx;
      const t = reducedMotion ? 0.48 : ((elapsed + b.phase) % b.period) / b.period;
      if (!reducedMotion && t > 0.78) continue;
      const ease = 1 - Math.pow(1 - Math.min(1, t / 0.72), 2);
      const radius = b.r * (0.28 + 0.72 * ease);
      const alpha = reducedMotion ? 0.72 : t < 0.18 ? t / 0.18 : Math.max(0, 1 - (t - 0.18) / 0.6);

      ctx.globalAlpha = alpha * 0.28;
      ctx.fillStyle = b.col;
      ctx.beginPath();
      ctx.arc(cx, b.fy, radius * 0.48, 0, Math.PI * 2);
      ctx.fill();

      const rays = 14;
      for (let i = 0; i < rays; i += 1) {
        const ang = (i * Math.PI * 2) / rays + b.phase;
        const inner = radius * 0.34;
        const outer = radius + (i % 2 === 0 ? 6 : -4);
        const drop = reducedMotion ? 0 : t * t * 18;
        ctx.globalAlpha = alpha * 0.9;
        ctx.strokeStyle = i % 2 === 0 ? b.col : b.alt;
        ctx.lineWidth = i % 2 === 0 ? 2 : 1.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * inner, b.fy + Math.sin(ang) * inner + drop * 0.4);
        ctx.lineTo(cx + Math.cos(ang) * outer, b.fy + Math.sin(ang) * outer + drop);
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * outer, b.fy + Math.sin(ang) * outer + drop, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawNewYearSkylineTile(
    x: number,
    baseY: number,
    elapsed: number,
    reducedMotion: boolean,
    tx: number,
  ): void {
    const ctx = this.ctx;
    ctx.save();
    // Glowing illuminated city towers
    const towers = [
      { dx: 18, w: 50, h: 118 },
      { dx: 82, w: 64, h: 164 },
      { dx: 164, w: 46, h: 132 },
      { dx: 230, w: 74, h: 188 },
      { dx: 326, w: 54, h: 142 },
      { dx: 394, w: 50, h: 108 },
    ];
    towers.forEach((tw, idx) => {
      ctx.fillStyle = '#121636';
      ctx.fillRect(x + tw.dx, baseY - tw.h, tw.w, tw.h + 4);
      ctx.fillStyle = '#D4A237';
      ctx.fillRect(x + tw.dx, baseY - tw.h, tw.w, 2.2);
      for (let wy = baseY - tw.h + 12; wy < baseY - 24; wy += 16) {
        for (let wx = x + tw.dx + 9; wx < x + tw.dx + tw.w - 9; wx += 13) {
          const lit = ((wx * 7 + wy * 3 + idx * 11) % 5) !== 0;
          if (!lit) continue;
          const flicker = reducedMotion ? 0.8 : 0.65 + 0.25 * Math.sin(elapsed * 2.2 + wx * 0.1 + idx);
          ctx.fillStyle = (wx + wy) % 3 === 0 ? `rgba(255, 229, 153, ${flicker.toFixed(2)})` : `rgba(217, 107, 140, ${(flicker * 0.72).toFixed(2)})`;
          ctx.fillRect(wx, wy, 4.5, 7);
        }
      }
    });

    // Illuminated suspension bridge silhouette across the front
    ctx.strokeStyle = 'rgba(212, 162, 55, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + 12, baseY - 52);
    ctx.quadraticCurveTo(x + 148, baseY - 12, x + 230, baseY - 68);
    ctx.quadraticCurveTo(x + 318, baseY - 12, x + 448, baseY - 52);
    ctx.stroke();

    // Glowing "2027" rooftop beacon on the centerpiece tower
    if (Math.abs(Math.round(tx / 460)) % 2 === 0) {
      const signX = x + 267;
      const signY = baseY - 208;
      ctx.fillStyle = '#0F1533';
      ctx.strokeStyle = '#FFE599';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(signX - 30, signY - 13, 60, 22, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFE599';
      ctx.font = '800 13px "Avenir Next", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('2027', signX, signY - 1.5);
    }
    ctx.restore();
  }

  private drawFarRidges(
    offset: number,
    viewMinX: number,
    viewMaxX: number,
    atmo: AtmospherePalette,
    isChristmas: boolean,
    isNewYear: boolean,
  ): void {
    const ctx = this.ctx;
    const period = 520;
    const baseY = GAME_CONFIG.PLAYFIELD_BOTTOM;
    const startX = Math.floor((viewMinX + offset) / period) * period - period;

    ctx.fillStyle = isChristmas ? '#1E3C54' : isNewYear ? '#1B1E47' : atmo.ridgeFar;
    ctx.beginPath();
    ctx.moveTo(viewMinX - 20, baseY + 10);
    for (let tx = startX; tx <= viewMaxX + offset + period; tx += period) {
      const x = tx - offset;
      if (isChristmas) {
        // Gentle snow-covered winter hills
        ctx.lineTo(x, baseY - 110);
        ctx.quadraticCurveTo(x + 95, baseY - 196, x + 195, baseY - 128);
        ctx.quadraticCurveTo(x + 310, baseY - 218, x + 425, baseY - 134);
        ctx.lineTo(x + period, baseY - 110);
      } else if (isNewYear || atmo.worldId === 'city' || atmo.worldId === 'neon_city' || atmo.worldId === 'uttarayan') {
        // Distant skyline / terrace silhouette
        const heights = [120, 175, 140, 200, 155, 185, 130, 165];
        const bw = period / heights.length;
        heights.forEach((h, idx) => {
          ctx.lineTo(x + idx * bw, baseY - h);
          ctx.lineTo(x + (idx + 1) * bw - 4, baseY - h);
          ctx.lineTo(x + (idx + 1) * bw - 4, baseY - 82);
        });
      } else if (atmo.worldId === 'desert') {
        ctx.lineTo(x, baseY - 96);
        ctx.quadraticCurveTo(x + 130, baseY - 170, x + 260, baseY - 110);
        ctx.quadraticCurveTo(x + 390, baseY - 160, x + period, baseY - 96);
      } else {
        ctx.lineTo(x, baseY - 125);
        ctx.quadraticCurveTo(x + 75, baseY - 210, x + 150, baseY - 148);
        ctx.quadraticCurveTo(x + 225, baseY - 96, x + 290, baseY - 172);
        ctx.quadraticCurveTo(x + 365, baseY - 238, x + 445, baseY - 140);
        ctx.lineTo(x + period, baseY - 125);
      }
    }
    ctx.lineTo(viewMaxX + 20, baseY + 10);
    ctx.closePath();
    ctx.fill();

    // Soft moonlit snow-cap crest on Christmas hills
    if (isChristmas) {
      ctx.strokeStyle = 'rgba(222, 238, 255, 0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let tx = startX; tx <= viewMaxX + offset + period; tx += period) {
        const x = tx - offset;
        ctx.moveTo(x, baseY - 110);
        ctx.quadraticCurveTo(x + 95, baseY - 196, x + 195, baseY - 128);
        ctx.quadraticCurveTo(x + 310, baseY - 218, x + 425, baseY - 134);
        ctx.lineTo(x + period, baseY - 110);
      }
      ctx.stroke();
    }
  }

  private drawMidCloudsAndLandmarks(
    offset: number,
    viewMinX: number,
    viewMaxX: number,
    elapsed: number,
    reducedMotion: boolean,
    atmo: AtmospherePalette,
    festivalEvent: FestivalEventId,
  ): void {
    const ctx = this.ctx;
    const period = 460;
    const baseY = GAME_CONFIG.PLAYFIELD_BOTTOM;
    const startX = Math.floor((viewMinX + offset) / period) * period - period;

    for (let tx = startX; tx <= viewMaxX + offset + period; tx += period) {
      const x = tx - offset;

      ctx.fillStyle = atmo.ridgeMid;
      if (atmo.worldId === 'city' || atmo.worldId === 'neon_city') {
        const isNeon = atmo.worldId === 'neon_city';
        const towers = [
          { dx: 30, w: 54, h: 120 },
          { dx: 110, w: 46, h: 158 },
          { dx: 190, w: 68, h: 98 },
          { dx: 290, w: 52, h: 146 },
          { dx: 374, w: 58, h: 112 },
        ];
        towers.forEach((tw, idx) => {
          ctx.fillStyle = atmo.ridgeMid;
          ctx.fillRect(x + tw.dx, baseY - tw.h, tw.w, tw.h + 4);
          ctx.fillStyle = isNeon
            ? idx % 2 === 0 ? 'rgba(64, 224, 255, 0.55)' : 'rgba(255, 79, 216, 0.55)'
            : 'rgba(255, 226, 168, 0.45)';
          for (let wy = baseY - tw.h + 14; wy < baseY - 22; wy += 18) {
            for (let wx = x + tw.dx + 10; wx < x + tw.dx + tw.w - 10; wx += 14) {
              ctx.fillRect(wx, wy, 5, 7);
            }
          }
        });
      } else {
        ctx.beginPath();
        ctx.moveTo(x - 10, baseY + 4);
        ctx.quadraticCurveTo(x + 115, baseY - 118, x + 245, baseY - 62);
        ctx.quadraticCurveTo(x + 355, baseY - 124, x + period + 10, baseY + 4);
        ctx.closePath();
        ctx.fill();
      }

      if (atmo.worldId === 'christmas' || festivalEvent === 'christmas') {
        this.drawChristmasVillageTile(x, baseY, elapsed, reducedMotion, tx);
      } else if (atmo.worldId === 'new_year' || festivalEvent === 'new_year') {
        this.drawNewYearSkylineTile(x, baseY, elapsed, reducedMotion, tx);
      } else if (atmo.worldId === 'sanctuary') {
        const sx = x + 116;
        const sy = baseY - 114;
        ctx.fillStyle = 'rgba(239, 232, 217, 0.62)';
        ctx.beginPath();
        ctx.moveTo(sx - 6, sy + 32);
        ctx.lineTo(sx - 4, sy);
        ctx.lineTo(sx + 4, sy);
        ctx.lineTo(sx + 6, sy + 32);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(sx - 5.5, sy);
        ctx.lineTo(sx, sy - 8);
        ctx.lineTo(sx + 5.5, sy);
        ctx.closePath();
        ctx.fill();
        if (atmo.lanternGlow > 0.1) {
          ctx.fillStyle = `rgba(255, 218, 128, ${(atmo.lanternGlow * 0.9).toFixed(3)})`;
          ctx.fillRect(sx - 1.5, sy + 12, 3, 5);
        }
        ctx.save();
        ctx.translate(sx, sy + 3);
        ctx.rotate(reducedMotion ? 0.45 : elapsed * 0.45 + tx * 0.01);
        ctx.strokeStyle = 'rgba(244, 237, 224, 0.65)';
        ctx.lineWidth = 1.6;
        for (let b = 0; b < 4; b += 1) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, -16);
          ctx.stroke();
          ctx.fillStyle = 'rgba(244, 237, 224, 0.34)';
          ctx.fillRect(0.6, -15, 4.2, 10);
        }
        ctx.restore();
      } else if (atmo.worldId === 'uttarayan' || festivalEvent !== 'none') {
        // Distant floating festive paper lanterns (pure sky craft)
        for (let l = 0; l < 3; l += 1) {
          const lx = x + 90 + l * 130;
          const ly = baseY - 210 - (l % 2) * 58 + (reducedMotion ? 0 : Math.sin(elapsed * 1.3 + l + tx * 0.01) * 10);
          ctx.fillStyle = 'rgba(255, 206, 98, 0.68)';
          ctx.beginPath();
          ctx.roundRect(lx - 5, ly - 7, 10, 14, 3);
          ctx.fill();
        }
      } else if (atmo.worldId === 'sky' || atmo.worldId === 'cloud_kingdom') {
        const ix = x + 150;
        const iy = baseY - 290 + (reducedMotion ? 0 : Math.sin(elapsed * 0.9 + tx * 0.01) * 7);
        ctx.fillStyle = atmo.worldId === 'cloud_kingdom' ? 'rgba(255, 238, 250, 0.72)' : 'rgba(130, 178, 214, 0.52)';
        ctx.beginPath();
        ctx.ellipse(ix, iy, 36, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(ix - 28, iy + 2);
        ctx.lineTo(ix, iy + 32);
        ctx.lineTo(ix + 28, iy + 2);
        ctx.closePath();
        ctx.fill();
      } else if (atmo.worldId === 'mountain' || atmo.worldId === 'snow_mountain') {
        // Crisp pine silhouettes & snow caps
        ctx.fillStyle = atmo.worldId === 'snow_mountain' ? '#FFFFFF' : 'rgba(52, 86, 76, 0.55)';
        ctx.beginPath();
        ctx.moveTo(x + 110, baseY - 120);
        ctx.lineTo(x + 92, baseY - 62);
        ctx.lineTo(x + 128, baseY - 62);
        ctx.closePath();
        ctx.fill();
      } else if (atmo.worldId === 'magical_forest') {
        // Soft glowing forest lanterns
        for (let l = 0; l < 4; l += 1) {
          const lx = x + 60 + l * 100;
          const ly = baseY - 120 - (l % 2) * 34 + (reducedMotion ? 0 : Math.sin(elapsed * 1.8 + l) * 8);
          ctx.fillStyle = 'rgba(140, 255, 224, 0.58)';
          ctx.beginPath();
          ctx.arc(lx, ly, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (atmo.worldId === 'jungle') {
        ctx.fillStyle = 'rgba(28, 76, 46, 0.55)';
        ctx.beginPath();
        ctx.arc(x + 120, baseY - 88, 34, 0, Math.PI * 2);
        ctx.arc(x + 158, baseY - 76, 26, 0, Math.PI * 2);
        ctx.fill();
      } else if (atmo.worldId === 'underwater') {
        ctx.strokeStyle = 'rgba(66, 192, 165, 0.45)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        for (let k = 0; k < 3; k += 1) {
          const kx = x + 90 + k * 24;
          const sway = reducedMotion ? 0 : Math.sin(elapsed * 1.6 + k) * 9;
          ctx.beginPath();
          ctx.moveTo(kx, baseY);
          ctx.quadraticCurveTo(kx + sway, baseY - 50, kx - sway * 0.6, baseY - 96 - k * 14);
          ctx.stroke();
        }
      }

      if (atmo.worldId !== 'space' && atmo.worldId !== 'underwater') {
        ctx.fillStyle = atmo.cloudMid;
        ctx.save();
        ctx.globalAlpha = atmo.lanternGlow > 0.5 ? 0.42 : 0.84;
        this.drawCloudPuff(x + 310, baseY - 178, 1.0);
        this.drawCloudPuff(x + 88, baseY - 224, 0.72);
        ctx.restore();
      }
    }
  }

  private drawChristmasVillageTile(
    x: number,
    baseY: number,
    elapsed: number,
    reducedMotion: boolean,
    tx: number,
  ): void {
    const ctx = this.ctx;
    // Decorated evergreen Christmas tree with twinkling bulbs & golden star topper
    const drawTree = (cx: number, groundY: number, s: number, decorated: boolean) => {
      ctx.fillStyle = '#4A2C1D';
      ctx.fillRect(cx - 3.5 * s, groundY - 12 * s, 7 * s, 12 * s);
      const tiers = [
        { y: -12, w: 28, h: 24 },
        { y: -28, w: 22, h: 22 },
        { y: -44, w: 16, h: 20 },
      ];
      tiers.forEach((tier) => {
        ctx.fillStyle = decorated ? '#165A3B' : '#1A4B3C';
        ctx.beginPath();
        ctx.moveTo(cx, groundY + (tier.y - tier.h) * s);
        ctx.lineTo(cx - tier.w * s, groundY + tier.y * s);
        ctx.lineTo(cx + tier.w * s, groundY + tier.y * s);
        ctx.closePath();
        ctx.fill();
        // Snow-dusted pine lip
        ctx.fillStyle = 'rgba(240, 248, 255, 0.85)';
        ctx.beginPath();
        ctx.moveTo(cx, groundY + (tier.y - tier.h) * s);
        ctx.lineTo(cx - tier.w * 0.42 * s, groundY + (tier.y - tier.h * 0.56) * s);
        ctx.lineTo(cx + tier.w * 0.42 * s, groundY + (tier.y - tier.h * 0.56) * s);
        ctx.closePath();
        ctx.fill();
      });
      if (decorated) {
        const bulbPalette = ['#FF4D4D', '#FFD94D', '#7CE8FF', '#FF9EE2'];
        const bulbPts = [
          [-14, -18], [0, -16], [13, -19],
          [-9, -34], [6, -33], [-2, -46],
        ];
        bulbPts.forEach(([bx, by], i) => {
          const twinkle = reducedMotion ? 0.9 : 0.55 + 0.45 * Math.sin(elapsed * 4.2 + i * 1.3 + tx * 0.01);
          ctx.globalAlpha = twinkle;
          ctx.fillStyle = bulbPalette[i % bulbPalette.length];
          ctx.beginPath();
          ctx.arc(cx + bx * s, groundY + by * s, 2.3 * s, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;
        // Golden star topper
        const starY = groundY - 66 * s;
        ctx.fillStyle = '#FFD94D';
        ctx.beginPath();
        ctx.arc(cx, starY, 3.8 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // Cozy snow-roofed log cabin with warm glowing windows & chimney smoke
    const cx = x + 235;
    const cy = baseY - 2;
    ctx.fillStyle = '#6B3E26';
    ctx.fillRect(cx - 26, cy - 38, 52, 38);
    // Roof & thick snow cap
    ctx.fillStyle = '#8E1E1E';
    ctx.beginPath();
    ctx.moveTo(cx - 32, cy - 36);
    ctx.lineTo(cx, cy - 64);
    ctx.lineTo(cx + 32, cy - 36);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#F2F8FF';
    ctx.beginPath();
    ctx.moveTo(cx - 33, cy - 35);
    ctx.lineTo(cx, cy - 65);
    ctx.lineTo(cx + 33, cy - 35);
    ctx.lineTo(cx + 26, cy - 33);
    ctx.lineTo(cx, cy - 56);
    ctx.lineTo(cx - 26, cy - 33);
    ctx.closePath();
    ctx.fill();
    // Chimney + gentle smoke puffs
    ctx.fillStyle = '#5C3022';
    ctx.fillRect(cx + 12, cy - 62, 9, 16);
    if (!reducedMotion) {
      for (let p = 0; p < 3; p += 1) {
        const rise = ((elapsed * 18 + p * 14) % 42);
        const a = Math.max(0, 0.34 - rise / 120);
        ctx.fillStyle = `rgba(232, 240, 248, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(cx + 16 + Math.sin(elapsed * 1.8 + p) * 5, cy - 66 - rise, 4.5 + rise * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Warm glowing cabin windows & wreath door
    ctx.fillStyle = '#FFD966';
    ctx.fillRect(cx - 19, cy - 26, 11, 11);
    ctx.fillRect(cx + 8, cy - 26, 11, 11);
    ctx.fillStyle = '#4A2511';
    ctx.fillRect(cx - 4, cy - 22, 8, 22);
    ctx.fillStyle = '#1E6F4A';
    ctx.beginPath();
    ctx.arc(cx, cy - 13, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#D63232';
    ctx.beginPath();
    ctx.arc(cx, cy - 15.5, 1, 0, Math.PI * 2);
    ctx.fill();

    // Decorated & snowy pine trees
    drawTree(x + 92, baseY, 1.05, true);
    drawTree(x + 150, baseY, 0.78, false);
    drawTree(x + 332, baseY, 0.92, true);
    drawTree(x + 412, baseY, 0.72, false);

    // Friendly snowman with scarf & carrot nose
    const mx = x + 372;
    ctx.fillStyle = '#F2F8FF';
    ctx.beginPath();
    ctx.arc(mx, baseY - 10, 10, 0, Math.PI * 2);
    ctx.arc(mx, baseY - 24, 7.2, 0, Math.PI * 2);
    ctx.arc(mx, baseY - 35, 5.2, 0, Math.PI * 2);
    ctx.fill();
    // Red scarf
    ctx.fillStyle = '#D63232';
    ctx.fillRect(mx - 5.5, baseY - 31, 11, 3.2);
    ctx.fillRect(mx + 2, baseY - 29, 2.8, 7.5);
    // Top hat
    ctx.fillStyle = '#1B2533';
    ctx.fillRect(mx - 6.5, baseY - 40, 13, 2);
    ctx.fillRect(mx - 4, baseY - 47, 8, 7.5);
    // Carrot nose
    ctx.fillStyle = '#F27D24';
    ctx.beginPath();
    ctx.moveTo(mx + 4, baseY - 35.5);
    ctx.lineTo(mx + 10.5, baseY - 34.5);
    ctx.lineTo(mx + 4, baseY - 33);
    ctx.closePath();
    ctx.fill();
  }

  private drawCloudPuff(x: number, y: number, scale: number): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(x, y, 20 * scale, 0, Math.PI * 2);
    ctx.arc(x + 22 * scale, y - 8 * scale, 24 * scale, 0, Math.PI * 2);
    ctx.arc(x + 48 * scale, y, 18 * scale, 0, Math.PI * 2);
    ctx.arc(x + 22 * scale, y + 6 * scale, 18 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawAmbientMotes(
    world: WorldState,
    viewMinX: number,
    viewMaxX: number,
    atmo: AtmospherePalette,
    glowCore: string | null,
  ): void {
    const ctx = this.ctx;
    const span = Math.max(460, viewMaxX - viewMinX);
    ctx.save();
    for (let i = 0; i < world.ambientMotes.length; i += 1) {
      const m = world.ambientMotes[i];
      const scrollFrac = ((world.scrollDistance * m.speedMul) / span) % 1;
      const fx = (((m.nx - scrollFrac) % 1) + 1) % 1;
      const x = viewMinX + fx * span;
      const isRising = atmo.worldId === 'underwater' || atmo.worldId === 'volcanic';
      const y = isRising
        ? ((((m.ny - world.elapsedTime * 0.08 * m.speedMul * 4) % 1) + 1) % 1) * GAME_CONFIG.PLAYFIELD_BOTTOM
        : m.ny * GAME_CONFIG.PLAYFIELD_BOTTOM + Math.sin(world.elapsedTime * 1.4 + m.driftPhase) * 9;

      ctx.globalAlpha = m.alpha * (atmo.isNight ? 0.95 : 1);
      if (atmo.worldId === 'underwater') {
        ctx.strokeStyle = atmo.moteColor;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, m.size * 1.8, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = glowCore ?? atmo.moteColor;
        ctx.beginPath();
        ctx.arc(x, y, atmo.isNight ? m.size * 1.15 : m.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawWeatherOverlay(world: WorldState, viewMinX: number, viewMaxX: number, isChristmas: boolean): void {
    const ctx = this.ctx;
    const t = world.elapsedTime;
    const span = Math.max(480, viewMaxX - viewMinX);
    ctx.save();

    if (world.weather === 'rain' || world.weather === 'thunderstorm') {
      const count = world.weather === 'thunderstorm' ? 42 : 28;
      ctx.strokeStyle = world.weather === 'thunderstorm' ? 'rgba(200, 224, 255, 0.36)' : 'rgba(210, 232, 250, 0.28)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < count; i += 1) {
        const px = viewMinX + ((((i * 97 - t * 210) % span) + span) % span);
        const py = ((i * 73 + t * 520) % (GAME_CONFIG.PLAYFIELD_BOTTOM + 40)) - 20;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 6, py + 15);
        ctx.stroke();
      }
    } else if (world.weather === 'snow') {
      const count = isChristmas ? 40 : 32;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.strokeStyle = 'rgba(230, 244, 255, 0.65)';
      ctx.lineWidth = 1;
      for (let i = 0; i < count; i += 1) {
        const px = viewMinX + ((((i * 83 - t * 38 + Math.sin(t * 2 + i) * 14) % span) + span) % span);
        const py = (i * 59 + t * (48 + (i % 4) * 14)) % GAME_CONFIG.PLAYFIELD_BOTTOM;
        if (isChristmas && i % 5 === 0) {
          // Crisp 6-point crystal snowflake
          const r = 4.2 + (i % 2) * 1.4;
          ctx.beginPath();
          for (let a = 0; a < 3; a += 1) {
            const ang = (a * Math.PI) / 3 + t * 0.4 + i;
            ctx.moveTo(px - Math.cos(ang) * r, py - Math.sin(ang) * r);
            ctx.lineTo(px + Math.cos(ang) * r, py + Math.sin(ang) * r);
          }
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(px, py, 1.5 + (i % 3) * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (world.weather === 'fog') {
      const fg = ctx.createLinearGradient(0, 0, 0, GAME_CONFIG.PLAYFIELD_BOTTOM);
      fg.addColorStop(0, 'rgba(225, 235, 240, 0.24)');
      fg.addColorStop(0.5, 'rgba(225, 235, 240, 0.08)');
      fg.addColorStop(1, 'rgba(225, 235, 240, 0.28)');
      ctx.fillStyle = fg;
      ctx.fillRect(viewMinX, 0, span, GAME_CONFIG.PLAYFIELD_BOTTOM);
    } else if (world.weather === 'meteor_shower') {
      for (let i = 0; i < 3; i += 1) {
        const prog = ((t * 0.38 + i * 0.33) % 1);
        const sx = viewMaxX - prog * span * 1.1;
        const sy = 40 + i * 70 + prog * 180;
        const grad = ctx.createLinearGradient(sx, sy, sx + 54, sy - 24);
        grad.addColorStop(0, 'rgba(255, 250, 215, 0.9)');
        grad.addColorStop(1, 'rgba(255, 250, 215, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 54, sy - 24);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private drawDustStreaks(scroll: number, viewMinX: number, viewMaxX: number, elapsed: number): void {
    const ctx = this.ctx;
    const span = Math.max(520, viewMaxX - viewMinX);
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i += 1) {
      const speedMul = 1.15 + (i % 4) * 0.28;
      const baseFrac = (i * 0.381966) % 1;
      const travel = ((scroll * speedMul + elapsed * (42 + (i % 3) * 18)) / span) % 1;
      const fx = (((baseFrac - travel) % 1) + 1) % 1;
      const x = viewMinX + fx * span;
      const y = 38 + ((i * 53) % Math.max(120, GAME_CONFIG.PLAYFIELD_BOTTOM - 76)) + Math.sin(elapsed * 2.2 + i * 1.3) * 8;
      const len = 34 + (i % 5) * 16;
      const alpha = 0.14 + (i % 3) * 0.06;
      const grad = ctx.createLinearGradient(x, y, x + len, y);
      grad.addColorStop(0, 'rgba(246, 214, 162, 0)');
      grad.addColorStop(0.5, `rgba(246, 214, 162, ${alpha.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(232, 182, 120, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y + Math.sin(elapsed * 1.5 + i) * 2.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSpeedWindLines(
    scroll: number,
    viewMinX: number,
    viewMaxX: number,
    difficultyLevel: number,
    isNight: boolean,
  ): void {
    const ctx = this.ctx;
    const intensity = Math.max(0, Math.min(1, (difficultyLevel - 0.22) / 0.78));
    if (intensity <= 0.02) return;
    const span = Math.max(520, viewMaxX - viewMinX);
    const count = Math.round(4 + intensity * 8);
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i += 1) {
      const speedMul = 1.9 + (i % 3) * 0.45;
      const baseFrac = (i * 0.618034) % 1;
      const travel = ((scroll * speedMul) / span) % 1;
      const fx = (((baseFrac - travel) % 1) + 1) % 1;
      const x = viewMinX + fx * span;
      const y = 32 + ((i * 71) % Math.max(120, GAME_CONFIG.PLAYFIELD_BOTTOM - 64));
      const len = 28 + intensity * 44 + (i % 3) * 12;
      const alpha = (0.1 + intensity * 0.16) * (isNight ? 0.85 : 1);
      ctx.strokeStyle = isNight
        ? `rgba(218, 232, 255, ${alpha.toFixed(3)})`
        : `rgba(255, 252, 240, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPressureZone(
    pz: AirPressureZone,
    elapsed: number,
    reducedMotion: boolean,
    isNight: boolean,
  ): void {
    const ctx = this.ctx;
    const isUp = pz.kind === 'updraft';
    const isJet = pz.kind === 'jetstream';
    const rgb = isJet ? '255, 210, 86' : isUp ? '96, 238, 198' : '244, 134, 112';
    ctx.save();
    ctx.fillStyle = `rgba(${rgb}, ${isNight ? '0.13' : '0.11'})`;
    ctx.strokeStyle = `rgba(${rgb}, 0.34)`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.roundRect(pz.x, pz.y, pz.width, pz.height, 14);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    const lines = 4;
    ctx.strokeStyle = `rgba(${rgb}, 0.56)`;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < lines; i += 1) {
      const frac = (i + 0.5) / lines;
      const shift = reducedMotion ? 0 : (elapsed * 72 + i * 24) % 44;
      if (isJet) {
        const y = pz.y + pz.height * frac;
        const x0 = pz.x + 10 + shift * 0.5;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(Math.min(pz.x + pz.width - 10, x0 + 36), y);
        ctx.stroke();
      } else {
        const x = pz.x + pz.width * frac;
        const dir = isUp ? -1 : 1;
        const yMid = pz.y + pz.height * 0.5 + dir * (shift - 22) * 0.8;
        ctx.beginPath();
        ctx.moveTo(x - 6, yMid - dir * 5);
        ctx.lineTo(x, yMid + dir * 5);
        ctx.lineTo(x + 6, yMid - dir * 5);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawCycloneWarningArrow(x: number, y: number, variant: WindCyclone['variant'], elapsed: number): void {
    const ctx = this.ctx;
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 12);
    ctx.save();
    ctx.globalAlpha = 0.45 + pulse * 0.5;
    ctx.fillStyle =
      variant === 'giant'
        ? '#FF9E2C'
        : variant === 'extreme'
          ? '#FF4F7B'
          : variant === 'storm'
            ? '#B672FF'
            : '#F2B84B';
    const size = variant === 'giant' ? 14 : 10;
    ctx.beginPath();
    ctx.moveTo(x + size + 2, y);
    ctx.lineTo(x - 4, y - size);
    ctx.lineTo(x - 4, y + size);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawWindCyclone(
    c: WindCyclone,
    elapsed: number,
    reducedMotion: boolean,
    isNight: boolean,
  ): void {
    const ctx = this.ctx;
    const isUp = c.direction === 'up';
    const isGiant = c.variant === 'giant';
    const isExtreme = c.variant === 'extreme';
    const isStorm = c.variant === 'storm';
    const rgb = isGiant
      ? '255, 162, 54'
      : isExtreme
        ? '255, 79, 123'
        : isStorm
          ? '182, 114, 255'
          : isUp
            ? '64, 210, 218'
            : '236, 134, 58';
    const coreColor = isGiant
      ? 'rgba(255, 240, 206, 0.96)'
      : isExtreme
        ? 'rgba(255, 224, 234, 0.94)'
        : isStorm
          ? 'rgba(240, 224, 255, 0.88)'
          : isUp
            ? isNight ? 'rgba(170, 250, 255, 0.78)' : 'rgba(225, 253, 255, 0.82)'
            : isNight ? 'rgba(255, 204, 148, 0.78)' : 'rgba(255, 236, 206, 0.82)';

    ctx.save();
    ctx.translate(c.x, c.y);

    const aura = ctx.createRadialGradient(0, 0, 6, 0, 0, c.radiusY);
    aura.addColorStop(0, `rgba(${rgb}, ${isExtreme ? '0.42' : isStorm ? '0.36' : isNight ? '0.28' : '0.24'})`);
    aura.addColorStop(0.55, `rgba(${rgb}, ${isNight ? '0.13' : '0.1'})`);
    aura.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.save();
    ctx.scale(c.radiusX / c.radiusY, 1);
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, c.radiusY, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const flowDir = isUp ? -1 : 1;
    const speed = reducedMotion ? 0 : isExtreme ? 3.0 : isStorm ? 2.4 : 1.75;
    const rings = isExtreme ? 7 : isStorm ? 6 : 5;
    ctx.lineCap = 'round';
    for (let i = 0; i < rings; i += 1) {
      const progress = (((i / rings) + elapsed * 0.42 * speed) % 1 + 1) % 1;
      const yFrac = isUp ? 1 - progress * 2 : progress * 2 - 1;
      const bandY = yFrac * (c.radiusY * 0.82);
      const taper = 0.56 + 0.44 * (1 - Math.abs(yFrac) * 0.75);
      const rx = c.radiusX * 0.9 * taper;
      const ry = Math.max(4, rx * 0.24);
      const edgeFade = Math.sin(progress * Math.PI);
      const spinPhase = reducedMotion ? i * 1.1 : elapsed * 5.2 * flowDir + c.phase + i * 1.25;

      ctx.strokeStyle = `rgba(${rgb}, ${(0.68 * edgeFade).toFixed(3)})`;
      ctx.lineWidth = isExtreme ? 3.2 : isStorm ? 2.8 : 2.4;
      ctx.beginPath();
      ctx.ellipse(0, bandY, rx, ry, 0, spinPhase, spinPhase + Math.PI * 1.35);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.38 * edgeFade).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, bandY, rx * 0.82, ry * 0.82, 0, spinPhase + 0.25, spinPhase + Math.PI * 0.95);
      ctx.stroke();
    }

    // Orbiting debris dust specks around intense cyclones
    if (!reducedMotion && (isStorm || isExtreme)) {
      ctx.fillStyle = coreColor;
      const count = isExtreme ? 6 : 4;
      for (let d = 0; d < count; d += 1) {
        const ang = elapsed * 4.5 + d * ((Math.PI * 2) / count);
        const dy = Math.sin(elapsed * 2 + d) * (c.radiusY * 0.6);
        const dx = Math.cos(ang) * (c.radiusX * 0.92);
        ctx.fillRect(dx - 1.5, dy - 1.5, 3, 3);
      }
    }

    ctx.strokeStyle = coreColor;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    const chevronDir = isUp ? -1 : 1;
    for (let i = -1; i <= 1; i += 1) {
      const bob = reducedMotion ? 0 : (((elapsed * 1.5) % 1) * 18 - 9) * chevronDir;
      const cy = i * 26 + bob;
      const fade = Math.max(0.18, 1 - Math.abs(cy) / (c.radiusY * 0.78));
      ctx.globalAlpha = fade * 0.9;
      ctx.beginPath();
      ctx.moveTo(-8, cy - 4 * chevronDir);
      ctx.lineTo(0, cy + 4 * chevronDir);
      ctx.lineTo(8, cy - 4 * chevronDir);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawSpecialEvent(ev: SpecialEventItem, elapsed: number, reducedMotion: boolean, isChristmas: boolean, isNewYear: boolean): void {
    const ctx = this.ctx;
    const pulse = reducedMotion ? 1 : 0.94 + 0.08 * Math.sin(elapsed * 5 + ev.phase);
    ctx.save();
    ctx.translate(ev.x, ev.y);
    ctx.scale(pulse, pulse);

    if (ev.kind === 'flying_ring') {
      ctx.strokeStyle = isChristmas ? '#FF4D4D' : isNewYear ? '#FFE599' : '#FFD94D';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, ev.radius * 0.56, ev.radius, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = isChristmas ? '#FFF8EC' : isNewYear ? '#D96B8C' : '#FFF8DC';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, ev.radius * 0.44, ev.radius * 0.82, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ev.kind === 'treasure_chest') {
      if (isChristmas) {
        // Wrapped crimson Christmas gift box with gold ribbon & bow
        ctx.fillStyle = '#C82B2B';
        ctx.strokeStyle = '#7A1111';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-13, -10, 26, 22, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFD94D';
        ctx.fillRect(-2.5, -10, 5, 22);
        ctx.fillRect(-13, -1, 26, 4.5);
        // Bow loops on top
        ctx.strokeStyle = '#FFD94D';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(-4.5, -12.5, 4.5, 2.6, -0.4, 0, Math.PI * 2);
        ctx.ellipse(4.5, -12.5, 4.5, 2.6, 0.4, 0, Math.PI * 2);
        ctx.stroke();
      } else if (isNewYear) {
        ctx.fillStyle = '#252B60';
        ctx.strokeStyle = '#FFE599';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-13, -10, 26, 22, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#D4A237';
        ctx.fillRect(-2.5, -10, 5, 22);
        ctx.fillRect(-13, -1, 26, 4.5);
        ctx.strokeStyle = '#FFE599';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(-4.5, -12.5, 4.5, 2.6, -0.4, 0, Math.PI * 2);
        ctx.ellipse(4.5, -12.5, 4.5, 2.6, 0.4, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#9E5B1E';
        ctx.strokeStyle = '#FFD94D';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-14, -10, 28, 20, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFD94D';
        ctx.fillRect(-14, -2, 28, 4);
        ctx.fillRect(-3, -4, 6, 8);
      }
    } else if (ev.kind === 'mystery_box') {
      if (isChristmas) {
        // Emerald holiday present mystery box
        ctx.fillStyle = '#1E6F4A';
        ctx.strokeStyle = '#FFD94D';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-13, -13, 26, 26, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#D63232';
        ctx.fillRect(-2.5, -13, 5, 26);
        ctx.fillStyle = '#FFF5D1';
        ctx.font = '800 15px "Avenir Next", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', 0, 1);
      } else if (isNewYear) {
        ctx.fillStyle = '#D96B8C';
        ctx.strokeStyle = '#FFE599';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-13, -13, 26, 26, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFE599';
        ctx.fillRect(-2.5, -13, 5, 26);
        ctx.fillStyle = '#0F1533';
        ctx.font = '800 15px "Avenir Next", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', 0, 1);
      } else {
        ctx.fillStyle = '#6B4CE6';
        ctx.strokeStyle = '#E0D6FF';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-13, -13, 26, 26, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFE57F';
        ctx.font = '800 15px "Avenir Next", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', 0, 1);
      }
    } else if (ev.kind === 'secret_lotus') {
      ctx.fillStyle = 'rgba(130, 255, 224, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#66FFD1';
      ctx.strokeStyle = '#0F5C4E';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 6; i += 1) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 3);
        ctx.beginPath();
        ctx.ellipse(0, -8, 4, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (ev.kind === 'safe_zone') {
      ctx.fillStyle = 'rgba(82, 232, 168, 0.18)';
      ctx.strokeStyle = '#52E8A8';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, ev.radius + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#D6FFF0';
      ctx.font = '800 11px "Avenir Next", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SAFE', 0, 0.5);
    } else if (ev.kind === 'portal') {
      const spin = reducedMotion ? 0 : elapsed * 3.8;
      ctx.rotate(spin);
      ctx.strokeStyle = '#5AF2FF';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, ev.radius * 0.92, 0, Math.PI * 1.5);
      ctx.stroke();
      ctx.strokeStyle = '#C69BFF';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, ev.radius * 0.62, Math.PI * 0.5, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(128, 240, 255, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, ev.radius * 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (ev.kind === 'blueprint') {
      ctx.fillStyle = '#1D5FD4';
      ctx.strokeStyle = '#B8E4FF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-13, -10, 26, 20, 3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(224, 244, 255, 0.8)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(0, -6);
      ctx.lineTo(7, 0);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.stroke();
    } else if (ev.kind === 'secret_symbol') {
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
      glow.addColorStop(0, 'rgba(255, 222, 102, 0.68)');
      glow.addColorStop(1, 'rgba(255, 190, 64, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFE46B';
      ctx.strokeStyle = '#7A4F08';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 12 : 5.5;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // boost_current
      ctx.strokeStyle = '#FFBC42';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let k = -1; k <= 1; k += 1) {
        ctx.beginPath();
        ctx.moveTo(k * 7 - 4, -8);
        ctx.lineTo(k * 7 + 4, 0);
        ctx.lineTo(k * 7 - 4, 8);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private drawBossEncounter(boss: BossEncounter, elapsed: number, reducedMotion: boolean): void {
    const ctx = this.ctx;
    const pulse = reducedMotion ? 1 : 0.92 + 0.08 * Math.sin(elapsed * 6);
    ctx.save();
    ctx.translate(boss.x, boss.y);

    // Aura warning ring
    const grad = ctx.createRadialGradient(0, 0, 14, 0, 0, 68 * pulse);
    grad.addColorStop(0, 'rgba(255, 86, 112, 0.45)');
    grad.addColorStop(0.6, 'rgba(148, 86, 255, 0.22)');
    grad.addColorStop(1, 'rgba(148, 86, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 68 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Outer spinning geometric sky-crest (not a bird!)
    ctx.save();
    ctx.rotate(reducedMotion ? 0 : elapsed * 1.8);
    ctx.strokeStyle = '#FF8FA3';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? 40 : 28;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Core diamond lantern eye
    ctx.fillStyle = '#2B1640';
    ctx.strokeStyle = '#FFD94D';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(24, 0);
    ctx.lineTo(0, 24);
    ctx.lineTo(-24, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FF5E7E';
    ctx.beginPath();
    ctx.arc(0, 0, 8 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawPracticeGuide(world: WorldState): void {
    const next = world.obstacles.find((o) => o.x + o.width > world.player.x);
    if (!next) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 248, 210, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(world.player.x, next.gapCenterY);
    ctx.lineTo(next.x + next.width, next.gapCenterY);
    ctx.stroke();
    ctx.restore();
  }

  private drawCeilingBoundary(viewMinX: number, viewMaxX: number, scroll: number): void {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, -16, 0, 22);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.44)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(viewMinX, -16, viewMaxX - viewMinX, 38);

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 252, 240, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([14, 18]);
    ctx.lineDashOffset = scroll * 0.6;
    ctx.beginPath();
    ctx.moveTo(viewMinX, GAME_CONFIG.CEILING_Y + 1.5);
    ctx.lineTo(viewMaxX, GAME_CONFIG.CEILING_Y + 1.5);
    ctx.stroke();
    ctx.restore();
  }

  private drawReadyBreezeCue(player: Player, elapsed: number, glowRgb: string | null): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = glowRgb ? `rgba(${glowRgb}, 0.52)` : 'rgba(255, 253, 245, 0.36)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.setLineDash([6, 10]);
    ctx.lineDashOffset = -elapsed * 26;
    ctx.beginPath();
    ctx.moveTo(player.x + 28, player.y + 4);
    ctx.bezierCurveTo(player.x + 62, player.y - 26, player.x + 98, player.y + 22, player.x + 132, player.y - 8);
    ctx.stroke();
    ctx.restore();
  }

  private drawWindGate(
    obs: ObstaclePair,
    atmo: AtmospherePalette,
    worldDef: ReturnType<typeof getWorldDef>,
    isBestTarget: boolean,
    elapsedTime: number,
    reducedMotion: boolean,
    isChristmas: boolean,
    isNewYear: boolean,
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = obs.alpha;

    if (obs.isBonusGate) {
      const bg = ctx.createLinearGradient(obs.x, obs.topBottomY, obs.x + obs.width, obs.bottomTopY);
      bg.addColorStop(0, 'rgba(255, 217, 77, 0.08)');
      bg.addColorStop(0.5, 'rgba(255, 217, 77, 0.28)');
      bg.addColorStop(1, 'rgba(255, 217, 77, 0.08)');
      ctx.fillStyle = bg;
      ctx.fillRect(obs.x + 4, obs.topBottomY, obs.width - 8, obs.gapHeight);
    } else if (atmo.sunbeamAlpha > 0.01) {
      const gapGrad = ctx.createLinearGradient(obs.x, obs.topBottomY, obs.x + obs.width, obs.bottomTopY);
      gapGrad.addColorStop(0, `rgba(255, 249, 224, ${(atmo.sunbeamAlpha * 0.25).toFixed(3)})`);
      gapGrad.addColorStop(0.5, `rgba(255, 249, 224, ${atmo.sunbeamAlpha.toFixed(3)})`);
      gapGrad.addColorStop(1, `rgba(255, 249, 224, ${(atmo.sunbeamAlpha * 0.2).toFixed(3)})`);
      ctx.fillStyle = gapGrad;
      ctx.fillRect(obs.x + 4, obs.topBottomY, obs.width - 8, obs.gapHeight);
    }

    const upperHeight = obs.topBottomY - GAME_CONFIG.CEILING_Y;
    if (upperHeight > 0) {
      this.drawGateColumn(
        obs.x,
        GAME_CONFIG.CEILING_Y - 12,
        obs.width,
        upperHeight + 12,
        'top',
        obs.styleVariant,
        obs.clearFlash,
        atmo.lanternGlow,
        worldDef,
        obs.behavior === 'phasing' && !obs.solid,
        obs.isBonusGate,
        isChristmas,
        isNewYear,
      );
    }

    const lowerHeight = GAME_CONFIG.PLAYFIELD_BOTTOM - obs.bottomTopY;
    if (lowerHeight > 0) {
      this.drawGateColumn(
        obs.x,
        obs.bottomTopY,
        obs.width,
        lowerHeight + 6,
        'bottom',
        obs.styleVariant,
        obs.clearFlash,
        atmo.lanternGlow,
        worldDef,
        obs.behavior === 'phasing' && !obs.solid,
        obs.isBonusGate,
        isChristmas,
        isNewYear,
      );
    }

    if (obs.isBonusGate) {
      ctx.fillStyle = '#FFD94D';
      ctx.strokeStyle = '#5C3C08';
      ctx.lineWidth = 1.6;
      ctx.font = '800 11px "Avenir Next", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText('+2', obs.x + obs.width * 0.5, obs.gapCenterY);
      ctx.fillText('+2', obs.x + obs.width * 0.5, obs.gapCenterY);
    }

    if (obs.behavior === 'rotating' && !reducedMotion) {
      const cx = obs.x + obs.width * 0.5;
      const cy = obs.topBottomY - 13;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(elapsedTime * 2.8);
      ctx.strokeStyle = PALETTE.gateRimBrassLight;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(10, 0);
      ctx.moveTo(0, -10);
      ctx.lineTo(0, 10);
      ctx.stroke();
      ctx.restore();
    }

    if (isBestTarget) {
      const cx = obs.x + obs.width / 2;
      const by = Math.max(26, obs.topBottomY - 38);
      ctx.globalAlpha = 1;
      ctx.fillStyle = PALETTE.gateRimBrass;
      ctx.strokeStyle = PALETTE.gateOutline;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cx - 24, by - 10, 48, 20, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#183247';
      ctx.font = '800 10px "Avenir Next", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('BEST', cx, by + 0.5);
    }

    ctx.restore();
  }

  private drawGateColumn(
    x: number,
    y: number,
    width: number,
    height: number,
    side: 'top' | 'bottom',
    variant: number,
    clearFlash: number,
    lanternGlow: number,
    worldDef: ReturnType<typeof getWorldDef>,
    isGhostPhase: boolean,
    isBonusGate: boolean,
    isChristmas: boolean,
    isNewYear: boolean,
  ): void {
    const ctx = this.ctx;
    const capH = GAME_CONFIG.OBSTACLE_CAP_HEIGHT;
    const inset = GAME_CONFIG.OBSTACLE_SHAFT_INSET;
    const shaftX = x + inset;
    const shaftW = width - inset * 2;
    const capY = side === 'top' ? y + height - capH : y;
    const shaftY = side === 'top' ? y : y + capH;
    const shaftH = Math.max(0, height - capH);

    if (shaftH > 0) {
      if (isChristmas) {
        // Peppermint candy-cane pillar stripes clipped strictly to the exact hitbox shaft rect
        ctx.save();
        ctx.beginPath();
        ctx.rect(shaftX, shaftY, shaftW, shaftH);
        ctx.clip();
        ctx.fillStyle = '#FFF7F0';
        ctx.fillRect(shaftX, shaftY, shaftW, shaftH);
        ctx.fillStyle = '#C82B2B';
        const stripeStep = 26;
        for (let sy = shaftY - shaftW; sy <= shaftY + shaftH + shaftW; sy += stripeStep) {
          ctx.beginPath();
          ctx.moveTo(shaftX, sy);
          ctx.lineTo(shaftX + shaftW, sy - shaftW * 0.55);
          ctx.lineTo(shaftX + shaftW, sy - shaftW * 0.55 + 12);
          ctx.lineTo(shaftX, sy + 12);
          ctx.closePath();
          ctx.fill();
        }
        // Soft cylindrical light/shadow shading
        ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.fillRect(shaftX, shaftY, shaftW * 0.26, shaftH);
        ctx.fillStyle = 'rgba(30, 12, 18, 0.22)';
        ctx.fillRect(shaftX + shaftW * 0.72, shaftY, shaftW * 0.28, shaftH);
        ctx.restore();
      } else if (isNewYear) {
        // Royal midnight-indigo & champagne-gold art-deco pillar clipped strictly to hitbox shaft
        ctx.save();
        ctx.beginPath();
        ctx.rect(shaftX, shaftY, shaftW, shaftH);
        ctx.clip();
        ctx.fillStyle = '#252B5C';
        ctx.fillRect(shaftX, shaftY, shaftW, shaftH);
        ctx.fillStyle = 'rgba(212, 162, 55, 0.26)';
        for (let sy = shaftY - shaftW; sy <= shaftY + shaftH + shaftW; sy += 28) {
          ctx.beginPath();
          ctx.moveTo(shaftX, sy);
          ctx.lineTo(shaftX + shaftW, sy - shaftW * 0.45);
          ctx.lineTo(shaftX + shaftW, sy - shaftW * 0.45 + 6);
          ctx.lineTo(shaftX, sy + 6);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(255, 229, 153, 0.24)';
        ctx.fillRect(shaftX, shaftY, shaftW * 0.24, shaftH);
        ctx.fillStyle = 'rgba(10, 12, 30, 0.34)';
        ctx.fillRect(shaftX + shaftW * 0.74, shaftY, shaftW * 0.26, shaftH);
        ctx.restore();
      } else {
        ctx.fillStyle = worldDef.gateBody;
        ctx.fillRect(shaftX, shaftY, shaftW, shaftH);
        ctx.fillStyle = worldDef.gateBodyLight;
        ctx.fillRect(shaftX, shaftY, shaftW * 0.28, shaftH);
        ctx.fillStyle = worldDef.gateBodyShadow;
        ctx.fillRect(shaftX + shaftW * 0.72, shaftY, shaftW * 0.28, shaftH);

        ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
        const fluteCount = variant === 1 ? 2 : 3;
        for (let i = 1; i <= fluteCount; i += 1) {
          const fx = shaftX + (shaftW / (fluteCount + 1)) * i - 2;
          ctx.fillRect(fx, shaftY + 4, 4, Math.max(0, shaftH - 8));
        }
      }

      ctx.strokeStyle = isGhostPhase
        ? 'rgba(255,255,255,0.65)'
        : isBonusGate
          ? '#B88414'
          : isChristmas
            ? '#5A1616'
            : isNewYear
              ? '#D4A237'
              : PALETTE.gateOutline;
      ctx.lineWidth = 2;
      if (isGhostPhase) ctx.setLineDash([6, 4]);
      ctx.strokeRect(shaftX, shaftY, shaftW, shaftH);
      ctx.setLineDash([]);
    }

    const r = 5;
    ctx.fillStyle = isBonusGate ? '#C98A1A' : isChristmas ? '#1E6F4A' : isNewYear ? '#D4A237' : worldDef.gateCap;
    ctx.beginPath();
    ctx.roundRect(x, capY, width, capH, r);
    ctx.fill();
    ctx.fillStyle = isBonusGate ? '#FFE58A' : isChristmas ? '#3E9E6E' : isNewYear ? '#FFE599' : worldDef.gateCapLight;
    ctx.fillRect(x + 3, capY + 2, width - 6, 5);
    ctx.fillStyle = isBonusGate ? '#7A520B' : isChristmas ? '#11442B' : isNewYear ? '#8C6214' : worldDef.gateCapDark;
    ctx.fillRect(x + 3, capY + capH - 6, width - 6, 4);

    // Subtle snow-frosted cap highlight strictly inside the hitbox cap rectangle
    if (isChristmas && !isBonusGate) {
      ctx.fillStyle = '#F5FAFF';
      ctx.fillRect(x + 4, side === 'bottom' ? capY + 1.5 : capY + capH - 5, width - 8, 3.6);
    }

    const lipY = side === 'top' ? capY + capH - 3.5 : capY + 0.5;
    ctx.fillStyle = clearFlash > 0 || isBonusGate ? PALETTE.gateRimBrassLight : PALETTE.gateRimBrass;
    ctx.fillRect(x + 2, lipY, width - 4, 3);

    const cx = x + width / 2;
    const cy = capY + capH / 2;
    if (lanternGlow > 0.05 || isBonusGate) {
      ctx.save();
      const lg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 24);
      lg.addColorStop(0, `rgba(255, 224, 130, ${((isBonusGate ? 0.75 : lanternGlow) * 0.72).toFixed(3)})`);
      lg.addColorStop(1, 'rgba(255, 200, 90, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (isChristmas && !isBonusGate) {
      // Mini holly wreath emblem with red bow inside the cap
      ctx.strokeStyle = '#155436';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 5.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FF4D4D';
      ctx.beginPath();
      ctx.arc(cx, cy - 5, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFD94D';
      ctx.beginPath();
      ctx.arc(cx - 4.2, cy + 2, 1.3, 0, Math.PI * 2);
      ctx.arc(cx + 4.2, cy + 2, 1.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (isNewYear && !isBonusGate) {
      // Eight-point champagne starburst emblem inside exact cap center
      ctx.fillStyle = '#0F1533';
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const ang = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? 5.6 : 2.3;
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFF8E1';
      ctx.beginPath();
      ctx.arc(cx, cy, 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = clearFlash > 0 || lanternGlow > 0.35 || isBonusGate ? '#FFF3CC' : PALETTE.gateRimBrassLight;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 4.8);
      ctx.lineTo(cx + 5.2, cy);
      ctx.lineTo(cx, cy + 4.8);
      ctx.lineTo(cx - 5.2, cy);
      ctx.closePath();
      ctx.fill();
    }

    if (clearFlash > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(243, 199, 112, ${(clearFlash * 1.4).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x - 1, capY - 1, width + 2, capH + 2, r + 1);
      ctx.stroke();
      ctx.restore();
    }

    ctx.strokeStyle = isGhostPhase ? 'rgba(255,255,255,0.75)' : isBonusGate ? '#7A520B' : isChristmas ? '#0F3824' : isNewYear ? '#5E3E08' : PALETTE.gateOutline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, capY, width, capH, r);
    ctx.stroke();
  }

  private drawCoin(coin: Coin, elapsed: number, isChristmas: boolean, isNewYear: boolean): void {
    const ctx = this.ctx;
    const isRare = coin.value > 1;
    const spinScale = 0.65 + 0.35 * Math.abs(Math.cos(elapsed * 4.2 + coin.phase));
    ctx.save();
    ctx.translate(coin.x, coin.y);
    ctx.fillStyle = isRare
      ? 'rgba(130, 230, 255, 0.25)'
      : isChristmas
        ? 'rgba(255, 110, 96, 0.24)'
        : isNewYear
          ? 'rgba(255, 229, 153, 0.3)'
          : 'rgba(255, 220, 100, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, coin.radius + 5, 0, Math.PI * 2);
    ctx.fill();

    if (isNewYear) {
      ctx.scale(spinScale, 1);
      ctx.fillStyle = isRare ? '#6CE8FF' : '#FFE599';
      ctx.strokeStyle = isRare ? '#165873' : '#8C6214';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, coin.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isRare ? '#FFFFFF' : '#D96B8C';
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const ang = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? 5.8 : 2.3;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    if (isChristmas) {
      // Gold ornament hanger cap & loop
      ctx.fillStyle = '#FFD94D';
      ctx.fillRect(-3, -coin.radius - 3.5, 6, 4);
      ctx.strokeStyle = '#FFD94D';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, -coin.radius - 5.2, 2.2, 0, Math.PI * 2);
      ctx.stroke();
      // Bauble body
      ctx.scale(spinScale, 1);
      ctx.fillStyle = isRare ? '#6BE3FF' : '#D63232';
      ctx.strokeStyle = isRare ? '#165873' : '#7A1111';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, coin.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Gold belly stripe & specular glint
      ctx.fillStyle = isRare ? '#FFFFFF' : '#FFD94D';
      ctx.fillRect(-coin.radius + 1.5, -1.3, coin.radius * 2 - 3, 2.6);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(-2.6, -3.5, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.scale(spinScale, 1);
    ctx.fillStyle = isRare ? '#6BE3FF' : '#F3C750';
    ctx.strokeStyle = '#7A4F10';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, coin.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isRare ? '#FFFFFF' : '#FFF4C2';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(4, 0);
    ctx.lineTo(0, 5);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawPowerUpItem(item: PowerUpItem, elapsed: number, reducedMotion: boolean): void {
    const ctx = this.ctx;
    const meta = POWER_UP_META[item.type];
    const pulse = reducedMotion ? 1 : 0.92 + 0.1 * Math.sin(elapsed * 5.2 + item.phase);
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.scale(pulse, pulse);
    ctx.strokeStyle = meta.color;
    ctx.lineWidth = 2.4;
    ctx.fillStyle = meta.bg;
    ctx.beginPath();
    ctx.arc(0, 0, item.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = meta.color;
    ctx.font = '800 11px "Avenir Next", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const glyph =
      item.type === 'shield' ? 'S'
        : item.type === 'wind_boost' ? '»'
          : item.type === 'magnet' ? 'M'
            : item.type === 'slow_mo' ? '◷'
              : '2×';
    ctx.fillText(glyph, 0, 0.5);
    ctx.restore();
  }

  private drawGround(
    scroll: number,
    viewMinX: number,
    viewMaxX: number,
    vp: ViewportTransform,
    atmo: AtmospherePalette,
    worldDef: ReturnType<typeof getWorldDef>,
    isChristmas: boolean,
    isNewYear: boolean,
  ): void {
    const ctx = this.ctx;
    const isNight = atmo.worldId === 'sanctuary' && atmo.isNight;
    const isDust = atmo.worldId === 'sanctuary' && atmo.isDust;
    const y = GAME_CONFIG.PLAYFIELD_BOTTOM;
    const totalW = viewMaxX - viewMinX;
    const bottomFillH = Math.max(
      GAME_CONFIG.GROUND_HEIGHT + 40,
      (vp.cssHeight - vp.offsetY) / vp.scale - y + 40,
    );

    if (isNewYear) {
      ctx.fillStyle = '#181C44';
      ctx.fillRect(viewMinX, y, totalW, bottomFillH);
      ctx.fillStyle = '#0D1029';
      ctx.fillRect(viewMinX, y + 44, totalW, bottomFillH - 44);
      // Gilded balustrade terrace rail with twinkling gala bulbs
      ctx.fillStyle = '#2A306B';
      ctx.fillRect(viewMinX, y, totalW, 18);
      ctx.fillStyle = '#D4A237';
      ctx.fillRect(viewMinX, y, totalW, 4);
      ctx.fillStyle = '#FFE599';
      ctx.fillRect(viewMinX, y + 1, totalW, 1.5);
      const step = 46;
      const off = ((scroll % step) + step) % step;
      for (let bx = viewMinX - off - step; bx < viewMaxX + step; bx += step) {
        ctx.fillStyle = 'rgba(212, 162, 55, 0.28)';
        ctx.fillRect(bx + 12, y + 24, 22, 14);
        ctx.fillStyle = (Math.round(bx / step) % 2 === 0) ? '#FFE599' : '#D96B8C';
        ctx.beginPath();
        ctx.arc(bx + 23, y + 9, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#FFE599';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(viewMinX, y + 0.5);
      ctx.lineTo(viewMaxX, y + 0.5);
      ctx.stroke();
      return;
    }

    if (isChristmas) {
      ctx.fillStyle = '#1D3B3A';
      ctx.fillRect(viewMinX, y, totalW, bottomFillH);
      ctx.fillStyle = '#0F2223';
      ctx.fillRect(viewMinX, y + 44, totalW, bottomFillH - 44);
      // Thick scalloped snowbank blanket
      const bumpW = 56;
      const bumpOff = ((scroll % bumpW) + bumpW) % bumpW;
      ctx.fillStyle = '#D9ECF7';
      ctx.fillRect(viewMinX, y, totalW, 20);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(viewMinX, y, totalW, 13);
      ctx.beginPath();
      for (let bx = viewMinX - bumpOff - bumpW; bx < viewMaxX + bumpW; bx += bumpW) {
        ctx.arc(bx + bumpW * 0.5, y + 18, 16, 0, Math.PI);
      }
      ctx.fill();
      ctx.strokeStyle = '#96BBD4';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(viewMinX, y + 0.5);
      ctx.lineTo(viewMaxX, y + 0.5);
      ctx.stroke();
      return;
    }

    ctx.fillStyle = isNight ? '#344157' : isDust ? '#B87A4E' : worldDef.groundBody;
    ctx.fillRect(viewMinX, y, totalW, bottomFillH);
    ctx.fillStyle = isNight ? '#242F42' : isDust ? '#8E5835' : worldDef.groundDark;
    ctx.fillRect(viewMinX, y + 44, totalW, bottomFillH - 44);

    const tileW = 48;
    const offset = ((scroll % tileW) + tileW) % tileW;
    ctx.strokeStyle = isNight ? 'rgba(13, 20, 34, 0.42)' : 'rgba(38, 28, 18, 0.24)';
    ctx.lineWidth = 1.5;
    for (let x = viewMinX - offset - tileW; x < viewMaxX + tileW; x += tileW) {
      ctx.strokeRect(x, y + 20, tileW, 24);
      ctx.beginPath();
      ctx.moveTo(x + tileW * 0.5, y + 44);
      ctx.lineTo(x + tileW * 0.5, y + 72);
      ctx.stroke();
    }

    ctx.fillStyle = isNight ? '#28524C' : isDust ? '#C9955A' : worldDef.groundTop;
    ctx.fillRect(viewMinX, y, totalW, 18);
    ctx.fillStyle = isNight ? '#3D786F' : isDust ? '#E0B277' : worldDef.groundLight;
    ctx.fillRect(viewMinX, y + 1, totalW, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(viewMinX, y + 15, totalW, 5);

    ctx.strokeStyle = isNight ? '#111827' : isDust ? '#5C3820' : PALETTE.groundOutline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(viewMinX, y + 0.5);
    ctx.lineTo(viewMaxX, y + 0.5);
    ctx.stroke();
  }

  private drawGroundShadow(player: Player, glowRgb: string | null): void {
    const ctx = this.ctx;
    const distToGround = GAME_CONFIG.PLAYFIELD_BOTTOM - player.y;
    if (distToGround < 0 || distToGround > 280) return;
    const factor = 1 - distToGround / 280;
    if (glowRgb) {
      const rx = 44 * (0.45 + 0.55 * factor);
      ctx.fillStyle = `rgba(${glowRgb}, ${(0.28 * factor).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(player.x, GAME_CONFIG.PLAYFIELD_BOTTOM + 4, rx, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = `rgba(24, 50, 71, ${(0.24 * factor).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(player.x, GAME_CONFIG.PLAYFIELD_BOTTOM + 4, 18 * (0.45 + 0.55 * factor), 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawAirRings(world: WorldState): void {
    const ctx = this.ctx;
    for (let i = 0; i < world.airRings.length; i += 1) {
      const ring = world.airRings[i];
      const progress = 1 - Math.max(0, ring.life / ring.maxLife);
      ctx.save();
      ctx.globalAlpha = (1 - progress) * 0.65;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.2 * (1 - progress * 0.5);
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(world: WorldState): void {
    const ctx = this.ctx;
    for (let i = 0; i < world.particles.length; i += 1) {
      const p = world.particles[i];
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.kind === 'spark' || p.kind === 'coin') {
        const s = p.size * (0.6 + 0.4 * alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-s / 2, -s / 2, s, s);
      } else if (p.kind === 'star') {
        ctx.translate(p.x, p.y);
        const s = p.size * 1.15;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.32, -s * 0.32);
        ctx.lineTo(s, 0);
        ctx.lineTo(s * 0.32, s * 0.32);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.32, s * 0.32);
        ctx.lineTo(-s, 0);
        ctx.lineTo(-s * 0.32, -s * 0.32);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'confetti' || p.kind === 'shard') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.life * 8);
        ctx.fillRect(-p.size, -p.size * 0.55, p.size * 2, p.size * 1.1);
      } else if (p.kind === 'petal') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.life * 5);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.3, p.size * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.25 - 0.35 * alpha), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawScorePops(world: WorldState): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < world.scorePops.length; i += 1) {
      const sp = world.scorePops[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, sp.life / sp.maxLife));
      ctx.font =
        sp.accent === 'best' || sp.accent === 'boss'
          ? '800 18px "Avenir Next", ui-rounded, system-ui, sans-serif'
          : sp.accent === 'power' || sp.accent === 'cyclone' || sp.accent === 'event'
            ? '800 15px "Avenir Next", ui-rounded, system-ui, sans-serif'
            : '700 19px "Avenir Next", ui-rounded, system-ui, sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(24, 50, 71, 0.78)';
      ctx.strokeText(sp.value, sp.x, sp.y);
      ctx.fillStyle =
        sp.accent === 'coin' ? '#FFE46B'
          : sp.accent === 'power' ? '#9BF2FF'
            : sp.accent === 'cyclone' ? '#E0C2FF'
              : sp.accent === 'boss' ? '#FF9EB5'
                : sp.accent === 'event' ? '#8EFFD4'
                  : sp.accent === 'best' || sp.accent === 'center' ? PALETTE.gateRimBrassLight
                    : '#FFF7DD';
      ctx.fillText(sp.value, sp.x, sp.y);
    }
    ctx.restore();
  }

  private drawResumeCountdown(player: Player, remaining: number): void {
    const ctx = this.ctx;
    const displayNum = Math.max(1, Math.ceil((remaining / GAME_CONFIG.RESUME_COUNTDOWN_S) * 3));
    const cx = player.x;
    const cy = Math.max(76, player.y - 54);
    const ratio = Math.max(0, Math.min(1, remaining / GAME_CONFIG.RESUME_COUNTDOWN_S));
    ctx.save();
    ctx.fillStyle = 'rgba(250, 246, 238, 0.92)';
    ctx.strokeStyle = 'rgba(24, 50, 71, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = PALETTE.kitePrimary;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
    ctx.stroke();
    ctx.fillStyle = PALETTE.kiteInk;
    ctx.font = '800 20px "Avenir Next", ui-rounded, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(displayNum), cx, cy + 1);
    ctx.restore();
  }

  private drawDebugOverlay(world: WorldState, lastFrameDt: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = '#FF2A5F';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(world.player.x, world.player.y, world.player.hitboxRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Outline exact solid obstacle cap & shaft hitboxes (debug mode only)
    const capH = GAME_CONFIG.OBSTACLE_CAP_HEIGHT;
    const inset = GAME_CONFIG.OBSTACLE_SHAFT_INSET;
    for (let i = 0; i < world.obstacles.length; i += 1) {
      const obs = world.obstacles[i];
      if (!obs.solid) continue;
      const shaftX = obs.x + inset;
      const shaftW = Math.max(0, obs.width - inset * 2);
      const topCapTop = Math.max(GAME_CONFIG.CEILING_Y, obs.topBottomY - capH);
      const botCapBottom = Math.min(GAME_CONFIG.PLAYFIELD_BOTTOM, obs.bottomTopY + capH);
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(obs.x, topCapTop, obs.width, Math.max(0, obs.topBottomY - topCapTop));
      ctx.strokeRect(shaftX, GAME_CONFIG.CEILING_Y, shaftW, Math.max(0, topCapTop - GAME_CONFIG.CEILING_Y));
      ctx.strokeRect(obs.x, obs.bottomTopY, obs.width, Math.max(0, botCapBottom - obs.bottomTopY));
      ctx.strokeRect(shaftX, botCapBottom, shaftW, Math.max(0, GAME_CONFIG.PLAYFIELD_BOTTOM - botCapBottom));
    }
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(8, 8, 228, 80);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillText(`state: ${world.state} dt: ${(lastFrameDt * 1000).toFixed(1)}ms`, 14, 24);
    ctx.fillText(`y: ${world.player.y.toFixed(1)} vy: ${world.player.vy.toFixed(1)}`, 14, 42);
    ctx.fillText(`spd: ${world.difficulty.speed.toFixed(1)} wx: ${world.weather}`, 14, 60);
    ctx.fillText(`boss: ${world.boss.active ? world.boss.remainingS.toFixed(1) : 'off'}`, 14, 76);
    ctx.restore();
  }
}
