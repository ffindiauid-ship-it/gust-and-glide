import type {
  FestivalEventId,
  KiteBorderId,
  KiteDesignId,
  KitePatternId,
  KiteTailId,
  WorldId,
} from './types.ts';

/**
 * New Year 2027 Limited-Time Unlock Event
 * Active window: 31-12-2026 00:00:00 local time through 03-01-2027 23:59:59.999 local time.
 * Once a player unlocks it during the active window, every New Year theme & asset stays
 * permanently unlocked and saved in their local profile forever.
 */
export const NEW_YEAR_START_MS = new Date(2026, 11, 31, 0, 0, 0, 0).getTime();
export const NEW_YEAR_END_MS = new Date(2027, 0, 3, 23, 59, 59, 999).getTime();

export const NEW_YEAR_WORLD_ID: WorldId = 'new_year';
export const NEW_YEAR_FESTIVAL_ID: FestivalEventId = 'new_year';

export const NEW_YEAR_KITE_ASSETS: {
  designId: KiteDesignId;
  colors: readonly string[];
  patternId: KitePatternId;
  borderId: KiteBorderId;
  tailId: KiteTailId;
  tailColor: string;
} = {
  designId: 'firework_star',
  colors: ['#D4A237', '#D96B8C'],
  patternId: 'confetti_burst',
  borderId: 'sparkler_rim',
  tailId: 'firework_spark',
  tailColor: '#D4A237',
};

export type NewYearPhase = 'upcoming' | 'active' | 'unlocked' | 'expired';

export interface NewYearEventStatus {
  phase: NewYearPhase;
  remainingMs: number;
  countdownText: string;
  canClaim: boolean;
  canUse: boolean;
  startDateLabel: string;
  endDateLabel: string;
}

export function formatCountdown(ms: number): string {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(safe / 86400);
  const hours = Math.floor((safe % 86400) / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
  }
  return `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
}

export function getNewYearEventStatus(
  nowMs: number,
  permanentlyUnlocked: boolean,
): NewYearEventStatus {
  const startDateLabel = '31-12-2026';
  const endDateLabel = '03-01-2027';

  if (permanentlyUnlocked) {
    return {
      phase: 'unlocked',
      remainingMs: 0,
      countdownText: 'Unlocked Forever',
      canClaim: false,
      canUse: true,
      startDateLabel,
      endDateLabel,
    };
  }

  if (nowMs < NEW_YEAR_START_MS) {
    const remainingMs = NEW_YEAR_START_MS - nowMs;
    return {
      phase: 'upcoming',
      remainingMs,
      countdownText: formatCountdown(remainingMs),
      canClaim: false,
      canUse: false,
      startDateLabel,
      endDateLabel,
    };
  }

  if (nowMs <= NEW_YEAR_END_MS) {
    const remainingMs = NEW_YEAR_END_MS - nowMs;
    return {
      phase: 'active',
      remainingMs,
      countdownText: formatCountdown(remainingMs),
      canClaim: true,
      canUse: false,
      startDateLabel,
      endDateLabel,
    };
  }

  return {
    phase: 'expired',
    remainingMs: 0,
    countdownText: 'Event Ended',
    canClaim: false,
    canUse: false,
    startDateLabel,
    endDateLabel,
  };
}

export function isNewYearLockedItem(
  category: 'designs' | 'colors' | 'patterns' | 'borders' | 'tails' | 'worlds',
  itemId: string,
): boolean {
  switch (category) {
    case 'worlds':
      return itemId === NEW_YEAR_WORLD_ID;
    case 'designs':
      return itemId === NEW_YEAR_KITE_ASSETS.designId;
    case 'colors':
      return NEW_YEAR_KITE_ASSETS.colors.includes(itemId);
    case 'patterns':
      return itemId === NEW_YEAR_KITE_ASSETS.patternId;
    case 'borders':
      return itemId === NEW_YEAR_KITE_ASSETS.borderId;
    case 'tails':
      return itemId === NEW_YEAR_KITE_ASSETS.tailId;
  }
}
