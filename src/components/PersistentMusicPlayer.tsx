import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Music,
  Pause,
  Play,
  Radio,
  SkipForward,
  Sliders,
  X,
} from 'lucide-react';
import {
  BUILT_IN_TRACKS,
  type MusicPlayerState,
  globalMusicPlayer,
  isAllowedEmbedUrl,
} from '../game/musicPlayer.ts';
import type { GameState } from '../game/types.ts';

interface PersistentMusicPlayerProps {
  gameState: GameState;
  onOpenSettings?: () => void;
}

export function PersistentMusicPlayer({
  gameState,
  onOpenSettings,
}: PersistentMusicPlayerProps) {
  const [state, setState] = useState<MusicPlayerState>(() => globalMusicPlayer.getState());
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    let prevTrackId = globalMusicPlayer.getState().currentTrackId;
    return globalMusicPlayer.addListener((next) => {
      setState(next);
      if (next.sourceType !== 'procedural' && next.currentTrackId !== prevTrackId) {
        setIsDismissed(false);
        if (
          next.sourceType === 'spotify' ||
          next.sourceType === 'youtube' ||
          next.sourceType === 'jiosaavn'
        ) {
          setIsExpanded(true);
        }
      }
      prevTrackId = next.currentTrackId;
    });
  }, []);

  // Automatically collapse the expanded embed panel when starting flight so it doesn't obscure the kite
  useEffect(() => {
    if (gameState === 'PLAYING') {
      setIsExpanded(false);
    }
  }, [gameState]);

  const currentTrack =
    state.playlist.find((t) => t.id === state.currentTrackId) ?? BUILT_IN_TRACKS[0];
  const isCustomTrack = state.sourceType !== 'procedural';
  const hasEmbedUrl = isAllowedEmbedUrl(currentTrack?.url);
  const dockAnchorClass =
    gameState === 'PLAYING'
      ? 'bottom-[max(12px,env(safe-area-inset-bottom))] left-[max(12px,env(safe-area-inset-left))]'
      : 'bottom-[max(12px,env(safe-area-inset-bottom))] right-[max(12px,env(safe-area-inset-right))]';

  return (
    <>
      {/* 1. PERSISTENT IFRAME CONTAINER
          Kept mounted in the DOM at real dimensions across all modal states & game states
          so Spotify / YouTube / JioSaavn audio never stops or reloads when starting a flight. */}
      {hasEmbedUrl && currentTrack?.url && (
        <div
          aria-hidden={!isExpanded}
          className={
            isExpanded
              ? 'fixed bottom-16 right-3 z-[60] w-[320px] max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl border border-[#2F7A78]/50 bg-[#183247]/95 p-2.5 shadow-2xl backdrop-blur-md transition-all duration-200'
              : 'fixed -bottom-[9999px] -right-[9999px] h-[100px] w-[320px] opacity-0 pointer-events-none'
          }
        >
          <div className="mb-2 flex items-center justify-between text-white">
            <div className="flex items-center gap-1.5 min-w-0">
              <Radio className="h-3.5 w-3.5 text-[#6AE4FF] animate-pulse motion-reduce:animate-none shrink-0" aria-hidden="true" />
              <span className="truncate text-xs font-bold text-[#E8F1F8]">
                {currentTrack.title}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              className="rounded-lg p-1 text-[#DDD4C4] hover:bg-white/10 hover:text-white cursor-pointer"
              title="Minimize player"
              aria-label="Minimize player"
            >
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="overflow-hidden rounded-xl border border-white/15 bg-black">
            <iframe
              key={currentTrack.url}
              src={currentTrack.url}
              width="100%"
              height="80"
              frameBorder="0"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              loading="eager"
              title="Gust & Glide Persistent Audio Player"
            />
          </div>
        </div>
      )}

      {/* 2. IN-GAME FLOATING MINI MUSIC DOCK */}
      {isCustomTrack && !isDismissed && (
        <aside
          aria-label="In-Game Music Player"
          className={`pointer-events-auto fixed ${dockAnchorClass} z-30 flex items-center gap-2 rounded-2xl border border-[#2F7A78]/40 bg-[#183247]/90 px-3 py-1.5 text-white shadow-xl backdrop-blur-md select-none transition-all duration-150`}
        >
          <div className="flex items-center gap-1">
            <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#2F7A78] text-[#FFE484] shadow-sm">
              <Music
                className={`h-3.5 w-3.5 ${state.isPlaying ? 'animate-bounce motion-reduce:animate-none' : 'opacity-70'}`}
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="max-w-[120px] sm:max-w-[180px] min-w-0">
            <p className="truncate text-[11px] font-extrabold text-[#FFFDF9] leading-tight">
              {currentTrack?.title ?? 'Custom Audio'}
            </p>
            <p className="truncate text-[9px] font-semibold text-[#A7C5D8] leading-tight">
              {currentTrack?.artist ?? 'Now Playing'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => globalMusicPlayer.togglePlay()}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#2F7A78] text-white shadow-sm hover:bg-[#256866] active:scale-95 cursor-pointer"
            aria-label={state.isPlaying ? 'Pause music' : 'Play music'}
          >
            {state.isPlaying ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-white ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => globalMusicPlayer.playNext()}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 active:scale-95 cursor-pointer"
            aria-label="Next track"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>

          {hasEmbedUrl ? (
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-[#6AE4FF] hover:bg-white/20 active:scale-95 cursor-pointer"
              title={isExpanded ? 'Hide player panel' : 'Show player panel'}
              aria-label={isExpanded ? 'Hide player panel' : 'Show player panel'}
            >
              {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            </button>
          ) : (
            onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-[#FFE484] hover:bg-white/20 active:scale-95 cursor-pointer"
                title="Open Music Player settings"
                aria-label="Open Music Player settings"
              >
                <Sliders className="h-3.5 w-3.5" />
              </button>
            )
          )}

          <button
            type="button"
            onClick={() => setIsDismissed(true)}
            className="ml-0.5 rounded-lg p-1 text-[#A7C5D8] hover:bg-white/10 hover:text-white cursor-pointer"
            title="Minimize music dock"
            aria-label="Minimize music dock"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </aside>
      )}

      {isCustomTrack && isDismissed && (
        <button
          type="button"
          onClick={() => setIsDismissed(false)}
          className={`pointer-events-auto fixed ${dockAnchorClass} z-30 flex h-10 w-10 items-center justify-center rounded-2xl border border-[#2F7A78]/50 bg-[#183247]/90 text-[#FFE484] shadow-lg backdrop-blur-md hover:scale-105 active:scale-95 cursor-pointer`}
          title="Show Music Player"
          aria-label="Show Music Player"
        >
          <Music className={`h-4 w-4 ${state.isPlaying ? 'animate-pulse motion-reduce:animate-none' : 'opacity-70'}`} aria-hidden="true" />
        </button>
      )}
    </>
  );
}
