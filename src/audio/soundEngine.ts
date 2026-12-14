class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;
  public sfxVolume = 0.8;
  public musicEnabled = true;
  public musicVolume = 0.32;

  private musicTimer: number | null = null;
  private musicMasterGain: GainNode | null = null;
  private musicStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getSfxContext(): AudioContext | null {
    if (!this.enabled || this.sfxVolume <= 0.01) return null;
    return this.ensureContext();
  }

  public setSfxConfig(enabled: boolean, volume: number): void {
    this.enabled = enabled;
    this.sfxVolume = Math.max(0, Math.min(1, volume));
  }

  public setMusicConfig(enabled: boolean, volume: number): void {
    this.musicEnabled = enabled;
    this.musicVolume = Math.max(0, Math.min(1, volume));
    if (this.musicMasterGain && this.ctx) {
      const target = enabled ? this.musicVolume * 0.14 : 0;
      this.musicMasterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
    }
    if (!enabled) {
      this.stopMusic();
    }
  }

  public ensureMusicRunning(): void {
    if (!this.musicEnabled || this.musicTimer !== null) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      // Wait for user interaction to unlock AudioContext
      return;
    }
    this.startMusicLoop(ctx);
  }

  public startMusicOnGesture(): void {
    if (!this.musicEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          if (this.musicEnabled && this.musicTimer === null) {
            this.startMusicLoop(ctx);
          }
        })
        .catch(() => {});
    } else if (this.musicTimer === null) {
      this.startMusicLoop(ctx);
    }
  }

  private startMusicLoop(ctx: AudioContext): void {
    if (this.musicTimer !== null) return;

    if (!this.musicMasterGain) {
      this.musicMasterGain = ctx.createGain();
      this.musicMasterGain.gain.setValueAtTime(
        this.musicEnabled ? this.musicVolume * 0.14 : 0,
        ctx.currentTime
      );
      this.musicMasterGain.connect(ctx.destination);
    }

    // Warm ambient Dorian progression: Dm9 -> Bbmaj7 -> Gm7 -> A7sus4
    const chords = [
      [146.83, 220.0, 261.63, 329.63],
      [116.54, 174.61, 220.0, 293.66],
      [196.0, 233.08, 293.66, 349.23],
      [110.0, 164.81, 220.0, 293.66],
    ];

    const scheduleNote = () => {
      if (!this.musicEnabled || !this.ctx || !this.musicMasterGain) return;
      const now = this.ctx.currentTime;
      const chordIdx = Math.floor(this.musicStep / 4) % chords.length;
      const noteIdx = this.musicStep % 4;
      const freq = chords[chordIdx][noteIdx];

      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();

      osc.type = noteIdx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(noteIdx === 0 ? 0.55 : 0.35, now + 0.45);
      env.gain.exponentialRampToValueAtTime(0.0008, now + 3.4);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.musicMasterGain);

      osc.start(now);
      osc.stop(now + 3.5);
      this.musicStep = (this.musicStep + 1) % 16;
    };

    scheduleNote();
    this.musicTimer = window.setInterval(scheduleNote, 1350);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playWoodTap(ctx: AudioContext, now: number, gainAmt: number, pitchHz: number): void {
    // Short filtered noise burst simulating weighted felt/wood impact
    const len = Math.floor(ctx.sampleRate * 0.035);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(pitchHz, now);
    filter.Q.setValueAtTime(2.2, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(gainAmt, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.036);
  }

  public playMove(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = this.sfxVolume;

    this.playWoodTap(ctx, now, 0.32 * vol, 1150);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.068);

    gain.gain.setValueAtTime(0.24 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playCapture(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = this.sfxVolume;

    this.playWoodTap(ctx, now, 0.45 * vol, 1650);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.095);

    gain.gain.setValueAtTime(0.22 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.105);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playCastle(): void {
    this.playMove();
    setTimeout(() => this.playMove(), 95);
  }

  public playCheck(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = this.sfxVolume;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.12);

    gain.gain.setValueAtTime(0.15 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playGameOver(win: boolean): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = this.sfxVolume;
    const freqs = win ? [440, 554.37, 659.25, 880] : [392, 349.23, 293.66];

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const start = now + idx * 0.09;
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.13 * vol, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  public playClick(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = this.sfxVolume;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    gain.gain.setValueAtTime(0.045 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
  }
}

export const soundEngine = new SoundEngine();
