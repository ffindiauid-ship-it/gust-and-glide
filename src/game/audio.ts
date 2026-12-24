import { GAME_CONFIG } from './config.ts';
import type { AudioSettings, SkyMode, WorldId } from './types.ts';

/**
 * Procedural Web Audio synthesizer for Kitekin.
 * Original wind-glider SFX + subtle adaptive ambient music tailored to Day, Dust, Night, Festival & Worlds.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private musicDelayL: DelayNode | null = null;
  private musicDelayR: DelayNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private difficultyTier = 1;
  private currentMood:
    | 'day'
    | 'dust'
    | 'night'
    | 'ocean'
    | 'jungle'
    | 'volcanic'
    | 'space'
    | 'festival'
    | 'snow'
    | 'neon' = 'day';
  private settings: AudioSettings;
  private customMusicActive = false;
  public readonly supported: boolean;

  constructor(initialMuted = false, initialSettings?: Partial<AudioSettings>) {
    this.settings = {
      muted: initialMuted,
      masterVolume: initialSettings?.masterVolume ?? 0.85,
      musicVolume: initialSettings?.musicVolume ?? 0.45,
      sfxVolume: initialSettings?.sfxVolume ?? 0.9,
      musicEnabled: initialSettings?.musicEnabled ?? true,
      sfxEnabled: initialSettings?.sfxEnabled ?? true,
      ambienceEnabled: initialSettings?.ambienceEnabled ?? true,
      soundProfile: initialSettings?.soundProfile ?? 'balanced',
    };
    this.supported =
      typeof window !== 'undefined' &&
      (typeof window.AudioContext === 'function' ||
        typeof (window as unknown as { webkitAudioContext?: unknown })
          .webkitAudioContext === 'function');
  }

  public isMuted(): boolean {
    return this.settings.muted;
  }

  public setMuted(muted: boolean): void {
    this.settings = { ...this.settings, muted: Boolean(muted) };
    this.applyGains();
    if (this.settings.muted) {
      this.stopMusicLoop();
    } else if (this.settings.musicEnabled && !this.customMusicActive && this.ctx?.state === 'running') {
      this.startMusicLoop();
    }
  }

  public setCustomMusicActive(active: boolean): void {
    this.customMusicActive = Boolean(active);
    if (this.customMusicActive) {
      this.stopMusicLoop();
      if (this.ctx && this.musicGain) {
        this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
    } else {
      this.applyGains();
      if (this.settings.musicEnabled && !this.settings.muted && this.ctx?.state === 'running') {
        this.startMusicLoop();
      }
    }
  }

  public isCustomMusicActive(): boolean {
    return this.customMusicActive;
  }

  public applySettings(next: AudioSettings): void {
    this.settings = { ...next };
    this.applyGains();
    if (this.settings.muted || !this.settings.musicEnabled || this.customMusicActive) {
      this.stopMusicLoop();
    } else if (this.ctx?.state === 'running') {
      this.startMusicLoop();
    }
  }

  public setDifficultyTier(tier: number): void {
    const safe = Math.max(1, Math.min(6, Math.floor(tier)));
    if (safe !== this.difficultyTier) {
      this.difficultyTier = safe;
      if (this.musicTimer !== null && !this.settings.muted && this.settings.musicEnabled && !this.customMusicActive) {
        this.stopMusicLoop();
        this.startMusicLoop();
      }
    }
  }

  public setEnvironmentMood(skyMode: SkyMode, worldId: WorldId): void {
    if (worldId === 'underwater') this.currentMood = 'ocean';
    else if (worldId === 'jungle' || worldId === 'magical_forest') this.currentMood = 'jungle';
    else if (worldId === 'volcanic') this.currentMood = 'volcanic';
    else if (worldId === 'space') this.currentMood = 'space';
    else if (worldId === 'uttarayan' || worldId === 'golden_sunset' || worldId === 'new_year') this.currentMood = 'festival';
    else if (worldId === 'snow_mountain' || worldId === 'northern_lights' || worldId === 'christmas') this.currentMood = 'snow';
    else if (worldId === 'neon_city') this.currentMood = 'neon';
    else if (skyMode === 'night') this.currentMood = 'night';
    else if (skyMode === 'dust') this.currentMood = 'dust';
    else this.currentMood = 'day';
    this.applyGains();
  }

  private applyGains(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : Math.max(0, Math.min(1, this.settings.masterVolume));
    const profMusicMul =
      this.settings.soundProfile === 'zen_soft' ? 1.15 : this.settings.soundProfile === 'arcade_crisp' ? 0.9 : 1;
    const profSfxMul =
      this.settings.soundProfile === 'zen_soft' ? 0.72 : this.settings.soundProfile === 'arcade_crisp' ? 1.12 : 1;
    if (this.musicGain) {
      const target =
        this.customMusicActive || !this.settings.musicEnabled
          ? 0
          : master * this.settings.musicVolume * 0.42 * profMusicMul;
      this.musicGain.gain.setTargetAtTime(target, now, 0.14);
    }
    if (this.musicFilter) {
      const cutoff =
        this.settings.soundProfile === 'zen_soft'
          ? 1650
          : this.settings.soundProfile === 'arcade_crisp'
            ? 2800
            : this.currentMood === 'night' || this.currentMood === 'ocean' || this.currentMood === 'space'
              ? 1850
              : 2350;
      this.musicFilter.frequency.setTargetAtTime(cutoff, now, 0.25);
    }
    if (this.sfxGain) {
      const target = this.settings.sfxEnabled ? master * this.settings.sfxVolume * profSfxMul : 0;
      this.sfxGain.gain.setTargetAtTime(target, now, 0.04);
    }
  }

  public unlock(): void {
    if (!this.supported || this.settings.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          this.applyGains();
          if (this.settings.musicEnabled && !this.settings.muted && !this.customMusicActive) {
            this.startMusicLoop();
          }
        })
        .catch(() => {});
    } else if (ctx.state === 'running' && this.settings.musicEnabled && !this.settings.muted && !this.customMusicActive) {
      this.startMusicLoop();
    }
  }

  public suspendForBackground(): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.ctx.suspend().catch(() => {});
  }

  public resumeFromBackground(): void {
    if (!this.ctx || this.settings.muted || this.ctx.state !== 'suspended') return;
    this.ctx
      .resume()
      .then(() => {
        this.applyGains();
      })
      .catch(() => {});
  }

  private ensureContext(): AudioContext | null {
    if (!this.supported) return null;
    if (this.ctx) return this.ctx;
    try {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctor();
      this.musicGain = ctx.createGain();
      this.sfxGain = ctx.createGain();

      // Warm velvet low-pass + airy stereo dual-tap feedback delay (pleasant sky reverb feel)
      const musicFilter = ctx.createBiquadFilter();
      musicFilter.type = 'lowpass';
      musicFilter.frequency.setValueAtTime(2200, ctx.currentTime);
      musicFilter.Q.setValueAtTime(0.45, ctx.currentTime);

      const delayL = ctx.createDelay(1.0);
      const delayR = ctx.createDelay(1.0);
      delayL.delayTime.setValueAtTime(0.32, ctx.currentTime);
      delayR.delayTime.setValueAtTime(0.46, ctx.currentTime);

      const fbL = ctx.createGain();
      const fbR = ctx.createGain();
      fbL.gain.setValueAtTime(0.28, ctx.currentTime);
      fbR.gain.setValueAtTime(0.26, ctx.currentTime);

      const wetGain = ctx.createGain();
      wetGain.gain.setValueAtTime(0.3, ctx.currentTime);

      const dryGain = ctx.createGain();
      dryGain.gain.setValueAtTime(0.88, ctx.currentTime);

      // Signal routing: voices -> musicFilter -> dry -> musicGain -> destination
      //                                       -> delayL/R (cross-fed) -> wet -> musicGain
      musicFilter.connect(dryGain);
      dryGain.connect(this.musicGain);

      musicFilter.connect(delayL);
      musicFilter.connect(delayR);
      delayL.connect(fbL);
      fbL.connect(delayR);
      delayR.connect(fbR);
      fbR.connect(delayL);

      if (typeof ctx.createStereoPanner === 'function') {
        const panL = ctx.createStereoPanner();
        const panR = ctx.createStereoPanner();
        panL.pan.setValueAtTime(-0.55, ctx.currentTime);
        panR.pan.setValueAtTime(0.55, ctx.currentTime);
        delayL.connect(panL);
        delayR.connect(panR);
        panL.connect(wetGain);
        panR.connect(wetGain);
      } else {
        delayL.connect(wetGain);
        delayR.connect(wetGain);
      }
      wetGain.connect(this.musicGain);

      this.musicGain.connect(ctx.destination);
      this.sfxGain.connect(ctx.destination);

      this.musicFilter = musicFilter;
      this.musicDelayL = delayL;
      this.musicDelayR = delayR;
      this.ctx = ctx;
      this.applyGains();
      return ctx;
    } catch {
      return null;
    }
  }

  private playMusicVoice(
    freq: number,
    durationS: number,
    peakGain: number,
    attackS: number,
    type: OscillatorType,
    pan = 0,
    detuneCents = 0,
  ): void {
    if (!this.ctx || !this.musicFilter) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (detuneCents !== 0) osc.detune.setValueAtTime(detuneCents, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peakGain, now + attackS);
    g.gain.exponentialRampToValueAtTime(0.0001, now + durationS);

    let panner: StereoPannerNode | null = null;
    osc.connect(g);
    if (pan !== 0 && typeof this.ctx.createStereoPanner === 'function') {
      panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.8, Math.min(0.8, pan)), now);
      g.connect(panner);
      panner.connect(this.musicFilter);
    } else {
      g.connect(this.musicFilter);
    }

    osc.start(now);
    osc.stop(now + durationS + 0.04);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
      panner?.disconnect();
    };
  }

  private startMusicLoop(): void {
    if (
      this.customMusicActive ||
      this.musicTimer !== null ||
      !this.supported ||
      this.settings.muted ||
      !this.settings.musicEnabled
    ) {
      return;
    }

    // Lush 4-bar harmonic progressions (each chord: [bass, chord1, chord2, chord3, colorNote])
    // Paired with gentle lyrical melody indices (null = natural breathing rest)
    const SONGS: Record<
      typeof this.currentMood,
      {
        chords: readonly (readonly [number, number, number, number, number])[];
        melody: readonly (number | null)[];
        arpPattern: readonly number[];
        padType: OscillatorType;
        pluckType: OscillatorType;
      }
    > = {
      // Day: Uplifting breezy Cmaj7 -> Am9 -> Fmaj7 -> G6sus4
      day: {
        chords: [
          [130.81, 261.63, 329.63, 392.0, 493.88],
          [110.0, 220.0, 261.63, 329.63, 493.88],
          [174.61, 261.63, 329.63, 440.0, 523.25],
          [196.0, 293.66, 329.63, 392.0, 587.33],
        ],
        melody: [
          493.88, null, 523.25, 587.33, 659.25, null, 523.25, null,
          493.88, null, 440.0, null, 392.0, null, null, null,
          523.25, null, 587.33, 659.25, 783.99, null, 659.25, null,
          587.33, null, 523.25, 493.88, 392.0, null, null, null,
        ],
        arpPattern: [1, 2, 3, 4, 3, 2, 3, 1],
        padType: 'sine',
        pluckType: 'triangle',
      },
      // Dust: Warm golden canyon Dorian (Dm9 -> Cmaj7 -> Bbmaj7 -> A7sus4)
      dust: {
        chords: [
          [146.83, 261.63, 293.66, 349.23, 440.0],
          [130.81, 246.94, 293.66, 329.63, 392.0],
          [116.54, 220.0, 261.63, 293.66, 349.23],
          [110.0, 220.0, 293.66, 329.63, 392.0],
        ],
        melody: [
          440.0, null, 523.25, null, 587.33, null, 440.0, null,
          392.0, null, 440.0, 523.25, 392.0, null, null, null,
          349.23, null, 440.0, null, 523.25, null, 440.0, null,
          392.0, null, 329.63, null, 293.66, null, null, null,
        ],
        arpPattern: [1, 3, 2, 4, 2, 3, 1, 2],
        padType: 'sine',
        pluckType: 'sine',
      },
      // Night: Dreamy luminous lullaby (Em9 -> Cmaj7 -> Gmaj7 -> D6add9)
      night: {
        chords: [
          [164.81, 246.94, 293.66, 369.99, 493.88],
          [130.81, 246.94, 261.63, 329.63, 392.0],
          [196.0, 246.94, 293.66, 369.99, 493.88],
          [146.83, 220.0, 293.66, 329.63, 369.99],
        ],
        melody: [
          587.33, null, null, 493.88, 523.25, null, null, null,
          493.88, null, 392.0, null, 369.99, null, null, null,
          587.33, null, 659.25, null, 739.99, null, 587.33, null,
          493.88, null, 440.0, null, 369.99, null, null, null,
        ],
        arpPattern: [1, 2, 4, 3, 2, 4, 3, 1],
        padType: 'sine',
        pluckType: 'sine',
      },
      // Ocean: Floating tranquil Lydian (Fmaj7 -> Em7 -> Dm9 -> Cmaj7)
      ocean: {
        chords: [
          [174.61, 261.63, 329.63, 440.0, 493.88],
          [164.81, 246.94, 293.66, 392.0, 440.0],
          [146.83, 220.0, 261.63, 329.63, 392.0],
          [130.81, 246.94, 261.63, 329.63, 392.0],
        ],
        melody: [
          493.88, null, null, 440.0, 392.0, null, null, null,
          440.0, null, 523.25, null, 493.88, null, null, null,
          392.0, null, 440.0, null, 523.25, null, 440.0, null,
          329.63, null, null, 392.0, 493.88, null, null, null,
        ],
        arpPattern: [1, 3, 4, 2, 3, 1, 2, 4],
        padType: 'sine',
        pluckType: 'sine',
      },
      // Jungle: Gentle sunlit kalimba (Gmaj7 -> Em9 -> Cmaj7 -> Dadd9)
      jungle: {
        chords: [
          [196.0, 246.94, 293.66, 369.99, 493.88],
          [164.81, 246.94, 293.66, 369.99, 493.88],
          [130.81, 246.94, 261.63, 329.63, 392.0],
          [146.83, 220.0, 293.66, 329.63, 440.0],
        ],
        melody: [
          587.33, 659.25, null, 587.33, 493.88, null, 392.0, null,
          493.88, null, 587.33, null, 493.88, null, null, null,
          523.25, null, 493.88, 392.0, 493.88, null, 587.33, null,
          659.25, null, 587.33, null, 440.0, null, null, null,
        ],
        arpPattern: [1, 2, 3, 2, 4, 3, 2, 1],
        padType: 'sine',
        pluckType: 'triangle',
      },
      // Volcanic: Warm heroic embers (Am9 -> Fmaj7 -> G6 -> Em7)
      volcanic: {
        chords: [
          [110.0, 220.0, 261.63, 329.63, 493.88],
          [174.61, 261.63, 329.63, 440.0, 523.25],
          [196.0, 246.94, 293.66, 329.63, 392.0],
          [164.81, 246.94, 293.66, 392.0, 493.88],
        ],
        melody: [
          493.88, null, 440.0, null, 523.25, null, 440.0, null,
          392.0, null, 440.0, null, 523.25, null, null, null,
          587.33, null, 523.25, null, 493.88, null, 392.0, null,
          440.0, null, 392.0, null, 329.63, null, null, null,
        ],
        arpPattern: [1, 2, 3, 4, 2, 3, 4, 3],
        padType: 'sine',
        pluckType: 'triangle',
      },
      // Space: Serene cosmic shimmer (Am9 -> Em9 -> Fmaj7 -> Cmaj7)
      space: {
        chords: [
          [110.0, 246.94, 261.63, 329.63, 392.0],
          [164.81, 246.94, 293.66, 369.99, 493.88],
          [174.61, 261.63, 329.63, 440.0, 493.88],
          [130.81, 246.94, 261.63, 329.63, 392.0],
        ],
        melody: [
          659.25, null, null, 783.99, null, 659.25, null, null,
          587.33, null, null, 493.88, null, null, null, null,
          523.25, null, 659.25, null, 783.99, null, 659.25, null,
          493.88, null, null, 523.25, null, null, null, null,
        ],
        arpPattern: [1, 4, 2, 3, 4, 2, 3, 1],
        padType: 'sine',
        pluckType: 'sine',
      },
      // Festival: Joyful bright Uttarayan breeze (Dmaj7 -> Bm9 -> Gmaj7 -> A6sus4)
      festival: {
        chords: [
          [146.83, 220.0, 293.66, 369.99, 554.37],
          [123.47, 220.0, 246.94, 293.66, 369.99],
          [196.0, 246.94, 293.66, 369.99, 493.88],
          [110.0, 220.0, 293.66, 329.63, 369.99],
        ],
        melody: [
          587.33, null, 659.25, 739.99, 880.0, null, 739.99, null,
          659.25, null, 587.33, null, 493.88, null, null, null,
          587.33, null, 739.99, null, 880.0, null, 739.99, null,
          659.25, null, 554.37, 587.33, 659.25, null, null, null,
        ],
        arpPattern: [1, 2, 3, 4, 3, 4, 2, 3],
        padType: 'sine',
        pluckType: 'triangle',
      },
      // Snow: Delicate crystal celesta (Cmaj7 -> Gmaj7/B -> Am9 -> Fmaj7)
      snow: {
        chords: [
          [130.81, 261.63, 329.63, 392.0, 493.88],
          [123.47, 246.94, 293.66, 392.0, 493.88],
          [110.0, 220.0, 261.63, 329.63, 392.0],
          [174.61, 261.63, 329.63, 440.0, 523.25],
        ],
        melody: [
          783.99, null, 659.25, null, 587.33, null, 523.25, null,
          659.25, null, 587.33, null, 493.88, null, null, null,
          523.25, null, 587.33, null, 659.25, null, 523.25, null,
          440.0, null, 493.88, null, 523.25, null, null, null,
        ],
        arpPattern: [1, 4, 3, 2, 4, 3, 2, 1],
        padType: 'sine',
        pluckType: 'sine',
      },
      // Neon: Smooth chillwave city glide (Fm9 -> Dbmaj7 -> Ebmaj7 -> Cm7) — no harsh sawtooth!
      neon: {
        chords: [
          [174.61, 261.63, 311.13, 349.23, 415.3],
          [138.59, 207.65, 261.63, 311.13, 349.23],
          [155.56, 233.08, 293.66, 349.23, 392.0],
          [130.81, 233.08, 261.63, 311.13, 392.0],
        ],
        melody: [
          523.25, null, 466.16, null, 523.25, 622.25, 523.25, null,
          415.3, null, 466.16, null, 523.25, null, null, null,
          587.33, null, 622.25, null, 523.25, null, 466.16, null,
          392.0, null, 415.3, null, 466.16, null, null, null,
        ],
        arpPattern: [1, 2, 3, 4, 3, 2, 4, 2],
        padType: 'sine',
        pluckType: 'triangle',
      },
    };

    const tick = () => {
      if (
        this.customMusicActive ||
        !this.ctx ||
        !this.musicFilter ||
        !this.musicGain ||
        this.ctx.state !== 'running' ||
        this.settings.muted ||
        !this.settings.musicEnabled
      ) {
        return;
      }
      try {
        const song = SONGS[this.currentMood];
        const stepInLoop = this.musicStep % 32; // 4 bars × 8 eighth-notes
        const bar = Math.floor(stepInLoop / 8);
        const beatInBar = stepInLoop % 8;
        const chord = song.chords[bar];
        const isZen = this.settings.soundProfile === 'zen_soft';

        // 1. Warm sustained Rhodes/Pad chord + soft sub bass at the start of every bar
        if (beatInBar === 0) {
          this.playMusicVoice(chord[0], 3.1, 0.16, 0.22, 'sine', 0);
          this.playMusicVoice(chord[1], 3.0, 0.085, 0.45, song.padType, -0.35, -3);
          this.playMusicVoice(chord[2], 3.0, 0.08, 0.5, song.padType, 0.35, 3);
          this.playMusicVoice(chord[3], 2.9, 0.072, 0.55, song.padType, -0.18, 2);
          if (!isZen) {
            this.playMusicVoice(chord[4], 2.6, 0.052, 0.6, 'sine', 0.22, -2);
          }
        }

        // 2. Soft kalimba / harp arpeggio gently dancing across the stereo field
        const arpIdx = song.arpPattern[beatInBar] ?? 1;
        const arpFreq = chord[arpIdx] * (beatInBar % 4 === 3 ? 2 : 1);
        const arpPan = Math.sin(this.musicStep * 0.65) * 0.48;
        const arpVol = beatInBar % 2 === 0 ? 0.095 : 0.068;
        this.playMusicVoice(arpFreq, 1.05, isZen ? arpVol * 0.85 : arpVol, 0.018, song.pluckType, arpPan);

        // 3. Lyrical expressive melody motif (with breathing rests)
        const melFreq = song.melody[stepInLoop];
        if (melFreq !== null) {
          this.playMusicVoice(melFreq, 1.65, 0.115, 0.035, 'sine', -arpPan * 0.5);
          // Delicate sparkle octave overtone when flying at higher speed/tier
          if (this.difficultyTier >= 3 && !isZen && beatInBar % 4 === 0) {
            this.playMusicVoice(melFreq * 2, 1.1, 0.032, 0.04, 'sine', 0.35);
          }
        }

        // 4. Subtle wind ambience breath every 2 bars when enabled
        if (this.settings.ambienceEnabled && stepInLoop % 16 === 8) {
          this.playWindAmbiencePulse();
        }

        this.musicStep = (this.musicStep + 1) % 64;
      } catch {}
    };

    // Gentle, flowing tempo (~76–98 BPM eighth-note pulse)
    const intervalMs = Math.max(305, 395 - (this.difficultyTier - 1) * 18);
    tick();
    this.musicTimer = window.setInterval(tick, intervalMs);
  }

  private playWindAmbiencePulse(): void {
    if (!this.ctx || !this.musicGain || !this.settings.ambienceEnabled) return;
    try {
      const buf = this.ensureNoiseBuffer(this.ctx);
      if (!buf) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      src.start(now);
      src.stop(now + 0.18);
      src.onended = () => {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
    } catch {}
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
    if (this.noiseBuffer) return this.noiseBuffer;
    try {
      const length = Math.floor(ctx.sampleRate * 0.18);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
      return buffer;
    } catch {
      return null;
    }
  }

  private getSfxTarget(): { ctx: AudioContext; out: AudioNode } | null {
    if (this.settings.muted || !this.settings.sfxEnabled || !this.supported) return null;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || ctx.state !== 'running') return null;
    return { ctx, out: this.sfxGain };
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    gainVal: number,
    type: OscillatorType = 'sine',
    delay = 0,
  ): void {
    const target = this.getSfxTarget();
    if (!target) return;
    try {
      const { ctx, out } = target;
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(freqEnd, t + duration);
      }
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gainVal, t + Math.min(0.015, duration * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + duration + 0.02);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
    } catch {}
  }

  public playFlap(): void {
    this.tone(240, 390, 0.1, GAME_CONFIG.AUDIO_FLAP_GAIN, 'triangle');
    const target = this.getSfxTarget();
    if (!target) return;
    try {
      const buf = this.ensureNoiseBuffer(target.ctx);
      if (!buf) return;
      const now = target.ctx.currentTime;
      const src = target.ctx.createBufferSource();
      src.buffer = buf;
      const filter = target.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1150, now);
      filter.Q.setValueAtTime(1.4, now);
      const nGain = target.ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(GAME_CONFIG.AUDIO_FLAP_GAIN * 0.45, now + 0.01);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(target.out);
      src.start(now);
      src.stop(now + 0.085);
      src.onended = () => {
        src.disconnect();
        filter.disconnect();
        nGain.disconnect();
      };
    } catch {}
  }

  public playCoin(value = 1): void {
    const base = value > 1 ? 1046.5 : 880;
    this.tone(base, base * 1.12, 0.08, 0.09, 'sine', 0);
    this.tone(base * 1.5, base * 1.5, 0.14, 0.075, 'triangle', 0.045);
    this.playCoinBeatAccent(value);
  }

  public playCoinBeatAccent(value = 1): void {
    const target = this.getSfxTarget();
    if (!target) return;
    try {
      const now = target.ctx.currentTime;
      // Punchy dynamic sub kick
      const osc = target.ctx.createOscillator();
      const gain = target.ctx.createGain();
      osc.type = 'sine';
      const startFreq = value > 1 ? 165 : 138;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.13);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(target.out);
      osc.start(now);
      osc.stop(now + 0.15);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };

      // Shimmering hi-hat / snap transient accent
      const noise = this.ensureNoiseBuffer(target.ctx);
      if (noise) {
        const nSrc = target.ctx.createBufferSource();
        nSrc.buffer = noise;
        const nFilter = target.ctx.createBiquadFilter();
        nFilter.type = 'highpass';
        nFilter.frequency.setValueAtTime(6200, now);
        const nGain = target.ctx.createGain();
        nGain.gain.setValueAtTime(0.12, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        nSrc.connect(nFilter);
        nFilter.connect(nGain);
        nGain.connect(target.out);
        nSrc.start(now);
        nSrc.stop(now + 0.07);
        nSrc.onended = () => {
          nSrc.disconnect();
          nFilter.disconnect();
          nGain.disconnect();
        };
      }
    } catch {}
  }

  public playPowerUp(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this.tone(f, f * 1.04, 0.18, 0.09, 'triangle', i * 0.05));
  }

  public playEventCollect(): void {
    const notes = [587.33, 783.99, 987.77, 1174.66];
    notes.forEach((f, i) => this.tone(f, f, 0.18, 0.085, 'sine', i * 0.045));
  }

  public playFestivalChime(): void {
    const notes = [523.25, 659.25, 783.99, 659.25, 1046.5];
    notes.forEach((f, i) => this.tone(f, f, 0.22, 0.075, 'triangle', i * 0.055));
  }

  public playBossWarning(): void {
    this.tone(220, 140, 0.28, 0.12, 'sawtooth', 0);
    this.tone(260, 160, 0.28, 0.12, 'sawtooth', 0.22);
  }

  public playLightning(): void {
    const target = this.getSfxTarget();
    if (!target) return;
    this.tone(180, 52, 0.32, 0.11, 'triangle', 0);
    try {
      const buf = this.ensureNoiseBuffer(target.ctx);
      if (!buf) return;
      const now = target.ctx.currentTime;
      const src = target.ctx.createBufferSource();
      src.buffer = buf;
      const filter = target.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(680, now);
      const gain = target.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(target.out);
      src.start(now);
      src.stop(now + 0.18);
      src.onended = () => {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
    } catch {}
  }

  public playShieldBreak(): void {
    this.tone(640, 180, 0.2, 0.12, 'sawtooth');
    this.tone(920, 320, 0.16, 0.08, 'triangle', 0.03);
  }

  public playAchievement(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => this.tone(f, f, 0.28, 0.085, 'sine', i * 0.06));
  }

  public playPurchase(): void {
    this.tone(587.33, 587.33, 0.12, 0.09, 'triangle', 0);
    this.tone(880, 880, 0.22, 0.1, 'sine', 0.06);
  }

  public playScore(score: number, isCenter = false, streak = 0): void {
    const isMilestone = score > 0 && score % 10 === 0;
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const baseFreq = isMilestone
      ? 659.25
      : isCenter
        ? pentatonic[Math.min(pentatonic.length - 2, Math.max(0, streak - 1))]
        : 523.25;
    const overtoneFreq = isMilestone ? 987.77 : isCenter ? baseFreq * 1.5 : 783.99;
    const gain = GAME_CONFIG.AUDIO_SCORE_GAIN;
    this.tone(baseFreq, baseFreq, 0.26, gain, 'sine', 0);
    this.tone(overtoneFreq, overtoneFreq, 0.34, gain * (isCenter ? 0.65 : 0.72), isCenter ? 'triangle' : 'sine', 0.055);
  }

  public playNewBest(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      this.tone(freq, freq, 0.28, GAME_CONFIG.AUDIO_SCORE_GAIN * 0.8, 'sine', i * 0.065);
    });
  }

  public playCountdownTick(final = false): void {
    this.tone(final ? 784 : 440, final ? 784 : 440, 0.085, GAME_CONFIG.AUDIO_UI_GAIN * 0.9, 'sine');
  }

  public playAbility(kind: 'dash' | 'wind_surf' | 'energy_bubble' | 'time_warp' | 'score_surge'): void {
    if (kind === 'dash') {
      this.tone(320, 740, 0.18, 0.11, 'sawtooth', 0);
      this.playWindGust('up', 0.25);
    } else if (kind === 'time_warp') {
      this.tone(620, 260, 0.34, 0.1, 'sine', 0);
    } else if (kind === 'score_surge') {
      [523.25, 659.25, 1046.5].forEach((f, i) => this.tone(f, f * 1.06, 0.18, 0.09, 'triangle', i * 0.05));
    } else if (kind === 'energy_bubble') {
      this.tone(420, 840, 0.24, 0.09, 'sine', 0);
    } else {
      this.tone(380, 620, 0.26, 0.085, 'triangle', 0);
    }
  }

  public playSecretFound(): void {
    [659.25, 783.99, 987.77, 1318.5, 1567.98].forEach((f, i) =>
      this.tone(f, f, 0.28, 0.08, 'sine', i * 0.065),
    );
  }

  public playCraft(): void {
    this.tone(440, 659.25, 0.16, 0.09, 'triangle', 0);
    this.tone(880, 1174.66, 0.22, 0.09, 'sine', 0.08);
  }

  public playLegendaryLaunch(): void {
    [293.66, 440, 587.33, 880].forEach((f, i) => this.tone(f, f, 0.32, 0.075, 'triangle', i * 0.05));
  }

  public playWindGust(direction: 'up' | 'down', pan = 0): void {
    const target = this.getSfxTarget();
    if (!target) return;
    try {
      const buf = this.ensureNoiseBuffer(target.ctx);
      if (!buf) return;
      const now = target.ctx.currentTime;
      const src = target.ctx.createBufferSource();
      src.buffer = buf;
      const filter = target.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(2.6, now);
      if (direction === 'up') {
        filter.frequency.setValueAtTime(420, now);
        filter.frequency.exponentialRampToValueAtTime(1080, now + 0.16);
      } else {
        filter.frequency.setValueAtTime(980, now);
        filter.frequency.exponentialRampToValueAtTime(340, now + 0.16);
      }
      const gain = target.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(GAME_CONFIG.AUDIO_FLAP_GAIN * 0.9, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
      src.connect(filter);
      filter.connect(gain);
      let panner: StereoPannerNode | null = null;
      if (typeof target.ctx.createStereoPanner === 'function') {
        panner = target.ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), now);
        gain.connect(panner);
        panner.connect(target.out);
      } else {
        gain.connect(target.out);
      }
      src.start(now);
      src.stop(now + 0.18);
      src.onended = () => {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
        panner?.disconnect();
      };
    } catch {}
  }

  public playCollision(): void {
    this.tone(165, 58, 0.21, GAME_CONFIG.AUDIO_COLLISION_GAIN, 'sine');
    const target = this.getSfxTarget();
    if (!target) return;
    try {
      const buf = this.ensureNoiseBuffer(target.ctx);
      if (!buf) return;
      const now = target.ctx.currentTime;
      const src = target.ctx.createBufferSource();
      src.buffer = buf;
      const filter = target.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      const nGain = target.ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(GAME_CONFIG.AUDIO_COLLISION_GAIN * 0.45, now + 0.006);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(target.out);
      src.start(now);
      src.stop(now + 0.12);
      src.onended = () => {
        src.disconnect();
        filter.disconnect();
        nGain.disconnect();
      };
    } catch {}
  }

  public playUiClick(): void {
    this.tone(620, 420, 0.055, GAME_CONFIG.AUDIO_UI_GAIN, 'sine');
  }

  public dispose(): void {
    this.stopMusicLoop();
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      this.musicGain = null;
      this.musicFilter = null;
      this.musicDelayL = null;
      this.musicDelayR = null;
      this.sfxGain = null;
      this.noiseBuffer = null;
      ctx.close().catch(() => {});
    }
  }
}
