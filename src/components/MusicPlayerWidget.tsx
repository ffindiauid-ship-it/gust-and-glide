import { useEffect, useState } from 'react';
import {
  Music,
  Pause,
  Play,
  Radio,
  SkipForward,
} from 'lucide-react';
import {
  BUILT_IN_TRACKS,
  type MusicPlayerState,
  globalMusicPlayer,
} from '../game/musicPlayer.ts';

export function MusicPlayerWidget() {
  const [state, setState] = useState<MusicPlayerState>(() => globalMusicPlayer.getState());
  const [activeTab, setActiveTab] = useState<'sources' | 'playlist'>('sources');

  useEffect(() => {
    return globalMusicPlayer.addListener((next) => setState(next));
  }, []);

  const formatTime = (sec: number): string => {
    if (!Number.isFinite(sec) || sec <= 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const currentTrack =
    state.playlist.find((t) => t.id === state.currentTrackId) ?? BUILT_IN_TRACKS[0];

  return (
    <div className="space-y-3.5 rounded-xl border border-[#2F7A78]/35 bg-[#FAF6EE] p-3.5 text-[#183247] shadow-sm">
      <div className="flex items-center justify-between border-b border-[#E0D6C3] pb-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2F7A78] text-white">
            <Music className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-xs font-extrabold text-[#183247]">Coin-Triggered Music Player</h3>
            <p className="text-[10px] font-semibold text-[#4A6579]">
              {state.sourceType === 'procedural' ? 'Procedural Moods & Beat Accents' : 'Selected Music Track'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F5F3] px-2 py-0.5 text-[10px] font-bold text-[#2F7A78]">
            <Radio className="h-3 w-3 animate-pulse motion-reduce:animate-none" aria-hidden="true" />
            {state.isPlaying ? 'Playing' : 'Paused'}
          </span>
        </div>
      </div>

      {/* Now Playing Banner */}
      <div className="rounded-xl border border-[#DDD4C4] bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 grow">
            <p className="truncate text-xs font-bold text-[#183247]">{currentTrack?.title ?? 'No Track Selected'}</p>
            <p className="truncate text-[10px] font-medium text-[#4A6579]">{currentTrack?.artist ?? 'Gust & Glide Audio'}</p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => globalMusicPlayer.togglePlay()}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2F7A78] text-white shadow hover:bg-[#236260] cursor-pointer"
              aria-label={state.isPlaying ? 'Pause music' : 'Play music'}
            >
              {state.isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-white" />}
            </button>
            <button
              type="button"
              onClick={() => globalMusicPlayer.playNext()}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DDD4C4] bg-[#FAF6EE] text-[#183247] hover:bg-[#EFE8D8] cursor-pointer"
              aria-label="Next track"
            >
              <SkipForward className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Seek bar for direct/local audio; streaming embeds play in persistent player dock */}
        {state.sourceType !== 'procedural' && (
          <div className="mt-2.5 space-y-2">
            {(state.sourceType === 'spotify' ||
              state.sourceType === 'youtube' ||
              state.sourceType === 'jiosaavn') ? (
              <p className="rounded-lg bg-[#E8F5F3] px-2.5 py-1.5 text-[10px] font-bold text-[#2F7A78]">
                Playing in the persistent floating dock so audio continues smoothly when you start the game.
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between text-[10px] font-semibold text-[#4A6579] tabular-nums">
                  <span>{formatTime(state.currentTimeS)}</span>
                  <span>{formatTime(state.durationS)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={state.durationS || 100}
                  value={state.currentTimeS}
                  onChange={(e) => globalMusicPlayer.seek(Number(e.target.value))}
                  aria-label="Seek track position"
                  className="h-1.5 w-full accent-[#2F7A78] cursor-pointer"
                />
              </>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex rounded-xl bg-[#EDE5D5] p-1 text-xs font-bold">
        {(['sources', 'playlist'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`flex-1 rounded-lg py-1.5 transition-colors cursor-pointer ${
              activeTab === tab ? 'bg-white text-[#183247] shadow-sm' : 'text-[#4A6579] hover:text-[#183247]'
            }`}
          >
            {tab === 'sources' ? 'Moods & Sources' : 'Playlist'}
          </button>
        ))}
      </div>

      {/* Tab Contents */}
      {activeTab === 'sources' && (
        <div className="space-y-2.5">
          <p className="text-[11px] font-bold text-[#183247]">Select Music Source / Procedural Mood</p>
          <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
            {BUILT_IN_TRACKS.map((track) => {
              const active = state.currentTrackId === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => globalMusicPlayer.selectTrack(track)}
                  className={`flex flex-col items-start rounded-xl border p-2 text-left transition-colors cursor-pointer ${
                    active ? 'border-[#2F7A78] bg-[#E8F5F3]' : 'border-[#DDD4C4] bg-white hover:bg-[#FAF5ED]'
                  }`}
                >
                  <span className="truncate text-[11px] font-bold text-[#183247]">{track.title}</span>
                  <span className="text-[10px] font-medium text-[#4A6579]">Procedural Ambient</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'playlist' && (
        <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
          <p className="text-[11px] font-bold text-[#183247]">Current Queue ({state.playlist.length} tracks)</p>
          {state.playlist.map((track) => {
            const active = state.currentTrackId === track.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => globalMusicPlayer.selectTrack(track)}
                aria-pressed={active}
                className={`flex w-full items-center justify-between rounded-xl border p-2 text-left transition-colors cursor-pointer ${
                  active ? 'border-[#2F7A78] bg-[#E8F5F3]' : 'border-[#DDD4C4] bg-white hover:bg-[#FAF5ED]'
                }`}
              >
                <div className="min-w-0 grow pr-2">
                  <p className="truncate text-xs font-bold text-[#183247]">{track.title}</p>
                  <p className="text-[10px] font-medium text-[#4A6579] capitalize">{track.sourceType.replace('_', ' ')}</p>
                </div>
                {active && <span className="text-[10px] font-bold text-[#2F7A78]">Playing</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
