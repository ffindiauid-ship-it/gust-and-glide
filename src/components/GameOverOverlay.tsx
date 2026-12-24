import { Award, Coins, Heart, Home, RotateCcw } from 'lucide-react';
import { getGameModeDef } from '../game/catalog.ts';
import { GAME_CONFIG } from '../game/config.ts';
import type { GameModeId, LifetimeStats, WindRank } from '../game/types.ts';
import { RankCrest } from './RankCrest.tsx';

interface GameOverOverlayProps {
  score: number;
  bestScore: number;
  runCoins: number;
  totalCoins: number;
  isNewBest: boolean;
  gameMode: GameModeId;
  centerPasses: number;
  runBestStreak: number;
  cyclonesSurvivedRun: number;
  bossesSurvivedRun: number;
  rivalActive: boolean;
  rivalName: string | null;
  rivalScore: number;
  lifetimeStats: LifetimeStats;
  rank: WindRank;
  storageAvailable: boolean;
  deathReason: 'obstacle' | 'ground' | 'ceiling' | 'time_up' | null;
  revivedUsed?: boolean;
  onRevive?: () => void;
  onRestart: () => void;
  onMenu: () => void;
}

const REASON_LABELS: Record<'obstacle' | 'ground' | 'ceiling' | 'time_up', string> = {
  obstacle: 'Clipped a sky-gate',
  ground: 'Touched the ground terrace',
  ceiling: 'Drifted into the upper wind boundary',
  time_up: 'Time Attack sprint complete!',
};

export function GameOverOverlay({
  score,
  bestScore,
  runCoins,
  totalCoins,
  isNewBest,
  gameMode,
  centerPasses,
  runBestStreak,
  cyclonesSurvivedRun,
  bossesSurvivedRun,
  rivalActive,
  rivalName,
  rivalScore,
  lifetimeStats,
  rank,
  storageAvailable,
  deathReason,
  revivedUsed = false,
  onRevive,
  onRestart,
  onMenu,
}: GameOverOverlayProps) {
  const modeDef = getGameModeDef(gameMode);
  const reviveCost = GAME_CONFIG.REVIVE_COST_COINS;
  const canShowRevive = Boolean(onRevive) && !revivedUsed && deathReason !== 'time_up';
  const rivalResult =
    rivalActive && rivalName
      ? score > rivalScore
        ? `Beat AI ${rivalName} (${score}–${rivalScore})`
        : score < rivalScore
          ? `Lost to AI ${rivalName} (${score}–${rivalScore})`
          : `Drew AI ${rivalName} (${score}–${rivalScore})`
      : null;

  return (
    <div
      className="safe-area-pad fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#183247]/35"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="my-auto flex max-h-[92dvh] w-full max-w-[368px] flex-col items-center overflow-y-auto rounded-2xl border border-[#DDD4C4] bg-[#FAF6EE] px-6 py-5 text-center shadow-[0_18px_44px_rgba(24,50,71,0.3)] sm:py-6">
        <RankCrest rank={rank} />

        <h2 id="gameover-title" className="mt-2 font-display text-2xl font-extrabold text-[#183247]">
          {deathReason === 'time_up' ? 'Time Up!' : 'Flight Complete'}
        </h2>

        <p className="mt-0.5 text-xs font-semibold text-[#4A6579]">
          {modeDef.name}
          {deathReason ? ` · ${REASON_LABELS[deathReason]}` : ''}
        </p>

        <div className="mt-4 grid w-full grid-cols-3 divide-x divide-[#DDD4C4] border-y border-[#DDD4C4] py-3.5">
          <div className="flex flex-col items-center pr-2">
            <span className="text-[11px] font-semibold text-[#4A6579]">Score</span>
            <span className="mt-1 font-display text-3xl leading-none font-extrabold text-[#183247] tabular-nums">
              {score}
            </span>
          </div>
          <div className="flex flex-col items-center px-2">
            <span className="text-[11px] font-semibold text-[#4A6579]">Best</span>
            <span className="mt-1 font-display text-3xl leading-none font-extrabold text-[#2F7A78] tabular-nums">
              {bestScore}
            </span>
          </div>
          <div className="flex flex-col items-center pl-2">
            <span className="text-[11px] font-semibold text-[#4A6579]">Coins</span>
            <span className="mt-1 inline-flex items-center gap-0.5 font-display text-2xl leading-none font-extrabold text-[#C9881E] tabular-nums">
              <Coins className="h-4 w-4" aria-hidden="true" />+{runCoins}
            </span>
          </div>
        </div>

        <p className="mt-3 text-xs font-medium text-[#4A6579] tabular-nums">
          {centerPasses} {centerPasses === 1 ? 'center' : 'centers'}
          <span aria-hidden="true"> · </span>
          Streak {runBestStreak}
          {cyclonesSurvivedRun > 0 && (
            <>
              <span aria-hidden="true"> · </span>
              {cyclonesSurvivedRun} {cyclonesSurvivedRun === 1 ? 'cyclone' : 'cyclones'}
            </>
          )}
          {bossesSurvivedRun > 0 && (
            <>
              <span aria-hidden="true"> · </span>
              {bossesSurvivedRun} {bossesSurvivedRun === 1 ? 'boss' : 'bosses'}
            </>
          )}
          <span aria-hidden="true"> · </span>
          {lifetimeStats.totalRuns} flights
        </p>

        {rivalResult && (
          <p className="mt-1.5 rounded-full bg-[#E8F1F8] px-3 py-1 text-[11px] font-bold text-[#183247] tabular-nums">
            {rivalResult} · Offline AI
          </p>
        )}

        {isNewBest && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-[#B37517]">
            <Award className="h-4 w-4" aria-hidden="true" />
            <span>New mode best!</span>
          </p>
        )}

        {!storageAvailable && (
          <p className="mt-2 text-xs text-[#4A6579]">
            Browser storage unavailable — progress kept for this session only.
          </p>
        )}

        <div className="mt-5 flex w-full flex-col gap-2">
          {canShowRevive && (
            <button
              type="button"
              disabled={totalCoins < reviveCost}
              onClick={onRevive}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D99B38] to-[#F3C770] px-4 font-display text-sm font-extrabold text-[#183247] shadow-[0_3px_0_#A87320] transition-transform duration-100 hover:brightness-105 active:translate-y-[2px] disabled:opacity-50 disabled:grayscale disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              <Heart className="h-4 w-4 fill-[#E05236] text-[#E05236]" aria-hidden="true" />
              <span>
                {totalCoins >= reviveCost
                  ? `Revive +1 Extra Heart · ${reviveCost} Coins`
                  : `Need ${reviveCost} Coins for +1 Heart (${totalCoins}/${reviveCost})`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onRestart}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#E05236] px-6 font-display text-base font-bold text-[#FFFDF9] shadow-[0_3px_0_#B53720] transition-transform duration-100 hover:bg-[#C84329] active:translate-y-[2px] active:shadow-[0_1px_0_#B53720] cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>New Flight</span>
          </button>

          <button
            type="button"
            onClick={onMenu}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-transparent bg-transparent px-5 text-sm font-semibold text-[#4A6579] transition-colors hover:bg-[#EFE7D9] hover:text-[#183247] cursor-pointer whitespace-nowrap"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Menu</span>
          </button>
        </div>

        <p className="mt-2.5 text-xs font-medium text-[#4A6579]">
          Press Space or Enter to fly again
        </p>
      </div>
    </div>
  );
}
