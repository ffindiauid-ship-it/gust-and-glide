import {
  acquireParticle,
  analyzeGhostReplay,
  computeLevelFromXp,
  computePressureZoneEffects,
  CRAFTING_RECIPES,
  decodeChallengeCode,
  encodeChallengeCode,
  getAbilityDef,
  getKiteClassPerk,
  maybeCreatePressureZone,
  predictWeatherForecast,
  releaseParticle,
  SEASON_TIERS,
  SECRETS_CATALOG,
  stepPerformanceQuality,
  updateAdaptivePerformance,
  validateCustomChallenge,
  WEEKLY_CHALLENGES,
} from './advancedSystems.ts';
import { computeAtmosphere, computeWindRank, pickNextWeather, resolveGlowColors } from './atmosphere.ts';
import { AudioManager } from './audio.ts';
import { globalMusicPlayer } from './musicPlayer.ts';
import {
  ACHIEVEMENTS,
  COLLECTION_MILESTONES,
  DAILY_REWARD_DAYS,
  FESTIVAL_EVENTS,
  FESTIVAL_MISSIONS,
  GENERAL_QUESTS,
  getDailyMissionsForDate,
  getGameModeDef,
  getTodayKey,
  getWorldDef,
  KITE_BODY_COLORS,
  KITE_BORDERS,
  KITE_DESIGNS,
  KITE_PATTERNS,
  KITE_TAILS,
  POWER_UP_META,
  resolveKiteDesign,
  WEATHER_META,
  WORLDS,
} from './catalog.ts';
import { GAME_CONFIG, PALETTE } from './config.ts';
import { triggerHaptic } from './haptics.ts';
import { InputManager } from './input.ts';
import {
  getNewYearEventStatus,
  isNewYearLockedItem,
  NEW_YEAR_FESTIVAL_ID,
  NEW_YEAR_KITE_ASSETS,
  NEW_YEAR_WORLD_ID,
} from './newYearEvent.ts';
import {
  applyFlapImpulse,
  checkBoundaryCollision,
  checkObstacleCollisionSwept,
  clamp,
  computeCycloneForceY,
  computeDifficulty,
  computeTumbleFloorY,
  createAiRival,
  createAmbientMotes,
  createInitialBoss,
  createInitialPlayer,
  createInitialWind,
  generateNextObstacle,
  isCenterDriftPass,
  isObstacleScoreEligible,
  maybeCreatePowerUp,
  maybeCreateSpecialEvent,
  maybeCreateWindCyclone,
  resolveBounceVelocity,
  resolveObstacleContact,
  spawnCoinArc,
  stepAiRival,
  stepPlayerPhysics,
  updateObstacleBehavior,
} from './physics.ts';
import { computeViewportTransform, GameRenderer } from './renderer.ts';
import {
  createSeededRng,
  getDailySeedString,
  getSeasonInfo,
  getSkyModeForLocalClock,
  getWeeklyKey,
} from './rng.ts';
import {
  clearAllProgress,
  createDefaultProfile,
  getSystemReducedMotion,
  isValidDeveloperCode,
  loadProfile,
  parseImportedProfile,
  sanitizeMissionProgress,
  saveProfile,
  serializeProfileBackup,
} from './storage.ts';
import type {
  AudioSettings,
  CollisionResult,
  CustomChallengeDef,
  FestivalEventId,
  GameModeId,
  GameSnapshot,
  GameState,
  GlowPreferences,
  HudLayoutId,
  InputAction,
  KiteAbilityId,
  KiteBorderId,
  KiteCustomization,
  KiteDesignId,
  KiteGlowColorId,
  KitePatternId,
  KiteTailId,
  LeaderboardEntry,
  MatchHistoryEntry,
  PowerUpType,
  Preferences,
  ProfileData,
  QualityMode,
  SkyMode,
  SoundProfile,
  SpecialEventItem,
  ToastNotice,
  ViewportTransform,
  WorldId,
  WorldState,
} from './types.ts';

export type SnapshotListener = (snapshot: GameSnapshot) => void;

export type ShopCategory = 'designs' | 'colors' | 'patterns' | 'borders' | 'tails' | 'worlds';

export class GameController {
  private readonly canvas: HTMLCanvasElement;
  private readonly surface: HTMLElement;
  private readonly renderer: GameRenderer;
  private readonly audio: AudioManager;
  private readonly input: InputManager;
  private readonly listener: SnapshotListener;

  private profile: ProfileData;
  private world: WorldState;
  private storageAvailable: boolean;
  private viewport: ViewportTransform;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;
  private lastFrameDt = 0;
  private readonly prevObstacleXs: number[] = [];
  private readonly prevTopBottomYs: number[] = [];
  private readonly prevBottomTopYs: number[] = [];
  private lastScoreAt = 0;
  private lastCenterAt = 0;
  private lastCoinAt = 0;
  private lastCountdownInt = 0;
  private statusMessage = '';
  private debugEnabled = false;
  private disposed = false;
  private toasts: ToastNotice[] = [];
  private nextToastId = 1;
  private toastTimers: number[] = [];
  private persistTimer: number | null = null;
  private persistDirty = false;

  private modalOpen = false;

  private resizeObserver: ResizeObserver | null = null;
  private readonly boundResize: () => void;
  private readonly boundVisibility: () => void;
  private readonly boundBlur: () => void;
  private readonly boundPageHide: () => void;
  private readonly boundBeforeUnload: () => void;
  private readonly boundDebugKey: (e: KeyboardEvent) => void;

  constructor(canvas: HTMLCanvasElement, surface: HTMLElement, listener: SnapshotListener) {
    this.canvas = canvas;
    this.surface = surface;
    this.listener = listener;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Unable to initialize 2D canvas context.');
    }
    this.renderer = new GameRenderer(ctx);

    const loaded = loadProfile();
    this.profile = loaded.value;
    this.storageAvailable = loaded.available;

    // Ensure daily missions, weekly challenge key & season ID roll over cleanly
    this.profile.missions = sanitizeMissionProgress(this.profile.missions, getTodayKey());
    const weekKey = getWeeklyKey();
    if (this.profile.weeklyKey !== weekKey) {
      this.profile.weeklyKey = weekKey;
      this.profile.weeklyProgress = {};
      this.profile.weeklyClaimed = [];
    }
    const seasonInfo = getSeasonInfo();
    if (this.profile.seasonId !== seasonInfo.seasonId) {
      this.profile.seasonId = seasonInfo.seasonId;
      this.profile.seasonXp = 0;
      this.profile.seasonTiersClaimed = [];
    }
    if (this.profile.prefs.autoSkyByClock) {
      this.profile.prefs = { ...this.profile.prefs, skyMode: getSkyModeForLocalClock() };
    }

    // Unlock any worlds already earned via stats milestones
    this.checkMilestoneWorldUnlocks(false);

    this.audio = new AudioManager(this.profile.prefs.muted, this.profile.prefs.audio);
    this.audio.setEnvironmentMood(this.profile.prefs.skyMode, this.profile.prefs.worldId);
    globalMusicPlayer.setAudioManager(this.audio);

    this.input = new InputManager(
      () => this.world.state,
      (action) => this.dispatch(action),
    );

    try {
      const params = new URLSearchParams(window.location.search);
      this.debugEnabled = params.get('debug') === '1';
    } catch {
      this.debugEnabled = false;
    }

    this.world = this.createInitialWorld('INITIALIZING');
    this.viewport = computeViewportTransform(
      this.surface.clientWidth || window.innerWidth,
      this.surface.clientHeight || window.innerHeight,
      window.devicePixelRatio || 1,
    );

    this.boundResize = this.handleResize.bind(this);
    this.boundVisibility = this.handleVisibilityChange.bind(this);
    this.boundBlur = this.handleWindowBlur.bind(this);
    this.boundPageHide = this.handlePageHide.bind(this);
    this.boundBeforeUnload = this.handleBeforeUnload.bind(this);
    this.boundDebugKey = this.handleDebugKey.bind(this);

    this.init();
  }

  private get prefs(): Preferences {
    return this.profile.prefs;
  }

  private persistProfile(): void {
    if (this.persistTimer !== null) {
      window.clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    this.persistDirty = false;
    const ok = saveProfile(this.profile);
    if (!ok) {
      this.storageAvailable = false;
    }
  }

  private schedulePersistProfile(): void {
    this.persistDirty = true;
    if (this.persistTimer !== null) return;
    this.persistTimer = window.setTimeout(() => {
      this.persistTimer = null;
      if (this.disposed || !this.persistDirty) return;
      this.persistProfile();
    }, 350);
  }

  private pushToast(title: string, kind: ToastNotice['kind'], subtitle?: string): void {
    const id = this.nextToastId;
    this.nextToastId += 1;
    this.toasts = [...this.toasts.slice(-2), { id, title, subtitle, kind }];
    const timer = window.setTimeout(() => {
      if (this.disposed) return;
      this.toasts = this.toasts.filter((t) => t.id !== id);
      this.emitSnapshot();
    }, 3200);
    this.toastTimers.push(timer);
    this.emitSnapshot();
  }

  private init(): void {
    this.applyCanvasSize();
    this.input.attach(this.surface);

    window.addEventListener('resize', this.boundResize);
    window.addEventListener('orientationchange', this.boundResize);
    document.addEventListener('visibilitychange', this.boundVisibility);
    window.addEventListener('blur', this.boundBlur);
    window.addEventListener('pagehide', this.boundPageHide);
    window.addEventListener('beforeunload', this.boundBeforeUnload);
    window.addEventListener('keydown', this.boundDebugKey);

    if (typeof ResizeObserver === 'function') {
      this.resizeObserver = new ResizeObserver(this.boundResize);
      this.resizeObserver.observe(this.surface);
    }

    this.world.state = 'READY';
    this.statusMessage = 'Ready. Tap, click, or press Space to fly your kite.';
    if (this.profile.saveRecovered) {
      this.pushToast('Save recovered from backup', 'reward', 'Local progress restored safely');
    }
    this.emitSnapshot();
    this.startLoop();
  }

  private createInitialWorld(state: GameState): WorldState {
    const player = createInitialPlayer();
    const ribbon = Array.from({ length: GAME_CONFIG.RIBBON_POINTS }, (_, idx) => ({
      x: player.x - 16 - idx * GAME_CONFIG.RIBBON_SEGMENT_PX,
      y: player.y,
    }));
    const modeId = this.prefs.gameMode;
    const modeDef = getGameModeDef(modeId);
    const activeCustom =
      modeId === 'custom_challenge' && this.profile.activeCustomChallengeId
        ? this.profile.customChallenges.find((c) => c.id === this.profile.activeCustomChallengeId) ?? null
        : null;
    const activeSeed =
      modeId === 'daily_seed'
        ? getDailySeedString()
        : activeCustom
          ? activeCustom.seed
          : `RUN-${Date.now().toString(36).toUpperCase()}`;
    const rng = createSeededRng(activeSeed);
    const modeBest = this.profile.stats.bestByMode[modeId] ?? (modeId === 'classic' ? this.profile.bestScore : 0);
    const atmo = computeAtmosphere(0, this.prefs.skyMode, this.prefs.worldId);
    const initialWeather =
      this.prefs.worldId === 'snow_mountain' || this.prefs.worldId === 'northern_lights' || this.prefs.worldId === 'christmas'
        ? 'snow'
        : this.prefs.worldId === 'space'
          ? 'meteor_shower'
          : 'clear';
    const nextWeather = pickNextWeather(initialWeather, atmo.isNight, this.prefs.worldId);
    const adaptiveDelta = this.prefs.adaptiveDifficultyEnabled ? this.profile.adaptiveState.difficultyDelta : 0;
    const goldenSkyActive = state === 'PLAYING' && (rng() < 0.09 || modeId === 'master_pilot');
    const effQuality: Exclude<QualityMode, 'auto'> =
      this.prefs.qualityMode === 'auto' ? 'high' : this.prefs.qualityMode;

    return {
      state,
      player,
      obstacles: [],
      cyclones: [],
      coins: [],
      powerUps: [],
      specialEvents: [],
      activePowerUps: [],
      particles: [],
      airRings: [],
      scorePops: [],
      ambientMotes: createAmbientMotes(),
      ribbon,
      weather: initialWeather,
      nextWeather,
      weatherTimer: modeId === 'weather_survival' ? 12 : GAME_CONFIG.WEATHER_CYCLE_S,
      lightningFlash: 0,
      wind: createInitialWind(),
      coinRainTimer: modeId === 'coin_rush' ? GAME_CONFIG.COIN_RAIN_DURATION_S : 0,
      boss: createInitialBoss(),
      rival: createAiRival(this.prefs.aiRivalEnabled, this.profile.stats.totalRuns),
      activeEventBanner: null,
      activeEventBannerTimer: 0,
      score: 0,
      bestScore: modeBest,
      previousBestScore: modeBest,
      isNewBest: false,
      runCoins: 0,
      lives: GAME_CONFIG.DEFAULT_MAX_LIVES,
      maxLives: GAME_CONFIG.DEFAULT_MAX_LIVES,
      revivedUsed: false,
      centerPasses: 0,
      currentStreak: 0,
      runBestStreak: 0,
      cyclonesSurvivedRun: 0,
      powerUpsUsedRun: 0,
      bossesSurvivedRun: 0,
      eventsCollectedRun: 0,
      secretsFoundRun: 0,
      lifetimeStats: this.profile.stats,
      difficulty: computeDifficulty(0, modeId, this.prefs.difficultyAdjust, 0, adaptiveDelta),
      scrollDistance: 0,
      elapsedTime: 0,
      runTimeS: 0,
      timeRemainingS: modeDef.timeLimitS,
      challengeGoal: activeCustom ? activeCustom.targetScore : 10,
      challengeStage: 1,
      readyBobTime: 0,
      hitstopTimer: 0,
      shakeTimer: 0,
      shakeMagnitude: 0,
      flashAlpha: 0,
      resumeCountdown: 0,
      crashLanded: false,
      bestBannerPassed: false,
      deathReason: null,
      nextObstacleId: 1,
      nextCycloneId: 1,
      nextCoinId: 1,
      nextPowerUpId: 1,
      nextEventId: 1,
      gameOverGuardTimer: 0,
      lastFlapCooldown: 0,
      inCycloneDirection: null,
      stormActiveTimer: 0,
      envCycleTimer: 15,
      ghostSamplesRecorded: [],
      ghostNextSampleAt: 0,
      activeGhost: this.profile.ghosts[modeId] ?? null,
      pressureZones: [],
      nextZoneId: 1,
      activeSeed,
      rng,
      abilityCooldownS: 0,
      abilityActiveRemainingS: 0,
      abilityActiveId: null,
      scoreMultiplier: 1,
      turbulencePhase: rng() * Math.PI * 2,
      goldenSkyActive,
      portalWarpTimer: 0,
      dashTrailTimer: 0,
      distanceMeters: 0,
      perfectFlightNoCoins: true,
      cycloneEscapeTimer: 0,
      effectiveQuality: effQuality,
      rollingFps: 60,
      frameTimeMs: 16.6,
      particlePool: [],
    };
  }

  private resetRun(startImmediately: boolean): void {
    this.modalOpen = false;
    this.world = this.createInitialWorld(startImmediately ? 'PLAYING' : 'READY');
    this.accumulator = 0;
    this.lastTimestamp = 0;
    this.lastCountdownInt = 0;
    this.prevObstacleXs.length = 0;
    this.prevTopBottomYs.length = 0;
    this.prevBottomTopYs.length = 0;

    if (startImmediately) {
      this.audio.setEnvironmentMood(this.prefs.skyMode, this.prefs.worldId);
      this.seedFirstObstacle();
      this.performFlap();
      this.statusMessage = 'Flight started.';
    } else {
      this.statusMessage = 'Ready. Tap, click, or press Space to fly your kite.';
    }

    this.emitSnapshot();
  }

  private seedFirstObstacle(): void {
    const firstX = Math.min(
      Math.max(GAME_CONFIG.FIRST_OBSTACLE_X, this.viewport.viewMaxX + 42),
      GAME_CONFIG.FIRST_OBSTACLE_X + 120,
    );
    const first = generateNextObstacle(
      null,
      this.world.difficulty,
      this.world.nextObstacleId,
      firstX,
      this.world.rng,
      this.prefs.gameMode,
      0,
    );
    this.world.nextObstacleId += 1;
    this.world.obstacles.push(first);
    const coins = spawnCoinArc(null, first, this.world.nextCoinId);
    this.world.nextCoinId += coins.length;
    this.world.coins.push(...coins);
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = Boolean(open);
  }

  public dispatch(action: InputAction): void {
    if (this.disposed) return;
    if (this.modalOpen && this.world.state !== 'PLAYING' && action !== 'TOGGLE_MUTE') {
      return;
    }

    if (action !== 'PAUSE') {
      this.audio.unlock();
      globalMusicPlayer.resumeIfActive();
    }

    switch (action) {
      case 'REVIVE':
        this.reviveWithCoins();
        break;
      case 'START':
        if (this.world.state === 'READY') {
          this.audio.playUiClick();
          this.resetRun(true);
        } else if (this.world.state === 'GAME_OVER' && this.world.gameOverGuardTimer <= 0) {
          this.audio.playUiClick();
          this.resetRun(true);
        }
        break;
      case 'FLAP':
        if (this.world.state === 'PLAYING') {
          if (this.world.resumeCountdown > 0) {
            this.world.resumeCountdown = 0;
            this.lastCountdownInt = 0;
          }
          this.performFlap();
        }
        break;
      case 'PAUSE':
        if (this.world.state === 'PLAYING') {
          this.world.state = 'PAUSED';
          this.world.resumeCountdown = 0;
          this.accumulator = 0;
          this.lastTimestamp = 0;
          this.statusMessage = 'Paused.';
          this.persistProfile();
          this.emitSnapshot();
        }
        break;
      case 'RESUME':
        if (this.world.state === 'PAUSED') {
          this.audio.playUiClick();
          this.world.state = 'PLAYING';
          this.world.resumeCountdown = this.prefs.reducedMotion ? 0 : GAME_CONFIG.RESUME_COUNTDOWN_S;
          this.lastCountdownInt = 3;
          this.accumulator = 0;
          this.lastTimestamp = 0;
          this.statusMessage = 'Resuming.';
          if (this.world.resumeCountdown > 0) {
            this.audio.playCountdownTick(false);
          }
          this.emitSnapshot();
        }
        break;
      case 'RESTART':
        if (this.world.state === 'GAME_OVER' && this.world.gameOverGuardTimer > 0) return;
        if (
          this.world.state === 'GAME_OVER' ||
          this.world.state === 'PAUSED' ||
          this.world.state === 'PLAYING'
        ) {
          this.persistProfile();
          this.audio.playUiClick();
          this.resetRun(true);
        }
        break;
      case 'MENU':
        this.persistProfile();
        this.audio.playUiClick();
        this.resetRun(false);
        break;
      case 'TOGGLE_MUTE':
        this.setMuted(!this.prefs.muted);
        break;
      case 'ABILITY':
        this.triggerActiveAbility();
        break;
      default:
        break;
    }
  }

  public reviveWithCoins(): boolean {
    if (this.disposed) return false;
    if (this.world.state !== 'GAME_OVER') return false;
    if (this.world.revivedUsed) return false;
    if (this.world.deathReason === 'time_up') return false;
    if (this.profile.coins < GAME_CONFIG.REVIVE_COST_COINS) return false;

    this.profile.coins -= GAME_CONFIG.REVIVE_COST_COINS;
    this.persistProfile();

    const w = this.world;
    w.revivedUsed = true;
    w.lives = 1;
    w.state = 'PLAYING';
    w.crashLanded = false;
    w.deathReason = null;
    w.gameOverGuardTimer = 0;
    w.hitstopTimer = 0;
    w.shakeTimer = 0;
    w.resumeCountdown = 0;
    this.accumulator = 0;
    this.lastTimestamp = 0;
    this.prevObstacleXs.length = 0;
    this.prevTopBottomYs.length = 0;
    this.prevBottomTopYs.length = 0;
    this.modalOpen = false;

    // Reposition cleanly in the middle of the screen
    this.recenterKiteToMiddle(-220, 2.2);

    // Push away immediate obstacle hazard in front of player
    for (const obs of w.obstacles) {
      if (Math.abs(obs.x - w.player.x) < 140) {
        obs.x += 160;
      }
    }

    this.audio.playPowerUp();
    this.spawnAirRing(w.player.x, w.player.y, 64, 0.55, '#FFE46B');
    this.spawnScorePop(w.player.x, w.player.y - 20, 'Revived! +1 Heart', 'power');
    this.statusMessage = `Revived for ${GAME_CONFIG.REVIVE_COST_COINS} coins! Final heart!`;
    this.emitSnapshot();
    return true;
  }

  private recenterKiteToMiddle(vy = -120, invulnerableTimer = 1.6): void {
    const w = this.world;
    w.player.x = GAME_CONFIG.PLAYER_X;
    w.player.y = GAME_CONFIG.PLAYER_START_Y;
    w.player.vy = vy;
    w.player.rotation = 0;
    w.player.momentumTilt = 0;
    w.player.invulnerableTimer = invulnerableTimer;
    for (let i = 0; i < w.ribbon.length; i += 1) {
      w.ribbon[i].x = w.player.x - 16 - i * GAME_CONFIG.RIBBON_SEGMENT_PX;
      w.ribbon[i].y = w.player.y;
    }
  }

  // ---- Preference & Customization API ----

  public setMuted(muted: boolean): void {
    const clean = Boolean(muted);
    this.profile.prefs = {
      ...this.prefs,
      muted: clean,
      audio: { ...this.prefs.audio, muted: clean },
    };
    this.audio.setMuted(clean);
    if (!clean) {
      this.audio.unlock();
      this.audio.playUiClick();
    }
    this.persistProfile();
    this.emitSnapshot();
  }

  public updateAudioSettings(partial: Partial<AudioSettings>): void {
    const nextAudio: AudioSettings = { ...this.prefs.audio, ...partial };
    this.profile.prefs = {
      ...this.prefs,
      muted: nextAudio.muted,
      audio: nextAudio,
    };
    this.audio.applySettings(nextAudio);
    if (!nextAudio.muted) {
      this.audio.unlock();
      this.audio.playUiClick();
    }
    this.persistProfile();
    this.emitSnapshot();
  }

  public setReducedMotion(reducedMotion: boolean): void {
    this.profile.prefs = { ...this.prefs, reducedMotion: Boolean(reducedMotion) };
    if (this.prefs.reducedMotion) {
      this.world.shakeTimer = 0;
      this.world.flashAlpha = 0;
      this.world.particles.length = 0;
      this.world.airRings.length = 0;
      this.world.resumeCountdown = 0;
    }
    this.audio.unlock();
    this.audio.playUiClick();
    this.persistProfile();
    this.emitSnapshot();
  }

  public setSkyMode(skyMode: SkyMode): void {
    const clearSeasonalFestival =
      this.prefs.festivalEvent === 'christmas' ||
      this.prefs.festivalEvent === NEW_YEAR_FESTIVAL_ID;
    this.profile.prefs = {
      ...this.prefs,
      skyMode,
      worldId: 'sanctuary',
      festivalEvent: clearSeasonalFestival ? 'none' : this.prefs.festivalEvent,
    };
    if (this.world.state === 'READY') {
      this.world.weather = 'clear';
    }
    this.audio.setEnvironmentMood(skyMode, 'sanctuary');
    this.audio.unlock();
    this.audio.playUiClick();
    this.persistProfile();
    this.emitSnapshot();
  }

  public setWorld(worldId: WorldId): boolean {
    if (
      worldId === NEW_YEAR_WORLD_ID &&
      !this.profile.newYearUnlocked &&
      !this.profile.developerMode
    ) {
      return false;
    }
    if (!this.profile.developerMode && !this.profile.inventory.worlds.includes(worldId)) {
      return false;
    }
    this.profile.prefs = { ...this.prefs, worldId };
    if (this.world.state === 'READY') {
      if (worldId === 'christmas' || worldId === 'snow_mountain' || worldId === 'northern_lights') {
        this.world.weather = 'snow';
      } else if (worldId === 'space') {
        this.world.weather = 'meteor_shower';
      } else {
        this.world.weather = 'clear';
      }
    }
    this.audio.setEnvironmentMood(this.prefs.skyMode, worldId);
    this.audio.unlock();
    this.audio.playUiClick();
    this.persistProfile();
    this.emitSnapshot();
    return true;
  }

  public toggleChristmasTheme(): void {
    const isCurrentlyChristmas =
      this.prefs.worldId === 'christmas' || this.prefs.festivalEvent === 'christmas';
    const nextWorldId: WorldId = isCurrentlyChristmas ? 'sanctuary' : 'christmas';
    const nextFestival: FestivalEventId = isCurrentlyChristmas ? 'none' : 'christmas';
    this.profile.prefs = {
      ...this.prefs,
      worldId: nextWorldId,
      festivalEvent: nextFestival,
    };
    if (this.world.state === 'READY') {
      this.world.weather = isCurrentlyChristmas ? 'clear' : 'snow';
    }
    this.audio.setEnvironmentMood(this.prefs.skyMode, nextWorldId);
    this.audio.unlock();
    if (!isCurrentlyChristmas) {
      this.audio.playFestivalChime();
      this.pushToast('Winter Wonderland active', 'event', 'Candy-cane gates, Santa’s sleigh & snowfall');
    } else {
      this.audio.playUiClick();
    }
    this.persistProfile();
    this.emitSnapshot();
  }

  public claimNewYearEvent(): { ok: boolean; message: string } {
    this.audio.unlock();
    if (this.profile.newYearUnlocked) {
      this.toggleNewYearTheme();
      return { ok: true, message: 'New Year 2027 is already unlocked forever!' };
    }
    const status = getNewYearEventStatus(Date.now(), this.profile.newYearUnlocked);
    if (!status.canClaim && !this.profile.developerMode) {
      return {
        ok: false,
        message:
          status.phase === 'upcoming'
            ? `Unlocks on 31-12-2026 (${status.countdownText} left).`
            : 'The New Year 2027 unlock window (31-12-2026 to 03-01-2027) has ended.',
      };
    }

    const inv = this.profile.inventory;
    this.profile.newYearUnlocked = true;
    this.profile.newYearUnlockedAt = new Date().toISOString();
    if (!inv.worlds.includes(NEW_YEAR_WORLD_ID)) {
      inv.worlds = [...inv.worlds, NEW_YEAR_WORLD_ID];
    }
    if (!inv.designs.includes(NEW_YEAR_KITE_ASSETS.designId)) {
      inv.designs = [...inv.designs, NEW_YEAR_KITE_ASSETS.designId];
    }
    for (const c of NEW_YEAR_KITE_ASSETS.colors) {
      if (!inv.colors.includes(c)) inv.colors = [...inv.colors, c];
    }
    if (!inv.patterns.includes(NEW_YEAR_KITE_ASSETS.patternId)) {
      inv.patterns = [...inv.patterns, NEW_YEAR_KITE_ASSETS.patternId];
    }
    if (!inv.borders.includes(NEW_YEAR_KITE_ASSETS.borderId)) {
      inv.borders = [...inv.borders, NEW_YEAR_KITE_ASSETS.borderId];
    }
    if (!inv.tails.includes(NEW_YEAR_KITE_ASSETS.tailId)) {
      inv.tails = [...inv.tails, NEW_YEAR_KITE_ASSETS.tailId];
    }

    this.profile.prefs = {
      ...this.prefs,
      worldId: NEW_YEAR_WORLD_ID,
      festivalEvent: NEW_YEAR_FESTIVAL_ID,
    };
    if (this.world.state === 'READY') {
      this.world.weather = 'clear';
    }
    this.audio.setEnvironmentMood(this.prefs.skyMode, NEW_YEAR_WORLD_ID);
    this.audio.playFestivalChime();
    triggerHaptic('achievement', this.prefs.vibrationEnabled);
    this.pushToast(
      'New Year 2027 Unlocked Forever!',
      'unlock',
      'Midnight Gala world & Starburst kite saved permanently',
    );
    this.persistProfile();
    this.emitSnapshot();
    return {
      ok: true,
      message: 'New Year 2027 unlocked forever and saved to your game!',
    };
  }

  public toggleNewYearTheme(): boolean {
    if (!this.profile.newYearUnlocked && !this.profile.developerMode) {
      return false;
    }
    const isCurrentlyNewYear =
      this.prefs.worldId === NEW_YEAR_WORLD_ID ||
      this.prefs.festivalEvent === NEW_YEAR_FESTIVAL_ID;
    const nextWorldId: WorldId = isCurrentlyNewYear ? 'sanctuary' : NEW_YEAR_WORLD_ID;
    const nextFestival: FestivalEventId = isCurrentlyNewYear ? 'none' : NEW_YEAR_FESTIVAL_ID;
    this.profile.prefs = {
      ...this.prefs,
      worldId: nextWorldId,
      festivalEvent: nextFestival,
    };
    if (this.world.state === 'READY') {
      this.world.weather = 'clear';
    }
    this.audio.setEnvironmentMood(this.prefs.skyMode, nextWorldId);
    this.audio.unlock();
    if (!isCurrentlyNewYear) {
      this.audio.playFestivalChime();
      this.pushToast('New Year 2027 active', 'event', 'Fireworks, Midnight Gala gates & Starburst kite');
    } else {
      this.audio.playUiClick();
    }
    this.persistProfile();
    this.emitSnapshot();
    return true;
  }

  public setGameMode(gameMode: GameModeId): void {
    this.profile.prefs = { ...this.prefs, gameMode };
    this.audio.unlock();
    this.audio.playUiClick();
    this.persistProfile();
    if (this.world.state === 'READY') {
      this.world = this.createInitialWorld('READY');
    }
    this.emitSnapshot();
  }

  public setGlowColor(colorId: KiteGlowColorId): void {
    this.profile.prefs = {
      ...this.prefs,
      glowColorId: colorId,
      glow: { ...this.prefs.glow, colorId },
    };
    this.audio.unlock();
    this.audio.playUiClick();
    this.persistProfile();
    this.emitSnapshot();
  }

  public updateGlowSettings(partial: Partial<GlowPreferences>): void {
    const nextGlow: GlowPreferences = { ...this.prefs.glow, ...partial };
    this.profile.prefs = {
      ...this.prefs,
      glowColorId: nextGlow.colorId,
      glow: nextGlow,
    };
    this.audio.unlock();
    this.audio.playUiClick();
    this.persistProfile();
    this.emitSnapshot();
  }

  public setFestivalEvent(festivalEvent: FestivalEventId): void {
    if (
      festivalEvent === NEW_YEAR_FESTIVAL_ID &&
      !this.profile.newYearUnlocked &&
      !this.profile.developerMode
    ) {
      this.pushToast(
        'New Year 2027 Locked',
        'event',
        'Unlock during 31-12-2026 to 03-01-2027 to keep forever',
      );
      return;
    }
    this.profile.prefs = { ...this.prefs, festivalEvent };
    this.audio.unlock();
    if (festivalEvent !== 'none') {
      this.audio.playFestivalChime();
      const def = FESTIVAL_EVENTS.find((f) => f.id === festivalEvent);
      this.pushToast(`${def?.name ?? 'Festival'} active`, 'event', def?.tagline);
    } else {
      this.audio.playUiClick();
    }
    this.persistProfile();
    this.emitSnapshot();
  }

  public updatePreferences(partial: Partial<Preferences>): void {
    this.profile.prefs = { ...this.prefs, ...partial };
    if (partial.aiRivalEnabled !== undefined && this.world.state === 'READY') {
      this.world.rival = createAiRival(this.prefs.aiRivalEnabled, this.profile.stats.totalRuns);
    }
    this.audio.unlock();
    this.audio.playUiClick();
    this.persistProfile();
    this.emitSnapshot();
  }

  public equipCustomization(partial: Partial<KiteCustomization>): void {
    this.profile.prefs = {
      ...this.prefs,
      customization: { ...this.prefs.customization, ...partial },
    };
    this.audio.unlock();
    this.audio.playUiClick();
    this.persistProfile();
    this.emitSnapshot();
  }

  // ---- Shop & Unlock API ----

  public purchaseItem(category: ShopCategory, itemId: string): { ok: boolean; message: string } {
    this.audio.unlock();
    const inv = this.profile.inventory;
    let cost = 0;
    let label = '';

    const isDevFree = this.profile.developerMode;

    if (
      isNewYearLockedItem(category, itemId) &&
      !this.profile.newYearUnlocked &&
      !isDevFree
    ) {
      return {
        ok: false,
        message: 'Unlock during the New Year 2027 event (31-12-2026 to 03-01-2027)!',
      };
    }

    if (category === 'designs') {
      const def = KITE_DESIGNS.find((d) => d.id === itemId);
      if (!def) return { ok: false, message: 'Item not found.' };
      if (inv.designs.includes(def.id)) return { ok: false, message: 'Already unlocked.' };
      cost = isDevFree ? 0 : def.cost;
      label = def.name;
      if (this.profile.coins < cost) return { ok: false, message: `Need ${cost} coins.` };
      this.profile.coins -= cost;
      inv.designs = [...inv.designs, def.id];
      this.profile.prefs.customization = { ...this.prefs.customization, designId: def.id };
    } else if (category === 'colors') {
      const def = KITE_BODY_COLORS.find((c) => c.hex === itemId);
      if (!def) return { ok: false, message: 'Color not found.' };
      if (inv.colors.includes(def.hex)) return { ok: false, message: 'Already unlocked.' };
      cost = isDevFree ? 0 : def.cost;
      label = def.name;
      if (this.profile.coins < cost) return { ok: false, message: `Need ${cost} coins.` };
      this.profile.coins -= cost;
      inv.colors = [...inv.colors, def.hex];
      this.profile.prefs.customization = { ...this.prefs.customization, bodyColor: def.hex };
    } else if (category === 'patterns') {
      const def = KITE_PATTERNS.find((p) => p.id === itemId);
      if (!def) return { ok: false, message: 'Pattern not found.' };
      if (inv.patterns.includes(def.id)) return { ok: false, message: 'Already unlocked.' };
      cost = isDevFree ? 0 : def.cost;
      label = def.name;
      if (this.profile.coins < cost) return { ok: false, message: `Need ${cost} coins.` };
      this.profile.coins -= cost;
      inv.patterns = [...inv.patterns, def.id];
      this.profile.prefs.customization = { ...this.prefs.customization, patternId: def.id };
    } else if (category === 'borders') {
      const def = KITE_BORDERS.find((b) => b.id === itemId);
      if (!def) return { ok: false, message: 'Border not found.' };
      if (inv.borders.includes(def.id)) return { ok: false, message: 'Already unlocked.' };
      cost = isDevFree ? 0 : def.cost;
      label = def.name;
      if (this.profile.coins < cost) return { ok: false, message: `Need ${cost} coins.` };
      this.profile.coins -= cost;
      inv.borders = [...inv.borders, def.id];
      this.profile.prefs.customization = { ...this.prefs.customization, borderId: def.id };
    } else if (category === 'tails') {
      const def = KITE_TAILS.find((t) => t.id === itemId);
      if (!def) return { ok: false, message: 'Tail not found.' };
      if (inv.tails.includes(def.id)) return { ok: false, message: 'Already unlocked.' };
      cost = isDevFree ? 0 : def.cost;
      label = def.name;
      if (this.profile.coins < cost) return { ok: false, message: `Need ${cost} coins.` };
      this.profile.coins -= cost;
      inv.tails = [...inv.tails, def.id];
      this.profile.prefs.customization = { ...this.prefs.customization, tailId: def.id };
    } else if (category === 'worlds') {
      const def = WORLDS.find((w) => w.id === itemId);
      if (!def) return { ok: false, message: 'World not found.' };
      if (inv.worlds.includes(def.id)) return { ok: false, message: 'Already unlocked.' };
      cost = isDevFree ? 0 : def.cost;
      label = def.name;
      if (this.profile.coins < cost) return { ok: false, message: `Need ${cost} coins.` };
      this.profile.coins -= cost;
      inv.worlds = [...inv.worlds, def.id];
      this.profile.prefs = { ...this.prefs, worldId: def.id };
      this.audio.setEnvironmentMood(this.prefs.skyMode, def.id);
    }

    this.audio.playPurchase();
    this.pushToast(
      isDevFree ? `Unlocked ${label} (Free)` : `Unlocked ${label}!`,
      'unlock',
    );
    this.persistProfile();
    this.emitSnapshot();
    return {
      ok: true,
      message: isDevFree ? `Unlocked ${label} for free!` : `Unlocked ${label}!`,
    };
  }

  public enableDeveloperMode(code: string): { ok: boolean; message: string } {
    this.audio.unlock();
    const cleaned = code.trim();
    if (!/^\d{4}$/.test(cleaned)) {
      return { ok: false, message: 'Enter a 4-digit PIN.' };
    }
    if (!isValidDeveloperCode(cleaned)) {
      return { ok: false, message: 'Invalid 4-digit developer PIN.' };
    }
    this.profile.developerMode = true;
    this.audio.playAchievement();
    triggerHaptic('achievement', this.prefs.vibrationEnabled);
    this.pushToast('Developer Mode Active', 'unlock', 'All skins, styles & worlds are free');
    this.persistProfile();
    this.emitSnapshot();
    return { ok: true, message: 'Developer mode enabled. All skins & items are free!' };
  }

  private ensureOwnedEquipment(): void {
    const inv = this.profile.inventory;
    const cust = this.profile.prefs.customization;
    const nextCust: KiteCustomization = {
      ...cust,
      designId: inv.designs.includes(cust.designId) ? cust.designId : (inv.designs[0] ?? 'classic'),
      bodyColor: inv.colors.includes(cust.bodyColor) ? cust.bodyColor : (inv.colors[0] ?? '#E05236'),
      patternId: inv.patterns.includes(cust.patternId) ? cust.patternId : (inv.patterns[0] ?? 'solid'),
      borderId: inv.borders.includes(cust.borderId) ? cust.borderId : (inv.borders[0] ?? 'none'),
      tailId: inv.tails.includes(cust.tailId) ? cust.tailId : (inv.tails[0] ?? 'ribbon'),
    };
    const nextWorld: WorldId = inv.worlds.includes(this.profile.prefs.worldId)
      ? this.profile.prefs.worldId
      : (inv.worlds[0] ?? 'sanctuary');
    const nextFestival: FestivalEventId =
      this.profile.prefs.festivalEvent === NEW_YEAR_FESTIVAL_ID && !this.profile.newYearUnlocked
        ? 'none'
        : this.profile.prefs.festivalEvent;
    this.profile.prefs = {
      ...this.profile.prefs,
      customization: nextCust,
      worldId: nextWorld,
      festivalEvent: nextFestival,
    };
    this.audio.setEnvironmentMood(this.profile.prefs.skyMode, nextWorld);
  }

  public disableDeveloperMode(): void {
    this.audio.unlock();
    this.profile.developerMode = false;
    this.ensureOwnedEquipment();
    this.audio.playUiClick();
    this.pushToast('Developer Mode Off', 'reward');
    this.persistProfile();
    this.emitSnapshot();
  }

  public unlockAllCoinItems(notify = true): void {
    this.profile.inventory = {
      designs: KITE_DESIGNS.map((d) => d.id),
      colors: KITE_BODY_COLORS.map((c) => c.hex),
      patterns: KITE_PATTERNS.map((p) => p.id),
      borders: KITE_BORDERS.map((b) => b.id),
      tails: KITE_TAILS.map((t) => t.id),
      worlds: WORLDS.map((w) => w.id),
    };
    this.profile.newYearUnlocked = true;
    this.profile.newYearUnlockedAt = this.profile.newYearUnlockedAt ?? new Date().toISOString();
    if (notify) {
      this.audio.unlock();
      this.audio.playAchievement();
      this.pushToast('All items unlocked!', 'unlock', 'Every kite, style, world & 2027 gala ready');
      this.persistProfile();
      this.emitSnapshot();
    }
  }

  public saveGameNow(): { ok: boolean; savedAt: string | null; message: string } {
    this.audio.unlock();
    if (this.persistTimer !== null) {
      window.clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    this.persistDirty = false;
    const ok = saveProfile(this.profile);
    this.storageAvailable = ok;
    if (ok) {
      this.audio.playUiClick();
      this.pushToast('Game Saved', 'reward', 'All progress, themes & unlocks saved locally');
      this.emitSnapshot();
      return { ok: true, savedAt: this.profile.lastSavedAt, message: 'Game saved on this device!' };
    }
    this.emitSnapshot();
    return {
      ok: false,
      savedAt: null,
      message: 'Browser storage is blocked. Use Export Backup to save a file.',
    };
  }

  public exportSaveBackup(): string {
    saveProfile(this.profile);
    return serializeProfileBackup(this.profile);
  }

  public importSaveBackup(raw: string): { ok: boolean; message: string } {
    this.audio.unlock();
    try {
      if (this.persistTimer !== null) {
        window.clearTimeout(this.persistTimer);
        this.persistTimer = null;
      }
      this.persistDirty = false;
      const recovered = parseImportedProfile(raw, this.prefs.reducedMotion);
      recovered.developerMode = this.profile.developerMode;
      this.profile = recovered;
      if (!this.profile.developerMode) {
        this.ensureOwnedEquipment();
      }
      const ok = saveProfile(this.profile);
      this.storageAvailable = ok;
      this.world.bestScore = this.profile.bestScore;
      this.world.rival = createAiRival(this.prefs.aiRivalEnabled, this.profile.stats.totalRuns);
      if (this.world.state === 'READY') {
        if (
          this.prefs.worldId === 'christmas' ||
          this.prefs.worldId === 'snow_mountain' ||
          this.prefs.worldId === 'northern_lights'
        ) {
          this.world.weather = 'snow';
        } else if (this.prefs.worldId === 'space') {
          this.world.weather = 'meteor_shower';
        } else {
          this.world.weather = 'clear';
        }
      }
      this.audio.applySettings(this.prefs.audio);
      this.audio.setEnvironmentMood(this.prefs.skyMode, this.prefs.worldId);
      this.audio.playAchievement();
      this.pushToast('Save Restored', 'unlock', 'Backup loaded and saved to this device');
      this.emitSnapshot();
      return { ok: true, message: 'Save backup restored and saved!' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid save file.';
      return { ok: false, message: msg };
    }
  }

  // ---- Rewards, Achievements, Daily & Missions ----

  public claimDailyReward(): boolean {
    const today = getTodayKey();
    if (this.profile.dailyReward.lastClaimDate === today) {
      return false;
    }
    const prevDate = this.profile.dailyReward.lastClaimDate;
    let nextStreak = 1;
    if (prevDate) {
      const prevMs = Date.parse(`${prevDate}T00:00:00Z`);
      const todayMs = Date.parse(`${today}T00:00:00Z`);
      const diffDays = Math.round((todayMs - prevMs) / 86400000);
      nextStreak = diffDays === 1 ? (this.profile.dailyReward.streak % 7) + 1 : 1;
    }
    const reward = DAILY_REWARD_DAYS[Math.max(0, Math.min(6, nextStreak - 1))];
    this.profile.coins += reward.coins;
    this.profile.dailyReward = {
      lastClaimDate: today,
      streak: nextStreak,
      totalClaimed: this.profile.dailyReward.totalClaimed + 1,
    };
    this.audio.unlock();
    this.audio.playAchievement();
    triggerHaptic('achievement', this.prefs.vibrationEnabled);
    this.pushToast(`+${reward.coins} coins`, 'reward', `Daily reward · Day ${nextStreak}`);
    this.persistProfile();
    this.emitSnapshot();
    return true;
  }

  public claimAchievement(id: string): boolean {
    if (this.profile.achievementsClaimed.includes(id)) return false;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return false;
    const progress = def.getProgress(
      this.profile.stats,
      this.profile.inventory.designs.length,
      this.profile.inventory.worlds.length,
    );
    if (progress < def.target) return false;

    this.profile.achievementsClaimed = [...this.profile.achievementsClaimed, def.id];
    this.profile.coins += def.rewardCoins;
    this.audio.unlock();
    this.audio.playAchievement();
    triggerHaptic('achievement', this.prefs.vibrationEnabled);
    this.pushToast(def.title, 'achievement', `+${def.rewardCoins} coins claimed`);
    this.persistProfile();
    this.emitSnapshot();
    return true;
  }

  public claimDailyMission(id: string): boolean {
    const today = getTodayKey();
    this.profile.missions = sanitizeMissionProgress(this.profile.missions, today);
    if (this.profile.missions.dailyClaimed.includes(id)) return false;
    const def = getDailyMissionsForDate(today).find((m) => m.id === id);
    if (!def) return false;
    const prog = this.profile.missions.dailyCounters[def.metric] ?? 0;
    if (prog < def.target) return false;

    this.profile.missions.dailyClaimed = [...this.profile.missions.dailyClaimed, def.id];
    this.profile.coins += def.rewardCoins;
    this.audio.unlock();
    this.audio.playAchievement();
    triggerHaptic('achievement', this.prefs.vibrationEnabled);
    this.pushToast('Mission complete!', 'mission', `+${def.rewardCoins} coins`);
    this.persistProfile();
    this.emitSnapshot();
    return true;
  }

  public claimGeneralQuest(id: string): boolean {
    if (this.profile.missions.generalClaimed.includes(id)) return false;
    const def = GENERAL_QUESTS.find((q) => q.id === id);
    if (!def) return false;
    const prog = def.unlockCheck(this.profile.stats, this.profile.inventory.designs.length);
    if (prog < def.target) return false;

    this.profile.missions.generalClaimed = [...this.profile.missions.generalClaimed, def.id];
    this.profile.coins += def.rewardCoins;
    this.audio.unlock();
    this.audio.playAchievement();
    triggerHaptic('achievement', this.prefs.vibrationEnabled);
    this.pushToast('Quest complete!', 'mission', `+${def.rewardCoins} coins`);
    this.persistProfile();
    this.emitSnapshot();
    return true;
  }

  public claimFestivalMission(id: string): boolean {
    if (this.profile.missions.festivalClaimed.includes(id)) return false;
    const def = FESTIVAL_MISSIONS.find((m) => m.id === id);
    if (!def) return false;
    if (def.check(this.profile.stats) < def.target) return false;

    this.profile.missions.festivalClaimed = [...this.profile.missions.festivalClaimed, def.id];
    this.profile.coins += def.rewardCoins;
    this.audio.unlock();
    this.audio.playFestivalChime();
    triggerHaptic('achievement', this.prefs.vibrationEnabled);
    this.pushToast('Festival reward!', 'event', `+${def.rewardCoins} coins`);
    this.persistProfile();
    this.emitSnapshot();
    return true;
  }

  public claimCollectionReward(id: string): boolean {
    if (this.profile.collectionRewardsClaimed.includes(id)) return false;
    const def = COLLECTION_MILESTONES.find((m) => m.id === id);
    if (!def) return false;
    if (this.profile.inventory.designs.length < def.target) return false;

    this.profile.collectionRewardsClaimed = [...this.profile.collectionRewardsClaimed, def.id];
    this.profile.coins += def.rewardCoins;
    this.audio.unlock();
    this.audio.playAchievement();
    triggerHaptic('achievement', this.prefs.vibrationEnabled);
    this.pushToast(def.label, 'reward', `+${def.rewardCoins} coins claimed`);
    this.persistProfile();
    this.emitSnapshot();
    return true;
  }

  public upgradeKiteCosmetic(designId: KiteDesignId): { ok: boolean; message: string } {
    if (!this.profile.inventory.designs.includes(designId)) {
      return { ok: false, message: 'Unlock this kite first.' };
    }
    const current = this.profile.kiteUpgrades[designId] ?? 0;
    if (current >= 5) return { ok: false, message: 'Max cosmetic polish reached!' };
    const cost = this.profile.developerMode ? 0 : 40 + current * 35;
    if (this.profile.coins < cost) return { ok: false, message: `Need ${cost} coins.` };
    this.profile.coins -= cost;
    this.profile.kiteUpgrades = { ...this.profile.kiteUpgrades, [designId]: current + 1 };
    this.audio.unlock();
    this.audio.playPurchase();
    this.pushToast(`Kite polish Lv.${current + 1}`, 'unlock', 'Purely cosmetic shine upgraded');
    this.persistProfile();
    this.emitSnapshot();
    return { ok: true, message: `Upgraded to Lv.${current + 1}!` };
  }

  public resetAllProgress(): void {
    if (this.persistTimer !== null) {
      window.clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    this.persistDirty = false;
    clearAllProgress();
    this.profile = createDefaultProfile(getSystemReducedMotion());
    this.audio.applySettings(this.profile.prefs.audio);
    this.audio.setEnvironmentMood(this.prefs.skyMode, this.prefs.worldId);
    this.world = this.createInitialWorld('READY');
    this.pushToast('Progress reset', 'reward', 'Fresh kite journey started');
    this.emitSnapshot();
  }

  private checkMilestoneWorldUnlocks(notify: boolean): void {
    for (const w of WORLDS) {
      if (!this.profile.inventory.worlds.includes(w.id) && w.unlockCheck(this.profile.stats)) {
        this.profile.inventory.worlds = [...this.profile.inventory.worlds, w.id];
        if (notify) {
          this.pushToast(`${w.name} unlocked!`, 'unlock', 'Available in Worlds');
        }
      }
    }
  }

  // ---- Core Loop & Simulation ----

  private performFlap(): void {
    if (this.world.state !== 'PLAYING' || this.world.lastFlapCooldown > 0) return;
    const design = resolveKiteDesign(this.prefs.customization.designId);
    applyFlapImpulse(this.world.player, this.prefs.controlSensitivity, design.liftMul);
    this.world.lastFlapCooldown = GAME_CONFIG.MIN_FLAP_INTERVAL_S;
    this.audio.playFlap();
    triggerHaptic('flap', this.prefs.vibrationEnabled);
    this.spawnFlapPuffs();

    const applyGlow =
      this.prefs.glow.enabled &&
      (this.prefs.skyMode === 'night' || this.prefs.glow.allowOutsideNight);
    const ringColor = applyGlow
      ? resolveGlowColors(
          this.prefs.glow.colorId,
          this.world.elapsedTime,
          this.prefs.reducedMotion,
          this.prefs.glow.style === 'dual' || this.prefs.glow.style === 'gradient'
            ? this.prefs.glow.secondaryColorId
            : undefined,
        ).core
      : this.prefs.skyMode === 'dust'
        ? 'rgba(255, 224, 174, 0.85)'
        : 'rgba(255, 252, 240, 0.8)';
    this.spawnAirRing(this.world.player.x - 2, this.world.player.y + 8, 28, 0.3, ringColor);
  }

  private startLoop(): void {
    if (this.rafId !== null || this.disposed) return;
    this.lastTimestamp = 0;
    const tick = (now: number) => {
      if (this.disposed) return;
      if (this.lastTimestamp === 0) {
        this.lastTimestamp = now;
      }
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const clampedDt = clamp(rawDt, 0, GAME_CONFIG.MAX_FRAME_DT_S);
      this.lastFrameDt = clampedDt;

      // Rolling FPS & adaptive visual quality
      if (rawDt > 0.001 && rawDt < 0.25) {
        const instFps = 1 / rawDt;
        this.world.rollingFps = this.world.rollingFps * 0.92 + instFps * 0.08;
        this.world.frameTimeMs = this.world.frameTimeMs * 0.92 + rawDt * 1000 * 0.08;
        this.world.effectiveQuality = stepPerformanceQuality(
          this.prefs.qualityMode,
          this.world.rollingFps,
          this.world.effectiveQuality,
        );
      }

      this.update(clampedDt);
      this.renderer.render(
        this.world,
        this.viewport,
        this.prefs,
        this.debugEnabled,
        this.lastFrameDt,
      );

      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private update(dt: number): void {
    if (this.world.state === 'PAUSED' || this.world.state === 'INITIALIZING') return;
    this.world.elapsedTime += dt;

    if (this.world.state === 'READY') {
      this.updateReadyIdle(dt);
      return;
    }

    if (this.world.state === 'GAME_OVER') {
      if (this.world.gameOverGuardTimer > 0) {
        this.world.gameOverGuardTimer = Math.max(0, this.world.gameOverGuardTimer - dt);
      }
      if (this.world.hitstopTimer > 0) {
        this.world.hitstopTimer = Math.max(0, this.world.hitstopTimer - dt);
      } else {
        this.updateCrashTumble(dt);
      }
      this.updateEffects(dt);
      return;
    }

    if (this.world.lastFlapCooldown > 0) {
      this.world.lastFlapCooldown = Math.max(0, this.world.lastFlapCooldown - dt);
    }

    if (this.world.resumeCountdown > 0) {
      this.world.resumeCountdown = Math.max(0, this.world.resumeCountdown - dt);
      const nextInt = Math.ceil((this.world.resumeCountdown / GAME_CONFIG.RESUME_COUNTDOWN_S) * 3);
      if (nextInt > 0 && nextInt < this.lastCountdownInt) {
        this.lastCountdownInt = nextInt;
        this.audio.playCountdownTick(false);
      } else if (this.world.resumeCountdown === 0) {
        this.lastCountdownInt = 0;
        this.audio.playCountdownTick(true);
        this.emitSnapshot();
      }
      this.updateEffects(dt);
      return;
    }

    if (this.world.hitstopTimer > 0) {
      this.world.hitstopTimer = Math.max(0, this.world.hitstopTimer - dt);
      this.updateEffects(dt);
      return;
    }

    this.accumulator += dt;
    let steps = 0;
    while (this.accumulator >= GAME_CONFIG.FIXED_DT_S && steps < GAME_CONFIG.MAX_CATCHUP_STEPS) {
      this.fixedStep(GAME_CONFIG.FIXED_DT_S);
      this.accumulator -= GAME_CONFIG.FIXED_DT_S;
      steps += 1;
      if (this.world.state !== 'PLAYING') {
        this.accumulator = 0;
        break;
      }
    }
    if (steps >= GAME_CONFIG.MAX_CATCHUP_STEPS) {
      this.accumulator = 0;
    }

    this.updateEffects(dt);
  }

  private updateReadyIdle(dt: number): void {
    const p = this.world.player;
    this.world.readyBobTime += dt;
    const amp = this.prefs.reducedMotion ? 0 : GAME_CONFIG.READY_BOB_AMPLITUDE_PX;
    p.y =
      GAME_CONFIG.PLAYER_START_Y +
      Math.sin(this.world.readyBobTime * GAME_CONFIG.READY_BOB_SPEED_RAD_S) * amp;
    p.rotation = this.prefs.reducedMotion
      ? 0
      : Math.cos(this.world.readyBobTime * GAME_CONFIG.READY_BOB_SPEED_RAD_S) * 0.08;
    p.wingPhase += dt * 6;
    p.squashY = 1;
    this.world.scrollDistance += (this.prefs.reducedMotion ? 16 : 52) * dt;
    this.updateRibbon(dt, 90);

    p.blinkTimer -= dt;
    if (p.blinkTimer <= 0) {
      p.isBlinking = !p.isBlinking;
      p.blinkTimer = p.isBlinking ? 0.13 : 2.6 + Math.random() * 2.2;
    }
  }

  private updateCrashTumble(dt: number): void {
    if (this.world.crashLanded || this.world.deathReason === 'time_up') {
      return;
    }
    if (this.prefs.reducedMotion) {
      this.world.crashLanded = true;
      return;
    }
    const p = this.world.player;
    const floorY = computeTumbleFloorY(p, this.world.obstacles);
    if (p.y < floorY) {
      p.vy = clamp(p.vy + GAME_CONFIG.GRAVITY_PX_S2 * 0.85 * dt, -260, 540);
      p.y = Math.min(floorY, p.y + p.vy * dt);
      p.rotation = Math.min(1.18, p.rotation + 4.2 * dt);
      if (p.y >= floorY) {
        this.world.crashLanded = true;
        this.spawnGroundDust();
      }
    } else {
      p.y = floorY;
      this.world.crashLanded = true;
    }
  }

  private fixedStep(dt: number): void {
    const w = this.world;
    const modeDef = getGameModeDef(this.prefs.gameMode);

    w.runTimeS += dt;
    if (w.timeRemainingS !== null) {
      w.timeRemainingS = Math.max(0, w.timeRemainingS - dt);
      if (w.timeRemainingS <= 0) {
        this.triggerGameOver('time_up');
        return;
      }
    }

    // Record compact ghost sample for personal-best replay
    if (
      w.runTimeS >= w.ghostNextSampleAt &&
      w.ghostSamplesRecorded.length < GAME_CONFIG.GHOST_MAX_SAMPLES
    ) {
      w.ghostSamplesRecorded.push({
        t: w.runTimeS,
        y: w.player.y,
        r: w.player.rotation,
      });
      w.ghostNextSampleAt = w.runTimeS + GAME_CONFIG.GHOST_SAMPLE_INTERVAL_S;
    }

    let hudDirty = false;

    // Tick Phase 4 active ability cooldowns & durations
    if (w.abilityCooldownS > 0) {
      w.abilityCooldownS = Math.max(0, w.abilityCooldownS - dt);
    }
    if (w.abilityActiveRemainingS > 0) {
      w.abilityActiveRemainingS = Math.max(0, w.abilityActiveRemainingS - dt);
      if (w.abilityActiveRemainingS === 0) {
        w.abilityActiveId = null;
        w.scoreMultiplier = 1;
        hudDirty = true;
      }
    }
    if (w.portalWarpTimer > 0) {
      w.portalWarpTimer = Math.max(0, w.portalWarpTimer - dt);
    }
    if (w.dashTrailTimer > 0) {
      w.dashTrailTimer = Math.max(0, w.dashTrailTimer - dt);
    }
    if (w.cycloneEscapeTimer > 0) {
      w.cycloneEscapeTimer = Math.max(0, w.cycloneEscapeTimer - dt);
    }
    if (w.goldenSkyActive && w.runTimeS > 1.5 && !this.profile.secretsDiscovered.includes('sec_golden_sky')) {
      this.discoverSecret('sec_golden_sky');
    }

    // Tick active power-ups
    for (let i = w.activePowerUps.length - 1; i >= 0; i -= 1) {
      w.activePowerUps[i].remaining -= dt;
      if (w.activePowerUps[i].remaining <= 0) {
        w.activePowerUps.splice(i, 1);
        hudDirty = true;
      }
    }
    const hasSlowMo = w.activePowerUps.some((p) => p.type === 'slow_mo') || w.abilityActiveId === 'time_warp';
    const hasBoost = w.activePowerUps.some((p) => p.type === 'wind_boost') || w.abilityActiveId === 'dash';
    const hasMagnet = w.activePowerUps.some((p) => p.type === 'magnet');
    const hasDoubleCoins = w.activePowerUps.some((p) => p.type === 'double_coins');
    const hasEnergyBubble = w.abilityActiveId === 'energy_bubble';
    const isWindSurfing = w.abilityActiveId === 'wind_surf';

    // Survival, endless_wind, ultimate_endless & master_pilot ramp difficulty smoothly over time too
    if (
      this.prefs.gameMode === 'survival' ||
      this.prefs.gameMode === 'endless_wind' ||
      this.prefs.gameMode === 'ultimate_endless' ||
      this.prefs.gameMode === 'master_pilot'
    ) {
      const adaptiveDelta = this.prefs.adaptiveDifficultyEnabled ? this.profile.adaptiveState.difficultyDelta : 0;
      w.difficulty = computeDifficulty(w.score, this.prefs.gameMode, this.prefs.difficultyAdjust, w.runTimeS, adaptiveDelta);
      this.audio.setDifficultyTier(w.difficulty.tier);
    }

    // Event banner decay
    if (w.activeEventBannerTimer > 0) {
      w.activeEventBannerTimer = Math.max(0, w.activeEventBannerTimer - dt);
      if (w.activeEventBannerTimer === 0) {
        w.activeEventBanner = null;
        hudDirty = true;
      }
    }

    // Random environment mode cycles skies & weather smoothly
    if (this.prefs.gameMode === 'random_env') {
      w.envCycleTimer -= dt;
      if (w.envCycleTimer <= 0) {
        w.envCycleTimer = 15;
        const cycleSkies: SkyMode[] = ['day', 'dust', 'night'];
        const nextSky = cycleSkies[(cycleSkies.indexOf(this.prefs.skyMode) + 1) % cycleSkies.length];
        this.profile.prefs = { ...this.prefs, skyMode: nextSky, worldId: 'sanctuary' };
        this.audio.setEnvironmentMood(nextSky, 'sanctuary');
        this.setEventBanner(`Sky shifted: ${nextSky.toUpperCase()}`, 2.4);
        hudDirty = true;
      }
    }

    // Weather transitions & thunderstorm lightning
    w.weatherTimer -= dt;
    if (w.lightningFlash > 0) {
      w.lightningFlash = Math.max(0, w.lightningFlash - dt * 2.8);
    }
    if (w.weather === 'thunderstorm' && Math.random() < dt * 0.16 && w.lightningFlash <= 0) {
      w.lightningFlash = 1;
      this.audio.playLightning();
    }
    if (w.weatherTimer <= 0) {
      const atmo = computeAtmosphere(w.score, this.prefs.skyMode, this.prefs.worldId);
      w.weather = w.nextWeather;
      w.nextWeather = pickNextWeather(w.weather, atmo.isNight, this.prefs.worldId);
      w.weatherTimer = this.prefs.gameMode === 'weather_survival' ? 12 : GAME_CONFIG.WEATHER_CYCLE_S;
      this.setEventBanner(`Weather: ${WEATHER_META[w.weather].label}`, 2.5);
      hudDirty = true;
    }

    // Dynamic wind gusts (gentle & readable)
    const wxWind = WEATHER_META[w.weather].windMul;
    if (w.wind.gustTimer > 0) {
      w.wind.gustTimer = Math.max(0, w.wind.gustTimer - dt);
      if (w.wind.gustTimer === 0) {
        w.wind.gustForceY = 0;
        w.wind.label = w.weather === 'strong_wind' ? 'Strong Wind' : 'Steady Breeze';
      }
    } else if (
      (this.prefs.gameMode === 'endless_wind' || w.weather === 'strong_wind' || w.weather === 'thunderstorm') &&
      Math.random() < dt * 0.08
    ) {
      const up = Math.random() < 0.5;
      w.wind.gustTimer = GAME_CONFIG.GUST_DURATION_S;
      w.wind.gustForceY = up ? -85 : 85;
      w.wind.label = up ? 'Updraft Gust' : 'Downdraft Gust';
      this.audio.playWindGust(up ? 'up' : 'down');
    }
    w.wind.strength = clamp(0.2 + w.difficulty.level * 0.35 + Math.abs(wxWind) * 0.6 + (w.wind.gustTimer > 0 ? 0.25 : 0), 0.1, 1);
    w.wind.directionY = clamp((w.wind.gustForceY / 110) + (w.inCycloneDirection === 'up' ? -0.6 : w.inCycloneDirection === 'down' ? 0.6 : 0), -1, 1);

    // Coin rain bonus spawner
    if (w.coinRainTimer > 0) {
      w.coinRainTimer = Math.max(0, w.coinRainTimer - dt);
      if (Math.random() < dt * 3.8 && w.coins.length < 28) {
        const y = 76 + Math.random() * (GAME_CONFIG.PLAYFIELD_BOTTOM - 160);
        w.coins.push({
          id: w.nextCoinId,
          x: Math.max(GAME_CONFIG.LOGICAL_WIDTH, this.viewport.viewMaxX) + 18,
          y,
          baseY: y,
          radius: GAME_CONFIG.COIN_RADIUS,
          value: Math.random() < 0.2 ? 3 : 1,
          phase: Math.random() * Math.PI * 2,
          collected: false,
          magnetized: false,
        });
        w.nextCoinId += 1;
      }
    }

    // Tempest Guardian Boss encounter
    if (w.boss.active) {
      w.boss.remainingS = Math.max(0, w.boss.remainingS - dt);
      w.boss.phase += dt * 2.4;
      const targetX = Math.min(GAME_CONFIG.LOGICAL_WIDTH - 48, this.viewport.viewMaxX - 52);
      w.boss.x += (targetX - w.boss.x) * clamp(dt * 3, 0, 1);
      w.boss.y = 280 + Math.sin(w.boss.phase) * 145;
      w.boss.pulseCooldown -= dt;
      if (w.boss.pulseCooldown <= 0) {
        w.boss.pulseCooldown = 2.6;
        const pushDir = w.player.y < w.boss.y ? -95 : 95;
        w.player.vy = clamp(w.player.vy + pushDir, GAME_CONFIG.MAX_UP_VELOCITY_PX_S, GAME_CONFIG.MAX_DOWN_VELOCITY_PX_S);
        this.spawnAirRing(w.boss.x, w.boss.y, 120, 0.55, '#FF8FA3');
        this.audio.playWindGust(pushDir < 0 ? 'up' : 'down');
      }
      if (w.boss.remainingS <= 0) {
        w.boss.active = false;
        w.boss.defeatedCount += 1;
        w.bossesSurvivedRun += 1;
        const reward = Math.round(GAME_CONFIG.BOSS_REWARD_COINS * (hasDoubleCoins ? 2 : 1));
        w.runCoins += reward;
        this.profile.coins += reward;
        this.persistProfile();
        this.audio.playAchievement();
        this.spawnScorePop(w.player.x + 20, w.player.y - 36, `Boss Cleared +${reward}`, 'boss');
        this.setEventBanner(`Tempest Guardian outlasted! +${reward} coins`, 3);
        hudDirty = true;
      }
    } else if (this.prefs.gameMode !== 'zen' && this.prefs.gameMode !== 'practice') {
      const firstBossScore = this.prefs.gameMode === 'boss_rush' ? 4 : GAME_CONFIG.BOSS_START_SCORE;
      const nextThreshold = firstBossScore + w.boss.defeatedCount * (this.prefs.gameMode === 'boss_rush' ? 8 : 18);
      if (w.score >= nextThreshold) {
        w.boss.active = true;
        w.boss.id += 1;
        w.boss.remainingS = GAME_CONFIG.BOSS_DURATION_S;
        w.boss.durationS = GAME_CONFIG.BOSS_DURATION_S;
        w.boss.x = Math.max(GAME_CONFIG.LOGICAL_WIDTH, this.viewport.viewMaxX) + 80;
        w.boss.pulseCooldown = 1.8;
        this.audio.playBossWarning();
        this.setEventBanner('Tempest Guardian approaches!', 2.6);
        hudDirty = true;
      }
    }

    const customChallenge =
      this.prefs.gameMode === 'custom_challenge' && this.profile.activeCustomChallengeId
        ? this.profile.customChallenges.find((c) => c.id === this.profile.activeCustomChallengeId) ?? null
        : null;
    const distortionMul =
      this.prefs.gameMode === 'time_distortion'
        ? 0.8 + 0.34 * Math.sin(w.runTimeS * 0.85)
        : 1;
    const hasShield = w.activePowerUps.some((p) => p.type === 'shield') || hasEnergyBubble;
    const pzEffect = computePressureZoneEffects(w.player, w.pressureZones, hasShield);
    const dashSpeedMul = w.abilityActiveId === 'dash' ? 1.48 : 1;
    const speedMul =
      (hasSlowMo ? GAME_CONFIG.SLOW_MO_FACTOR : 1) *
      (hasBoost ? GAME_CONFIG.BOOST_SPEED_FACTOR : 1) *
      (customChallenge ? customChallenge.speedMul : 1) *
      distortionMul *
      pzEffect.speedMul *
      dashSpeedMul;
    const speed = w.difficulty.speed * speedMul;

    // Extended existing cyclone evaluation (shield & energy bubble resist cyclone push)
    const cycloneState = computeCycloneForceY(w.player, w.cyclones, hasShield);
    if (cycloneState.enteredCyclone) {
      cycloneState.enteredCyclone.entered = true;
      const pan = clamp((cycloneState.enteredCyclone.x - w.player.x) / 260, -1, 1);
      this.audio.playWindGust(cycloneState.enteredCyclone.direction, pan);
      triggerHaptic('cyclone', this.prefs.vibrationEnabled);
      const label =
        cycloneState.enteredCyclone.variant === 'giant'
          ? 'GIANT CYCLONE!'
          : cycloneState.enteredCyclone.variant === 'extreme'
            ? 'EXTREME!'
            : cycloneState.enteredCyclone.variant === 'storm'
              ? 'STORM!'
              : cycloneState.enteredCyclone.direction === 'up'
                ? 'Updraft'
                : 'Downdraft';
      this.spawnScorePop(w.player.x + 18, w.player.y - 24, label, 'cyclone');
    }
    w.inCycloneDirection = cycloneState.direction;

    w.turbulencePhase += dt * (1.8 + w.wind.strength * 2.2);
    const turbulenceAccel =
      Math.sin(w.turbulencePhase) *
      GAME_CONFIG.TURBULENCE_MAX_ACCEL_PX_S2 *
      Math.max(0, w.difficulty.level - 0.15) *
      (isWindSurfing ? 0.15 : 1);
    const prevPlayerX = w.player.x;
    const prevPlayerY = w.player.y;
    const gravityMul = this.prefs.gameMode === 'zen' ? 0.8 : hasSlowMo ? 0.85 : 1;
    stepPlayerPhysics(w.player, dt, gravityMul, w.wind.directionY, turbulenceAccel, isWindSurfing);
    const totalEnvForceY = cycloneState.forceY + w.wind.gustForceY + pzEffect.forceY;
    if (totalEnvForceY !== 0) {
      w.player.vy = clamp(
        w.player.vy + totalEnvForceY * dt,
        GAME_CONFIG.MAX_UP_VELOCITY_PX_S,
        GAME_CONFIG.MAX_DOWN_VELOCITY_PX_S,
      );
    }

    // Update AI Rival kite smoothly
    if (w.rival.active) {
      stepAiRival(w.rival, w.obstacles, dt, this.prefs.aiDifficulty, w.elapsedTime);
    }

    // Spawn custom cosmetic particle trail while flying
    if (
      !this.prefs.reducedMotion &&
      w.effectiveQuality !== 'low' &&
      this.prefs.customization.particleTrail !== 'none' &&
      Math.random() < dt * (w.abilityActiveId === 'dash' ? 28 : 16)
    ) {
      this.spawnTrailParticle(this.prefs.customization.particleTrail);
    }

    // Snapshot obstacle bounds before advancing so swept CCD catches high-speed tunneling
    const obsCount = w.obstacles.length;
    this.prevObstacleXs.length = obsCount;
    this.prevTopBottomYs.length = obsCount;
    this.prevBottomTopYs.length = obsCount;

    // Advance scrolling world, distance, pressure zones, obstacles & cyclones
    w.scrollDistance += speed * dt;
    w.distanceMeters = Math.floor(w.scrollDistance / 36);
    for (let i = 0; i < w.pressureZones.length; i += 1) {
      w.pressureZones[i].x -= speed * dt;
    }
    for (let i = 0; i < obsCount; i += 1) {
      const obs = w.obstacles[i];
      this.prevObstacleXs[i] = obs.x;
      this.prevTopBottomYs[i] = obs.topBottomY;
      this.prevBottomTopYs[i] = obs.bottomTopY;
      obs.x -= speed * dt;
      updateObstacleBehavior(obs, w.elapsedTime);
      if (obs.clearFlash > 0) {
        obs.clearFlash = Math.max(0, obs.clearFlash - dt * 2.1);
      }
    }

    // Authoritative boundary & continuous obstacle collision check BEFORE pickups & scoring
    const boundaryHit = checkBoundaryCollision(w.player);
    if (boundaryHit.collided) {
      if (modeDef.allowSoftBounce || hasBoost || w.player.invulnerableTimer > 0) {
        if (boundaryHit.reason === 'ground') {
          w.player.y = GAME_CONFIG.PLAYFIELD_BOTTOM - w.player.hitboxRadius - 2;
          w.player.vy = -340;
        } else {
          w.player.y = GAME_CONFIG.CEILING_Y + w.player.hitboxRadius + 2;
          w.player.vy = 110;
        }
        if (this.prefs.gameMode === 'time_attack' && w.player.invulnerableTimer <= 0) {
          w.timeRemainingS = Math.max(0, (w.timeRemainingS ?? 0) - 3);
          w.player.invulnerableTimer = 1.1;
          this.spawnScorePop(w.player.x, w.player.y - 24, '-3s', 'best');
        }
      } else if (w.lives > 1) {
        w.lives -= 1;
        this.recenterKiteToMiddle(-120, 1.6);
        this.audio.playShieldBreak();
        triggerHaptic('powerup', this.prefs.vibrationEnabled);
        this.spawnAirRing(w.player.x, w.player.y, 52, 0.45, '#FF6B6B');
        this.spawnScorePop(w.player.x, w.player.y - 24, `${w.lives} ${w.lives === 1 ? 'Heart' : 'Hearts'} Left!`, 'best');
        hudDirty = true;
      } else {
        w.lives = 0;
        if (boundaryHit.reason === 'ground') {
          w.player.y = GAME_CONFIG.PLAYFIELD_BOTTOM - w.player.hitboxRadius;
          w.crashLanded = true;
        } else {
          w.player.y = GAME_CONFIG.CEILING_Y + w.player.hitboxRadius;
        }
        this.triggerGameOver(boundaryHit.reason ?? 'ground', boundaryHit);
        return;
      }
    }

    const obstacleHit = checkObstacleCollisionSwept(
      prevPlayerX,
      prevPlayerY,
      w.player.x,
      w.player.y,
      w.player.hitboxRadius,
      w.player.invulnerableTimer,
      w.obstacles,
      this.prevObstacleXs,
      this.prevTopBottomYs,
      this.prevBottomTopYs,
    );
    if (obstacleHit.collided) {
      const shieldIdx = w.activePowerUps.findIndex((p) => p.type === 'shield');
      if (shieldIdx >= 0) {
        w.activePowerUps.splice(shieldIdx, 1);
        resolveObstacleContact(w.player, obstacleHit, w.obstacles);
        w.player.invulnerableTimer = 1.35;
        this.audio.playShieldBreak();
        this.spawnAirRing(w.player.x, w.player.y, 58, 0.45, '#6AE4FF');
        this.spawnScorePop(w.player.x, w.player.y - 24, 'Shield Saved!', 'power');
        hudDirty = true;
      } else if (hasEnergyBubble || hasBoost) {
        // Energy Bubble or Boost glides safely through with brief grace
        w.player.invulnerableTimer = 0.65;
        this.spawnAirRing(w.player.x, w.player.y, 48, 0.35, hasEnergyBubble ? '#7CEEFF' : '#FFB833');
      } else if (modeDef.allowSoftBounce) {
        resolveObstacleContact(w.player, obstacleHit, w.obstacles);
        w.player.invulnerableTimer = 1.1;
        w.player.vy = resolveBounceVelocity(obstacleHit);
        if (this.prefs.gameMode === 'time_attack') {
          w.timeRemainingS = Math.max(0, (w.timeRemainingS ?? 0) - 5);
          this.spawnScorePop(w.player.x, w.player.y - 24, '-5s', 'best');
        } else {
          this.spawnScorePop(w.player.x, w.player.y - 24, 'Bounce', 'center');
        }
        hudDirty = true;
      } else if (w.lives > 1) {
        w.lives -= 1;
        this.recenterKiteToMiddle(-120, 1.6);
        this.audio.playShieldBreak();
        triggerHaptic('powerup', this.prefs.vibrationEnabled);
        this.spawnAirRing(w.player.x, w.player.y, 56, 0.45, '#FF6B6B');
        this.spawnScorePop(w.player.x, w.player.y - 24, `${w.lives} ${w.lives === 1 ? 'Heart' : 'Hearts'} Left!`, 'best');
        hudDirty = true;
      } else {
        w.lives = 0;
        resolveObstacleContact(w.player, obstacleHit, w.obstacles);
        this.triggerGameOver('obstacle', obstacleHit);
        return;
      }
    }
    for (let i = 0; i < w.cyclones.length; i += 1) {
      const c = w.cyclones[i];
      c.x -= speed * dt;
      if (c.swayAmp > 0) {
        c.y = clamp(
          c.baseY + Math.sin(w.elapsedTime * c.swaySpeed + c.phase) * c.swayAmp,
          GAME_CONFIG.CEILING_Y + c.radiusY + 18,
          GAME_CONFIG.PLAYFIELD_BOTTOM - c.radiusY - 18,
        );
      }
      if (c.entered && !c.survivedRewarded && w.player.x > c.x + c.radiusX + 8) {
        c.survivedRewarded = true;
        w.cyclonesSurvivedRun += 1;
        w.cycloneEscapeTimer = 1.6;
        const reward =
          c.variant === 'giant'
            ? GAME_CONFIG.CYCLONE_GIANT_REWARD
            : c.variant === 'extreme'
              ? GAME_CONFIG.CYCLONE_EXTREME_REWARD
              : c.variant === 'storm'
                ? GAME_CONFIG.CYCLONE_STORM_REWARD
                : GAME_CONFIG.CYCLONE_SURVIVE_REWARD;
        if (c.variant === 'giant') {
          this.discoverSecret('sec_giant_cyclone');
        }
        const earned = Math.round(
          (reward + GAME_CONFIG.CYCLONE_ESCAPE_BONUS) * (hasDoubleCoins ? 2 : 1),
        );
        w.runCoins += earned;
        this.profile.coins += earned;
        this.schedulePersistProfile();
        this.spawnScorePop(w.player.x + 12, w.player.y - 34, `Escaped +${earned}`, 'cyclone');
        this.audio.playCoin(earned);
        hudDirty = true;
      }
    }

    // Special event items update & collection
    for (let i = 0; i < w.specialEvents.length; i += 1) {
      const ev = w.specialEvents[i];
      if (ev.collected) continue;
      ev.x -= speed * dt;
      ev.y = ev.baseY + Math.sin(w.elapsedTime * 2.6 + ev.phase) * 6;
      const d = Math.hypot(w.player.x - ev.x, w.player.y - ev.y);
      if (d <= w.player.hitboxRadius + ev.radius + 4) {
        ev.collected = true;
        this.collectSpecialEvent(ev, hasDoubleCoins);
        hudDirty = true;
      }
    }

    // Coins update & collection
    for (let i = 0; i < w.coins.length; i += 1) {
      const coin = w.coins[i];
      if (coin.collected) continue;
      coin.x -= speed * dt;
      coin.y = coin.baseY + Math.sin(w.elapsedTime * 3.2 + coin.phase) * 5;

      if (hasMagnet) {
        const dx = w.player.x - coin.x;
        const dy = w.player.y - coin.y;
        const dist = Math.hypot(dx, dy);
        if (dist < GAME_CONFIG.MAGNET_RANGE_PX && dist > 1) {
          coin.magnetized = true;
          coin.x += (dx / dist) * GAME_CONFIG.MAGNET_PULL_SPEED_PX_S * dt;
          coin.baseY += (dy / dist) * GAME_CONFIG.MAGNET_PULL_SPEED_PX_S * dt;
          coin.y = coin.baseY;
        }
      }

      const d = Math.hypot(w.player.x - coin.x, w.player.y - coin.y);
      if (d <= w.player.hitboxRadius + coin.radius + 4) {
        coin.collected = true;
        w.perfectFlightNoCoins = false;
        const classPerk = getKiteClassPerk(this.prefs.customization.designId);
        const earned = Math.max(
          1,
          Math.round(coin.value * modeDef.coinMul * (hasDoubleCoins ? 2 : 1) * (1 + classPerk.coinBonusPct / 100)),
        );
        w.runCoins += earned;
        this.profile.coins += earned;
        this.schedulePersistProfile();
        this.lastCoinAt = performance.now();
        this.audio.playCoin(coin.value);
        globalMusicPlayer.triggerCoinRewardBeat(this.audio, coin.value);
        triggerHaptic('coin', this.prefs.vibrationEnabled);
        this.spawnCoinBurst(coin.x, coin.y, coin.value > 1);
        this.spawnScorePop(coin.x, coin.y - 12, `+${earned}`, 'coin');
        hudDirty = true;
      }
    }

    // Power-ups update & activation
    for (let i = 0; i < w.powerUps.length; i += 1) {
      const item = w.powerUps[i];
      if (item.collected) continue;
      item.x -= speed * dt;
      item.y = item.baseY + Math.sin(w.elapsedTime * 3 + item.phase) * 7;
      const d = Math.hypot(w.player.x - item.x, w.player.y - item.y);
      if (d <= w.player.hitboxRadius + item.radius + 4) {
        item.collected = true;
        this.activatePowerUp(item.type, item.x, item.y);
        hudDirty = true;
      }
    }

    // Scoring (only reached when player survived boundary & swept obstacle collision checks)
    let scoredThisStep = false;
    for (let i = 0; i < w.obstacles.length; i += 1) {
      const obs = w.obstacles[i];
      if (isObstacleScoreEligible(w.player, obs, w.state === 'PLAYING')) {
        obs.scored = true;
        obs.clearFlash = 1;
        const gatePoints = (obs.isBonusGate ? 2 : 1) * w.scoreMultiplier;
        w.score += gatePoints;
        if (w.perfectFlightNoCoins && w.score >= 10) {
          this.discoverSecret('sec_no_coin_10');
        }
        if (w.rival.active) {
          w.rival.score += Math.random() < (this.prefs.aiDifficulty === 'hard' ? 0.92 : this.prefs.aiDifficulty === 'easy' ? 0.65 : 0.8) ? 1 : 0;
        }
        scoredThisStep = true;
        this.lastScoreAt = performance.now();

        const isCenter = isCenterDriftPass(w.player.y, obs);
        if (isCenter) {
          w.centerPasses += 1;
          w.currentStreak += 1;
          if (w.currentStreak > w.runBestStreak) w.runBestStreak = w.currentStreak;
          this.lastCenterAt = performance.now();
        } else {
          w.currentStreak = 0;
        }

        // Challenge mode milestone bonus chest
        if (this.prefs.gameMode === 'challenge' && w.score >= w.challengeGoal) {
          const bonus = 15 + w.challengeStage * 10;
          w.runCoins += bonus;
          this.profile.coins += bonus;
          this.profile.stats.hardestChallengeCompleted = Math.max(
            this.profile.stats.hardestChallengeCompleted,
            w.challengeStage,
          );
          this.persistProfile();
          this.pushToast(`Stage ${w.challengeStage} cleared!`, 'reward', `+${bonus} bonus coins`);
          w.challengeStage += 1;
          w.challengeGoal += 10 + w.challengeStage * 2;
        }

        const passedPriorBest =
          w.previousBestScore > 0 && !w.bestBannerPassed && w.score > w.previousBestScore;
        if (passedPriorBest) {
          w.bestBannerPassed = true;
          this.audio.playNewBest();
          this.spawnScorePop(obs.x + obs.width * 0.5, obs.gapCenterY - 40, 'BEST!', 'best');
          this.spawnAirRing(w.player.x, w.player.y, 48, 0.45, PALETTE.gateRimBrassLight);
        } else if (obs.isBonusGate) {
          this.audio.playFestivalChime();
        } else {
          this.audio.playScore(w.score, isCenter, w.currentStreak);
        }

        if (w.score > w.bestScore) {
          w.bestScore = w.score;
          w.isNewBest = true;
        }

        this.spawnScoreSparkles(obs.x + obs.width, w.player.y, isCenter || obs.isBonusGate);
        if (obs.isBonusGate || w.scoreMultiplier > 1) {
          this.spawnScorePop(obs.x + obs.width * 0.5, obs.gapCenterY - 22, `+${gatePoints}${w.scoreMultiplier > 1 ? ' SURGE' : ' BONUS'}`, 'event');
        } else if (isCenter) {
          this.spawnAirRing(obs.x + obs.width, obs.gapCenterY, 38, 0.38, PALETTE.gateRimBrassLight);
          const label = w.currentStreak >= 2 ? `Center ×${w.currentStreak}` : 'Center';
          this.spawnScorePop(obs.x + obs.width * 0.5, obs.gapCenterY - 22, label, 'center');
        } else {
          this.spawnScorePop(obs.x + obs.width * 0.5, obs.gapCenterY - 22, `+${gatePoints}`, 'normal');
        }
      }
    }

    if (scoredThisStep) {
      const adaptiveDelta = this.prefs.adaptiveDifficultyEnabled
        ? this.profile.adaptiveState.difficultyDelta
        : 0;
      w.difficulty = computeDifficulty(w.score, this.prefs.gameMode, this.prefs.difficultyAdjust, w.runTimeS, adaptiveDelta);
      this.audio.setDifficultyTier(w.difficulty.tier);
      this.statusMessage = `Score ${w.score}`;
      this.emitSnapshot();
    } else if (hudDirty) {
      this.emitSnapshot();
    }

    this.updateRibbon(dt, speed);
    this.maintainObstacles();
  }

  private setEventBanner(text: string, durationS = 2.6): void {
    this.world.activeEventBanner = text;
    this.world.activeEventBannerTimer = durationS;
  }

  private collectSpecialEvent(ev: SpecialEventItem, hasDoubleCoins: boolean): void {
    const w = this.world;
    w.eventsCollectedRun += 1;
    this.audio.playEventCollect();
    triggerHaptic('powerup', this.prefs.vibrationEnabled);
    const mult = hasDoubleCoins ? 2 : 1;

    if (ev.kind === 'treasure_chest') {
      const reward = 18 * mult;
      w.runCoins += reward;
      this.profile.coins += reward;
      this.persistProfile();
      w.coinRainTimer = Math.max(w.coinRainTimer, GAME_CONFIG.COIN_RAIN_DURATION_S);
      this.spawnScorePop(ev.x, ev.y - 18, `Chest +${reward}`, 'coin');
      this.setEventBanner('Coin Rain started!', 2.6);
    } else if (ev.kind === 'flying_ring') {
      w.score += 2;
      if (w.score > w.bestScore) {
        w.bestScore = w.score;
        w.isNewBest = true;
      }
      const reward = 6 * mult;
      w.runCoins += reward;
      this.profile.coins += reward;
      this.schedulePersistProfile();
      this.spawnAirRing(ev.x, ev.y, 52, 0.4, '#FFD94D');
      this.spawnScorePop(ev.x, ev.y - 18, `Ring +2`, 'event');
    } else if (ev.kind === 'mystery_box') {
      const pool: PowerUpType[] = ['shield', 'wind_boost', 'magnet', 'double_coins'];
      const picked = pool[Math.floor(Math.random() * pool.length)];
      if (getGameModeDef(this.prefs.gameMode).allowPowerUps) {
        this.activatePowerUp(picked, ev.x, ev.y);
      } else {
        const bonus = 15 * mult;
        w.runCoins += bonus;
        this.profile.coins += bonus;
        this.persistProfile();
        this.spawnScorePop(ev.x, ev.y - 18, `Mystery +${bonus}`, 'event');
      }
    } else if (ev.kind === 'secret_lotus') {
      w.secretsFoundRun += 1;
      const bonus = 30 * mult;
      w.runCoins += bonus;
      this.profile.coins += bonus;
      this.persistProfile();
      this.discoverSecret('sec_lotus');
      this.spawnAirRing(ev.x, ev.y, 60, 0.5, '#66FFD1');
      this.spawnScorePop(ev.x, ev.y - 18, `Lotus +${bonus}`, 'event');
      this.setEventBanner('Secret Lotus found!', 2.6);
    } else if (ev.kind === 'portal') {
      w.portalWarpTimer = 0.8;
      w.player.invulnerableTimer = Math.max(w.player.invulnerableTimer, 1.4);
      w.score += 3;
      if (w.score > w.bestScore) {
        w.bestScore = w.score;
        w.isNewBest = true;
      }
      this.discoverSecret('sec_portal');
      this.spawnAirRing(ev.x, ev.y, 68, 0.52, '#5AF2FF');
      this.spawnScorePop(ev.x, ev.y - 20, 'Portal +3!', 'event');
      this.setEventBanner('Sky Portal warped +3 gates!', 2.4);
    } else if (ev.kind === 'blueprint') {
      this.profile.blueprints += 1;
      this.persistProfile();
      this.audio.playCraft();
      this.spawnAirRing(ev.x, ev.y, 52, 0.45, '#72B8FF');
      this.spawnScorePop(ev.x, ev.y - 18, '+1 Blueprint', 'event');
      this.pushToast('Blueprint collected!', 'reward', `${this.profile.blueprints} blueprints in Lab`);
    } else if (ev.kind === 'secret_symbol') {
      w.secretsFoundRun += 1;
      this.discoverSecret('sec_symbol');
      const bonus = 20 * mult;
      w.runCoins += bonus;
      this.profile.coins += bonus;
      this.persistProfile();
      this.spawnAirRing(ev.x, ev.y, 58, 0.48, '#FFE46B');
      this.spawnScorePop(ev.x, ev.y - 18, `Glyph +${bonus}`, 'event');
    } else if (ev.kind === 'safe_zone') {
      w.player.invulnerableTimer = Math.max(w.player.invulnerableTimer, 3.2);
      this.spawnScorePop(ev.x, ev.y - 18, 'Safe Breeze', 'event');
    } else if (ev.kind === 'boost_current') {
      if (getGameModeDef(this.prefs.gameMode).allowPowerUps) {
        this.activatePowerUp('wind_boost', ev.x, ev.y);
      } else {
        w.player.vy = -260;
        this.spawnScorePop(ev.x, ev.y - 18, 'Boost!', 'event');
      }
    }
  }

  private activatePowerUp(type: PowerUpType, x: number, y: number): void {
    const meta = POWER_UP_META[type];
    const existing = this.world.activePowerUps.find((p) => p.type === type);
    if (existing) {
      existing.remaining = meta.durationS;
    } else {
      this.world.activePowerUps.push({
        type,
        remaining: meta.durationS,
        duration: meta.durationS,
      });
    }
    this.world.powerUpsUsedRun += 1;
    this.audio.playPowerUp();
    triggerHaptic('powerup', this.prefs.vibrationEnabled);
    this.spawnAirRing(x, y, 48, 0.42, meta.color);
    this.spawnScorePop(x, y - 16, meta.label, 'power');
  }

  private triggerGameOver(
    reason: 'obstacle' | 'ground' | 'ceiling' | 'time_up',
    contact?: CollisionResult,
  ): void {
    const w = this.world;
    if (w.state === 'GAME_OVER') return;

    w.state = 'GAME_OVER';
    w.deathReason = reason;
    w.gameOverGuardTimer = GAME_CONFIG.GAME_OVER_RESTART_GUARD_S;
    w.abilityActiveRemainingS = 0;
    w.abilityActiveId = null;
    w.scoreMultiplier = 1;

    if (reason === 'obstacle' && !this.prefs.reducedMotion) {
      const hitFromBelow =
        contact?.hitPart === 'top_cap' ||
        contact?.hitPart === 'top_shaft' ||
        (contact?.contactNormalY ?? 0) > 0.35;
      // Drop straight down when hitting the underside of an upper gate; otherwise do a crisp death hop before falling.
      w.player.vy = hitFromBelow ? Math.max(90, w.player.vy) : -140;
    } else if (reason === 'ceiling' && !this.prefs.reducedMotion) {
      w.player.vy = Math.max(90, w.player.vy);
    } else if (reason !== 'ground' && reason !== 'time_up' && !this.prefs.reducedMotion) {
      w.player.vy = -140;
    }

    if (!this.prefs.reducedMotion) {
      w.hitstopTimer = GAME_CONFIG.HITSTOP_DURATION_S;
      w.shakeTimer = GAME_CONFIG.SHAKE_DURATION_S;
      w.shakeMagnitude = GAME_CONFIG.SHAKE_MAGNITUDE_PX;
      w.flashAlpha = 0.24;
      if (reason !== 'time_up') {
        this.spawnImpactShards();
      }
    }

    if (reason === 'time_up') {
      this.audio.playNewBest();
    } else {
      this.audio.playCollision();
      triggerHaptic('gameover', this.prefs.vibrationEnabled);
    }

    // Update mode & global best scores
    const modeId = this.prefs.gameMode;
    const prevModeBest = this.profile.stats.bestByMode[modeId] ?? 0;
    if (w.score >= prevModeBest) {
      this.profile.stats.bestByMode[modeId] = w.score;
      if (w.score > 0 && w.ghostSamplesRecorded.length >= 2) {
        this.profile.ghosts[modeId] = {
          mode: modeId,
          score: w.score,
          samples: w.ghostSamplesRecorded,
        };
      }
    }
    if (w.score > this.profile.bestScore) {
      this.profile.bestScore = w.score;
      w.isNewBest = true;
    }

    // Update lifetime stats
    const s = this.profile.stats;
    s.totalRuns += 1;
    s.totalGates += w.score;
    s.bestStreak = Math.max(s.bestStreak, w.runBestStreak);
    s.totalCoinsCollected += w.runCoins;
    s.totalPlaytimeS += w.runTimeS;
    s.cyclonesSurvived += w.cyclonesSurvivedRun;
    s.powerUpsUsed += w.powerUpsUsedRun;
    s.bossesSurvived += w.bossesSurvivedRun;
    s.eventsCollected += w.eventsCollectedRun;
    s.secretsFound += w.secretsFoundRun;
    if (
      this.prefs.festivalEvent !== 'none' ||
      this.prefs.gameMode === 'festival' ||
      this.prefs.worldId === 'uttarayan' ||
      this.prefs.worldId === 'christmas' ||
      this.prefs.worldId === 'new_year'
    ) {
      s.festivalFlights += 1;
    }
    let matchResult: MatchHistoryEntry['result'] = 'solo';
    if (w.rival.active) {
      if (w.score > w.rival.score) {
        matchResult = 'win';
        s.rivalsBeaten += 1;
      } else if (w.score < w.rival.score) {
        matchResult = 'loss';
      } else {
        matchResult = 'draw';
      }
    }
    s.bestScoreEver = Math.max(s.bestScoreEver, w.score, this.profile.bestScore);
    if (!s.playedSkyModes.includes(this.prefs.skyMode)) {
      s.playedSkyModes = [...s.playedSkyModes, this.prefs.skyMode];
    }
    if (!s.playedWorlds.includes(this.prefs.worldId)) {
      s.playedWorlds = [...s.playedWorlds, this.prefs.worldId];
    }
    w.lifetimeStats = s;

    // Record match history entry
    const matchEntry: MatchHistoryEntry = {
      id: `m_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      mode: modeId,
      playerScore: w.score,
      rivalScore: w.rival.active ? w.rival.score : null,
      rivalName: w.rival.active ? w.rival.name : null,
      result: matchResult,
      dateIso: new Date().toISOString(),
    };
    this.profile.matchHistory = [matchEntry, ...this.profile.matchHistory].slice(0, GAME_CONFIG.MATCH_HISTORY_MAX);

    // Update daily mission counters
    const today = getTodayKey();
    const m = sanitizeMissionProgress(this.profile.missions, today);
    m.dailyCounters.games = (m.dailyCounters.games ?? 0) + 1;
    m.dailyCounters.gates = (m.dailyCounters.gates ?? 0) + w.score;
    m.dailyCounters.coins = (m.dailyCounters.coins ?? 0) + w.runCoins;
    m.dailyCounters.cyclones = (m.dailyCounters.cyclones ?? 0) + w.cyclonesSurvivedRun;
    m.dailyCounters.powerups = (m.dailyCounters.powerups ?? 0) + w.powerUpsUsedRun;
    m.dailyCounters.events = (m.dailyCounters.events ?? 0) + w.eventsCollectedRun;
    if (this.prefs.skyMode === 'night') {
      m.dailyCounters.night_games = (m.dailyCounters.night_games ?? 0) + 1;
    }
    this.profile.missions = m;

    // Record local leaderboard entry
    const entry: LeaderboardEntry = {
      id: `run_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      name: this.prefs.playerName || 'Pilot',
      mode: modeId,
      score: w.score,
      coins: w.runCoins,
      durationS: w.runTimeS,
      dateIso: new Date().toISOString(),
      worldId: this.prefs.worldId,
      skyMode: this.prefs.skyMode,
      festivalEvent: this.prefs.festivalEvent,
      source: 'local',
    };
    const combined = [entry, ...this.profile.leaderboard];
    // Keep top entries per mode + recent buffer
    const byMode = new Map<GameModeId, LeaderboardEntry[]>();
    for (const item of combined) {
      const list = byMode.get(item.mode) ?? [];
      list.push(item);
      byMode.set(item.mode, list);
    }
    const pruned: LeaderboardEntry[] = [];
    for (const list of byMode.values()) {
      list.sort((a, b) => b.score - a.score || b.dateIso.localeCompare(a.dateIso));
      pruned.push(...list.slice(0, GAME_CONFIG.LEADERBOARD_MAX_PER_MODE));
    }
    this.profile.leaderboard = pruned;

    // Phase 4: XP, Level, Season Track, Weekly Progress, Daily Seed Best, Adaptive AI & Reward History
    const gainedXp = Math.max(10, w.score * 6 + w.runCoins + w.cyclonesSurvivedRun * 14 + w.bossesSurvivedRun * 25);
    const prevLevel = this.profile.level;
    this.profile.xp += gainedXp;
    this.profile.level = computeLevelFromXp(this.profile.xp);
    this.profile.seasonXp += gainedXp;
    if (this.profile.level > prevLevel) {
      this.pushToast(`Level ${this.profile.level}!`, 'reward', `Earned +${gainedXp} XP`);
      this.audio.playAchievement();
    }

    // Weekly challenge progress
    const wk = this.profile.weeklyProgress;
    wk.gates = (wk.gates ?? 0) + w.score;
    wk.coins = (wk.coins ?? 0) + w.runCoins;
    wk.cyclones = (wk.cyclones ?? 0) + w.cyclonesSurvivedRun;
    wk.distance = (wk.distance ?? 0) + w.distanceMeters;
    wk.bosses = (wk.bosses ?? 0) + w.bossesSurvivedRun;
    wk.runs = (wk.runs ?? 0) + 1;

    // Daily Seed Best
    if (modeId === 'daily_seed') {
      const todaySeed = getDailySeedString();
      if (this.profile.dailySeedBest.seed !== todaySeed || w.score > this.profile.dailySeedBest.score) {
        this.profile.dailySeedBest = { seed: todaySeed, score: Math.max(w.score, this.profile.dailySeedBest.seed === todaySeed ? this.profile.dailySeedBest.score : 0) };
      }
    }

    // Adaptive difficulty update (strictly bounded & transparent)
    if (this.prefs.adaptiveDifficultyEnabled && modeId !== 'zen' && modeId !== 'practice') {
      this.profile.adaptiveState = updateAdaptivePerformance(this.profile.adaptiveState, w.score);
    }

    // Reward history entry
    if (w.runCoins > 0 || gainedXp > 0) {
      this.pushRewardHistory(`Flight (${getGameModeDef(modeId).name})`, w.runCoins, 0, gainedXp);
    }

    // Check world milestone unlocks
    this.checkMilestoneWorldUnlocks(true);

    // Notify any newly claimable achievements
    const newlyReady = ACHIEVEMENTS.filter((a) => {
      if (this.profile.achievementsClaimed.includes(a.id)) return false;
      const p = a.getProgress(s, this.profile.inventory.designs.length, this.profile.inventory.worlds.length);
      return p >= a.target;
    });
    if (newlyReady.length > 0) {
      this.pushToast(
        `${newlyReady.length} reward${newlyReady.length > 1 ? 's' : ''} ready!`,
        'achievement',
        `Claim in Goals · ${newlyReady[0].title}`,
      );
    }

    this.persistProfile();

    this.statusMessage = w.isNewBest
      ? `Run complete. New best score ${w.score}.`
      : `Run complete. Score ${w.score}, best ${w.bestScore}.`;

    this.emitSnapshot();
  }

  private maintainObstacles(): void {
    const w = this.world;
    const minVisibleRight = Math.max(GAME_CONFIG.LOGICAL_WIDTH, this.viewport.viewMaxX) + 120;

    let last = w.obstacles.length > 0 ? w.obstacles[w.obstacles.length - 1] : null;
    while (!last || last.x + w.difficulty.spacing < minVisibleRight) {
      const spawnX = last
        ? last.x + w.difficulty.spacing
        : Math.max(GAME_CONFIG.FIRST_OBSTACLE_X, this.viewport.viewMaxX + 42);
      const next = generateNextObstacle(
        last,
        w.difficulty,
        w.nextObstacleId,
        spawnX,
        w.rng,
        this.prefs.gameMode,
        w.score,
      );
      w.nextObstacleId += 1;
      w.obstacles.push(next);

      // Coins
      const arc = spawnCoinArc(last, next, w.nextCoinId);
      w.nextCoinId += arc.length;
      w.coins.push(...arc);

      // Power-ups (respects Pure Kite, One-Life & Custom Challenge settings)
      const modeDef = getGameModeDef(this.prefs.gameMode);
      const customCh =
        this.prefs.gameMode === 'custom_challenge' && this.profile.activeCustomChallengeId
          ? this.profile.customChallenges.find((c) => c.id === this.profile.activeCustomChallengeId) ?? null
          : null;
      const allowPower = customCh ? customCh.allowPowerUps : modeDef.allowPowerUps;
      const power = maybeCreatePowerUp(
        last,
        next,
        w.score,
        w.nextPowerUpId,
        w.rng,
        allowPower,
      );
      if (power) {
        w.nextPowerUpId += 1;
        w.powerUps.push(power);
      }

      // Special events (chests, rings, mystery boxes, lotuses, portals, blueprints, secret symbols, safe zones, boost currents)
      const special = maybeCreateSpecialEvent(
        last,
        next,
        w.score,
        w.nextEventId,
        this.prefs.gameMode,
        w.rng,
      );
      if (special) {
        w.nextEventId += 1;
        w.specialEvents.push(special);
      }

      // Phase 4 Air pressure zones (updraft / downdraft / jetstream)
      if (w.pressureZones.length < GAME_CONFIG.PRESSURE_ZONE_MAX_ACTIVE) {
        const pz = maybeCreatePressureZone(
          last,
          next,
          w.score,
          w.nextZoneId,
          this.prefs.gameMode,
          w.rng,
        );
        if (pz) {
          w.nextZoneId += 1;
          w.pressureZones.push(pz);
        }
      }

      // Extended existing wind cyclone system
      if (w.cyclones.length < GAME_CONFIG.CYCLONE_MAX_ACTIVE) {
        const cyclone = maybeCreateWindCyclone(
          last,
          next,
          w.score,
          w.difficulty,
          w.nextCycloneId,
          w.rng,
          this.prefs.gameMode,
        );
        if (cyclone) {
          w.nextCycloneId += 1;
          w.cyclones.push(cyclone);
        }
      }

      last = next;
    }

    const pruneLimit = Math.min(0, this.viewport.viewMinX) - GAME_CONFIG.OBSTACLE_REMOVE_MARGIN_X;
    while (w.obstacles.length > 0 && w.obstacles[0].x + w.obstacles[0].width < pruneLimit) {
      w.obstacles.shift();
    }
    while (w.cyclones.length > 0 && w.cyclones[0].x + w.cyclones[0].radiusX < pruneLimit) {
      w.cyclones.shift();
    }
    w.pressureZones = w.pressureZones.filter((pz) => pz.x + pz.width >= pruneLimit);
    w.coins = w.coins.filter((c) => !c.collected && c.x + 24 >= pruneLimit);
    w.powerUps = w.powerUps.filter((p) => !p.collected && p.x + 24 >= pruneLimit);
    w.specialEvents = w.specialEvents.filter((ev) => !ev.collected && ev.x + 36 >= pruneLimit);
  }

  private updateRibbon(dt: number, scrollSpeed: number): void {
    const ribbon = this.world.ribbon;
    if (ribbon.length === 0) return;
    const cos = Math.cos(this.world.player.rotation);
    const sin = Math.sin(this.world.player.rotation);
    ribbon[0].x = this.world.player.x - 16 * cos;
    ribbon[0].y = this.world.player.y - 16 * sin;

    for (let i = 1; i < ribbon.length; i += 1) {
      const prev = ribbon[i - 1];
      const curr = ribbon[i];
      curr.x -= scrollSpeed * dt * 0.92;
      const targetX = prev.x - GAME_CONFIG.RIBBON_SEGMENT_PX;
      curr.x += (targetX - curr.x) * clamp(dt * 18, 0, 1);
      curr.y += (prev.y - curr.y) * clamp(dt * 16, 0, 1);
    }
  }

  private spawnAirRing(x: number, y: number, maxRadius: number, maxLife: number, color: string): void {
    if (this.prefs.reducedMotion) return;
    if (this.world.airRings.length >= GAME_CONFIG.MAX_AIR_RINGS) {
      this.world.airRings.shift();
    }
    this.world.airRings.push({ x, y, radius: 6, maxRadius, life: maxLife, maxLife, color });
  }

  private spawnFlapPuffs(): void {
    if (this.prefs.reducedMotion) return;
    const p = this.world.player;
    for (let i = 0; i < 4; i += 1) {
      if (this.world.particles.length >= GAME_CONFIG.MAX_PARTICLES) this.world.particles.shift();
      this.world.particles.push({
        x: p.x - 10 + (Math.random() - 0.5) * 10,
        y: p.y + 8 + Math.random() * 5,
        vx: -55 - Math.random() * 60,
        vy: 30 + Math.random() * 48,
        life: 0.34,
        maxLife: 0.34,
        size: 3.5 + Math.random() * 2.5,
        color: 'rgba(255, 250, 236, 0.92)',
        kind: 'puff',
      });
    }
  }

  private spawnCoinBurst(x: number, y: number, isRare: boolean): void {
    if (this.prefs.reducedMotion) return;
    for (let i = 0; i < 6; i += 1) {
      if (this.world.particles.length >= GAME_CONFIG.MAX_PARTICLES) this.world.particles.shift();
      const angle = (Math.PI * 2 * i) / 6;
      const spd = 52 + Math.random() * 45;
      this.world.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0.36,
        maxLife: 0.36,
        size: isRare ? 5 : 4,
        color: isRare ? '#6BE3FF' : '#FFE46B',
        kind: 'coin',
      });
    }
  }

  private spawnGroundDust(): void {
    const p = this.world.player;
    for (let i = 0; i < 6; i += 1) {
      if (this.world.particles.length >= GAME_CONFIG.MAX_PARTICLES) this.world.particles.shift();
      this.world.particles.push({
        x: p.x + (Math.random() - 0.5) * 18,
        y: GAME_CONFIG.PLAYFIELD_BOTTOM - 2,
        vx: (Math.random() - 0.5) * 75,
        vy: -20 - Math.random() * 35,
        life: 0.38,
        maxLife: 0.38,
        size: 4 + Math.random() * 2,
        color: 'rgba(232, 222, 200, 0.85)',
        kind: 'puff',
      });
    }
  }

  private spawnScoreSparkles(x: number, y: number, isCenter: boolean): void {
    if (this.prefs.reducedMotion) return;
    const count = isCenter ? 10 : 7;
    for (let i = 0; i < count; i += 1) {
      if (this.world.particles.length >= GAME_CONFIG.MAX_PARTICLES) this.world.particles.shift();
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.25;
      const speed = (isCenter ? 68 : 50) + Math.random() * 65;
      this.world.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        life: isCenter ? 0.5 : 0.42,
        maxLife: isCenter ? 0.5 : 0.42,
        size: (isCenter ? 5 : 4) + Math.random() * 2.5,
        color: i % 2 === 0 ? PALETTE.gateRimBrassLight : '#FFF7DD',
        kind: 'spark',
      });
    }
  }

  private spawnImpactShards(): void {
    const p = this.world.player;
    const colors = [this.prefs.customization.bodyColor, PALETTE.kiteIvory, PALETTE.kiteBrass];
    for (let i = 0; i < 10; i += 1) {
      if (this.world.particles.length >= GAME_CONFIG.MAX_PARTICLES) this.world.particles.shift();
      const angle = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.35;
      const speed = 65 + Math.random() * 95;
      this.world.particles.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        life: 0.48,
        maxLife: 0.48,
        size: 3.2 + Math.random() * 2,
        color: colors[i % colors.length],
        kind: 'shard',
      });
    }
  }

  private spawnTrailParticle(trail: KiteCustomization['particleTrail']): void {
    const p = this.world.player;
    const pool = this.world.particlePool;
    if (this.world.particles.length >= GAME_CONFIG.MAX_PARTICLES) {
      const old = this.world.particles.shift();
      if (old) releaseParticle(pool, old);
    }
    const palette = ['#FF9933', '#FFD94D', '#FF4F9A', '#40D2DA', '#66FFD1'];
    const kind =
      trail === 'stars' ? 'star'
        : trail === 'petals' ? 'petal'
          : trail === 'confetti' ? 'confetti'
            : 'spark';
    const part = acquireParticle(pool);
    part.x = p.x - 16 + (Math.random() - 0.5) * 8;
    part.y = p.y + (Math.random() - 0.5) * 12;
    part.vx = -48 - Math.random() * 34;
    part.vy = (Math.random() - 0.5) * 32;
    part.life = 0.48;
    part.maxLife = 0.48;
    part.size = kind === 'confetti' ? 3.2 : 3.6;
    part.color = trail === 'petals' ? '#FFA8C5' : palette[Math.floor(Math.random() * palette.length)];
    part.kind = kind;
    this.world.particles.push(part);
  }

  private spawnScorePop(
    x: number,
    y: number,
    value: string,
    accent: 'normal' | 'center' | 'best' | 'coin' | 'power' | 'cyclone' | 'event' | 'boss',
  ): void {
    if (this.world.scorePops.length >= GAME_CONFIG.MAX_SCORE_POPS) {
      this.world.scorePops.shift();
    }
    this.world.scorePops.push({
      x,
      y,
      life: accent === 'best' || accent === 'power' || accent === 'boss' ? 0.96 : 0.68,
      maxLife: accent === 'best' || accent === 'power' || accent === 'boss' ? 0.96 : 0.68,
      value,
      accent,
    });
  }

  private updateEffects(dt: number): void {
    const w = this.world;
    if (w.shakeTimer > 0) w.shakeTimer = Math.max(0, w.shakeTimer - dt);
    if (w.flashAlpha > 0) w.flashAlpha = Math.max(0, w.flashAlpha - dt * 1.35);

    for (let i = w.airRings.length - 1; i >= 0; i -= 1) {
      const ring = w.airRings[i];
      ring.life -= dt;
      if (ring.life <= 0) {
        w.airRings.splice(i, 1);
        continue;
      }
      const t = 1 - ring.life / ring.maxLife;
      ring.radius = 6 + (ring.maxRadius - 6) * t;
    }

    for (let i = w.particles.length - 1; i >= 0; i -= 1) {
      const p = w.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        releaseParticle(w.particlePool, p);
        w.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'shard') p.vy += 420 * dt;
    }

    for (let i = w.scorePops.length - 1; i >= 0; i -= 1) {
      const sp = w.scorePops[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        w.scorePops.splice(i, 1);
        continue;
      }
      sp.y -= 34 * dt;
    }
  }

  private applyCanvasSize(): void {
    const w = this.surface.clientWidth || window.innerWidth;
    const h = this.surface.clientHeight || window.innerHeight;
    const vp = computeViewportTransform(w, h, window.devicePixelRatio || 1);
    this.viewport = vp;
    const targetW = Math.round(vp.cssWidth * vp.dpr);
    const targetH = Math.round(vp.cssHeight * vp.dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    this.applyCanvasSize();
    this.lastTimestamp = 0;
  }

  private handleVisibilityChange(): void {
    if (this.disposed) return;
    if (document.hidden) {
      if (this.world.state === 'PLAYING') {
        this.dispatch('PAUSE');
      }
      this.persistProfile();
      this.audio.suspendForBackground();
      globalMusicPlayer.pauseForBackground();
    } else {
      this.lastTimestamp = 0;
      this.accumulator = 0;
      this.audio.resumeFromBackground();
      globalMusicPlayer.resumeFromBackground();
    }
  }

  private handlePageHide(): void {
    if (this.disposed) return;
    if (this.world.state === 'PLAYING') {
      this.dispatch('PAUSE');
    }
    this.persistProfile();
    this.audio.suspendForBackground();
    globalMusicPlayer.pauseForBackground();
  }

  private handleBeforeUnload(): void {
    if (this.disposed) return;
    if (this.persistDirty || this.world.state === 'PLAYING' || this.world.state === 'PAUSED') {
      this.persistProfile();
    }
  }

  private handleWindowBlur(): void {
    if (this.disposed) return;
    if (this.world.state === 'PLAYING') {
      this.dispatch('PAUSE');
    }
    if (this.persistDirty) {
      this.persistProfile();
    }
  }

  private handleDebugKey(e: KeyboardEvent): void {
    if (e.ctrlKey && e.shiftKey && e.code === 'KeyD') {
      e.preventDefault();
      this.debugEnabled = !this.debugEnabled;
    }
  }

  private emitSnapshot(): void {
    const atmo = computeAtmosphere(this.world.score, this.prefs.skyMode, this.prefs.worldId);
    const worldDef = getWorldDef(this.prefs.worldId);
    const hasUpcomingCyclone = this.world.cyclones.some(
      (c) => c.x - c.radiusX > this.viewport.viewMaxX - 24 && c.x - c.radiusX < this.viewport.viewMaxX + 180,
    );
    const maxCycloneIntensity = this.world.cyclones.reduce((acc, c) => {
      const v =
        c.variant === 'giant'
          ? 1
          : c.variant === 'extreme'
            ? 0.92
            : c.variant === 'storm'
              ? 0.78
              : c.variant === 'gust'
                ? 0.58
                : 0.4;
      return Math.max(acc, v);
    }, 0);
    const abilityDef = getAbilityDef(this.prefs.activeAbilityId);
    const perk = getKiteClassPerk(this.prefs.customization.designId);
    const maxCooldownS = Math.round(abilityDef.cooldownS * perk.cooldownMul * 10) / 10;
    const seasonInfo = getSeasonInfo();
    const dailySeed = getDailySeedString();
    const weatherForecast = predictWeatherForecast(
      this.world.weather,
      this.world.nextWeather,
      atmo.isNight,
      this.prefs.worldId,
    );
    const activeGhost = this.profile.ghosts[this.prefs.gameMode] ?? null;

    this.listener({
      state: this.world.state,
      score: this.world.score,
      bestScore: this.world.bestScore,
      isNewBest: this.world.isNewBest,
      difficultyTier: this.world.difficulty.tier,
      atmosphereLabel: atmo.label,
      worldLabel: worldDef.name,
      worldId: this.prefs.worldId,
      gameMode: this.prefs.gameMode,
      weather: this.world.weather,
      nextWeather: this.world.nextWeather,
      festivalEvent: this.prefs.festivalEvent,
      windStrength: this.world.wind.strength,
      windDirectionY: this.world.wind.directionY,
      windLabel: this.world.wind.label,
      cycloneIntensity: maxCycloneIntensity,
      cycloneWarning: hasUpcomingCyclone,
      bossActive: this.world.boss.active,
      bossName: this.world.boss.active ? this.world.boss.name : null,
      bossRemainingS: this.world.boss.remainingS,
      bossesSurvivedRun: this.world.bossesSurvivedRun,
      rivalActive: this.world.rival.active,
      rivalName: this.world.rival.active ? this.world.rival.name : null,
      rivalScore: this.world.rival.score,
      activeEventBanner: this.world.activeEventBanner,
      timeRemainingS: this.world.timeRemainingS,
      challengeGoal:
        this.prefs.gameMode === 'challenge' || this.prefs.gameMode === 'custom_challenge'
          ? this.world.challengeGoal
          : null,
      challengeProgress: this.world.score,
      survivalSeconds: this.world.runTimeS,
      runCoins: this.world.runCoins,
      totalCoins: this.profile.coins,
      lives: this.world.lives,
      maxLives: this.world.maxLives,
      revivedUsed: this.world.revivedUsed,
      activePowerUps: [...this.world.activePowerUps],
      hasShield: this.world.activePowerUps.some((p) => p.type === 'shield') || this.world.abilityActiveId === 'energy_bubble',
      centerPasses: this.world.centerPasses,
      currentStreak: this.world.currentStreak,
      runBestStreak: this.world.runBestStreak,
      cyclonesSurvivedRun: this.world.cyclonesSurvivedRun,
      powerUpsUsedRun: this.world.powerUpsUsedRun,
      lifetimeStats: { ...this.profile.stats },
      rank: computeWindRank(this.world.score),
      resumeCountdown: this.world.resumeCountdown,
      muted: this.prefs.muted,
      reducedMotion: this.prefs.reducedMotion,
      skyMode: this.prefs.skyMode,
      glowColorId: this.prefs.glowColorId,
      prefs: this.prefs,
      inventory: this.profile.developerMode
        ? {
            designs: KITE_DESIGNS.map((d) => d.id),
            colors: KITE_BODY_COLORS.map((c) => c.hex),
            patterns: KITE_PATTERNS.map((p) => p.id),
            borders: KITE_BORDERS.map((b) => b.id),
            tails: KITE_TAILS.map((t) => t.id),
            worlds: WORLDS.map((w) => w.id),
          }
        : this.profile.inventory,
      achievementsClaimed: this.profile.achievementsClaimed,
      collectionRewardsClaimed: this.profile.collectionRewardsClaimed,
      dailyReward: this.profile.dailyReward,
      missions: this.profile.missions,
      leaderboard: this.profile.leaderboard,
      matchHistory: this.profile.matchHistory,
      kiteUpgrades: this.profile.kiteUpgrades,
      hasGhostForMode: Boolean(activeGhost),
      storageAvailable: this.storageAvailable,
      audioSupported: this.audio.supported,
      lastScoreAt: this.lastScoreAt,
      lastCenterAt: this.lastCenterAt,
      lastCoinAt: this.lastCoinAt,
      deathReason: this.world.deathReason,
      statusMessage: this.statusMessage,
      toasts: this.toasts,
      developerMode: this.profile.developerMode,
      newYearUnlocked: this.profile.newYearUnlocked,
      newYearUnlockedAt: this.profile.newYearUnlockedAt,
      lastSavedAt: this.profile.lastSavedAt,
      // Phase 4 snapshot fields
      activeAbilityId: this.prefs.activeAbilityId,
      abilityCooldownS: Math.round(this.world.abilityCooldownS * 10) / 10,
      abilityMaxCooldownS: maxCooldownS,
      abilityActiveRemainingS: Math.round(this.world.abilityActiveRemainingS * 10) / 10,
      scoreMultiplier: this.world.scoreMultiplier,
      currentSeed: this.world.activeSeed,
      weatherForecast,
      goldenSkyActive: this.world.goldenSkyActive,
      portalWarpActive: this.world.portalWarpTimer > 0.05,
      xp: this.profile.xp,
      level: this.profile.level,
      prestige: this.profile.prestige,
      seasonName: seasonInfo.name,
      seasonXp: this.profile.seasonXp,
      seasonTiersClaimed: this.profile.seasonTiersClaimed,
      blueprints: this.profile.blueprints,
      craftedItems: this.profile.craftedItems,
      secretsDiscovered: this.profile.secretsDiscovered,
      rewardHistory: this.profile.rewardHistory,
      weeklyKey: this.profile.weeklyKey,
      weeklyProgress: this.profile.weeklyProgress,
      weeklyClaimed: this.profile.weeklyClaimed,
      dailySeed,
      dailySeedBest: this.profile.dailySeedBest.seed === dailySeed ? this.profile.dailySeedBest.score : 0,
      customChallenges: this.profile.customChallenges,
      activeCustomChallengeId: this.profile.activeCustomChallengeId,
      adaptiveState: this.profile.adaptiveState,
      diagnostics: {
        fps: Math.round(this.world.rollingFps),
        frameTimeMs: Math.round(this.world.frameTimeMs * 10) / 10,
        particleCount: this.world.particles.length,
        poolSize: this.world.particlePool.length,
        effectiveQuality: this.world.effectiveQuality,
      },
      replayAnalysis: analyzeGhostReplay(activeGhost),
      distanceMeters: this.world.distanceMeters,
      longestDistanceMeters: this.profile.weeklyProgress.distance ?? 0,
      saveRecovered: this.profile.saveRecovered,
    });
  }

  // ---- Phase 4 Advanced Systems Public API ----

  private pushRewardHistory(label: string, coins: number, blueprints = 0, xp = 0): void {
    this.profile.rewardHistory = [
      {
        id: `rh_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        label,
        coins,
        blueprints: blueprints > 0 ? blueprints : undefined,
        xp,
        dateIso: new Date().toISOString(),
      },
      ...this.profile.rewardHistory,
    ].slice(0, GAME_CONFIG.REWARD_HISTORY_MAX);
  }

  private discoverSecret(secretId: string): void {
    if (this.profile.secretsDiscovered.includes(secretId)) return;
    const def = SECRETS_CATALOG.find((s) => s.id === secretId);
    if (!def) return;
    this.profile.secretsDiscovered = [...this.profile.secretsDiscovered, secretId];
    this.profile.coins += def.rewardCoins;
    this.world.runCoins += def.rewardCoins;
    this.pushRewardHistory(`Secret: ${def.title}`, def.rewardCoins, 0, 40);
    this.profile.xp += 40;
    this.profile.level = computeLevelFromXp(this.profile.xp);
    this.audio.playSecretFound();
    this.pushToast(`Secret Found: ${def.title}`, 'secret', `+${def.rewardCoins} coins`);
    this.persistProfile();
  }

  public setActiveAbility(id: KiteAbilityId): void {
    this.profile.prefs = { ...this.prefs, activeAbilityId: id };
    this.audio.playUiClick();
    this.persistProfile();
    this.emitSnapshot();
  }

  public triggerActiveAbility(): void {
    const w = this.world;
    if (w.state !== 'PLAYING' || w.abilityCooldownS > 0 || w.resumeCountdown > 0) return;
    const def = getAbilityDef(this.prefs.activeAbilityId);
    const perk = getKiteClassPerk(this.prefs.customization.designId);
    w.abilityActiveId = def.id;
    w.abilityActiveRemainingS = def.durationS;
    w.abilityCooldownS = Math.round(def.cooldownS * perk.cooldownMul * 10) / 10;
    if (def.id === 'score_surge') {
      w.scoreMultiplier = 2;
    } else if (def.id === 'dash') {
      w.dashTrailTimer = def.durationS;
      w.player.invulnerableTimer = Math.max(w.player.invulnerableTimer, def.durationS + 0.15);
    }
    this.audio.playAbility(def.id);
    triggerHaptic('powerup', this.prefs.vibrationEnabled);
    this.spawnAirRing(w.player.x, w.player.y, 56, 0.44, def.accent);
    this.spawnScorePop(w.player.x, w.player.y - 26, def.shortName, 'power');
    this.emitSnapshot();
  }

  public craftBlueprintItem(recipeId: string): boolean {
    const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
    if (!recipe || this.profile.craftedItems.includes(recipeId)) return false;
    if (!this.profile.developerMode) {
      if (this.profile.blueprints < recipe.blueprintsCost || this.profile.coins < recipe.coinsCost) {
        return false;
      }
      this.profile.blueprints -= recipe.blueprintsCost;
      this.profile.coins -= recipe.coinsCost;
    }
    this.profile.craftedItems = [...this.profile.craftedItems, recipeId];
    if (recipe.rewardKind === 'design' && !this.profile.inventory.designs.includes(recipe.rewardId as KiteDesignId)) {
      this.profile.inventory.designs = [...this.profile.inventory.designs, recipe.rewardId as KiteDesignId];
    } else if (recipe.rewardKind === 'pattern' && !this.profile.inventory.patterns.includes(recipe.rewardId as KitePatternId)) {
      this.profile.inventory.patterns = [...this.profile.inventory.patterns, recipe.rewardId as KitePatternId];
    } else if (recipe.rewardKind === 'border' && !this.profile.inventory.borders.includes(recipe.rewardId as KiteBorderId)) {
      this.profile.inventory.borders = [...this.profile.inventory.borders, recipe.rewardId as KiteBorderId];
    } else if (recipe.rewardKind === 'tail' && !this.profile.inventory.tails.includes(recipe.rewardId as KiteTailId)) {
      this.profile.inventory.tails = [...this.profile.inventory.tails, recipe.rewardId as KiteTailId];
    }
    this.audio.playCraft();
    this.pushToast(`Crafted ${recipe.name}!`, 'unlock', 'Ready in Hangar');
    this.persistProfile();
    this.emitSnapshot();
    return true;
  }

  public claimSeasonTier(tier: number): boolean {
    const def = SEASON_TIERS.find((t) => t.tier === tier);
    if (!def || this.profile.seasonTiersClaimed.includes(tier)) return false;
    if (this.profile.seasonXp < def.xpRequired) return false;
    this.profile.seasonTiersClaimed = [...this.profile.seasonTiersClaimed, tier];
    this.profile.coins += def.rewardCoins;
    this.profile.blueprints += def.rewardBlueprints;
    this.pushRewardHistory(`Season Tier ${tier}`, def.rewardCoins, def.rewardBlueprints);
    this.audio.playAchievement();
    this.pushToast(`Season Tier ${tier} claimed!`, 'reward', def.label);
    this.persistProfile();
    this.emitSnapshot();
    return true;
  }

  public triggerPrestige(): boolean {
    if (this.profile.level < GAME_CONFIG.PRESTIGE_MIN_LEVEL) return false;
    this.profile.prestige += 1;
    this.profile.xp = 0;
    this.profile.level = 1;
    this.profile.coins += 250;
    this.profile.blueprints += 2;
    this.pushRewardHistory(`Prestige Rank ${this.profile.prestige}`, 250, 2);
    this.audio.playLegendaryLaunch();
    this.pushToast(`Prestige ${this.profile.prestige} unlocked!`, 'achievement', '+250 coins & 2 blueprints');
    this.persistProfile();
    this.emitSnapshot();
    return true;
  }

  public claimWeeklyChallenge(id: string): boolean {
    const def = WEEKLY_CHALLENGES.find((w) => w.id === id);
    if (!def || this.profile.weeklyClaimed.includes(id)) return false;
    const progress = this.profile.weeklyProgress[def.metric] ?? 0;
    if (progress < def.target) return false;
    this.profile.weeklyClaimed = [...this.profile.weeklyClaimed, id];
    this.profile.coins += def.rewardCoins;
    this.profile.blueprints += def.rewardBlueprints;
    this.pushRewardHistory(`Weekly: ${def.title}`, def.rewardCoins, def.rewardBlueprints);
    this.audio.playAchievement();
    this.pushToast(`Weekly reward claimed!`, 'reward', `+${def.rewardCoins} coins`);
    this.persistProfile();
    this.emitSnapshot();
    return true;
  }

  public createCustomChallenge(raw: Partial<CustomChallengeDef>): CustomChallengeDef {
    const clean = validateCustomChallenge(raw);
    this.profile.customChallenges = [clean, ...this.profile.customChallenges].slice(0, 12);
    this.profile.activeCustomChallengeId = clean.id;
    this.audio.playUiClick();
    this.persistProfile();
    this.emitSnapshot();
    return clean;
  }

  public deleteCustomChallenge(id: string): void {
    this.profile.customChallenges = this.profile.customChallenges.filter((c) => c.id !== id);
    if (this.profile.activeCustomChallengeId === id) {
      this.profile.activeCustomChallengeId = null;
    }
    this.audio.playUiClick();
    this.persistProfile();
    this.emitSnapshot();
  }

  public exportChallengeCode(id: string): string {
    const found = this.profile.customChallenges.find((c) => c.id === id);
    return found ? encodeChallengeCode(found) : '';
  }

  public importChallengeCode(code: string): boolean {
    const decoded = decodeChallengeCode(code);
    if (!decoded) return false;
    this.profile.customChallenges = [decoded, ...this.profile.customChallenges].slice(0, 12);
    this.profile.activeCustomChallengeId = decoded.id;
    this.audio.playUiClick();
    this.pushToast(`Imported "${decoded.name}"`, 'reward', `Seed ${decoded.seed}`);
    this.persistProfile();
    this.emitSnapshot();
    return true;
  }

  public startDailySeedChallenge(): void {
    this.profile.prefs = { ...this.prefs, gameMode: 'daily_seed' };
    this.persistProfile();
    this.resetRun(true);
  }

  public startCustomChallenge(id: string): void {
    const found = this.profile.customChallenges.find((c) => c.id === id);
    if (!found) return;
    this.profile.activeCustomChallengeId = found.id;
    this.profile.prefs = {
      ...this.prefs,
      gameMode: 'custom_challenge',
      worldId: found.worldId,
      skyMode: found.skyMode,
    };
    this.persistProfile();
    this.resetRun(true);
  }

  public generateNewPatternSeed(): number {
    const nextSeed = Math.floor(1000 + Math.random() * 899999);
    this.profile.prefs = {
      ...this.prefs,
      customization: {
        ...this.prefs.customization,
        patternId: 'procedural',
        patternSeed: nextSeed,
      },
    };
    this.audio.playUiClick();
    this.persistProfile();
    this.emitSnapshot();
    return nextSeed;
  }

  public updateQualityMode(mode: QualityMode): void {
    this.profile.prefs = { ...this.prefs, qualityMode: mode };
    if (mode !== 'auto') {
      this.world.effectiveQuality = mode;
    }
    this.persistProfile();
    this.emitSnapshot();
  }

  public updateSoundProfile(profile: SoundProfile): void {
    this.profile.prefs = {
      ...this.prefs,
      audio: { ...this.prefs.audio, soundProfile: profile },
    };
    this.audio.applySettings(this.profile.prefs.audio);
    this.persistProfile();
    this.emitSnapshot();
  }

  public toggleAutoSkyByClock(enabled: boolean): void {
    const nextSky = enabled ? getSkyModeForLocalClock() : this.prefs.skyMode;
    this.profile.prefs = { ...this.prefs, autoSkyByClock: enabled, skyMode: nextSky };
    this.audio.setEnvironmentMood(nextSky, this.prefs.worldId);
    this.persistProfile();
    this.emitSnapshot();
  }

  public toggleAdaptiveDifficulty(enabled: boolean): void {
    this.profile.prefs = { ...this.prefs, adaptiveDifficultyEnabled: enabled };
    this.persistProfile();
    this.emitSnapshot();
  }

  public updateHudLayout(layout: HudLayoutId): void {
    this.profile.prefs = { ...this.prefs, hud: { ...this.prefs.hud, layout } };
    this.persistProfile();
    this.emitSnapshot();
  }

  public toggleDiagnostics(show: boolean): void {
    this.profile.prefs = { ...this.prefs, hud: { ...this.prefs.hud, showDiagnostics: show } };
    this.persistProfile();
    this.emitSnapshot();
  }

  public dispose(): void {
    if (this.disposed) return;
    if (this.persistDirty) {
      this.persistProfile();
    }
    this.disposed = true;
    this.stopLoop();
    this.input.dispose();
    this.audio.dispose();
    globalMusicPlayer.setAudioManager(null);
    for (const t of this.toastTimers) window.clearTimeout(t);
    this.toastTimers.length = 0;
    if (this.persistTimer !== null) {
      window.clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }

    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('orientationchange', this.boundResize);
    document.removeEventListener('visibilitychange', this.boundVisibility);
    window.removeEventListener('blur', this.boundBlur);
    window.removeEventListener('pagehide', this.boundPageHide);
    window.removeEventListener('beforeunload', this.boundBeforeUnload);
    window.removeEventListener('keydown', this.boundDebugKey);

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
  }
}
