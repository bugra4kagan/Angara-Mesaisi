import { WeatherMood } from '../types/game';

export type MusicMode = 'off' | 'menu' | 'radio' | 'radio_taxi' | 'radio_tag';
export type CabinMusicLevel = 'off' | 'low' | 'normal';

export interface AudioConfigInput {
  sfxEnabled: boolean;
  sfxVolume: number;
  musicEnabled?: boolean;
  musicVolume?: number;
  engineVolume?: number;
  ambienceVolume?: number;
}

/**
 * 100% Offline Procedural Ankara Acoustic Audio Engine for Angara Mesaisi.
 * - Zero copyrighted recordings, zero external audio downloads, zero APK bloat.
 * - Karplus-Strong physically modeled plucked Bağlama (double-course Anatolian string timbre).
 * - Acoustic Darbuka (Düm / Tek / Ka membrane & slap) + Ankara Kaşık (wooden spoons).
 * - 3 distinct original multi-phrase compositions:
 *     1) Main Menu ('menu'): energetic original Ankara instrumental (bağlama + darbuka + kaşık)
 *     2) Taxi Radio ('radio_taxi'): rotating traditional Ankara 4/4 & 9/8 Aksak bağlama tracks
 *     3) TAG Radio ('radio_tag'): modern Anatolian lounge groove (warm electric piano + sub-bass + modern bağlama)
 * - 4 separate persistent volume controls: Music, Engine, Ambience, and SFX.
 * - Smooth fade-in/out on mode switches and app backgrounding (Android WebView & iOS WKWebView safe).
 */
class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  private sfxEnabled = true;
  private sfxVolume = 0.7;
  private musicEnabled = true;
  private musicVolume = 0.45;
  private engineVolume = 0.5;
  private ambienceVolume = 0.45;

  // Music scheduler state (lookahead scheduling for rock-steady groove)
  private musicMode: MusicMode = 'off';
  private cabinMusicLevel: CabinMusicLevel = 'normal';
  private musicTimer: number | null = null;
  private musicStep = 0;
  private nextNoteTime = 0;
  private taxiTrackIndex = 0;
  private musicGain: GainNode | null = null;
  private musicBodyFilter: BiquadFilterNode | null = null;

  // Cached Karplus-Strong plucked Bağlama buffers by rounded frequency (tiny memory, zero GC!)
  private baglamaBufferCache = new Map<number, AudioBuffer>();

  // Persistent warm engine nodes (filtered dual-triangle purr — zero harsh sawtooth buzz!)
  private engineOscMain: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private engineActive = false;

  // Filtered pink noise buffer (reused for ambience, darbuka skin slap, braking & VHF squelch)
  private noiseBuffer: AudioBuffer | null = null;
  private ambientSrc: AudioBufferSourceNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientGain: GainNode | null = null;
  private currentWeather: WeatherMood = 'clear';
  private inGameEnv = false;

  private lastBrakeCueMs = 0;
  private suspended = false;

  configure(
    sfxEnabledOrCfg: boolean | AudioConfigInput,
    sfxVolume = 0.7,
    musicEnabled = true,
    musicVolume = 0.45,
    engineVolume = 0.5,
    ambienceVolume = 0.45
  ): void {
    if (typeof sfxEnabledOrCfg === 'object') {
      this.sfxEnabled = sfxEnabledOrCfg.sfxEnabled;
      this.sfxVolume = this.clamp01(sfxEnabledOrCfg.sfxVolume);
      this.musicEnabled = sfxEnabledOrCfg.musicEnabled ?? true;
      this.musicVolume = this.clamp01(sfxEnabledOrCfg.musicVolume ?? 0.45);
      this.engineVolume = this.clamp01(sfxEnabledOrCfg.engineVolume ?? 0.5);
      this.ambienceVolume = this.clamp01(sfxEnabledOrCfg.ambienceVolume ?? 0.45);
    } else {
      this.sfxEnabled = sfxEnabledOrCfg;
      this.sfxVolume = this.clamp01(sfxVolume);
      this.musicEnabled = musicEnabled;
      this.musicVolume = this.clamp01(musicVolume);
      this.engineVolume = this.clamp01(engineVolume);
      this.ambienceVolume = this.clamp01(ambienceVolume);
    }
    this.syncMusicGain();
    this.syncAmbientGain();
    if (!this.sfxEnabled || this.engineVolume <= 0.01) {
      this.silenceEngine();
    }
    this.syncMusicLoop();
  }

  private clamp01(v: number): number {
    return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.5;
  }

  getVolumes(): { music: number; engine: number; ambience: number; sfx: number } {
    return {
      music: this.musicEnabled ? this.musicVolume : 0,
      engine: this.sfxEnabled ? this.engineVolume : 0,
      ambience: this.sfxEnabled ? this.ambienceVolume : 0,
      sfx: this.sfxEnabled ? this.sfxVolume : 0,
    };
  }

  getMusicMode(): MusicMode {
    return this.musicMode;
  }

  getMusicEffectiveGain(): number {
    if (!this.musicEnabled || this.musicVolume <= 0.01 || this.musicMode === 'off') return 0;
    if (this.musicMode === 'menu') return this.musicVolume * 0.34;
    const cabinMult = this.cabinMusicLevel === 'off' ? 0 : this.cabinMusicLevel === 'low' ? 0.32 : 0.78;
    return this.musicVolume * 0.3 * cabinMult;
  }

  setMusicMode(mode: MusicMode): void {
    const normalized: MusicMode = mode === 'radio' ? 'radio_taxi' : mode;
    if (this.musicMode === normalized) {
      this.syncMusicGain();
      return;
    }
    this.musicMode = normalized;
    this.musicStep = 0;
    if (this.ctx) {
      this.nextNoteTime = this.ctx.currentTime + 0.08;
    }
    // Smooth crossfade envelope on track/mode change (no abrupt clicks!)
    if (this.ctx && this.musicGain) {
      const now = this.ctx.currentTime;
      try {
        this.musicGain.gain.cancelScheduledValues(now);
        this.musicGain.gain.setTargetAtTime(0.001, now, 0.06);
        this.musicGain.gain.setTargetAtTime(this.getMusicEffectiveGain(), now + 0.14, 0.16);
      } catch {
        // ignore
      }
    }
    this.stopMusicTimer();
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
      // safe no-op
    }
    if ((ctx.state as string) !== 'running') {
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

  suspend(): void {
    this.suspended = true;
    this.stopMusicTimer();
    this.silenceEngine();
    if (!this.ctx) return;
    try {
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
      if (this.ctx.state === 'running') {
        const ctxRef = this.ctx;
        window.setTimeout(() => {
          if (this.suspended && ctxRef.state === 'running') {
            void ctxRef.suspend().catch(() => {});
          }
        }, 120);
      }
    } catch {
      // ignore
    }
  }

  resume(): void {
    this.suspended = false;
    if ((!this.sfxEnabled && !this.musicEnabled) || !this.ctx) return;
    try {
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.08);
      }
      if ((this.ctx.state as string) !== 'running') {
        void this.ctx
          .resume()
          .then(() => {
            if (this.ctx) this.nextNoteTime = this.ctx.currentTime + 0.06;
            this.syncMusicLoop();
            this.syncAmbientGain();
          })
          .catch(() => {});
        return;
      }
    } catch {
      // ignore
    }
    if (this.ctx) this.nextNoteTime = this.ctx.currentTime + 0.06;
    this.syncMusicLoop();
    this.syncAmbientGain();
  }

  private ensureContext(allowAny = false): AudioContext | null {
    const anyEnabled = allowAny
      ? (this.sfxEnabled && (this.sfxVolume > 0.01 || this.engineVolume > 0.01 || this.ambienceVolume > 0.01)) ||
        (this.musicEnabled && this.musicVolume > 0.01)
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
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 1.0;
        this.masterGain.connect(this.ctx.destination);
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

  private getDest(ctx: AudioContext): AudioNode {
    if (!this.masterGain) {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = 1.0;
      this.masterGain.connect(ctx.destination);
    }
    return this.masterGain;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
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
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.14) * 1.55));
    }
    this.noiseBuffer = buf;
    return buf;
  }

  // ==================== KARPLUS-STRONG ACOUSTIC BAĞLAMA SYNTHESIS ====================
  private getBaglamaBuffer(ctx: AudioContext, freq: number): AudioBuffer {
    const key = Math.round(freq * 10);
    const cached = this.baglamaBufferCache.get(key);
    if (cached && cached.sampleRate === ctx.sampleRate) return cached;

    const sr = ctx.sampleRate;
    const dur = 0.72;
    const totalSamples = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, totalSamples, sr);
    const out = buf.getChannelData(0);

    // Double-course Turkish Bağlama string (primary + slightly detuned unison string for warm acoustic chorus!)
    const synthCourse = (f: number, gain: number, damp: number) => {
      const period = Math.max(8, Math.round(sr / f));
      const ring = new Float32Array(period);
      // Warm plectrum (tezene) pluck burst smoothed with 1-pole lowpass so ZERO harsh metallic click
      let prevInit = 0;
      for (let i = 0; i < period; i++) {
        const raw = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / period);
        prevInit = 0.55 * prevInit + 0.45 * raw;
        ring[i] = prevInit;
      }
      let idx = 0;
      let prev = ring[period - 1];
      for (let i = 0; i < totalSamples; i++) {
        const cur = ring[idx];
        const next = damp * 0.5 * (cur + prev);
        ring[idx] = next;
        prev = cur;
        idx = (idx + 1) % period;
        // Smooth natural decay envelope
        const env = i < 48 ? i / 48 : 1 - (i / totalSamples) * 0.25;
        out[i] += cur * gain * env;
      }
    };

    synthCourse(freq, 0.58, 0.992);
    synthCourse(freq * 1.0032, 0.34, 0.99);

    // Prevent cache growth beyond ~48 notes
    if (this.baglamaBufferCache.size > 48) {
      this.baglamaBufferCache.clear();
    }
    this.baglamaBufferCache.set(key, buf);
    return buf;
  }

  private triggerBaglama(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    when: number,
    amp: number,
    dur = 0.42
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getBaglamaBuffer(ctx, freq);
    const g = ctx.createGain();
    g.gain.setValueAtTime(amp, when);
    g.gain.setTargetAtTime(0.0008, when + Math.max(0.06, dur * 0.65), Math.max(0.05, dur * 0.28));
    src.connect(g).connect(dest);
    src.start(when);
    src.stop(when + dur + 0.22);
  }

  private triggerWarmBass(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    when: number,
    amp: number,
    dur: number
  ): void {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, when);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(freq * 2.6, when);
    g.gain.setValueAtTime(0.0008, when);
    g.gain.linearRampToValueAtTime(amp, when + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0008, when + dur);
    osc.connect(lp).connect(g).connect(dest);
    osc.start(when);
    osc.stop(when + dur + 0.03);
  }

  private triggerElectricPadChord(
    ctx: AudioContext,
    dest: AudioNode,
    freqs: number[],
    when: number,
    amp: number,
    dur: number
  ): void {
    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqs[i], when);
      g.gain.setValueAtTime(0.0008, when);
      g.gain.linearRampToValueAtTime(amp / freqs.length, when + 0.055);
      g.gain.exponentialRampToValueAtTime(0.0008, when + dur);
      osc.connect(g).connect(dest);
      osc.start(when);
      osc.stop(when + dur + 0.04);
    }
  }

  private triggerAcousticDarbuka(
    ctx: AudioContext,
    dest: AudioNode,
    when: number,
    stroke: 'dum' | 'tek' | 'ka',
    amp: number
  ): void {
    if (stroke === 'dum') {
      // Deep warm goblet-drum membrane thump
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, when);
      osc.frequency.exponentialRampToValueAtTime(56, when + 0.13);
      g.gain.setValueAtTime(0.001, when);
      g.gain.linearRampToValueAtTime(amp, when + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, when + 0.16);
      osc.connect(g).connect(dest);
      osc.start(when);
      osc.stop(when + 0.18);
      return;
    }
    // Crisp organic skin slap (filtered noise burst — ZERO harsh triangle laser chirp!)
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(stroke === 'tek' ? 2150 : 2850, when);
    bp.Q.value = stroke === 'tek' ? 2.6 : 3.2;
    const g = ctx.createGain();
    const dur = stroke === 'tek' ? 0.042 : 0.026;
    g.gain.setValueAtTime(amp, when);
    g.gain.exponentialRampToValueAtTime(0.0008, when + dur);
    src.connect(bp).connect(g).connect(dest);
    src.start(when, Math.random() * 0.4, dur + 0.01);
  }

  private triggerAnkaraKasik(ctx: AudioContext, dest: AudioNode, when: number, amp: number): void {
    // Authentic Ankara wooden spoons ("kaşık") resonant double-wood click!
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1620, when);
    bp.Q.value = 5.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(amp, when);
    g.gain.exponentialRampToValueAtTime(0.0008, when + 0.024);
    src.connect(bp).connect(g).connect(dest);
    src.start(when, 0.15, 0.03);
  }

  // ==================== ORIGINAL ANKARA INSTRUMENTAL SEQUENCER ====================
  private syncMusicGain(): void {
    if (!this.ctx || !this.musicGain) return;
    const target = this.getMusicEffectiveGain();
    try {
      this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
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
      this.musicGain.gain.value = 0.001;
      // Warm woody master music tone filter so nothing ever sounds piercing on phone speakers!
      this.musicBodyFilter = ctx.createBiquadFilter();
      this.musicBodyFilter.type = 'lowpass';
      this.musicBodyFilter.frequency.value = 4600;
      this.musicGain.connect(this.musicBodyFilter).connect(this.getDest(ctx));
    }
    this.syncMusicGain();
    if (this.musicTimer !== null) return;

    this.nextNoteTime = ctx.currentTime + 0.05;
    this.musicTimer = window.setInterval(() => {
      this.scheduleMusicAhead();
    }, 45);
  }

  private getStepDurationSec(): number {
    if (this.musicMode === 'menu') return 0.145; // Energetic ~103-110 BPM 16th/8th Ankara groove
    if (this.musicMode === 'radio_tag') return 0.155; // Smooth ~97 BPM modern Anatolian groove
    // Taxi radio rotates between lively 4/4 Ankara Oyun Havası and classic 9/8 Aksak!
    return this.taxiTrackIndex % 2 === 0 ? 0.142 : 0.165;
  }

  private scheduleMusicAhead(): void {
    if (!this.ctx || !this.musicGain || this.ctx.state !== 'running' || this.suspended) return;
    if (this.getMusicEffectiveGain() <= 0.001) {
      this.stopMusicTimer();
      return;
    }
    const now = this.ctx.currentTime;
    if (this.nextNoteTime < now - 0.25) {
      this.nextNoteTime = now + 0.04;
    }
    const stepDur = this.getStepDurationSec();
    while (this.nextNoteTime < now + 0.18) {
      this.playMusicStepAt(this.musicStep, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.musicStep++;
    }
  }

  private playMusicStepAt(step: number, when: number, stepDur: number): void {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const dest = this.musicGain;

    // 1) MAIN MENU: "Başkent Akşamı" — 64-step original energetic Ankara bağlama + darbuka + kaşık!
    if (this.musicMode === 'menu') {
      const s = step % 64;
      // Original A-Hüseyni / Kürdi 4-phrase composition (A, A', B, C)
      const lead: number[] = [
        // Phrase A (energetic call)
        440, 0, 493.88, 523.25, 493.88, 0, 440, 392,
        440, 0, 392, 329.63, 392, 0, 440, 0,
        // Phrase A' (rising answer)
        440, 0, 523.25, 587.33, 523.25, 0, 493.88, 440,
        392, 0, 440, 493.88, 440, 0, 0, 0,
        // Phrase B (bright high Anatolian bridge)
        587.33, 0, 659.25, 587.33, 523.25, 0, 493.88, 523.25,
        440, 0, 493.88, 523.25, 493.88, 0, 440, 392,
        // Phrase C (joyful Ankara resolution)
        329.63, 392, 440, 0, 493.88, 440, 392, 329.63,
        392, 0, 440, 0, 440, 0, 0, 0,
      ];
      const bassBar = [110, 146.83, 130.81, 110, 146.83, 130.81, 164.81, 110];
      const m = lead[s];
      if (m > 0) this.triggerBaglama(ctx, dest, m, when, 0.34, stepDur * 2.5);
      if (s % 8 === 0) {
        const b = bassBar[Math.floor(s / 8) % bassBar.length];
        this.triggerWarmBass(ctx, dest, b, when, 0.24, stepDur * 4.5);
      } else if (s % 8 === 4) {
        const b = bassBar[Math.floor(s / 8) % bassBar.length] * 1.5;
        this.triggerWarmBass(ctx, dest, b, when, 0.14, stepDur * 2.4);
      }
      // Authentic energetic Ankara 4/4 Oyun Havası darbuka + kaşık rhythm (8-step bar)
      const b8 = s % 8;
      if (b8 === 0 || b8 === 3) this.triggerAcousticDarbuka(ctx, dest, when, 'dum', b8 === 0 ? 0.3 : 0.2);
      else if (b8 === 2 || b8 === 6) this.triggerAcousticDarbuka(ctx, dest, when, 'tek', 0.16);
      else if (b8 === 5 || b8 === 7) this.triggerAcousticDarbuka(ctx, dest, when, 'ka', 0.1);
      if (b8 === 2 || b8 === 4 || b8 === 6) this.triggerAnkaraKasik(ctx, dest, when, 0.085);
      return;
    }

    // 2) TAG RADIO: "Angara Modern Lounge" — 64-step warm modern Anatolian instrumental groove
    if (this.musicMode === 'radio_tag') {
      const s = step % 64;
      const chords: number[][] = [
        [220, 261.63, 329.63, 392],       // Am7
        [174.61, 220, 261.63, 329.63],    // Fmaj7
        [196, 246.94, 293.66, 392],       // G6
        [164.81, 196, 246.94, 293.66],    // Em7
      ];
      if (s % 16 === 0) {
        const ch = chords[Math.floor(s / 16) % chords.length];
        this.triggerElectricPadChord(ctx, dest, ch, when, 0.22, stepDur * 14);
        this.triggerWarmBass(ctx, dest, ch[0] * 0.5, when, 0.26, stepDur * 6);
      } else if (s % 16 === 6 || s % 16 === 10) {
        const ch = chords[Math.floor(s / 16) % chords.length];
        this.triggerWarmBass(ctx, dest, ch[0] * 0.5, when, 0.18, stepDur * 3.2);
      }
      // Subtle modern Anatolian plucked bağlama/oud motif with breathing space
      const motif: number[] = [
        0, 0, 440, 0, 523.25, 0, 493.88, 0, 392, 0, 0, 0, 440, 0, 0, 0,
        0, 0, 523.25, 0, 587.33, 0, 523.25, 0, 440, 0, 392, 0, 0, 0, 0, 0,
        0, 0, 493.88, 0, 587.33, 0, 659.25, 0, 587.33, 0, 493.88, 0, 440, 0, 0, 0,
        0, 0, 392, 0, 440, 0, 329.63, 0, 392, 0, 0, 0, 0, 0, 0, 0,
      ];
      const n = motif[s];
      if (n > 0) this.triggerBaglama(ctx, dest, n, when, 0.24, stepDur * 3.4);
      const b8 = s % 8;
      if (b8 === 0 || b8 === 5) this.triggerAcousticDarbuka(ctx, dest, when, 'dum', 0.22);
      else if (b8 === 4) this.triggerAcousticDarbuka(ctx, dest, when, 'tek', 0.11);
      else if (b8 === 2 || b8 === 6) this.triggerAcousticDarbuka(ctx, dest, when, 'ka', 0.06);
      return;
    }

    // 3) TAXI RADIO: Rotating Traditional Ankara Bağlama Instrumentals (Track A: 4/4 Oyun Havası, Track B: 9/8 Aksak)
    if (step > 0 && step % 128 === 0) {
      this.taxiTrackIndex = (this.taxiTrackIndex + 1) % 2;
    }

    if (this.taxiTrackIndex === 0) {
      // Track A: Original D-Kürdi Ankara 4/4 Bağlama Groove (64 steps with 4 distinct phrases)
      const s = step % 64;
      const lead: number[] = [
        293.66, 0, 349.23, 392, 440, 0, 392, 349.23,
        329.63, 0, 349.23, 329.63, 293.66, 0, 0, 0,
        392, 0, 440, 466.16, 440, 0, 392, 349.23,
        392, 0, 349.23, 329.63, 293.66, 0, 0, 0,
        440, 0, 466.16, 523.25, 466.16, 0, 440, 392,
        349.23, 0, 392, 440, 392, 0, 349.23, 0,
        329.63, 349.23, 392, 0, 349.23, 329.63, 293.66, 261.63,
        293.66, 0, 293.66, 0, 0, 0, 0, 0,
      ];
      const m = lead[s];
      if (m > 0) this.triggerBaglama(ctx, dest, m, when, 0.32, stepDur * 2.4);
      if (s % 8 === 0) {
        const b = s < 32 ? 146.83 : s < 48 ? 174.61 : 146.83;
        this.triggerWarmBass(ctx, dest, b, when, 0.22, stepDur * 4.2);
      }
      const b8 = s % 8;
      if (b8 === 0 || b8 === 3) this.triggerAcousticDarbuka(ctx, dest, when, 'dum', 0.26);
      else if (b8 === 2 || b8 === 6) this.triggerAcousticDarbuka(ctx, dest, when, 'tek', 0.14);
      else if (b8 === 5) this.triggerAcousticDarbuka(ctx, dest, when, 'ka', 0.08);
      if (b8 === 4 || b8 === 6) this.triggerAnkaraKasik(ctx, dest, when, 0.075);
    } else {
      // Track B: Original 9/8 Anatolian Aksak (2+2+2+3 rhythm, 36-step melodic cycle)
      const s = step % 36;
      const b9 = s % 9;
      const lead9: number[] = [
        329.63, 0, 392, 0, 440, 0, 493.88, 440, 392,
        440, 0, 392, 0, 349.23, 0, 329.63, 0, 0,
        493.88, 0, 523.25, 0, 493.88, 0, 440, 392, 440,
        392, 0, 349.23, 0, 329.63, 0, 329.63, 0, 0,
      ];
      const m = lead9[s];
      if (m > 0) this.triggerBaglama(ctx, dest, m, when, 0.3, stepDur * 2.3);
      if (b9 === 0) this.triggerWarmBass(ctx, dest, 164.81, when, 0.2, stepDur * 3.8);
      // Classic 9/8 Aksak: Düm(0) - Tek(2) - Düm(4) - Tek(6) - Ka(8)
      if (b9 === 0 || b9 === 4) this.triggerAcousticDarbuka(ctx, dest, when, 'dum', 0.25);
      else if (b9 === 2 || b9 === 6) this.triggerAcousticDarbuka(ctx, dest, when, 'tek', 0.14);
      else if (b9 === 8) this.triggerAcousticDarbuka(ctx, dest, when, 'ka', 0.09);
    }
  }

  // ==================== BALANCED TRAFFIC & WEATHER AMBIENCE ====================
  private syncAmbientGain(): void {
    const shouldPlay =
      !this.suspended && this.inGameEnv && this.sfxEnabled && this.ambienceVolume > 0.01;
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
        filter.type = 'lowpass';
        filter.frequency.value = 340;
        filter.Q.value = 0.6;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        src.connect(filter).connect(gain).connect(this.getDest(ctx));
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
      const vol = this.ambienceVolume;
      if (this.currentWeather === 'rain') {
        this.ambientFilter.type = 'bandpass';
        this.ambientFilter.frequency.setTargetAtTime(1050, now, 0.35);
        this.ambientGain.gain.setTargetAtTime(0.042 * vol, now, 0.35);
      } else if (this.currentWeather === 'snow_heavy') {
        this.ambientFilter.type = 'bandpass';
        this.ambientFilter.frequency.setTargetAtTime(460, now, 0.35);
        this.ambientGain.gain.setTargetAtTime(0.036 * vol, now, 0.35);
      } else if (this.currentWeather === 'snow_light' || this.currentWeather === 'ayaz') {
        this.ambientFilter.type = 'lowpass';
        this.ambientFilter.frequency.setTargetAtTime(340, now, 0.35);
        this.ambientGain.gain.setTargetAtTime(0.022 * vol, now, 0.35);
      } else if (this.currentWeather === 'fog') {
        this.ambientFilter.type = 'lowpass';
        this.ambientFilter.frequency.setTargetAtTime(220, now, 0.35);
        this.ambientGain.gain.setTargetAtTime(0.018 * vol, now, 0.35);
      } else {
        // Soft distant Ankara boulevard traffic hum
        this.ambientFilter.type = 'lowpass';
        this.ambientFilter.frequency.setTargetAtTime(250, now, 0.35);
        this.ambientGain.gain.setTargetAtTime(0.013 * vol, now, 0.35);
      }
    }
  }

  // ==================== WARM FILTERED ENGINE PURR (ZERO HARSH SAWTOOTH BUZZ) ====================
  private ensureEngineNodes(ctx: AudioContext): boolean {
    if (this.engineOscMain && this.engineGain && this.engineFilter) return true;
    try {
      const main = ctx.createOscillator();
      main.type = 'triangle';
      main.frequency.value = 50;

      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.value = 25;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 140;
      filter.Q.value = 0.9;

      const gain = ctx.createGain();
      gain.gain.value = 0;

      main.connect(filter);
      sub.connect(filter);
      filter.connect(gain).connect(this.getDest(ctx));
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
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.09);
      } catch {
        // ignore
      }
    }
  }

  tickEngine(speedRatio: number, nitro: boolean, braking = false, _steeringAmt = 0): void {
    if (!this.sfxEnabled || this.engineVolume <= 0.01 || this.suspended) {
      this.silenceEngine();
      return;
    }
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (!this.ensureEngineNodes(ctx)) return;

    const clamped = Math.max(0, Math.min(1.4, speedRatio));
    const now = ctx.currentTime;
    const baseFreq = 46 + clamped * 68 + (nitro ? 28 : 0);
    const cutoff = 125 + clamped * 230 + (nitro ? 180 : 0);
    // Very quiet warm idle hum; rises smoothly with speed
    const targetGain = (0.008 + Math.min(1, clamped) * 0.032 + (nitro ? 0.016 : 0)) * this.engineVolume;

    this.engineActive = true;
    this.engineOscMain!.frequency.setTargetAtTime(baseFreq, now, 0.07);
    this.engineOscSub!.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.07);
    this.engineFilter!.frequency.setTargetAtTime(cutoff, now, 0.09);
    this.engineGain!.gain.setTargetAtTime(targetGain, now, 0.09);

    if (braking && clamped > 0.35) {
      this.playBrake();
    }
  }

  playBrake(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastBrakeCueMs < 750) return;
    this.lastBrakeCueMs = nowMs;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1150, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.18);
    filter.Q.value = 2.0;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.038 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    src.connect(filter).connect(gain).connect(this.getDest(ctx));
    src.start(now);
    src.stop(now + 0.2);
  }

  // ==================== POLISHED NON-HARSH UI & GAMEPLAY SFX ====================
  playClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);
    gain.gain.setValueAtTime(0.095 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain).connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.055);
  }

  playHorn(angry = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = angry ? [349.23, 440.0] : [415.3, 523.25];
    const bursts = angry ? [0, 0.16, 0.34] : [0, 0.17];
    for (const offset of bursts) {
      for (const f of freqs) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + offset);
        filter.type = 'bandpass';
        filter.frequency.value = 980;
        filter.Q.value = 1.1;
        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.linearRampToValueAtTime(0.09 * this.sfxVolume, now + offset + 0.016);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.13);
        osc.connect(filter).connect(gain).connect(this.getDest(ctx));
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
      gain.gain.setValueAtTime(0.12 * this.sfxVolume, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.22);
      osc.connect(gain).connect(this.getDest(ctx));
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.24);
    });
  }

  playNitro(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.25);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.44);
    filter.type = 'lowpass';
    filter.frequency.value = 680;
    gain.gain.setValueAtTime(0.095 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(filter).connect(gain).connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.46);

    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.setValueAtTime(780, now);
    nf.frequency.exponentialRampToValueAtTime(1650, now + 0.32);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.06 * this.sfxVolume, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    src.connect(nf).connect(ng).connect(this.getDest(ctx));
    src.start(now);
    src.stop(now + 0.4);
  }

  playPhonePing(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.11 * this.sfxVolume, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.18);
      osc.connect(gain).connect(this.getDest(ctx));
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
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.13);
    gain.gain.setValueAtTime(0.18 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain).connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playRadarBeep(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 660].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.08 * this.sfxVolume, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.09);
      osc.connect(gain).connect(this.getDest(ctx));
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.1);
    });
  }

  playDialogPop(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.075);
    gain.gain.setValueAtTime(0.085 * this.sfxVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain).connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playRivalAlert(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 554.37, 440].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.085 * this.sfxVolume, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.1);
      osc.connect(gain).connect(this.getDest(ctx));
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.11);
    });
  }

  playRadioDispatch(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sqSrc = ctx.createBufferSource();
    sqSrc.buffer = this.getNoiseBuffer(ctx);
    const sqFilter = ctx.createBiquadFilter();
    sqFilter.type = 'bandpass';
    sqFilter.frequency.value = 1550;
    sqFilter.Q.value = 2.0;
    const sqGain = ctx.createGain();
    sqGain.gain.setValueAtTime(0.055 * this.sfxVolume, now);
    sqGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    sqSrc.connect(sqFilter).connect(sqGain).connect(this.getDest(ctx));
    sqSrc.start(now);
    sqSrc.stop(now + 0.07);

    const notes = [659.25, 880.0, 1046.5];
    notes.forEach((freq, i) => {
      const start = now + 0.055 + i * 0.08;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.075 * this.sfxVolume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.11);
      osc.connect(gain).connect(this.getDest(ctx));
      osc.start(start);
      osc.stop(start + 0.12);
    });
  }

  getEngineActive(): boolean {
    return this.engineActive;
  }
}

export const sound = new SoundManager();
