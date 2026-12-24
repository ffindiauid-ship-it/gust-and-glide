import { getWorldDef } from './catalog.ts';
import type {
  KiteGlowColor,
  KiteGlowColorId,
  SkyMode,
  WeatherType,
  WindRank,
  WorldId,
} from './types.ts';

export interface AtmospherePalette {
  label: string;
  worldId: WorldId;
  isNight: boolean;
  isDust: boolean;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  skyFloor: string;
  sunCore: string;
  sunGlow: [number, number, number];
  cloudFarAlpha: number;
  cloudMid: string;
  ridgeFar: string;
  ridgeMid: string;
  starOpacity: number;
  lanternGlow: number;
  sunbeamAlpha: number;
  moteColor: string;
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface AtmosphereKeyframe {
  score: number;
  label: string;
  skyTop: RGB;
  skyMid: RGB;
  skyHorizon: RGB;
  skyFloor: RGB;
  sunCore: RGB;
  sunGlow: [number, number, number];
  cloudFarAlpha: number;
  cloudMid: RGB;
  ridgeFar: RGB;
  ridgeMid: RGB;
  starOpacity: number;
  lanternGlow: number;
  sunbeamAlpha: number;
}

const NIGHT_PALETTE: AtmospherePalette = {
  label: 'Night',
  worldId: 'sanctuary',
  isNight: true,
  isDust: false,
  skyTop: 'rgb(13, 22, 48)',
  skyMid: 'rgb(24, 42, 78)',
  skyHorizon: 'rgb(46, 70, 110)',
  skyFloor: 'rgb(30, 48, 82)',
  sunCore: 'rgb(240, 245, 255)',
  sunGlow: [188, 212, 255],
  cloudFarAlpha: 0.14,
  cloudMid: 'rgb(64, 86, 128)',
  ridgeFar: 'rgb(28, 43, 76)',
  ridgeMid: 'rgb(20, 32, 60)',
  starOpacity: 1,
  lanternGlow: 1,
  sunbeamAlpha: 0.08,
  moteColor: '#DCE8FF',
};

const DUST_PALETTE: AtmospherePalette = {
  label: 'Dust',
  worldId: 'sanctuary',
  isNight: false,
  isDust: true,
  skyTop: 'rgb(184, 124, 74)',
  skyMid: 'rgb(219, 166, 108)',
  skyHorizon: 'rgb(242, 210, 160)',
  skyFloor: 'rgb(206, 152, 98)',
  sunCore: 'rgb(255, 236, 192)',
  sunGlow: [248, 196, 126],
  cloudFarAlpha: 0.44,
  cloudMid: 'rgb(232, 194, 146)',
  ridgeFar: 'rgb(168, 118, 80)',
  ridgeMid: 'rgb(138, 92, 62)',
  starOpacity: 0,
  lanternGlow: 0.18,
  sunbeamAlpha: 0.18,
  moteColor: '#F5DFBA',
};

const WORLD_PALETTES: Partial<Record<WorldId, AtmospherePalette>> = {
  uttarayan: {
    label: 'Uttarayan',
    worldId: 'uttarayan',
    isNight: false,
    isDust: false,
    skyTop: 'rgb(36, 123, 160)',
    skyMid: 'rgb(244, 157, 55)',
    skyHorizon: 'rgb(255, 229, 153)',
    skyFloor: 'rgb(238, 188, 112)',
    sunCore: 'rgb(255, 248, 210)',
    sunGlow: [255, 212, 120],
    cloudFarAlpha: 0.46,
    cloudMid: 'rgb(255, 242, 218)',
    ridgeFar: 'rgb(184, 116, 86)',
    ridgeMid: 'rgb(142, 74, 58)',
    starOpacity: 0.08,
    lanternGlow: 0.72,
    sunbeamAlpha: 0.18,
    moteColor: '#FFE8A3',
  },
  sky: {
    label: 'Sky Islands',
    worldId: 'sky',
    isNight: false,
    isDust: false,
    skyTop: 'rgb(46, 124, 200)',
    skyMid: 'rgb(125, 208, 245)',
    skyHorizon: 'rgb(235, 248, 255)',
    skyFloor: 'rgb(206, 231, 247)',
    sunCore: 'rgb(255, 253, 240)',
    sunGlow: [255, 248, 218],
    cloudFarAlpha: 0.72,
    cloudMid: 'rgb(255, 255, 255)',
    ridgeFar: 'rgb(138, 188, 224)',
    ridgeMid: 'rgb(104, 158, 198)',
    starOpacity: 0,
    lanternGlow: 0,
    sunbeamAlpha: 0.2,
    moteColor: '#FFFFFF',
  },
  mountain: {
    label: 'Highland Peaks',
    worldId: 'mountain',
    isNight: false,
    isDust: false,
    skyTop: 'rgb(62, 107, 137)',
    skyMid: 'rgb(127, 165, 186)',
    skyHorizon: 'rgb(220, 233, 227)',
    skyFloor: 'rgb(174, 194, 188)',
    sunCore: 'rgb(255, 250, 232)',
    sunGlow: [240, 244, 228],
    cloudFarAlpha: 0.56,
    cloudMid: 'rgb(245, 250, 248)',
    ridgeFar: 'rgb(88, 118, 134)',
    ridgeMid: 'rgb(60, 88, 98)',
    starOpacity: 0,
    lanternGlow: 0.1,
    sunbeamAlpha: 0.14,
    moteColor: '#F4FAF8',
  },
  desert: {
    label: 'Saffron Dunes',
    worldId: 'desert',
    isNight: false,
    isDust: true,
    skyTop: 'rgb(201, 111, 50)',
    skyMid: 'rgb(230, 167, 86)',
    skyHorizon: 'rgb(252, 228, 179)',
    skyFloor: 'rgb(218, 168, 102)',
    sunCore: 'rgb(255, 244, 204)',
    sunGlow: [255, 210, 132],
    cloudFarAlpha: 0.36,
    cloudMid: 'rgb(250, 222, 176)',
    ridgeFar: 'rgb(196, 134, 78)',
    ridgeMid: 'rgb(164, 104, 54)',
    starOpacity: 0,
    lanternGlow: 0.15,
    sunbeamAlpha: 0.18,
    moteColor: '#FBE6C2',
  },
  underwater: {
    label: 'Sunken Reef',
    worldId: 'underwater',
    isNight: true,
    isDust: false,
    skyTop: 'rgb(14, 79, 110)',
    skyMid: 'rgb(28, 132, 161)',
    skyHorizon: 'rgb(66, 192, 191)',
    skyFloor: 'rgb(24, 96, 114)',
    sunCore: 'rgb(198, 255, 250)',
    sunGlow: [120, 235, 238],
    cloudFarAlpha: 0.18,
    cloudMid: 'rgb(46, 146, 162)',
    ridgeFar: 'rgb(19, 86, 108)',
    ridgeMid: 'rgb(14, 64, 84)',
    starOpacity: 0.25,
    lanternGlow: 0.85,
    sunbeamAlpha: 0.22,
    moteColor: '#C4FAFF',
  },
  city: {
    label: 'Skyline Harbor',
    worldId: 'city',
    isNight: false,
    isDust: false,
    skyTop: 'rgb(46, 67, 110)',
    skyMid: 'rgb(125, 106, 148)',
    skyHorizon: 'rgb(240, 168, 122)',
    skyFloor: 'rgb(148, 102, 108)',
    sunCore: 'rgb(255, 232, 190)',
    sunGlow: [255, 186, 132],
    cloudFarAlpha: 0.34,
    cloudMid: 'rgb(228, 196, 190)',
    ridgeFar: 'rgb(56, 68, 96)',
    ridgeMid: 'rgb(38, 46, 68)',
    starOpacity: 0.35,
    lanternGlow: 0.8,
    sunbeamAlpha: 0.14,
    moteColor: '#FFE0B8',
  },
  golden_sunset: {
    label: 'Golden Sunset',
    worldId: 'golden_sunset',
    isNight: false,
    isDust: false,
    skyTop: 'rgb(94, 58, 110)',
    skyMid: 'rgb(201, 100, 91)',
    skyHorizon: 'rgb(247, 190, 109)',
    skyFloor: 'rgb(212, 138, 86)',
    sunCore: 'rgb(255, 238, 182)',
    sunGlow: [255, 196, 112],
    cloudFarAlpha: 0.42,
    cloudMid: 'rgb(255, 212, 168)',
    ridgeFar: 'rgb(128, 72, 86)',
    ridgeMid: 'rgb(92, 46, 60)',
    starOpacity: 0.25,
    lanternGlow: 0.65,
    sunbeamAlpha: 0.22,
    moteColor: '#FFE8B0',
  },
  snow_mountain: {
    label: 'Frost Summit',
    worldId: 'snow_mountain',
    isNight: false,
    isDust: false,
    skyTop: 'rgb(53, 91, 125)',
    skyMid: 'rgb(143, 188, 212)',
    skyHorizon: 'rgb(234, 246, 252)',
    skyFloor: 'rgb(198, 224, 238)',
    sunCore: 'rgb(255, 255, 255)',
    sunGlow: [224, 244, 255],
    cloudFarAlpha: 0.64,
    cloudMid: 'rgb(245, 252, 255)',
    ridgeFar: 'rgb(128, 162, 186)',
    ridgeMid: 'rgb(92, 126, 152)',
    starOpacity: 0,
    lanternGlow: 0.12,
    sunbeamAlpha: 0.15,
    moteColor: '#FFFFFF',
  },
  christmas: {
    label: 'Winter Wonderland',
    worldId: 'christmas',
    isNight: true,
    isDust: false,
    skyTop: 'rgb(14, 31, 58)',
    skyMid: 'rgb(28, 61, 90)',
    skyHorizon: 'rgb(74, 107, 138)',
    skyFloor: 'rgb(186, 212, 232)',
    sunCore: 'rgb(255, 250, 232)',
    sunGlow: [255, 236, 186],
    cloudFarAlpha: 0.28,
    cloudMid: 'rgb(218, 232, 246)',
    ridgeFar: 'rgb(26, 56, 78)',
    ridgeMid: 'rgb(18, 44, 48)',
    starOpacity: 0.96,
    lanternGlow: 1,
    sunbeamAlpha: 0.08,
    moteColor: '#FFF5E0',
  },
  new_year: {
    label: 'Midnight Gala 2027',
    worldId: 'new_year',
    isNight: true,
    isDust: false,
    skyTop: 'rgb(11, 16, 38)',
    skyMid: 'rgb(26, 30, 70)',
    skyHorizon: 'rgb(92, 59, 102)',
    skyFloor: 'rgb(232, 184, 109)',
    sunCore: 'rgb(255, 245, 200)',
    sunGlow: [255, 214, 112],
    cloudFarAlpha: 0.18,
    cloudMid: 'rgb(168, 152, 198)',
    ridgeFar: 'rgb(20, 24, 54)',
    ridgeMid: 'rgb(15, 19, 44)',
    starOpacity: 1,
    lanternGlow: 1,
    sunbeamAlpha: 0.12,
    moteColor: '#FFE599',
  },
  jungle: {
    label: 'Emerald Canopy',
    worldId: 'jungle',
    isNight: false,
    isDust: false,
    skyTop: 'rgb(31, 92, 68)',
    skyMid: 'rgb(74, 142, 98)',
    skyHorizon: 'rgb(201, 214, 138)',
    skyFloor: 'rgb(138, 168, 98)',
    sunCore: 'rgb(255, 248, 200)',
    sunGlow: [232, 240, 150],
    cloudFarAlpha: 0.34,
    cloudMid: 'rgb(172, 204, 154)',
    ridgeFar: 'rgb(46, 102, 72)',
    ridgeMid: 'rgb(32, 76, 52)',
    starOpacity: 0,
    lanternGlow: 0.35,
    sunbeamAlpha: 0.22,
    moteColor: '#E9F7B0',
  },
  cloud_kingdom: {
    label: 'Cloud Kingdom',
    worldId: 'cloud_kingdom',
    isNight: false,
    isDust: false,
    skyTop: 'rgb(106, 117, 204)',
    skyMid: 'rgb(191, 166, 232)',
    skyHorizon: 'rgb(255, 230, 238)',
    skyFloor: 'rgb(232, 212, 244)',
    sunCore: 'rgb(255, 248, 252)',
    sunGlow: [255, 224, 240],
    cloudFarAlpha: 0.72,
    cloudMid: 'rgb(255, 245, 252)',
    ridgeFar: 'rgb(178, 158, 218)',
    ridgeMid: 'rgb(148, 128, 194)',
    starOpacity: 0.16,
    lanternGlow: 0.25,
    sunbeamAlpha: 0.18,
    moteColor: '#FFF4FA',
  },
  magical_forest: {
    label: 'Lantern Grove',
    worldId: 'magical_forest',
    isNight: true,
    isDust: false,
    skyTop: 'rgb(20, 41, 61)',
    skyMid: 'rgb(38, 89, 87)',
    skyHorizon: 'rgb(101, 163, 142)',
    skyFloor: 'rgb(46, 94, 82)',
    sunCore: 'rgb(220, 255, 236)',
    sunGlow: [128, 238, 202],
    cloudFarAlpha: 0.24,
    cloudMid: 'rgb(88, 146, 134)',
    ridgeFar: 'rgb(28, 66, 62)',
    ridgeMid: 'rgb(18, 46, 44)',
    starOpacity: 0.72,
    lanternGlow: 0.95,
    sunbeamAlpha: 0.16,
    moteColor: '#9CFFE0',
  },
  volcanic: {
    label: 'Obsidian Caldera',
    worldId: 'volcanic',
    isNight: true,
    isDust: false,
    skyTop: 'rgb(43, 22, 36)',
    skyMid: 'rgb(117, 43, 37)',
    skyHorizon: 'rgb(224, 123, 52)',
    skyFloor: 'rgb(148, 56, 30)',
    sunCore: 'rgb(255, 204, 130)',
    sunGlow: [255, 130, 56],
    cloudFarAlpha: 0.24,
    cloudMid: 'rgb(112, 64, 58)',
    ridgeFar: 'rgb(64, 32, 38)',
    ridgeMid: 'rgb(42, 22, 28)',
    starOpacity: 0.3,
    lanternGlow: 1,
    sunbeamAlpha: 0.14,
    moteColor: '#FFBA6B',
  },
  neon_city: {
    label: 'Neon Metropolis',
    worldId: 'neon_city',
    isNight: true,
    isDust: false,
    skyTop: 'rgb(14, 11, 41)',
    skyMid: 'rgb(39, 25, 92)',
    skyHorizon: 'rgb(110, 38, 122)',
    skyFloor: 'rgb(36, 20, 74)',
    sunCore: 'rgb(255, 210, 248)',
    sunGlow: [255, 79, 216],
    cloudFarAlpha: 0.14,
    cloudMid: 'rgb(74, 48, 128)',
    ridgeFar: 'rgb(26, 20, 62)',
    ridgeMid: 'rgb(18, 12, 44)',
    starOpacity: 0.85,
    lanternGlow: 1,
    sunbeamAlpha: 0.08,
    moteColor: '#66E8FF',
  },
  northern_lights: {
    label: 'Aurora Borealis',
    worldId: 'northern_lights',
    isNight: true,
    isDust: false,
    skyTop: 'rgb(9, 24, 46)',
    skyMid: 'rgb(18, 64, 78)',
    skyHorizon: 'rgb(42, 122, 104)',
    skyFloor: 'rgb(24, 62, 68)',
    sunCore: 'rgb(220, 255, 242)',
    sunGlow: [89, 240, 184],
    cloudFarAlpha: 0.18,
    cloudMid: 'rgb(64, 128, 126)',
    ridgeFar: 'rgb(24, 52, 66)',
    ridgeMid: 'rgb(14, 34, 46)',
    starOpacity: 1,
    lanternGlow: 0.9,
    sunbeamAlpha: 0.1,
    moteColor: '#9CFFE2',
  },
  space: {
    label: 'Astral Orbit',
    worldId: 'space',
    isNight: true,
    isDust: false,
    skyTop: 'rgb(11, 16, 40)',
    skyMid: 'rgb(31, 33, 86)',
    skyHorizon: 'rgb(76, 54, 120)',
    skyFloor: 'rgb(30, 26, 64)',
    sunCore: 'rgb(226, 240, 255)',
    sunGlow: [148, 178, 255],
    cloudFarAlpha: 0.12,
    cloudMid: 'rgb(76, 62, 136)',
    ridgeFar: 'rgb(28, 30, 72)',
    ridgeMid: 'rgb(18, 20, 52)',
    starOpacity: 1,
    lanternGlow: 1,
    sunbeamAlpha: 0.1,
    moteColor: '#E0EAFF',
  },
};

export function isValidSkyMode(raw: unknown): raw is SkyMode {
  return raw === 'day' || raw === 'dust' || raw === 'night';
}

export const KITE_GLOW_COLORS: readonly KiteGlowColor[] = [
  { id: 'amber', label: 'Golden', core: '#FFE299', glow: '255, 190, 68', ribbon: '#FFC857' },
  { id: 'jade', label: 'Jade', core: '#A7F9DF', glow: '64, 224, 178', ribbon: '#52E0B6' },
  { id: 'neon_green', label: 'Neon Green', core: '#CCFF99', glow: '112, 255, 92', ribbon: '#7BFF66' },
  { id: 'cyan', label: 'Cyan', core: '#B5EAFF', glow: '78, 200, 255', ribbon: '#5CCBFF' },
  { id: 'electric_blue', label: 'Electric Blue', core: '#C4D9FF', glow: '64, 132, 255', ribbon: '#529BFF' },
  { id: 'rose', label: 'Pink', core: '#FFC0D8', glow: '255, 102, 160', ribbon: '#FF78AC' },
  { id: 'violet', label: 'Purple', core: '#DFCFFF', glow: '164, 122, 255', ribbon: '#B694FF' },
  { id: 'red', label: 'Red', core: '#FFC2BC', glow: '255, 78, 72', ribbon: '#FF6159' },
  { id: 'white', label: 'White', core: '#FFFFFF', glow: '230, 240, 255', ribbon: '#F2F7FF' },
  { id: 'aurora', label: 'Aurora', core: '#D8F6FF', glow: '110, 214, 255', ribbon: '#9BE8FF' },
  { id: 'rainbow', label: 'Rainbow', core: '#FFF2CC', glow: '255, 140, 90', ribbon: '#FF78AC', secondaryGlow: '64, 224, 255' },
  { id: 'sunset_dual', label: 'Sunset Dual', core: '#FFDDB0', glow: '255, 118, 66', ribbon: '#FF6A92', secondaryGlow: '255, 102, 160' },
  { id: 'cyber_dual', label: 'Cyber Dual', core: '#D6FAFF', glow: '64, 224, 255', ribbon: '#FF5CE1', secondaryGlow: '255, 79, 216' },
];

export function isValidGlowColorId(raw: unknown): raw is KiteGlowColorId {
  return KITE_GLOW_COLORS.some((c) => c.id === raw);
}

/**
 * Resolve concrete RGB glow, core, ribbon, and optional secondary glow for rendering.
 * Preserves existing single-hue colors and extends with Aurora, Rainbow & Dual gradients.
 */
export function resolveGlowColors(
  id: KiteGlowColorId,
  elapsedTime: number,
  reducedMotion: boolean,
  secondaryId?: KiteGlowColorId,
): { core: string; glowRgb: string; ribbon: string; secondaryRgb: string | null } {
  const safeId = isValidGlowColorId(id) ? id : 'amber';

  if (safeId === 'rainbow' || safeId === 'aurora') {
    const cycleStops: readonly [number, number, number][] =
      safeId === 'rainbow'
        ? [
            [255, 78, 72],
            [255, 184, 51],
            [112, 255, 92],
            [64, 210, 255],
            [164, 122, 255],
            [255, 102, 160],
          ]
        : [
            [255, 190, 68],
            [64, 224, 178],
            [64, 132, 255],
            [164, 122, 255],
            [255, 102, 160],
          ];
    const speed = reducedMotion ? 0 : safeId === 'rainbow' ? 0.95 : 0.42;
    const pos = (((elapsedTime * speed) % cycleStops.length) + cycleStops.length) % cycleStops.length;
    const i0 = Math.floor(pos) % cycleStops.length;
    const i1 = (i0 + 1) % cycleStops.length;
    const frac = pos - Math.floor(pos);
    const a = cycleStops[i0];
    const b = cycleStops[i1];
    const r = Math.round(a[0] + (b[0] - a[0]) * frac);
    const g = Math.round(a[1] + (b[1] - a[1]) * frac);
    const bl = Math.round(a[2] + (b[2] - a[2]) * frac);
    const opp = cycleStops[(i0 + 2) % cycleStops.length];
    return {
      core: `rgb(${Math.min(255, r + 90)}, ${Math.min(255, g + 90)}, ${Math.min(255, bl + 90)})`,
      glowRgb: `${r}, ${g}, ${bl}`,
      ribbon: `rgb(${r}, ${g}, ${bl})`,
      secondaryRgb: `${opp[0]}, ${opp[1]}, ${opp[2]}`,
    };
  }

  const match = KITE_GLOW_COLORS.find((c) => c.id === safeId) ?? KITE_GLOW_COLORS[0];
  let secondaryRgb: string | null = match.secondaryGlow ?? null;
  if (!secondaryRgb && secondaryId && secondaryId !== safeId) {
    const sec = KITE_GLOW_COLORS.find((c) => c.id === secondaryId);
    if (sec) secondaryRgb = sec.glow;
  }
  return { core: match.core, glowRgb: match.glow, ribbon: match.ribbon, secondaryRgb };
}

const KEYFRAMES: readonly AtmosphereKeyframe[] = [
  {
    score: 0, label: 'Morning',
    skyTop: { r: 74, g: 147, b: 201 }, skyMid: { r: 142, g: 197, b: 232 },
    skyHorizon: { r: 244, g: 228, b: 200 }, skyFloor: { r: 230, g: 208, b: 172 },
    sunCore: { r: 255, g: 248, b: 223 }, sunGlow: [255, 246, 214],
    cloudFarAlpha: 0.52, cloudMid: { r: 255, g: 253, b: 247 },
    ridgeFar: { r: 120, g: 163, b: 191 }, ridgeMid: { r: 96, g: 141, b: 166 },
    starOpacity: 0, lanternGlow: 0, sunbeamAlpha: 0.14,
  },
  {
    score: 12, label: 'Midday',
    skyTop: { r: 58, g: 138, b: 192 }, skyMid: { r: 126, g: 196, b: 224 },
    skyHorizon: { r: 237, g: 241, b: 222 }, skyFloor: { r: 214, g: 217, b: 186 },
    sunCore: { r: 255, g: 252, b: 235 }, sunGlow: [255, 251, 224],
    cloudFarAlpha: 0.58, cloudMid: { r: 255, g: 255, b: 250 },
    ridgeFar: { r: 109, g: 162, b: 184 }, ridgeMid: { r: 84, g: 137, b: 158 },
    starOpacity: 0, lanternGlow: 0, sunbeamAlpha: 0.16,
  },
  {
    score: 24, label: 'Golden Hour',
    skyTop: { r: 78, g: 106, b: 156 }, skyMid: { r: 204, g: 147, b: 138 },
    skyHorizon: { r: 249, g: 205, b: 142 }, skyFloor: { r: 231, g: 173, b: 112 },
    sunCore: { r: 255, g: 234, b: 179 }, sunGlow: [255, 206, 128],
    cloudFarAlpha: 0.44, cloudMid: { r: 255, g: 237, b: 212 },
    ridgeFar: { r: 128, g: 112, b: 138 }, ridgeMid: { r: 96, g: 88, b: 116 },
    starOpacity: 0.22, lanternGlow: 0.55, sunbeamAlpha: 0.2,
  },
  {
    score: 36, label: 'Twilight',
    skyTop: { r: 34, g: 58, b: 96 }, skyMid: { r: 76, g: 98, b: 142 },
    skyHorizon: { r: 214, g: 149, b: 128 }, skyFloor: { r: 172, g: 114, b: 98 },
    sunCore: { r: 255, g: 221, b: 168 }, sunGlow: [248, 179, 126],
    cloudFarAlpha: 0.26, cloudMid: { r: 216, g: 196, b: 198 },
    ridgeFar: { r: 64, g: 76, b: 110 }, ridgeMid: { r: 44, g: 56, b: 86 },
    starOpacity: 0.85, lanternGlow: 1, sunbeamAlpha: 0.08,
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(a: RGB, b: RGB, t: number): string {
  return `rgb(${Math.round(lerp(a.r, b.r, t))}, ${Math.round(lerp(a.g, b.g, t))}, ${Math.round(lerp(a.b, b.b, t))})`;
}

export function computeAtmosphere(
  score: number,
  skyMode: SkyMode = 'day',
  worldId: WorldId = 'sanctuary',
): AtmospherePalette {
  if (worldId !== 'sanctuary') {
    const custom = WORLD_PALETTES[worldId];
    if (custom) return custom;
    const def = getWorldDef(worldId);
    return {
      ...NIGHT_PALETTE,
      label: def.name,
      worldId,
      skyTop: def.swatchTop,
      skyMid: def.swatchMid,
      skyHorizon: def.swatchBottom,
      skyFloor: def.swatchBottom,
    };
  }

  if (skyMode === 'night') return NIGHT_PALETTE;
  if (skyMode === 'dust') return DUST_PALETTE;

  const safeScore = Math.max(0, Number.isFinite(score) ? score : 0);
  let from = KEYFRAMES[0];
  let to = KEYFRAMES[KEYFRAMES.length - 1];
  let t = 0;

  if (safeScore >= KEYFRAMES[KEYFRAMES.length - 1].score) {
    from = KEYFRAMES[KEYFRAMES.length - 1];
    to = from;
    t = 0;
  } else {
    for (let i = 0; i < KEYFRAMES.length - 1; i += 1) {
      const curr = KEYFRAMES[i];
      const next = KEYFRAMES[i + 1];
      if (safeScore >= curr.score && safeScore < next.score) {
        from = curr;
        to = next;
        const rawT = (safeScore - curr.score) / (next.score - curr.score);
        t = rawT * rawT * (3 - 2 * rawT);
        break;
      }
    }
  }

  return {
    label: t < 0.5 ? from.label : to.label,
    worldId: 'sanctuary',
    isNight: false,
    isDust: false,
    skyTop: lerpRgb(from.skyTop, to.skyTop, t),
    skyMid: lerpRgb(from.skyMid, to.skyMid, t),
    skyHorizon: lerpRgb(from.skyHorizon, to.skyHorizon, t),
    skyFloor: lerpRgb(from.skyFloor, to.skyFloor, t),
    sunCore: lerpRgb(from.sunCore, to.sunCore, t),
    sunGlow: [
      Math.round(lerp(from.sunGlow[0], to.sunGlow[0], t)),
      Math.round(lerp(from.sunGlow[1], to.sunGlow[1], t)),
      Math.round(lerp(from.sunGlow[2], to.sunGlow[2], t)),
    ],
    cloudFarAlpha: lerp(from.cloudFarAlpha, to.cloudFarAlpha, t),
    cloudMid: lerpRgb(from.cloudMid, to.cloudMid, t),
    ridgeFar: lerpRgb(from.ridgeFar, to.ridgeFar, t),
    ridgeMid: lerpRgb(from.ridgeMid, to.ridgeMid, t),
    starOpacity: lerp(from.starOpacity, to.starOpacity, t),
    lanternGlow: lerp(from.lanternGlow, to.lanternGlow, t),
    sunbeamAlpha: lerp(from.sunbeamAlpha, to.sunbeamAlpha, t),
    moteColor: lerp(from.lanternGlow, to.lanternGlow, t) > 0.5 ? '#FFE5A8' : '#FFFDF2',
  };
}

const WEATHER_POOL_DAY: readonly WeatherType[] = [
  'clear', 'breeze', 'rain', 'strong_wind', 'rainbow', 'fog', 'thunderstorm',
];
const WEATHER_POOL_NIGHT: readonly WeatherType[] = [
  'clear', 'breeze', 'meteor_shower', 'rain', 'fog', 'thunderstorm', 'snow',
];

export function pickNextWeather(
  current: WeatherType,
  isNight: boolean,
  worldId: WorldId,
  rng: () => number = Math.random,
): WeatherType {
  if (worldId === 'christmas') {
    return rng() < 0.78 ? 'snow' : 'clear';
  }
  if (worldId === 'snow_mountain' || worldId === 'northern_lights') {
    return rng() < 0.65 ? 'snow' : 'clear';
  }
  if (worldId === 'space') {
    return rng() < 0.7 ? 'meteor_shower' : 'clear';
  }
  if (worldId === 'underwater') {
    return 'clear';
  }
  const pool = isNight ? WEATHER_POOL_NIGHT : WEATHER_POOL_DAY;
  const candidates = pool.filter((w) => w !== current);
  return candidates[Math.floor(rng() * candidates.length)] ?? 'clear';
}

export const WIND_RANKS: readonly WindRank[] = [
  { id: 'novice', label: 'Paper Drift', minScore: 0, color: '#7D8E9C', accent: '#B8C4CE' },
  { id: 'breeze', label: 'Breeze', minScore: 5, color: '#2F7A78', accent: '#76B9B4' },
  { id: 'gale', label: 'Gale', minScore: 15, color: '#D99B38', accent: '#F3C770' },
  { id: 'tempest', label: 'Tempest', minScore: 30, color: '#E05236', accent: '#F59782' },
  { id: 'skyward', label: 'Skyward', minScore: 50, color: '#183247', accent: '#F3C770' },
];

export function computeWindRank(score: number): WindRank {
  const safeScore = Math.max(0, Number.isFinite(score) ? Math.floor(score) : 0);
  let matched = WIND_RANKS[0];
  for (let i = 0; i < WIND_RANKS.length; i += 1) {
    if (safeScore >= WIND_RANKS[i].minScore) matched = WIND_RANKS[i];
  }
  return matched;
}
