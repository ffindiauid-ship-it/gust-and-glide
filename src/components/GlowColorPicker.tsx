import { Check } from 'lucide-react';
import { KITE_GLOW_COLORS } from '../game/atmosphere.ts';
import type { KiteGlowColorId } from '../game/types.ts';

interface GlowColorPickerProps {
  selectedId: KiteGlowColorId;
  onSelect: (id: KiteGlowColorId) => void;
  tone?: 'dark' | 'light';
  showLabel?: boolean;
}

const SWATCH_BG: Record<KiteGlowColorId, string> = {
  amber: 'linear-gradient(135deg, #FFE299 0%, #FFB330 100%)',
  jade: 'linear-gradient(135deg, #A7F9DF 0%, #2ECFA0 100%)',
  neon_green: 'linear-gradient(135deg, #CCFF99 0%, #44E030 100%)',
  cyan: 'linear-gradient(135deg, #B5EAFF 0%, #35BAFF 100%)',
  electric_blue: 'linear-gradient(135deg, #C4D9FF 0%, #2D6BFF 100%)',
  rose: 'linear-gradient(135deg, #FFC0D8 0%, #FF4F8B 100%)',
  violet: 'linear-gradient(135deg, #DFCFFF 0%, #956BFF 100%)',
  red: 'linear-gradient(135deg, #FFC2BC 0%, #E83B35 100%)',
  white: 'linear-gradient(135deg, #FFFFFF 0%, #D9E6FA 100%)',
  aurora:
    'conic-gradient(from 0deg, #FFC857, #52E0B6, #529BFF, #B694FF, #FF78AC, #FFC857)',
  rainbow:
    'conic-gradient(from 45deg, #FF4D4D, #FFA630, #FFE94A, #44E072, #35BAFF, #9B6BFF, #FF4D94, #FF4D4D)',
  sunset_dual: 'linear-gradient(135deg, #FF8E3C 0%, #FF4FA0 100%)',
  cyber_dual: 'linear-gradient(135deg, #2FF3FF 0%, #B84DFF 100%)',
};

/**
 * Accessible glowing kite color swatch row preserving the existing Night mode selector
 * and expanding it with additional vivid colors.
 */
export function GlowColorPicker({
  selectedId,
  onSelect,
  tone = 'dark',
  showLabel = true,
}: GlowColorPickerProps) {
  return (
    <div
      className="flex flex-col items-center gap-2"
      role="group"
      aria-label="Kite glow color"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {showLabel && (
        <span
          className={`text-[11px] font-semibold tracking-wide ${
            tone === 'dark' ? 'text-[#FAF6EE]/90' : 'text-[#4A6579]'
          }`}
        >
          Kite glow color
        </span>
      )}
      <div className="flex max-w-[290px] flex-wrap items-center justify-center gap-2">
        {KITE_GLOW_COLORS.map((swatch) => {
          const active = swatch.id === selectedId;
          return (
            <button
              key={swatch.id}
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(swatch.id);
              }}
              aria-pressed={active}
              aria-label={`${swatch.label} glow`}
              title={swatch.label}
              className={`relative inline-flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform duration-150 cursor-pointer ${
                active
                  ? tone === 'dark'
                    ? 'scale-110 border-white shadow-[0_0_14px_rgba(255,255,255,0.55)]'
                    : 'scale-110 border-[#183247] shadow-md'
                  : tone === 'dark'
                    ? 'border-white/35 hover:scale-105 hover:border-white/80'
                    : 'border-[#183247]/20 hover:scale-105 hover:border-[#183247]/60'
              }`}
              style={{ background: SWATCH_BG[swatch.id] }}
            >
              {active && (
                <Check
                  className="h-4 w-4 text-[#183247] drop-shadow-[0_1px_1px_rgba(255,255,255,0.8)]"
                  strokeWidth={3}
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
