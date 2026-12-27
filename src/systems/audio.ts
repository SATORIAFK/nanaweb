/**
 * Gentle procedural Web Audio soundscape & Foley.
 * Strictly initializes and plays ONLY after the first explicit user tap or click.
 * All Web Audio operations are safely guarded so blocked or unsupported audio
 * contexts can never interrupt UI buttons or gameplay.
 *
 * NOTE: This is a lightweight synthesized PLACEHOLDER soundtrack; it can be
 * replaced later with recorded guzheng / piano / ambient meadow audio files.
 */
class GentleAudioSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private melodyTimer: number | null = null;
  private isUnlocked = false;
  private isMuted = false;
  private musicVolume = 0.75;
  private sfxVolume = 0.8;
  private meadowActive = false;
  private listeners = new Set<(muted: boolean) => void>();

  // D major pentatonic across gentle middle/high octaves
  private readonly pentatonic = [
    293.66, // D4
    329.63, // E4
    369.99, // F#4
    440.0,  // A4
    493.88, // B4
    587.33, // D5
    659.25, // E5
    739.99, // F#5
    880.0,  // A5
  ];

  private readonly phrase = [0, 3, 4, 5, 3, 2, 1, 3, 5, 6, 5, 3, 2, 0];
  private phraseIndex = 0;

  subscribe(listener: (muted: boolean) => void): () => void {
    this.listeners.add(listener);
    listener(this.isMuted);
    return () => this.listeners.delete(listener);
  }

  getMuted(): boolean {
    return this.isMuted;
  }

  unlock(): void {
    try {
      if (this.isUnlocked && this.ctx) {
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => {});
        }
        return;
      }

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const masterGain = ctx.createGain();
      masterGain.gain.value = this.isMuted ? 0 : 0.9;
      masterGain.connect(ctx.destination);

      const musicGain = ctx.createGain();
      musicGain.gain.value = this.musicVolume;
      musicGain.connect(masterGain);

      const sfxGain = ctx.createGain();
      sfxGain.gain.value = this.sfxVolume;
      sfxGain.connect(masterGain);

      const ambientGain = ctx.createGain();
      ambientGain.gain.value = 0.0001;
      ambientGain.connect(musicGain);

      this.ctx = ctx;
      this.masterGain = masterGain;
      this.musicGain = musicGain;
      this.sfxGain = sfxGain;
      this.ambientGain = ambientGain;
      this.isUnlocked = true;

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      this.startWindBed();

      if (this.meadowActive) {
        this.startMeadowMusic();
      }
    } catch {
      // Gracefully keep audio disabled without breaking any UI interaction
    }
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    try {
      if (this.musicGain && this.ctx && this.ctx.state !== 'closed') {
        const now = this.ctx.currentTime;
        this.musicGain.gain.cancelScheduledValues(now);
        this.musicGain.gain.setTargetAtTime(this.musicVolume, now, 0.04);
      }
    } catch {
      // Ignore Web Audio scheduling issues
    }
  }

  setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    try {
      if (this.sfxGain && this.ctx && this.ctx.state !== 'closed') {
        const now = this.ctx.currentTime;
        this.sfxGain.gain.cancelScheduledValues(now);
        this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.04);
      }
    } catch {
      // Ignore Web Audio scheduling issues
    }
  }

  applySettings(settings: { musicVolume: number; sfxVolume: number; muted: boolean }): void {
    this.setMusicVolume(settings.musicVolume);
    this.setSfxVolume(settings.sfxVolume);
    this.setMuted(settings.muted);
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted;
    try {
      if (this.masterGain && this.ctx && this.ctx.state !== 'closed') {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.9, now, 0.08);
      }
    } catch {
      // Ignore Web Audio scheduling issues
    }
    this.listeners.forEach((fn) => fn(this.isMuted));
  }

  toggleMute(): boolean {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  enterMeadow(): void {
    this.meadowActive = true;
    if (this.isUnlocked) {
      this.startMeadowMusic();
    }
  }

  /**
   * Gently resolves the soundtrack for the Secret Garden finale with a warm,
   * hushed D-major cadence while softly easing the wind bed.
   */
  playFinaleResolution(): void {
    try {
      if (!this.isUnlocked || !this.ctx || this.ctx.state === 'closed' || this.isMuted) {
        return;
      }
      if (this.melodyTimer !== null) {
        window.clearTimeout(this.melodyTimer);
        this.melodyTimer = null;
      }
      const now = this.ctx.currentTime;
      if (this.ambientGain) {
        this.ambientGain.gain.cancelScheduledValues(now);
        this.ambientGain.gain.setTargetAtTime(0.055, now, 2.2);
      }

      const notes: Array<[number, number, number, number]> = [
        [329.63, 0.055, 3.4, 0.0],
        [440.0, 0.06, 3.8, 0.55],
        [587.33, 0.065, 4.4, 1.15],
        [739.99, 0.055, 4.8, 1.8],
        [293.66, 0.075, 6.2, 2.55],
        [440.0, 0.05, 5.8, 2.75],
        [587.33, 0.05, 5.8, 2.95],
      ];
      for (const [freq, gain, dur, delay] of notes) {
        this.playPluckNote(freq, gain, dur, delay, 'music');
      }

      this.melodyTimer = window.setTimeout(() => {
        if (this.meadowActive && this.ctx && this.ctx.state !== 'closed') {
          this.phraseIndex = 0;
          this.startMeadowMusic();
        }
      }, 9500);
    } catch {
      // Ignore Web Audio failures
    }
  }

  private startWindBed(): void {
    try {
      if (!this.ctx || !this.ambientGain || this.ctx.state === 'closed') return;
      const bufferSize = this.ctx.sampleRate * 3;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.015 * white) / 1.015;
        lastOut = data[i];
        data[i] *= 0.6;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 380;

      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.09;
      lfoGain.gain.value = 140;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      noise.connect(filter);
      filter.connect(this.ambientGain);
      noise.start();
      lfo.start();
    } catch {
      // Ignore Web Audio failures
    }
  }

  private startMeadowMusic(): void {
    try {
      if (!this.ctx || !this.ambientGain || this.ctx.state === 'closed') return;
      const now = this.ctx.currentTime;
      this.ambientGain.gain.cancelScheduledValues(now);
      this.ambientGain.gain.setTargetAtTime(0.11, now, 1.4);

      if (this.melodyTimer !== null) return;
      const scheduleNext = () => {
        if (!this.ctx || !this.masterGain || this.ctx.state === 'closed') return;
        if (!this.isMuted && this.ctx.state === 'running') {
          const noteIdx = this.phrase[this.phraseIndex % this.phrase.length];
          this.phraseIndex++;
          const freq = this.pentatonic[noteIdx];
          this.playPluckNote(freq, 0.065, 2.8, 0, 'music');

          if (this.phraseIndex % 4 === 0) {
            window.setTimeout(() => {
              this.playPluckNote(
                this.pentatonic[Math.min(noteIdx + 2, this.pentatonic.length - 1)],
                0.04,
                2.6,
                0,
                'music'
              );
            }, 420);
          }
        }
        const pause = 1650 + Math.random() * 1400;
        this.melodyTimer = window.setTimeout(scheduleNext, pause);
      };
      this.melodyTimer = window.setTimeout(scheduleNext, 900);
    } catch {
      // Ignore Web Audio failures
    }
  }

  private playPluckNote(
    freq: number,
    peakGain: number,
    duration: number,
    delay = 0,
    bus: 'music' | 'sfx' = 'sfx'
  ): void {
    try {
      const targetGain = bus === 'music' ? this.musicGain : this.sfxGain;
      if (!this.ctx || !targetGain || this.ctx.state === 'closed') return;
      const now = this.ctx.currentTime + delay;

      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const overGain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 2, now);
      overGain.gain.setValueAtTime(0.16, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peakGain, now + 0.035);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(env);
      overtone.connect(overGain);
      overGain.connect(env);
      env.connect(targetGain);

      osc.start(now);
      overtone.start(now);
      osc.stop(now + duration + 0.05);
      overtone.stop(now + duration + 0.05);
    } catch {
      // Ignore Web Audio failures
    }
  }

  playSfx(
    kind: 'paper' | 'doorway' | 'step' | 'chime' | 'rose' | 'fox' | 'sit'
  ): void {
    try {
      if (
        !this.isUnlocked ||
        !this.ctx ||
        !this.masterGain ||
        this.ctx.state === 'closed' ||
        this.isMuted
      ) {
        return;
      }
      const now = this.ctx.currentTime;

      const sfxBus = this.sfxGain ?? this.masterGain;

      switch (kind) {
        case 'paper': {
          const len = Math.floor(this.ctx.sampleRate * 0.22);
          const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const d = buf.getChannelData(0);
          for (let i = 0; i < len; i++) {
            const env = Math.sin((i / len) * Math.PI);
            d[i] = (Math.random() * 2 - 1) * env * 0.16;
          }
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.value = 1800;
          filter.Q.value = 1.2;
          src.connect(filter);
          filter.connect(sfxBus);
          src.start(now);
          this.playPluckNote(587.33, 0.08, 1.8, 0.08);
          this.playPluckNote(739.99, 0.06, 2.0, 0.2);
          break;
        }
        case 'doorway': {
          [293.66, 440, 587.33, 739.99, 880].forEach((f, i) => {
            this.playPluckNote(f, 0.075, 2.9, i * 0.11);
          });
          break;
        }
        case 'step': {
          const len = Math.floor(this.ctx.sampleRate * 0.065);
          const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const d = buf.getChannelData(0);
          for (let i = 0; i < len; i++) {
            d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI) * 0.055;
          }
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 520 + Math.random() * 140;
          src.connect(filter);
          filter.connect(sfxBus);
          src.start(now);
          break;
        }
        case 'chime': {
          this.playPluckNote(659.25, 0.085, 1.6, 0);
          this.playPluckNote(880.0, 0.065, 1.9, 0.09);
          break;
        }
        case 'rose': {
          [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
            this.playPluckNote(f, 0.07, 2.4, i * 0.12);
          });
          break;
        }
        case 'fox': {
          const osc = this.ctx.createOscillator();
          const env = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(520, now);
          osc.frequency.exponentialRampToValueAtTime(860, now + 0.09);
          osc.frequency.exponentialRampToValueAtTime(690, now + 0.18);
          env.gain.setValueAtTime(0.0001, now);
          env.gain.linearRampToValueAtTime(0.075, now + 0.025);
          env.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
          osc.connect(env);
          env.connect(sfxBus);
          osc.start(now);
          osc.stop(now + 0.24);
          this.playPluckNote(987.77, 0.045, 1.2, 0.1);
          break;
        }
        case 'sit': {
          this.playPluckNote(440.0, 0.055, 1.6, 0);
          this.playPluckNote(329.63, 0.045, 2.0, 0.12);
          break;
        }
      }
    } catch {
      // Ignore Web Audio failures
    }
  }

  dispose(): void {
    if (this.melodyTimer !== null) {
      window.clearTimeout(this.melodyTimer);
      this.melodyTimer = null;
    }
    try {
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close().catch(() => {});
      }
    } catch {
      // Ignore close error
    }
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.ambientGain = null;
    this.isUnlocked = false;
    this.meadowActive = false;
  }
}

export const audioSystem = new GentleAudioSystem();
