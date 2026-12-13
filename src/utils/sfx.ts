/** Zero-dependency Web Audio API procedural sound effects with reusable noise buffer & persisted mute */

const MUTE_STORAGE_KEY = 'emerald_tcg_sfx_muted';

class PackAudioEngine {
  private ctx: AudioContext | null = null;
  private sharedNoiseBuf: AudioBuffer | null = null;
  private _muted: boolean;

  constructor() {
    let saved = false;
    try {
      saved = typeof window !== 'undefined' && localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    } catch {
      saved = false;
    }
    this._muted = saved;
  }

  get muted(): boolean {
    return this._muted;
  }

  set muted(val: boolean) {
    this._muted = val;
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem(MUTE_STORAGE_KEY, val ? '1' : '0');
      }
    } catch {
      // ignore storage errors
    }
  }

  private ensure(): AudioContext | null {
    if (this._muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.sharedNoiseBuf) {
      // Pre-allocate 1 second of white noise once and reuse slices across all ticks/bursts (zero per-tick GC!)
      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.sharedNoiseBuf = buf;
    }
    return this.ctx;
  }

  private playFilteredNoise(
    ctx: AudioContext,
    dur: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number | null,
    q: number,
    peakGain: number
  ) {
    if (!this.sharedNoiseBuf) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.sharedNoiseBuf;
    const maxOffset = Math.max(0, this.sharedNoiseBuf.duration - dur - 0.02);
    const offset = Math.random() * maxOffset;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== null) {
      filter.frequency.exponentialRampToValueAtTime(freqEnd, now + dur);
    }
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now, offset, dur);
  }

  /** Crisp micro-crinkle tick played as the user drags across the foil tear line */
  playTearTick(progress: number) {
    const ctx = this.ensure();
    if (!ctx) return;
    this.playFilteredNoise(ctx, 0.045, 'bandpass', 1800 + progress * 2400, null, 2.4, 0.11);
  }

  /** Dramatic foil pop + rising shimmer burst when tear completes (>= 75%) */
  playPackBurst(isHighHit: boolean) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playFilteredNoise(ctx, 0.22, 'highpass', 1200, null, 0.9, 0.18);

    const notes = isHighHit ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [440, 554.37, 659.25];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  /** Soft air whoosh when flicking a card off the stack */
  playCardFlick() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.playFilteredNoise(ctx, 0.14, 'bandpass', 600, 1900, 1.4, 0.14);
  }

  /** Subtle crisp paper slide tick played while slowly fanning out the face-down deck */
  playFanRiffle(spread: number) {
    const ctx = this.ensure();
    if (!ctx) return;
    this.playFilteredNoise(ctx, 0.032, 'bandpass', 1200 + spread * 1600, null, 1.8, 0.075);
  }

  /** Rich chord chime when revealing AR / SR / SAR / UR / Master Ball */
  playRarityReveal(tier: 'mid' | 'high' | 'jackpot') {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord =
      tier === 'jackpot'
        ? [523.25, 659.25, 783.99, 987.77, 1046.5, 1567.98]
        : tier === 'high'
        ? [440, 554.37, 659.25, 880]
        : [392, 493.88, 587.33];

    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = tier === 'jackpot' ? 'sine' : 'triangle';
      const t = now + idx * 0.035;
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(tier === 'jackpot' ? 0.12 : 0.08, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + (tier === 'jackpot' ? 0.85 : 0.45));
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  }
}

export const packSfx = new PackAudioEngine();
