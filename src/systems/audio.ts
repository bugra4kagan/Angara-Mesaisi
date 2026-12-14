import { WeatherMood } from '../types/game';

export type MusicMode = 'off' | 'menu' | 'radio';
export type CabinMusicLevel = 'off' | 'low' | 'normal';

/**
 * Lightweight, 100% Offline Procedural Web Audio Engine for Angara Mesaisi.
 * - Zero copyrighted recordings, zero large binary assets, zero decode stutter on Android/iOS.
 * - Separate SFX & Music volume controls.
 * - Original Ankara-inspired Anatolian instrumental music (menu theme + in-car radio).
 * - Continuous smooth dual-oscillator vehicle engine (zero per-frame oscillator allocations).
 * - Braking hush, turn-indicator click, dual-chord horn, authentic radio-dispatch squelch & weather ambience.
 */
class SoundManager {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private sfxVolume = 0.7;
  private musicEnabled = true;
  private musicVolume = 0.45;

  // Music sequencer state (original procedural Anatolian instrumentals)
  private musicMode: MusicMode = 'off';
  private cabinMusicLevel: CabinMusicLevel = 'normal';
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicGain: GainNode | null = null;

  // Persistent continuous vehicle engine nodes (zero per-frame allocation!)
  private engineOscMain: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private engineActive = false;

  // Lightweight filtered noise buffer (reused for radio squelch, braking & weather ambience)
  private noiseBuffer: AudioBuffer | null = null;
  private ambientSrc: AudioBufferSourceNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientGain: GainNode | null = null;
  private currentWeather: WeatherMood = 'clear';
  private inGameEnv = false;

  // Rate limiters for subtle vehicle cues
  private lastBrakeCueMs = 0;
  private lastIndicatorMs = 0;
  private indicatorToggle = false;
  private suspended = false;

  configure(sfxEnabled: boolean, sfxVolume: number, musicEnabled = true, musicVolume = 0.45): void {
    this.sfxEnabled = sfxEnabled;
    this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
    this.musicEnabled = musicEnabled;
    this.musicVolume = Math.max(0, Math.min(1, musicVolume));
    this.syncMusicGain();
    this.syncAmbientGain();
    if (!this.sfxEnabled || this.sfxVolume <= 0.01) {
      this.silenceEngine();
    }
    this.syncMusicLoop();
  }

  getMusicEffectiveGain(): number {
    if (!this.musicEnabled || this.musicVolume <= 0.01 || this.musicMode === 'off') return 0;
    if (this.musicMode === 'menu') return this.musicVolume * 0.24;
    // In-car radio responds directly to passenger cabin requests (off / low / normal)!
    const cabinMult = this.cabinMusicLevel === 'off' ? 0 : this.cabinMusicLevel === 'low' ? 0.34 : 0.78;
    return this.musicVolume * 0.26 * cabinMult;
  }

  setMusicMode(mode: MusicMode): void {
    if (this.musicMode === mode) {
      this.syncMusicGain();
      return;
    }
    this.musicMode = mode;
    this.musicStep = 0;
    this.syncMusicGain();
    this.syncMusicLoop();
  }

  setCabinMusicState(level: CabinMusicLevel): void {
    this.cabinMusicLevel = level;
    this.syncMusicGain();
    this.syncMusicLoop();
  }

  setEnvironment(weather: WeatherMood, inGame: boolean): void {
    this.currentWeather = weather;
    this.inGameEnv = inGame;
    if (!inGame) {
      this.silenceEngine();
    }
    this.syncAmbientGain();
  }

  /** Unlocks Web Audio on iOS Safari / WKWebView / Android Chrome during the first user gesture */
  unlock(): void {
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    try {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Safe no-op if audio context is restricted
    }
    const state = ctx.state as string;
    if (state !== 'running') {
      try {
        void ctx
          .resume()
          .then(() => {
            this.syncMusicLoop();
            this.syncAmbientGain();
          })
          .catch(() => {});
      } catch {
        // ignore
      }
    } else {
      this.syncMusicLoop();
      this.syncAmbientGain();
    }
  }

  /** Suspends Web Audio cleanly on app background / phone call interruption */
  suspend(): void {
    this.suspended = true;
    this.stopMusicTimer();
    this.silenceEngine();
    if (!this.ctx) return;
    try {
      if (this.ctx.state === 'running') {
        void this.ctx.suspend();
      }
    } catch {
      // ignore
    }
  }

  /** Resumes Web Audio cleanly when returning to foreground (handles iOS WKWebView 'interrupted' state!) */
  resume(): void {
    this.suspended = false;
    if ((!this.sfxEnabled && !this.musicEnabled) || !this.ctx) return;
    try {
      if ((this.ctx.state as string) !== 'running') {
        void this.ctx
          .resume()
          .then(() => {
            this.syncMusicLoop();
            this.syncAmbientGain();
          })
          .catch(() => {});
        return;
      }
    } catch {
      // ignore
    }
    this.syncMusicLoop();
    this.syncAmbientGain();
  }

  private ensureContext(allowMusicOnly = false): AudioContext | null {
    const anyEnabled = allowMusicOnly
      ? (this.sfxEnabled && this.sfxVolume > 0.01) || (this.musicEnabled && this.musicVolume > 0.01)
      : this.sfxEnabled && this.sfxVolume > 0.01;
    if (!anyEnabled || this.suspended) return null;
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.ctx.onstatechange = () => {
          if (this.ctx && this.ctx.state === 'running' && !this.suspended) {
            this.syncMusicLoop();
            this.syncAmbientGain();
          }
        };
      }
      if ((this.ctx.state as string) !== 'running') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    // 1.5s reusable lightweight pink-ish noise buffer (~66k samples)
    const len = Math.floor(ctx.sampleRate * 1.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.14) * 1.6));
    }
    this.noiseBuffer = buf;
    return buf;
  }

  // ==================== ORIGINAL PROCEDURAL ANKARA INSTRUMENTAL MUSIC ====================
  private syncMusicGain(): void {
    if (!this.ctx || !this.musicGain) return;
    const target = this.getMusicEffectiveGain();
    try {
      this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
    } catch {
      // ignore
    }
  }

  private stopMusicTimer(): void {
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private syncMusicLoop(): void {
    if (typeof window === 'undefined') return;
    const target = this.getMusicEffectiveGain();
    if (this.suspended || target <= 0.001) {
      this.stopMusicTimer();
      this.syncMusicGain();
      return;
    }
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (!this.musicGain) {
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = target;
      this.musicGain.connect(ctx.destination);
    }
    this.syncMusicGain();
    if (this.musicTimer !== null) return;

    const stepMs = this.musicMode === 'menu' ? 270 : 195;
    this.musicTimer = window.setInterval(() => {
      this.playNextMusicStep();
    }, stepMs);
  }

  private playNextMusicStep(): void {
    if (!this.ctx || !this.musicGain || this.ctx.state !== 'running' || this.suspended) return;
    const gainLevel = this.getMusicEffectiveGain();
    if (gainLevel <= 0.001) {
      this.stopMusicTimer();
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const step = this.musicStep++;

    if (this.musicMode === 'menu') {
      // Original nostalgic Ankara twilight instrumental (Hüseyni / A-minor saz pluck + warm electric bass)
      // 16-step gentle pattern
      const melodyHz = [
        440, 0, 523.25, 493.88, 440, 0, 392, 440,
        329.63, 0, 392, 440, 493.88, 0, 440, 0,
      ];
      const bassHz = [110, 0, 0, 0, 146.83, 0, 0, 0, 130.81, 0, 0, 0, 110, 0, 164.81, 0];
      const m = melodyHz[step % 16];
      const b = bassHz[step % 16];
      if (m > 0) this.triggerSazPluck(ctx, this.musicGain, m, now, 0.24, 0.34);
      if (b > 0) this.triggerWarmBass(ctx, this.musicGain, b, now, 0.28, 0.42);
      if (step % 4 === 0) this.triggerDarbuka(ctx, this.musicGain, now, true, 0.16);
      else if (step % 4 === 2) this.triggerDarbuka(ctx, this.musicGain, now, false, 0.1);
      return;
    }

    // In-Car Original Ankara Instrumental Radio (upbeat Anatolian 2/4 groove in D Hicaz/Kürdi)
    // 32-step original cheerful instrumental riff (zero copyrighted songs!)
    const radioLead = [
      293.66, 349.23, 392.0, 440.0, 392.0, 349.23, 329.63, 293.66,
      349.23, 392.0, 440.0, 466.16, 440.0, 392.0, 349.23, 0,
      440.0, 466.16, 523.25, 440.0, 392.0, 349.23, 392.0, 440.0,
      349.23, 329.63, 293.66, 329.63, 293.66, 0, 261.63, 293.66,
    ];
    const radioBass = [
      146.83, 0, 146.83, 0, 174.61, 0, 146.83, 0,
      130.81, 0, 130.81, 0, 146.83, 0, 110.0, 0,
    ];
    const lead = radioLead[step % 32];
    const bass = radioBass[step % 16];
    if (lead > 0) this.triggerSazPluck(ctx, this.musicGain, lead, now, 0.22, 0.24);
    if (bass > 0) this.triggerWarmBass(ctx, this.musicGain, bass, now, 0.24, 0.28);

    // Classic light Anatolian rhythmic pulse: dum - tek - ka - tek
    const beat = step % 4;
    if (beat === 0) this.triggerDarbuka(ctx, this.musicGain, now, true, 0.22);
    else if (beat === 2) this.triggerDarbuka(ctx, this.musicGain, now, false, 0.16);
    else if (beat === 3) this.triggerDarbuka(ctx, this.musicGain, now, false, 0.11);
  }

  private triggerSazPluck(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    now: number,
    amp: number,
    dur: number
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 4.2, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.4), now + dur);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(filter).connect(gain).connect(dest);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private triggerWarmBass(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    now: number,
    amp: number,
    dur: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain).connect(dest);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private triggerDarbuka(
    ctx: AudioContext,
    dest: AudioNode,
    now: number,
    isDum: boolean,
    amp: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isDum ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(isDum ? 132 : 420, now);
    osc.frequency.exponentialRampToValueAtTime(isDum ? 58 : 190, now + (isDum ? 0.11 : 0.055));
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isDum ? 0.12 : 0.06));
    osc.connect(gain).connect(dest);
    osc.start(now);
    osc.stop(now + (isDum ? 0.13 : 0.07));
  }

  // ==================== LIGHTWEIGHT ENVIRONMENTAL AMBIENCE ====================
  private syncAmbientGain(): void {
    const shouldPlay =
      !this.suspended && this.inGameEnv && this.sfxEnabled && this.sfxVolume > 0.01;
    if (!shouldPlay) {
      if (this.ambientGain && this.ctx) {
        try {
          this.ambientGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.18);
        } catch {
          // ignore
        }
      }
      return;
    }
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (!this.ambientSrc) {
      try {
        const src = ctx.createBufferSource();
        src.buffer = this.getNoiseBuffer(ctx);
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 600;
        filter.Q.value = 0.7;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        src.connect(filter).connect(gain).connect(ctx.destination);
        src.start();
        this.ambientSrc = src;
        this.ambientFilter = filter;
        this.ambientGain = gain;
      } catch {
        return;
      }
    }
    if (this.ambientFilter && this.ambientGain) {
      const now = ctx.currentTime;
      if (this.currentWeather === 'rain') {
        this.ambientFilter.type = 'bandpass';
        this.ambientFilter.frequency.setTargetAtTime(1180, now, 0.3);
        this.ambientGain.gain.setTargetAtTime(0.048 * this.sfxVolume, now, 0.3);
      } else if (this.currentWeather === 'snow_heavy') {
        // Howling crisp Ankara winter blizzard wind
        this.ambientFilter.type = 'bandpass';
        this.ambientFilter.frequency.setTargetAtTime(520, now, 0.35);
        this.ambientGain.gain.setTargetAtTime(0.044 * this.sfxVolume, now, 0.35);
      } else if (this.currentWeather === 'snow_light' || this.currentWeather === 'ayaz') {
        // Crisp quiet snowfall / Ankara winter ayaz breeze
        this.ambientFilter.type = 'lowpass';
        this.ambientFilter.frequency.setTargetAtTime(380, now, 0.35);
        this.ambientGain.gain.setTargetAtTime(0.026 * this.sfxVolume, now, 0.35);
      } else if (this.currentWeather === 'fog') {
        // Soft muffled misty wind
        this.ambientFilter.type = 'lowpass';
        this.ambientFilter.frequency.setTargetAtTime(240, now, 0.35);
        this.ambientGain.gain.setTargetAtTime(0.02 * this.sfxVolume, now, 0.35);
      } else if (this.currentWeather === 'cloudy') {
        this.ambientFilter.type = 'lowpass';
        this.ambientFilter.frequency.setTargetAtTime(310, now, 0.35);
        this.ambientGain.gain.setTargetAtTime(0.015 * this.sfxVolume, now, 0.35);
      } else {
        // Subtle warm Ankara sunny city breeze
        this.ambientFilter.type = 'lowpass';
        this.ambientFilter.frequency.setTargetAtTime(280, now, 0.35);
        this.ambientGain.gain.setTargetAtTime(0.011 * this.sfxVolume, now, 0.35);
      }
    }
  }

  // ==================== CONTINUOUS SMOOTH ENGINE + VEHICLE CUES ====================
  private ensureEngineNodes(ctx: AudioContext): boolean {
    if (this.engineOscMain && this.engineGain && this.engineFilter) return true;
    try {
      const main = ctx.createOscillator();
      main.type = 'sawtooth';
      main.frequency.value = 54;

      const sub = ctx.createOscillator();
      sub.type = 'triangle';
      sub.frequency.value = 27;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 180;
      filter.Q.value = 1.4;

      const gain = ctx.createGain();
      gain.gain.value = 0;

      main.connect(filter);
      sub.connect(filter);
      filter.connect(gain).connect(ctx.destination);
      main.start();
      sub.start();

      this.engineOscMain = main;
      this.engineOscSub = sub;
      this.engineFilter = filter;
      this.engineGain = gain;
      return true;
    } catch {
      return false;
    }
  }

  silenceEngine(): void {
    this.engineActive = false;
    if (this.engineGain && this.ctx) {
      try {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      } catch {
        // ignore
      }
    }
  }

  tickEngine(speedRatio: number, nitro: boolean, braking = false, steeringAmt = 0): void {
    if (!this.sfxEnabled || this.sfxVolume <= 0.01 || this.suspended) {
      this.silenceEngine();
      return;
    }
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (!this.ensureEngineNodes(ctx)) return;

    const clamped = Math.max(0, Math.min(1.4, speedRatio));
    const now = ctx.currentTime;
    // Smooth authentic 4-cylinder sedan pitch sweep (52Hz warm idle -> 148Hz cruising -> 195Hz Nitro)
    const baseFreq = 52 + clamped * 82 + (nitro ? 34 : 0);
    const cutoff = 160 + clamped * 380 + (nitro ? 320 : 0);
    const targetGain = (0.014 + Math.min(1, clamped) * 0.032 + (nitro ? 0.018 : 0)) * this.sfxVolume;

    this.engineActive = true;
    this.engineOscMain!.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.engineOscSub!.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.06);
    this.engineFilter!.frequency.setTargetAtTime(cutoff, now, 0.08);
    this.engineGain!.gain.setTargetAtTime(targetGain, now, 0.08);

    // Subtle soft braking hush when decelerating firmly from speed
    if (braking && clamped > 0.35) {
      this.playBrake();
    }
    // Authentic soft Turkish taxi turn-indicator tick during sharp steering while moving
    if (Math.abs(steeringAmt) > 0.62 && clamped > 0.14) {
      this.tickIndicator();
    }
  }

  playBrake(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastBrakeCueMs < 650) return;
    this.lastBrakeCueMs = nowMs;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650, now);
    filter.frequency.exponentialRampToValueAtTime(750, now + 0.18);
    filter.Q.value = 3.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.055 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.21);
  }

  tickIndicator(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastIndicatorMs < 420) return;
    this.lastIndicatorMs = nowMs;
    this.indicatorToggle = !this.indicatorToggle;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.indicatorToggle ? 980 : 760, now);
    gain.gain.setValueAtTime(0.035 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  // ==================== UI & GAMEPLAY SFX ====================
  playClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.05);
    gain.gain.setValueAtTime(0.13 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playHorn(angry = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Authentic Turkish two-tone klakson horn (major-third dual diaphragm)
    const freqs = angry ? [349.23, 440.0] : [415.3, 523.25];
    const bursts = angry ? [0, 0.16, 0.34] : [0, 0.17];
    for (const offset of bursts) {
      for (const f of freqs) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now + offset);
        filter.type = 'bandpass';
        filter.frequency.value = 1150;
        filter.Q.value = 1.2;
        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.linearRampToValueAtTime(0.095 * this.sfxVolume, now + offset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.13);
        osc.connect(filter).connect(gain).connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.14);
      }
    }
  }

  playCash(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [587.33, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n, now + idx * 0.06);
      gain.gain.setValueAtTime(0.15 * this.sfxVolume, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.25);
    });
  }

  playNitro(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Turbo spool + soft whoosh
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.26);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.46);
    filter.type = 'bandpass';
    filter.frequency.value = 780;
    gain.gain.setValueAtTime(0.11 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.5);

    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.setValueAtTime(900, now);
    nf.frequency.exponentialRampToValueAtTime(2200, now + 0.35);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.075 * this.sfxVolume, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    src.connect(nf).connect(ng).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.44);
  }

  playPhonePing(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.14 * this.sfxVolume, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.2);
    });
  }

  playBump(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.13);
    gain.gain.setValueAtTime(0.2 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playRadarBeep(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [1350, 920].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.095 * this.sfxVolume, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.08);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.09);
    });
  }

  playDialogPop(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.08);
    gain.gain.setValueAtTime(0.11 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playRivalAlert(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [520, 680, 520, 740].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.1);
      gain.gain.setValueAtTime(0.1 * this.sfxVolume, now + i * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.09);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.1);
      osc.stop(now + i * 0.1 + 0.095);
    });
  }

  playRadioDispatch(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Authentic Ankara taxi stand VHF radio squelch burst + 3-tone dispatch chime
    const sqSrc = ctx.createBufferSource();
    sqSrc.buffer = this.getNoiseBuffer(ctx);
    const sqFilter = ctx.createBiquadFilter();
    sqFilter.type = 'bandpass';
    sqFilter.frequency.value = 1850;
    sqFilter.Q.value = 2.4;
    const sqGain = ctx.createGain();
    sqGain.gain.setValueAtTime(0.085 * this.sfxVolume, now);
    sqGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    sqSrc.connect(sqFilter).connect(sqGain).connect(ctx.destination);
    sqSrc.start(now);
    sqSrc.stop(now + 0.08);

    const notes = [987.77, 1318.51, 1567.98];
    notes.forEach((freq, i) => {
      const start = now + 0.06 + i * 0.08;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, start);
      filter.type = 'bandpass';
      filter.frequency.value = 1480;
      gain.gain.setValueAtTime(0.08 * this.sfxVolume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.1);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.11);
    });
  }

  getEngineActive(): boolean {
    return this.engineActive;
  }
}

export const sound = new SoundManager();
