import {
  Award,
  BookOpen,
  Check,
  Clock,
  Code2,
  Coins,
  Download,
  Flame,
  Gift,
  Lock,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  Star,
  Trophy,
  Unlock,
  Upload,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MusicPlayerWidget } from './MusicPlayerWidget.tsx';
import {
  getNewYearEventStatus,
  isNewYearLockedItem,
  NEW_YEAR_KITE_ASSETS,
  NEW_YEAR_WORLD_ID,
} from '../game/newYearEvent.ts';
import {
  ACHIEVEMENTS,
  COLLECTION_MILESTONES,
  DAILY_REWARD_DAYS,
  FESTIVAL_EVENTS,
  FESTIVAL_MISSIONS,
  GAME_MODES,
  GENERAL_QUESTS,
  getDailyMissionsForDate,
  getTodayKey,
  KITE_BODY_COLORS,
  KITE_BORDERS,
  KITE_DESIGNS,
  KITE_PATTERNS,
  KITE_TAIL_COLORS,
  KITE_TAILS,
  PARTICLE_TRAILS,
  RARITY_META,
  TAIL_LENGTHS,
  WORLDS,
} from '../game/catalog.ts';
import type { ShopCategory } from '../game/controller.ts';
import type {
  AudioSettings,
  FestivalEventId,
  GameModeId,
  GameSnapshot,
  GlowPreferences,
  HudPreferences,
  KiteCustomization,
  KiteDesignId,
  KiteGlowColorId,
  KiteGlowStyle,
  Preferences,
  WorldId,
} from '../game/types.ts';
import { GlowColorPicker } from './GlowColorPicker.tsx';
import { KitePreviewCanvas } from './KitePreviewCanvas.tsx';
import { ModalFrame } from './ModalFrame.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

function CoinBadge({ amount, devMode }: { amount: number; devMode?: boolean }) {
  return (
    <div className="flex items-center gap-1.5">
      {devMode && (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#2F7A78]/40 bg-[#E6F4F2] px-2 py-1 text-[10px] font-extrabold uppercase tracking-wide text-[#1E5C5A]">
          <Code2 className="h-3 w-3" aria-hidden="true" />
          Dev Free
        </span>
      )}
      <span className="inline-flex items-center gap-1 rounded-full border border-[#D99B38]/40 bg-[#FFF4D1] px-2.5 py-1 text-xs font-extrabold text-[#8A5A0F] tabular-nums">
        <Coins className="h-3.5 w-3.5 text-[#C9881E]" aria-hidden="true" />
        {amount}
      </span>
    </div>
  );
}

// ============================================================
// 1. SEVEN GAME MODES MODAL
// ============================================================
export function ModesModal({
  snapshot,
  onSelectMode,
  onStartMode,
  onClose,
}: {
  snapshot: GameSnapshot;
  onSelectMode: (mode: GameModeId) => void;
  onStartMode: (mode: GameModeId) => void;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState<'all' | 'core' | 'extra'>('all');
  const coreCount = GAME_MODES.filter((m) => m.category === 'core').length;
  const extraCount = GAME_MODES.filter((m) => m.category === 'extra').length;
  const visibleModes =
    filter === 'all' ? GAME_MODES : GAME_MODES.filter((m) => m.category === filter);

  return (
    <ModalFrame
      title="Game Modes"
      subtitle={`${GAME_MODES.length} ways to fly your kite`}
      onClose={onClose}
      maxWidthClass="max-w-[600px]"
    >
      <div className="mb-3 flex flex-wrap gap-1.5 border-b border-[#E5DCC9] pb-2.5">
        {(
          [
            ['all', `All ${GAME_MODES.length}`],
            ['core', `Core ${coreCount}`],
            ['extra', `Extra ${extraCount}`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
              filter === id
                ? 'bg-[#183247] text-[#FAF6EE]'
                : 'bg-[#EDE5D5] text-[#4A6579] hover:text-[#183247]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {visibleModes.map((m) => {
          const active = snapshot.gameMode === m.id;
          const best = snapshot.lifetimeStats.bestByMode[m.id] ?? 0;
          return (
            <div
              key={m.id}
              className={`flex flex-col justify-between rounded-xl border p-3.5 transition-colors ${
                active
                  ? 'border-[#183247] bg-white shadow-sm'
                  : 'border-[#E0D6C3] bg-[#FFFDF8]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: m.accent }}
                      aria-hidden="true"
                    />
                    <h3 className="font-display text-sm font-extrabold text-[#183247]">
                      {m.name}
                    </h3>
                  </div>
                  <span className="text-[11px] font-bold text-[#4A6579] tabular-nums">
                    Best {best}
                  </span>
                </div>
                <p className="mt-1 text-xs font-semibold text-[#2F7A78]">{m.tagline}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#4A6579]">{m.rules}</p>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSelectMode(m.id)}
                  className={`inline-flex h-9 flex-1 items-center justify-center rounded-lg border text-xs font-bold cursor-pointer ${
                    active
                      ? 'border-[#183247] bg-[#183247] text-[#FAF6EE]'
                      : 'border-[#DDD4C4] bg-[#F5EFE2] text-[#183247] hover:bg-[#EAE1CE]'
                  }`}
                >
                  {active ? 'Selected' : 'Select'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onStartMode(m.id);
                    onClose();
                  }}
                  aria-label={`Play ${m.name}`}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-[#E05236] px-3 text-xs font-bold text-white hover:bg-[#C84329] cursor-pointer"
                >
                  <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                  Fly
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </ModalFrame>
  );
}

// ============================================================
// 2. WORLDS & ENVIRONMENTS MODAL (preserves Day/Dust/Night!)
// ============================================================
export function WorldsModal({
  snapshot,
  onSelectWorld,
  onPurchaseWorld,
  onSelectFestival,
  onClaimNewYear,
  onToggleNewYear,
  onClose,
}: {
  snapshot: GameSnapshot;
  onSelectWorld: (id: WorldId) => void;
  onPurchaseWorld: (id: WorldId) => { ok: boolean; message: string };
  onSelectFestival: (eventId: FestivalEventId) => void;
  onClaimNewYear: () => { ok: boolean; message: string };
  onToggleNewYear: () => void;
  onClose: () => void;
}) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const nyStatus = getNewYearEventStatus(nowMs, snapshot.newYearUnlocked);
  const canUseNewYear = snapshot.newYearUnlocked || snapshot.developerMode;

  return (
    <ModalFrame
      title="Worlds & Festivals"
      subtitle={`Day, Dust & Night live in Canyon Sanctuary — ${WORLDS.length} total worlds`}
      rightSlot={<CoinBadge amount={snapshot.totalCoins} devMode={snapshot.developerMode} />}
      onClose={onClose}
      maxWidthClass="max-w-[600px]"
    >
      <div className="mb-3 overflow-hidden rounded-xl border border-[#C82B2B]/30 bg-gradient-to-r from-[#0E1F3A] via-[#1C3D5A] to-[#0E1F3A] relative">
        <img
          src="/src/assets/images/christmas_festival_banner_1798141564475.jpg"
          alt="Festive pine garland with warm twinkling Christmas lights over a snowy village"
          referrerPolicy="no-referrer"
          className="h-24 w-full object-cover object-center opacity-80"
        />
        <div className="absolute inset-0 flex items-center justify-between gap-3 bg-gradient-to-r from-[#0B172B]/88 via-[#0B172B]/55 to-[#0B172B]/25 px-3.5 py-2">
          <div className="min-w-0">
            <p className="font-display text-sm font-extrabold text-[#FFF7E6] drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
              Christmas Celebration
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-[#DCE9F7]">
              Candy-cane gates · Santa’s sleigh · pine garlands & snowfall
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onSelectFestival(snapshot.festivalEvent === 'christmas' ? 'none' : 'christmas');
              if (snapshot.worldId !== 'christmas' && snapshot.festivalEvent !== 'christmas') {
                onSelectWorld('christmas');
              }
            }}
            className={`inline-flex h-9 shrink-0 items-center justify-center rounded-lg px-3 text-xs font-extrabold whitespace-nowrap cursor-pointer ${
              snapshot.festivalEvent === 'christmas' && snapshot.worldId === 'christmas'
                ? 'bg-[#1E6F4A] text-white'
                : 'bg-[#C82B2B] text-white hover:bg-[#AA2222]'
            }`}
          >
            {snapshot.festivalEvent === 'christmas' && snapshot.worldId === 'christmas'
              ? 'Active'
              : 'Activate'}
          </button>
        </div>
      </div>

      {/* New Year 2027 Timer-Unlocked Spotlight Card */}
      <div className="mb-3 overflow-hidden rounded-xl border border-[#D4A237]/50 bg-gradient-to-r from-[#0B1026] via-[#1D2152] to-[#0B1026] relative">
        <img
          src="/src/assets/images/new_year_world_card_1798141915612.jpg"
          alt="Midnight Gala 2027 city skyline illuminated with golden and rose fireworks"
          referrerPolicy="no-referrer"
          className="h-24 w-full object-cover object-center opacity-80"
        />
        <div className="absolute inset-0 flex items-center justify-between gap-3 bg-gradient-to-r from-[#0B1026]/92 via-[#0B1026]/62 to-[#0B1026]/28 px-3.5 py-2">
          <div className="min-w-0">
            <p className="font-display text-sm font-extrabold text-[#FFE599] drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]">
              New Year 2027 Gala
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-[#E8ECFA] tabular-nums">
              {snapshot.newYearUnlocked ? (
                'Unlocked forever · Saved in your game'
              ) : nyStatus.phase === 'upcoming' ? (
                <>
                  <Clock className="h-3 w-3 shrink-0 text-[#FFE599]" aria-hidden="true" />
                  <span>Unlocks in {nyStatus.countdownText} · 31 Dec–3 Jan</span>
                </>
              ) : nyStatus.phase === 'active' ? (
                <>
                  <Clock className="h-3 w-3 shrink-0 text-[#FFE599]" aria-hidden="true" />
                  <span>Claim before {nyStatus.countdownText} left!</span>
                </>
              ) : (
                'Limited event ended (31-12-2026 to 03-01-2027)'
              )}
            </p>
          </div>
          {snapshot.newYearUnlocked || snapshot.developerMode ? (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onToggleNewYear();
                }}
                className={`inline-flex h-9 shrink-0 items-center justify-center rounded-lg px-3 text-xs font-extrabold whitespace-nowrap cursor-pointer ${
                  snapshot.worldId === NEW_YEAR_WORLD_ID
                    ? 'bg-[#FFE599] text-[#0F1533]'
                    : 'bg-[#D4A237] text-[#0F1533] hover:bg-[#E5B84B]'
                }`}
              >
                {snapshot.worldId === NEW_YEAR_WORLD_ID
                  ? 'Active'
                  : snapshot.developerMode && !snapshot.newYearUnlocked
                    ? 'Preview (Dev)'
                    : 'Activate'}
              </button>
              {!snapshot.newYearUnlocked && snapshot.developerMode && (
                <button
                  type="button"
                  onClick={() => {
                    const res = onClaimNewYear();
                    setFeedback(res.message);
                  }}
                  title="Permanently unlock New Year 2027"
                  className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-[#FFE599]/60 bg-[#0F1533]/80 px-2.5 text-[11px] font-bold text-[#FFE599] hover:bg-[#1B2452] whitespace-nowrap cursor-pointer"
                >
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Save
                </button>
              )}
            </div>
          ) : nyStatus.canClaim ? (
            <button
              type="button"
              onClick={() => {
                const res = onClaimNewYear();
                setFeedback(res.message);
              }}
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-[#D4A237] px-3 text-xs font-extrabold text-[#0F1533] hover:bg-[#E5B84B] whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Unlock Forever
            </button>
          ) : (
            <span className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-black/55 px-2.5 text-[11px] font-bold text-[#FFE599] whitespace-nowrap">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Locked
            </span>
          )}
        </div>
      </div>

      <div className="mb-3 rounded-xl border border-[#E0D6C3] bg-[#FFF9ED] p-3">
        <p className="text-xs font-extrabold text-[#183247]">Festival Sky Event</p>
        <p className="mt-0.5 text-[11px] text-[#4A6579]">
          Decorates the sky with banners, lanterns & festive colors without replacing your world.
        </p>
        <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
          {FESTIVAL_EVENTS.map((ev) => {
            const active = snapshot.festivalEvent === ev.id;
            const lockedNy = ev.id === 'new_year' && !canUseNewYear;
            return (
              <button
                key={ev.id}
                type="button"
                disabled={lockedNy}
                onClick={() => onSelectFestival(ev.id)}
                className={`flex flex-col items-center rounded-lg border px-2 py-1.5 text-center transition-colors ${
                  lockedNy
                    ? 'border-[#DDD4C4] bg-[#EFECE5] text-[#7D8B96] opacity-70 cursor-not-allowed'
                    : active
                      ? 'border-[#183247] bg-[#183247] text-[#FAF6EE] cursor-pointer'
                      : 'border-[#DDD4C4] bg-white text-[#183247] hover:bg-[#F5EFE2] cursor-pointer'
                }`}
              >
                <span className="inline-flex items-center gap-1 text-[11px] font-bold leading-tight">
                  {lockedNy && <Lock className="h-2.5 w-2.5" aria-hidden="true" />}
                  {ev.name}
                </span>
                {ev.bannerColors.length > 0 && (
                  <span className="mt-1 flex gap-0.5" aria-hidden="true">
                    {ev.bannerColors.slice(0, 4).map((hex) => (
                      <span
                        key={hex}
                        className="h-1.5 w-3 rounded-full"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <p className="mb-3 rounded-lg border border-[#D99B38]/40 bg-[#FFF4D1] px-3 py-2 text-xs font-semibold text-[#7A4E0B]">
          {feedback}
        </p>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {WORLDS.map((w) => {
          const unlocked = snapshot.inventory.worlds.includes(w.id);
          const active = snapshot.worldId === w.id;
          return (
            <div
              key={w.id}
              className={`overflow-hidden rounded-xl border ${
                active ? 'border-[#183247] shadow-sm' : 'border-[#E0D6C3]'
              } bg-white`}
            >
              <div
                className="relative flex h-24 items-end justify-between overflow-hidden p-3"
                style={{
                  background: `linear-gradient(180deg, ${w.swatchTop} 0%, ${w.swatchMid} 58%, ${w.swatchBottom} 100%)`,
                }}
              >
                {w.id === 'christmas' && (
                  <>
                    <img
                      src="/src/assets/images/christmas_world_card_1798141563330.jpg"
                      alt="Snowy Winter Wonderland village with glowing pine trees and cabins"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 h-full w-full object-cover object-center"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-[#0B172B]/80 via-[#0B172B]/20 to-transparent"
                      aria-hidden="true"
                    />
                  </>
                )}
                {w.id === 'new_year' && (
                  <>
                    <img
                      src="/src/assets/images/new_year_world_card_1798141915612.jpg"
                      alt="Midnight Gala 2027 skyline with golden fireworks"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 h-full w-full object-cover object-center"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-[#0B1026]/85 via-[#0B1026]/22 to-transparent"
                      aria-hidden="true"
                    />
                  </>
                )}
                <span className="relative z-10 font-display text-sm font-extrabold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)]">
                  {w.name}
                </span>
                {!unlocked && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Locked
                  </span>
                )}
              </div>
              <div className="p-3">
                <p className="text-[11px] leading-snug text-[#4A6579]">{w.description}</p>
                <p className="mt-1 text-[10px] font-semibold text-[#2F7A78]">{w.unlockHint}</p>
                <div className="mt-2.5">
                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onSelectWorld(w.id)}
                      className={`inline-flex h-9 w-full items-center justify-center rounded-lg text-xs font-bold cursor-pointer ${
                        active
                          ? 'bg-[#183247] text-[#FAF6EE]'
                          : 'bg-[#F0E8D8] text-[#183247] hover:bg-[#E4DAC5]'
                      }`}
                    >
                      {active ? 'Equipped' : 'Fly Here'}
                    </button>
                  ) : w.id === NEW_YEAR_WORLD_ID ? (
                    nyStatus.canClaim || snapshot.developerMode ? (
                      <button
                        type="button"
                        onClick={() => {
                          const res = onClaimNewYear();
                          setFeedback(res.message);
                        }}
                        className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#D4A237] text-xs font-extrabold text-[#0F1533] hover:bg-[#E5B84B] cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        Unlock Forever
                      </button>
                    ) : (
                      <div className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[#D4A237]/40 bg-[#0F1533]/8 text-[11px] font-bold text-[#6E4E0E] tabular-nums">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {nyStatus.phase === 'upcoming' ? nyStatus.countdownText : 'Event Ended'}
                      </div>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const res = onPurchaseWorld(w.id);
                        setFeedback(res.message);
                      }}
                      className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg text-xs font-bold text-white cursor-pointer ${
                        snapshot.developerMode
                          ? 'bg-[#2F7A78] hover:bg-[#236260]'
                          : 'bg-[#E05236] hover:bg-[#C84329]'
                      }`}
                    >
                      {snapshot.developerMode ? (
                        <>
                          <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                          Unlock (Free)
                        </>
                      ) : (
                        <>
                          <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                          Unlock ({w.cost})
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </ModalFrame>
  );
}

// ============================================================
// 3. KITE SHOP & CUSTOMIZATION MODAL (with live preview & glow lab)
// ============================================================
export function ShopModal({
  snapshot,
  onPurchase,
  onEquip,
  onUpdateGlow,
  onSelectGlowColor,
  onClaimCollectionReward,
  onUpgradeCosmetic,
  onClaimNewYear,
  onClose,
}: {
  snapshot: GameSnapshot;
  onPurchase: (cat: ShopCategory, id: string) => { ok: boolean; message: string };
  onEquip: (partial: Partial<KiteCustomization>) => void;
  onUpdateGlow: (partial: Partial<GlowPreferences>) => void;
  onSelectGlowColor: (id: KiteGlowColorId) => void;
  onClaimCollectionReward: (id: string) => boolean;
  onUpgradeCosmetic: (designId: KiteDesignId) => { ok: boolean; message: string };
  onClaimNewYear: () => { ok: boolean; message: string };
  onClose: () => void;
}) {
  const [tab, setTab] = useState<
    'designs' | 'colors' | 'patterns' | 'borders' | 'tails' | 'glow' | 'collection'
  >('designs');
  const [confirmItem, setConfirmItem] = useState<{ cat: ShopCategory; id: string; name: string; cost: number } | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const nyStatus = getNewYearEventStatus(nowMs, snapshot.newYearUnlocked);

  const cust = snapshot.prefs.customization;
  const inv = snapshot.inventory;
  const glow = snapshot.prefs.glow;
  const activeDesign = KITE_DESIGNS.find((d) => d.id === cust.designId) ?? KITE_DESIGNS[0];

  const tabs: { id: typeof tab; label: string }[] = [
    { id: 'designs', label: 'Kites' },
    { id: 'colors', label: 'Colors' },
    { id: 'patterns', label: 'Patterns' },
    { id: 'borders', label: 'Borders' },
    { id: 'tails', label: 'Tails' },
    { id: 'glow', label: 'Glow' },
    { id: 'collection', label: 'Collection' },
  ];

  const handleBuy = (cat: ShopCategory, id: string, name: string, cost: number) => {
    if (isNewYearLockedItem(cat, id) && !snapshot.newYearUnlocked && !snapshot.developerMode) {
      setFeedback('Unlock this item during the New Year 2027 event (31-12-2026 to 03-01-2027)!');
      return;
    }
    setConfirmItem({ cat, id, name, cost });
    setFeedback(null);
  };

  const confirmPurchase = () => {
    if (!confirmItem) return;
    const res = onPurchase(confirmItem.cat, confirmItem.id);
    setFeedback(res.message);
    setConfirmItem(null);
  };

  return (
    <ModalFrame
      title="Kite Shop & Workshop"
      subtitle="Customize your kite craft, tail, and night glow"
      rightSlot={<CoinBadge amount={snapshot.totalCoins} devMode={snapshot.developerMode} />}
      onClose={onClose}
      maxWidthClass="max-w-[600px]"
    >
      {/* Free Christmas Kite Kit spotlight */}
      <div className="mb-3 flex items-center gap-3 rounded-xl border border-[#C82B2B]/30 bg-gradient-to-r from-[#0E1F3A] to-[#1A3B4A] p-2.5">
        <img
          src="/src/assets/images/christmas_kite_emblem_1798141563440.jpg"
          alt="Holly Star Christmas kite with red, green, and gold bell ribbon tail"
          referrerPolicy="no-referrer"
          className="h-14 w-14 shrink-0 rounded-lg object-cover ring-1 ring-[#F2C14E]/50"
        />
        <div className="min-w-0 flex-1">
          <p className="font-display text-xs font-extrabold text-[#FFF7E6]">
            Free Christmas Kite Set
          </p>
          <p className="mt-0.5 text-[11px] text-[#CBE0F2]">
            Holly Star · Candy Cane · Tinsel Gold · Holly & Bells
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onEquip({
              designId: 'holly_star',
              bodyColor: '#C82B2B',
              patternId: 'candy_stripe',
              borderId: 'tinsel_gold',
              tailId: 'holly_bells',
              tailColor: '#C82B2B',
            });
            setFeedback('Equipped the free Holly Star Christmas kit!');
          }}
          className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-[#C82B2B] px-3 text-[11px] font-extrabold text-white hover:bg-[#AA2222] whitespace-nowrap cursor-pointer"
        >
          Equip Set
        </button>
      </div>

      {/* New Year 2027 Starburst Kite Set spotlight */}
      <div className="mb-3 flex items-center gap-3 rounded-xl border border-[#D4A237]/45 bg-gradient-to-r from-[#0B1026] to-[#23265A] p-2.5">
        <img
          src="/src/assets/images/new_year_kite_emblem_1798141914003.jpg"
          alt="Starburst 2027 midnight-indigo, gold, and champagne-rose kite emblem"
          referrerPolicy="no-referrer"
          className="h-14 w-14 shrink-0 rounded-lg object-cover ring-1 ring-[#FFE599]/60"
        />
        <div className="min-w-0 flex-1">
          <p className="font-display text-xs font-extrabold text-[#FFE599]">
            Starburst 2027 Kite Set
          </p>
          <p className="mt-0.5 text-[11px] text-[#DCE4F8] tabular-nums">
            {snapshot.newYearUnlocked
              ? 'Firework Star · Confetti Burst · Sparkler Rim · Saved forever'
              : nyStatus.phase === 'upcoming'
                ? `Unlocks in ${nyStatus.countdownText} · 31 Dec–3 Jan`
                : nyStatus.phase === 'active'
                  ? `Claim now · ${nyStatus.countdownText} remaining`
                  : 'Event ended (31-12-2026 to 03-01-2027)'}
          </p>
        </div>
        {snapshot.newYearUnlocked || snapshot.developerMode ? (
          <button
            type="button"
            onClick={() => {
              if (!snapshot.newYearUnlocked && !snapshot.developerMode) return;
              onEquip({
                designId: NEW_YEAR_KITE_ASSETS.designId,
                bodyColor: NEW_YEAR_KITE_ASSETS.colors[0],
                patternId: NEW_YEAR_KITE_ASSETS.patternId,
                borderId: NEW_YEAR_KITE_ASSETS.borderId,
                tailId: NEW_YEAR_KITE_ASSETS.tailId,
                tailColor: NEW_YEAR_KITE_ASSETS.tailColor,
              });
              setFeedback('Equipped & saved your Starburst 2027 kite set!');
            }}
            className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-[#D4A237] px-3 text-[11px] font-extrabold text-[#0F1533] hover:bg-[#E5B84B] whitespace-nowrap cursor-pointer"
          >
            Equip 2027
          </button>
        ) : nyStatus.canClaim ? (
          <button
            type="button"
            onClick={() => {
              const res = onClaimNewYear();
              setFeedback(res.message);
            }}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-[#D4A237] px-3 text-[11px] font-extrabold text-[#0F1533] hover:bg-[#E5B84B] whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Unlock
          </button>
        ) : (
          <span className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-black/45 px-2.5 text-[10px] font-bold text-[#FFE599] whitespace-nowrap">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Locked
          </span>
        )}
      </div>

      {/* Live kite preview */}
      <div className="mb-3 flex flex-col items-center justify-center gap-2 rounded-xl border border-[#DDD4C4] bg-[#F2EBDC] p-3 sm:flex-row sm:justify-between">
        <KitePreviewCanvas
          customization={cust}
          glow={glow}
          nightBg={tab === 'glow' || snapshot.skyMode === 'night'}
          width={210}
          height={108}
          scale={1.32}
          reducedMotion={snapshot.reducedMotion}
        />
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
            <p className="font-display text-sm font-extrabold text-[#183247]">
              {cust.kiteName ? `${cust.kiteName} · ${activeDesign.name}` : activeDesign.name}
            </p>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-bold"
              style={{
                color: RARITY_META[activeDesign.rarity].color,
                backgroundColor: RARITY_META[activeDesign.rarity].bg,
              }}
            >
              {RARITY_META[activeDesign.rarity].label}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#4A6579]">
            Pattern: {KITE_PATTERNS.find((p) => p.id === cust.patternId)?.name} · Tail:{' '}
            {KITE_TAILS.find((t) => t.id === cust.tailId)?.name} · {activeDesign.handlingLabel}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-[#2F7A78]">
            {tab === 'glow' || snapshot.skyMode === 'night'
              ? 'Showing Night Glow preview'
              : 'Showing Day Kite preview'}
          </p>
          <input
            type="text"
            maxLength={18}
            placeholder="Custom kite name (optional)"
            aria-label="Custom kite name"
            value={cust.kiteName}
            onChange={(e) => onEquip({ kiteName: e.target.value })}
            className="mt-2 h-8 w-full max-w-[240px] rounded-lg border border-[#D4C8B2] bg-white px-2.5 text-xs font-semibold text-[#183247]"
          />
        </div>
      </div>

      {/* Inline purchase confirmation banner */}
      {confirmItem && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D99B38] bg-[#FFF4D1] px-3.5 py-2.5">
          <span className="text-xs font-bold text-[#6E450A]">
            {confirmItem.cost === 0
              ? <>Unlock <strong>{confirmItem.name}</strong> for free (Developer Mode)?</>
              : <>Unlock <strong>{confirmItem.name}</strong> for {confirmItem.cost} coins?</>}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmItem(null)}
              className="rounded-lg border border-[#D9C8A2] bg-white px-3 py-1.5 text-xs font-semibold text-[#183247] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmPurchase}
              className="rounded-lg bg-[#E05236] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#C84329] cursor-pointer"
            >
              Confirm
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <p className="mb-3 rounded-lg bg-[#E8F4F2] px-3 py-2 text-xs font-semibold text-[#1E5C5A]">
          {feedback}
        </p>
      )}

      {/* Tabs */}
      <div className="mb-3 flex flex-wrap gap-1.5 border-b border-[#E5DCC9] pb-2.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setConfirmItem(null);
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
              tab === t.id
                ? 'bg-[#183247] text-[#FAF6EE]'
                : 'bg-[#EDE5D5] text-[#4A6579] hover:text-[#183247]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'designs' && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {KITE_DESIGNS.map((d) => {
            const owned = inv.designs.includes(d.id);
            const active = cust.designId === d.id;
            const fav = cust.favoriteDesignId === d.id;
            const rarity = RARITY_META[d.rarity];
            const polishLvl = snapshot.kiteUpgrades[d.id] ?? 0;
            return (
              <div
                key={d.id}
                className={`flex flex-col justify-between gap-2 rounded-xl border p-3 ${
                  active ? 'border-[#183247] bg-white' : 'border-[#E0D6C3] bg-[#FFFDF8]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-display text-sm font-extrabold text-[#183247]">{d.name}</p>
                        <span
                          className="rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide"
                          style={{ color: rarity.color, backgroundColor: rarity.bg }}
                        >
                          {rarity.label}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#4A6579]">{d.description}</p>
                      <p className="mt-0.5 text-[10px] font-semibold text-[#2F7A78]">
                        Feel: {d.handlingLabel}
                        {polishLvl > 0 ? ` · Polish Lv.${polishLvl}` : ''}
                      </p>
                      {!owned && d.secretHint && (
                        <p className="mt-0.5 text-[10px] font-medium text-[#8A5A0F]">{d.secretHint}</p>
                      )}
                    </div>
                    {owned && (
                      <button
                        type="button"
                        onClick={() => onEquip({ favoriteDesignId: fav ? null : d.id })}
                        aria-label={fav ? `Unfavorite ${d.name}` : `Favorite ${d.name}`}
                        title={fav ? 'Favorite kite' : 'Mark as favorite'}
                        className="shrink-0 rounded-lg p-1 text-[#C9881E] hover:bg-[#FFF4D1] cursor-pointer"
                      >
                        <Star className={`h-4 w-4 ${fav ? 'fill-[#E0A43B]' : ''}`} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-end gap-1.5">
                  {owned ? (
                    <button
                      type="button"
                      onClick={() => onEquip({ designId: d.id })}
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                        active ? 'bg-[#183247] text-white' : 'bg-[#EDE5D5] text-[#183247]'
                      }`}
                    >
                      {active ? 'Equipped' : 'Use'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleBuy('designs', d.id, d.name, snapshot.developerMode ? 0 : d.cost)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold text-white cursor-pointer ${
                        snapshot.developerMode ? 'bg-[#2F7A78]' : 'bg-[#E05236]'
                      }`}
                    >
                      <Coins className="h-3 w-3" aria-hidden="true" />
                      {snapshot.developerMode ? 'Free' : d.cost}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'colors' && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {KITE_BODY_COLORS.map((c) => {
            const owned = inv.colors.includes(c.hex);
            const active = cust.bodyColor === c.hex;
            return (
              <button
                key={c.hex}
                type="button"
                onClick={() =>
                  owned
                    ? onEquip({ bodyColor: c.hex })
                    : handleBuy('colors', c.hex, c.name, snapshot.developerMode ? 0 : c.cost)
                }
                className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 cursor-pointer ${
                  active ? 'border-[#183247] bg-white shadow-sm' : 'border-[#E0D6C3] bg-[#FFFDF8]'
                }`}
              >
                <span
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#183247]/20"
                  style={{ backgroundColor: c.hex }}
                >
                  {active && <Check className="h-4 w-4 text-white drop-shadow" strokeWidth={3} aria-hidden="true" />}
                </span>
                <span className="text-[11px] font-bold text-[#183247]">{c.name}</span>
                <span className="text-[10px] font-semibold text-[#4A6579]">
                  {owned ? (active ? 'Equipped' : 'Owned') : snapshot.developerMode ? 'Free' : `${c.cost} coins`}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {tab === 'patterns' && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {KITE_PATTERNS.map((p) => {
            const owned = inv.patterns.includes(p.id);
            const active = cust.patternId === p.id;
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                  active ? 'border-[#183247] bg-white' : 'border-[#E0D6C3] bg-[#FFFDF8]'
                }`}
              >
                <div>
                  <p className="text-xs font-extrabold text-[#183247]">{p.name}</p>
                  <p className="text-[11px] text-[#4A6579]">{p.description}</p>
                </div>
                {owned ? (
                  <button
                    type="button"
                    onClick={() => onEquip({ patternId: p.id })}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      active ? 'bg-[#183247] text-white' : 'bg-[#EDE5D5] text-[#183247]'
                    }`}
                  >
                    {active ? 'On' : 'Use'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleBuy('patterns', p.id, p.name, snapshot.developerMode ? 0 : p.cost)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold text-white cursor-pointer ${
                      snapshot.developerMode ? 'bg-[#2F7A78]' : 'bg-[#E05236]'
                    }`}
                  >
                    {snapshot.developerMode ? 'Free' : p.cost}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'borders' && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {KITE_BORDERS.map((b) => {
            const owned = inv.borders.includes(b.id);
            const active = cust.borderId === b.id;
            return (
              <div
                key={b.id}
                className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                  active ? 'border-[#183247] bg-white' : 'border-[#E0D6C3] bg-[#FFFDF8]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-6 w-6 rounded-full border-4 bg-[#FAF6EE]"
                    style={{ borderColor: b.stroke }}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-xs font-extrabold text-[#183247]">{b.name}</p>
                    <p className="text-[11px] text-[#4A6579]">{b.description}</p>
                  </div>
                </div>
                {owned ? (
                  <button
                    type="button"
                    onClick={() => onEquip({ borderId: b.id })}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      active ? 'bg-[#183247] text-white' : 'bg-[#EDE5D5] text-[#183247]'
                    }`}
                  >
                    {active ? 'On' : 'Use'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleBuy('borders', b.id, b.name, snapshot.developerMode ? 0 : b.cost)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold text-white cursor-pointer ${
                      snapshot.developerMode ? 'bg-[#2F7A78]' : 'bg-[#E05236]'
                    }`}
                  >
                    {snapshot.developerMode ? 'Free' : b.cost}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'tails' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {KITE_TAILS.map((t) => {
              const owned = inv.tails.includes(t.id);
              const active = cust.tailId === t.id;
              return (
                <div
                  key={t.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                    active ? 'border-[#183247] bg-white' : 'border-[#E0D6C3] bg-[#FFFDF8]'
                  }`}
                >
                  <div>
                    <p className="text-xs font-extrabold text-[#183247]">{t.name}</p>
                    <p className="text-[11px] text-[#4A6579]">{t.description}</p>
                  </div>
                  {owned ? (
                    <button
                      type="button"
                      onClick={() => onEquip({ tailId: t.id })}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                        active ? 'bg-[#183247] text-white' : 'bg-[#EDE5D5] text-[#183247]'
                      }`}
                    >
                      {active ? 'On' : 'Use'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleBuy('tails', t.id, t.name, snapshot.developerMode ? 0 : t.cost)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold text-white cursor-pointer ${
                        snapshot.developerMode ? 'bg-[#2F7A78]' : 'bg-[#E05236]'
                      }`}
                    >
                      {snapshot.developerMode ? 'Free' : t.cost}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <div>
            <p className="mb-1.5 text-xs font-bold text-[#183247]">Tail ribbon color</p>
            <div className="flex flex-wrap gap-2">
              {KITE_TAIL_COLORS.map((tc) => (
                <button
                  key={tc.hex}
                  type="button"
                  onClick={() => onEquip({ tailColor: tc.hex })}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                    cust.tailColor === tc.hex
                      ? 'border-[#183247] bg-white text-[#183247]'
                      : 'border-[#DDD4C4] bg-[#F5EFE2] text-[#4A6579]'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ background: `linear-gradient(135deg, ${tc.hex}, ${tc.alt})` }}
                    aria-hidden="true"
                  />
                  {tc.name}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 text-xs font-bold text-[#183247]">Tail length</p>
              <div className="flex gap-1.5">
                {TAIL_LENGTHS.map((tl) => (
                  <button
                    key={tl.id}
                    type="button"
                    onClick={() => onEquip({ tailLength: tl.id })}
                    className={`flex-1 rounded-lg py-1.5 text-xs font-bold cursor-pointer ${
                      cust.tailLength === tl.id
                        ? 'bg-[#183247] text-white'
                        : 'bg-[#EDE5D5] text-[#4A6579]'
                    }`}
                  >
                    {tl.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-bold text-[#183247]">Particle trail</p>
              <div className="flex flex-wrap gap-1.5">
                {PARTICLE_TRAILS.map((pt) => (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() => onEquip({ particleTrail: pt.id })}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                      cust.particleTrail === pt.id
                        ? 'bg-[#2F7A78] text-white'
                        : 'bg-[#EDE5D5] text-[#4A6579]'
                    }`}
                  >
                    {pt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'glow' && (
        <div className="space-y-4">
          <div className="flex flex-col items-center gap-3 rounded-xl border border-white/15 bg-[#121E3A] p-4">
            <GlowColorPicker selectedId={glow.colorId} onSelect={onSelectGlowColor} tone="dark" />
            {(glow.style === 'dual' || glow.style === 'gradient') && (
              <div className="w-full border-t border-white/15 pt-3">
                <p className="mb-2 text-center text-[11px] font-semibold text-[#FAF6EE]/85">
                  Secondary glow color ({glow.style})
                </p>
                <GlowColorPicker
                  selectedId={glow.secondaryColorId}
                  onSelect={(id) => onUpdateGlow({ secondaryColorId: id })}
                  tone="dark"
                  showLabel={false}
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-bold text-[#183247]">
              <span>Glow intensity ({Math.round(glow.intensity * 100)}%)</span>
              <input
                type="range"
                min={0.4}
                max={1.4}
                step={0.05}
                value={glow.intensity}
                onChange={(e) => onUpdateGlow({ intensity: Number(e.target.value) })}
                className="accent-[#E05236]"
              />
            </label>

            <div className="flex flex-col gap-1 text-xs font-bold text-[#183247]">
              <span>Glow style</span>
              <div className="flex flex-wrap gap-1">
                {(['soft', 'halo', 'pulse', 'dual', 'gradient'] as KiteGlowStyle[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onUpdateGlow({ style: st })}
                    className={`flex-1 rounded-lg px-2 py-1.5 text-[11px] font-bold capitalize cursor-pointer ${
                      glow.style === st
                        ? 'bg-[#183247] text-white'
                        : 'bg-[#EDE5D5] text-[#4A6579]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(
              [
                ['enabled', 'Enable night glow'],
                ['tailGlow', 'Glowing kite tail'],
                ['particles', 'Orbiting glow motes'],
                ['starTrail', 'Star trail sparkles'],
                ['neonOutline', 'Neon rim outline'],
                ['allowOutsideNight', 'Allow glow in Day/Dust'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between rounded-xl border border-[#DDD4C4] bg-white px-3 py-2 text-xs font-bold text-[#183247] cursor-pointer"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={glow[key]}
                  onChange={(e) => onUpdateGlow({ [key]: e.target.checked })}
                  className="h-4 w-4 accent-[#E05236]"
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {tab === 'collection' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#DDD4C4] bg-white p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#183247]">
                <BookOpen className="h-4 w-4 text-[#2F7A78]" aria-hidden="true" />
                Kite Collection Book
              </div>
              <span className="text-xs font-bold text-[#2F7A78] tabular-nums">
                {inv.designs.length} / {KITE_DESIGNS.length}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#EDE5D5]">
              <div
                className="h-full rounded-full bg-[#2F7A78]"
                style={{ width: `${Math.min(100, (inv.designs.length / KITE_DESIGNS.length) * 100)}%` }}
              />
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {COLLECTION_MILESTONES.map((m) => {
                const claimed = snapshot.collectionRewardsClaimed.includes(m.id);
                const ready = inv.designs.length >= m.target && !claimed;
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#E0D6C3] bg-[#FFFDF8] px-3 py-2"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#183247]">{m.label}</p>
                      <p className="text-[10px] font-semibold text-[#8A5A0F]">+{m.rewardCoins} coins</p>
                    </div>
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => onClaimCollectionReward(m.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                        claimed
                          ? 'bg-[#E6F4F2] text-[#2F7A78]'
                          : ready
                            ? 'bg-[#E05236] text-white cursor-pointer'
                            : 'bg-[#EDE5D5] text-[#6A7682]'
                      }`}
                    >
                      {claimed ? 'Claimed' : ready ? 'Claim' : `${inv.designs.length}/${m.target}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-extrabold text-[#183247]">
              Cosmetic Polish (Owned Kites)
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {KITE_DESIGNS.filter((d) => inv.designs.includes(d.id)).map((d) => {
                const lvl = snapshot.kiteUpgrades[d.id] ?? 0;
                const maxed = lvl >= 5;
                const cost = snapshot.developerMode ? 0 : 40 + lvl * 35;
                return (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E0D6C3] bg-white p-2.5"
                  >
                    <div>
                      <p className="text-xs font-extrabold text-[#183247]">{d.name}</p>
                      <p className="text-[10px] font-semibold text-[#4A6579]">
                        Visual Polish Lv.{lvl} / 5
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={maxed}
                      onClick={() => {
                        const res = onUpgradeCosmetic(d.id);
                        setFeedback(res.message);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                        maxed
                          ? 'bg-[#E6F4F2] text-[#2F7A78]'
                          : snapshot.developerMode
                            ? 'bg-[#2F7A78] text-white cursor-pointer'
                            : 'bg-[#E05236] text-white cursor-pointer'
                      }`}
                    >
                      {maxed ? 'Maxed' : snapshot.developerMode ? 'Polish (Free)' : `Polish (${cost})`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </ModalFrame>
  );
}

// ============================================================
// 4. GOALS MODAL (Daily Rewards, Missions, Quests, Achievements)
// ============================================================
export function GoalsModal({
  snapshot,
  onClaimDaily,
  onClaimDailyMission,
  onClaimQuest,
  onClaimFestivalMission,
  onClaimAchievement,
  onClose,
}: {
  snapshot: GameSnapshot;
  onClaimDaily: () => boolean;
  onClaimDailyMission: (id: string) => boolean;
  onClaimQuest: (id: string) => boolean;
  onClaimFestivalMission: (id: string) => boolean;
  onClaimAchievement: (id: string) => boolean;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'daily' | 'missions' | 'festival' | 'achievements'>('daily');
  const today = getTodayKey();
  const canClaimToday = snapshot.dailyReward.lastClaimDate !== today;
  const dailyMissions = getDailyMissionsForDate(today);

  return (
    <ModalFrame
      title="Goals & Rewards"
      subtitle="Daily check-ins, missions, festival goals & kite badges"
      rightSlot={<CoinBadge amount={snapshot.totalCoins} />}
      onClose={onClose}
      maxWidthClass="max-w-[580px]"
    >
      <div className="mb-3 flex flex-wrap gap-1.5 border-b border-[#E5DCC9] pb-2.5">
        {[
          { id: 'daily' as const, label: 'Daily', Icon: Gift },
          { id: 'missions' as const, label: 'Missions', Icon: Flame },
          { id: 'festival' as const, label: 'Festival', Icon: Sparkles },
          { id: 'achievements' as const, label: 'Badges', Icon: Award },
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
              tab === id ? 'bg-[#183247] text-white' : 'bg-[#EDE5D5] text-[#4A6579]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'daily' && (
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {DAILY_REWARD_DAYS.map((d) => {
              const claimed = d.day <= snapshot.dailyReward.streak && !canClaimToday;
              const isNext = d.day === (snapshot.dailyReward.streak % 7) + 1 && canClaimToday;
              return (
                <div
                  key={d.day}
                  className={`flex flex-col items-center rounded-xl border p-2 text-center ${
                    isNext
                      ? 'border-[#E05236] bg-[#FFF4E8] shadow-sm'
                      : claimed
                        ? 'border-[#2F7A78]/40 bg-[#E6F4F2]'
                        : 'border-[#DDD4C4] bg-white'
                  }`}
                >
                  <span className="text-[10px] font-bold text-[#4A6579]">{d.label}</span>
                  <span className="mt-1 font-display text-sm font-extrabold text-[#183247] tabular-nums">
                    +{d.coins}
                  </span>
                  <span className="mt-1 text-[10px] font-bold text-[#2F7A78]">
                    {claimed ? 'Claimed' : isNext ? 'Ready' : 'Coins'}
                  </span>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!canClaimToday}
            onClick={onClaimDaily}
            className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold ${
              canClaimToday
                ? 'bg-[#E05236] text-white hover:bg-[#C84329] cursor-pointer'
                : 'bg-[#DDD4C4] text-[#6B7280] cursor-not-allowed'
            }`}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {canClaimToday ? 'Claim Today’s Reward' : 'Already Claimed Today — Come Back Tomorrow'}
          </button>
        </div>
      )}

      {tab === 'missions' && (
        <div className="space-y-4">
          <div>
            <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[#4A6579]">
              Daily Missions ({today})
            </h3>
            <div className="space-y-2">
              {dailyMissions.map((m) => {
                const prog = Math.min(m.target, snapshot.missions.dailyCounters[m.metric] ?? 0);
                const claimed = snapshot.missions.dailyClaimed.includes(m.id);
                const ready = prog >= m.target && !claimed;
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E0D6C3] bg-white p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[#183247]">{m.title}</p>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#EDE5D5]">
                        <div
                          className="h-full rounded-full bg-[#2F7A78]"
                          style={{ width: `${Math.min(100, (prog / m.target) * 100)}%` }}
                        />
                      </div>
                      <p className="mt-1 text-[10px] font-semibold text-[#4A6579] tabular-nums">
                        {prog} / {m.target} · +{m.rewardCoins} coins
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => onClaimDailyMission(m.id)}
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold ${
                        claimed
                          ? 'bg-[#E6F4F2] text-[#2F7A78]'
                          : ready
                            ? 'bg-[#E05236] text-white cursor-pointer'
                            : 'bg-[#EDE5D5] text-[#6A7682]'
                      }`}
                    >
                      {claimed ? 'Claimed' : ready ? 'Claim' : 'In Progress'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[#4A6579]">
              Lifetime Quests
            </h3>
            <div className="space-y-2">
              {GENERAL_QUESTS.map((q) => {
                const prog = Math.min(
                  q.target,
                  q.unlockCheck(snapshot.lifetimeStats, snapshot.inventory.designs.length),
                );
                const claimed = snapshot.missions.generalClaimed.includes(q.id);
                const ready = prog >= q.target && !claimed;
                return (
                  <div
                    key={q.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E0D6C3] bg-white p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[#183247]">{q.title}</p>
                      <p className="mt-0.5 text-[10px] font-semibold text-[#4A6579] tabular-nums">
                        {prog} / {q.target} · +{q.rewardCoins} coins
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => onClaimQuest(q.id)}
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold ${
                        claimed
                          ? 'bg-[#E6F4F2] text-[#2F7A78]'
                          : ready
                            ? 'bg-[#E05236] text-white cursor-pointer'
                            : 'bg-[#EDE5D5] text-[#6A7682]'
                      }`}
                    >
                      {claimed ? 'Claimed' : ready ? 'Claim' : 'Locked'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'festival' && (
        <div className="space-y-2.5">
          <p className="rounded-xl border border-[#F0712B]/30 bg-[#FFF4EB] px-3 py-2 text-[11px] font-semibold text-[#7A3810]">
            Complete festival flights, sky events, and AI rival races to earn bonus coins.
          </p>
          {FESTIVAL_MISSIONS.map((fm) => {
            const prog = Math.min(fm.target, fm.check(snapshot.lifetimeStats));
            const claimed = snapshot.missions.festivalClaimed.includes(fm.id);
            const ready = prog >= fm.target && !claimed;
            return (
              <div
                key={fm.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#E0D6C3] bg-white p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#183247]">{fm.title}</p>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#EDE5D5]">
                    <div
                      className="h-full rounded-full bg-[#F0712B]"
                      style={{ width: `${Math.min(100, (prog / fm.target) * 100)}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[10px] font-semibold text-[#4A6579] tabular-nums">
                    {prog} / {fm.target} · +{fm.rewardCoins} coins
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!ready}
                  onClick={() => onClaimFestivalMission(fm.id)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold ${
                    claimed
                      ? 'bg-[#E6F4F2] text-[#2F7A78]'
                      : ready
                        ? 'bg-[#E05236] text-white cursor-pointer'
                        : 'bg-[#EDE5D5] text-[#6A7682]'
                  }`}
                >
                  {claimed ? 'Claimed' : ready ? 'Claim' : 'In Progress'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'achievements' && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {ACHIEVEMENTS.map((a) => {
            const prog = Math.min(
              a.target,
              a.getProgress(
                snapshot.lifetimeStats,
                snapshot.inventory.designs.length,
                snapshot.inventory.worlds.length,
              ),
            );
            const claimed = snapshot.achievementsClaimed.includes(a.id);
            const ready = prog >= a.target && !claimed;
            return (
              <div
                key={a.id}
                className={`flex flex-col justify-between rounded-xl border p-3 ${
                  claimed
                    ? 'border-[#2F7A78]/35 bg-[#EBF6F4]'
                    : ready
                      ? 'border-[#E05236] bg-[#FFF5EB]'
                      : 'border-[#E0D6C3] bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#183247]">{a.title}</span>
                    <span className="text-[10px] font-bold text-[#8A5A0F]">+{a.rewardCoins}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#4A6579]">{a.description}</p>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold text-[#4A6579] tabular-nums">
                    {prog}/{a.target}
                  </span>
                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => onClaimAchievement(a.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                      claimed
                        ? 'bg-[#2F7A78] text-white'
                        : ready
                          ? 'bg-[#E05236] text-white cursor-pointer'
                          : 'bg-[#EDE5D5] text-[#6A7682]'
                    }`}
                  >
                    {claimed ? 'Earned' : ready ? 'Claim' : 'Locked'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </ModalFrame>
  );
}

// ============================================================
// 5. RANKS MODAL (Local Leaderboard + Statistics Dashboard)
// ============================================================
export function RanksModal({
  snapshot,
  onUpdatePrefs,
  onClose,
}: {
  snapshot: GameSnapshot;
  onUpdatePrefs: (partial: Partial<Preferences>) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'leaderboard' | 'rivals' | 'stats'>('leaderboard');
  const [filterMode, setFilterMode] = useState<GameModeId>(snapshot.gameMode);

  const entries = snapshot.leaderboard
    .filter((e) => e.mode === filterMode)
    .sort((a, b) => b.score - a.score || b.dateIso.localeCompare(a.dateIso));

  const s = snapshot.lifetimeStats;
  const playtimeMin = Math.floor(s.totalPlaytimeS / 60);
  const playtimeSec = Math.floor(s.totalPlaytimeS % 60);
  const p = snapshot.prefs;

  return (
    <ModalFrame
      title="Leaderboard & Rivals"
      subtitle="Local rankings & AI rival saved on this device"
      onClose={onClose}
      maxWidthClass="max-w-[580px]"
    >
      <div className="mb-3 flex flex-wrap gap-1.5 border-b border-[#E5DCC9] pb-2.5">
        <button
          type="button"
          onClick={() => setTab('leaderboard')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
            tab === 'leaderboard' ? 'bg-[#183247] text-white' : 'bg-[#EDE5D5] text-[#4A6579]'
          }`}
        >
          <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
          Leaderboard
        </button>
        <button
          type="button"
          onClick={() => setTab('rivals')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
            tab === 'rivals' ? 'bg-[#183247] text-white' : 'bg-[#EDE5D5] text-[#4A6579]'
          }`}
        >
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          AI Rival
        </button>
        <button
          type="button"
          onClick={() => setTab('stats')}
          className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
            tab === 'stats' ? 'bg-[#183247] text-white' : 'bg-[#EDE5D5] text-[#4A6579]'
          }`}
        >
          Statistics
        </button>
      </div>

      {tab === 'leaderboard' && (
        <div>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {GAME_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setFilterMode(m.id)}
                className={`rounded-lg px-2 py-1 text-[10px] font-bold cursor-pointer ${
                  filterMode === m.id
                    ? 'bg-[#2F7A78] text-white'
                    : 'bg-[#EDE5D5] text-[#4A6579]'
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>

          {entries.length === 0 ? (
            <p className="rounded-xl border border-[#E0D6C3] bg-white p-6 text-center text-xs text-[#4A6579]">
              No flights recorded in this mode yet. Take off to claim rank #1!
            </p>
          ) : (
            <div className="divide-y divide-[#EAE2D1] rounded-xl border border-[#E0D6C3] bg-white">
              {entries.map((entry, idx) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#F2EBDC] font-extrabold text-[#183247] tabular-nums">
                      {idx + 1}
                    </span>
                    <div>
                      <p className="font-bold text-[#183247]">
                        {entry.name}
                        {entry.festivalEvent && entry.festivalEvent !== 'none' && (
                          <span className="ml-1.5 rounded bg-[#FFF4EB] px-1.5 py-0.5 text-[9px] font-bold text-[#C4451E]">
                            Festival
                          </span>
                        )}
                      </p>
                      <p className="text-[10px] text-[#4A6579]">
                        {entry.coins} coins · {Math.round(entry.durationS)}s · Local
                      </p>
                    </div>
                  </div>
                  <span className="font-display text-lg font-extrabold text-[#E05236] tabular-nums">
                    {entry.score}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'rivals' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#E0D6C3] bg-[#FFFDF8] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#183247]">Local AI Rival</span>
              <span className="rounded-full bg-[#E8F1F8] px-2 py-0.5 text-[10px] font-bold text-[#215E9E]">
                On-Device
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#4A6579]">
              Race against a local AI rival kite on your device.
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-bold text-[#183247] cursor-pointer">
                <input
                  type="checkbox"
                  checked={p.aiRivalEnabled}
                  onChange={(e) => onUpdatePrefs({ aiRivalEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#2F7A78]"
                />
                <span>Enable AI Rival kite</span>
              </label>
              <div className="flex gap-1">
                {(['easy', 'normal', 'hard'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onUpdatePrefs({ aiDifficulty: d })}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold capitalize cursor-pointer ${
                      p.aiDifficulty === d
                        ? 'bg-[#183247] text-white'
                        : 'bg-[#EDE5D5] text-[#4A6579]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-extrabold text-[#183247]">Recent Match History</p>
            {snapshot.matchHistory.length === 0 ? (
              <p className="rounded-xl border border-[#E0D6C3] bg-white p-4 text-center text-xs text-[#4A6579]">
                No matches logged yet. Finish a flight to record it here.
              </p>
            ) : (
              <div className="divide-y divide-[#EAE2D1] rounded-xl border border-[#E0D6C3] bg-white">
                {snapshot.matchHistory.slice(0, 8).map((mh) => (
                  <div
                    key={mh.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]"
                  >
                    <div>
                      <span className="font-bold text-[#183247] capitalize">
                        {mh.mode.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[#4A6579]">
                        {mh.rivalName
                          ? ` vs AI ${mh.rivalName} (${mh.playerScore}–${mh.rivalScore})`
                          : ` · Solo`}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        mh.result === 'win'
                          ? 'bg-[#E6F4F2] text-[#1E5C5A]'
                          : mh.result === 'loss'
                            ? 'bg-[#FFF0ED] text-[#B53720]'
                            : 'bg-[#EDE5D5] text-[#4A6579]'
                      }`}
                    >
                      {mh.result}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'stats' && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {[
            ['Total Flights', s.totalRuns],
            ['Highest Score', s.bestScoreEver],
            ['Total Gates', s.totalGates],
            ['Coins Collected', s.totalCoinsCollected],
            ['Cyclones Survived', s.cyclonesSurvived],
            ['Bosses Outlasted', s.bossesSurvived],
            ['Events Collected', s.eventsCollected],
            ['Secrets Found', s.secretsFound],
            ['AI Rivals Beaten', s.rivalsBeaten],
            ['Festival Flights', s.festivalFlights],
            ['Power-Ups Used', s.powerUpsUsed],
            ['Best Center Streak', s.bestStreak],
            ['Badges Claimed', `${snapshot.achievementsClaimed.length}/${ACHIEVEMENTS.length}`],
            ['Playtime', `${playtimeMin}m ${playtimeSec}s`],
            ['Kites Unlocked', `${snapshot.inventory.designs.length}/${KITE_DESIGNS.length}`],
            ['Worlds Unlocked', `${snapshot.inventory.worlds.length}/${WORLDS.length}`],
            ['Storage', snapshot.storageAvailable ? 'Local Saved' : 'Session Only'],
          ].map(([label, val]) => (
            <div
              key={String(label)}
              className="rounded-xl border border-[#E0D6C3] bg-white px-3 py-2.5 text-center"
            >
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#4A6579]">
                {label}
              </p>
              <p className="mt-1 font-display text-lg font-extrabold text-[#183247] tabular-nums">
                {val}
              </p>
            </div>
          ))}
        </div>
      )}
    </ModalFrame>
  );
}

// ============================================================
// 6. SETTINGS MODAL (Audio, Controls, Accessibility, Ghost, Reset)
// ============================================================
export function SettingsModal({
  snapshot,
  onUpdateAudio,
  onUpdatePrefs,
  onToggleReducedMotion,
  onEnableDeveloperMode,
  onDisableDeveloperMode,
  onUnlockAllItems,
  onSaveGame,
  onExportSave,
  onImportSave,
  onResetProgress,
  onClose,
}: {
  snapshot: GameSnapshot;
  onUpdateAudio: (partial: Partial<AudioSettings>) => void;
  onUpdatePrefs: (partial: Partial<Preferences>) => void;
  onToggleReducedMotion: () => void;
  onEnableDeveloperMode: (code: string) => { ok: boolean; message: string };
  onDisableDeveloperMode: () => void;
  onUnlockAllItems: () => void;
  onSaveGame: () => { ok: boolean; savedAt: string | null; message: string };
  onExportSave: () => string;
  onImportSave: (raw: string) => { ok: boolean; message: string };
  onResetProgress: () => void;
  onClose: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [devCode, setDevCode] = useState('');
  const [devFeedback, setDevFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const p = snapshot.prefs;
  const a = p.audio;

  const formattedSavedAt = snapshot.lastSavedAt
    ? (() => {
        try {
          return new Date(snapshot.lastSavedAt).toLocaleString();
        } catch {
          return snapshot.lastSavedAt;
        }
      })()
    : 'Not manually saved yet';

  const handleExportBackup = () => {
    try {
      const json = onExportSave();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'gust-and-glide-save.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setSaveFeedback({ ok: true, message: 'Backup downloaded (gust-and-glide-save.json).' });
    } catch {
      setSaveFeedback({ ok: false, message: 'Unable to export backup file.' });
    }
  };

  const handleImportFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 512 * 1024) {
      setSaveFeedback({ ok: false, message: 'Save file is too large (max 512 KB).' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportSave(raw);
      setSaveFeedback(res);
    };
    reader.onerror = () => {
      setSaveFeedback({ ok: false, message: 'Failed to read save file.' });
    };
    reader.readAsText(file);
  };

  const submitDevCode = () => {
    const res = onEnableDeveloperMode(devCode);
    setDevFeedback(res);
    if (res.ok) {
      setDevCode('');
    }
  };

  return (
    <ModalFrame
      title="Settings"
      subtitle="Audio, controls, accessibility & save data"
      onClose={onClose}
      maxWidthClass="max-w-[500px]"
    >
      <div className="space-y-4">
        {/* Save & Backup Game */}
        <div className="rounded-xl border border-[#2F7A78]/35 bg-[#E6F4F2] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#183247]">
              <Save className="h-4 w-4 text-[#2F7A78]" aria-hidden="true" />
              Save &amp; Backup Game
            </div>
            <span className="text-[10px] font-bold text-[#1E5C5A]">
              {snapshot.storageAvailable ? 'Auto-Save On' : 'Session Only'}
            </span>
          </div>
          <p className="mt-1 text-[11px] font-medium text-[#35565B]">
            Coins, blueprints, XP, unlocked assets &amp; equipped themes save automatically whenever you earn or use them.
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-[#35565B]">
            Last saved: <strong className="tabular-nums">{formattedSavedAt}</strong>
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const res = onSaveGame();
                setSaveFeedback({ ok: res.ok, message: res.message });
              }}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#2F7A78] px-3 text-xs font-extrabold text-white hover:bg-[#236260] cursor-pointer whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              Save Game Now
            </button>
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#2F7A78]/40 bg-white px-3 text-xs font-bold text-[#183247] hover:bg-[#F5F9F8] cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#2F7A78]/40 bg-white px-3 text-xs font-bold text-[#183247] hover:bg-[#F5F9F8] cursor-pointer whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                handleImportFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>
          {saveFeedback && (
            <p
              className={`mt-2 text-[11px] font-bold ${
                saveFeedback.ok ? 'text-[#1E5C5A]' : 'text-[#B53720]'
              }`}
            >
              {saveFeedback.message}
            </p>
          )}
        </div>

        {/* Pilot Name */}
        <label className="flex flex-col gap-1 text-xs font-bold text-[#183247]">
          <span>Pilot Name (Local Leaderboard)</span>
          <input
            type="text"
            maxLength={16}
            value={p.playerName}
            onChange={(e) => onUpdatePrefs({ playerName: e.target.value })}
            className="h-10 rounded-lg border border-[#DDD4C4] bg-white px-3 text-sm font-semibold text-[#183247]"
          />
        </label>

        {/* Audio controls */}
        <div className="space-y-2.5 rounded-xl border border-[#E0D6C3] bg-white p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#183247]">Audio</span>
            <button
              type="button"
              onClick={() => onUpdateAudio({ muted: !a.muted })}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                a.muted ? 'bg-[#183247] text-white' : 'bg-[#EDE5D5] text-[#183247]'
              }`}
            >
              {a.muted ? <VolumeX className="h-3.5 w-3.5" aria-hidden="true" /> : <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
              {a.muted ? 'Muted' : 'On'}
            </button>
          </div>
          <label className="flex flex-col gap-1 text-[11px] font-bold text-[#4A6579]">
            <span>Master Volume ({Math.round(a.masterVolume * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={a.masterVolume}
              onChange={(e) => onUpdateAudio({ masterVolume: Number(e.target.value) })}
              className="accent-[#E05236]"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-bold text-[#4A6579]">
            <span>Music Ambience ({Math.round(a.musicVolume * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={a.musicVolume}
              onChange={(e) => onUpdateAudio({ musicVolume: Number(e.target.value) })}
              className="accent-[#2F7A78]"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-bold text-[#4A6579]">
            <span>Sound Effects ({Math.round(a.sfxVolume * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={a.sfxVolume}
              onChange={(e) => onUpdateAudio({ sfxVolume: Number(e.target.value) })}
              className="accent-[#D99B38]"
            />
          </label>
          <div className="flex flex-wrap gap-2 pt-1">
            <label className="flex flex-1 items-center justify-between rounded-lg bg-[#F5EFE2] px-2.5 py-1.5 text-[11px] font-bold cursor-pointer">
              <span>Music</span>
              <input
                type="checkbox"
                checked={a.musicEnabled}
                onChange={(e) => onUpdateAudio({ musicEnabled: e.target.checked })}
                className="accent-[#2F7A78]"
              />
            </label>
            <label className="flex flex-1 items-center justify-between rounded-lg bg-[#F5EFE2] px-2.5 py-1.5 text-[11px] font-bold cursor-pointer">
              <span>SFX</span>
              <input
                type="checkbox"
                checked={a.sfxEnabled}
                onChange={(e) => onUpdateAudio({ sfxEnabled: e.target.checked })}
                className="accent-[#E05236]"
              />
            </label>
            <label className="flex flex-1 items-center justify-between rounded-lg bg-[#F5EFE2] px-2.5 py-1.5 text-[11px] font-bold cursor-pointer">
              <span>Ambience</span>
              <input
                type="checkbox"
                checked={a.ambienceEnabled}
                onChange={(e) => onUpdateAudio({ ambienceEnabled: e.target.checked })}
                className="accent-[#D99B38]"
              />
            </label>
          </div>
        </div>

        {/* Coin-Triggered Music Player */}
        <MusicPlayerWidget />

        {/* Gameplay & Accessibility toggles */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className="flex items-center justify-between rounded-xl border border-[#E0D6C3] bg-white px-3 py-2 text-xs font-bold cursor-pointer">
            <span>Vibration</span>
            <input
              type="checkbox"
              checked={p.vibrationEnabled}
              onChange={(e) => onUpdatePrefs({ vibrationEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#2F7A78]"
            />
          </label>
          <label className="flex items-center justify-between rounded-xl border border-[#E0D6C3] bg-white px-3 py-2 text-xs font-bold cursor-pointer">
            <span>Reduced Visual Motion</span>
            <input
              type="checkbox"
              checked={p.reducedMotion}
              onChange={onToggleReducedMotion}
              className="h-4 w-4 accent-[#2F7A78]"
            />
          </label>
        </div>

        {/* HUD Customization */}
        <div className="rounded-xl border border-[#E0D6C3] bg-white p-3">
          <p className="mb-2 text-xs font-extrabold text-[#183247]">HUD Display</p>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {(
              [
                ['showWindMeter', 'Wind meter'],
                ['showWeatherBadge', 'Weather badge'],
                ['showCycloneMeter', 'Cyclone meter'],
                ['showRivalTag', 'AI rival tag'],
                ['showTutorialHint', 'First-flight tip'],
              ] as [Exclude<keyof HudPreferences, 'layout'>, string][]
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between rounded-lg bg-[#F5EFE2] px-2.5 py-1.5 text-[11px] font-bold text-[#183247] cursor-pointer"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={p.hud[key]}
                  onChange={(e) => onUpdatePrefs({ hud: { ...p.hud, [key]: e.target.checked } })}
                  className="h-3.5 w-3.5 accent-[#2F7A78]"
                />
              </label>
            ))}
          </div>
        </div>

        <label className="flex flex-col gap-1 text-xs font-bold text-[#183247]">
          <span>Lift Sensitivity ({Math.round(p.controlSensitivity * 100)}%)</span>
          <input
            type="range"
            min={0.85}
            max={1.2}
            step={0.05}
            value={p.controlSensitivity}
            onChange={(e) => onUpdatePrefs({ controlSensitivity: Number(e.target.value) })}
            className="accent-[#E05236]"
          />
        </label>

        <div className="flex flex-col gap-1 text-xs font-bold text-[#183247]">
          <span>Pacing Difficulty</span>
          <div className="flex gap-1.5">
            {(['relaxed', 'normal', 'intense'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => onUpdatePrefs({ difficultyAdjust: lvl })}
                className={`flex-1 rounded-lg py-2 text-xs font-bold capitalize cursor-pointer ${
                  p.difficultyAdjust === lvl
                    ? 'bg-[#183247] text-white'
                    : 'bg-[#EDE5D5] text-[#4A6579]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {/* Phase 4 Advanced Controls */}
        <div className="space-y-2.5 rounded-xl border border-[#E0D6C3] bg-white p-3">
          <p className="text-xs font-extrabold text-[#183247]">Advanced Systems</p>
          <div className="flex flex-col gap-1 text-[11px] font-bold text-[#4A6579]">
            <span>Graphics Quality</span>
            <div className="flex gap-1">
              {(['auto', 'high', 'medium', 'low'] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onUpdatePrefs({ qualityMode: q })}
                  className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold capitalize cursor-pointer ${
                    p.qualityMode === q ? 'bg-[#2F7A78] text-white' : 'bg-[#F5EFE2] text-[#4A6579]'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-1 text-[11px] font-bold text-[#4A6579]">
            <span>Sound Profile</span>
            <div className="flex gap-1">
              {(
                [
                  ['balanced', 'Balanced'],
                  ['zen_soft', 'Zen Soft'],
                  ['arcade_crisp', 'Crisp'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onUpdateAudio({ soundProfile: id })}
                  className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold cursor-pointer ${
                    a.soundProfile === id ? 'bg-[#183247] text-white' : 'bg-[#F5EFE2] text-[#4A6579]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-1 text-[11px] font-bold text-[#4A6579]">
            <span>HUD Layout</span>
            <div className="flex gap-1">
              {(['classic', 'compact', 'pro'] as const).map((lay) => (
                <button
                  key={lay}
                  type="button"
                  onClick={() => onUpdatePrefs({ hud: { ...p.hud, layout: lay } })}
                  className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold capitalize cursor-pointer ${
                    p.hud.layout === lay ? 'bg-[#183247] text-white' : 'bg-[#F5EFE2] text-[#4A6579]'
                  }`}
                >
                  {lay}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            <label className="flex items-center justify-between rounded-lg bg-[#F5EFE2] px-2.5 py-1.5 text-[11px] font-bold text-[#183247] cursor-pointer">
              <span>Auto Sky by Clock</span>
              <input
                type="checkbox"
                checked={p.autoSkyByClock}
                onChange={(e) => onUpdatePrefs({ autoSkyByClock: e.target.checked })}
                className="h-3.5 w-3.5 accent-[#2F7A78]"
              />
            </label>
            <label className="flex items-center justify-between rounded-lg bg-[#F5EFE2] px-2.5 py-1.5 text-[11px] font-bold text-[#183247] cursor-pointer">
              <span>Adaptive Difficulty</span>
              <input
                type="checkbox"
                checked={p.adaptiveDifficultyEnabled}
                onChange={(e) => onUpdatePrefs({ adaptiveDifficultyEnabled: e.target.checked })}
                className="h-3.5 w-3.5 accent-[#2F7A78]"
              />
            </label>
            <label className="flex items-center justify-between rounded-lg bg-[#F5EFE2] px-2.5 py-1.5 text-[11px] font-bold text-[#183247] cursor-pointer sm:col-span-2">
              <span>Show FPS Diagnostics in Flight</span>
              <input
                type="checkbox"
                checked={p.hud.showDiagnostics}
                onChange={(e) => onUpdatePrefs({ hud: { ...p.hud, showDiagnostics: e.target.checked } })}
                className="h-3.5 w-3.5 accent-[#2F7A78]"
              />
            </label>
          </div>
        </div>

        {/* Developer Option (4-digit code unlocks every coin item for free) */}
        <div className="rounded-xl border border-[#2F7A78]/35 bg-[#F0F7F6] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#183247]">
              <Code2 className="h-4 w-4 text-[#2F7A78]" aria-hidden="true" />
              Developer Option
            </div>
            {snapshot.developerMode && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#2F7A78] px-2 py-0.5 text-[10px] font-bold text-white">
                <Unlock className="h-3 w-3" aria-hidden="true" />
                Active
              </span>
            )}
          </div>

          {!snapshot.developerMode ? (
            <div className="mt-2 space-y-2">
              <p className="text-[11px] font-medium text-[#4A6579]">
                Enter the 4-digit PIN to turn on Developer Mode and unlock all skins &amp; items for free.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="••••"
                  aria-label="4-digit developer PIN"
                  value={devCode}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                    setDevCode(digits);
                    if (devFeedback) setDevFeedback(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      submitDevCode();
                    }
                  }}
                  className="h-9 w-28 rounded-lg border border-[#C6D5D3] bg-white px-3 text-center text-sm font-extrabold tracking-[0.35em] text-[#183247] tabular-nums"
                />
                <button
                  type="button"
                  onClick={submitDevCode}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-[#2F7A78] px-4 text-xs font-bold text-white hover:bg-[#236260] cursor-pointer"
                >
                  Unlock
                </button>
              </div>
              {devFeedback && (
                <p
                  className={`text-[11px] font-bold ${
                    devFeedback.ok ? 'text-[#1E5C5A]' : 'text-[#B53720]'
                  }`}
                >
                  {devFeedback.message}
                </p>
              )}
            </div>
          ) : (
            <div className="mt-2 space-y-2.5">
              <p className="text-[11px] font-semibold text-[#1E5C5A]">
                Unlocked via 4-digit PIN — all skins, styles, worlds, and early New Year 2027 themes are ready to use.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUnlockAllItems()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2F7A78] px-3 text-xs font-bold text-white hover:bg-[#236260] cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Unlock All Items
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDisableDeveloperMode();
                    setDevFeedback(null);
                  }}
                  className="inline-flex h-8 items-center rounded-lg border border-[#C6D5D3] bg-white px-3 text-xs font-bold text-[#4A6579] hover:text-[#183247] cursor-pointer"
                >
                  Turn Off
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Install App (Android / PWA) */}
        <PWAInstallButton variant="panel" />

        {/* Touch Controls & Offline Guide */}
        <div className="rounded-xl border border-[#E0D6C3] bg-white p-3 text-[11px] text-[#4A6579]">
          <p className="font-extrabold text-[#183247]">Touch Controls &amp; Offline Play</p>
          <p className="mt-1 leading-relaxed">
            Tap anywhere on the sky to lift your kite · Bottom-right button triggers your active ability · Android Back closes menus or pauses active flights · All progress is saved locally on this device and works offline.
          </p>
        </div>

        {/* Save status & reset progress */}
        <div className="rounded-xl border border-[#E0D6C3] bg-[#F5EFE2] p-3">
          <p className="text-[11px] font-semibold text-[#4A6579]">
            Save status: {snapshot.storageAvailable ? 'Local save active on this device' : 'Session only'}
          </p>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[#B53720]/30 bg-white px-3 py-1.5 text-xs font-bold text-[#B53720] hover:bg-[#FFF0ED] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Progress
            </button>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#B53720]">Clear all coins, scores & unlocks?</span>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#183247] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                  onClose();
                }}
                className="rounded-lg bg-[#B53720] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                Yes, Reset
              </button>
            </div>
          )}
        </div>
      </div>
    </ModalFrame>
  );
}
