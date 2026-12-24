/**
 * Deterministic seeded PRNG utilities for reproducible Daily Seed challenges,
 * procedural sky/pattern generation, custom challenge codes, and replay consistency.
 */

export function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function createSeededRng(seed: number | string): () => number {
  let state = (typeof seed === 'string' ? hashSeed(seed) : seed >>> 0) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDailySeedString(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `DAY-${y}${m}${d}`;
}

export function getWeeklyKey(date: Date = new Date()): string {
  const tmp = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getSeasonInfo(date: Date = new Date()): {
  seasonId: string;
  name: string;
  accent: string;
  skyHint: string;
} {
  const month = date.getUTCMonth(); // 0..11
  if (month === 11 || month === 0 || month === 1) {
    return {
      seasonId: `${date.getUTCFullYear()}_winter`,
      name: 'Uttarayan Frost',
      accent: '#4A9EE0',
      skyHint: 'Crisp festival skies & drifting snowflakes',
    };
  }
  if (month >= 2 && month <= 4) {
    return {
      seasonId: `${date.getUTCFullYear()}_spring`,
      name: 'Blossom Breeze',
      accent: '#E06BA0',
      skyHint: 'Warm tailwinds & drifting blossom petals',
    };
  }
  if (month >= 5 && month <= 7) {
    return {
      seasonId: `${date.getUTCFullYear()}_summer`,
      name: 'Monsoon Tempest',
      accent: '#2F9E8F',
      skyHint: 'Dramatic storm fronts & electric updrafts',
    };
  }
  return {
    seasonId: `${date.getUTCFullYear()}_autumn`,
    name: 'Golden Harvest',
    accent: '#E08A2E',
    skyHint: 'Amber sunsets & steady cross-breezes',
  };
}

export function getSkyModeForLocalClock(date: Date = new Date()): 'day' | 'dust' | 'night' {
  const h = date.getHours();
  if (h >= 19 || h < 6) return 'night';
  if ((h >= 16 && h < 19) || (h >= 6 && h < 8)) return 'dust';
  return 'day';
}

export function generateProceduralPatternPalette(seed: number): {
  primary: string;
  secondary: string;
  accent: string;
  motif: 'rings' | 'diamonds' | 'rays' | 'waves' | 'petals';
  count: number;
} {
  const rng = createSeededRng(seed);
  const hues = [
    Math.floor(rng() * 360),
    0,
    0,
  ];
  hues[1] = (hues[0] + 120 + Math.floor(rng() * 60)) % 360;
  hues[2] = (hues[0] + 220 + Math.floor(rng() * 40)) % 360;
  const motifs: readonly ('rings' | 'diamonds' | 'rays' | 'waves' | 'petals')[] = [
    'rings',
    'diamonds',
    'rays',
    'waves',
    'petals',
  ];
  return {
    primary: `hsl(${hues[0]} 78% 58%)`,
    secondary: `hsl(${hues[1]} 74% 64%)`,
    accent: `hsl(${hues[2]} 85% 74%)`,
    motif: motifs[Math.floor(rng() * motifs.length)] ?? 'diamonds',
    count: 3 + Math.floor(rng() * 4),
  };
}
