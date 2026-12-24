import {
  Clock,
  CloudFog,
  Coins,
  Compass,
  FlaskConical,
  Globe,
  Moon,
  Palette,
  Save,
  Settings,
  Sparkles,
  Sun,
  Target,
  TreePine,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { KITE_GLOW_COLORS } from '../game/atmosphere.ts';
import { FESTIVAL_EVENTS, getGameModeDef } from '../game/catalog.ts';
import { getNewYearEventStatus } from '../game/newYearEvent.ts';
import type {
  FestivalEventId,
  GameModeId,
  GlowPreferences,
  KiteCustomization,
  KiteGlowColorId,
  SkyMode,
} from '../game/types.ts';
import { GlowColorPicker } from './GlowColorPicker.tsx';
import { KitekinLogo } from './KitekinLogo.tsx';
import { KitePreviewCanvas } from './KitePreviewCanvas.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

export type HubModalId = 'modes' | 'worlds' | 'shop' | 'goals' | 'ranks' | 'settings' | 'lab';

interface TitleOverlayProps {
  bestScore: number;
  totalRuns: number;
  totalCoins: number;
  muted: boolean;
  reducedMotion: boolean;
  skyMode: SkyMode;
  worldLabel: string;
  worldId: string;
  isChristmas: boolean;
  isNewYear: boolean;
  newYearUnlocked: boolean;
  developerMode: boolean;
  gameMode: GameModeId;
  festivalEvent: FestivalEventId;
  showTutorialHint: boolean;
  glowColorId: KiteGlowColorId;
  glow: GlowPreferences;
  customization: KiteCustomization;
  audioSupported: boolean;
  hasClaimableGoal: boolean;
  onStart: () => void;
  onToggleMute: () => void;
  onToggleReducedMotion: () => void;
  onSetSkyMode: (mode: SkyMode) => void;
  onToggleChristmas: () => void;
  onClaimNewYear: () => void;
  onToggleNewYear: () => void;
  onSaveGame: () => void;
  onSelectGlowColor: (id: KiteGlowColorId) => void;
  onOpenModal: (modal: HubModalId) => void;
}

export function TitleOverlay({
  bestScore,
  totalRuns,
  totalCoins,
  muted,
  reducedMotion,
  skyMode,
  worldLabel,
  worldId,
  isChristmas,
  isNewYear,
  newYearUnlocked,
  developerMode,
  gameMode,
  festivalEvent,
  showTutorialHint,
  glowColorId,
  glow,
  customization,
  audioSupported,
  hasClaimableGoal,
  onStart,
  onToggleMute,
  onToggleReducedMotion,
  onSetSkyMode,
  onToggleChristmas,
  onClaimNewYear,
  onToggleNewYear,
  onSaveGame,
  onSelectGlowColor,
  onOpenModal,
}: TitleOverlayProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const nyStatus = getNewYearEventStatus(nowMs, newYearUnlocked);
  const canUseNewYear = newYearUnlocked || developerMode;
  const isDarkWorld = worldId === 'christmas' || worldId === 'new_year';
  const isNight = skyMode === 'night' || isDarkWorld;
  const isDust = skyMode === 'dust' && !isDarkWorld;
  const activeSwatch =
    KITE_GLOW_COLORS.find((c) => c.id === glowColorId) ?? KITE_GLOW_COLORS[0];
  const modeDef = getGameModeDef(gameMode);
  const festivalDef =
    festivalEvent !== 'none'
      ? FESTIVAL_EVENTS.find((f) => f.id === festivalEvent) ?? null
      : null;

  const modeOptions: Array<{ id: SkyMode; label: string; Icon: typeof Sun }> = [
    { id: 'day', label: 'Day', Icon: Sun },
    { id: 'dust', label: 'Dust', Icon: CloudFog },
    { id: 'night', label: 'Night', Icon: Moon },
  ];

  const subtitle = isNewYear
    ? 'Soar past midnight gala gates beneath bursting fireworks.'
    : isChristmas
      ? "Glide past candy-cane gates beneath Santa's sleigh."
      : isNight
        ? 'Glide by moonlight with a glowing paper kite.'
        : isDust
          ? 'Ride your kite through a windswept canyon dust storm.'
          : `Guide your paper kite · ${modeDef.name} · ${worldLabel}`;

  const stop = (e: React.PointerEvent) => e.stopPropagation();

  const hubItems: { id: HubModalId; label: string; Icon: typeof Compass; dot?: boolean }[] = [
    { id: 'modes', label: 'Modes', Icon: Compass },
    { id: 'worlds', label: 'Worlds', Icon: Globe },
    { id: 'shop', label: 'Shop', Icon: Palette },
    { id: 'goals', label: 'Goals', Icon: Target, dot: hasClaimableGoal },
    { id: 'ranks', label: 'Ranks', Icon: Trophy },
  ];

  return (
    <div
      className="safe-area-pad animate-panel-enter pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between overflow-y-auto"
      aria-label="Title screen"
    >
      {/* Top utility bar */}
      <div className="pointer-events-auto flex w-full max-w-[680px] flex-wrap items-center justify-between gap-1.5 sm:gap-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2 py-1.5 text-xs font-extrabold tabular-nums sm:px-2.5 ${
              isNight
                ? 'border-white/20 bg-[#1B2B4B]/85 text-[#FFE484]'
                : 'border-[#183247]/15 bg-[#FAF6EE]/92 text-[#8A5A0F]'
            }`}
          >
            <Coins className="h-3.5 w-3.5 text-[#D99B38]" aria-hidden="true" />
            {totalCoins}
          </span>
          {bestScore > 0 && (
            <span
              className={`hidden sm:inline text-xs font-bold tabular-nums ${
                isNight
                  ? 'text-[#FAF6EE] drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]'
                  : 'text-[#183247] drop-shadow-[0_1px_0_rgba(255,255,255,0.65)]'
              }`}
            >
              Best {bestScore}
              {totalRuns > 0 && ` · ${totalRuns} flights`}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-1.5">
          <PWAInstallButton variant="compact" nightMode={isNight} />

          <button
            type="button"
            onPointerDown={stop}
            onClick={(e) => {
              e.stopPropagation();
              onSaveGame();
            }}
            aria-label="Save game"
            title="Save Game"
            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
              isNight
                ? 'border-white/25 bg-[#1B2B4B]/80 text-[#FFE599] hover:bg-[#243963]'
                : 'border-[#183247]/20 bg-[#FAF6EE]/92 text-[#1E5C5A] hover:bg-[#FAF6EE]'
            }`}
          >
            <Save className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onPointerDown={stop}
            onClick={(e) => {
              e.stopPropagation();
              onOpenModal('lab');
            }}
            aria-label="Open Sky Lab"
            title="Sky Lab"
            className={`inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer sm:w-auto sm:px-2.5 ${
              isNight
                ? 'border-white/25 bg-[#1B2B4B]/80 text-[#9CF2E8] hover:bg-[#243963]'
                : 'border-[#2F7A78]/30 bg-[#E6F4F2]/95 text-[#1E5C5A] hover:bg-[#E6F4F2]'
            }`}
          >
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Lab</span>
          </button>

          <button
            type="button"
            onPointerDown={stop}
            onClick={(e) => {
              e.stopPropagation();
              onOpenModal('settings');
            }}
            aria-label="Open settings"
            title="Settings"
            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
              isNight
                ? 'border-white/25 bg-[#1B2B4B]/80 text-[#FAF6EE] hover:bg-[#243963]'
                : 'border-[#183247]/20 bg-[#FAF6EE]/92 text-[#183247] hover:bg-[#FAF6EE]'
            }`}
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onPointerDown={stop}
            onClick={(e) => {
              e.stopPropagation();
              onToggleReducedMotion();
            }}
            aria-pressed={reducedMotion}
            aria-label={reducedMotion ? 'Disable reduced motion' : 'Enable reduced motion'}
            title={reducedMotion ? 'Reduced motion: On' : 'Reduced motion: Off'}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
              reducedMotion
                ? 'border-[#FAF6EE]/60 bg-[#FAF6EE] text-[#183247]'
                : isNight
                  ? 'border-white/25 bg-[#1B2B4B]/80 text-[#FAF6EE] hover:bg-[#243963]'
                  : 'border-[#183247]/20 bg-[#FAF6EE]/92 text-[#183247] hover:bg-[#FAF6EE]'
            }`}
          >
            <Wind className="h-4 w-4" aria-hidden="true" />
          </button>

          {audioSupported && (
            <button
              type="button"
              onPointerDown={stop}
              onClick={(e) => {
                e.stopPropagation();
                onToggleMute();
              }}
              aria-pressed={muted}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              title={muted ? 'Sound: Muted' : 'Sound: On'}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                muted
                  ? 'border-[#FAF6EE]/60 bg-[#FAF6EE] text-[#183247]'
                  : isNight
                    ? 'border-white/25 bg-[#1B2B4B]/80 text-[#FAF6EE] hover:bg-[#243963]'
                    : 'border-[#183247]/20 bg-[#FAF6EE]/92 text-[#183247] hover:bg-[#FAF6EE]'
              }`}
            >
              {muted ? (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Logo Lockup */}
      <div className="flex flex-col items-center pt-1 text-center">
        <div className={isNight ? '' : 'drop-shadow-[0_2px_0_rgba(255,255,255,0.55)]'}>
          <KitekinLogo nightMode={isNight} glowCore={activeSwatch.core} />
        </div>
        <p
          className={`mt-1 max-w-[300px] text-xs font-semibold sm:text-sm ${
            isNight
              ? 'text-[#DCE6F7] drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]'
              : isDust
                ? 'text-[#3A2112] drop-shadow-[0_1px_0_rgba(255,238,205,0.65)]'
                : 'text-[#183247] drop-shadow-[0_1px_0_rgba(255,255,255,0.6)]'
          }`}
        >
          {subtitle}
        </p>
        {festivalDef && (
          <p
            className={`mt-0.5 max-w-[300px] truncate text-[11px] font-bold ${
              isChristmas
                ? 'text-[#FFE28A] drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)]'
                : isNight
                  ? 'text-[#9CF2E8] drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)]'
                  : isDust
                    ? 'text-[#5C3820]'
                    : 'text-[#2F4F66]'
            }`}
          >
            {`Festival: ${festivalDef.name}`}
          </p>
        )}
      </div>

      {/* Menu center: preserved Day / Dust / Night switcher + live glowing kite preview & swatches */}
      <div className="pointer-events-auto my-auto flex flex-col items-center gap-2.5 px-2 pt-2">
        <div
          className={`inline-flex items-center gap-1 rounded-xl border p-1 shadow-sm ${
            isNight
              ? 'border-white/20 bg-[#121E3A]/85'
              : isDust
                ? 'border-[#5C3820]/20 bg-[#FBF0DC]/92'
                : 'border-[#183247]/15 bg-[#FAF6EE]/92'
          }`}
          role="group"
          aria-label="Sky mode"
          onPointerDown={stop}
        >
          {modeOptions.map(({ id, label, Icon }) => {
            const active = !isDarkWorld && skyMode === id;
            const activeClass =
              id === 'night'
                ? 'bg-[#FAF6EE] text-[#183247] shadow-sm'
                : id === 'dust'
                  ? 'bg-[#C46B34] text-[#FFFDF9] shadow-sm'
                  : 'bg-[#E05236] text-[#FFFDF9] shadow-sm';
            const inactiveClass = isNight
              ? 'text-[#CBD8EE] hover:bg-white/10 hover:text-white'
              : isDust
                ? 'text-[#6A452C] hover:bg-[#EFE0C5] hover:text-[#3A2112]'
                : 'text-[#4A6579] hover:bg-[#EDE4D3] hover:text-[#183247]';

            return (
              <button
                key={id}
                type="button"
                onPointerDown={stop}
                onClick={(e) => {
                  e.stopPropagation();
                  onSetSkyMode(id);
                }}
                aria-pressed={active}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 sm:px-3.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active ? activeClass : inactiveClass
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onPointerDown={stop}
            onClick={(e) => {
              e.stopPropagation();
              onToggleChristmas();
            }}
            aria-pressed={isChristmas}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 sm:px-3.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isChristmas
                ? 'bg-[#C82B2B] text-[#FFFDF9] shadow-sm ring-1 ring-[#F2C14E]/60'
                : isNight
                  ? 'text-[#CBD8EE] hover:bg-white/10 hover:text-white'
                  : isDust
                    ? 'text-[#6A452C] hover:bg-[#EFE0C5] hover:text-[#3A2112]'
                    : 'text-[#1E6F4A] hover:bg-[#E4F2EA]'
            }`}
          >
            <TreePine className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Xmas</span>
          </button>
          {canUseNewYear && (
            <button
              type="button"
              onPointerDown={stop}
              onClick={(e) => {
                e.stopPropagation();
                onToggleNewYear();
              }}
              aria-pressed={isNewYear}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 sm:px-3 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isNewYear
                  ? 'bg-[#D4A237] text-[#0F1533] shadow-sm ring-1 ring-[#FFE599]/80'
                  : isNight
                    ? 'text-[#FFE599] hover:bg-white/10'
                    : 'text-[#8C6214] hover:bg-[#F5E9C8]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>2027</span>
            </button>
          )}
        </div>

        {/* New Year 2027 Live Countdown Timer / Claim Banner */}
        {!newYearUnlocked && (nyStatus.phase !== 'expired' || developerMode) && (
          <div
            onPointerDown={stop}
            className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-[#FFE599]/45 bg-[#0F1533]/88 px-3 py-1.5 text-[11px] font-bold text-[#FFF8E1] shadow-md"
          >
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#FFE599]" aria-hidden="true" />
            {nyStatus.phase === 'upcoming' ? (
              <span className="tabular-nums">
                New Year 2027 unlocks in <strong className="text-[#FFE599]">{nyStatus.countdownText}</strong>
                <span className="hidden sm:inline text-[#CBD8EE]"> · Dec 31–Jan 3</span>
              </span>
            ) : nyStatus.phase === 'active' ? (
              <span className="tabular-nums">
                Ends in <strong className="text-[#FFE599]">{nyStatus.countdownText}</strong>
              </span>
            ) : (
              <span>New Year 2027 · Developer Access</span>
            )}
            {(nyStatus.phase === 'active' || developerMode) && (
              <button
                type="button"
                onPointerDown={stop}
                onClick={(e) => {
                  e.stopPropagation();
                  if (developerMode && !nyStatus.canClaim) {
                    onToggleNewYear();
                  } else {
                    onClaimNewYear();
                  }
                }}
                className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#D4A237] px-2.5 text-[11px] font-extrabold text-[#0F1533] hover:bg-[#E5B84B] cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                {developerMode && !nyStatus.canClaim
                  ? isNewYear ? 'Dev Active' : 'Use Now (Dev)'
                  : 'Unlock Forever'}
              </button>
            )}
          </div>
        )}

        {/* Preserved Night Mode glowing kite color selection + live preview */}
        {isNight && (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-white/15 bg-[#121E3A]/82 px-3.5 py-2.5 shadow-lg">
            <KitePreviewCanvas
              customization={customization}
              glow={glow}
              nightBg
              width={164}
              height={74}
              scale={0.95}
              reducedMotion={reducedMotion}
            />
            <GlowColorPicker
              selectedId={glowColorId}
              onSelect={onSelectGlowColor}
              tone="dark"
            />
          </div>
        )}
      </div>

      {/* Lower primary Start anchor + clean 5-icon hub bar */}
      <div className="pointer-events-auto flex w-full max-w-[460px] flex-col items-center gap-2.5 pb-1 text-center">
        <div className="flex w-full max-w-[320px] items-center justify-center">
          <button
            type="button"
            onPointerDown={stop}
            onClick={(e) => {
              e.stopPropagation();
              onStart();
            }}
            className="inline-flex h-12 w-full items-center justify-center rounded-2xl bg-[#E05236] px-6 font-display text-lg font-extrabold tracking-wide text-[#FFFDF9] shadow-[0_5px_0_#B53720,0_12px_24px_rgba(0,0,0,0.28)] transition-transform duration-100 hover:bg-[#C84329] active:translate-y-[2px] active:shadow-[0_3px_0_#B53720] cursor-pointer whitespace-nowrap"
          >
            {gameMode === 'classic' ? 'Start Flight' : `Fly ${modeDef.name}`}
          </button>
        </div>

        {/* Working Hub Navigation Row */}
        <div
          className={`grid w-full grid-cols-5 gap-1.5 rounded-2xl border p-1.5 shadow-md ${
            isNight
              ? 'border-white/15 bg-[#121E3A]/85'
              : 'border-[#183247]/15 bg-[#FAF6EE]/92'
          }`}
          onPointerDown={stop}
        >
          {hubItems.map(({ id, label, Icon, dot }) => (
            <button
              key={id}
              type="button"
              onPointerDown={stop}
              onClick={(e) => {
                e.stopPropagation();
                onOpenModal(id);
              }}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-bold transition-colors cursor-pointer ${
                isNight
                  ? 'text-[#DCE6F7] hover:bg-white/12'
                  : 'text-[#183247] hover:bg-[#EAE1D0]'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{label}</span>
              {dot && (
                <span
                  className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-[#E05236]"
                  aria-label="Reward ready"
                />
              )}
            </button>
          ))}
        </div>

        {showTutorialHint && totalRuns === 0 && (
          <div
            className={`rounded-xl border px-3 py-1.5 text-[11px] font-bold shadow-sm ${
              isNight
                ? 'border-white/20 bg-[#121E3A]/85 text-[#FFE484]'
                : 'border-[#183247]/15 bg-[#FAF6EE]/95 text-[#183247]'
            }`}
          >
            Tip: Tap, click, or press Space to lift your kite through each sky-gate
          </div>
        )}

        <div className="hidden sm:block text-[11px] font-semibold text-[#FAF6EE] drop-shadow-[0_1px_2px_rgba(24,50,71,0.85)]">
          Space / Up / Tap Flap <span aria-hidden="true">·</span> P or Esc Pause{' '}
          <span aria-hidden="true">·</span> M Mute
        </div>
      </div>
    </div>
  );
}
