/**
 * Centralized tunable configuration for Kitekin.
 *
 * Coordinate System:
 * - Logical playfield width: 420 units (centered inside full-bleed viewport).
 * - Logical playfield height: 720 units.
 * - Origin (0, 0) is top-left of the logical playfield; x increases right, y increases down.
 * - Ground surface begins at PLAYFIELD_BOTTOM (y = 636).
 * - Ceiling boundary is at CEILING_Y (y = 0).
 */
export const GAME_CONFIG = {
  /** Core logical corridor dimensions. */
  LOGICAL_WIDTH: 420,
  LOGICAL_HEIGHT: 720,
  GROUND_HEIGHT: 84,
  CEILING_Y: 0,
  get PLAYFIELD_BOTTOM(): number {
    return this.LOGICAL_HEIGHT - this.GROUND_HEIGHT;
  },

  /** Player visual & physical parameters (logical units & seconds). */
  PLAYER_X: 112,
  PLAYER_START_Y: 318,
  PLAYER_VISUAL_RADIUS: 18,
  /** Slightly smaller circular hitbox than visual body for fair near-edge passes. */
  PLAYER_HITBOX_RADIUS: 13,

  /**
   * Flap impulse policy: REPLACES vertical velocity with FLAP_VELOCITY_PX_S.
   * Replacing (rather than adding) yields crisp, predictable lift on every tap
   * and prevents rapid tapping from causing unbounded upward acceleration.
   */
  GRAVITY_PX_S2: 1360,
  FLAP_VELOCITY_PX_S: -410,
  MAX_UP_VELOCITY_PX_S: -510,
  MAX_DOWN_VELOCITY_PX_S: 620,
  MIN_FLAP_INTERVAL_S: 0.045,

  /** Rotation follows vertical velocity smoothly within readable limits (radians). */
  ROTATION_UP_MAX: -0.44,
  ROTATION_DOWN_MAX: 0.72,
  ROTATION_RESPONSE: 12,

  /** Ready-screen idle bobbing motion. */
  READY_BOB_AMPLITUDE_PX: 11,
  READY_BOB_SPEED_RAD_S: 2.8,

  /** Simulation timing & safety bounds. */
  FIXED_DT_S: 1 / 120,
  MAX_FRAME_DT_S: 0.05,
  MAX_CATCHUP_STEPS: 6,
  GAME_OVER_RESTART_GUARD_S: 0.32,

  /** Obstacle geometry & spawn policy (shared single source of truth with renderer). */
  OBSTACLE_WIDTH: 74,
  OBSTACLE_CAP_HEIGHT: 26,
  OBSTACLE_SHAFT_INSET: 5,
  FIRST_OBSTACLE_X: 468,
  OBSTACLE_REMOVE_MARGIN_X: 80,
  /** Standard 3-heart flight pool & once-per-flight 100-coin revive cost. */
  DEFAULT_MAX_LIVES: 3,
  REVIVE_COST_COINS: 100,

  /** Smooth difficulty curve limits (score-driven, capped for playability). */
  INITIAL_SPEED_PX_S: 162,
  MAX_SPEED_PX_S: 248,
  INITIAL_GAP_HEIGHT: 190,
  MIN_GAP_HEIGHT: 136,
  INITIAL_SPACING_PX: 296,
  MIN_SPACING_PX: 250,
  /** Score at which difficulty finishes ramping to its playable ceiling. */
  DIFFICULTY_MAX_SCORE: 45,

  /** Fairness & reachability constraints for procedural generation. */
  GAP_SAFE_TOP_MARGIN: 68,
  GAP_SAFE_BOTTOM_MARGIN: 68,
  MAX_GAP_DELTA_Y_INITIAL: 115,
  MAX_GAP_DELTA_Y_MAX: 138,
  /** Maximum fraction of theoretical climb/drop allowed between consecutive openings. */
  REACHABILITY_CLIMB_FACTOR: 0.62,
  REACHABILITY_DROP_FACTOR: 0.68,
  MAX_GENERATION_ATTEMPTS: 16,

  /** Visual juice caps (bounded arrays, disabled when reduced motion is on). */
  MAX_PARTICLES: 64,
  MAX_AIR_RINGS: 10,
  MAX_SCORE_POPS: 8,
  AMBIENT_MOTE_COUNT: 18,
  RIBBON_POINTS: 14,
  RIBBON_SEGMENT_PX: 6,
  HITSTOP_DURATION_S: 0.045,
  SHAKE_DURATION_S: 0.16,
  SHAKE_MAGNITUDE_PX: 4.5,

  /** Purely cosmetic/skill-recognition center-drift tolerance (px from gap center). */
  CENTER_DRIFT_TOLERANCE_PX: 24,
  /** Brief grace countdown (seconds) when resuming from pause so players never crash on frame 1. */
  RESUME_COUNTDOWN_S: 1.2,

  /** Wind cyclone hazard tuning (appears once speed & difficulty rise). */
  CYCLONE_START_SCORE: 8,
  CYCLONE_RADIUS_X: 34,
  CYCLONE_RADIUS_Y: 88,
  CYCLONE_MIN_FORCE_PX_S2: 260,
  CYCLONE_MAX_FORCE_PX_S2: 410,
  CYCLONE_SPAWN_CHANCE_INITIAL: 0.38,
  CYCLONE_SPAWN_CHANCE_MAX: 0.72,
  CYCLONE_MAX_ACTIVE: 4,
  CYCLONE_SURVIVE_REWARD: 3,
  CYCLONE_STORM_REWARD: 6,
  CYCLONE_EXTREME_REWARD: 12,

  /** Weather transitions & dynamic wind gusts. */
  WEATHER_CYCLE_S: 24,
  GUST_INTERVAL_MIN_S: 10,
  GUST_INTERVAL_MAX_S: 18,
  GUST_DURATION_S: 2.6,

  /** Boss encounter tuning (milestone encounters). */
  BOSS_START_SCORE: 18,
  BOSS_DURATION_S: 10,
  BOSS_REWARD_COINS: 25,

  /** Special events tuning. */
  EVENT_SPAWN_CHANCE: 0.3,
  COIN_RAIN_DURATION_S: 5.5,

  /** Collectible coins & power-ups. */
  COIN_RADIUS: 11,
  COIN_SPAWN_CHANCE: 0.85,
  POWERUP_RADIUS: 14,
  POWERUP_START_SCORE: 3,
  POWERUP_SPAWN_CHANCE: 0.24,
  MAGNET_RANGE_PX: 165,
  MAGNET_PULL_SPEED_PX_S: 440,
  SLOW_MO_FACTOR: 0.65,
  BOOST_SPEED_FACTOR: 1.38,

  /** Ghost kite replay sampling. */
  GHOST_SAMPLE_INTERVAL_S: 0.08,
  GHOST_MAX_SAMPLES: 1800,

  /** Leaderboard & match history capacity. */
  LEADERBOARD_MAX_PER_MODE: 10,
  MATCH_HISTORY_MAX: 25,

  /** DPR cap for crisp rendering without excessive fill-rate cost on mobile. */
  MAX_DEVICE_PIXEL_RATIO: 2,

  /** Audio master volume levels (0..1). */
  AUDIO_FLAP_GAIN: 0.09,
  AUDIO_SCORE_GAIN: 0.1,
  AUDIO_COLLISION_GAIN: 0.14,
  AUDIO_UI_GAIN: 0.055,

  /** 4-digit developer unlock code (makes every coin item free). */
  DEV_MODE_CODE: '2026',

  /** Phase 4: Air drag, turbulence & pressure zone physics. */
  AIR_DRAG_Y: 0.22,
  TURBULENCE_MAX_ACCEL_PX_S2: 52,
  PRESSURE_ZONE_MAX_ACTIVE: 3,
  PRESSURE_ZONE_SPAWN_CHANCE: 0.34,

  /** Phase 4: Giant cyclone encounter reward. */
  CYCLONE_GIANT_REWARD: 18,
  CYCLONE_ESCAPE_BONUS: 10,

  /** Phase 4: Progression, XP & Reward History. */
  XP_BASE_PER_LEVEL: 120,
  PRESTIGE_MIN_LEVEL: 10,
  REWARD_HISTORY_MAX: 30,

  /** Phase 4: Performance scaling thresholds. */
  FPS_LOW_THRESHOLD: 42,
  FPS_HIGH_THRESHOLD: 56,

  /** Namespaced localStorage keys (v1 keys preserved for seamless migration). */
  STORAGE_BEST_KEY: 'kitekin_v1_best_score',
  STORAGE_PREFS_KEY: 'kitekin_v1_preferences',
  STORAGE_PROFILE_KEY: 'kitekin_v2_profile',
  STORAGE_BACKUP_KEY: 'kitekin_v2_profile_backup',
} as const;

export const PALETTE = {
  skyTop: '#4D96C9',
  skyMid: '#8EC5E8',
  skyHorizon: '#F4E4C8',
  sunGlow: 'rgba(255, 246, 214, 0.72)',
  sunCore: '#FFF8DF',
  cloudFar: 'rgba(248, 251, 254, 0.55)',
  cloudMid: 'rgba(255, 253, 247, 0.84)',
  ridgeFar: '#79A4C0',
  ridgeMid: '#638FA8',
  islandStone: '#A9B9BC',
  islandGrass: '#6C9A76',

  // Travertine & verdigris sky-gates (high contrast against cool sky)
  gateBodyLight: '#E8DEC8',
  gateBodyMid: '#D4C6AA',
  gateBodyShadow: '#B5A384',
  gateFlute: 'rgba(130, 114, 88, 0.24)',
  gateOutline: '#4E4335',
  gateCapTop: '#3E8D8A',
  gateCapDark: '#265E5D',
  gateCapHighlight: '#76B9B4',
  gateRimBrass: '#D99B38',
  gateRimBrassLight: '#F3C770',

  // Ground terrace
  groundGrassTop: '#6A9D5E',
  groundGrassLight: '#88BA74',
  groundGrassShadow: '#4A7742',
  groundStone: '#C7B089',
  groundStoneDark: '#9E8560',
  groundOutline: '#4A3F32',

  // Kitekin hero glider (crisp vermilion & ivory silhouette)
  kitePrimary: '#E05236',
  kitePrimaryDark: '#B53720',
  kitePrimaryLight: '#F57A5E',
  kiteIvory: '#FCF6EA',
  kiteIvoryShade: '#E3D5BF',
  kiteBrass: '#E0A43B',
  kiteInk: '#183247',
  kiteRibbonA: '#E05236',
  kiteRibbonB: '#F2B84B',
} as const;
