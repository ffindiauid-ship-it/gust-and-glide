import { pickNextWeather } from './atmosphere.ts';
import { WEATHER_META } from './catalog.ts';
import { GAME_CONFIG } from './config.ts';
import type {
  AdaptivePerformanceState,
  AirPressureZone,
  CustomChallengeDef,
  GameModeId,
  GhostReplay,
  KiteAbilityId,
  KiteDesignId,
  ObstaclePair,
  Particle,
  Player,
  QualityMode,
  ReplayAnalysis,
  SkyMode,
  WeatherType,
  WorldId,
} from './types.ts';

// ============================================================
// 1. KITE ABILITIES (Active Cooldown Skills + Class Perks)
// ============================================================
export interface KiteAbilityDef {
  id: KiteAbilityId;
  name: string;
  shortName: string;
  description: string;
  durationS: number;
  cooldownS: number;
  accent: string;
}

export const KITE_ABILITIES: readonly KiteAbilityDef[] = [
  {
    id: 'dash',
    name: 'Aerial Dash',
    shortName: 'Dash',
    description: 'Short crisp forward burst with brief invulnerability to clear tight gusts.',
    durationS: 0.7,
    cooldownS: 9,
    accent: '#FF944D',
  },
  {
    id: 'wind_surf',
    name: 'Wind Surf',
    shortName: 'Surf',
    description: 'Levels out gravity and glides smoothly on air currents.',
    durationS: 3.4,
    cooldownS: 12,
    accent: '#3AC8B8',
  },
  {
    id: 'energy_bubble',
    name: 'Energy Bubble',
    shortName: 'Bubble',
    description: 'Protective aura blocking obstacles and cyclone push for 3.2s.',
    durationS: 3.2,
    cooldownS: 15,
    accent: '#45B8FF',
  },
  {
    id: 'time_warp',
    name: 'Time Warp',
    shortName: 'Warp',
    description: 'Slows sky-gates and hazards for precision maneuvering.',
    durationS: 3.6,
    cooldownS: 14,
    accent: '#9E78FF',
  },
  {
    id: 'score_surge',
    name: 'Score Surge',
    shortName: '2× Score',
    description: 'Doubles gate score points earned while active.',
    durationS: 6.5,
    cooldownS: 18,
    accent: '#FFD447',
  },
];

export function getAbilityDef(id: KiteAbilityId): KiteAbilityDef {
  return KITE_ABILITIES.find((a) => a.id === id) ?? KITE_ABILITIES[0];
}

export function getKiteClassPerk(designId: KiteDesignId): {
  label: string;
  cooldownMul: number;
  coinBonusPct: number;
} {
  switch (designId) {
    case 'delta':
    case 'phoenix_paper':
      return { label: 'Agile Frame (−6% ability CD)', cooldownMul: 0.94, coinBonusPct: 0 };
    case 'patang':
    case 'tukkal':
    case 'tricolor':
      return { label: 'Festival Spirit (+8% coins)', cooldownMul: 1, coinBonusPct: 8 };
    case 'royal':
    case 'prism_secret':
      return { label: 'Artisan Crest (−5% CD, +5% coins)', cooldownMul: 0.95, coinBonusPct: 5 };
    case 'hex':
    case 'box':
      return { label: 'Balanced Frame (−4% ability CD)', cooldownMul: 0.96, coinBonusPct: 0 };
    default:
      return { label: 'Classic Balance', cooldownMul: 1, coinBonusPct: 0 };
  }
}

// ============================================================
// 2. PROGRESSION: XP, LEVELS, PRESTIGE, BLUEPRINTS & SEASON
// ============================================================
export function computeLevelFromXp(xp: number): number {
  const safeXp = Math.max(0, Number.isFinite(xp) ? Math.floor(xp) : 0);
  // Smooth quadratic-lite curve: Lv 1=0, Lv 2=120, Lv 3=270, Lv 4=450...
  let level = 1;
  let remaining = safeXp;
  while (remaining >= Math.round(GAME_CONFIG.XP_BASE_PER_LEVEL + (level - 1) * 35)) {
    remaining -= Math.round(GAME_CONFIG.XP_BASE_PER_LEVEL + (level - 1) * 35);
    level += 1;
    if (level >= 99) break;
  }
  return level;
}

export function getXpProgressInLevel(xp: number): {
  level: number;
  current: number;
  needed: number;
  pct: number;
} {
  const safeXp = Math.max(0, Number.isFinite(xp) ? Math.floor(xp) : 0);
  let level = 1;
  let remaining = safeXp;
  while (level < 99) {
    const req = Math.round(GAME_CONFIG.XP_BASE_PER_LEVEL + (level - 1) * 35);
    if (remaining < req) {
      return { level, current: remaining, needed: req, pct: Math.round((remaining / req) * 100) };
    }
    remaining -= req;
    level += 1;
  }
  return { level: 99, current: 0, needed: 1, pct: 100 };
}

export interface CraftingRecipe {
  id: string;
  name: string;
  description: string;
  rewardKind: 'design' | 'pattern' | 'border' | 'tail';
  rewardId: string;
  blueprintsCost: number;
  coinsCost: number;
}

export const CRAFTING_RECIPES: readonly CraftingRecipe[] = [
  {
    id: 'craft_prism_kite',
    name: 'Astral Prism Blueprint',
    description: 'Forge the secret crystalline faceted kite design.',
    rewardKind: 'design',
    rewardId: 'prism_secret',
    blueprintsCost: 3,
    coinsCost: 180,
  },
  {
    id: 'craft_origami_solar',
    name: 'Origami Solar Kite',
    description: 'Craft the folded geometric solar paper kite.',
    rewardKind: 'design',
    rewardId: 'phoenix_paper',
    blueprintsCost: 2,
    coinsCost: 140,
  },
  {
    id: 'craft_procedural_pattern',
    name: 'Procedural Sail Loom',
    description: 'Unlock the seed-generated geometric kite sail pattern.',
    rewardKind: 'pattern',
    rewardId: 'procedural',
    blueprintsCost: 1,
    coinsCost: 60,
  },
  {
    id: 'craft_rgb_border',
    name: 'Aurora Rim Frame',
    description: 'Craft the shifting luminous border trim.',
    rewardKind: 'border',
    rewardId: 'animated_rgb',
    blueprintsCost: 2,
    coinsCost: 90,
  },
  {
    id: 'craft_festival_tassel',
    name: 'Festival Tassel Tail',
    description: 'Craft the multicolor festival bow tail.',
    rewardKind: 'tail',
    rewardId: 'festival_tassel',
    blueprintsCost: 1,
    coinsCost: 70,
  },
];

export interface SeasonTierDef {
  tier: number;
  xpRequired: number;
  rewardCoins: number;
  rewardBlueprints: number;
  label: string;
}

export const SEASON_TIERS: readonly SeasonTierDef[] = Array.from({ length: 10 }, (_, idx) => {
  const tier = idx + 1;
  return {
    tier,
    xpRequired: tier * 150,
    rewardCoins: 35 + tier * 20,
    rewardBlueprints: tier % 3 === 0 ? 1 : 0,
    label: tier % 3 === 0 ? `+${35 + tier * 20} coins & 1 blueprint` : `+${35 + tier * 20} coins`,
  };
});

export interface WeeklyChallengeDef {
  id: string;
  title: string;
  description: string;
  metric: 'gates' | 'coins' | 'cyclones' | 'distance' | 'bosses' | 'runs';
  target: number;
  rewardCoins: number;
  rewardBlueprints: number;
}

export const WEEKLY_CHALLENGES: readonly WeeklyChallengeDef[] = [
  {
    id: 'wk_gates_80',
    title: 'Sky-Gate Marathon',
    description: 'Clear 80 sky-gates this week across any mode.',
    metric: 'gates',
    target: 80,
    rewardCoins: 140,
    rewardBlueprints: 1,
  },
  {
    id: 'wk_coins_150',
    title: 'Treasury Wind',
    description: 'Gather 150 coins this week.',
    metric: 'coins',
    target: 150,
    rewardCoins: 120,
    rewardBlueprints: 0,
  },
  {
    id: 'wk_cyclones_8',
    title: 'Vortex Navigator',
    description: 'Survive 8 wind cyclones this week.',
    metric: 'cyclones',
    target: 8,
    rewardCoins: 160,
    rewardBlueprints: 1,
  },
  {
    id: 'wk_dist_1200',
    title: 'Long-Distance Drift',
    description: 'Log 1,200m of total kite flight this week.',
    metric: 'distance',
    target: 1200,
    rewardCoins: 150,
    rewardBlueprints: 1,
  },
];

export interface SecretDef {
  id: string;
  title: string;
  clue: string;
  rewardCoins: number;
}

export const SECRETS_CATALOG: readonly SecretDef[] = [
  {
    id: 'sec_portal',
    title: 'Hidden Sky Portal',
    clue: 'Pass through a shimmering violet portal ring that appears mid-flight.',
    rewardCoins: 45,
  },
  {
    id: 'sec_golden_sky',
    title: 'Rare Golden Hour',
    clue: 'Witness a rare luminous golden atmosphere shift during a run.',
    rewardCoins: 40,
  },
  {
    id: 'sec_symbol',
    title: 'Ancient Kite Glyph',
    clue: 'Collect a hidden glowing diamond glyph drifting between gates.',
    rewardCoins: 50,
  },
  {
    id: 'sec_giant_cyclone',
    title: 'Eye of the Giant',
    clue: 'Survive a rare Giant Cyclone encounter after score 12.',
    rewardCoins: 65,
  },
  {
    id: 'sec_lotus',
    title: 'Secret Lotus',
    clue: 'Find a rare floating lotus blossom in flight.',
    rewardCoins: 40,
  },
  {
    id: 'sec_no_coin_10',
    title: 'Pure Wind Spirit',
    clue: 'Reach score 10 in a single run without touching a coin.',
    rewardCoins: 70,
  },
];

// ============================================================
// 3. ADAPTIVE AI DIFFICULTY & WEATHER FORECAST
// ============================================================
export function createDefaultAdaptiveState(): AdaptivePerformanceState {
  return {
    recentScores: [],
    recentAvg: 0,
    difficultyDelta: 0,
    label: 'Balanced',
    rivalSkillBias: 0.95,
  };
}

/**
 * Transparent, bounded adaptive tuning based strictly on the player's last 6 runs.
 * Never secretly punishes or makes the game impossible: delta clamped to [-0.12, +0.10].
 */
export function updateAdaptivePerformance(
  prev: AdaptivePerformanceState,
  lastScore: number,
): AdaptivePerformanceState {
  const safe = Math.max(0, Math.floor(lastScore));
  const recentScores = [...prev.recentScores.slice(-5), safe];
  const avg = recentScores.reduce((a, b) => a + b, 0) / recentScores.length;
  let delta = 0;
  let label: AdaptivePerformanceState['label'] = 'Balanced';
  if (avg < 5 && recentScores.length >= 2) {
    delta = -0.09;
    label = 'Supportive';
  } else if (avg >= 22) {
    delta = Math.min(0.1, (avg - 18) * 0.004);
    label = 'Challenging';
  }
  const rivalSkillBias = Math.max(0.75, Math.min(1.22, 0.85 + avg * 0.012));
  return {
    recentScores,
    recentAvg: Math.round(avg * 10) / 10,
    difficultyDelta: Math.round(delta * 1000) / 1000,
    label,
    rivalSkillBias: Math.round(rivalSkillBias * 100) / 100,
  };
}

export function predictWeatherForecast(
  current: WeatherType,
  next: WeatherType,
  isNight: boolean,
  worldId: WorldId,
): string[] {
  const step3 = pickNextWeather(next, isNight, worldId, () => 0.37);
  return [
    WEATHER_META[current]?.label ?? 'Clear',
    WEATHER_META[next]?.label ?? 'Clear',
    WEATHER_META[step3]?.label ?? 'Clear',
  ];
}

// ============================================================
// 4. AIR PRESSURE ZONES (Multi-Directional Wind Physics)
// ============================================================
export function maybeCreatePressureZone(
  prevGate: ObstaclePair | null,
  nextGate: ObstaclePair,
  score: number,
  id: number,
  mode: GameModeId,
  rng: () => number,
): AirPressureZone | null {
  if (!prevGate || score < 3) return null;
  const chance =
    mode === 'endless_wind' || mode === 'env_puzzle' || mode === 'ultimate_endless'
      ? 0.56
      : GAME_CONFIG.PRESSURE_ZONE_SPAWN_CHANCE;
  if (rng() > chance) return null;
  const span = nextGate.x - (prevGate.x + prevGate.width);
  if (span < 120) return null;
  const r = rng();
  const kind: AirPressureZone['kind'] =
    r < 0.4 ? 'updraft' : r < 0.72 ? 'downdraft' : 'jetstream';
  const height = kind === 'jetstream' ? 92 : 128;
  const width = Math.min(span * 0.65, 118);
  const y = Math.max(
    42,
    Math.min(GAME_CONFIG.PLAYFIELD_BOTTOM - height - 42, (prevGate.gapCenterY + nextGate.gapCenterY) * 0.5 - height * 0.5),
  );
  return {
    id,
    kind,
    x: prevGate.x + prevGate.width + (span - width) * 0.5,
    y,
    width,
    height,
    forceY: kind === 'updraft' ? -155 : kind === 'downdraft' ? 125 : 0,
    speedBonus: kind === 'jetstream' ? 1.18 : 1,
    phase: rng() * Math.PI * 2,
  };
}

export function computePressureZoneEffects(
  player: Player,
  zones: readonly AirPressureZone[],
  shieldProtects: boolean,
): { forceY: number; speedMul: number; activeKind: AirPressureZone['kind'] | null } {
  let forceY = 0;
  let speedMul = 1;
  let activeKind: AirPressureZone['kind'] | null = null;
  for (let i = 0; i < zones.length; i += 1) {
    const z = zones[i];
    if (
      player.x >= z.x &&
      player.x <= z.x + z.width &&
      player.y >= z.y &&
      player.y <= z.y + z.height
    ) {
      if (z.kind === 'jetstream') {
        speedMul = Math.max(speedMul, z.speedBonus);
      } else if (!shieldProtects) {
        forceY += z.forceY;
      }
      activeKind = z.kind;
    }
  }
  return { forceY, speedMul, activeKind };
}

// ============================================================
// 5. REPLAY ANALYSIS (Derived strictly from actual GhostReplay)
// ============================================================
export function analyzeGhostReplay(ghost: GhostReplay | null): ReplayAnalysis | null {
  if (!ghost || ghost.samples.length < 2) return null;
  const samples = ghost.samples;
  const durationS = Math.max(0.1, samples[samples.length - 1].t - samples[0].t);
  let minY = samples[0].y;
  let sumY = 0;
  let climbs = 0;
  let rotDeltaSum = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const s = samples[i];
    if (s.y < minY) minY = s.y;
    sumY += s.y;
    if (i > 0) {
      if (s.y < samples[i - 1].y) climbs += 1;
      rotDeltaSum += Math.abs(s.r - samples[i - 1].r);
    }
  }
  const bottom = GAME_CONFIG.PLAYFIELD_BOTTOM;
  const peakAltitudePct = Math.round(Math.max(0, Math.min(100, (1 - minY / bottom) * 100)));
  const avgAltitudePct = Math.round(Math.max(0, Math.min(100, (1 - sumY / samples.length / bottom) * 100)));
  const climbRatioPct = Math.round((climbs / (samples.length - 1)) * 100);
  const avgRotDelta = rotDeltaSum / (samples.length - 1);
  const smoothnessScore = Math.round(Math.max(20, Math.min(100, 100 - avgRotDelta * 180)));
  const scorePerMin = Math.round((ghost.score / durationS) * 60 * 10) / 10;

  return {
    durationS: Math.round(durationS * 10) / 10,
    sampleCount: samples.length,
    score: ghost.score,
    scorePerMin,
    peakAltitudePct,
    avgAltitudePct,
    climbRatioPct,
    smoothnessScore,
  };
}

// ============================================================
// 6. CUSTOM CHALLENGE VALIDATOR & LOCAL SHARE CODES
// ============================================================
export function validateCustomChallenge(raw: Partial<CustomChallengeDef>): CustomChallengeDef {
  const safeName = (raw.name ?? 'My Wind Trial').trim().slice(0, 24) || 'My Wind Trial';
  const safeSeed = (raw.seed ?? 'WIND-1').trim().toUpperCase().slice(0, 16) || 'WIND-1';
  const skyMode: SkyMode =
    raw.skyMode === 'night' || raw.skyMode === 'dust' || raw.skyMode === 'day'
      ? raw.skyMode
      : 'day';
  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.slice(0, 32) : `cc_${Date.now()}`,
    name: safeName,
    seed: safeSeed,
    worldId: (raw.worldId ?? 'sanctuary') as WorldId,
    skyMode,
    speedMul: Math.max(0.8, Math.min(1.35, Number.isFinite(raw.speedMul) ? Number(raw.speedMul) : 1)),
    gapBonus: Math.max(-20, Math.min(40, Math.round(Number.isFinite(raw.gapBonus) ? Number(raw.gapBonus) : 0))),
    cycloneMul: Math.max(0, Math.min(2, Number.isFinite(raw.cycloneMul) ? Number(raw.cycloneMul) : 1)),
    targetScore: Math.max(5, Math.min(60, Math.round(Number.isFinite(raw.targetScore) ? Number(raw.targetScore) : 15))),
    noCoins: Boolean(raw.noCoins),
    allowPowerUps: raw.allowPowerUps !== false,
  };
}

export function encodeChallengeCode(ch: CustomChallengeDef): string {
  const json = JSON.stringify({
    n: ch.name,
    s: ch.seed,
    w: ch.worldId,
    k: ch.skyMode,
    sp: ch.speedMul,
    g: ch.gapBonus,
    c: ch.cycloneMul,
    t: ch.targetScore,
    nc: ch.noCoins ? 1 : 0,
    p: ch.allowPowerUps ? 1 : 0,
  });
  try {
    return `KK-${btoa(encodeURIComponent(json))}`;
  } catch {
    return '';
  }
}

export function decodeChallengeCode(code: string): CustomChallengeDef | null {
  const clean = code.trim();
  if (!clean.startsWith('KK-') || clean.length < 10 || clean.length > 500) return null;
  try {
    const raw = JSON.parse(decodeURIComponent(atob(clean.slice(3)))) as Record<string, unknown>;
    return validateCustomChallenge({
      name: typeof raw.n === 'string' ? raw.n : 'Shared Challenge',
      seed: typeof raw.s === 'string' ? raw.s : 'SHARE',
      worldId: typeof raw.w === 'string' ? (raw.w as WorldId) : 'sanctuary',
      skyMode: raw.k === 'night' || raw.k === 'dust' || raw.k === 'day' ? raw.k : 'day',
      speedMul: typeof raw.sp === 'number' ? raw.sp : 1,
      gapBonus: typeof raw.g === 'number' ? raw.g : 0,
      cycloneMul: typeof raw.c === 'number' ? raw.c : 1,
      targetScore: typeof raw.t === 'number' ? raw.t : 15,
      noCoins: raw.nc === 1,
      allowPowerUps: raw.p !== 0,
    });
  } catch {
    return null;
  }
}

// ============================================================
// 7. OBJECT POOLING & AUTOMATIC PERFORMANCE SCALING
// ============================================================
export function acquireParticle(pool: Particle[]): Particle {
  const reused = pool.pop();
  if (reused) return reused;
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 1,
    size: 2,
    color: '#fff',
    kind: 'puff',
  };
}

export function releaseParticle(pool: Particle[], particle: Particle): void {
  if (pool.length < 140) {
    pool.push(particle);
  }
}

export function stepPerformanceQuality(
  mode: QualityMode,
  rollingFps: number,
  currentEffective: Exclude<QualityMode, 'auto'>,
): Exclude<QualityMode, 'auto'> {
  if (mode !== 'auto') return mode;
  if (rollingFps < GAME_CONFIG.FPS_LOW_THRESHOLD) {
    return currentEffective === 'high' ? 'medium' : 'low';
  }
  if (rollingFps > GAME_CONFIG.FPS_HIGH_THRESHOLD) {
    return currentEffective === 'low' ? 'medium' : 'high';
  }
  return currentEffective;
}
