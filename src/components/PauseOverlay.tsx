import { CloudFog, Home, Moon, Play, RotateCcw, Save, Sun, Volume2, VolumeX, Wind } from 'lucide-react';
import type { KiteGlowColorId, SkyMode } from '../game/types.ts';
import { GlowColorPicker } from './GlowColorPicker.tsx';

interface PauseOverlayProps {
  score: number;
  bestScore: number;
  runCoins: number;
  muted: boolean;
  reducedMotion: boolean;
  skyMode: SkyMode;
  glowColorId: KiteGlowColorId;
  audioSupported: boolean;
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
  onSaveGame: () => void;
  onToggleMute: () => void;
  onToggleReducedMotion: () => void;
  onSetSkyMode: (mode: SkyMode) => void;
  onSelectGlowColor: (id: KiteGlowColorId) => void;
}

export function PauseOverlay({
  score,
  bestScore,
  runCoins,
  muted,
  reducedMotion,
  skyMode,
  glowColorId,
  audioSupported,
  onResume,
  onRestart,
  onMenu,
  onSaveGame,
  onToggleMute,
  onToggleReducedMotion,
  onSetSkyMode,
  onSelectGlowColor,
}: PauseOverlayProps) {
  const modeOptions: Array<{ id: SkyMode; label: string; Icon: typeof Sun }> = [
    { id: 'day', label: 'Day', Icon: Sun },
    { id: 'dust', label: 'Dust', Icon: CloudFog },
    { id: 'night', label: 'Night', Icon: Moon },
  ];

  return (
    <div
      className="safe-area-pad fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#183247]/42"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="my-auto flex max-h-[92dvh] w-full max-w-[356px] flex-col items-center overflow-y-auto rounded-2xl border border-[#DDD4C4] bg-[#FAF6EE] px-6 py-5 text-center shadow-[0_16px_40px_rgba(24,50,71,0.32)] sm:py-6">
        <h2 id="pause-title" className="font-display text-2xl font-extrabold text-[#183247]">
          Paused
        </h2>

        <p className="mt-1 text-sm font-medium text-[#4A6579] tabular-nums">
          Score {score} <span aria-hidden="true">·</span> Best {bestScore}{' '}
          <span aria-hidden="true">·</span> {runCoins} coins
        </p>

        <div className="mt-5 flex w-full flex-col gap-2">
          <button
            type="button"
            onClick={onResume}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#E05236] px-6 font-display text-base font-bold text-[#FFFDF9] shadow-[0_3px_0_#B53720] transition-transform duration-100 hover:bg-[#C84329] active:translate-y-[2px] active:shadow-[0_1px_0_#B53720] cursor-pointer whitespace-nowrap"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>Resume</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#DDD4C4] bg-white px-5 text-sm font-semibold text-[#183247] transition-colors hover:bg-[#F3ECE0] cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Restart</span>
          </button>

          <button
            type="button"
            onClick={onSaveGame}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#2F7A78]/35 bg-[#E6F4F2] px-5 text-sm font-bold text-[#1E5C5A] transition-colors hover:bg-[#D4ECE8] cursor-pointer whitespace-nowrap"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>Save Game</span>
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

        <div className="mt-4 flex w-full flex-col items-center gap-3 border-t border-[#E6DEC9] pt-4">
          <div
            className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-[#DDD4C4] bg-[#F3ECE0] p-1"
            role="group"
            aria-label="Sky mode"
          >
            {modeOptions.map(({ id, label, Icon }) => {
              const active = skyMode === id;
              const activeClass =
                id === 'night'
                  ? 'bg-[#183247] text-[#FAF6EE] shadow-sm'
                  : id === 'dust'
                    ? 'bg-[#C46B34] text-[#FFFDF9] shadow-sm'
                    : 'bg-[#E05236] text-[#FFFDF9] shadow-sm';
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSetSkyMode(id)}
                  aria-pressed={active}
                  className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active ? activeClass : 'text-[#4A6579] hover:bg-white/70 hover:text-[#183247]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex w-full items-center justify-center gap-2">
            {audioSupported && (
              <button
                type="button"
                onClick={onToggleMute}
                aria-pressed={muted}
                className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  muted
                    ? 'border-[#183247] bg-[#183247] text-[#FAF6EE]'
                    : 'border-[#DDD4C4] bg-white text-[#183247] hover:bg-[#F3ECE0]'
                }`}
              >
                {muted ? (
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{muted ? 'Muted' : 'Sound'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleReducedMotion}
              aria-pressed={reducedMotion}
              className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                reducedMotion
                  ? 'border-[#183247] bg-[#183247] text-[#FAF6EE]'
                  : 'border-[#DDD4C4] bg-white text-[#183247] hover:bg-[#F3ECE0]'
              }`}
            >
              <Wind className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{reducedMotion ? 'Calm' : 'Motion'}</span>
            </button>
          </div>

          {skyMode === 'night' && (
            <GlowColorPicker
              selectedId={glowColorId}
              onSelect={onSelectGlowColor}
              tone="light"
            />
          )}
        </div>
      </div>
    </div>
  );
}
