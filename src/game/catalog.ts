import type {
  FestivalEventId,
  GameModeId,
  KiteBorderId,
  KiteDesignId,
  KitePatternId,
  KiteRarity,
  KiteTailId,
  LifetimeStats,
  ParticleTrailId,
  PowerUpType,
  SkyMode,
  TailLengthId,
  WeatherType,
  WorldId,
} from './types.ts';

export interface GameModeDef {
  id: GameModeId;
  name: string;
  tagline: string;
  rules: string;
  category: 'core' | 'extra';
  speedMul: number;
  gapBonus: number;
  coinMul: number;
  cycloneMul: number;
  allowSoftBounce: boolean;
  allowPowerUps: boolean;
  timeLimitS: number | null;
  accent: string;
}

export const GAME_MODES: readonly GameModeDef[] = [
  // ---- 7 Preserved Core Modes ----
  {
    id: 'classic',
    name: 'Classic',
    tagline: 'Endless flight with rising wind & gates',
    rules: 'Pass through sky-gates, ride or dodge cyclones, and beat your best score.',
    category: 'core',
    speedMul: 1,
    gapBonus: 0,
    coinMul: 1,
    cycloneMul: 1,
    allowSoftBounce: false,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#E05236',
  },
  {
    id: 'time_attack',
    name: 'Time Attack',
    tagline: '60-second sprint for peak score',
    rules: 'Score as many gates as you can in 60 seconds. Clips cost 5s instead of ending the run.',
    category: 'core',
    speedMul: 1.12,
    gapBonus: 8,
    coinMul: 1.25,
    cycloneMul: 0.9,
    allowSoftBounce: true,
    allowPowerUps: true,
    timeLimitS: 60,
    accent: '#D99B38',
  },
  {
    id: 'challenge',
    name: 'Challenge',
    tagline: 'Storm milestones & moving gates',
    rules: 'Hit stage goals with swirling storm cyclones and moving gates to earn bonus coin chests.',
    category: 'core',
    speedMul: 1.06,
    gapBonus: -4,
    coinMul: 1.5,
    cycloneMul: 1.35,
    allowSoftBounce: false,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#2F7A78',
  },
  {
    id: 'hardcore',
    name: 'Hardcore',
    tagline: 'Faster gusts, narrow gates, 2× coins',
    rules: 'High-speed gates from the start, active phasing & moving obstacles, and intense cyclones.',
    category: 'core',
    speedMul: 1.26,
    gapBonus: -20,
    coinMul: 2,
    cycloneMul: 1.5,
    allowSoftBounce: false,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#B53720',
  },
  {
    id: 'zen',
    name: 'Zen',
    tagline: 'Calm skies with gentle wind flow',
    rules: 'No game over. Wide openings, relaxed pacing, and gentle bounces whenever you brush a gate.',
    category: 'core',
    speedMul: 0.78,
    gapBonus: 44,
    coinMul: 0.6,
    cycloneMul: 0.35,
    allowSoftBounce: true,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#4FA392',
  },
  {
    id: 'survival',
    name: 'Survival',
    tagline: 'Relentless speed — outlast the storm',
    rules: 'Difficulty climbs continuously with your flight time. Outlast rising winds.',
    category: 'core',
    speedMul: 1.02,
    gapBonus: -6,
    coinMul: 1.35,
    cycloneMul: 1.3,
    allowSoftBounce: false,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#5961B5',
  },
  {
    id: 'practice',
    name: 'Practice',
    tagline: 'Forgiving training flight & center guide',
    rules: 'Guide lines show the ideal flight center, and clipping gently bounces you back.',
    category: 'core',
    speedMul: 0.86,
    gapBonus: 26,
    coinMul: 0.4,
    cycloneMul: 0.5,
    allowSoftBounce: true,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#4D96C9',
  },
  // ---- 10 New Phase 3 Modes ----
  {
    id: 'endless_wind',
    name: 'Endless Wind',
    tagline: 'Nonstop gusts & shifting air currents',
    rules: 'Ride sudden updrafts, boost currents, and swinging tail winds for extra style coins.',
    category: 'extra',
    speedMul: 1.08,
    gapBonus: 6,
    coinMul: 1.4,
    cycloneMul: 1.25,
    allowSoftBounce: false,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#32A8A8',
  },
  {
    id: 'extreme_cyclone',
    name: 'Extreme Cyclone',
    tagline: 'Storm-heavy gauntlets from gate 1',
    rules: 'Oversized storm & extreme cyclones spawn early with double survival coin bonuses.',
    category: 'extra',
    speedMul: 1.14,
    gapBonus: -4,
    coinMul: 1.8,
    cycloneMul: 2.0,
    allowSoftBounce: false,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#7E4FD6',
  },
  {
    id: 'weather_survival',
    name: 'Weather Survival',
    tagline: 'Rapid storms, rain, fog, snow & meteors',
    rules: 'Weather shifts every 12 seconds. Keep steady focus as skies transform around you.',
    category: 'extra',
    speedMul: 1.04,
    gapBonus: 2,
    coinMul: 1.45,
    cycloneMul: 1.2,
    allowSoftBounce: false,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#3B6DA8',
  },
  {
    id: 'festival',
    name: 'Festival Mode',
    tagline: 'Uttarayan rooftops, confetti & bonus coins',
    rules: 'Celebrate kite festivals with vibrant banners, golden coin showers, and festive scoring.',
    category: 'extra',
    speedMul: 0.98,
    gapBonus: 14,
    coinMul: 1.85,
    cycloneMul: 0.85,
    allowSoftBounce: false,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#F0712B',
  },
  {
    id: 'coin_rush',
    name: 'Coin Rush',
    tagline: '90s golden rain & floating chests',
    rules: 'Frequent golden coin rains and treasure chests for maximum treasury gains.',
    category: 'extra',
    speedMul: 1.06,
    gapBonus: 12,
    coinMul: 2.5,
    cycloneMul: 0.7,
    allowSoftBounce: true,
    allowPowerUps: true,
    timeLimitS: 90,
    accent: '#E0A43B',
  },
  {
    id: 'no_powerup',
    name: 'Pure Kite',
    tagline: 'No power-ups — pure pilot skill',
    rules: 'No shields, magnets, or boosts. Pure control earns +50% coin rewards.',
    category: 'extra',
    speedMul: 1.05,
    gapBonus: 0,
    coinMul: 1.5,
    cycloneMul: 1.05,
    allowSoftBounce: false,
    allowPowerUps: false,
    timeLimitS: null,
    accent: '#4A6579',
  },
  {
    id: 'one_life',
    name: 'One-Life',
    tagline: 'Zero margin, no soft bounces, 2.2× coins',
    rules: 'No shields, tight gates, crisp gusts. How far can a single fearless launch carry you?',
    category: 'extra',
    speedMul: 1.18,
    gapBonus: -14,
    coinMul: 2.2,
    cycloneMul: 1.4,
    allowSoftBounce: false,
    allowPowerUps: false,
    timeLimitS: null,
    accent: '#8F1D2C',
  },
  {
    id: 'random_env',
    name: 'World Hopper',
    tagline: 'Cycles skies & weather every 15s',
    rules: 'Your kite drifts through changing skies and weather across the journey.',
    category: 'extra',
    speedMul: 1.04,
    gapBonus: 6,
    coinMul: 1.4,
    cycloneMul: 1.1,
    allowSoftBounce: false,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#C45BA8',
  },
  {
    id: 'mystery',
    name: 'Mystery Wind',
    tagline: 'Surprise events, boxes & shifting gates',
    rules: 'Mystery boxes, secret lotuses, bonus score gates, and phasing pillars await.',
    category: 'extra',
    speedMul: 1.05,
    gapBonus: 2,
    coinMul: 1.6,
    cycloneMul: 1.15,
    allowSoftBounce: false,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#6B4CE6',
  },
  {
    id: 'boss_rush',
    name: 'Boss Rush',
    tagline: 'Back-to-back Tempest Guardian encounters',
    rules: 'Face sky-titan gusts starting at score 4. Survive each encounter for +25 coins.',
    category: 'extra',
    speedMul: 1.1,
    gapBonus: 4,
    coinMul: 1.75,
    cycloneMul: 1.25,
    allowSoftBounce: false,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#A8261B',
  },
  // ---- 7 New Phase 4 Modes (deduplicated against Phase 3 modes) ----
  {
    id: 'daily_seed',
    name: 'Daily Seed',
    tagline: 'Same seeded sky-gates for everyone today',
    rules: 'Deterministic daily seed reproduces identical gates, winds, and events for fair comparison.',
    category: 'extra',
    speedMul: 1.04,
    gapBonus: 4,
    coinMul: 1.5,
    cycloneMul: 1.0,
    allowSoftBounce: false,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#2D8A9E',
  },
  {
    id: 'ultimate_endless',
    name: 'Ultimate Endless',
    tagline: 'All Phase 4 systems active at once',
    rules: 'Pressure zones, weather shifts, portals, blueprints, and rising cyclones in one grand run.',
    category: 'extra',
    speedMul: 1.06,
    gapBonus: 2,
    coinMul: 1.65,
    cycloneMul: 1.25,
    allowSoftBounce: false,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#C9477A',
  },
  {
    id: 'time_distortion',
    name: 'Time Distortion',
    tagline: 'Alternating slow-mo & brisk wind pulses',
    rules: 'Sky time ebbs and surges rhythmically every 8 seconds. Adapt your flap timing.',
    category: 'extra',
    speedMul: 1.1,
    gapBonus: 6,
    coinMul: 1.55,
    cycloneMul: 1.05,
    allowSoftBounce: false,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#7A59D9',
  },
  {
    id: 'env_puzzle',
    name: 'Current Puzzle',
    tagline: 'Navigate updrafts, downdrafts & jetstreams',
    rules: 'Layered air-pressure zones test reading wind vectors and picking the optimal altitude.',
    category: 'extra',
    speedMul: 0.98,
    gapBonus: 10,
    coinMul: 1.5,
    cycloneMul: 0.95,
    allowSoftBounce: false,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#2F9E8F',
  },
  {
    id: 'treasure_hunt',
    name: 'Treasure Hunt',
    tagline: 'Blueprints, chests, portals & secret glyphs',
    rules: 'Elevated rare spawn rate for blueprints, treasure chests, secret glyphs, and sky portals.',
    category: 'extra',
    speedMul: 1.0,
    gapBonus: 12,
    coinMul: 1.9,
    cycloneMul: 0.85,
    allowSoftBounce: true,
    allowPowerUps: true,
    timeLimitS: 75,
    accent: '#D99B38',
  },
  {
    id: 'master_pilot',
    name: 'Master Pilot',
    tagline: 'High-speed precision gates, 2.4× coins',
    rules: 'For seasoned pilots: brisk wind, narrow gates, giant cyclones, and elite XP rewards.',
    category: 'extra',
    speedMul: 1.28,
    gapBonus: -18,
    coinMul: 2.4,
    cycloneMul: 1.65,
    allowSoftBounce: false,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#183247',
  },
  {
    id: 'custom_challenge',
    name: 'Custom Trial',
    tagline: 'Fly a player-created seeded challenge',
    rules: 'Uses your active custom challenge parameters from the Workshop Lab.',
    category: 'extra',
    speedMul: 1.0,
    gapBonus: 0,
    coinMul: 1.25,
    cycloneMul: 1.0,
    allowSoftBounce: false,
    allowPowerUps: true,
    timeLimitS: null,
    accent: '#E07B24',
  },
];

export function getGameModeDef(id: GameModeId): GameModeDef {
  return GAME_MODES.find((m) => m.id === id) ?? GAME_MODES[0];
}

export function isValidGameModeId(raw: unknown): raw is GameModeId {
  return GAME_MODES.some((m) => m.id === raw);
}

export interface WorldDef {
  id: WorldId;
  name: string;
  description: string;
  cost: number;
  unlockHint: string;
  unlockCheck: (stats: LifetimeStats) => boolean;
  swatchTop: string;
  swatchMid: string;
  swatchBottom: string;
  gateBody: string;
  gateBodyLight: string;
  gateBodyShadow: string;
  gateCap: string;
  gateCapDark: string;
  gateCapLight: string;
  groundTop: string;
  groundLight: string;
  groundBody: string;
  groundDark: string;
  accent: string;
  ambienceMood: 'breeze' | 'sky' | 'ocean' | 'jungle' | 'volcanic' | 'space' | 'festival' | 'snow' | 'neon';
}

export const WORLDS: readonly WorldDef[] = [
  {
    id: 'sanctuary',
    name: 'Canyon Sanctuary',
    description: 'Home of Day, Dust & Night skies with stone sky-gates and windmills.',
    cost: 0,
    unlockHint: 'Default world',
    unlockCheck: () => true,
    swatchTop: '#4D96C9', swatchMid: '#8EC5E8', swatchBottom: '#F4E4C8',
    gateBody: '#D4C6AA', gateBodyLight: '#E8DEC8', gateBodyShadow: '#B5A384',
    gateCap: '#3E8D8A', gateCapDark: '#265E5D', gateCapLight: '#76B9B4',
    groundTop: '#6A9D5E', groundLight: '#88BA74', groundBody: '#C7B089', groundDark: '#9E8560',
    accent: '#E05236', ambienceMood: 'breeze',
  },
  {
    id: 'uttarayan',
    name: 'Uttarayan Rooftops',
    description: 'Vibrant Indian kite festival terraces, marigold banners, and celebratory lanterns.',
    cost: 0,
    unlockHint: 'Festival world (free!)',
    unlockCheck: () => true,
    swatchTop: '#247BA0', swatchMid: '#F49D37', swatchBottom: '#FFE599',
    gateBody: '#F2E0C4', gateBodyLight: '#FFF5E4', gateBodyShadow: '#CFAF82',
    gateCap: '#E05236', gateCapDark: '#A82E18', gateCapLight: '#F99474',
    groundTop: '#D97B30', groundLight: '#F2B84B', groundBody: '#A84B31', groundDark: '#6B2A1A',
    accent: '#F2B84B', ambienceMood: 'festival',
  },
  {
    id: 'christmas',
    name: 'Winter Wonderland',
    description: 'Starry twilight village with candy-cane gates, Santa’s sleigh, warm cabins & snowfall.',
    cost: 0,
    unlockHint: 'Holiday world (free!)',
    unlockCheck: () => true,
    swatchTop: '#0E1F3A', swatchMid: '#1C3D5A', swatchBottom: '#4A6B8A',
    gateBody: '#FFF6EE', gateBodyLight: '#FFFFFF', gateBodyShadow: '#E5D5C8',
    gateCap: '#1E6F4A', gateCapDark: '#12462E', gateCapLight: '#3C9E6F',
    groundTop: '#F0F7FC', groundLight: '#FFFFFF', groundBody: '#1D3B3A', groundDark: '#0F2223',
    accent: '#C82B2B', ambienceMood: 'snow',
  },
  {
    id: 'new_year',
    name: 'Midnight Gala 2027',
    description: 'Limited-time New Year skyline with bursting fireworks, golden gates & midnight confetti.',
    cost: 0,
    unlockHint: 'Unlock 31-12-2026 to 03-01-2027 (keep forever!)',
    unlockCheck: () => false,
    swatchTop: '#0B1026', swatchMid: '#1A1E46', swatchBottom: '#E8B86D',
    gateBody: '#1D2242', gateBodyLight: '#363E6E', gateBodyShadow: '#0F132A',
    gateCap: '#D4A237', gateCapDark: '#8C6413', gateCapLight: '#FFE599',
    groundTop: '#D4A237', groundLight: '#FFE599', groundBody: '#181E3B', groundDark: '#0B0F21',
    accent: '#F5C84C', ambienceMood: 'festival',
  },
  {
    id: 'sky',
    name: 'Sky Islands',
    description: 'Sun-bleached cloud spires and floating stone archipelagos.',
    cost: 120,
    unlockHint: '120 coins or score 12',
    unlockCheck: (s) => s.bestScoreEver >= 12,
    swatchTop: '#2E7CC8', swatchMid: '#7DD0F5', swatchBottom: '#EBF8FF',
    gateBody: '#E8F1F8', gateBodyLight: '#FFFFFF', gateBodyShadow: '#C2D5E6',
    gateCap: '#4E9BD8', gateCapDark: '#2A6394', gateCapLight: '#9BD2FA',
    groundTop: '#F0F6FC', groundLight: '#FFFFFF', groundBody: '#BBD1E3', groundDark: '#8FAAC2',
    accent: '#2E7CC8', ambienceMood: 'sky',
  },
  {
    id: 'mountain',
    name: 'Highland Peaks',
    description: 'Crisp alpine ridges, misty pine silhouettes, and soaring wind drafts.',
    cost: 150,
    unlockHint: '150 coins or 40 gates',
    unlockCheck: (s) => s.totalGates >= 40,
    swatchTop: '#3E6B89', swatchMid: '#7FA5BA', swatchBottom: '#DCE9E3',
    gateBody: '#C4CCD1', gateBodyLight: '#E6ECEF', gateBodyShadow: '#93A0A8',
    gateCap: '#3A6B5C', gateCapDark: '#224238', gateCapLight: '#73A694',
    groundTop: '#4A7C59', groundLight: '#74A882', groundBody: '#7D746D', groundDark: '#524B45',
    accent: '#4A7C59', ambienceMood: 'breeze',
  },
  {
    id: 'desert',
    name: 'Saffron Dunes',
    description: 'Rolling golden dunes, sandstone arches, and shimmering mirage horizons.',
    cost: 170,
    unlockHint: '170 coins or 60 coins collected',
    unlockCheck: (s) => s.totalCoinsCollected >= 60,
    swatchTop: '#C96F32', swatchMid: '#E6A756', swatchBottom: '#FCE4B3',
    gateBody: '#E3C396', gateBodyLight: '#F7E1BE', gateBodyShadow: '#BC9362',
    gateCap: '#A84E2D', gateCapDark: '#6E2E17', gateCapLight: '#DE855B',
    groundTop: '#E5B267', groundLight: '#F7D294', groundBody: '#BA7F43', groundDark: '#875526',
    accent: '#E09236', ambienceMood: 'breeze',
  },
  {
    id: 'underwater',
    name: 'Sunken Reef',
    description: 'Bioluminescent currents, rising bubbles, and carved coral columns.',
    cost: 200,
    unlockHint: '200 coins or score 20',
    unlockCheck: (s) => s.bestScoreEver >= 20,
    swatchTop: '#0E4F6E', swatchMid: '#1C84A1', swatchBottom: '#42C0BF',
    gateBody: '#3C7A82', gateBodyLight: '#5FA6AE', gateBodyShadow: '#235259',
    gateCap: '#E07A5F', gateCapDark: '#A84E37', gateCapLight: '#F4A993',
    groundTop: '#C9B382', groundLight: '#E3CFA2', groundBody: '#8A7853', groundDark: '#5E5137',
    accent: '#42C0BF', ambienceMood: 'ocean',
  },
  {
    id: 'city',
    name: 'Skyline Harbor',
    description: 'Sunset rooftops, glass towers, and warm golden bridge spans.',
    cost: 220,
    unlockHint: '220 coins or 8 flights',
    unlockCheck: (s) => s.totalRuns >= 8,
    swatchTop: '#2E436E', swatchMid: '#7D6A94', swatchBottom: '#F0A87A',
    gateBody: '#9EA8B8', gateBodyLight: '#CCD4E0', gateBodyShadow: '#6C7687',
    gateCap: '#3E5673', gateCapDark: '#23344A', gateCapLight: '#7D99BA',
    groundTop: '#566173', groundLight: '#8793A8', groundBody: '#353C4A', groundDark: '#20252E',
    accent: '#F0A87A', ambienceMood: 'sky',
  },
  {
    id: 'golden_sunset',
    name: 'Golden Sunset',
    description: 'Amber clouds, glowing horizons, and silken evening breezes.',
    cost: 240,
    unlockHint: '240 coins or score 18',
    unlockCheck: (s) => s.bestScoreEver >= 18,
    swatchTop: '#5E3A6E', swatchMid: '#C9645B', swatchBottom: '#F7BE6D',
    gateBody: '#EBD3BA', gateBodyLight: '#FFF0DE', gateBodyShadow: '#C29D78',
    gateCap: '#B84B59', gateCapDark: '#752935', gateCapLight: '#EB8B97',
    groundTop: '#8C4A3E', groundLight: '#D47F57', groundBody: '#5E2E2B', groundDark: '#3A1A1A',
    accent: '#F7BE6D', ambienceMood: 'festival',
  },
  {
    id: 'snow_mountain',
    name: 'Frost Summit',
    description: 'Snow-capped peaks, falling flakes, and crystalline glacier gates.',
    cost: 260,
    unlockHint: '260 coins or 100 gates',
    unlockCheck: (s) => s.totalGates >= 100,
    swatchTop: '#355B7D', swatchMid: '#8FBCD4', swatchBottom: '#EAF6FC',
    gateBody: '#DCECF5', gateBodyLight: '#FFFFFF', gateBodyShadow: '#A6C4D4',
    gateCap: '#4A89B0', gateCapDark: '#285573', gateCapLight: '#91C8EB',
    groundTop: '#F0F7FC', groundLight: '#FFFFFF', groundBody: '#9EB8CC', groundDark: '#6A8396',
    accent: '#7AC9F5', ambienceMood: 'snow',
  },
  {
    id: 'jungle',
    name: 'Emerald Canopy',
    description: 'Misty tropical vines, mossy ruins, and golden forest shafts.',
    cost: 280,
    unlockHint: '280 coins or 120 gates',
    unlockCheck: (s) => s.totalGates >= 120,
    swatchTop: '#1F5C44', swatchMid: '#4A8E62', swatchBottom: '#C9D68A',
    gateBody: '#6E7D60', gateBodyLight: '#92A37F', gateBodyShadow: '#4A573F',
    gateCap: '#3E8E4A', gateCapDark: '#23592C', gateCapLight: '#76C77E',
    groundTop: '#3C7838', groundLight: '#5BA354', groundBody: '#6B4F37', groundDark: '#473322',
    accent: '#68B85C', ambienceMood: 'jungle',
  },
  {
    id: 'cloud_kingdom',
    name: 'Cloud Kingdom',
    description: 'Pastel fantasy spires floating above an endless sea of cotton clouds.',
    cost: 320,
    unlockHint: '320 coins or 150 coins collected',
    unlockCheck: (s) => s.totalCoinsCollected >= 150,
    swatchTop: '#6A75CC', swatchMid: '#BFA6E8', swatchBottom: '#FFE6EE',
    gateBody: '#F8EFFC', gateBodyLight: '#FFFFFF', gateBodyShadow: '#D7C4E6',
    gateCap: '#E087B8', gateCapDark: '#9E4B79', gateCapLight: '#FFC2E3',
    groundTop: '#FFF4FA', groundLight: '#FFFFFF', groundBody: '#D5C3E8', groundDark: '#A893BD',
    accent: '#E087B8', ambienceMood: 'sky',
  },
  {
    id: 'magical_forest',
    name: 'Lantern Grove',
    description: 'Twilight enchanted trees, glowing spores, and firefly trails.',
    cost: 340,
    unlockHint: '340 coins or 10 power-ups',
    unlockCheck: (s) => s.powerUpsUsed >= 10,
    swatchTop: '#14293D', swatchMid: '#265957', swatchBottom: '#65A38E',
    gateBody: '#526B64', gateBodyLight: '#799990', gateBodyShadow: '#334742',
    gateCap: '#5CD6B1', gateCapDark: '#2B8068', gateCapLight: '#B0FFE7',
    groundTop: '#2E6655', groundLight: '#5AD1A8', groundBody: '#2B3B35', groundDark: '#1A2622',
    accent: '#5CD6B1', ambienceMood: 'jungle',
  },
  {
    id: 'volcanic',
    name: 'Obsidian Caldera',
    description: 'Warm ember glow, basalt spires, and rising ash updrafts.',
    cost: 360,
    unlockHint: '360 coins or 5 cyclones',
    unlockCheck: (s) => s.cyclonesSurvived >= 5,
    swatchTop: '#2B1624', swatchMid: '#752B25', swatchBottom: '#E07B34',
    gateBody: '#4B444A', gateBodyLight: '#6B6169', gateBodyShadow: '#2E282D',
    gateCap: '#D4572A', gateCapDark: '#8E2D12', gateCapLight: '#F79A52',
    groundTop: '#3B2C2C', groundLight: '#E86A2C', groundBody: '#261B1B', groundDark: '#160E0E',
    accent: '#F0712B', ambienceMood: 'volcanic',
  },
  {
    id: 'neon_city',
    name: 'Neon Metropolis',
    description: 'Cyber skyline towers, electric rain haze, and luminous sky-gates.',
    cost: 420,
    unlockHint: '420 coins or score 28',
    unlockCheck: (s) => s.bestScoreEver >= 28,
    swatchTop: '#0E0B29', swatchMid: '#27195C', swatchBottom: '#6E267A',
    gateBody: '#39335E', gateBodyLight: '#594F91', gateBodyShadow: '#221E3D',
    gateCap: '#FF4FD8', gateCapDark: '#991E7F', gateCapLight: '#FF9CEB',
    groundTop: '#1A1638', groundLight: '#40E0FF', groundBody: '#120F26', groundDark: '#0A0817',
    accent: '#40E0FF', ambienceMood: 'neon',
  },
  {
    id: 'northern_lights',
    name: 'Aurora Borealis',
    description: 'Shifting emerald and violet ribbons dancing above Arctic ridges.',
    cost: 460,
    unlockHint: '460 coins or 8 cyclones',
    unlockCheck: (s) => s.cyclonesSurvived >= 8,
    swatchTop: '#09182E', swatchMid: '#12404E', swatchBottom: '#2A7A68',
    gateBody: '#4F6D7A', gateBodyLight: '#82A6B5', gateBodyShadow: '#30454F',
    gateCap: '#59F0B8', gateCapDark: '#1F8A64', gateCapLight: '#C2FFE8',
    groundTop: '#C9E6F2', groundLight: '#FFFFFF', groundBody: '#456173', groundDark: '#263845',
    accent: '#59F0B8', ambienceMood: 'snow',
  },
  {
    id: 'space',
    name: 'Astral Orbit',
    description: 'Deep starfield, ringed planets, and sleek orbital gates.',
    cost: 500,
    unlockHint: '500 coins or score 35',
    unlockCheck: (s) => s.bestScoreEver >= 35,
    swatchTop: '#0B1028', swatchMid: '#1F2156', swatchBottom: '#4C3678',
    gateBody: '#6C7394', gateBodyLight: '#9FA8CC', gateBodyShadow: '#444A66',
    gateCap: '#64E3DF', gateCapDark: '#2E8E91', gateCapLight: '#B8FFF9',
    groundTop: '#3B4263', groundLight: '#7D8AC2', groundBody: '#22273D', groundDark: '#141726',
    accent: '#64E3DF', ambienceMood: 'space',
  },
];

export function getWorldDef(id: WorldId): WorldDef {
  return WORLDS.find((w) => w.id === id) ?? WORLDS[0];
}

export function isValidWorldId(raw: unknown): raw is WorldId {
  return WORLDS.some((w) => w.id === raw);
}

export const FESTIVAL_EVENTS: readonly {
  id: FestivalEventId;
  name: string;
  tagline: string;
  accent: string;
  bannerColors: readonly string[];
}[] = [
  {
    id: 'none',
    name: 'Standard',
    tagline: 'Normal seasonal sky ambiance',
    accent: '#4A6579',
    bannerColors: [],
  },
  {
    id: 'makar_sankranti',
    name: 'Makar Sankranti',
    tagline: 'Golden marigold banners & festive skies',
    accent: '#E07B24',
    bannerColors: ['#FF9933', '#FFD94D', '#E05236', '#2F7A78'],
  },
  {
    id: 'uttarayan',
    name: 'Uttarayan',
    tagline: 'Vibrant rooftop string lights & kite confetti',
    accent: '#D9438A',
    bannerColors: ['#FF4F9A', '#FFD94D', '#40D2DA', '#7D5CFF'],
  },
  {
    id: 'independence_day',
    name: 'Independence Day',
    tagline: 'Saffron, white & green sky festoons',
    accent: '#138808',
    bannerColors: ['#FF9933', '#FFFFFF', '#138808'],
  },
  {
    id: 'christmas',
    name: 'Christmas',
    tagline: 'Candy-cane gates, Santa sleigh sky, pine garlands & snowfall',
    accent: '#C82B2B',
    bannerColors: ['#D63232', '#1F7A4C', '#FFD94D', '#FFFFFF'],
  },
  {
    id: 'new_year',
    name: 'New Year 2027',
    tagline: 'Bursting midnight fireworks, gold skyline & sparkler confetti',
    accent: '#D4A237',
    bannerColors: ['#FFD94D', '#1A1E46', '#FF6BA8', '#7CE8FF'],
  },
];

export const WEATHER_META: Record<WeatherType, { label: string; windMul: number; visibility: string }> = {
  clear: { label: 'Clear', windMul: 0, visibility: 'High' },
  breeze: { label: 'Gentle Breeze', windMul: -0.15, visibility: 'High' },
  strong_wind: { label: 'Strong Wind', windMul: 0.45, visibility: 'High' },
  rain: { label: 'Rain', windMul: 0.2, visibility: 'Good' },
  thunderstorm: { label: 'Thunderstorm', windMul: 0.55, visibility: 'Fair' },
  fog: { label: 'Fog', windMul: 0.05, visibility: 'Misty' },
  snow: { label: 'Snow', windMul: 0.12, visibility: 'Good' },
  rainbow: { label: 'Rainbow', windMul: -0.08, visibility: 'High' },
  meteor_shower: { label: 'Meteor Shower', windMul: 0, visibility: 'High' },
};

export interface KiteDesignDef {
  id: KiteDesignId;
  name: string;
  description: string;
  cost: number;
  rarity: KiteRarity;
  handlingLabel: string;
  liftMul: number; // tiny authentic kite-feel difference (never pay-to-win)
  secretHint?: string;
}

export const RARITY_META: Record<KiteRarity, { label: string; color: string; bg: string }> = {
  common: { label: 'Common', color: '#4A6579', bg: '#E9EEF2' },
  rare: { label: 'Rare', color: '#215E9E', bg: '#E0F0FF' },
  epic: { label: 'Epic', color: '#6E35B8', bg: '#F0E6FF' },
  legendary: { label: 'Legendary', color: '#A36A0B', bg: '#FFF2CC' },
  festival: { label: 'Festival', color: '#C4451E', bg: '#FFE8DC' },
  secret: { label: 'Secret', color: '#176E6A', bg: '#DCFAF7' },
};

export const KITE_DESIGNS: readonly KiteDesignDef[] = [
  { id: 'classic', name: 'Classic Diamond', description: 'Balanced traditional paper kite.', cost: 0, rarity: 'common', handlingLabel: 'Balanced', liftMul: 1 },
  { id: 'patang', name: 'Patang Fighter', description: 'Authentic Makar Sankranti diamond kite.', cost: 0, rarity: 'festival', handlingLabel: 'Agile', liftMul: 1.02 },
  { id: 'delta', name: 'Delta Glider', description: 'Swept-wing high-speed sport kite.', cost: 110, rarity: 'rare', handlingLabel: 'Gliding', liftMul: 1.01 },
  { id: 'hex', name: 'Hex Lantern', description: 'Six-sided festival lantern kite.', cost: 160, rarity: 'rare', handlingLabel: 'Steady', liftMul: 0.99 },
  { id: 'tukkal', name: 'Royal Tukkal', description: 'Traditional wide Indian festival kite.', cost: 190, rarity: 'festival', handlingLabel: 'Buoyant', liftMul: 1.01 },
  { id: 'tricolor', name: 'Tiranga Kite', description: 'Saffron, white & green festive craft.', cost: 150, rarity: 'festival', handlingLabel: 'Crisp', liftMul: 1.0 },
  { id: 'box', name: 'Aero Box', description: 'Cellular architectural stunt kite.', cost: 240, rarity: 'epic', handlingLabel: 'Crisp', liftMul: 1.0 },
  { id: 'star', name: 'Starburst', description: 'Sharp ceremonial eight-point kite.', cost: 320, rarity: 'epic', handlingLabel: 'Nimble', liftMul: 1.02 },
  { id: 'royal', name: 'Celestial Crest', description: 'Layered diamond crest festival kite.', cost: 480, rarity: 'legendary', handlingLabel: 'Graceful', liftMul: 1.01 },
  { id: 'phoenix_paper', name: 'Origami Solar', description: 'Geometric folded paper sun kite (no bird).', cost: 540, rarity: 'legendary', handlingLabel: 'Swift', liftMul: 1.02 },
  { id: 'prism_secret', name: 'Astral Prism', description: 'Hidden crystal-faceted kite craft.', cost: 650, rarity: 'secret', handlingLabel: 'Ethereal', liftMul: 1.01, secretHint: 'Find 3 secret lotuses or unlock in shop' },
  { id: 'holly_star', name: 'Holly Star', description: 'Festive eight-point Christmas star kite crafted for snowy nights.', cost: 0, rarity: 'festival', handlingLabel: 'Festive', liftMul: 1.01 },
  { id: 'firework_star', name: 'Starburst 2027', description: 'Limited New Year 2027 starburst kite — yours forever once unlocked.', cost: 0, rarity: 'festival', handlingLabel: 'Radiant', liftMul: 1.02, secretHint: 'Unlock during 31-12-2026 to 03-01-2027' },
];

export interface ShopItemDef<T extends string> {
  id: T;
  name: string;
  description: string;
  cost: number;
}

export const KITE_BODY_COLORS: readonly { id: string; name: string; hex: string; dark: string; light: string; cost: number }[] = [
  { id: '#E05236', name: 'Vermilion', hex: '#E05236', dark: '#B53720', light: '#F57A5E', cost: 0 },
  { id: '#2F7A78', name: 'Verdigris', hex: '#2F7A78', dark: '#1D5250', light: '#5EABA8', cost: 45 },
  { id: '#D99B38', name: 'Saffron', hex: '#D99B38', dark: '#A36E19', light: '#F3C770', cost: 45 },
  { id: '#3A79C8', name: 'Cobalt', hex: '#3A79C8', dark: '#21508F', light: '#74ACEE', cost: 60 },
  { id: '#8D52C7', name: 'Iris', hex: '#8D52C7', dark: '#613094', light: '#BD8EF0', cost: 65 },
  { id: '#E05A94', name: 'Lotus', hex: '#E05A94', dark: '#A83266', light: '#F793BF', cost: 70 },
  { id: '#279B68', name: 'Jade Leaf', hex: '#279B68', dark: '#186B46', light: '#5AD19D', cost: 75 },
  { id: '#1F3A52', name: 'Midnight', hex: '#1F3A52', dark: '#112233', light: '#4B7191', cost: 90 },
  { id: '#FF9933', name: 'Marigold', hex: '#FF9933', dark: '#C4680E', light: '#FFC98A', cost: 60 },
  { id: '#138808', name: 'Tiranga Green', hex: '#138808', dark: '#0B5404', light: '#4DC940', cost: 60 },
  { id: '#C82B2B', name: 'Holly Red', hex: '#C82B2B', dark: '#8E1B1B', light: '#EC5E5E', cost: 0 },
  { id: '#1E6F4A', name: 'Pine Green', hex: '#1E6F4A', dark: '#12462E', light: '#44A377', cost: 0 },
  { id: '#D4A237', name: 'Midnight Gold', hex: '#D4A237', dark: '#8F6814', light: '#FFE599', cost: 0 },
  { id: '#D96B8C', name: 'Champagne Rose', hex: '#D96B8C', dark: '#9B3E5A', light: '#F5A6BE', cost: 0 },
];

export const KITE_PATTERNS: readonly ShopItemDef<KitePatternId>[] = [
  { id: 'solid', name: 'Split Sail', description: 'Crisp ivory & color diagonal sail.', cost: 0 },
  { id: 'split', name: 'Quartered', description: 'Classic four-panel kite geometry.', cost: 50 },
  { id: 'stripes', name: 'Wind Stripes', description: 'Dynamic horizontal racing bands.', cost: 70 },
  { id: 'chevron', name: 'Chevron', description: 'Forward-pointing aerodynamic arrow.', cost: 85 },
  { id: 'stars', name: 'Starlight', description: 'Minimal constellation studs.', cost: 110 },
  { id: 'gradient', name: 'Silk Gradient', description: 'Smooth two-tone sunlit wash.', cost: 120 },
  { id: 'rainbow', name: 'Rainbow Prism', description: 'Joyful spectral kite bands.', cost: 160 },
  { id: 'metallic', name: 'Gilded Foil', description: 'Polished metallic kite sheen.', cost: 150 },
  { id: 'translucent', name: 'Glass Vellum', description: 'Delicate semi-translucent tissue sail.', cost: 140 },
  { id: 'mandala', name: 'Festival Mandala', description: 'Symmetric Indian festival emblem.', cost: 170 },
  { id: 'animated_wave', name: 'Living Wind', description: 'Softly pulsing breeze wave pattern.', cost: 200 },
  { id: 'procedural', name: 'Procedural Seed', description: 'Unique geometric pattern generated from your seed.', cost: 160 },
  { id: 'candy_stripe', name: 'Candy Cane', description: 'Crisp diagonal peppermint stripes for the holidays.', cost: 0 },
  { id: 'confetti_burst', name: 'Midnight Confetti', description: 'Sparkling gold, cyan & rose New Year confetti flecks.', cost: 0 },
];

export const KITE_BORDERS: readonly (ShopItemDef<KiteBorderId> & { stroke: string })[] = [
  { id: 'ink', name: 'Maritime Ink', description: 'Crisp dark illustrated frame.', cost: 0, stroke: '#183247' },
  { id: 'brass', name: 'Burnished Brass', description: 'Warm gold-trimmed edge.', cost: 60, stroke: '#C88D2A' },
  { id: 'ivory', name: 'Silk Ivory', description: 'Bright light-framed silhouette.', cost: 55, stroke: '#FFF9EC' },
  { id: 'teal', name: 'Sea Teal', description: 'Oceanic verdigris spar edge.', cost: 65, stroke: '#2A8D8A' },
  { id: 'crimson', name: 'Lacquer Red', description: 'Festival crimson border.', cost: 75, stroke: '#A8261B' },
  { id: 'neon_glow', name: 'Neon Edge', description: 'Electric luminous perimeter.', cost: 115, stroke: '#45E6FF' },
  { id: 'animated_rgb', name: 'Aurora Rim', description: 'Color-shifting festival glow border.', cost: 175, stroke: '#FF78AC' },
  { id: 'tinsel_gold', name: 'Tinsel Gold', description: 'Twinkling festive gold tinsel edge.', cost: 0, stroke: '#F2C14E' },
  { id: 'sparkler_rim', name: 'Sparkler Gold', description: 'Glowing champagne-gold New Year edge.', cost: 0, stroke: '#FFE082' },
];

export const KITE_TAILS: readonly ShopItemDef<KiteTailId>[] = [
  { id: 'twin', name: 'Twin Ribbons', description: 'Classic flowing dual silk streamers.', cost: 0 },
  { id: 'triple', name: 'Triple Ribbon', description: 'Three harmonious trailing streamers.', cost: 90 },
  { id: 'braid', name: 'Tassel Braid', description: 'Woven cord with rhythmic bow knots.', cost: 65 },
  { id: 'lantern', name: 'Paper Lanterns', description: 'Mini drifting diamond charms along the tail.', cost: 95 },
  { id: 'streamer', name: 'Grand Streamer', description: 'Wide bold festival pennant tail.', cost: 80 },
  { id: 'spark', name: 'Wind Sparks', description: 'Shimmering ribbon laced with drifting motes.', cost: 130 },
  { id: 'festival_tassel', name: 'Festival Fringes', description: 'Multicolor marigold & gold kite bows.', cost: 110 },
  { id: 'holly_bells', name: 'Holly & Bells', description: 'Evergreen holly leaves, crimson berries & tiny brass bells.', cost: 0 },
  { id: 'firework_spark', name: 'Firework Trail', description: 'Luminous midnight ribbon bursting with colorful sparks.', cost: 0 },
];

export const TAIL_LENGTHS: readonly { id: TailLengthId; label: string; factor: number }[] = [
  { id: 'short', label: 'Short', factor: 0.7 },
  { id: 'medium', label: 'Medium', factor: 1.0 },
  { id: 'long', label: 'Long', factor: 1.4 },
];

export const PARTICLE_TRAILS: readonly { id: ParticleTrailId; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'sparkles', label: 'Sparkles' },
  { id: 'stars', label: 'Stars' },
  { id: 'petals', label: 'Petals' },
  { id: 'confetti', label: 'Confetti' },
];

export const KITE_TAIL_COLORS: readonly { id: string; name: string; hex: string; alt: string }[] = [
  { id: '#E05236', name: 'Vermilion & Gold', hex: '#E05236', alt: '#F2B84B' },
  { id: '#2F7A78', name: 'Teal & Ivory', hex: '#2F7A78', alt: '#FCF6EA' },
  { id: '#3A79C8', name: 'Sky & Silver', hex: '#3A79C8', alt: '#DCEBFF' },
  { id: '#E05A94', name: 'Rose & Peach', hex: '#E05A94', alt: '#FFD1B8' },
  { id: '#8D52C7', name: 'Violet & Gold', hex: '#8D52C7', alt: '#F3C770' },
  { id: '#D99B38', name: 'Amber & Cream', hex: '#D99B38', alt: '#FFF5DA' },
  { id: '#FF9933', name: 'Festival Saffron', hex: '#FF9933', alt: '#138808' },
  { id: '#C82B2B', name: 'Holly & Gold', hex: '#C82B2B', alt: '#F2C14E' },
  { id: '#D4A237', name: 'Midnight Gold', hex: '#D4A237', alt: '#7CE8FF' },
];

export const AI_RIVALS: readonly { name: string; designId: KiteDesignId; bodyColor: string }[] = [
  { name: 'Vayu', designId: 'patang', bodyColor: '#2F7A78' },
  { name: 'Meera', designId: 'hex', bodyColor: '#E05A94' },
  { name: 'Arjun', designId: 'delta', bodyColor: '#3A79C8' },
  { name: 'Tara', designId: 'star', bodyColor: '#D99B38' },
  { name: 'Kabir', designId: 'tukkal', bodyColor: '#8D52C7' },
];

export function resolveBodyColor(hex: string) {
  return KITE_BODY_COLORS.find((c) => c.hex === hex) ?? KITE_BODY_COLORS[0];
}

export function resolveTailColors(hex: string) {
  return KITE_TAIL_COLORS.find((c) => c.hex === hex) ?? KITE_TAIL_COLORS[0];
}

export function resolveBorderColor(id: KiteBorderId): string {
  return KITE_BORDERS.find((b) => b.id === id)?.stroke ?? '#183247';
}

export function resolveKiteDesign(id: KiteDesignId): KiteDesignDef {
  return KITE_DESIGNS.find((d) => d.id === id) ?? KITE_DESIGNS[0];
}

export const POWER_UP_META: Record<
  PowerUpType,
  { label: string; shortLabel: string; color: string; bg: string; durationS: number }
> = {
  shield: { label: 'Wind Shield', shortLabel: 'Shield', color: '#45D3FF', bg: '#0F3E5C', durationS: 10 },
  wind_boost: { label: 'Wind Boost', shortLabel: 'Boost', color: '#FFB833', bg: '#5E380B', durationS: 4.5 },
  magnet: { label: 'Coin Magnet', shortLabel: 'Magnet', color: '#FF6B9E', bg: '#5E1A36', durationS: 8 },
  slow_mo: { label: 'Slow Breeze', shortLabel: 'Slow', color: '#A58DFF', bg: '#2C225E', durationS: 6.5 },
  double_coins: { label: 'Double Coins', shortLabel: '2× Coins', color: '#FFD94D', bg: '#574308', durationS: 10 },
};

export interface CollectionMilestone {
  id: string;
  label: string;
  target: number;
  rewardCoins: number;
}

export const COLLECTION_MILESTONES: readonly CollectionMilestone[] = [
  { id: 'col_3', label: '3 Kites Collected', target: 3, rewardCoins: 60 },
  { id: 'col_6', label: '6 Kites Collected', target: 6, rewardCoins: 140 },
  { id: 'col_9', label: '9 Kites Collected', target: 9, rewardCoins: 240 },
  { id: 'col_all', label: 'Complete Collection', target: KITE_DESIGNS.length, rewardCoins: 500 },
];

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
  target: number;
  getProgress: (stats: LifetimeStats, ownedDesignsCount: number, ownedWorldsCount: number) => number;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'first_flight', title: 'First Flight', description: 'Complete your very first kite flight.', rewardCoins: 25, target: 1, getProgress: (s) => s.totalRuns },
  { id: 'score_10', title: 'Wind Rider', description: 'Reach a score of 10 in any flight.', rewardCoins: 40, target: 10, getProgress: (s) => s.bestScoreEver },
  { id: 'score_25', title: 'Gale Master', description: 'Reach a score of 25 in any flight.', rewardCoins: 75, target: 25, getProgress: (s) => s.bestScoreEver },
  { id: 'score_50', title: 'Sky Legend', description: 'Reach a score of 50 in any flight.', rewardCoins: 150, target: 50, getProgress: (s) => s.bestScoreEver },
  { id: 'coins_100', title: 'Coin Collector', description: 'Gather 100 coins across your flights.', rewardCoins: 60, target: 100, getProgress: (s) => s.totalCoinsCollected },
  { id: 'games_10', title: 'Frequent Flyer', description: 'Complete 10 flights.', rewardCoins: 65, target: 10, getProgress: (s) => s.totalRuns },
  { id: 'cyclone_1', title: 'Eye of the Storm', description: 'Survive your first swirling cyclone.', rewardCoins: 50, target: 1, getProgress: (s) => s.cyclonesSurvived },
  { id: 'cyclone_10', title: 'Tempest Tamer', description: 'Survive 10 wind cyclones.', rewardCoins: 120, target: 10, getProgress: (s) => s.cyclonesSurvived },
  { id: 'power_5', title: 'Airborne Boost', description: 'Activate 5 power-ups in flight.', rewardCoins: 45, target: 5, getProgress: (s) => s.powerUpsUsed },
  { id: 'unlock_kite', title: 'Kite Artisan', description: 'Unlock 3 kite designs in the shop.', rewardCoins: 55, target: 3, getProgress: (_s, d) => d },
  { id: 'all_skies', title: 'Horizon Explorer', description: 'Fly in Day, Dust, and Night modes.', rewardCoins: 70, target: 3, getProgress: (s) => s.playedSkyModes.length },
  { id: 'unlock_world', title: 'World Traveler', description: 'Unlock 3 world environments.', rewardCoins: 90, target: 3, getProgress: (_s, _d, w) => w },
  { id: 'boss_1', title: 'Guardian Challenger', description: 'Outlast your first Tempest Boss.', rewardCoins: 80, target: 1, getProgress: (s) => s.bossesSurvived },
  { id: 'festival_3', title: 'Uttarayan Spirit', description: 'Complete 3 festival flights.', rewardCoins: 75, target: 3, getProgress: (s) => s.festivalFlights },
  { id: 'secret_1', title: 'Lotus Seeker', description: 'Collect a secret lotus in flight.', rewardCoins: 95, target: 1, getProgress: (s) => s.secretsFound },
  { id: 'rival_1', title: 'Rival Racer', description: 'Beat an AI rival kite.', rewardCoins: 70, target: 1, getProgress: (s) => s.rivalsBeaten },
];

export const DAILY_REWARD_DAYS: readonly { day: number; coins: number; label: string }[] = [
  { day: 1, coins: 25, label: 'Day 1' },
  { day: 2, coins: 40, label: 'Day 2' },
  { day: 3, coins: 60, label: 'Day 3' },
  { day: 4, coins: 80, label: 'Day 4' },
  { day: 5, coins: 110, label: 'Day 5' },
  { day: 6, coins: 145, label: 'Day 6' },
  { day: 7, coins: 220, label: 'Day 7' },
];

export interface MissionDef {
  id: string;
  title: string;
  target: number;
  rewardCoins: number;
  metric: 'coins' | 'gates' | 'games' | 'cyclones' | 'powerups' | 'night_games' | 'events' | 'festival';
}

export const DAILY_MISSION_POOL: readonly MissionDef[] = [
  { id: 'd_coins_25', title: 'Collect 25 coins today', target: 25, rewardCoins: 45, metric: 'coins' },
  { id: 'd_gates_20', title: 'Pass 20 sky-gates', target: 20, rewardCoins: 50, metric: 'gates' },
  { id: 'd_games_3', title: 'Complete 3 flights', target: 3, rewardCoins: 40, metric: 'games' },
  { id: 'd_night_1', title: 'Fly in Night mode', target: 1, rewardCoins: 35, metric: 'night_games' },
  { id: 'd_power_3', title: 'Use 3 power-ups', target: 3, rewardCoins: 45, metric: 'powerups' },
  { id: 'd_cyclone_2', title: 'Survive 2 cyclones', target: 2, rewardCoins: 60, metric: 'cyclones' },
  { id: 'd_events_2', title: 'Trigger 2 special sky events', target: 2, rewardCoins: 55, metric: 'events' },
];

export const FESTIVAL_MISSIONS: readonly (MissionDef & { check: (s: LifetimeStats) => number })[] = [
  { id: 'f_flights_1', title: 'Fly during Christmas, Uttarayan or Sankranti', target: 1, rewardCoins: 45, metric: 'festival', check: (s) => s.festivalFlights },
  { id: 'f_flights_5', title: 'Complete 5 Festival flights', target: 5, rewardCoins: 110, metric: 'festival', check: (s) => s.festivalFlights },
  { id: 'f_events_4', title: 'Collect 4 treasure chests or rings', target: 4, rewardCoins: 90, metric: 'events', check: (s) => s.eventsCollected },
  { id: 'f_rivals_2', title: 'Outscore 2 AI rival kites', target: 2, rewardCoins: 95, metric: 'games', check: (s) => s.rivalsBeaten },
];

export const GENERAL_QUESTS: readonly (MissionDef & { unlockCheck: (s: LifetimeStats, ownedDesigns: number) => number })[] = [
  { id: 'q_gates_100', title: 'Pass 100 lifetime gates', target: 100, rewardCoins: 100, metric: 'gates', unlockCheck: (s) => s.totalGates },
  { id: 'q_coins_250', title: 'Collect 250 lifetime coins', target: 250, rewardCoins: 120, metric: 'coins', unlockCheck: (s) => s.totalCoinsCollected },
  { id: 'q_power_15', title: 'Use 15 power-ups', target: 15, rewardCoins: 95, metric: 'powerups', unlockCheck: (s) => s.powerUpsUsed },
  { id: 'q_cyclone_8', title: 'Survive 8 cyclones', target: 8, rewardCoins: 115, metric: 'cyclones', unlockCheck: (s) => s.cyclonesSurvived },
  { id: 'q_kites_4', title: 'Own 4 kite designs', target: 4, rewardCoins: 130, metric: 'games', unlockCheck: (_s, owned) => owned },
  { id: 'q_boss_2', title: 'Outlast 2 Tempest Bosses', target: 2, rewardCoins: 160, metric: 'events', unlockCheck: (s) => s.bossesSurvived },
];

export function getTodayKey(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyMissionsForDate(dateKey: string): MissionDef[] {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const start = hash % DAILY_MISSION_POOL.length;
  const picked: MissionDef[] = [];
  for (let i = 0; i < 4; i += 1) {
    picked.push(DAILY_MISSION_POOL[(start + i) % DAILY_MISSION_POOL.length]);
  }
  return picked;
}

export function isValidSkyModeOption(raw: unknown): raw is SkyMode {
  return raw === 'day' || raw === 'dust' || raw === 'night';
}
