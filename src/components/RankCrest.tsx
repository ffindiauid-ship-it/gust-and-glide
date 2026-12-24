import type { WindRank } from '../game/types.ts';

interface RankCrestProps {
  rank: WindRank;
}

/**
 * Custom geometric inline SVG crest representing the player's earned wind rank.
 */
export function RankCrest({ rank }: RankCrestProps) {
  return (
    <div className="flex flex-col items-center">
      <svg
        width="54"
        height="54"
        viewBox="0 0 54 54"
        fill="none"
        aria-hidden="true"
        className="drop-shadow-[0_3px_0_rgba(24,50,71,0.16)]"
      >
        {/* Outer octagonal medallion */}
        <polygon
          points="19,3 35,3 51,19 51,35 35,51 19,51 3,35 3,19"
          fill={rank.color}
          stroke="#183247"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Inner brass/highlight facet */}
        <polygon
          points="21,8 33,8 46,21 46,33 33,46 21,46 8,33 8,21"
          fill="none"
          stroke={rank.accent}
          strokeWidth="2"
        />
        {/* Origami kite chevron emblem */}
        <path
          d="M15 27L27 14L39 27L27 40L15 27Z"
          fill="#FAF6EE"
          stroke="#183247"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M15 27L39 27" stroke={rank.accent} strokeWidth="2" />
        <path d="M27 14L27 40" stroke={rank.accent} strokeWidth="2" />
        {/* Extra winged tips for higher ranks */}
        {(rank.id === 'gale' || rank.id === 'tempest' || rank.id === 'skyward') && (
          <>
            <path d="M10 27L4 21M10 27L4 33" stroke="#FAF6EE" strokeWidth="2" strokeLinecap="round" />
            <path d="M44 27L50 21M44 27L50 33" stroke="#FAF6EE" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
      </svg>
      <span className="mt-1.5 text-xs font-bold tracking-wide text-[#4A6579]">
        {rank.label}
      </span>
    </div>
  );
}
