import assert from 'node:assert/strict';
import {
  formatCountdown,
  getNewYearEventStatus,
  isNewYearLockedItem,
} from './newYearEvent.ts';
import {
  MAX_SAVE_IMPORT_BYTES,
  parseImportedProfile,
  serializeProfileBackup,
} from './storage.ts';
import {
  acquireParticle,
  analyzeGhostReplay,
  computeLevelFromXp,
  computePressureZoneEffects,
  decodeChallengeCode,
  encodeChallengeCode,
  getAbilityDef,
  getKiteClassPerk,
  maybeCreatePressureZone,
  predictWeatherForecast,
  releaseParticle,
  stepPerformanceQuality,
  updateAdaptivePerformance,
  validateCustomChallenge,
} from './advancedSystems.ts';
import {
  computeAtmosphere,
  computeWindRank,
  isValidGlowColorId,
  isValidSkyMode,
  pickNextWeather,
  resolveGlowColors,
} from './atmosphere.ts';
import {
  GAME_MODES,
  getDailyMissionsForDate,
  KITE_DESIGNS,
  WORLDS,
} from './catalog.ts';
import { GAME_CONFIG } from './config.ts';
import {
  isAllowedEmbedUrl,
  isSafeHttpsMusicUrl,
  parseMusicLink,
} from './musicPlayer.ts';
import {
  createSeededRng,
  generateProceduralPatternPalette,
  getDailySeedString,
  getSkyModeForLocalClock,
} from './rng.ts';
import {
  applyFlapImpulse,
  buildObstaclePair,
  checkBoundaryCollision,
  checkObstacleCollision,
  checkObstacleCollisionSwept,
  circleIntersectsRect,
  clamp,
  computeCycloneForceY,
  computeDifficulty,
  computeSafeGapBounds,
  computeTumbleFloorY,
  createAiRival,
  createAmbientMotes,
  createInitialPlayer,
  generateNextObstacle,
  isCenterDriftPass,
  isGapTransitionReachable,
  isInsideCyclone,
  isObstacleScoreEligible,
  maybeCreatePowerUp,
  maybeCreateSpecialEvent,
  maybeCreateWindCyclone,
  resolveBounceVelocity,
  resolveObstacleContact,
  sampleGhostAtTime,
  spawnCoinArc,
  stepAiRival,
  stepPlayerPhysics,
  updateObstacleBehavior,
} from './physics.ts';
import { computeViewportTransform } from './renderer.ts';
import {
  createDefaultProfile,
  isValidDeveloperCode,
  sanitizeBestScore,
  sanitizeInventory,
  sanitizeLifetimeStats,
  sanitizeMissionProgress,
  sanitizePreferences,
} from './storage.ts';
import type { Particle } from './types.ts';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// 1. Clamp safety
assert.equal(clamp(5, 0, 10), 5);
assert.equal(clamp(-3, 0, 10), 0);
assert.equal(clamp(99, 0, 10), 10);
assert.equal(clamp(Number.NaN, 2, 10), 2);

// 2. Gravity, flap impulse replacement, velocity bounds
{
  const p = createInitialPlayer();
  const y0 = p.y;
  stepPlayerPhysics(p, 1 / 60);
  assert.ok(p.vy > 0);
  assert.ok(p.y > y0);

  p.vy = 500;
  applyFlapImpulse(p);
  assert.equal(p.vy, GAME_CONFIG.FLAP_VELOCITY_PX_S);

  for (let i = 0; i < 180; i += 1) {
    stepPlayerPhysics(p, 1 / 60);
  }
  assert.equal(p.vy, GAME_CONFIG.MAX_DOWN_VELOCITY_PX_S);
}

// 3. Circle-vs-rect, boundary, and invulnerability collisions
{
  assert.equal(circleIntersectsRect(10, 10, 5, 14, 0, 20, 20), true);
  assert.equal(circleIntersectsRect(10, 10, 5, 16, 0, 20, 20), false);

  const p = createInitialPlayer();
  p.y = GAME_CONFIG.CEILING_Y + p.hitboxRadius;
  assert.equal(checkBoundaryCollision(p).reason, 'ceiling');
  p.y = GAME_CONFIG.PLAYFIELD_BOTTOM - p.hitboxRadius;
  assert.equal(checkBoundaryCollision(p).reason, 'ground');

  p.y = 300;
  const obs = buildObstaclePair(1, p.x - 20, 300, 160, 0);
  assert.equal(checkObstacleCollision(p, [obs]).collided, false);

  p.y = obs.topBottomY + p.hitboxRadius - 2;
  assert.equal(checkObstacleCollision(p, [obs]).reason, 'obstacle');

  // Shield invulnerability prevents hit
  p.invulnerableTimer = 1;
  assert.equal(checkObstacleCollision(p, [obs]).collided, false);
}

// 4. Scoring-once eligibility
{
  const p = createInitialPlayer();
  const obs = buildObstaclePair(42, p.x - GAME_CONFIG.OBSTACLE_WIDTH, 300, 160, 0);
  assert.equal(isObstacleScoreEligible(p, obs, true), false);
  obs.x = p.x - obs.width - 1;
  assert.equal(isObstacleScoreEligible(p, obs, false), false);
  assert.equal(isObstacleScoreEligible(p, obs, true), true);
  obs.scored = true;
  assert.equal(isObstacleScoreEligible(p, obs, true), false);
}

// 5. Mode-aware difficulty curves (all 24 modes)
{
  assert.equal(GAME_MODES.length, 24);
  const classic = computeDifficulty(0, 'classic');
  const hardcore = computeDifficulty(0, 'hardcore');
  const zen = computeDifficulty(0, 'zen');
  assert.ok(hardcore.speed > classic.speed);
  assert.ok(zen.speed < classic.speed);
  assert.ok(zen.gapHeight > classic.gapHeight);
}

// 6. Procedural fairness over 250 consecutive gates
{
  const rng = makeSeededRng(20261220);
  let prev = null;
  for (let i = 0; i < 250; i += 1) {
    const score = i % 60;
    const diff = computeDifficulty(score, 'classic');
    const next = generateNextObstacle(prev, diff, i + 1, 500, rng, 'classic', score);
    const bounds = computeSafeGapBounds(next.gapHeight);
    assert.ok(next.baseGapCenterY >= bounds.minY - 0.01);
    assert.ok(next.baseGapCenterY <= bounds.maxY + 0.01);
    if (prev) {
      assert.ok(isGapTransitionReachable(prev.baseGapCenterY, next.baseGapCenterY, diff));
    }
    prev = next;
  }
}

// 7. Dynamic obstacles (moving & phasing)
{
  const moving = buildObstaclePair(1, 300, 300, 160, 0, 'moving', () => 0.5);
  updateObstacleBehavior(moving, 1.2);
  const bounds = computeSafeGapBounds(moving.gapHeight);
  assert.ok(moving.gapCenterY >= bounds.minY && moving.gapCenterY <= bounds.maxY);

  const phasing = buildObstaclePair(2, 300, 300, 160, 0, 'phasing', () => 0);
  updateObstacleBehavior(phasing, 0);
  assert.ok(phasing.alpha >= 0.25 && phasing.alpha <= 1);
}

// 8. Coins & Power-ups
{
  const a = buildObstaclePair(1, 100, 300, 160, 0);
  const b = buildObstaclePair(2, 420, 320, 160, 1);
  const coins = spawnCoinArc(a, b, 1, () => 0.1);
  assert.ok(coins.length >= 1);
  const power = maybeCreatePowerUp(a, b, 10, 1, () => 0.05);
  assert.ok(power !== null);
  assert.equal(maybeCreatePowerUp(a, b, 0, 1, () => 0), null);
}

// 9. Extended cyclones (variants & survival checks)
{
  const gateA = buildObstaclePair(1, 100, 300, 160, 0);
  const gateB = buildObstaclePair(2, 420, 340, 150, 1);
  const earlyDiff = computeDifficulty(2);
  assert.equal(maybeCreateWindCyclone(gateA, gateB, 2, earlyDiff, 1, () => 0), null);

  const hardDiff = computeDifficulty(30);
  const c = maybeCreateWindCyclone(gateA, gateB, 25, hardDiff, 5, () => 0.1);
  assert.ok(c !== null);
  assert.ok(isInsideCyclone(c.x, c.y, c));
  const p = createInitialPlayer();
  p.x = c.x;
  p.y = c.y;
  const f = computeCycloneForceY(p, [c]);
  assert.equal(f.direction, c.direction);
  assert.equal(f.enteredCyclone?.id, c.id);
  const fShielded = computeCycloneForceY(p, [c], true);
  assert.equal(fShielded.forceY, 0);
}

// 10. Sky modes (Day/Dust/Night), 18 Worlds, 13 Designs, 13 Glow hues, Aurora/Rainbow cycling
{
  assert.equal(WORLDS.length, 18);
  assert.equal(KITE_DESIGNS.length, 13);
  assert.equal(computeAtmosphere(0, 'day', 'sanctuary').label, 'Morning');
  assert.equal(computeAtmosphere(0, 'dust', 'sanctuary').isDust, true);
  assert.equal(computeAtmosphere(0, 'night', 'sanctuary').isNight, true);
  assert.equal(computeAtmosphere(0, 'day', 'space').label, 'Astral Orbit');
  assert.equal(computeAtmosphere(0, 'day', 'underwater').label, 'Sunken Reef');

  assert.equal(isValidSkyMode('day'), true);
  assert.equal(isValidSkyMode('dust'), true);
  assert.equal(isValidSkyMode('night'), true);
  assert.equal(isValidGlowColorId('electric_blue'), true);
  assert.equal(isValidGlowColorId('neon_green'), true);
  assert.equal(isValidGlowColorId('red'), true);
  assert.equal(isValidGlowColorId('white'), true);
  assert.equal(isValidGlowColorId('aurora'), true);
  assert.equal(isValidGlowColorId('rainbow'), true);
  assert.equal(isValidGlowColorId('sunset_dual'), true);
  assert.equal(isValidGlowColorId('cyber_dual'), true);

  const auroraA = resolveGlowColors('aurora', 0, false);
  const auroraB = resolveGlowColors('aurora', 3.2, false);
  assert.notEqual(auroraA.glowRgb, auroraB.glowRgb);

  const rainbowA = resolveGlowColors('rainbow', 0, false);
  const rainbowB = resolveGlowColors('rainbow', 2.4, false);
  assert.notEqual(rainbowA.glowRgb, rainbowB.glowRgb);

  const dual = resolveGlowColors('cyber_dual', 0, false);
  assert.ok(dual.secondaryRgb !== null && dual.secondaryRgb.length > 0);
}

// 10b. New Year 2027 limited-time unlock window & permanent unlock status
{
  const beforeStart = getNewYearEventStatus(new Date(2026, 11, 24, 12, 0, 0).getTime(), false);
  assert.equal(beforeStart.phase, 'upcoming');
  assert.equal(beforeStart.canClaim, false);
  assert.equal(beforeStart.canUse, false);

  const windowStart = getNewYearEventStatus(new Date(2026, 11, 31, 0, 0, 0).getTime(), false);
  assert.equal(windowStart.phase, 'active');
  assert.equal(windowStart.canClaim, true);

  const windowEnd = getNewYearEventStatus(new Date(2027, 0, 3, 23, 59, 59).getTime(), false);
  assert.equal(windowEnd.phase, 'active');
  assert.equal(windowEnd.canClaim, true);

  const afterWindowLocked = getNewYearEventStatus(new Date(2027, 0, 4, 0, 0, 1).getTime(), false);
  assert.equal(afterWindowLocked.phase, 'expired');
  assert.equal(afterWindowLocked.canClaim, false);
  assert.equal(afterWindowLocked.canUse, false);

  const afterWindowUnlocked = getNewYearEventStatus(new Date(2027, 5, 1, 12, 0, 0).getTime(), true);
  assert.equal(afterWindowUnlocked.phase, 'unlocked');
  assert.equal(afterWindowUnlocked.canUse, true);

  assert.equal(formatCountdown((2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000), '2d 03h 04m 05s');
  assert.equal(formatCountdown((5 * 3600 + 9 * 60 + 8) * 1000), '05h 09m 08s');
  assert.equal(isNewYearLockedItem('worlds', 'new_year'), true);
  assert.equal(isNewYearLockedItem('designs', 'firework_star'), true);
  assert.equal(isNewYearLockedItem('colors', '#D4A237'), true);
  assert.equal(isNewYearLockedItem('patterns', 'confetti_burst'), true);
  assert.equal(isNewYearLockedItem('borders', 'sparkler_rim'), true);
  assert.equal(isNewYearLockedItem('tails', 'firework_spark'), true);
  assert.equal(isNewYearLockedItem('worlds', 'christmas'), false);

  // Save backup export/import round-trip (strips developerMode, preserves permanent New Year unlock & timestamp)
  const devProfile = createDefaultProfile(false);
  devProfile.developerMode = true;
  devProfile.coins = 350;
  devProfile.newYearUnlocked = true;
  devProfile.newYearUnlockedAt = '2026-12-31T00:05:00.000Z';
  const exported = serializeProfileBackup(devProfile);
  const restored = parseImportedProfile(exported, false);
  assert.equal(restored.developerMode, false);
  assert.equal(restored.coins, 350);
  assert.equal(restored.newYearUnlocked, true);
  assert.equal(restored.newYearUnlockedAt, '2026-12-31T00:05:00.000Z');
  assert.ok(restored.inventory.worlds.includes('new_year'));
  assert.ok(restored.inventory.designs.includes('firework_star'));
  assert.ok(typeof restored.lastSavedAt === 'string' && restored.lastSavedAt.length > 0);
  assert.throws(() => parseImportedProfile('{"version":1}', false));
}

// 11. Ghost kite replay interpolation
{
  const ghost = {
    mode: 'classic' as const,
    score: 12,
    samples: [
      { t: 0, y: 300, r: 0 },
      { t: 1, y: 200, r: -0.2 },
    ],
  };
  const mid = sampleGhostAtTime(ghost, 0.5);
  assert.ok(mid !== null);
  assert.equal(Math.round(mid.y), 250);
  assert.equal(sampleGhostAtTime(ghost, 2), null);
}

// 12. Storage migration, sanitization, daily mission reset & rank checks
{
  assert.equal(sanitizeBestScore('42'), 42);
  assert.equal(sanitizeBestScore('-5'), 0);
  const migrated = sanitizePreferences({ nightMode: true, glowColorId: 'cyan' }, false);
  assert.equal(migrated.skyMode, 'night');
  assert.equal(migrated.glowColorId, 'cyan');

  const inv = sanitizeInventory({ designs: ['classic', 'star', 'invalid'] });
  assert.ok(inv.designs.includes('classic'));
  assert.ok(inv.designs.includes('star'));
  assert.ok(inv.designs.includes('patang'));
  assert.equal(inv.designs.includes('invalid' as never), false);
  assert.ok(inv.worlds.includes('sanctuary'));
  assert.ok(inv.worlds.includes('uttarayan'));

  const stats = sanitizeLifetimeStats({ totalRuns: '5', cyclonesSurvived: 2 });
  assert.equal(stats.totalRuns, 5);
  assert.equal(stats.cyclonesSurvived, 2);

  const staleMissions = sanitizeMissionProgress(
    { dateKey: '2020-01-01', dailyCounters: { coins: 99 }, dailyClaimed: ['d_coins_25'], generalClaimed: ['q_gates_100'] },
    '2026-12-20',
  );
  assert.deepEqual(staleMissions.dailyCounters, {});
  assert.deepEqual(staleMissions.dailyClaimed, []);
  assert.deepEqual(staleMissions.generalClaimed, ['q_gates_100']);
  assert.equal(getDailyMissionsForDate('2026-12-20').length, 4);

  assert.equal(isCenterDriftPass(320, buildObstaclePair(1, 100, 320, 160, 0)), true);
  assert.equal(createAmbientMotes(20).length, 20);
  assert.equal(computeWindRank(30).id, 'tempest');
}

// 13. Developer option 4-digit code validation
{
  assert.equal(createDefaultProfile(false).developerMode, false);
  assert.equal(isValidDeveloperCode(GAME_CONFIG.DEV_MODE_CODE), true);
  assert.equal(isValidDeveloperCode(` ${GAME_CONFIG.DEV_MODE_CODE} `), true);
  assert.equal(isValidDeveloperCode('0000'), false);
  assert.equal(isValidDeveloperCode('202'), false);
  assert.equal(isValidDeveloperCode('20261'), false);
  assert.equal(isValidDeveloperCode('abcd'), false);
}

// 14. Phase 3: Weather, special events, AI rival & offline local room adapter
{
  const nextDayWeather = pickNextWeather('clear', false, 'sanctuary', () => 0.25);
  assert.notEqual(nextDayWeather, 'clear');
  assert.equal(pickNextWeather('clear', false, 'underwater', () => 0.1), 'clear');
  assert.equal(pickNextWeather('clear', true, 'space', () => 0.1), 'meteor_shower');
  assert.equal(pickNextWeather('clear', false, 'snow_mountain', () => 0.1), 'snow');

  const g1 = buildObstaclePair(1, 100, 300, 160, 0);
  const g2 = buildObstaclePair(2, 420, 260, 160, 1);
  const ev = maybeCreateSpecialEvent(g1, g2, 5, 1, 'mystery', () => 0.05);
  assert.ok(ev !== null);
  assert.equal(maybeCreateSpecialEvent(g1, g2, 0, 2, 'classic', () => 0), null);

  const rival = createAiRival(true, 0);
  const rY0 = rival.y;
  stepAiRival(rival, [g2], 0.2, 'hard', 0.5);
  assert.notEqual(rival.y, rY0);
}

// 15. Phase 4: Seeded RNG, procedural patterns, clock sky, abilities, XP, adaptive AI, pressure zones, replay analysis, share codes, pooling & quality scaling
{
  // Seeded determinism
  const r1 = createSeededRng('DAY-20261220');
  const r2 = createSeededRng('DAY-20261220');
  assert.equal(r1(), r2());
  assert.equal(r1(), r2());
  assert.match(getDailySeedString(new Date('2026-12-20T00:00:00Z')), /^DAY-20261220$/);

  // Clock-based sky mode
  assert.equal(getSkyModeForLocalClock(new Date(2026, 0, 1, 22, 0)), 'night');
  assert.equal(getSkyModeForLocalClock(new Date(2026, 0, 1, 12, 0)), 'day');
  assert.equal(getSkyModeForLocalClock(new Date(2026, 0, 1, 17, 30)), 'dust');

  // Procedural pattern palette determinism
  const palA = generateProceduralPatternPalette(4242);
  const palB = generateProceduralPatternPalette(4242);
  assert.deepEqual(palA, palB);

  // Abilities & kite class perks
  assert.equal(getAbilityDef('energy_bubble').durationS, 3.2);
  assert.ok(getKiteClassPerk('delta').cooldownMul < 1);
  assert.ok(getKiteClassPerk('patang').coinBonusPct > 0);

  // XP level progression
  assert.equal(computeLevelFromXp(0), 1);
  assert.ok(computeLevelFromXp(1000) > computeLevelFromXp(100));

  // Adaptive difficulty bounded safety
  const adaptiveLow = updateAdaptivePerformance(
    { recentScores: [1, 2], recentAvg: 1.5, difficultyDelta: 0, label: 'Balanced', rivalSkillBias: 0.9 },
    2,
  );
  assert.equal(adaptiveLow.label, 'Supportive');
  assert.ok(adaptiveLow.difficultyDelta >= -0.12 && adaptiveLow.difficultyDelta < 0);

  const adaptiveHigh = updateAdaptivePerformance(
    { recentScores: [40, 45, 50], recentAvg: 45, difficultyDelta: 0, label: 'Balanced', rivalSkillBias: 1 },
    50,
  );
  assert.equal(adaptiveHigh.label, 'Challenging');
  assert.ok(adaptiveHigh.difficultyDelta <= 0.1 && adaptiveHigh.difficultyDelta > 0);

  // Weather forecast
  const forecast = predictWeatherForecast('clear', 'breeze', false, 'sanctuary');
  assert.equal(forecast.length, 3);

  // Air pressure zones & wind physics
  const ga = buildObstaclePair(1, 100, 300, 160, 0);
  const gb = buildObstaclePair(2, 420, 300, 160, 1);
  const pz = maybeCreatePressureZone(ga, gb, 5, 1, 'env_puzzle', () => 0.1);
  assert.ok(pz !== null);
  const p = createInitialPlayer();
  p.x = pz.x + pz.width * 0.5;
  p.y = pz.y + pz.height * 0.5;
  const pzEff = computePressureZoneEffects(p, [pz], false);
  assert.equal(pzEff.activeKind, pz.kind);

  // Wind surf & air drag physics
  const pSurf = createInitialPlayer();
  pSurf.vy = 200;
  stepPlayerPhysics(pSurf, 1 / 60, 1, 0, 0, true);
  assert.ok(pSurf.vy < 200);

  // Ghost replay analysis
  const analysis = analyzeGhostReplay({
    mode: 'classic',
    score: 10,
    samples: [
      { t: 0, y: 300, r: 0 },
      { t: 2, y: 240, r: -0.1 },
      { t: 4, y: 280, r: 0.1 },
    ],
  });
  assert.ok(analysis !== null);
  assert.equal(analysis.score, 10);
  assert.equal(analysis.durationS, 4);

  // Custom challenge validation & local share code round-trip
  const custom = validateCustomChallenge({
    name: 'Test Trial',
    seed: 'abc123',
    speedMul: 1.9, // clamped to 1.35
    targetScore: 20,
  });
  assert.equal(custom.speedMul, 1.35);
  assert.equal(custom.seed, 'ABC123');
  const encoded = encodeChallengeCode(custom);
  assert.ok(encoded.startsWith('KK-'));
  const decoded = decodeChallengeCode(encoded);
  assert.ok(decoded !== null);
  assert.equal(decoded.name, 'Test Trial');
  assert.equal(decoded.seed, 'ABC123');
  assert.equal(decodeChallengeCode('INVALID'), null);

  // Particle pooling & automatic quality scaling
  const pool: Particle[] = [];
  const pt = acquireParticle(pool);
  pt.x = 123;
  releaseParticle(pool, pt);
  assert.equal(pool.length, 1);
  assert.equal(acquireParticle(pool).x, 123);

  assert.equal(stepPerformanceQuality('auto', 30, 'high'), 'medium');
  assert.equal(stepPerformanceQuality('auto', 59, 'low'), 'medium');
  assert.equal(stepPerformanceQuality('high', 20, 'high'), 'high');

  // Music link sanitization & strict embed host allowlist
  assert.equal(isSafeHttpsMusicUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpsMusicUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeHttpsMusicUrl('http://example.com/song.mp3'), false);
  assert.equal(isSafeHttpsMusicUrl('https://user:pass@example.com/song.mp3'), false);
  assert.equal(isSafeHttpsMusicUrl('https://cdn.example.com/song.mp3'), true);

  assert.equal(isAllowedEmbedUrl('https://evil.example.com/embed/youtube.com'), false);
  assert.equal(isAllowedEmbedUrl('https://youtube.com.evil.example/embed/abc'), false);
  assert.equal(isAllowedEmbedUrl('https://open.spotify.com/embed/track/1234567890abcd'), true);
  assert.equal(isAllowedEmbedUrl('https://www.youtube.com/embed/dQw4w9WgXcQ'), true);

  const badJs = parseMusicLink('javascript:alert(1)', 'youtube');
  assert.equal(badJs.embedUrl, '');
  const spoofedYt = parseMusicLink('https://evil.example/?v=dQw4w9WgXcQ');
  assert.equal(spoofedYt.sourceType, 'direct_url');
  const validSp = parseMusicLink('spotify:track:4uLU6hMCjMI75M1A2tKUQC');
  assert.equal(
    validSp.embedUrl,
    'https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC?utm_source=generator&theme=0',
  );
  const validYt = parseMusicLink('https://youtu.be/dQw4w9WgXcQ');
  assert.equal(
    validYt.embedUrl,
    'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&enablejsapi=1',
  );
}

// 16. Pipe / Sky-Gate collision accuracy, swept CCD tunneling prevention, resolution, modes & Android viewport scaling
{
  const r = GAME_CONFIG.PLAYER_HITBOX_RADIUS;
  assert.equal(GAME_CONFIG.DEFAULT_MAX_LIVES, 3);
  assert.equal(GAME_CONFIG.REVIVE_COST_COINS, 100);

  // 16.1 Exact edge touch (inclusive <=)
  assert.equal(circleIntersectsRect(10, 10, 5, 15, 0, 20, 20), true);
  assert.equal(circleIntersectsRect(10, 10, 5, 15.01, 0, 20, 20), false);

  // 16.2 Valid gap center pass — no collision
  const p = createInitialPlayer();
  const gate = buildObstaclePair(10, p.x - 20, 320, 160, 0);
  p.y = gate.gapCenterY;
  assert.equal(checkObstacleCollision(p, [gate]).collided, false);

  // 16.3 Narrow clearance inside gap — no false collision
  p.y = gate.topBottomY + r + 0.5;
  assert.equal(checkObstacleCollision(p, [gate]).collided, false);
  p.y = gate.bottomTopY - r - 0.5;
  assert.equal(checkObstacleCollision(p, [gate]).collided, false);

  // 16.4 Left & right edges of upper cap
  p.x = gate.x - r + 1;
  p.y = gate.topBottomY - 10;
  let hit = checkObstacleCollision(p, [gate]);
  assert.equal(hit.collided, true);
  assert.equal(hit.hitPart, 'top_cap');

  p.x = gate.x + gate.width + r - 1;
  p.y = gate.topBottomY - 10;
  hit = checkObstacleCollision(p, [gate]);
  assert.equal(hit.collided, true);
  assert.equal(hit.hitPart, 'top_cap');

  // 16.5 Upper shaft recessed side: fair clearance in 5px recess, solid hit at shaft wall
  p.x = gate.x - r + 2;
  p.y = gate.topBottomY - GAME_CONFIG.OBSTACLE_CAP_HEIGHT - 30;
  assert.equal(checkObstacleCollision(p, [gate]).collided, false);
  p.x = gate.x + GAME_CONFIG.OBSTACLE_SHAFT_INSET - r + 1;
  hit = checkObstacleCollision(p, [gate]);
  assert.equal(hit.collided, true);
  assert.equal(hit.hitPart, 'top_shaft');

  // 16.6 Lower cap & lower shaft hits
  p.x = gate.x + gate.width * 0.5;
  p.y = gate.bottomTopY - r + 1;
  hit = checkObstacleCollision(p, [gate]);
  assert.equal(hit.collided, true);
  assert.equal(hit.hitPart, 'bottom_cap');

  p.x = gate.x + GAME_CONFIG.OBSTACLE_SHAFT_INSET - r + 1;
  p.y = gate.bottomTopY + GAME_CONFIG.OBSTACLE_CAP_HEIGHT + 30;
  hit = checkObstacleCollision(p, [gate]);
  assert.equal(hit.collided, true);
  assert.equal(hit.hitPart, 'bottom_shaft');

  // 16.7 Exact boundary touch on upper cap underside
  p.x = gate.x + gate.width * 0.5;
  p.y = gate.topBottomY + r;
  hit = checkObstacleCollision(p, [gate]);
  assert.equal(hit.collided, true);
  assert.equal(hit.hitPart, 'top_cap');

  // 16.8 High-speed tunneling prevention (swept CCD catches obstacle crossing in a single huge step)
  const fastGate = buildObstaclePair(11, 200, 320, 140, 0);
  const prevX = fastGate.x;
  const prevTop = fastGate.topBottomY;
  const prevBot = fastGate.bottomTopY;
  // Simulate obstacle leaping completely across the player in one update (e.g., severe lag spike / high boost)
  fastGate.x = -80;
  const pTunnel = createInitialPlayer();
  pTunnel.x = 112;
  pTunnel.y = fastGate.topBottomY - 12; // straight through upper cap
  assert.equal(checkObstacleCollision(pTunnel, [fastGate]).collided, false); // instantaneous check misses it!
  const sweptHit = checkObstacleCollisionSwept(
    pTunnel.x,
    pTunnel.y,
    pTunnel.x,
    pTunnel.y,
    pTunnel.hitboxRadius,
    0,
    [fastGate],
    [prevX],
    [prevTop],
    [prevBot],
  );
  assert.equal(sweptHit.collided, true);
  assert.equal(sweptHit.reason, 'obstacle');
  assert.equal(sweptHit.obstacleId, 11);

  // 16.9 High-speed clean pass through the gap center does NOT trigger false swept collision
  const clearGate = buildObstaclePair(12, 200, 320, 140, 0);
  const cPrevX = clearGate.x;
  clearGate.x = -80;
  const sweptClear = checkObstacleCollisionSwept(
    112,
    clearGate.gapCenterY,
    112,
    clearGate.gapCenterY,
    r,
    0,
    [clearGate],
    [cPrevX],
    [clearGate.topBottomY],
    [clearGate.bottomTopY],
  );
  assert.equal(sweptClear.collided, false);

  // 16.10 Moving gate swept vertical collision
  const movGate = buildObstaclePair(13, 100, 300, 140, 0, 'moving', () => 0.5);
  const mPrevTop = movGate.topBottomY;
  const mPrevBot = movGate.bottomTopY;
  movGate.topBottomY += 80;
  movGate.bottomTopY += 80;
  const movSwept = checkObstacleCollisionSwept(
    112,
    mPrevTop + 20,
    112,
    mPrevTop + 20,
    r,
    0,
    [movGate],
    [movGate.x],
    [mPrevTop],
    [mPrevBot],
  );
  assert.equal(movSwept.collided, true);

  // 16.11 Collision while falling & rotated remains solid (rotation never shrinks hitbox)
  const fallPlayer = createInitialPlayer();
  fallPlayer.vy = GAME_CONFIG.MAX_DOWN_VELOCITY_PX_S;
  fallPlayer.rotation = GAME_CONFIG.ROTATION_DOWN_MAX;
  fallPlayer.y = gate.bottomTopY - r + 2;
  fallPlayer.x = gate.x + gate.width * 0.5;
  assert.equal(checkObstacleCollision(fallPlayer, [gate]).collided, true);

  // 16.12 Phasing obstacle: non-solid phase passes; solid phase collides
  const phasingGate = buildObstaclePair(14, 90, 320, 140, 0, 'phasing', () => 0);
  phasingGate.solid = false;
  assert.equal(checkObstacleCollision(fallPlayer, [phasingGate]).collided, false);
  phasingGate.solid = true;
  fallPlayer.y = phasingGate.bottomTopY + 10;
  assert.equal(checkObstacleCollision(fallPlayer, [phasingGate]).collided, true);

  // 16.13 Contact resolution prevents embedding & tumble floor stops on top of lower cap
  const resGate = buildObstaclePair(15, 112 + r - 6, 320, 160, 0);
  const resPlayer = createInitialPlayer();
  resPlayer.y = resGate.bottomTopY + 18; // hitting front face
  const sideHit = checkObstacleCollision(resPlayer, [resGate]);
  assert.equal(sideHit.collided, true);
  resolveObstacleContact(resPlayer, sideHit, [resGate]);
  assert.ok(resGate.x >= resPlayer.x + r - 0.001);

  const topCapGate = buildObstaclePair(16, 112 - 20, 320, 160, 0);
  const topPlayer = createInitialPlayer();
  topPlayer.y = topCapGate.topBottomY + r - 5;
  const underHit = checkObstacleCollision(topPlayer, [topCapGate]);
  assert.equal(underHit.collided, true);
  assert.equal(resolveBounceVelocity(underHit) > 0, true); // bounces DOWN off upper gate
  resolveObstacleContact(topPlayer, underHit, [topCapGate]);
  assert.ok(topPlayer.y >= topCapGate.topBottomY + r - 0.001);

  const floorPlayer = createInitialPlayer();
  floorPlayer.x = topCapGate.x + topCapGate.width * 0.5;
  floorPlayer.y = topCapGate.bottomTopY - r;
  assert.equal(computeTumbleFloorY(floorPlayer, [topCapGate]), topCapGate.bottomTopY - r);

  const botPlayer = createInitialPlayer();
  botPlayer.x = topCapGate.x + topCapGate.width * 0.5;
  botPlayer.y = topCapGate.bottomTopY - r + 2;
  const botHit = checkObstacleCollision(botPlayer, [topCapGate]);
  assert.equal(botHit.collided, true);
  assert.equal(resolveBounceVelocity(botHit) < 0, true); // bounces UP off lower gate

  // 16.14 Scoring denied if collision occurred / player no longer alive
  const scoreGate = buildObstaclePair(17, 112 - GAME_CONFIG.OBSTACLE_WIDTH - 4, 320, 160, 0);
  assert.equal(isObstacleScoreEligible(resPlayer, scoreGate, false), false);
  assert.equal(isObstacleScoreEligible(resPlayer, scoreGate, true), true);

  // 16.15 Frame-rate consistency (120Hz vs 60Hz vs 20Hz swept simulation yields identical hit detection)
  const runRateSim = (hz: number): boolean => {
    const dt = 1 / hz;
    const simP = createInitialPlayer();
    simP.y = 140; // aligned directly with upper stone column
    const simObs = buildObstaclePair(20, 260, 360, 140, 0);
    let collided = false;
    for (let i = 0; i < hz * 2; i += 1) {
      const px = simP.x;
      const py = simP.y;
      const ox = simObs.x;
      const ot = simObs.topBottomY;
      const ob = simObs.bottomTopY;
      simObs.x -= 240 * dt;
      const res = checkObstacleCollisionSwept(
        px, py, simP.x, simP.y, simP.hitboxRadius, 0, [simObs], [ox], [ot], [ob],
      );
      if (res.collided) {
        collided = true;
        break;
      }
    }
    return collided;
  };
  assert.equal(runRateSim(120), true);
  assert.equal(runRateSim(60), true);
  assert.equal(runRateSim(20), true);

  // 16.16 All 24 modes have passable gaps strictly wider than player diameter (2 * r = 26px)
  for (const mode of GAME_MODES) {
    const maxDiff = computeDifficulty(999, mode.id, 'intense', 600, 0.1);
    assert.ok(maxDiff.gapHeight >= r * 4, `${mode.id} gap ${maxDiff.gapHeight} too tight`);
    if (mode.id === 'classic' || mode.id === 'hardcore' || mode.id === 'one_life' || mode.id === 'no_powerup') {
      assert.equal(mode.allowSoftBounce, false, `${mode.id} must end run on solid collision`);
    }
  }

  // 16.17 Android phone viewports & DPRs preserve consistent logical-space collision coordinate mapping
  const androidViewports = [
    { w: 320, h: 640, dpr: 2 },
    { w: 360, h: 800, dpr: 3 },
    { w: 412, h: 915, dpr: 2.625 },
    { w: 800, h: 360, dpr: 3 }, // landscape
  ];
  for (const vpCase of androidViewports) {
    const vp = computeViewportTransform(vpCase.w, vpCase.h, vpCase.dpr);
    assert.ok(vp.scale > 0 && Number.isFinite(vp.scale));
    assert.ok(vp.dpr >= 1 && vp.dpr <= GAME_CONFIG.MAX_DEVICE_PIXEL_RATIO);
    assert.ok(vp.viewMaxX > vp.viewMinX);
  }
}

// 17. Christmas theme world, festival, weather, and free holiday items
{
  const xmasWorld = WORLDS.find((w) => w.id === 'christmas');
  assert.ok(xmasWorld, 'christmas world must exist');
  assert.equal(xmasWorld.cost, 0);
  assert.ok(KITE_DESIGNS.some((d) => d.id === 'holly_star' && d.cost === 0));

  const xmasAtmo = computeAtmosphere(0, 'day', 'christmas');
  assert.equal(xmasAtmo.worldId, 'christmas');
  assert.equal(xmasAtmo.isNight, true);
  assert.equal(pickNextWeather('clear', true, 'christmas', () => 0.1), 'snow');

  const inv = sanitizeInventory({ worlds: [], designs: [], patterns: [], borders: [], tails: [], colors: [] });
  assert.ok(inv.worlds.includes('christmas'));
  assert.ok(inv.designs.includes('holly_star'));
  assert.ok(inv.patterns.includes('candy_stripe'));
  assert.ok(inv.borders.includes('tinsel_gold'));
  assert.ok(inv.tails.includes('holly_bells'));

  const prefs = sanitizePreferences({ worldId: 'christmas', festivalEvent: 'christmas' }, false);
  assert.equal(prefs.worldId, 'christmas');
  assert.equal(prefs.festivalEvent, 'christmas');
}

// 18. Save backup import security hardening, size limits, and sanitization
{
  // Reject oversized save imports (> 512 KB)
  const huge = JSON.stringify({ version: 2, pad: 'x'.repeat(MAX_SAVE_IMPORT_BYTES) });
  assert.throws(() => parseImportedProfile(huge), /too large/i);

  // Reject empty, array, primitive, and wrong-version payloads
  assert.throws(() => parseImportedProfile('   '), /empty/i);
  assert.throws(() => parseImportedProfile('[]'), /not a valid/i);
  assert.throws(() => parseImportedProfile('{"version":1}'), /not a valid/i);
  assert.throws(() => parseImportedProfile('null'), /not a valid/i);

  // Sanitize negative / NaN / Infinity values and strip developerMode from exports & imports
  const base = createDefaultProfile(false);
  base.developerMode = true;
  base.coins = 420;
  base.blueprints = 7;
  const exported = serializeProfileBackup(base);
  const exportedObj = JSON.parse(exported) as Record<string, unknown>;
  assert.equal(exportedObj.developerMode, false);

  const tampered = JSON.stringify({
    version: 2,
    developerMode: true,
    coins: -999,
    blueprints: Number.NaN,
    bestScore: 'Infinity',
    xp: -50,
    kiteUpgrades: JSON.parse('{"__proto__":5,"constructor":5,"prototype":5,"classic":99}'),
    weeklyProgress: JSON.parse('{"__proto__":5,"gates":12}'),
    missions: {
      dateKey: '2099-01-01',
      dailyCounters: JSON.parse('{"__proto__":9,"score":20}'),
    },
  });
  const cleaned = parseImportedProfile(tampered, false);
  assert.equal(cleaned.developerMode, false);
  assert.equal(cleaned.coins, 0);
  assert.equal(cleaned.blueprints, 0);
  assert.equal(cleaned.bestScore, 0);
  assert.equal(cleaned.xp, 0);
  assert.equal(cleaned.kiteUpgrades.classic, 5);
  assert.equal(Object.prototype.hasOwnProperty.call(cleaned.kiteUpgrades, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(cleaned.kiteUpgrades, 'constructor'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(cleaned.kiteUpgrades, 'prototype'), false);

  // Direct prototype-pollution check on sanitizeMissionProgress for today's key
  const m = sanitizeMissionProgress(
    {
      dateKey: '2026-12-24',
      dailyCounters: JSON.parse('{"__proto__":9,"constructor":8,"prototype":7,"score":15}'),
    },
    '2026-12-24',
  );
  assert.equal(m.dailyCounters.score, 15);
  assert.equal(Object.prototype.hasOwnProperty.call(m.dailyCounters, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(m.dailyCounters, 'constructor'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(m.dailyCounters, 'prototype'), false);
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.equal(sanitizeBestScore(-5), 0);
  assert.equal(sanitizeBestScore(Number.POSITIVE_INFINITY), 0);
}

console.log('All Kitekin Phase 4 pure logic tests passed.');
