export type GameState =
  | 'INITIALIZING'
  | 'READY'
  | 'PLAYING'
  | 'PAUSED'
  | 'GAME_OVER';

export type InputAction =
  | 'START'
  | 'FLAP'
  | 'ABILITY'
  | 'PAUSE'
  | 'RESUME'
  | 'RESTART'
  | 'MENU'
  | 'TOGGLE_MUTE'
  | 'REVIVE';

export type SkyMode = 'day' | 'dust' | 'night';

export type WorldId =
  | 'sanctuary'
  | 'sky'
  | 'underwater'
  | 'jungle'
  | 'volcanic'
  | 'space'
  | 'mountain'
  | 'city'
  | 'desert'
  | 'snow_mountain'
  | 'cloud_kingdom'
  | 'neon_city'
  | 'magical_forest'
  | 'golden_sunset'
  | 'northern_lights'
  | 'uttarayan'
  | 'christmas'
  | 'new_year';

export type GameModeId =
  | 'classic'
  | 'time_attack'
  | 'challenge'
  | 'hardcore'
  | 'zen'
  | 'survival'
  | 'practice'
  | 'endless_wind'
  | 'extreme_cyclone'
  | 'weather_survival'
  | 'festival'
  | 'coin_rush'
  | 'no_powerup'
  | 'one_life'
  | 'random_env'
  | 'mystery'
  | 'boss_rush'
  | 'daily_seed'
  | 'ultimate_endless'
  | 'time_distortion'
  | 'env_puzzle'
  | 'treasure_hunt'
  | 'master_pilot'
  | 'custom_challenge';

export type WeatherType =
  | 'clear'
  | 'breeze'
  | 'strong_wind'
  | 'rain'
  | 'thunderstorm'
  | 'fog'
  | 'snow'
  | 'rainbow'
  | 'meteor_shower';

export type FestivalEventId = 'none' | 'makar_sankranti' | 'uttarayan' | 'independence_day' | 'christmas' | 'new_year';

export type KiteRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'festival' | 'secret';

export type KiteGlowColorId =
  | 'amber'
  | 'jade'
  | 'cyan'
  | 'electric_blue'
  | 'neon_green'
  | 'rose'
  | 'violet'
  | 'red'
  | 'white'
  | 'aurora'
  | 'rainbow'
  | 'sunset_dual'
  | 'cyber_dual';

export type KiteGlowStyle = 'soft' | 'halo' | 'pulse' | 'dual' | 'gradient';

export type KiteDesignId =
  | 'classic'
  | 'delta'
  | 'hex'
  | 'box'
  | 'star'
  | 'royal'
  | 'patang'
  | 'tukkal'
  | 'tricolor'
  | 'phoenix_paper'
  | 'prism_secret'
  | 'holly_star'
  | 'firework_star';

export type KitePatternId =
  | 'solid'
  | 'split'
  | 'stripes'
  | 'chevron'
  | 'stars'
  | 'gradient'
  | 'rainbow'
  | 'metallic'
  | 'translucent'
  | 'mandala'
  | 'animated_wave'
  | 'procedural'
  | 'candy_stripe'
  | 'confetti_burst';

export type KiteBorderId =
  | 'ink'
  | 'brass'
  | 'ivory'
  | 'teal'
  | 'crimson'
  | 'neon_glow'
  | 'animated_rgb'
  | 'tinsel_gold'
  | 'sparkler_rim';

export type KiteTailId =
  | 'twin'
  | 'triple'
  | 'braid'
  | 'lantern'
  | 'streamer'
  | 'spark'
  | 'festival_tassel'
  | 'holly_bells'
  | 'firework_spark';

export type TailLengthId = 'short' | 'medium' | 'long';

export type ParticleTrailId = 'none' | 'sparkles' | 'stars' | 'petals' | 'confetti';

export type PowerUpType =
  | 'shield'
  | 'wind_boost'
  | 'magnet'
  | 'slow_mo'
  | 'double_coins';

export type ObstacleBehavior = 'static' | 'moving' | 'phasing' | 'rotating' | 'bonus';

export type CycloneVariant = 'standard' | 'wide' | 'gust' | 'storm' | 'extreme' | 'giant';

export type KiteAbilityId = 'dash' | 'wind_surf' | 'energy_bubble' | 'time_warp' | 'score_surge';
export type QualityMode = 'auto' | 'high' | 'medium' | 'low';
export type SoundProfile = 'balanced' | 'zen_soft' | 'arcade_crisp';
export type HudLayoutId = 'classic' | 'compact' | 'pro';

export type WindRankId = 'novice' | 'breeze' | 'gale' | 'tempest' | 'skyward';

export interface WindRank {
  id: WindRankId;
  label: string;
  minScore: number;
  color: string;
  accent: string;
}

export interface KiteGlowColor {
  id: KiteGlowColorId;
  label: string;
  core: string;
  glow: string;
  ribbon: string;
  secondaryGlow?: string;
}

export interface GlowPreferences {
  enabled: boolean;
  colorId: KiteGlowColorId;
  secondaryColorId: KiteGlowColorId;
  intensity: number; // 0.4 .. 1.4
  style: KiteGlowStyle;
  tailGlow: boolean;
  particles: boolean;
  starTrail: boolean;
  neonOutline: boolean;
  allowOutsideNight: boolean;
}

export interface KiteCustomization {
  designId: KiteDesignId;
  bodyColor: string;
  patternId: KitePatternId;
  borderId: KiteBorderId;
  tailId: KiteTailId;
  tailLength: TailLengthId;
  tailColor: string;
  particleTrail: ParticleTrailId;
  kiteName: string;
  favoriteDesignId: KiteDesignId | null;
  patternSeed: number;
}

export interface AudioSettings {
  muted: boolean;
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  musicEnabled: boolean;
  sfxEnabled: boolean;
  ambienceEnabled: boolean;
  soundProfile: SoundProfile;
}

export interface HudPreferences {
  showWindMeter: boolean;
  showWeatherBadge: boolean;
  showRivalTag: boolean;
  showCycloneMeter: boolean;
  showTutorialHint: boolean;
  showDiagnostics: boolean;
  layout: HudLayoutId;
}

export interface Preferences {
  muted: boolean;
  reducedMotion: boolean;
  skyMode: SkyMode;
  glowColorId: KiteGlowColorId;
  worldId: WorldId;
  gameMode: GameModeId;
  festivalEvent: FestivalEventId;
  activeAbilityId: KiteAbilityId;
  qualityMode: QualityMode;
  autoSkyByClock: boolean;
  adaptiveDifficultyEnabled: boolean;
  aiRivalEnabled: boolean;
  aiDifficulty: 'easy' | 'normal' | 'hard';
  glow: GlowPreferences;
  customization: KiteCustomization;
  audio: AudioSettings;
  hud: HudPreferences;
  vibrationEnabled: boolean;
  ghostEnabled: boolean;
  controlSensitivity: number; // 0.85 .. 1.2
  difficultyAdjust: 'normal' | 'relaxed' | 'intense';
  playerName: string;
}

export interface Player {
  x: number;
  y: number;
  vy: number;
  rotation: number;
  hitboxRadius: number;
  squashY: number;
  wingPhase: number;
  blinkTimer: number;
  isBlinking: boolean;
  invulnerableTimer: number;
  momentumTilt: number;
  entranceProgress: number; // 0..1 kite launch entrance
}

export interface ObstaclePair {
  id: number;
  x: number;
  width: number;
  gapCenterY: number;
  baseGapCenterY: number;
  gapHeight: number;
  topBottomY: number;
  bottomTopY: number;
  scored: boolean;
  styleVariant: number;
  clearFlash: number;
  behavior: ObstacleBehavior;
  motionPhase: number;
  motionAmplitude: number;
  motionSpeed: number;
  alpha: number;
  solid: boolean;
  isBonusGate: boolean;
}

export interface WindCyclone {
  id: number;
  x: number;
  y: number;
  baseY: number;
  radiusX: number;
  radiusY: number;
  direction: 'up' | 'down';
  variant: CycloneVariant;
  forceY: number;
  phase: number;
  entered: boolean;
  survivedRewarded: boolean;
  swayAmp: number;
  swaySpeed: number;
}

export interface WindState {
  strength: number; // 0..1 normalized
  directionY: number; // -1 (updraft) .. +1 (downdraft)
  gustTimer: number;
  gustForceY: number;
  label: string;
}

export interface SpecialEventItem {
  id: number;
  kind:
    | 'treasure_chest'
    | 'mystery_box'
    | 'flying_ring'
    | 'secret_lotus'
    | 'safe_zone'
    | 'boost_current'
    | 'portal'
    | 'blueprint'
    | 'secret_symbol';
  x: number;
  y: number;
  baseY: number;
  radius: number;
  width?: number;
  height?: number;
  phase: number;
  collected: boolean;
}

export interface AirPressureZone {
  id: number;
  kind: 'updraft' | 'downdraft' | 'jetstream';
  x: number;
  y: number;
  width: number;
  height: number;
  forceY: number;
  speedBonus: number;
  phase: number;
}

export interface RewardHistoryEntry {
  id: string;
  label: string;
  coins: number;
  blueprints?: number;
  xp: number;
  dateIso: string;
}

export interface CustomChallengeDef {
  id: string;
  name: string;
  seed: string;
  worldId: WorldId;
  skyMode: SkyMode;
  speedMul: number; // 0.8..1.35
  gapBonus: number; // -20..40
  cycloneMul: number; // 0..2.0
  targetScore: number; // 5..60
  noCoins: boolean;
  allowPowerUps: boolean;
}

export interface AdaptivePerformanceState {
  recentScores: number[];
  recentAvg: number;
  difficultyDelta: number; // bounded -0.14 .. +0.12
  label: 'Supportive' | 'Balanced' | 'Challenging';
  rivalSkillBias: number; // 0.7 .. 1.25
}

export interface PerformanceDiagnostics {
  fps: number;
  frameTimeMs: number;
  effectiveQuality: Exclude<QualityMode, 'auto'>;
  particleCount: number;
  poolSize: number;
}

export interface ReplayAnalysis {
  durationS: number;
  sampleCount: number;
  score: number;
  scorePerMin: number;
  peakAltitudePct: number;
  avgAltitudePct: number;
  climbRatioPct: number;
  smoothnessScore: number;
}

export interface BossEncounter {
  id: number;
  name: string;
  x: number;
  y: number;
  baseY: number;
  remainingS: number;
  durationS: number;
  phase: number;
  pulseCooldown: number;
  active: boolean;
  defeatedCount: number;
}

export interface AiRival {
  name: string;
  designId: KiteDesignId;
  bodyColor: string;
  x: number;
  y: number;
  vy: number;
  rotation: number;
  score: number;
  active: boolean;
}

export interface Coin {
  id: number;
  x: number;
  y: number;
  baseY: number;
  radius: number;
  value: number;
  phase: number;
  collected: boolean;
  magnetized: boolean;
}

export interface PowerUpItem {
  id: number;
  type: PowerUpType;
  x: number;
  y: number;
  baseY: number;
  radius: number;
  phase: number;
  collected: boolean;
}

export interface ActivePowerUp {
  type: PowerUpType;
  remaining: number;
  duration: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'puff' | 'spark' | 'shard' | 'coin' | 'ring_dot' | 'petal' | 'confetti' | 'star';
}

export interface ScorePop {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  value: string;
  accent?: 'normal' | 'center' | 'best' | 'coin' | 'power' | 'cyclone' | 'event' | 'boss';
}

export interface AirRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface AmbientMote {
  nx: number;
  ny: number;
  size: number;
  speedMul: number;
  driftPhase: number;
  alpha: number;
}

export interface RibbonPoint {
  x: number;
  y: number;
}

export interface DifficultyParams {
  level: number;
  tier: number;
  speed: number;
  gapHeight: number;
  spacing: number;
}

export interface GhostSample {
  t: number;
  y: number;
  r: number;
}

export interface GhostReplay {
  mode: GameModeId;
  score: number;
  samples: GhostSample[];
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  mode: GameModeId;
  score: number;
  coins: number;
  durationS: number;
  dateIso: string;
  worldId: WorldId;
  skyMode: SkyMode;
  festivalEvent?: FestivalEventId;
  source: 'local';
}

export interface MatchHistoryEntry {
  id: string;
  mode: GameModeId;
  playerScore: number;
  rivalScore: number | null;
  rivalName: string | null;
  result: 'win' | 'loss' | 'draw' | 'solo';
  roomCode?: string;
  dateIso: string;
}

export interface LifetimeStats {
  totalRuns: number;
  totalGates: number;
  bestStreak: number;
  totalCoinsCollected: number;
  totalPlaytimeS: number;
  cyclonesSurvived: number;
  powerUpsUsed: number;
  bossesSurvived: number;
  eventsCollected: number;
  secretsFound: number;
  rivalsBeaten: number;
  festivalFlights: number;
  bestByMode: Partial<Record<GameModeId, number>>;
  playedSkyModes: SkyMode[];
  playedWorlds: WorldId[];
  bestScoreEver: number;
  hardestChallengeCompleted: number;
}

export interface DailyRewardState {
  lastClaimDate: string | null;
  streak: number;
  totalClaimed: number;
}

export interface MissionProgress {
  dateKey: string;
  dailyCounters: Record<string, number>;
  dailyClaimed: string[];
  generalClaimed: string[];
  festivalClaimed: string[];
}

export interface UnlockedInventory {
  designs: KiteDesignId[];
  colors: string[];
  patterns: KitePatternId[];
  borders: KiteBorderId[];
  tails: KiteTailId[];
  worlds: WorldId[];
}

export interface ProfileData {
  version: 2;
  coins: number;
  bestScore: number;
  stats: LifetimeStats;
  prefs: Preferences;
  inventory: UnlockedInventory;
  achievementsClaimed: string[];
  collectionRewardsClaimed: string[];
  dailyReward: DailyRewardState;
  missions: MissionProgress;
  leaderboard: LeaderboardEntry[];
  matchHistory: MatchHistoryEntry[];
  ghosts: Partial<Record<GameModeId, GhostReplay>>;
  developerMode: boolean;
  kiteUpgrades: Record<string, number>;
  // Phase 4 Progression & Advanced Systems
  xp: number;
  level: number;
  prestige: number;
  seasonId: string;
  seasonXp: number;
  seasonTiersClaimed: number[];
  blueprints: number;
  craftedItems: string[];
  secretsDiscovered: string[];
  rewardHistory: RewardHistoryEntry[];
  weeklyKey: string;
  weeklyProgress: Record<string, number>;
  weeklyClaimed: string[];
  dailySeedBest: { seed: string; score: number };
  customChallenges: CustomChallengeDef[];
  activeCustomChallengeId: string | null;
  adaptiveState: AdaptivePerformanceState;
  saveRecovered: boolean;
  newYearUnlocked: boolean;
  newYearUnlockedAt: string | null;
  lastSavedAt: string | null;
}

export interface ToastNotice {
  id: number;
  title: string;
  subtitle?: string;
  kind: 'achievement' | 'mission' | 'unlock' | 'cyclone' | 'power' | 'reward' | 'event' | 'boss' | 'ability' | 'secret';
}

export interface GameSnapshot {
  state: GameState;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  difficultyTier: number;
  atmosphereLabel: string;
  worldLabel: string;
  worldId: WorldId;
  gameMode: GameModeId;
  weather: WeatherType;
  nextWeather: WeatherType;
  festivalEvent: FestivalEventId;
  windStrength: number;
  windDirectionY: number;
  windLabel: string;
  cycloneIntensity: number;
  cycloneWarning: boolean;
  bossActive: boolean;
  bossName: string | null;
  bossRemainingS: number;
  bossesSurvivedRun: number;
  rivalActive: boolean;
  rivalName: string | null;
  rivalScore: number;
  activeEventBanner: string | null;
  timeRemainingS: number | null;
  challengeGoal: number | null;
  challengeProgress: number;
  survivalSeconds: number;
  runCoins: number;
  totalCoins: number;
  lives: number;
  maxLives: number;
  revivedUsed: boolean;
  activePowerUps: ActivePowerUp[];
  hasShield: boolean;
  centerPasses: number;
  currentStreak: number;
  runBestStreak: number;
  cyclonesSurvivedRun: number;
  powerUpsUsedRun: number;
  lifetimeStats: LifetimeStats;
  rank: WindRank;
  resumeCountdown: number;
  muted: boolean;
  reducedMotion: boolean;
  skyMode: SkyMode;
  glowColorId: KiteGlowColorId;
  prefs: Preferences;
  inventory: UnlockedInventory;
  achievementsClaimed: string[];
  collectionRewardsClaimed: string[];
  dailyReward: DailyRewardState;
  missions: MissionProgress;
  leaderboard: LeaderboardEntry[];
  matchHistory: MatchHistoryEntry[];
  kiteUpgrades: Record<string, number>;
  hasGhostForMode: boolean;
  storageAvailable: boolean;
  audioSupported: boolean;
  lastScoreAt: number;
  lastCenterAt: number;
  lastCoinAt: number;
  deathReason: 'obstacle' | 'ground' | 'ceiling' | 'time_up' | null;
  statusMessage: string;
  toasts: ToastNotice[];
  developerMode: boolean;
  // Phase 4 Snapshot Fields
  activeAbilityId: KiteAbilityId;
  abilityCooldownS: number;
  abilityMaxCooldownS: number;
  abilityActiveRemainingS: number;
  scoreMultiplier: number;
  currentSeed: string;
  weatherForecast: string[];
  goldenSkyActive: boolean;
  portalWarpActive: boolean;
  xp: number;
  level: number;
  prestige: number;
  seasonName: string;
  seasonXp: number;
  seasonTiersClaimed: number[];
  blueprints: number;
  craftedItems: string[];
  secretsDiscovered: string[];
  rewardHistory: RewardHistoryEntry[];
  weeklyKey: string;
  weeklyProgress: Record<string, number>;
  weeklyClaimed: string[];
  dailySeed: string;
  dailySeedBest: number;
  customChallenges: CustomChallengeDef[];
  activeCustomChallengeId: string | null;
  adaptiveState: AdaptivePerformanceState;
  diagnostics: PerformanceDiagnostics;
  replayAnalysis: ReplayAnalysis | null;
  distanceMeters: number;
  longestDistanceMeters: number;
  saveRecovered: boolean;
  newYearUnlocked: boolean;
  newYearUnlockedAt: string | null;
  lastSavedAt: string | null;
}

export interface ViewportTransform {
  cssWidth: number;
  cssHeight: number;
  dpr: number;
  scale: number;
  viewMinX: number;
  viewMaxX: number;
  offsetX: number;
  offsetY: number;
}

export interface CollisionResult {
  collided: boolean;
  reason: 'obstacle' | 'ground' | 'ceiling' | null;
  obstacleId?: number;
  hitPart?: 'top_cap' | 'top_shaft' | 'bottom_cap' | 'bottom_shaft';
  contactNormalX?: number;
  contactNormalY?: number;
  /** Suggested non-penetrating player center position along contact normal (world coordinates). */
  resolveX?: number;
  resolveY?: number;
  /** Fractional swept time in [0, 1] when collision occurred inside a step. */
  hitTime?: number;
}

export interface WorldState {
  state: GameState;
  player: Player;
  obstacles: ObstaclePair[];
  cyclones: WindCyclone[];
  coins: Coin[];
  powerUps: PowerUpItem[];
  specialEvents: SpecialEventItem[];
  activePowerUps: ActivePowerUp[];
  particles: Particle[];
  airRings: AirRing[];
  scorePops: ScorePop[];
  ambientMotes: AmbientMote[];
  ribbon: RibbonPoint[];
  weather: WeatherType;
  nextWeather: WeatherType;
  weatherTimer: number;
  lightningFlash: number;
  wind: WindState;
  coinRainTimer: number;
  boss: BossEncounter;
  rival: AiRival;
  activeEventBanner: string | null;
  activeEventBannerTimer: number;
  score: number;
  bestScore: number;
  previousBestScore: number;
  isNewBest: boolean;
  runCoins: number;
  lives: number;
  maxLives: number;
  revivedUsed: boolean;
  centerPasses: number;
  currentStreak: number;
  runBestStreak: number;
  cyclonesSurvivedRun: number;
  powerUpsUsedRun: number;
  bossesSurvivedRun: number;
  eventsCollectedRun: number;
  secretsFoundRun: number;
  lifetimeStats: LifetimeStats;
  difficulty: DifficultyParams;
  scrollDistance: number;
  elapsedTime: number;
  runTimeS: number;
  timeRemainingS: number | null;
  challengeGoal: number;
  challengeStage: number;
  readyBobTime: number;
  hitstopTimer: number;
  shakeTimer: number;
  shakeMagnitude: number;
  flashAlpha: number;
  resumeCountdown: number;
  crashLanded: boolean;
  bestBannerPassed: boolean;
  deathReason: 'obstacle' | 'ground' | 'ceiling' | 'time_up' | null;
  nextObstacleId: number;
  nextCycloneId: number;
  nextCoinId: number;
  nextPowerUpId: number;
  nextEventId: number;
  gameOverGuardTimer: number;
  lastFlapCooldown: number;
  inCycloneDirection: 'up' | 'down' | null;
  stormActiveTimer: number;
  envCycleTimer: number;
  ghostSamplesRecorded: GhostSample[];
  ghostNextSampleAt: number;
  activeGhost: GhostReplay | null;
  // Phase 4 Runtime Fields
  pressureZones: AirPressureZone[];
  nextZoneId: number;
  activeSeed: string;
  rng: () => number;
  abilityCooldownS: number;
  abilityActiveRemainingS: number;
  abilityActiveId: KiteAbilityId | null;
  scoreMultiplier: number;
  turbulencePhase: number;
  goldenSkyActive: boolean;
  portalWarpTimer: number;
  dashTrailTimer: number;
  distanceMeters: number;
  perfectFlightNoCoins: boolean;
  cycloneEscapeTimer: number;
  effectiveQuality: Exclude<QualityMode, 'auto'>;
  rollingFps: number;
  frameTimeMs: number;
  particlePool: Particle[];
}
