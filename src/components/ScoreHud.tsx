import {
  AlertTriangle,
  Cloud,
  Coins,
  Heart,
  Pause,
  Shield,
  Sparkles,
  Swords,
  Timer,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getAbilityDef } from '../game/advancedSystems.ts';
import { getGameModeDef, POWER_UP_META, WEATHER_META } from '../game/catalog.ts';
import type {
  ActivePowerUp,
  GameModeId,
  HudPreferences,
  KiteAbilityId,
  PerformanceDiagnostics,
  WeatherType,
} from '../game/types.ts';

interface ScoreHudProps {
  score: number;
  bestScore: number;
  runCoins: number;
  lives?: number;
  maxLives?: number;
  atmosphereLabel: string;
  gameMode: GameModeId;
  timeRemainingS: number | null;
  challengeGoal: number | null;
  activePowerUps: ActivePowerUp[];
  currentStreak: number;
  lastScoreAt: number;
  muted: boolean;
  reducedMotion: boolean;
  audioSupported: boolean;
  weather: WeatherType;
  nextWeather: WeatherType;
  windStrength: number;
  windDirectionY: number;
  windLabel: string;
  cycloneIntensity: number;
  cycloneWarning: boolean;
  bossActive: boolean;
  bossName: string | null;
  bossRemainingS: number;
  rivalActive: boolean;
  rivalName: string | null;
  rivalScore: number;
  activeEventBanner: string | null;
  hudPrefs: HudPreferences;
  activeAbilityId: KiteAbilityId;
  abilityCooldownS: number;
  abilityActiveRemainingS: number;
  scoreMultiplier: number;
  currentSeed: string;
  diagnostics: PerformanceDiagnostics;
  onTriggerAbility: () => void;
  onPause: () => void;
  onToggleMute: () => void;
}

export function ScoreHud({
  score,
  bestScore,
  runCoins,
  lives = 3,
  maxLives = 3,
  atmosphereLabel,
  gameMode,
  timeRemainingS,
  challengeGoal,
  activePowerUps,
  currentStreak,
  lastScoreAt,
  muted,
  reducedMotion,
  audioSupported,
  weather,
  nextWeather,
  windStrength,
  windDirectionY,
  windLabel,
  cycloneIntensity,
  cycloneWarning,
  bossActive,
  bossName,
  bossRemainingS,
  rivalActive,
  rivalName,
  rivalScore,
  activeEventBanner,
  hudPrefs,
  activeAbilityId,
  abilityCooldownS,
  abilityActiveRemainingS,
  scoreMultiplier,
  currentSeed,
  diagnostics,
  onTriggerAbility,
  onPause,
  onToggleMute,
}: ScoreHudProps) {
  const [popKey, setPopKey] = useState(0);
  const modeDef = getGameModeDef(gameMode);
  const abilityDef = getAbilityDef(activeAbilityId);
  const weatherLabel = WEATHER_META[weather]?.label ?? 'Clear';
  const nextWeatherLabel = WEATHER_META[nextWeather]?.label ?? 'Clear';
  const windArrow = windDirectionY < -0.15 ? '↑' : windDirectionY > 0.15 ? '↓' : '→';
  const isCompact = hudPrefs.layout === 'compact';

  useEffect(() => {
    if (lastScoreAt > 0 && !reducedMotion) {
      setPopKey((prev) => prev + 1);
    }
  }, [lastScoreAt, reducedMotion]);

  return (
    <div className="safe-area-pad pointer-events-none fixed inset-x-0 top-0 z-10 flex items-start justify-between">
      {/* Left compact best, coins & active mode/sky */}
      <div className="flex min-w-[106px] flex-col items-start gap-1 pt-1">
        <div className="flex items-center gap-1.5">
          <div className="rounded-lg bg-[#183247]/35 px-2.5 py-1 text-xs font-semibold text-[#FFFDF9] tabular-nums">
            Best {bestScore}
          </div>
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#183247]/35 px-2 py-1 text-xs font-bold text-[#FFE46B] tabular-nums">
            <Coins className="h-3 w-3" aria-hidden="true" />
            {runCoins}
          </div>
          <div
            className="inline-flex items-center gap-1 rounded-lg bg-[#183247]/42 px-2 py-1 text-xs font-bold"
            title={`${lives} of ${maxLives} hearts remaining`}
            aria-label={`${lives} of ${maxLives} hearts remaining`}
          >
            {Array.from({ length: Math.max(1, maxLives) }, (_, idx) => idx + 1).map((i) => (
              <Heart
                key={i}
                className={`h-3.5 w-3.5 transition-colors duration-200 ${
                  i <= lives
                    ? 'fill-[#E05236] text-[#E05236] drop-shadow-[0_1px_1px_rgba(24,50,71,0.4)]'
                    : 'fill-[#CBD5E1] text-[#94A3B8] drop-shadow-[0_1px_1px_rgba(24,50,71,0.35)]'
                }`}
                aria-hidden="true"
              />
            ))}
          </div>
        </div>
        {!isCompact && (
          <span className="pl-1 text-[11px] font-semibold text-[#FFFDF9]/92 drop-shadow-[0_1px_2px_rgba(24,50,71,0.72)]">
            {atmosphereLabel} · {modeDef.name}
          </span>
        )}
        {(gameMode === 'daily_seed' || gameMode === 'custom_challenge') && (
          <span className="rounded-md bg-[#183247]/55 px-2 py-0.5 text-[10px] font-bold text-[#FFE484] tabular-nums">
            Seed {currentSeed}
          </span>
        )}
        {challengeGoal !== null && (
          <span className="pl-1 text-[11px] font-bold text-[#F3C770] drop-shadow-[0_1px_2px_rgba(24,50,71,0.8)] tabular-nums">
            Goal {score}/{challengeGoal}
          </span>
        )}
        {hudPrefs.showDiagnostics && (
          <span className="rounded-md bg-[#183247]/65 px-2 py-0.5 text-[10px] font-bold text-[#A7F9DF] tabular-nums">
            {diagnostics.fps} FPS · {diagnostics.frameTimeMs}ms · {diagnostics.effectiveQuality.toUpperCase()}
          </span>
        )}
        {hudPrefs.showWeatherBadge && (
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#183247]/42 px-2 py-0.5 text-[10px] font-bold text-[#FAF6EE]">
            <Cloud className="h-3 w-3 text-[#B5EAFF]" aria-hidden="true" />
            <span>{weatherLabel}</span>
            {nextWeather !== weather && (
              <span className="text-[#FAF6EE]/65">→ {nextWeatherLabel}</span>
            )}
          </div>
        )}
        {hudPrefs.showWindMeter && (
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#183247]/42 px-2 py-0.5 text-[10px] font-bold text-[#FAF6EE]">
            <Wind className="h-3 w-3 text-[#A7F9DF]" aria-hidden="true" />
            <span className="tabular-nums">{windArrow}</span>
            <span className="h-1.5 w-10 overflow-hidden rounded-full bg-white/20">
              <span
                className="block h-full rounded-full bg-[#A7F9DF]"
                style={{ width: `${Math.round(Math.max(0.08, Math.min(1, windStrength)) * 100)}%` }}
              />
            </span>
            <span className="hidden sm:inline text-[#FAF6EE]/80">{windLabel}</span>
          </div>
        )}
        {hudPrefs.showCycloneMeter && (cycloneIntensity > 0.05 || cycloneWarning) && (
          <div
            className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-[10px] font-extrabold text-white ${
              cycloneWarning ? 'bg-[#B53720]/85' : 'bg-[#4E317A]/70'
            }`}
          >
            {cycloneWarning && <AlertTriangle className="h-3 w-3" aria-hidden="true" />}
            <span>{cycloneWarning ? 'Cyclone Ahead' : 'Cyclone'}</span>
            <span className="h-1.5 w-10 overflow-hidden rounded-full bg-white/25">
              <span
                className="block h-full rounded-full bg-[#FFD94D]"
                style={{ width: `${Math.round(Math.max(0.1, Math.min(1, cycloneIntensity)) * 100)}%` }}
              />
            </span>
          </div>
        )}
      </div>

      {/* Center score (+ Time Attack timer & active power-up timers) */}
      <div className="flex flex-col items-center">
        <div
          key={popKey}
          aria-live="off"
          aria-label={`Score ${score}`}
          className={`font-display text-[2.85rem] leading-none font-extrabold text-[#FFFDF9] drop-shadow-[0_3px_0_rgba(24,50,71,0.72)] sm:text-[3.4rem] tabular-nums ${
            popKey > 0 && !reducedMotion ? 'animate-score-pop' : ''
          }`}
        >
          {score}
        </div>
        {timeRemainingS !== null && (
          <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-[#183247]/65 px-2.5 py-0.5 text-xs font-extrabold text-[#FFE46B] tabular-nums">
            <Timer className="h-3 w-3" aria-hidden="true" />
            {Math.ceil(timeRemainingS)}s
          </span>
        )}
        {scoreMultiplier > 1 && (
          <span className="mt-0.5 rounded-full bg-[#D99B38] px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-sm tabular-nums">
            {scoreMultiplier}× SURGE
          </span>
        )}
        {currentStreak >= 2 && (
          <span className="mt-0.5 text-xs font-bold text-[#F3C770] drop-shadow-[0_1px_2px_rgba(24,50,71,0.85)] tabular-nums">
            Center ×{currentStreak}
          </span>
        )}
        {bossActive && bossName && (
          <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-[#FF9B7A]/50 bg-[#8F1D2C]/88 px-2.5 py-0.5 text-[10px] font-extrabold text-[#FFE484] shadow-sm tabular-nums">
            <Swords className="h-3 w-3" aria-hidden="true" />
            {bossName} · {Math.ceil(bossRemainingS)}s
          </span>
        )}
        {hudPrefs.showRivalTag && rivalActive && rivalName && (
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#183247]/68 px-2.5 py-0.5 text-[10px] font-bold text-[#DCE6F7] tabular-nums">
            AI Rival {rivalName}: {rivalScore}
          </span>
        )}
        {activeEventBanner && (
          <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-[#FFE484]/50 bg-[#183247]/80 px-2.5 py-0.5 text-[10px] font-extrabold text-[#FFE484] shadow-sm">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            {activeEventBanner}
          </span>
        )}
        {activePowerUps.length > 0 && (
          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1">
            {activePowerUps.map((p) => {
              const meta = POWER_UP_META[p.type];
              return (
                <span
                  key={p.type}
                  className="inline-flex items-center gap-1 rounded-full border border-white/30 px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm tabular-nums"
                  style={{ backgroundColor: meta.bg }}
                >
                  {p.type === 'shield' && <Shield className="h-2.5 w-2.5" aria-hidden="true" />}
                  {meta.shortLabel} {Math.ceil(p.remaining)}s
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Right utility buttons */}
      <div className="pointer-events-auto flex min-w-[92px] items-center justify-end gap-2">
        {audioSupported && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onToggleMute();
            }}
            aria-pressed={muted}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#183247]/20 bg-[#FAF6EE]/92 text-[#183247] shadow-sm transition-colors hover:bg-[#FAF6EE] cursor-pointer"
          >
            {muted ? (
              <VolumeX className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Volume2 className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        )}

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onPause();
          }}
          aria-label="Pause game"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#183247]/20 bg-[#FAF6EE]/92 text-[#183247] shadow-sm transition-colors hover:bg-[#FAF6EE] cursor-pointer"
        >
          <Pause className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Bottom-right active kite ability trigger button (touch-friendly) */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          if (abilityCooldownS <= 0) onTriggerAbility();
        }}
        onClick={(e) => e.stopPropagation()}
        disabled={abilityCooldownS > 0}
        aria-label={`Activate ${abilityDef.name} ability`}
        className={`pointer-events-auto fixed bottom-[max(20px,env(safe-area-inset-bottom))] right-[max(16px,env(safe-area-inset-right))] z-20 flex h-14 min-w-[66px] flex-col items-center justify-center rounded-2xl border px-3 shadow-lg transition-transform tabular-nums sm:bottom-6 sm:right-6 ${
          abilityActiveRemainingS > 0
            ? 'border-white bg-[#183247] text-[#FFE484] scale-105'
            : abilityCooldownS > 0
              ? 'border-white/25 bg-[#183247]/55 text-white/75 cursor-not-allowed'
              : 'border-white/60 text-white active:scale-95 cursor-pointer'
        }`}
        style={
          abilityCooldownS <= 0 && abilityActiveRemainingS <= 0
            ? { backgroundColor: abilityDef.accent }
            : undefined
        }
      >
        <Zap className="h-4 w-4" aria-hidden="true" />
        <span className="mt-0.5 text-[10px] font-extrabold leading-none">
          {abilityActiveRemainingS > 0
            ? `${abilityActiveRemainingS.toFixed(1)}s`
            : abilityCooldownS > 0
              ? `${Math.ceil(abilityCooldownS)}s`
              : abilityDef.shortName}
        </span>
      </button>
    </div>
  );
}
