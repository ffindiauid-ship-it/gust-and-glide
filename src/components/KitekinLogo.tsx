import { useState } from 'react';

interface KitekinLogoProps {
  nightMode?: boolean;
  glowCore?: string;
  size?: 'sm' | 'md';
}

/**
 * Single authoritative logo lockup for Gust & Glide.
 * Includes a crisp inline SVG fallback so no broken-image state can ever appear.
 */
export function KitekinLogo({
  nightMode = false,
  glowCore = '#FFE299',
  size = 'md',
}: KitekinLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const boxSize = size === 'sm' ? 'h-16 w-16 rounded-[18px]' : 'h-20 w-20 sm:h-24 sm:w-24 rounded-[22px]';
  const headingSize =
    size === 'sm'
      ? 'text-[1.9rem] sm:text-[2.15rem]'
      : 'text-[2.35rem] sm:text-[2.95rem]';

  return (
    <div className="flex flex-col items-center">
      <div
        className={`mb-2 flex items-center justify-center overflow-hidden bg-[#0B84F3] ${boxSize} ${
          nightMode
            ? 'ring-2 ring-white/40'
            : 'ring-2 ring-[#183247]/15 shadow-[0_6px_18px_rgba(24,50,71,0.2)]'
        }`}
        style={
          nightMode
            ? { boxShadow: `0 0 22px ${glowCore}66, 0 8px 20px rgba(0,0,0,0.45)` }
            : undefined
        }
      >
        {!imgFailed ? (
          <img
            src="/assets/aistudio/IMG-20261225-WA0000_df662b23.jpg"
            alt="Gust & Glide logo"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full scale-[1.06] object-cover"
            draggable={false}
          />
        ) : (
          <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
            <polygon
              points="24,5 41,22 24,42 7,22"
              fill="#E05236"
              stroke="#183247"
              strokeWidth="2.2"
            />
            <line x1="24" y1="5" x2="24" y2="42" stroke="#FAF6EE" strokeWidth="1.6" />
            <line x1="7" y1="22" x2="41" y2="22" stroke="#FAF6EE" strokeWidth="1.6" />
          </svg>
        )}
      </div>

      <h1
        className={`font-display leading-none font-extrabold tracking-tight ${headingSize} ${
          nightMode
            ? 'text-[#FAF6EE] drop-shadow-[0_2px_10px_rgba(13,22,48,0.85)]'
            : 'text-[#183247]'
        }`}
      >
        Gust &amp; Glide
      </h1>
    </div>
  );
}
