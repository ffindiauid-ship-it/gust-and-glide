export type HapticEvent = 'coin' | 'powerup' | 'achievement' | 'cyclone' | 'gameover' | 'flap';

const PATTERNS: Record<HapticEvent, number | number[]> = {
  flap: 8,
  coin: 12,
  powerup: [18, 28, 24],
  cyclone: [25, 35, 18],
  achievement: [20, 40, 20, 40, 36],
  gameover: [55, 35, 70],
};

/**
 * Optional mobile vibration feedback. Safely no-ops when unsupported or disabled.
 */
export function triggerHaptic(event: HapticEvent, enabled: boolean): void {
  if (!enabled) {
    return;
  }
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(PATTERNS[event]);
    }
  } catch {
    // Gracefully ignore restricted vibration API errors.
  }
}
