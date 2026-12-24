import { useEffect, useMemo, useRef, useState } from 'react';
import { GameOverOverlay } from './components/GameOverOverlay.tsx';
import {
  GoalsModal,
  ModesModal,
  RanksModal,
  SettingsModal,
  ShopModal,
  WorldsModal,
} from './components/HubModals.tsx';
import { IntroSplash } from './components/IntroSplash.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { PauseOverlay } from './components/PauseOverlay.tsx';
import { PersistentMusicPlayer } from './components/PersistentMusicPlayer.tsx';
import { Phase4Modal } from './components/Phase4Modal.tsx';
import { ScoreHud } from './components/ScoreHud.tsx';
import { TitleOverlay } from './components/TitleOverlay.tsx';
import type { HubModalId } from './components/TitleOverlay.tsx';
import { WIND_RANKS } from './game/atmosphere.ts';
import {
  ACHIEVEMENTS,
  COLLECTION_MILESTONES,
  FESTIVAL_MISSIONS,
  GENERAL_QUESTS,
  getDailyMissionsForDate,
  getTodayKey,
} from './game/catalog.ts';
import { GameController } from './game/controller.ts';
import { createDefaultProfile } from './game/storage.ts';
import type { GameSnapshot } from './game/types.ts';

const defaultProfile = createDefaultProfile(false);

const INITIAL_SNAPSHOT: GameSnapshot = {
  state: 'INITIALIZING',
  score: 0,
  bestScore: 0,
  isNewBest: false,
  difficultyTier: 1,
  atmosphereLabel: 'Morning',
  worldLabel: 'Canyon Sanctuary',
  worldId: 'sanctuary',
  gameMode: 'classic',
  weather: 'clear',
  nextWeather: 'breeze',
  festivalEvent: 'none',
  windStrength: 0.22,
  windDirectionY: 0,
  windLabel: 'Steady Breeze',
  cycloneIntensity: 0,
  cycloneWarning: false,
  bossActive: false,
  bossName: null,
  bossRemainingS: 0,
  bossesSurvivedRun: 0,
  rivalActive: false,
  rivalName: null,
  rivalScore: 0,
  activeEventBanner: null,
  timeRemainingS: null,
  challengeGoal: null,
  challengeProgress: 0,
  survivalSeconds: 0,
  runCoins: 0,
  totalCoins: 0,
  lives: 3,
  maxLives: 3,
  revivedUsed: false,
  activePowerUps: [],
  hasShield: false,
  centerPasses: 0,
  currentStreak: 0,
  runBestStreak: 0,
  cyclonesSurvivedRun: 0,
  powerUpsUsedRun: 0,
  lifetimeStats: defaultProfile.stats,
  rank: WIND_RANKS[0],
  resumeCountdown: 0,
  muted: false,
  reducedMotion: false,
  skyMode: 'day',
  glowColorId: 'amber',
  prefs: defaultProfile.prefs,
  inventory: defaultProfile.inventory,
  achievementsClaimed: [],
  collectionRewardsClaimed: [],
  dailyReward: defaultProfile.dailyReward,
  missions: defaultProfile.missions,
  leaderboard: [],
  matchHistory: [],
  kiteUpgrades: {},
  hasGhostForMode: false,
  storageAvailable: true,
  audioSupported: true,
  lastScoreAt: 0,
  lastCenterAt: 0,
  lastCoinAt: 0,
  deathReason: null,
  statusMessage: '',
  toasts: [],
  developerMode: false,
  newYearUnlocked: defaultProfile.newYearUnlocked,
  newYearUnlockedAt: defaultProfile.newYearUnlockedAt,
  lastSavedAt: defaultProfile.lastSavedAt,
  activeAbilityId: defaultProfile.prefs.activeAbilityId,
  abilityCooldownS: 0,
  abilityMaxCooldownS: 9,
  abilityActiveRemainingS: 0,
  scoreMultiplier: 1,
  currentSeed: '',
  weatherForecast: ['Clear', 'Breeze', 'Clear'],
  goldenSkyActive: false,
  portalWarpActive: false,
  xp: defaultProfile.xp,
  level: defaultProfile.level,
  prestige: defaultProfile.prestige,
  seasonName: 'Blossom Breeze',
  seasonXp: defaultProfile.seasonXp,
  seasonTiersClaimed: [],
  blueprints: defaultProfile.blueprints,
  craftedItems: [],
  secretsDiscovered: [],
  rewardHistory: [],
  weeklyKey: defaultProfile.weeklyKey,
  weeklyProgress: {},
  weeklyClaimed: [],
  dailySeed: '',
  dailySeedBest: 0,
  customChallenges: [],
  activeCustomChallengeId: null,
  adaptiveState: defaultProfile.adaptiveState,
  diagnostics: {
    fps: 60,
    frameTimeMs: 16.6,
    particleCount: 0,
    poolSize: 0,
    effectiveQuality: 'high',
  },
  replayAnalysis: null,
  distanceMeters: 0,
  longestDistanceMeters: 0,
  saveRecovered: false,
};

export default function App() {
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<GameController | null>(null);
  const [introCompleted, setIntroCompleted] = useState(false);
  const [snapshot, setSnapshot] = useState<GameSnapshot>(INITIAL_SNAPSHOT);
  const [openModal, setOpenModal] = useState<HubModalId | null>(null);
  const [initError, setInitError] = useState<string | null>(null);

  useEffect(() => {
    const surface = surfaceRef.current;
    const canvas = canvasRef.current;
    if (!surface || !canvas) return;

    try {
      const controller = new GameController(canvas, surface, (next) => {
        setSnapshot(next);
      });
      controllerRef.current = controller;

      return () => {
        controller.dispose();
        controllerRef.current = null;
      };
    } catch (err) {
      setInitError(err instanceof Error ? err.message : 'Unable to start the game canvas.');
      return undefined;
    }
  }, []);

  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  useEffect(() => {
    controllerRef.current?.setModalOpen(openModal !== null || !introCompleted);
  }, [openModal, introCompleted]);

  // Sync Android status bar / browser theme-color with active sky mode & Christmas world
  useEffect(() => {
    const color =
      snapshot.worldId === 'new_year'
        ? '#0B1026'
        : snapshot.worldId === 'christmas'
          ? '#0E1F3A'
          : snapshot.skyMode === 'night'
            ? '#0D1630'
            : snapshot.skyMode === 'dust'
              ? '#B86F3E'
              : '#4D96C9';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', color);
    }
  }, [snapshot.skyMode, snapshot.worldId]);

  // Android hardware/gesture Back button support: close open modals first or pause active play
  const openModalRef = useRef(openModal);
  openModalRef.current = openModal;
  const backGuardActiveRef = useRef(false);

  useEffect(() => {
    const needsGuard =
      openModal !== null ||
      snapshot.state === 'PLAYING' ||
      snapshot.state === 'PAUSED';

    if (needsGuard && !backGuardActiveRef.current) {
      try {
        window.history.pushState({ ...(window.history.state ?? {}), ggBackGuard: true }, '');
        backGuardActiveRef.current = true;
      } catch {
        // Ignore restricted iframe history errors
      }
    }
  }, [openModal, snapshot.state]);

  useEffect(() => {
    const onPopState = () => {
      backGuardActiveRef.current = false;
      if (openModalRef.current !== null) {
        setOpenModal(null);
        return;
      }
      const state = snapshotRef.current.state;
      if (state === 'PLAYING') {
        controllerRef.current?.dispatch('PAUSE');
        return;
      }
      if (state === 'PAUSED') {
        controllerRef.current?.dispatch('RESUME');
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const today = getTodayKey();
  const hasClaimableGoal = useMemo(() => {
    const dailyReady = snapshot.dailyReward.lastClaimDate !== today;
    if (dailyReady) return true;
    const missionReady = getDailyMissionsForDate(today).some(
      (m) =>
        !snapshot.missions.dailyClaimed.includes(m.id) &&
        (snapshot.missions.dailyCounters[m.metric] ?? 0) >= m.target,
    );
    if (missionReady) return true;
    const questReady = GENERAL_QUESTS.some(
      (q) =>
        !snapshot.missions.generalClaimed.includes(q.id) &&
        q.unlockCheck(snapshot.lifetimeStats, snapshot.inventory.designs.length) >= q.target,
    );
    if (questReady) return true;
    const achievementReady = ACHIEVEMENTS.some(
      (a) =>
        !snapshot.achievementsClaimed.includes(a.id) &&
        a.getProgress(
          snapshot.lifetimeStats,
          snapshot.inventory.designs.length,
          snapshot.inventory.worlds.length,
        ) >= a.target,
    );
    if (achievementReady) return true;
    const festivalReady = FESTIVAL_MISSIONS.some(
      (fm) =>
        !snapshot.missions.festivalClaimed.includes(fm.id) &&
        fm.check(snapshot.lifetimeStats) >= fm.target,
    );
    if (festivalReady) return true;
    return COLLECTION_MILESTONES.some(
      (cm) =>
        !snapshot.collectionRewardsClaimed.includes(cm.id) &&
        snapshot.inventory.designs.length >= cm.target,
    );
  }, [
    today,
    snapshot.dailyReward.lastClaimDate,
    snapshot.missions,
    snapshot.lifetimeStats,
    snapshot.inventory.designs.length,
    snapshot.inventory.worlds.length,
    snapshot.achievementsClaimed,
    snapshot.collectionRewardsClaimed,
  ]);

  if (initError) {
    return (
      <main className="flex h-[100dvh] w-screen items-center justify-center bg-[#4D96C9] p-6">
        <div className="max-w-sm rounded-2xl border border-[#DDD4C4] bg-[#FAF6EE] p-6 text-center text-[#183247] shadow-lg">
          <h1 className="font-display text-2xl font-bold">Gust &amp; Glide</h1>
          <p className="mt-2 text-sm text-[#4A6579]">{initError}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#0D1630]">
      <OfflineIndicator />

      {/* Isolated full-viewport game playfield */}
      <div
        ref={surfaceRef}
        onContextMenu={(e) => e.preventDefault()}
        className="playfield-surface relative h-full w-full"
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full"
          role="img"
          aria-label="Gust & Glide playfield. A paper kite flies through sky-gates, coins, and cyclones. Tap, click, or press Space or Up Arrow to rise."
        />
      </div>

      {/* Screen-reader live updates */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {snapshot.statusMessage}
      </div>

      {/* Subtle achievement / reward toast banner */}
      {introCompleted && snapshot.toasts.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-50 flex flex-col items-center gap-1.5 px-4">
          {snapshot.toasts.map((t) => (
            <div
              key={t.id}
              className="rounded-xl border border-[#D99B38]/60 bg-[#183247]/92 px-4 py-2 text-center text-white shadow-lg"
            >
              <p className="font-display text-xs font-extrabold text-[#FFE484]">{t.title}</p>
              {t.subtitle && <p className="text-[11px] font-medium text-[#DCE6F7]">{t.subtitle}</p>}
            </div>
          ))}
        </div>
      )}

      {!introCompleted && (
        <IntroSplash
          reducedMotion={snapshot.reducedMotion}
          onComplete={() => setIntroCompleted(true)}
        />
      )}

      {introCompleted && snapshot.state === 'READY' && (
        <TitleOverlay
          bestScore={snapshot.bestScore}
          totalRuns={snapshot.lifetimeStats.totalRuns}
          totalCoins={snapshot.totalCoins}
          muted={snapshot.muted}
          reducedMotion={snapshot.reducedMotion}
          skyMode={snapshot.skyMode}
          worldLabel={snapshot.worldLabel}
          worldId={snapshot.worldId}
          isChristmas={snapshot.worldId === 'christmas' || snapshot.festivalEvent === 'christmas'}
          isNewYear={snapshot.worldId === 'new_year' || snapshot.festivalEvent === 'new_year'}
          newYearUnlocked={snapshot.newYearUnlocked}
          developerMode={snapshot.developerMode}
          gameMode={snapshot.gameMode}
          festivalEvent={snapshot.festivalEvent}
          showTutorialHint={snapshot.prefs.hud.showTutorialHint}
          glowColorId={snapshot.glowColorId}
          glow={snapshot.prefs.glow}
          customization={snapshot.prefs.customization}
          audioSupported={snapshot.audioSupported}
          hasClaimableGoal={hasClaimableGoal}
          onStart={() => controllerRef.current?.dispatch('START')}
          onToggleMute={() => controllerRef.current?.dispatch('TOGGLE_MUTE')}
          onToggleReducedMotion={() =>
            controllerRef.current?.setReducedMotion(!snapshot.reducedMotion)
          }
          onSetSkyMode={(mode) => controllerRef.current?.setSkyMode(mode)}
          onToggleChristmas={() => controllerRef.current?.toggleChristmasTheme()}
          onClaimNewYear={() => controllerRef.current?.claimNewYearEvent()}
          onToggleNewYear={() => controllerRef.current?.toggleNewYearTheme()}
          onSaveGame={() => controllerRef.current?.saveGameNow()}
          onSelectGlowColor={(id) => controllerRef.current?.setGlowColor(id)}
          onOpenModal={(m) => setOpenModal(m)}
        />
      )}

      {snapshot.state === 'PLAYING' && (
        <ScoreHud
          score={snapshot.score}
          bestScore={snapshot.bestScore}
          runCoins={snapshot.runCoins}
          lives={snapshot.lives}
          maxLives={snapshot.maxLives}
          atmosphereLabel={snapshot.atmosphereLabel}
          gameMode={snapshot.gameMode}
          timeRemainingS={snapshot.timeRemainingS}
          challengeGoal={snapshot.challengeGoal}
          activePowerUps={snapshot.activePowerUps}
          currentStreak={snapshot.currentStreak}
          lastScoreAt={snapshot.lastScoreAt}
          muted={snapshot.muted}
          reducedMotion={snapshot.reducedMotion}
          audioSupported={snapshot.audioSupported}
          weather={snapshot.weather}
          nextWeather={snapshot.nextWeather}
          windStrength={snapshot.windStrength}
          windDirectionY={snapshot.windDirectionY}
          windLabel={snapshot.windLabel}
          cycloneIntensity={snapshot.cycloneIntensity}
          cycloneWarning={snapshot.cycloneWarning}
          bossActive={snapshot.bossActive}
          bossName={snapshot.bossName}
          bossRemainingS={snapshot.bossRemainingS}
          rivalActive={snapshot.rivalActive}
          rivalName={snapshot.rivalName}
          rivalScore={snapshot.rivalScore}
          activeEventBanner={snapshot.activeEventBanner}
          hudPrefs={snapshot.prefs.hud}
          activeAbilityId={snapshot.activeAbilityId}
          abilityCooldownS={snapshot.abilityCooldownS}
          abilityActiveRemainingS={snapshot.abilityActiveRemainingS}
          scoreMultiplier={snapshot.scoreMultiplier}
          currentSeed={snapshot.currentSeed}
          diagnostics={snapshot.diagnostics}
          onTriggerAbility={() => controllerRef.current?.triggerActiveAbility()}
          onPause={() => controllerRef.current?.dispatch('PAUSE')}
          onToggleMute={() => controllerRef.current?.dispatch('TOGGLE_MUTE')}
        />
      )}

      {snapshot.state === 'PAUSED' && (
        <PauseOverlay
          score={snapshot.score}
          bestScore={snapshot.bestScore}
          runCoins={snapshot.runCoins}
          muted={snapshot.muted}
          reducedMotion={snapshot.reducedMotion}
          skyMode={snapshot.skyMode}
          glowColorId={snapshot.glowColorId}
          audioSupported={snapshot.audioSupported}
          onResume={() => controllerRef.current?.dispatch('RESUME')}
          onRestart={() => controllerRef.current?.dispatch('RESTART')}
          onMenu={() => controllerRef.current?.dispatch('MENU')}
          onSaveGame={() => controllerRef.current?.saveGameNow()}
          onToggleMute={() => controllerRef.current?.dispatch('TOGGLE_MUTE')}
          onToggleReducedMotion={() =>
            controllerRef.current?.setReducedMotion(!snapshot.reducedMotion)
          }
          onSetSkyMode={(mode) => controllerRef.current?.setSkyMode(mode)}
          onSelectGlowColor={(id) => controllerRef.current?.setGlowColor(id)}
        />
      )}

      {snapshot.state === 'GAME_OVER' && (
        <GameOverOverlay
          score={snapshot.score}
          bestScore={snapshot.bestScore}
          runCoins={snapshot.runCoins}
          totalCoins={snapshot.totalCoins}
          isNewBest={snapshot.isNewBest}
          gameMode={snapshot.gameMode}
          centerPasses={snapshot.centerPasses}
          runBestStreak={snapshot.runBestStreak}
          cyclonesSurvivedRun={snapshot.cyclonesSurvivedRun}
          bossesSurvivedRun={snapshot.bossesSurvivedRun}
          rivalActive={snapshot.rivalActive}
          rivalName={snapshot.rivalName}
          rivalScore={snapshot.rivalScore}
          lifetimeStats={snapshot.lifetimeStats}
          rank={snapshot.rank}
          storageAvailable={snapshot.storageAvailable}
          deathReason={snapshot.deathReason}
          revivedUsed={snapshot.revivedUsed}
          onRevive={() => controllerRef.current?.reviveWithCoins()}
          onRestart={() => controllerRef.current?.dispatch('RESTART')}
          onMenu={() => controllerRef.current?.dispatch('MENU')}
        />
      )}

      {/* Interactive Hub Modals */}
      {openModal === 'modes' && (
        <ModesModal
          snapshot={snapshot}
          onSelectMode={(m) => controllerRef.current?.setGameMode(m)}
          onStartMode={(m) => {
            controllerRef.current?.setGameMode(m);
            controllerRef.current?.dispatch('START');
          }}
          onClose={() => setOpenModal(null)}
        />
      )}

      {openModal === 'worlds' && (
        <WorldsModal
          snapshot={snapshot}
          onSelectWorld={(id) => {
            controllerRef.current?.setWorld(id);
          }}
          onPurchaseWorld={(id) =>
            controllerRef.current?.purchaseItem('worlds', id) ?? {
              ok: false,
              message: 'Unavailable',
            }
          }
          onSelectFestival={(ev) => controllerRef.current?.setFestivalEvent(ev)}
          onClaimNewYear={() =>
            controllerRef.current?.claimNewYearEvent() ?? {
              ok: false,
              message: 'Unavailable',
            }
          }
          onToggleNewYear={() => controllerRef.current?.toggleNewYearTheme()}
          onClose={() => setOpenModal(null)}
        />
      )}

      {openModal === 'shop' && (
        <ShopModal
          snapshot={snapshot}
          onPurchase={(cat, id) =>
            controllerRef.current?.purchaseItem(cat, id) ?? {
              ok: false,
              message: 'Unavailable',
            }
          }
          onEquip={(partial) => controllerRef.current?.equipCustomization(partial)}
          onUpdateGlow={(partial) => controllerRef.current?.updateGlowSettings(partial)}
          onSelectGlowColor={(id) => controllerRef.current?.setGlowColor(id)}
          onClaimCollectionReward={(id) =>
            controllerRef.current?.claimCollectionReward(id) ?? false
          }
          onUpgradeCosmetic={(designId) =>
            controllerRef.current?.upgradeKiteCosmetic(designId) ?? {
              ok: false,
              message: 'Unavailable',
            }
          }
          onClaimNewYear={() =>
            controllerRef.current?.claimNewYearEvent() ?? {
              ok: false,
              message: 'Unavailable',
            }
          }
          onClose={() => setOpenModal(null)}
        />
      )}

      {openModal === 'goals' && (
        <GoalsModal
          snapshot={snapshot}
          onClaimDaily={() => controllerRef.current?.claimDailyReward() ?? false}
          onClaimDailyMission={(id) => controllerRef.current?.claimDailyMission(id) ?? false}
          onClaimQuest={(id) => controllerRef.current?.claimGeneralQuest(id) ?? false}
          onClaimFestivalMission={(id) =>
            controllerRef.current?.claimFestivalMission(id) ?? false
          }
          onClaimAchievement={(id) => controllerRef.current?.claimAchievement(id) ?? false}
          onClose={() => setOpenModal(null)}
        />
      )}

      {openModal === 'ranks' && (
        <RanksModal
          snapshot={snapshot}
          onUpdatePrefs={(partial) => controllerRef.current?.updatePreferences(partial)}
          onClose={() => setOpenModal(null)}
        />
      )}

      {openModal === 'settings' && (
        <SettingsModal
          snapshot={snapshot}
          onUpdateAudio={(partial) => controllerRef.current?.updateAudioSettings(partial)}
          onUpdatePrefs={(partial) => controllerRef.current?.updatePreferences(partial)}
          onToggleReducedMotion={() =>
            controllerRef.current?.setReducedMotion(!snapshot.reducedMotion)
          }
          onEnableDeveloperMode={(code) =>
            controllerRef.current?.enableDeveloperMode(code) ?? {
              ok: false,
              message: 'Unavailable',
            }
          }
          onDisableDeveloperMode={() => controllerRef.current?.disableDeveloperMode()}
          onUnlockAllItems={() => controllerRef.current?.unlockAllCoinItems(true)}
          onSaveGame={() =>
            controllerRef.current?.saveGameNow() ?? {
              ok: false,
              savedAt: null,
              message: 'Unavailable',
            }
          }
          onExportSave={() => controllerRef.current?.exportSaveBackup() ?? '{}'}
          onImportSave={(raw) =>
            controllerRef.current?.importSaveBackup(raw) ?? {
              ok: false,
              message: 'Unavailable',
            }
          }
          onResetProgress={() => controllerRef.current?.resetAllProgress()}
          onClose={() => setOpenModal(null)}
        />
      )}

      {openModal === 'lab' && (
        <Phase4Modal
          snapshot={snapshot}
          onSelectAbility={(id) => controllerRef.current?.setActiveAbility(id)}
          onCraftItem={(id) => controllerRef.current?.craftBlueprintItem(id) ?? false}
          onClaimSeasonTier={(tier) => controllerRef.current?.claimSeasonTier(tier) ?? false}
          onTriggerPrestige={() => controllerRef.current?.triggerPrestige() ?? false}
          onClaimWeekly={(id) => controllerRef.current?.claimWeeklyChallenge(id) ?? false}
          onStartDailySeed={() => controllerRef.current?.startDailySeedChallenge()}
          onCreateCustomChallenge={(raw) =>
            controllerRef.current!.createCustomChallenge(raw)
          }
          onDeleteCustomChallenge={(id) => controllerRef.current?.deleteCustomChallenge(id)}
          onStartCustomChallenge={(id) => controllerRef.current?.startCustomChallenge(id)}
          onExportChallengeCode={(id) => controllerRef.current?.exportChallengeCode(id) ?? ''}
          onImportChallengeCode={(code) =>
            controllerRef.current?.importChallengeCode(code) ?? false
          }
          onGeneratePatternSeed={() => controllerRef.current?.generateNewPatternSeed() ?? 1337}
          onClose={() => setOpenModal(null)}
        />
      )}

      <PersistentMusicPlayer
        gameState={snapshot.state}
        onOpenSettings={() => setOpenModal('settings')}
      />
    </main>
  );
}
