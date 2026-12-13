/**
 * Generated background sounds for the focus timer (Web Audio API, no audio files).
 * Nothing touches `window` until a method is called, so this module is safe to import during SSR.
 */

export type SoundKind = 'off' | 'rain' | 'brown' | 'waves';
export const SOUNDS: { id: SoundKind; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'rain', label: 'Rain' },
  { id: 'brown', label: 'Brown' },
  { id: 'waves', label: 'Waves' },
];

export type SoundPrefs = { kind: SoundKind; volume: number };
export const SOUND_KEY = 'tackday.sound.v1';
const DEFAULT_PREFS: SoundPrefs = { kind: 'off', volume: 0.5 };

export function loadSoundPrefs(): SoundPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = JSON.parse(localStorage.getItem(SOUND_KEY) || 'null') as Partial<SoundPrefs> | null;
    if (!raw) return DEFAULT_PREFS;
    const kind = SOUNDS.some(s => s.id === raw.kind) ? (raw.kind as SoundKind) : DEFAULT_PREFS.kind;
    const volume = typeof raw.volume === 'number' && isFinite(raw.volume) ? Math.min(1, Math.max(0, raw.volume)) : DEFAULT_PREFS.volume;
    return { kind, volume };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveSoundPrefs(p: SoundPrefs) {
  try { localStorage.setItem(SOUND_KEY, JSON.stringify(p)); } catch {}
}

const FADE = 0.6; // seconds

type Voice = { kind: Exclude<SoundKind, 'off'>; out: GainNode; stop: () => void };

/** Fills a looping buffer with white, pink or brown noise. */
function noiseBuffer(ctx: AudioContext, color: 'white' | 'pink' | 'brown', seconds = 6): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (color === 'white') d[i] = w * 0.5;
    else if (color === 'pink') {
      // Paul Kellet's refined pink filter
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    } else {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    }
  }
  // Cross-fade the loop seam so it doesn't click.
  const seam = Math.min(2048, len >> 2);
  for (let i = 0; i < seam; i++) {
    const t = i / seam;
    d[i] = d[i] * t + d[len - seam + i] * (1 - t);
  }
  return buf;
}

export class Ambient {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private voice: Voice | null = null;
  private volume = 0.5;
  private buffers = new Map<string, AudioBuffer>();

  /** True once the AudioContext exists (created inside a user gesture). */
  get unlocked() { return this.ctx !== null; }

  /** Create (or resume) the AudioContext. Call from a user gesture handler. */
  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC: typeof AudioContext | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
  }

  setVolume(v: number) {
    this.volume = Math.min(1, Math.max(0, v));
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
  }

  /** Fade to the given sound ('off' fades out). A no-op until unlock() has run. */
  play(kind: SoundKind) {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    if (this.voice?.kind === kind) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    if (this.voice) this.fadeOut(this.voice);
    this.voice = null;
    if (kind === 'off') return;
    const v = this.build(kind);
    const now = ctx.currentTime;
    v.out.gain.setValueAtTime(0, now);
    v.out.gain.linearRampToValueAtTime(1, now + FADE);
    v.out.connect(this.master);
    this.voice = v;
  }

  stop() { this.play('off'); }

  dispose() {
    if (this.voice) this.voice.stop();
    this.voice = null;
    const ctx = this.ctx;
    this.ctx = null;
    this.master = null;
    this.buffers.clear();
    if (ctx) void ctx.close().catch(() => {});
  }

  private fadeOut(v: Voice) {
    const ctx = this.ctx!;
    const g = v.out.gain, now = ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + FADE);
    window.setTimeout(() => v.stop(), FADE * 1000 + 80);
  }

  private buffer(color: 'white' | 'pink' | 'brown') {
    let b = this.buffers.get(color);
    if (!b) { b = noiseBuffer(this.ctx!, color); this.buffers.set(color, b); }
    return b;
  }

  private loop(color: 'white' | 'pink' | 'brown') {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.buffer(color);
    src.loop = true;
    // start at a random point so repeated plays don't sound identical
    src.start(0, Math.random() * src.buffer.duration);
    return src;
  }

  private build(kind: Exclude<SoundKind, 'off'>): Voice {
    const ctx = this.ctx!;
    const out = ctx.createGain();
    const sources: AudioScheduledSourceNode[] = [];
    const nodes: AudioNode[] = [out];
    let timer = 0;
    let stopped = false;

    if (kind === 'brown') {
      const src = this.loop('brown');
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 1000;
      const g = ctx.createGain(); g.gain.value = 0.9;
      src.connect(lp).connect(g).connect(out);
      sources.push(src); nodes.push(lp, g);
    } else if (kind === 'rain') {
      const src = this.loop('pink');
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 1600; bp.Q.value = 0.5;
      const hs = ctx.createBiquadFilter();
      hs.type = 'highshelf'; hs.frequency.value = 4000; hs.gain.value = -6;
      const g = ctx.createGain(); g.gain.value = 1.1;
      src.connect(bp).connect(hs).connect(g).connect(out);
      sources.push(src); nodes.push(bp, hs, g);

      // Occasional soft droplets: very short filtered noise blips.
      const drops = ctx.createGain(); drops.gain.value = 0.22; drops.connect(out); nodes.push(drops);
      const drip = () => {
        if (stopped || !this.ctx) return;
        const t = ctx.currentTime + 0.01;
        const s = ctx.createBufferSource();
        s.buffer = this.buffer('white');
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass'; f.frequency.value = 2200 + Math.random() * 3200; f.Q.value = 8 + Math.random() * 8;
        const e = ctx.createGain();
        const peak = 0.25 + Math.random() * 0.75;
        e.gain.setValueAtTime(0, t);
        e.gain.linearRampToValueAtTime(peak, t + 0.003);
        e.gain.exponentialRampToValueAtTime(0.001, t + 0.04 + Math.random() * 0.05);
        s.connect(f).connect(e).connect(drops);
        s.start(t, Math.random() * 5);
        s.stop(t + 0.12);
        s.onended = () => { s.disconnect(); f.disconnect(); e.disconnect(); };
        timer = window.setTimeout(drip, 60 + Math.random() * 380);
      };
      drip();
    } else {
      // Waves: noise through a lowpass, swelled by a slow ~0.1 Hz LFO on both level and brightness.
      const src = this.loop('pink');
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 0.4;
      const swell = ctx.createGain(); swell.gain.value = 0.55;
      const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.1;
      const depth = ctx.createGain(); depth.gain.value = 0.45;
      const sweep = ctx.createGain(); sweep.gain.value = 450;
      lfo.connect(depth).connect(swell.gain);
      lfo.connect(sweep).connect(lp.frequency);
      lfo.start();
      const g = ctx.createGain(); g.gain.value = 1.3;
      src.connect(lp).connect(swell).connect(g).connect(out);
      sources.push(src, lfo); nodes.push(lp, swell, depth, sweep, g);
    }

    return {
      kind,
      out,
      stop: () => {
        if (stopped) return;
        stopped = true;
        window.clearTimeout(timer);
        for (const s of sources) { try { s.stop(); } catch {} s.disconnect(); }
        for (const n of nodes) n.disconnect();
      },
    };
  }
}
