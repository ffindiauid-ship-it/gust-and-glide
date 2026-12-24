import { type AudioSettings } from './types.ts';

export type MusicSourceType = 'procedural' | 'local_mp3' | 'direct_url' | 'youtube' | 'spotify' | 'jiosaavn';

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  sourceType: MusicSourceType;
  url?: string;
  durationS?: number;
}

export interface MusicPlayerState {
  sourceType: MusicSourceType;
  currentTrackId: string | null;
  isPlaying: boolean;
  currentTimeS: number;
  durationS: number;
  volume: number;
  effectVolume: number;
  beatAccentsEnabled: boolean;
  playlist: MusicTrack[];
  recentTracks: MusicTrack[];
  errorMessage: string | null;
}

export const BUILT_IN_TRACKS: MusicTrack[] = [
  { id: 'proc_day', title: 'Canyon Morning Breeze', artist: 'Gust & Glide Procedural', sourceType: 'procedural' },
  { id: 'proc_dust', title: 'Golden Canyon Dusk', artist: 'Gust & Glide Procedural', sourceType: 'procedural' },
  { id: 'proc_night', title: 'Starlit Lullaby', artist: 'Gust & Glide Procedural', sourceType: 'procedural' },
  { id: 'proc_ocean', title: 'Floating Azure Waves', artist: 'Gust & Glide Procedural', sourceType: 'procedural' },
  { id: 'proc_jungle', title: 'Sunlit Kalimba Grove', artist: 'Gust & Glide Procedural', sourceType: 'procedural' },
  { id: 'proc_volcanic', title: 'Ember Empyrean', artist: 'Gust & Glide Procedural', sourceType: 'procedural' },
  { id: 'proc_space', title: 'Cosmic Aurora Drift', artist: 'Gust & Glide Procedural', sourceType: 'procedural' },
  { id: 'proc_festival', title: 'Uttarayan Festival Chimes', artist: 'Gust & Glide Procedural', sourceType: 'procedural' },
  { id: 'proc_snow', title: 'Crystal Celesta Frost', artist: 'Gust & Glide Procedural', sourceType: 'procedural' },
  { id: 'proc_neon', title: 'Neon Chillwave Glide', artist: 'Gust & Glide Procedural', sourceType: 'procedural' },
];

export interface AudioBridge {
  setCustomMusicActive: (active: boolean) => void;
  playCoin: (value?: number) => void;
  playCoinBeatAccent?: (value?: number) => void;
}

const STORAGE_PLAYLIST_KEY = 'gust_glide_music_playlist_v2';
const STORAGE_CURRENT_KEY = 'gust_glide_music_current_id_v2';

const ALLOWED_EMBED_HOSTS = new Set([
  'open.spotify.com',
  'www.youtube.com',
  'youtube.com',
  'www.youtube-nocookie.com',
  'music.youtube.com',
  'www.jiosaavn.com',
  'jiosaavn.com',
]);

export function isSafeHttpsMusicUrl(raw: string | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function isAllowedEmbedUrl(raw: string | undefined): boolean {
  if (!isSafeHttpsMusicUrl(raw)) return false;
  try {
    const parsed = new URL(raw!.trim());
    return ALLOWED_EMBED_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

const SPOTIFY_URI_RE = /^spotify:(track|playlist|album|artist):([a-zA-Z0-9]{10,40})$/i;
const SPOTIFY_PATH_RE = /^\/(track|playlist|album|artist)\/([a-zA-Z0-9]{10,40})/i;
const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{6,64}$/;

export function parseMusicLink(
  rawUrl: string,
  explicitService?: 'youtube' | 'spotify' | 'jiosaavn',
): { sourceType: MusicSourceType; embedUrl: string; title: string; artist: string } {
  const url = rawUrl.trim();

  // Spotify URI or HTTPS open.spotify.com link
  const uriMatch = url.match(SPOTIFY_URI_RE);
  if (uriMatch) {
    const [, type, id] = uriMatch;
    return {
      sourceType: 'spotify',
      embedUrl: `https://open.spotify.com/embed/${encodeURIComponent(type.toLowerCase())}/${encodeURIComponent(id)}?utm_source=generator&theme=0`,
      title: 'Spotify Audio Track / Stream',
      artist: 'Spotify Music',
    };
  }

  let parsedUrl: URL | null = null;
  try {
    const candidate = new URL(url);
    if (candidate.protocol === 'https:' && !candidate.username && !candidate.password) {
      parsedUrl = candidate;
    }
  } catch {
    parsedUrl = null;
  }

  if (!parsedUrl) {
    return {
      sourceType: explicitService ?? 'direct_url',
      embedUrl: '',
      title: 'Invalid Audio Link',
      artist: 'Only HTTPS links are supported',
    };
  }

  const host = parsedUrl.hostname.toLowerCase();

  // Spotify HTTPS URL
  if (
    explicitService === 'spotify' ||
    host === 'open.spotify.com' ||
    host === 'spotify.com'
  ) {
    const match = parsedUrl.pathname.match(SPOTIFY_PATH_RE);
    const embed = match
      ? `https://open.spotify.com/embed/${encodeURIComponent(match[1].toLowerCase())}/${encodeURIComponent(match[2])}?utm_source=generator&theme=0`
      : host === 'open.spotify.com' && parsedUrl.pathname.startsWith('/embed/')
        ? parsedUrl.toString()
        : '';
    return {
      sourceType: 'spotify',
      embedUrl: embed,
      title: embed ? 'Spotify Audio Track / Stream' : 'Invalid Spotify Link',
      artist: 'Spotify Music',
    };
  }

  // YouTube HTTPS URL
  if (
    explicitService === 'youtube' ||
    host === 'www.youtube.com' ||
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtu.be' ||
    host === 'www.youtube-nocookie.com'
  ) {
    let embed = '';
    const listId = parsedUrl.searchParams.get('list');
    const vidParam = parsedUrl.searchParams.get('v');
    if (listId && YOUTUBE_ID_RE.test(listId)) {
      embed = `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(listId)}&autoplay=1&enablejsapi=1`;
    } else if (vidParam && YOUTUBE_ID_RE.test(vidParam)) {
      embed = `https://www.youtube.com/embed/${encodeURIComponent(vidParam)}?autoplay=1&enablejsapi=1`;
    } else if (host === 'youtu.be') {
      const shortId = parsedUrl.pathname.replace(/^\/+/, '').split('/')[0];
      if (YOUTUBE_ID_RE.test(shortId)) {
        embed = `https://www.youtube.com/embed/${encodeURIComponent(shortId)}?autoplay=1&enablejsapi=1`;
      }
    } else if (
      (host === 'www.youtube.com' ||
        host === 'youtube.com' ||
        host === 'www.youtube-nocookie.com') &&
      parsedUrl.pathname.startsWith('/embed/')
    ) {
      embed = parsedUrl.toString();
    }
    return {
      sourceType: 'youtube',
      embedUrl: embed,
      title: embed ? 'YouTube Audio Stream' : 'Invalid YouTube Link',
      artist: 'YouTube Player',
    };
  }

  // JioSaavn HTTPS URL
  if (
    explicitService === 'jiosaavn' ||
    host === 'www.jiosaavn.com' ||
    host === 'jiosaavn.com'
  ) {
    const safeJio = host === 'www.jiosaavn.com' || host === 'jiosaavn.com';
    return {
      sourceType: 'jiosaavn',
      embedUrl: safeJio ? parsedUrl.toString() : '',
      title: safeJio ? 'JioSaavn Music Stream' : 'Invalid JioSaavn Link',
      artist: 'JioSaavn Official',
    };
  }

  // Fallback to direct HTTPS audio stream URL
  const filename = parsedUrl.pathname.split('/').pop() || 'Direct Stream';
  return {
    sourceType: 'direct_url',
    embedUrl: parsedUrl.toString(),
    title: filename,
    artist: 'Direct Audio Stream',
  };
}

export class MusicPlayerEngine {
  private audioElement: HTMLAudioElement | null = null;
  private audioBridge: AudioBridge | null = null;
  private sourceType: MusicSourceType = 'procedural';
  private currentTrack: MusicTrack | null = BUILT_IN_TRACKS[0];
  private playlist: MusicTrack[] = [...BUILT_IN_TRACKS];
  private recentTracks: MusicTrack[] = [];
  private isPlaying = false;
  private volume = 0.65;
  private effectVolume = 0.9;
  private beatAccentsEnabled = true;
  private lastCoinAccentMs = 0;
  private listeners = new Set<(state: MusicPlayerState) => void>();
  private localBlobUrls: string[] = [];

  constructor(listener?: (state: MusicPlayerState) => void) {
    if (listener) this.listeners.add(listener);
    this.loadPersistedTracks();

    if (typeof window !== 'undefined') {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.addEventListener('timeupdate', () => this.emitState());
      audio.addEventListener('ended', () => this.playNext());
      audio.addEventListener('error', () => {
        this.isPlaying = false;
        this.syncBridge();
        this.emitState();
      });
      this.audioElement = audio;
    }
  }

  private loadPersistedTracks(): void {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(STORAGE_PLAYLIST_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as MusicTrack[];
        if (Array.isArray(saved) && saved.length > 0) {
          // Filter out blobs (expire on reload) and validate persisted HTTPS / allowlisted embed URLs
          const persistentOnly = saved.filter((t) => {
            if (!t || typeof t.id !== 'string' || typeof t.sourceType !== 'string') return false;
            if (t.sourceType === 'local_mp3' || t.sourceType === 'procedural') return false;
            if (t.sourceType === 'direct_url') return isSafeHttpsMusicUrl(t.url);
            if (
              t.sourceType === 'spotify' ||
              t.sourceType === 'youtube' ||
              t.sourceType === 'jiosaavn'
            ) {
              return isAllowedEmbedUrl(t.url);
            }
            return false;
          });
          this.playlist = [...persistentOnly, ...BUILT_IN_TRACKS];
        }
      }
      const currentId = localStorage.getItem(STORAGE_CURRENT_KEY);
      if (currentId) {
        const found = this.playlist.find((t) => t.id === currentId);
        if (found) {
          this.currentTrack = found;
          this.sourceType = found.sourceType;
        }
      }
    } catch {}
  }

  private persistTracks(): void {
    if (typeof window === 'undefined') return;
    try {
      const customTracks = this.playlist.filter(
        (t) => t.sourceType !== 'procedural' && t.sourceType !== 'local_mp3',
      );
      localStorage.setItem(STORAGE_PLAYLIST_KEY, JSON.stringify(customTracks));
      if (this.currentTrack) {
        localStorage.setItem(STORAGE_CURRENT_KEY, this.currentTrack.id);
      }
    } catch {}
  }

  public setAudioManager(bridge: AudioBridge | null): void {
    this.audioBridge = bridge;
    this.syncBridge();
  }

  private syncBridge(): void {
    const isCustomActive = this.isPlaying && this.sourceType !== 'procedural';
    this.audioBridge?.setCustomMusicActive(isCustomActive);
  }

  public addListener(listener: (state: MusicPlayerState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public setListener(listener: (state: MusicPlayerState) => void): void {
    this.listeners.clear();
    this.listeners.add(listener);
    this.emitState();
  }

  public getState(): MusicPlayerState {
    return {
      sourceType: this.sourceType,
      currentTrackId: this.currentTrack?.id ?? null,
      isPlaying: this.isPlaying,
      currentTimeS: this.audioElement?.currentTime ?? 0,
      durationS: this.audioElement?.duration || this.currentTrack?.durationS || 0,
      volume: this.volume,
      effectVolume: this.effectVolume,
      beatAccentsEnabled: this.beatAccentsEnabled,
      playlist: [...this.playlist],
      recentTracks: [...this.recentTracks],
      errorMessage: null,
    };
  }

  private emitState(): void {
    if (this.listeners.size === 0) return;
    const snap = this.getState();
    this.listeners.forEach((fn) => fn(snap));
  }

  public applySettings(settings: AudioSettings): void {
    this.volume = settings.musicVolume;
    this.effectVolume = settings.sfxVolume;
    if (this.audioElement) {
      this.audioElement.volume = settings.muted || !settings.musicEnabled ? 0 : this.volume;
    }
    if (settings.muted || !settings.musicEnabled) {
      this.pause();
    }
    this.emitState();
  }

  public setSourceType(type: MusicSourceType): void {
    this.sourceType = type;
    const matching = this.playlist.filter((t) => t.sourceType === type);
    if (matching.length > 0 && (!this.currentTrack || this.currentTrack.sourceType !== type)) {
      this.selectTrack(matching[0]);
    }
    this.emitState();
  }

  public selectTrack(track: MusicTrack): void {
    this.currentTrack = track;
    this.sourceType = track.sourceType;
    this.persistTracks();

    if (track.sourceType === 'procedural') {
      if (this.audioElement) {
        this.audioElement.pause();
        this.audioElement.src = '';
      }
      this.isPlaying = true;
      this.syncBridge();
    } else if ((track.sourceType === 'local_mp3' || track.sourceType === 'direct_url') && track.url && this.audioElement) {
      this.audioElement.src = track.url;
      this.audioElement.volume = this.volume;
      this.audioElement
        .play()
        .then(() => {
          this.isPlaying = true;
          this.syncBridge();
          this.pushRecent(track);
          this.emitState();
        })
        .catch(() => {
          // In case user hasn't interacted yet, mark playing so touch resumes it
          this.isPlaying = true;
          this.syncBridge();
          this.emitState();
        });
      return;
    } else {
      // External embed track (Spotify, YouTube, JioSaavn)
      this.isPlaying = true;
      if (this.audioElement) {
        this.audioElement.pause();
      }
      this.syncBridge();
    }
    this.pushRecent(track);
    this.emitState();
  }

  private pushRecent(track: MusicTrack): void {
    this.recentTracks = [track, ...this.recentTracks.filter((t) => t.id !== track.id)].slice(0, 10);
  }

  public play(): void {
    this.isPlaying = true;
    if (this.currentTrack?.sourceType === 'procedural') {
      this.syncBridge();
      this.emitState();
      return;
    }

    if (
      (this.sourceType === 'local_mp3' || this.sourceType === 'direct_url') &&
      this.audioElement &&
      this.currentTrack?.url
    ) {
      if (!this.audioElement.src || this.audioElement.src !== this.currentTrack.url) {
        this.audioElement.src = this.currentTrack.url;
      }
      this.audioElement.volume = this.volume;
      this.audioElement
        .play()
        .then(() => {
          this.isPlaying = true;
          this.syncBridge();
          this.emitState();
        })
        .catch(() => {
          this.syncBridge();
          this.emitState();
        });
      return;
    }

    // Embed types (Spotify, YouTube, JioSaavn)
    this.syncBridge();
    this.emitState();
  }

  public resumeIfActive(): void {
    if (!this.isPlaying) return;
    this.syncBridge();
    if (
      (this.sourceType === 'local_mp3' || this.sourceType === 'direct_url') &&
      this.audioElement &&
      this.audioElement.paused &&
      this.currentTrack?.url
    ) {
      this.audioElement.play().catch(() => {});
    }
  }

  public pause(): void {
    this.isPlaying = false;
    this.pausedByBackground = false;
    if (this.audioElement) {
      this.audioElement.pause();
    }
    this.syncBridge();
    this.emitState();
  }

  private pausedByBackground = false;

  public pauseForBackground(): void {
    if (!this.isPlaying) return;
    this.pausedByBackground = true;
    if (this.audioElement && !this.audioElement.paused) {
      this.audioElement.pause();
    }
  }

  public resumeFromBackground(): void {
    if (!this.pausedByBackground) return;
    this.pausedByBackground = false;
    if (!this.isPlaying) return;
    if (
      (this.sourceType === 'local_mp3' || this.sourceType === 'direct_url') &&
      this.audioElement &&
      this.audioElement.paused &&
      this.currentTrack?.url
    ) {
      this.audioElement.play().catch(() => {});
    }
  }

  public togglePlay(): void {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
  }

  public playNext(): void {
    if (this.playlist.length === 0) return;
    const idx = this.playlist.findIndex((t) => t.id === this.currentTrack?.id);
    const nextIdx = idx >= 0 ? (idx + 1) % this.playlist.length : 0;
    this.selectTrack(this.playlist[nextIdx]);
  }

  public playPrevious(): void {
    if (this.playlist.length === 0) return;
    const idx = this.playlist.findIndex((t) => t.id === this.currentTrack?.id);
    const prevIdx = idx >= 0 ? (idx - 1 + this.playlist.length) % this.playlist.length : 0;
    this.selectTrack(this.playlist[prevIdx]);
  }

  public seek(timeS: number): void {
    if (this.audioElement && Number.isFinite(this.audioElement.duration)) {
      this.audioElement.currentTime = Math.max(0, Math.min(this.audioElement.duration, timeS));
    }
  }

  public addLocalFile(file: File): MusicTrack {
    const url = URL.createObjectURL(file);
    this.localBlobUrls.push(url);
    const title = file.name.replace(/\.[^/.]+$/, '');
    const track: MusicTrack = {
      id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      artist: 'Local MP3 Device File',
      sourceType: 'local_mp3',
      url,
    };
    this.playlist = [track, ...this.playlist];
    this.selectTrack(track);
    return track;
  }

  public addDirectUrl(urlRaw: string, titleRaw?: string): MusicTrack {
    const parsed = parseMusicLink(urlRaw);
    if (!parsed.embedUrl) {
      throw new Error('Please provide a valid HTTPS audio or streaming link.');
    }
    const title = titleRaw?.trim() || parsed.title;
    const track: MusicTrack = {
      id: `track_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      artist: parsed.artist,
      sourceType: parsed.sourceType,
      url: parsed.embedUrl,
    };
    this.playlist = [track, ...this.playlist];
    this.selectTrack(track);
    return track;
  }

  public addServiceLink(serviceType: 'youtube' | 'spotify' | 'jiosaavn', linkRaw: string): MusicTrack {
    const parsed = parseMusicLink(linkRaw, serviceType);
    if (!parsed.embedUrl) {
      throw new Error(`Please provide a valid HTTPS ${serviceType} link.`);
    }
    const track: MusicTrack = {
      id: `${serviceType}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: parsed.title,
      artist: parsed.artist,
      sourceType: parsed.sourceType,
      url: parsed.embedUrl,
    };
    this.playlist = [track, ...this.playlist];
    this.selectTrack(track);
    return track;
  }

  public triggerCoinRewardBeat(bridge?: AudioBridge, value = 1): void {
    const activeBridge = bridge ?? this.audioBridge;
    if (!activeBridge) return;
    const now = Date.now();
    if (now - this.lastCoinAccentMs < 120) {
      return;
    }
    this.lastCoinAccentMs = now;
    if (this.beatAccentsEnabled && activeBridge.playCoinBeatAccent) {
      activeBridge.playCoinBeatAccent(value);
    } else {
      activeBridge.playCoin(value);
    }
  }

  public dispose(): void {
    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement.src = '';
      this.audioElement = null;
    }
    for (const url of this.localBlobUrls) {
      try {
        URL.revokeObjectURL(url);
      } catch {}
    }
    this.localBlobUrls = [];
  }
}

export const globalMusicPlayer = new MusicPlayerEngine();
