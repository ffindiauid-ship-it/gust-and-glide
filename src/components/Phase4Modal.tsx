import {
  Activity,
  Award,
  Check,
  Clock,
  Copy,
  Download,
  FlaskConical,
  KeyRound,
  Play,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
  TrendingUp,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  CRAFTING_RECIPES,
  getKiteClassPerk,
  getXpProgressInLevel,
  KITE_ABILITIES,
  SEASON_TIERS,
  SECRETS_CATALOG,
  WEEKLY_CHALLENGES,
} from '../game/advancedSystems.ts';
import { GAME_CONFIG } from '../game/config.ts';
import { WORLDS } from '../game/catalog.ts';
import type {
  CustomChallengeDef,
  GameSnapshot,
  KiteAbilityId,
  SkyMode,
  WorldId,
} from '../game/types.ts';

type LabTab = 'abilities' | 'crafting' | 'challenges' | 'custom' | 'secrets' | 'replay' | 'history';

interface Phase4ModalProps {
  snapshot: GameSnapshot;
  onSelectAbility: (id: KiteAbilityId) => void;
  onCraftItem: (recipeId: string) => boolean;
  onClaimSeasonTier: (tier: number) => boolean;
  onTriggerPrestige: () => boolean;
  onClaimWeekly: (id: string) => boolean;
  onStartDailySeed: () => void;
  onCreateCustomChallenge: (raw: Partial<CustomChallengeDef>) => CustomChallengeDef;
  onDeleteCustomChallenge: (id: string) => void;
  onStartCustomChallenge: (id: string) => void;
  onExportChallengeCode: (id: string) => string;
  onImportChallengeCode: (code: string) => boolean;
  onGeneratePatternSeed: () => number;
  onClose: () => void;
}

export function Phase4Modal({
  snapshot,
  onSelectAbility,
  onCraftItem,
  onClaimSeasonTier,
  onTriggerPrestige,
  onClaimWeekly,
  onStartDailySeed,
  onCreateCustomChallenge,
  onDeleteCustomChallenge,
  onStartCustomChallenge,
  onExportChallengeCode,
  onImportChallengeCode,
  onGeneratePatternSeed,
  onClose,
}: Phase4ModalProps) {
  const [tab, setTab] = useState<LabTab>('abilities');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [ccName, setCcName] = useState('Canyon Wind Trial');
  const [ccSeed, setCcSeed] = useState('WIND-2026');
  const [ccWorld, setCcWorld] = useState<WorldId>('sanctuary');
  const [ccSky, setCcSky] = useState<SkyMode>('day');
  const [ccSpeed, setCcSpeed] = useState(1.05);
  const [ccTarget, setCcTarget] = useState(15);
  const [ccPowerUps, setCcPowerUps] = useState(true);
  const [importCode, setImportCode] = useState('');
  const [exportedCode, setExportedCode] = useState<string | null>(null);

  const xpInfo = getXpProgressInLevel(snapshot.xp);
  const classPerk = getKiteClassPerk(snapshot.prefs.customization.designId);

  const tabs: Array<{ id: LabTab; label: string; Icon: typeof Zap }> = [
    { id: 'abilities', label: 'Abilities', Icon: Zap },
    { id: 'crafting', label: 'Craft & Season', Icon: Wrench },
    { id: 'challenges', label: 'Daily & Weekly', Icon: Clock },
    { id: 'custom', label: 'Custom', Icon: Plus },
    { id: 'secrets', label: 'Secrets', Icon: KeyRound },
    { id: 'replay', label: 'Replay', Icon: TrendingUp },
    { id: 'history', label: 'Perf & Log', Icon: Activity },
  ];

  const handleCopyExport = async (id: string) => {
    const code = onExportChallengeCode(id);
    if (!code) return;
    setExportedCode(code);
    try {
      await navigator.clipboard.writeText(code);
      setFeedback('Local challenge code copied to clipboard.');
    } catch {
      setFeedback('Challenge code generated below — copy manually.');
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0D1630]/65 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Sky Lab"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88dvh] w-full max-w-[660px] flex-col overflow-hidden rounded-2xl border border-[#D9CBB2] bg-[#FAF6EE] text-[#183247] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5DCC9] bg-[#FFFDF8] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#2F7A78] text-white shadow-sm">
              <FlaskConical className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold leading-tight">
                Sky Lab
              </h2>
              <p className="text-[11px] font-semibold text-[#4A6579]">
                Lv.{xpInfo.level} · Prestige {snapshot.prestige} · {snapshot.blueprints} blueprints · Offline Local
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Sky Lab"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DDD4C4] bg-white text-[#4A6579] hover:text-[#183247] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 overflow-x-auto border-b border-[#E5DCC9] bg-[#F5EFE2] px-3 py-2">
          {tabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setFeedback(null);
              }}
              className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                tab === id
                  ? 'bg-[#183247] text-white shadow-sm'
                  : 'bg-white/70 text-[#4A6579] hover:bg-white hover:text-[#183247]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        {feedback && (
          <div className="border-b border-[#2F7A78]/20 bg-[#E6F4F2] px-4 py-2 text-[11px] font-bold text-[#1E5C5A]">
            {feedback}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {tab === 'abilities' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#2F7A78]/25 bg-[#E6F4F2] p-3">
                <p className="text-xs font-extrabold text-[#183247]">
                  Active Kite Class Perk
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-[#1E5C5A]">
                  {classPerk.label}
                </p>
                <p className="mt-1 text-[10px] font-medium text-[#4A6579]">
                  Trigger in flight with <span className="font-bold">Shift / E</span> or the on-screen Ability button.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {KITE_ABILITIES.map((ab) => {
                  const selected = snapshot.activeAbilityId === ab.id;
                  const cd = Math.round(ab.cooldownS * classPerk.cooldownMul * 10) / 10;
                  return (
                    <button
                      key={ab.id}
                      type="button"
                      onClick={() => onSelectAbility(ab.id)}
                      className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#183247] bg-white shadow-sm ring-1 ring-[#183247]'
                          : 'border-[#E0D6C3] bg-white/85 hover:bg-white'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#183247]">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: ab.accent }}
                            aria-hidden="true"
                          />
                          {ab.name}
                        </span>
                        <span className="rounded-md bg-[#F5EFE2] px-1.5 py-0.5 text-[10px] font-bold text-[#4A6579] tabular-nums">
                          {ab.durationS}s · {cd}s CD
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] font-medium text-[#4A6579]">
                        {ab.description}
                      </p>
                      {selected && (
                        <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-extrabold text-[#2F7A78]">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Equipped
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E0D6C3] bg-white p-3.5">
                <div>
                  <p className="text-xs font-extrabold text-[#183247]">
                    Procedural Kite Sail Generator
                  </p>
                  <p className="text-[11px] font-medium text-[#4A6579] tabular-nums">
                    Current seed: #{snapshot.prefs.customization.patternSeed}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const seed = onGeneratePatternSeed();
                    setFeedback(`Equipped new procedural sail pattern #${seed}.`);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2F7A78] px-3 text-xs font-bold text-white hover:bg-[#236260] cursor-pointer"
                >
                  <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                  Roll Sail Pattern
                </button>
              </div>
            </div>
          )}

          {tab === 'crafting' && (
            <div className="space-y-4">
              {/* XP & Prestige */}
              <div className="rounded-xl border border-[#E0D6C3] bg-white p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#183247]">
                    Pilot Level {xpInfo.level} · Prestige {snapshot.prestige}
                  </span>
                  <span className="text-[11px] font-bold text-[#4A6579] tabular-nums">
                    {xpInfo.current} / {xpInfo.needed} XP
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#EDE5D5]">
                  <div
                    className="h-full rounded-full bg-[#E05236]"
                    style={{ width: `${xpInfo.pct}%` }}
                  />
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold text-[#4A6579]">
                    Prestige unlocks at Lv.{GAME_CONFIG.PRESTIGE_MIN_LEVEL} (+250 coins & 2 blueprints)
                  </span>
                  <button
                    type="button"
                    disabled={snapshot.level < GAME_CONFIG.PRESTIGE_MIN_LEVEL}
                    onClick={() => {
                      if (onTriggerPrestige()) {
                        setFeedback('Prestige rank ascended!');
                      }
                    }}
                    className={`rounded-lg px-3 py-1 text-[11px] font-bold ${
                      snapshot.level >= GAME_CONFIG.PRESTIGE_MIN_LEVEL
                        ? 'bg-[#D99B38] text-white cursor-pointer'
                        : 'bg-[#EDE5D5] text-[#6A7682] cursor-not-allowed'
                    }`}
                  >
                    Ascend
                  </button>
                </div>
              </div>

              {/* Blueprint Crafting */}
              <div>
                <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[#4A6579]">
                  Blueprint Crafting ({snapshot.blueprints} blueprints · {snapshot.totalCoins} coins)
                </h3>
                <div className="space-y-2">
                  {CRAFTING_RECIPES.map((r) => {
                    const crafted = snapshot.craftedItems.includes(r.id);
                    const canAfford =
                      snapshot.developerMode ||
                      (snapshot.blueprints >= r.blueprintsCost && snapshot.totalCoins >= r.coinsCost);
                    return (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#E0D6C3] bg-white p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-extrabold text-[#183247]">{r.name}</p>
                          <p className="text-[11px] font-medium text-[#4A6579]">{r.description}</p>
                          <p className="mt-1 text-[10px] font-bold text-[#8A5A0F] tabular-nums">
                            {snapshot.developerMode ? 'Free (Dev Mode)' : `${r.blueprintsCost} BP · ${r.coinsCost} coins`}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={crafted || !canAfford}
                          onClick={() => {
                            if (onCraftItem(r.id)) {
                              setFeedback(`Crafted ${r.name}! Equip it in the Shop.`);
                            }
                          }}
                          className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold ${
                            crafted
                              ? 'bg-[#E6F4F2] text-[#2F7A78]'
                              : canAfford
                                ? 'bg-[#E05236] text-white cursor-pointer'
                                : 'bg-[#EDE5D5] text-[#6A7682] cursor-not-allowed'
                          }`}
                        >
                          {crafted ? 'Crafted' : 'Craft'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Season Track */}
              <div>
                <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[#4A6579]">
                  Season: {snapshot.seasonName} ({snapshot.seasonXp} XP)
                </h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {SEASON_TIERS.map((t) => {
                    const claimed = snapshot.seasonTiersClaimed.includes(t.tier);
                    const ready = snapshot.seasonXp >= t.xpRequired && !claimed;
                    return (
                      <button
                        key={t.tier}
                        type="button"
                        disabled={!ready}
                        onClick={() => onClaimSeasonTier(t.tier)}
                        className={`flex flex-col items-center rounded-xl border p-2 text-center ${
                          claimed
                            ? 'border-[#2F7A78]/40 bg-[#E6F4F2]'
                            : ready
                              ? 'border-[#E05236] bg-[#FFF4E8] cursor-pointer'
                              : 'border-[#E0D6C3] bg-white'
                        }`}
                      >
                        <span className="text-[10px] font-bold text-[#4A6579]">Tier {t.tier}</span>
                        <span className="mt-0.5 text-[11px] font-extrabold text-[#183247] tabular-nums">
                          +{t.rewardCoins}c
                        </span>
                        {t.rewardBlueprints > 0 && (
                          <span className="text-[9px] font-bold text-[#2F7A78]">+{t.rewardBlueprints} BP</span>
                        )}
                        <span className="mt-1 text-[9px] font-bold text-[#8A5A0F] tabular-nums">
                          {claimed ? 'Claimed' : ready ? 'Claim' : `${t.xpRequired} XP`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'challenges' && (
            <div className="space-y-4">
              {/* Daily Seed */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D99B38]/40 bg-[#FFF8EB] p-3.5">
                <div>
                  <p className="text-xs font-extrabold text-[#183247]">
                    Daily Seed Challenge · {snapshot.dailySeed}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-[#7A5218]">
                    Same deterministic obstacle & wind sequence all day (local best: {snapshot.dailySeedBest}).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onStartDailySeed();
                    onClose();
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#E05236] px-3.5 text-xs font-bold text-white hover:bg-[#C84329] cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Fly Daily
                </button>
              </div>

              {/* Weather Forecast */}
              <div className="rounded-xl border border-[#E0D6C3] bg-white p-3">
                <p className="text-xs font-extrabold text-[#183247]">Upcoming Weather Forecast</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {snapshot.weatherForecast.map((w, idx) => (
                    <span
                      key={`${w}_${idx}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#F5EFE2] px-2.5 py-1 text-[11px] font-bold text-[#183247]"
                    >
                      <span className="text-[#4A6579]">{idx + 1}.</span> {w}
                    </span>
                  ))}
                </div>
              </div>

              {/* Weekly Challenges */}
              <div>
                <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[#4A6579]">
                  Weekly Challenges ({snapshot.weeklyKey})
                </h3>
                <div className="space-y-2">
                  {WEEKLY_CHALLENGES.map((wk) => {
                    const prog = Math.min(wk.target, snapshot.weeklyProgress[wk.metric] ?? 0);
                    const claimed = snapshot.weeklyClaimed.includes(wk.id);
                    const ready = prog >= wk.target && !claimed;
                    return (
                      <div
                        key={wk.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#E0D6C3] bg-white p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-extrabold text-[#183247]">{wk.title}</p>
                          <p className="text-[11px] font-medium text-[#4A6579]">{wk.description}</p>
                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#EDE5D5]">
                            <div
                              className="h-full rounded-full bg-[#2F7A78]"
                              style={{ width: `${Math.min(100, (prog / wk.target) * 100)}%` }}
                            />
                          </div>
                          <p className="mt-1 text-[10px] font-bold text-[#4A6579] tabular-nums">
                            {prog} / {wk.target} · +{wk.rewardCoins}c{wk.rewardBlueprints ? ` +${wk.rewardBlueprints} BP` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!ready}
                          onClick={() => onClaimWeekly(wk.id)}
                          className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold ${
                            claimed
                              ? 'bg-[#E6F4F2] text-[#2F7A78]'
                              : ready
                                ? 'bg-[#E05236] text-white cursor-pointer'
                                : 'bg-[#EDE5D5] text-[#6A7682]'
                          }`}
                        >
                          {claimed ? 'Claimed' : ready ? 'Claim' : 'Active'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'custom' && (
            <div className="space-y-4">
              <div className="space-y-2.5 rounded-xl border border-[#E0D6C3] bg-white p-3.5">
                <p className="text-xs font-extrabold text-[#183247]">Create Custom Challenge</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="text-[11px] font-bold text-[#4A6579]">
                    Name
                    <input
                      type="text"
                      maxLength={24}
                      value={ccName}
                      onChange={(e) => setCcName(e.target.value)}
                      className="mt-1 h-9 w-full rounded-lg border border-[#DDD4C4] px-2.5 text-xs font-semibold text-[#183247]"
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#4A6579]">
                    Seed
                    <input
                      type="text"
                      maxLength={16}
                      value={ccSeed}
                      onChange={(e) => setCcSeed(e.target.value.toUpperCase())}
                      className="mt-1 h-9 w-full rounded-lg border border-[#DDD4C4] px-2.5 text-xs font-semibold text-[#183247]"
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#4A6579]">
                    World
                    <select
                      value={ccWorld}
                      onChange={(e) => setCcWorld(e.target.value as WorldId)}
                      className="mt-1 h-9 w-full rounded-lg border border-[#DDD4C4] bg-white px-2 text-xs font-semibold text-[#183247]"
                    >
                      {WORLDS.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-[11px] font-bold text-[#4A6579]">
                    Sky Mode
                    <select
                      value={ccSky}
                      onChange={(e) => setCcSky(e.target.value as SkyMode)}
                      className="mt-1 h-9 w-full rounded-lg border border-[#DDD4C4] bg-white px-2 text-xs font-semibold text-[#183247]"
                    >
                      <option value="day">Day</option>
                      <option value="dust">Dust</option>
                      <option value="night">Night</option>
                    </select>
                  </label>
                  <label className="text-[11px] font-bold text-[#4A6579]">
                    Speed ({Math.round(ccSpeed * 100)}%)
                    <input
                      type="range"
                      min={0.8}
                      max={1.35}
                      step={0.05}
                      value={ccSpeed}
                      onChange={(e) => setCcSpeed(Number(e.target.value))}
                      className="mt-1 w-full accent-[#E05236]"
                    />
                  </label>
                  <label className="text-[11px] font-bold text-[#4A6579]">
                    Target Gates ({ccTarget})
                    <input
                      type="range"
                      min={5}
                      max={50}
                      step={1}
                      value={ccTarget}
                      onChange={(e) => setCcTarget(Number(e.target.value))}
                      className="mt-1 w-full accent-[#2F7A78]"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-[#183247] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ccPowerUps}
                      onChange={(e) => setCcPowerUps(e.target.checked)}
                      className="accent-[#2F7A78]"
                    />
                    Allow Power-Ups
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const created = onCreateCustomChallenge({
                        name: ccName,
                        seed: ccSeed,
                        worldId: ccWorld,
                        skyMode: ccSky,
                        speedMul: ccSpeed,
                        targetScore: ccTarget,
                        allowPowerUps: ccPowerUps,
                      });
                      setFeedback(`Saved custom challenge "${created.name}".`);
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2F7A78] px-3.5 text-xs font-bold text-white cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Save Challenge
                  </button>
                </div>
              </div>

              {/* Import local share code */}
              <div className="rounded-xl border border-[#E0D6C3] bg-white p-3">
                <p className="text-xs font-extrabold text-[#183247]">Import Local Share Code</p>
                <p className="text-[10px] font-medium text-[#4A6579]">
                  Offline share codes start with KK- (no server required).
                </p>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    placeholder="Paste KK-... code"
                    value={importCode}
                    onChange={(e) => setImportCode(e.target.value)}
                    className="h-9 flex-1 rounded-lg border border-[#DDD4C4] px-2.5 text-xs font-semibold text-[#183247]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (onImportChallengeCode(importCode)) {
                        setImportCode('');
                        setFeedback('Challenge imported locally!');
                      } else {
                        setFeedback('Invalid share code. Must start with KK-.');
                      }
                    }}
                    className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#183247] px-3 text-xs font-bold text-white cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Import
                  </button>
                </div>
                {exportedCode && (
                  <p className="mt-2 break-all rounded-lg bg-[#F5EFE2] p-2 font-mono text-[10px] text-[#183247]">
                    {exportedCode}
                  </p>
                )}
              </div>

              {/* Saved challenges */}
              <div className="space-y-2">
                {snapshot.customChallenges.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#D9CBB2] bg-white/60 p-4 text-center text-xs font-semibold text-[#4A6579]">
                    No custom challenges yet. Create one above!
                  </p>
                ) : (
                  snapshot.customChallenges.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E0D6C3] bg-white p-3"
                    >
                      <div>
                        <p className="text-xs font-extrabold text-[#183247]">{c.name}</p>
                        <p className="text-[10px] font-semibold text-[#4A6579] tabular-nums">
                          Seed {c.seed} · {c.skyMode.toUpperCase()} · {Math.round(c.speedMul * 100)}% speed · Goal {c.targetScore}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleCopyExport(c.id)}
                          aria-label={`Copy share code for ${c.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DDD4C4] bg-[#F5EFE2] text-[#183247] cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCustomChallenge(c.id)}
                          aria-label={`Delete ${c.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DDD4C4] bg-[#FFF0ED] text-[#B53720] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onStartCustomChallenge(c.id);
                            onClose();
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#E05236] px-3 text-xs font-bold text-white cursor-pointer"
                        >
                          <Play className="h-3 w-3" aria-hidden="true" />
                          Fly
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'secrets' && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SECRETS_CATALOG.map((s) => {
                const found = snapshot.secretsDiscovered.includes(s.id);
                return (
                  <div
                    key={s.id}
                    className={`rounded-xl border p-3 ${
                      found
                        ? 'border-[#2F7A78]/40 bg-[#E6F4F2]'
                        : 'border-[#E0D6C3] bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-[#183247]">
                        {found ? s.title : 'Hidden Discovery'}
                      </p>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#8A5A0F]">
                        {found ? <Award className="h-3 w-3 text-[#2F7A78]" aria-hidden="true" /> : <Sparkles className="h-3 w-3" aria-hidden="true" />}
                        +{s.rewardCoins}c
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] font-medium text-[#4A6579]">{s.clue}</p>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'replay' && (
            <div className="space-y-3">
              {snapshot.replayAnalysis ? (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {[
                    ['Best Score', snapshot.replayAnalysis.score],
                    ['Duration', `${snapshot.replayAnalysis.durationS}s`],
                    ['Score / Min', snapshot.replayAnalysis.scorePerMin],
                    ['Peak Altitude', `${snapshot.replayAnalysis.peakAltitudePct}%`],
                    ['Avg Altitude', `${snapshot.replayAnalysis.avgAltitudePct}%`],
                    ['Smoothness', `${snapshot.replayAnalysis.smoothnessScore}/100`],
                    ['Climb Ratio', `${snapshot.replayAnalysis.climbRatioPct}%`],
                    ['Samples', snapshot.replayAnalysis.sampleCount],
                  ].map(([label, val]) => (
                    <div key={String(label)} className="rounded-xl border border-[#E0D6C3] bg-white p-3 text-center">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-[#4A6579]">{label}</p>
                      <p className="mt-1 font-display text-lg font-extrabold text-[#183247] tabular-nums">{val}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#D9CBB2] bg-white p-6 text-center">
                  <p className="text-xs font-extrabold text-[#183247]">No ghost replay recorded for this mode yet</p>
                  <p className="mt-1 text-[11px] font-medium text-[#4A6579]">
                    Complete a run scoring 1+ gate to unlock local flight telemetry & smoothness analysis.
                  </p>
                </div>
              )}
            </div>
          )}

          {tab === 'history' && (
            <div className="space-y-4">
              {/* Adaptive AI transparency & live diagnostics */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E0D6C3] bg-white p-3">
                  <p className="text-xs font-extrabold text-[#183247]">Adaptive Pacing</p>
                  <p className="mt-0.5 text-[11px] font-semibold text-[#2F7A78]">
                    {snapshot.prefs.adaptiveDifficultyEnabled
                      ? `${snapshot.adaptiveState.label} (avg ${snapshot.adaptiveState.recentAvg} gates)`
                      : 'Disabled (fixed curve)'}
                  </p>
                  <p className="mt-1 text-[10px] font-medium text-[#4A6579] tabular-nums">
                    Delta: {snapshot.adaptiveState.difficultyDelta >= 0 ? '+' : ''}
                    {Math.round(snapshot.adaptiveState.difficultyDelta * 100)}%
                  </p>
                </div>
                <div className="rounded-xl border border-[#E0D6C3] bg-white p-3">
                  <p className="text-xs font-extrabold text-[#183247]">Performance Snapshot</p>
                  <p className="mt-0.5 text-[11px] font-semibold text-[#183247] tabular-nums">
                    {snapshot.diagnostics.fps} FPS · {snapshot.diagnostics.frameTimeMs} ms
                  </p>
                  <p className="mt-1 text-[10px] font-medium text-[#4A6579] tabular-nums">
                    Quality: {snapshot.diagnostics.effectiveQuality.toUpperCase()} · Pool: {snapshot.diagnostics.poolSize}
                  </p>
                </div>
              </div>

              {/* Reward History Timeline */}
              <div>
                <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[#4A6579]">
                  Recent Reward History
                </h3>
                {snapshot.rewardHistory.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#D9CBB2] bg-white/60 p-4 text-center text-xs font-semibold text-[#4A6579]">
                    Rewards earned from flights, secrets, and weekly milestones appear here.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {snapshot.rewardHistory.slice(0, 12).map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#E0D6C3] bg-white px-3 py-2 text-xs"
                      >
                        <span className="truncate font-bold text-[#183247]">{entry.label}</span>
                        <span className="shrink-0 font-bold text-[#8A5A0F] tabular-nums">
                          +{entry.coins}c
                          {entry.blueprints ? ` · +${entry.blueprints} BP` : ''}
                          {entry.xp ? ` · +${entry.xp} XP` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
