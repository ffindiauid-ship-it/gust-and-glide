import { createDefaultAdaptiveState, computeLevelFromXp } from './advancedSystems.ts';
import { isValidGlowColorId, isValidSkyMode } from './atmosphere.ts';
import {
  getTodayKey,
  isValidGameModeId,
  isValidWorldId,
  KITE_BODY_COLORS,
  KITE_BORDERS,
  KITE_DESIGNS,
  KITE_PATTERNS,
  KITE_TAIL_COLORS,
  KITE_TAILS,
  PARTICLE_TRAILS,
  TAIL_LENGTHS,
} from './catalog.ts';
import { GAME_CONFIG } from './config.ts';
import { NEW_YEAR_KITE_ASSETS, NEW_YEAR_WORLD_ID } from './newYearEvent.ts';
import { getSeasonInfo, getWeeklyKey } from './rng.ts';
import type {
  AudioSettings,
  CustomChallengeDef,
  DailyRewardState,
  FestivalEventId,
  GameModeId,
  GhostReplay,
  GlowPreferences,
  HudLayoutId,
  HudPreferences,
  KiteAbilityId,
  KiteBorderId,
  KiteCustomization,
  KiteDesignId,
  KiteGlowStyle,
  KitePatternId,
  KiteTailId,
  LeaderboardEntry,
  LifetimeStats,
  MatchHistoryEntry,
  MissionProgress,
  ParticleTrailId,
  Preferences,
  ProfileData,
  QualityMode,
  RewardHistoryEntry,
  SkyMode,
  SoundProfile,
  TailLengthId,
  UnlockedInventory,
  WorldId,
} from './types.ts';

const STATS_STORAGE_KEY = 'kitekin_v1_lifetime_stats';
export const MAX_SAVE_IMPORT_BYTES = 512 * 1024;

export interface StorageResult<T> {
  value: T;
  available: boolean;
}

export function sanitizeBestScore(raw: unknown): number {
  if (typeof raw === 'number') return Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 0;
  if (typeof raw === 'string' && raw.trim() !== '') {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 0) return Math.floor(parsed);
  }
  return 0;
}

function clampNum(raw: unknown, min: number, max: number, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, raw));
}

export function createDefaultStats(): LifetimeStats {
  return {
    totalRuns: 0,
    totalGates: 0,
    bestStreak: 0,
    totalCoinsCollected: 0,
    totalPlaytimeS: 0,
    cyclonesSurvived: 0,
    powerUpsUsed: 0,
    bossesSurvived: 0,
    eventsCollected: 0,
    secretsFound: 0,
    rivalsBeaten: 0,
    festivalFlights: 0,
    bestByMode: {},
    playedSkyModes: [],
    playedWorlds: ['sanctuary'],
    bestScoreEver: 0,
    hardestChallengeCompleted: 0,
  };
}

export function sanitizeLifetimeStats(raw: unknown): LifetimeStats {
  const empty = createDefaultStats();
  if (typeof raw !== 'object' || raw === null) return empty;
  const obj = raw as Record<string, unknown>;
  const bestByMode: Partial<Record<GameModeId, number>> = {};
  if (typeof obj.bestByMode === 'object' && obj.bestByMode !== null) {
    const rec = obj.bestByMode as Record<string, unknown>;
    for (const key of Object.keys(rec)) {
      if (isValidGameModeId(key)) bestByMode[key] = sanitizeBestScore(rec[key]);
    }
  }
  const playedSkyModes = Array.isArray(obj.playedSkyModes)
    ? Array.from(new Set(obj.playedSkyModes.filter(isValidSkyMode)))
    : [];
  const playedWorlds = Array.isArray(obj.playedWorlds)
    ? Array.from(new Set(['sanctuary' as WorldId, ...obj.playedWorlds.filter(isValidWorldId)]))
    : ['sanctuary' as WorldId];

  return {
    totalRuns: sanitizeBestScore(obj.totalRuns),
    totalGates: sanitizeBestScore(obj.totalGates),
    bestStreak: sanitizeBestScore(obj.bestStreak),
    totalCoinsCollected: sanitizeBestScore(obj.totalCoinsCollected),
    totalPlaytimeS: clampNum(obj.totalPlaytimeS, 0, 1e9, 0),
    cyclonesSurvived: sanitizeBestScore(obj.cyclonesSurvived),
    powerUpsUsed: sanitizeBestScore(obj.powerUpsUsed),
    bossesSurvived: sanitizeBestScore(obj.bossesSurvived),
    eventsCollected: sanitizeBestScore(obj.eventsCollected),
    secretsFound: sanitizeBestScore(obj.secretsFound),
    rivalsBeaten: sanitizeBestScore(obj.rivalsBeaten),
    festivalFlights: sanitizeBestScore(obj.festivalFlights),
    bestByMode,
    playedSkyModes,
    playedWorlds,
    bestScoreEver: sanitizeBestScore(obj.bestScoreEver),
    hardestChallengeCompleted: sanitizeBestScore(obj.hardestChallengeCompleted),
  };
}

export function createDefaultInventory(): UnlockedInventory {
  return {
    designs: ['classic', 'patang', 'holly_star'],
    colors: [KITE_BODY_COLORS[0].hex, '#C82B2B', '#1E6F4A'],
    patterns: ['solid', 'candy_stripe'],
    borders: ['ink', 'tinsel_gold'],
    tails: ['twin', 'holly_bells'],
    worlds: ['sanctuary', 'uttarayan', 'christmas'],
  };
}

export function sanitizeInventory(raw: unknown): UnlockedInventory {
  const def = createDefaultInventory();
  if (typeof raw !== 'object' || raw === null) return def;
  const obj = raw as Record<string, unknown>;
  const validDesigns = new Set(KITE_DESIGNS.map((d) => d.id));
  const validColors = new Set(KITE_BODY_COLORS.map((c) => c.hex));
  const validPatterns = new Set(KITE_PATTERNS.map((p) => p.id));
  const validBorders = new Set(KITE_BORDERS.map((b) => b.id));
  const validTails = new Set(KITE_TAILS.map((t) => t.id));

  const designs = Array.isArray(obj.designs)
    ? Array.from(new Set([
        'classic' as KiteDesignId,
        'patang' as KiteDesignId,
        'holly_star' as KiteDesignId,
        ...obj.designs.filter((v): v is KiteDesignId => typeof v === 'string' && validDesigns.has(v as KiteDesignId)),
      ]))
    : def.designs;
  const colors = Array.isArray(obj.colors)
    ? Array.from(new Set([KITE_BODY_COLORS[0].hex, '#C82B2B', '#1E6F4A', ...obj.colors.filter((v): v is string => typeof v === 'string' && validColors.has(v))]))
    : def.colors;
  const patterns = Array.isArray(obj.patterns)
    ? Array.from(new Set(['solid' as KitePatternId, 'candy_stripe' as KitePatternId, ...obj.patterns.filter((v): v is KitePatternId => typeof v === 'string' && validPatterns.has(v as KitePatternId))]))
    : def.patterns;
  const borders = Array.isArray(obj.borders)
    ? Array.from(new Set(['ink' as KiteBorderId, 'tinsel_gold' as KiteBorderId, ...obj.borders.filter((v): v is KiteBorderId => typeof v === 'string' && validBorders.has(v as KiteBorderId))]))
    : def.borders;
  const tails = Array.isArray(obj.tails)
    ? Array.from(new Set(['twin' as KiteTailId, 'holly_bells' as KiteTailId, ...obj.tails.filter((v): v is KiteTailId => typeof v === 'string' && validTails.has(v as KiteTailId))]))
    : def.tails;
  const worlds = Array.isArray(obj.worlds)
    ? Array.from(new Set(['sanctuary' as WorldId, 'uttarayan' as WorldId, 'christmas' as WorldId, ...obj.worlds.filter(isValidWorldId)]))
    : def.worlds;

  return { designs, colors, patterns, borders, tails, worlds };
}

export function createDefaultPreferences(fallbackReducedMotion: boolean): Preferences {
  const glow: GlowPreferences = {
    enabled: true,
    colorId: 'amber',
    secondaryColorId: 'cyan',
    intensity: 1,
    style: 'halo',
    tailGlow: true,
    particles: true,
    starTrail: false,
    neonOutline: false,
    allowOutsideNight: false,
  };
  const customization: KiteCustomization = {
    designId: 'classic',
    bodyColor: KITE_BODY_COLORS[0].hex,
    patternId: 'solid',
    borderId: 'ink',
    tailId: 'twin',
    tailLength: 'medium',
    tailColor: KITE_TAIL_COLORS[0].hex,
    particleTrail: 'none',
    kiteName: 'Gust & Glide',
    favoriteDesignId: 'classic',
    patternSeed: 202604,
  };
  const audio: AudioSettings = {
    muted: false,
    masterVolume: 0.85,
    musicVolume: 0.45,
    sfxVolume: 0.9,
    musicEnabled: true,
    sfxEnabled: true,
    ambienceEnabled: true,
    soundProfile: 'balanced',
  };
  const hud: HudPreferences = {
    showWindMeter: true,
    showWeatherBadge: true,
    showRivalTag: true,
    showCycloneMeter: true,
    showTutorialHint: true,
    showDiagnostics: false,
    layout: 'classic',
  };
  return {
    muted: false,
    reducedMotion: fallbackReducedMotion,
    skyMode: 'day',
    glowColorId: 'amber',
    worldId: 'sanctuary',
    gameMode: 'classic',
    festivalEvent: 'none',
    activeAbilityId: 'dash',
    qualityMode: 'auto',
    autoSkyByClock: false,
    adaptiveDifficultyEnabled: true,
    aiRivalEnabled: false,
    aiDifficulty: 'normal',
    glow,
    customization,
    audio,
    hud,
    vibrationEnabled: true,
    ghostEnabled: false,
    controlSensitivity: 1,
    difficultyAdjust: 'normal',
    playerName: 'Pilot',
  };
}

function isValidFestival(raw: unknown): raw is FestivalEventId {
  return (
    raw === 'none' ||
    raw === 'makar_sankranti' ||
    raw === 'uttarayan' ||
    raw === 'independence_day' ||
    raw === 'christmas' ||
    raw === 'new_year'
  );
}

export function sanitizePreferences(raw: unknown, fallbackReducedMotion: boolean): Preferences {
  const defaults = createDefaultPreferences(fallbackReducedMotion);
  if (typeof raw !== 'object' || raw === null) return defaults;
  const obj = raw as Record<string, unknown>;
  const skyMode: SkyMode = isValidSkyMode(obj.skyMode)
    ? obj.skyMode
    : obj.nightMode === true
      ? 'night'
      : defaults.skyMode;

  const glowColorId = isValidGlowColorId(obj.glowColorId)
    ? obj.glowColorId
    : typeof obj.glow === 'object' && obj.glow !== null && isValidGlowColorId((obj.glow as Record<string, unknown>).colorId)
      ? ((obj.glow as Record<string, unknown>).colorId as typeof defaults.glowColorId)
      : defaults.glowColorId;

  const rawGlow = (typeof obj.glow === 'object' && obj.glow !== null ? obj.glow : {}) as Record<string, unknown>;
  const gs = rawGlow.style;
  const glowStyle: KiteGlowStyle =
    gs === 'soft' || gs === 'halo' || gs === 'pulse' || gs === 'dual' || gs === 'gradient'
      ? gs
      : defaults.glow.style;
  const glow: GlowPreferences = {
    enabled: typeof rawGlow.enabled === 'boolean' ? rawGlow.enabled : defaults.glow.enabled,
    colorId: isValidGlowColorId(rawGlow.colorId) ? rawGlow.colorId : glowColorId,
    secondaryColorId: isValidGlowColorId(rawGlow.secondaryColorId) ? rawGlow.secondaryColorId : defaults.glow.secondaryColorId,
    intensity: clampNum(rawGlow.intensity, 0.4, 1.4, defaults.glow.intensity),
    style: glowStyle,
    tailGlow: typeof rawGlow.tailGlow === 'boolean' ? rawGlow.tailGlow : defaults.glow.tailGlow,
    particles: typeof rawGlow.particles === 'boolean' ? rawGlow.particles : defaults.glow.particles,
    starTrail: typeof rawGlow.starTrail === 'boolean' ? rawGlow.starTrail : defaults.glow.starTrail,
    neonOutline: typeof rawGlow.neonOutline === 'boolean' ? rawGlow.neonOutline : defaults.glow.neonOutline,
    allowOutsideNight: typeof rawGlow.allowOutsideNight === 'boolean' ? rawGlow.allowOutsideNight : defaults.glow.allowOutsideNight,
  };

  const rawCust = (typeof obj.customization === 'object' && obj.customization !== null ? obj.customization : {}) as Record<string, unknown>;
  const customization: KiteCustomization = {
    designId: KITE_DESIGNS.some((d) => d.id === rawCust.designId) ? (rawCust.designId as KiteDesignId) : defaults.customization.designId,
    bodyColor: KITE_BODY_COLORS.some((c) => c.hex === rawCust.bodyColor) ? (rawCust.bodyColor as string) : defaults.customization.bodyColor,
    patternId: KITE_PATTERNS.some((p) => p.id === rawCust.patternId) ? (rawCust.patternId as KitePatternId) : defaults.customization.patternId,
    borderId: KITE_BORDERS.some((b) => b.id === rawCust.borderId) ? (rawCust.borderId as KiteBorderId) : defaults.customization.borderId,
    tailId: KITE_TAILS.some((t) => t.id === rawCust.tailId) ? (rawCust.tailId as KiteTailId) : defaults.customization.tailId,
    tailLength: TAIL_LENGTHS.some((l) => l.id === rawCust.tailLength) ? (rawCust.tailLength as TailLengthId) : defaults.customization.tailLength,
    tailColor: KITE_TAIL_COLORS.some((c) => c.hex === rawCust.tailColor) ? (rawCust.tailColor as string) : defaults.customization.tailColor,
    particleTrail: PARTICLE_TRAILS.some((t) => t.id === rawCust.particleTrail) ? (rawCust.particleTrail as ParticleTrailId) : defaults.customization.particleTrail,
    kiteName: typeof rawCust.kiteName === 'string' && rawCust.kiteName.trim() ? rawCust.kiteName.trim().slice(0, 18) : defaults.customization.kiteName,
    favoriteDesignId: KITE_DESIGNS.some((d) => d.id === rawCust.favoriteDesignId) ? (rawCust.favoriteDesignId as KiteDesignId) : null,
    patternSeed: typeof rawCust.patternSeed === 'number' && Number.isFinite(rawCust.patternSeed) ? Math.abs(Math.floor(rawCust.patternSeed)) : defaults.customization.patternSeed,
  };

  const rawAudio = (typeof obj.audio === 'object' && obj.audio !== null ? obj.audio : {}) as Record<string, unknown>;
  const muted = typeof obj.muted === 'boolean' ? obj.muted : typeof rawAudio.muted === 'boolean' ? rawAudio.muted : defaults.muted;
  const sp = rawAudio.soundProfile;
  const soundProfile: SoundProfile =
    sp === 'balanced' || sp === 'zen_soft' || sp === 'arcade_crisp' ? sp : defaults.audio.soundProfile;
  const audio: AudioSettings = {
    muted,
    masterVolume: clampNum(rawAudio.masterVolume, 0, 1, defaults.audio.masterVolume),
    musicVolume: clampNum(rawAudio.musicVolume, 0, 1, defaults.audio.musicVolume),
    sfxVolume: clampNum(rawAudio.sfxVolume, 0, 1, defaults.audio.sfxVolume),
    musicEnabled: typeof rawAudio.musicEnabled === 'boolean' ? rawAudio.musicEnabled : defaults.audio.musicEnabled,
    sfxEnabled: typeof rawAudio.sfxEnabled === 'boolean' ? rawAudio.sfxEnabled : defaults.audio.sfxEnabled,
    ambienceEnabled: typeof rawAudio.ambienceEnabled === 'boolean' ? rawAudio.ambienceEnabled : defaults.audio.ambienceEnabled,
    soundProfile,
  };

  const rawHud = (typeof obj.hud === 'object' && obj.hud !== null ? obj.hud : {}) as Record<string, unknown>;
  const hl = rawHud.layout;
  const layout: HudLayoutId = hl === 'classic' || hl === 'compact' || hl === 'pro' ? hl : 'classic';
  const hud: HudPreferences = {
    showWindMeter: typeof rawHud.showWindMeter === 'boolean' ? rawHud.showWindMeter : defaults.hud.showWindMeter,
    showWeatherBadge: typeof rawHud.showWeatherBadge === 'boolean' ? rawHud.showWeatherBadge : defaults.hud.showWeatherBadge,
    showRivalTag: typeof rawHud.showRivalTag === 'boolean' ? rawHud.showRivalTag : defaults.hud.showRivalTag,
    showCycloneMeter: typeof rawHud.showCycloneMeter === 'boolean' ? rawHud.showCycloneMeter : defaults.hud.showCycloneMeter,
    showTutorialHint: typeof rawHud.showTutorialHint === 'boolean' ? rawHud.showTutorialHint : defaults.hud.showTutorialHint,
    showDiagnostics: typeof rawHud.showDiagnostics === 'boolean' ? rawHud.showDiagnostics : false,
    layout,
  };

  const difficultyAdjust =
    obj.difficultyAdjust === 'relaxed' || obj.difficultyAdjust === 'normal' || obj.difficultyAdjust === 'intense'
      ? obj.difficultyAdjust
      : 'normal';
  const aiDifficulty =
    obj.aiDifficulty === 'easy' || obj.aiDifficulty === 'normal' || obj.aiDifficulty === 'hard'
      ? obj.aiDifficulty
      : 'normal';
  const qm = obj.qualityMode;
  const qualityMode: QualityMode = qm === 'auto' || qm === 'high' || qm === 'medium' || qm === 'low' ? qm : 'auto';
  const ab = obj.activeAbilityId;
  const activeAbilityId: KiteAbilityId =
    ab === 'dash' || ab === 'wind_surf' || ab === 'energy_bubble' || ab === 'time_warp' || ab === 'score_surge'
      ? ab
      : 'dash';
  const rawName = typeof obj.playerName === 'string' ? obj.playerName.trim().slice(0, 16) : '';

  return {
    muted,
    reducedMotion: typeof obj.reducedMotion === 'boolean' ? obj.reducedMotion : defaults.reducedMotion,
    skyMode,
    glowColorId: glow.colorId,
    worldId: isValidWorldId(obj.worldId) ? obj.worldId : defaults.worldId,
    gameMode: isValidGameModeId(obj.gameMode) ? obj.gameMode : defaults.gameMode,
    festivalEvent: isValidFestival(obj.festivalEvent) ? obj.festivalEvent : defaults.festivalEvent,
    activeAbilityId,
    qualityMode,
    autoSkyByClock: typeof obj.autoSkyByClock === 'boolean' ? obj.autoSkyByClock : false,
    adaptiveDifficultyEnabled: typeof obj.adaptiveDifficultyEnabled === 'boolean' ? obj.adaptiveDifficultyEnabled : true,
    aiRivalEnabled: typeof obj.aiRivalEnabled === 'boolean' ? obj.aiRivalEnabled : defaults.aiRivalEnabled,
    aiDifficulty,
    glow,
    customization,
    audio,
    hud,
    vibrationEnabled: typeof obj.vibrationEnabled === 'boolean' ? obj.vibrationEnabled : defaults.vibrationEnabled,
    ghostEnabled: typeof obj.ghostEnabled === 'boolean' ? obj.ghostEnabled : defaults.ghostEnabled,
    controlSensitivity: clampNum(obj.controlSensitivity, 0.85, 1.2, defaults.controlSensitivity),
    difficultyAdjust,
    playerName: rawName || 'Pilot',
  };
}

function sanitizeDailyReward(raw: unknown): DailyRewardState {
  if (typeof raw !== 'object' || raw === null) return { lastClaimDate: null, streak: 0, totalClaimed: 0 };
  const obj = raw as Record<string, unknown>;
  const lastClaimDate =
    typeof obj.lastClaimDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.lastClaimDate) ? obj.lastClaimDate : null;
  return { lastClaimDate, streak: Math.min(7, sanitizeBestScore(obj.streak)), totalClaimed: sanitizeBestScore(obj.totalClaimed) };
}

export function sanitizeMissionProgress(raw: unknown, todayKey: string = getTodayKey()): MissionProgress {
  const empty: MissionProgress = { dateKey: todayKey, dailyCounters: {}, dailyClaimed: [], generalClaimed: [], festivalClaimed: [] };
  if (typeof raw !== 'object' || raw === null) return empty;
  const obj = raw as Record<string, unknown>;
  const sameDay = obj.dateKey === todayKey;
  const dailyCounters: Record<string, number> = {};
  if (sameDay && typeof obj.dailyCounters === 'object' && obj.dailyCounters !== null) {
    for (const [k, v] of Object.entries(obj.dailyCounters as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      dailyCounters[k] = sanitizeBestScore(v);
    }
  }
  const dailyClaimed = sameDay && Array.isArray(obj.dailyClaimed) ? obj.dailyClaimed.filter((v): v is string => typeof v === 'string') : [];
  const generalClaimed = Array.isArray(obj.generalClaimed) ? Array.from(new Set(obj.generalClaimed.filter((v): v is string => typeof v === 'string'))) : [];
  const festivalClaimed = Array.isArray(obj.festivalClaimed) ? Array.from(new Set(obj.festivalClaimed.filter((v): v is string => typeof v === 'string'))) : [];
  return { dateKey: todayKey, dailyCounters, dailyClaimed, generalClaimed, festivalClaimed };
}

function sanitizeLeaderboard(raw: unknown): LeaderboardEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: LeaderboardEntry[] = [];
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue;
    const o = item as Record<string, unknown>;
    if (!isValidGameModeId(o.mode)) continue;
    out.push({
      id: typeof o.id === 'string' ? o.id.slice(0, 40) : `r_${out.length}`,
      name: typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, 16) : 'Pilot',
      mode: o.mode,
      score: sanitizeBestScore(o.score),
      coins: sanitizeBestScore(o.coins),
      durationS: clampNum(o.durationS, 0, 1e6, 0),
      dateIso: typeof o.dateIso === 'string' ? o.dateIso.slice(0, 32) : new Date().toISOString(),
      worldId: isValidWorldId(o.worldId) ? o.worldId : 'sanctuary',
      skyMode: isValidSkyMode(o.skyMode) ? o.skyMode : 'day',
      festivalEvent: isValidFestival(o.festivalEvent) ? o.festivalEvent : 'none',
      source: 'local',
    });
  }
  return out.slice(0, 180);
}

function sanitizeMatchHistory(raw: unknown): MatchHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: MatchHistoryEntry[] = [];
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue;
    const o = item as Record<string, unknown>;
    if (!isValidGameModeId(o.mode)) continue;
    const result = o.result === 'win' || o.result === 'loss' || o.result === 'draw' ? o.result : 'solo';
    out.push({
      id: typeof o.id === 'string' ? o.id.slice(0, 40) : `m_${out.length}`,
      mode: o.mode,
      playerScore: sanitizeBestScore(o.playerScore),
      rivalScore: typeof o.rivalScore === 'number' ? sanitizeBestScore(o.rivalScore) : null,
      rivalName: typeof o.rivalName === 'string' ? o.rivalName.slice(0, 16) : null,
      result,
      roomCode: typeof o.roomCode === 'string' ? o.roomCode.slice(0, 10) : undefined,
      dateIso: typeof o.dateIso === 'string' ? o.dateIso.slice(0, 32) : new Date().toISOString(),
    });
  }
  return out.slice(0, GAME_CONFIG.MATCH_HISTORY_MAX);
}

function sanitizeGhosts(raw: unknown): Partial<Record<GameModeId, GhostReplay>> {
  const out: Partial<Record<GameModeId, GhostReplay>> = {};
  if (typeof raw !== 'object' || raw === null) return out;
  const obj = raw as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (!isValidGameModeId(key)) continue;
    const entry = obj[key];
    if (typeof entry !== 'object' || entry === null) continue;
    const e = entry as Record<string, unknown>;
    if (!Array.isArray(e.samples)) continue;
    const samples = e.samples
      .filter((s): s is { t: number; y: number; r: number } =>
        typeof s === 'object' && s !== null &&
        typeof (s as Record<string, unknown>).t === 'number' &&
        typeof (s as Record<string, unknown>).y === 'number' &&
        typeof (s as Record<string, unknown>).r === 'number' &&
        Number.isFinite((s as Record<string, unknown>).t) &&
        Number.isFinite((s as Record<string, unknown>).y) &&
        Number.isFinite((s as Record<string, unknown>).r),
      )
      .slice(0, GAME_CONFIG.GHOST_MAX_SAMPLES)
      .map((s) => ({ t: Math.round(s.t * 100) / 100, y: Math.round(s.y * 10) / 10, r: Math.round(s.r * 100) / 100 }));
    if (samples.length >= 2) out[key] = { mode: key, score: sanitizeBestScore(e.score), samples };
  }
  return out;
}

export function createDefaultProfile(fallbackReducedMotion = false): ProfileData {
  return {
    version: 2,
    coins: 0,
    bestScore: 0,
    stats: createDefaultStats(),
    prefs: createDefaultPreferences(fallbackReducedMotion),
    inventory: createDefaultInventory(),
    achievementsClaimed: [],
    collectionRewardsClaimed: [],
    dailyReward: { lastClaimDate: null, streak: 0, totalClaimed: 0 },
    missions: sanitizeMissionProgress(null),
    leaderboard: [],
    matchHistory: [],
    ghosts: {},
    developerMode: false,
    kiteUpgrades: {},
    xp: 0,
    level: 1,
    prestige: 0,
    seasonId: getSeasonInfo().seasonId,
    seasonXp: 0,
    seasonTiersClaimed: [],
    blueprints: 0,
    craftedItems: [],
    secretsDiscovered: [],
    rewardHistory: [],
    weeklyKey: getWeeklyKey(),
    weeklyProgress: {},
    weeklyClaimed: [],
    dailySeedBest: { seed: '', score: 0 },
    customChallenges: [],
    activeCustomChallengeId: null,
    adaptiveState: createDefaultAdaptiveState(),
    saveRecovered: false,
    newYearUnlocked: false,
    newYearUnlockedAt: null,
    lastSavedAt: null,
  };
}

export function isValidDeveloperCode(input: string): boolean {
  const cleaned = input.trim();
  return /^\d{4}$/.test(cleaned) && cleaned === GAME_CONFIG.DEV_MODE_CODE;
}

export function getSystemReducedMotion(): boolean {
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  } catch {}
  return false;
}

export function isLocalStorageAvailable(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const probeKey = '__kitekin_storage_probe__';
    window.localStorage.setItem(probeKey, '1');
    const ok = window.localStorage.getItem(probeKey) === '1';
    window.localStorage.removeItem(probeKey);
    return ok;
  } catch {
    return false;
  }
}

function parseV2ProfileObject(parsed: Record<string, unknown>, fallbackReducedMotion: boolean): ProfileData {
  const stats = sanitizeLifetimeStats(parsed.stats);
  const bestScore = Math.max(sanitizeBestScore(parsed.bestScore), stats.bestScoreEver);
  stats.bestScoreEver = Math.max(stats.bestScoreEver, bestScore);
  const kiteUpgrades: Record<string, number> = {};
  if (typeof parsed.kiteUpgrades === 'object' && parsed.kiteUpgrades !== null) {
    for (const [k, v] of Object.entries(parsed.kiteUpgrades as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      kiteUpgrades[k] = Math.min(5, sanitizeBestScore(v));
    }
  }
  const xp = sanitizeBestScore(parsed.xp);
  const currentSeason = getSeasonInfo().seasonId;
  const sameSeason = parsed.seasonId === currentSeason;
  const currentWeek = getWeeklyKey();
  const sameWeek = parsed.weeklyKey === currentWeek;
  const weeklyProgress: Record<string, number> = {};
  if (sameWeek && typeof parsed.weeklyProgress === 'object' && parsed.weeklyProgress !== null) {
    for (const [k, v] of Object.entries(parsed.weeklyProgress as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      weeklyProgress[k] = sanitizeBestScore(v);
    }
  }
  const rawRewards = Array.isArray(parsed.rewardHistory) ? parsed.rewardHistory : [];
  const rewardHistory: RewardHistoryEntry[] = rawRewards
    .filter((r): r is Record<string, unknown> => typeof r === 'object' && r !== null)
    .slice(0, GAME_CONFIG.REWARD_HISTORY_MAX)
    .map((r, i) => ({
      id: typeof r.id === 'string' ? r.id.slice(0, 32) : `rh_${i}`,
      label: typeof r.label === 'string' ? r.label.slice(0, 48) : 'Reward',
      coins: sanitizeBestScore(r.coins),
      xp: sanitizeBestScore(r.xp),
      dateIso: typeof r.dateIso === 'string' ? r.dateIso.slice(0, 32) : new Date().toISOString(),
    }));
  const rawChallenges = Array.isArray(parsed.customChallenges) ? parsed.customChallenges : [];
  const customChallenges: CustomChallengeDef[] = rawChallenges
    .filter((c): c is Record<string, unknown> => typeof c === 'object' && c !== null)
    .slice(0, 12)
    .map((c, i) => ({
      id: typeof c.id === 'string' ? c.id.slice(0, 32) : `cc_${i}`,
      name: typeof c.name === 'string' ? c.name.slice(0, 24) : 'Custom Trial',
      seed: typeof c.seed === 'string' ? c.seed.slice(0, 16) : 'WIND-1',
      worldId: isValidWorldId(c.worldId) ? c.worldId : 'sanctuary',
      skyMode: isValidSkyMode(c.skyMode) ? c.skyMode : 'day',
      speedMul: clampNum(c.speedMul, 0.8, 1.35, 1),
      gapBonus: Math.round(clampNum(c.gapBonus, -20, 40, 0)),
      cycloneMul: clampNum(c.cycloneMul, 0, 2, 1),
      targetScore: Math.round(clampNum(c.targetScore, 5, 60, 15)),
      noCoins: c.noCoins === true,
      allowPowerUps: c.allowPowerUps !== false,
    }));
  const rawAdaptive = (typeof parsed.adaptiveState === 'object' && parsed.adaptiveState !== null
    ? parsed.adaptiveState
    : {}) as Record<string, unknown>;
  const recentScores = Array.isArray(rawAdaptive.recentScores)
    ? rawAdaptive.recentScores.slice(-6).map((s) => sanitizeBestScore(s))
    : [];
  const adaptiveLabel =
    rawAdaptive.label === 'Supportive' || rawAdaptive.label === 'Challenging' ? rawAdaptive.label : 'Balanced';
  const rawDsb = (typeof parsed.dailySeedBest === 'object' && parsed.dailySeedBest !== null
    ? parsed.dailySeedBest
    : {}) as Record<string, unknown>;

  const inventory = sanitizeInventory(parsed.inventory);
  const newYearUnlocked =
    parsed.newYearUnlocked === true || inventory.worlds.includes(NEW_YEAR_WORLD_ID);
  const newYearUnlockedAt =
    typeof parsed.newYearUnlockedAt === 'string' && parsed.newYearUnlockedAt.trim()
      ? parsed.newYearUnlockedAt.slice(0, 40)
      : null;

  if (newYearUnlocked) {
    inventory.worlds = Array.from(new Set([...inventory.worlds, NEW_YEAR_WORLD_ID]));
    inventory.designs = Array.from(new Set([...inventory.designs, NEW_YEAR_KITE_ASSETS.designId]));
    inventory.colors = Array.from(new Set([...inventory.colors, ...NEW_YEAR_KITE_ASSETS.colors]));
    inventory.patterns = Array.from(new Set([...inventory.patterns, NEW_YEAR_KITE_ASSETS.patternId]));
    inventory.borders = Array.from(new Set([...inventory.borders, NEW_YEAR_KITE_ASSETS.borderId]));
    inventory.tails = Array.from(new Set([...inventory.tails, NEW_YEAR_KITE_ASSETS.tailId]));
  }

  return {
    version: 2,
    coins: sanitizeBestScore(parsed.coins),
    bestScore,
    stats,
    prefs: sanitizePreferences(parsed.prefs, fallbackReducedMotion),
    inventory,
    achievementsClaimed: Array.isArray(parsed.achievementsClaimed)
      ? Array.from(new Set(parsed.achievementsClaimed.filter((v): v is string => typeof v === 'string')))
      : [],
    collectionRewardsClaimed: Array.isArray(parsed.collectionRewardsClaimed)
      ? Array.from(new Set(parsed.collectionRewardsClaimed.filter((v): v is string => typeof v === 'string')))
      : [],
    dailyReward: sanitizeDailyReward(parsed.dailyReward),
    missions: sanitizeMissionProgress(parsed.missions),
    leaderboard: sanitizeLeaderboard(parsed.leaderboard),
    matchHistory: sanitizeMatchHistory(parsed.matchHistory),
    ghosts: sanitizeGhosts(parsed.ghosts),
    developerMode: false,
    kiteUpgrades,
    xp,
    level: computeLevelFromXp(xp),
    prestige: sanitizeBestScore(parsed.prestige),
    seasonId: currentSeason,
    seasonXp: sameSeason ? sanitizeBestScore(parsed.seasonXp) : 0,
    seasonTiersClaimed: sameSeason && Array.isArray(parsed.seasonTiersClaimed)
      ? Array.from(new Set(parsed.seasonTiersClaimed.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))))
      : [],
    blueprints: sanitizeBestScore(parsed.blueprints),
    craftedItems: Array.isArray(parsed.craftedItems)
      ? Array.from(new Set(parsed.craftedItems.filter((v): v is string => typeof v === 'string')))
      : [],
    secretsDiscovered: Array.isArray(parsed.secretsDiscovered)
      ? Array.from(new Set(parsed.secretsDiscovered.filter((v): v is string => typeof v === 'string')))
      : [],
    rewardHistory,
    weeklyKey: currentWeek,
    weeklyProgress,
    weeklyClaimed: sameWeek && Array.isArray(parsed.weeklyClaimed)
      ? Array.from(new Set(parsed.weeklyClaimed.filter((v): v is string => typeof v === 'string')))
      : [],
    dailySeedBest: {
      seed: typeof rawDsb.seed === 'string' ? rawDsb.seed.slice(0, 20) : '',
      score: sanitizeBestScore(rawDsb.score),
    },
    customChallenges,
    activeCustomChallengeId: typeof parsed.activeCustomChallengeId === 'string' ? parsed.activeCustomChallengeId.slice(0, 32) : null,
    adaptiveState: {
      recentScores,
      recentAvg: clampNum(rawAdaptive.recentAvg, 0, 9999, 0),
      difficultyDelta: clampNum(rawAdaptive.difficultyDelta, -0.14, 0.12, 0),
      label: adaptiveLabel,
      rivalSkillBias: clampNum(rawAdaptive.rivalSkillBias, 0.7, 1.25, 0.95),
    },
    saveRecovered: false,
    newYearUnlocked,
    newYearUnlockedAt,
    lastSavedAt:
      typeof parsed.lastSavedAt === 'string' && parsed.lastSavedAt.trim()
        ? parsed.lastSavedAt.slice(0, 40)
        : null,
  };
}

function parseV2Profile(rawJson: string, fallbackReducedMotion: boolean): ProfileData {
  const parsed = JSON.parse(rawJson) as unknown;
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Invalid profile object.');
  }
  return parseV2ProfileObject(parsed as Record<string, unknown>, fallbackReducedMotion);
}

export function loadProfile(): StorageResult<ProfileData> {
  const fallbackReducedMotion = getSystemReducedMotion();
  const base = createDefaultProfile(fallbackReducedMotion);
  if (!isLocalStorageAvailable()) return { value: base, available: false };

  try {
    const rawV2 = window.localStorage.getItem(GAME_CONFIG.STORAGE_PROFILE_KEY);
    if (rawV2) {
      try {
        return { value: parseV2Profile(rawV2, fallbackReducedMotion), available: true };
      } catch {
        // Automatic save recovery from backup key if main save is corrupted
        const backupRaw = window.localStorage.getItem(GAME_CONFIG.STORAGE_BACKUP_KEY);
        if (backupRaw) {
          try {
            const recovered = parseV2Profile(backupRaw, fallbackReducedMotion);
            recovered.saveRecovered = true;
            saveProfile(recovered);
            return { value: recovered, available: true };
          } catch {}
        }
        return { value: { ...base, saveRecovered: true }, available: true };
      }
    }

    const legacyBest = sanitizeBestScore(window.localStorage.getItem(GAME_CONFIG.STORAGE_BEST_KEY));
    const legacyPrefsRaw = window.localStorage.getItem(GAME_CONFIG.STORAGE_PREFS_KEY);
    const legacyStatsRaw = window.localStorage.getItem(STATS_STORAGE_KEY);
    const prefs = legacyPrefsRaw ? sanitizePreferences(JSON.parse(legacyPrefsRaw), fallbackReducedMotion) : base.prefs;
    const stats = legacyStatsRaw ? sanitizeLifetimeStats(JSON.parse(legacyStatsRaw)) : base.stats;
    stats.bestScoreEver = Math.max(stats.bestScoreEver, legacyBest);
    if (legacyBest > 0) stats.bestByMode.classic = Math.max(stats.bestByMode.classic ?? 0, legacyBest);

    const migrated: ProfileData = { ...base, bestScore: legacyBest, stats, prefs };
    saveProfile(migrated);
    return { value: migrated, available: true };
  } catch {
    return { value: base, available: true };
  }
}

export function saveProfile(profile: ProfileData): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    profile.lastSavedAt = new Date().toISOString();
    const serialized = JSON.stringify(profile);
    window.localStorage.setItem(GAME_CONFIG.STORAGE_PROFILE_KEY, serialized);
    window.localStorage.setItem(GAME_CONFIG.STORAGE_BACKUP_KEY, serialized);
    window.localStorage.setItem(GAME_CONFIG.STORAGE_BEST_KEY, String(sanitizeBestScore(profile.bestScore)));
    window.localStorage.setItem(
      GAME_CONFIG.STORAGE_PREFS_KEY,
      JSON.stringify({
        muted: Boolean(profile.prefs.muted),
        reducedMotion: Boolean(profile.prefs.reducedMotion),
        skyMode: isValidSkyMode(profile.prefs.skyMode) ? profile.prefs.skyMode : 'day',
        glowColorId: isValidGlowColorId(profile.prefs.glowColorId) ? profile.prefs.glowColorId : 'amber',
      }),
    );
    window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(profile.stats));
    return true;
  } catch {
    return false;
  }
}

export function serializeProfileBackup(profile: ProfileData): string {
  const safeCopy: ProfileData = {
    ...profile,
    developerMode: false,
    lastSavedAt: new Date().toISOString(),
  };
  return JSON.stringify(safeCopy, null, 2);
}

export function parseImportedProfile(
  raw: string,
  fallbackReducedMotion = getSystemReducedMotion(),
): ProfileData {
  if (raw.length > MAX_SAVE_IMPORT_BYTES) {
    throw new Error('Save file is too large (max 512 KB).');
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error('Save file is empty.');
  }
  const parsed = JSON.parse(trimmed) as unknown;
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    Array.isArray(parsed) ||
    (parsed as Record<string, unknown>).version !== 2
  ) {
    throw new Error('Not a valid Gust & Glide save file.');
  }
  return parseV2ProfileObject(parsed as Record<string, unknown>, fallbackReducedMotion);
}

export function clearAllProgress(): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    window.localStorage.removeItem(GAME_CONFIG.STORAGE_PROFILE_KEY);
    window.localStorage.removeItem(GAME_CONFIG.STORAGE_BACKUP_KEY);
    window.localStorage.removeItem(GAME_CONFIG.STORAGE_BEST_KEY);
    window.localStorage.removeItem(GAME_CONFIG.STORAGE_PREFS_KEY);
    window.localStorage.removeItem(STATS_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function loadBestScore(): StorageResult<number> {
  const p = loadProfile();
  return { value: p.value.bestScore, available: p.available };
}
export function saveBestScore(score: number): boolean {
  const p = loadProfile();
  p.value.bestScore = Math.max(p.value.bestScore, sanitizeBestScore(score));
  return saveProfile(p.value);
}
export function loadLifetimeStats(): StorageResult<LifetimeStats> {
  const p = loadProfile();
  return { value: p.value.stats, available: p.available };
}
export function saveLifetimeStats(stats: LifetimeStats): boolean {
  const p = loadProfile();
  p.value.stats = sanitizeLifetimeStats(stats);
  return saveProfile(p.value);
}
export function loadPreferences(): StorageResult<Preferences> {
  const p = loadProfile();
  return { value: p.value.prefs, available: p.available };
}
export function savePreferences(prefs: Preferences): boolean {
  const p = loadProfile();
  p.value.prefs = sanitizePreferences(prefs, getSystemReducedMotion());
  return saveProfile(p.value);
}
