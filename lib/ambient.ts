'use client';
/**
 * Background sounds and chimes, all generated with the Web Audio API (no audio files, nothing to license).
 *
 * - Several sounds can play at once, each with its own level (a mixer).
 * - One engine for the whole app, so sound carries on while you move between pages.
 * - Where the browser allows it, the mix is played through an <audio> element, so it keeps going with the
 *   screen locked and shows play/pause on the lock screen (Media Session).
 * Nothing touches `window` until a function is called, so this module is safe to import during SSR.
 */
import { createStore } from './store';

export type SoundId =
  | 'rain' | 'storm' | 'waves' | 'stream' | 'wind' | 'forest' | 'fire' | 'cafe' | 'train'
  | 'white' | 'pink' | 'brown';

export const SOUNDS: { id: SoundId; label: string; group: 'nature' | 'places' | 'noise' }[] = [
  { id: 'rain', label: 'Rain', group: 'nature' },
  { id: 'storm', label: 'Thunder', group: 'nature' },
  { id: 'waves', label: 'Waves', group: 'nature' },
  { id: 'stream', label: 'Stream', group: 'nature' },
  { id: 'wind', label: 'Wind', group: 'nature' },
  { id: 'forest', label: 'Birds', group: 'nature' },
  { id: 'fire', label: 'Fireplace', group: 'places' },
  { id: 'cafe', label: 'Café', group: 'places' },
  { id: 'train', label: 'Train', group: 'places' },
  { id: 'white', label: 'White noise', group: 'noise' },
  { id: 'pink', label: 'Pink noise', group: 'noise' },
  { id: 'brown', label: 'Brown noise', group: 'noise' },
];

export type ChimeId = 'bell' | 'kitchen' | 'bowl' | 'soft' | 'off';
export const CHIMES: { id: ChimeId; label: string }[] = [
  { id: 'bell', label: 'Desk bell' },
  { id: 'kitchen', label: 'Kitchen timer' },
  { id: 'bowl', label: 'Singing bowl' },
  { id: 'soft', label: 'Soft notes' },
  { id: 'off', label: 'Silent' },
];

export const MIXES: { id: string; label: string; levels: Partial<Record<SoundId, number>> }[] = [
  { id: 'cabin', label: 'Rainy cabin', levels: { rain: 0.7, fire: 0.5 } },
  { id: 'coast', label: 'Seaside', levels: { waves: 0.8, wind: 0.25 } },
  { id: 'woods', label: 'Morning woods', levels: { forest: 0.7, stream: 0.45 } },
  { id: 'city', label: 'City café', levels: { cafe: 0.7, rain: 0.3 } },
  { id: 'night', label: 'Night train', levels: { train: 0.7, storm: 0.3 } },
];

export type SoundState = {
  /** 0 = off, otherwise the channel level 0..1 */
  levels: Partial<Record<SoundId, number>>;
  volume: number;
  /** 'timer': plays while the focus timer runs; 'always': plays when switched on, timer or not */
  mode: 'timer' | 'always';
  /** the on/off switch for 'always' mode */
  on: boolean;
  chime: ChimeId;
  /** stopped from the lock screen or the mini player during a session: quiet until the session ends */
  hush: boolean;
};
const DEFAULT: SoundState = { levels: {}, volume: 0.6, mode: 'timer', on: false, chime: 'bell', hush: false };
export const SOUND = createStore<SoundState>('mypaperday.sound.v2', DEFAULT);
export const useSound = SOUND.use;

// carry over the one sound picked in the old single-sound version
if (typeof window !== 'undefined') {
  try {
    const old = JSON.parse(localStorage.getItem('tackday.sound.v1') || 'null') as { kind?: string; volume?: number } | null;
    if (old && !localStorage.getItem('mypaperday.sound.v2')) {
      const k = old.kind === 'brown' || old.kind === 'rain' || old.kind === 'waves' ? old.kind : null;
      SOUND.set({ ...DEFAULT, levels: k ? { [k]: 0.7 } : {}, volume: typeof old.volume === 'number' ? old.volume : 0.6 });
    }
  } catch {}
}

export const setLevel = (id: SoundId, v: number) =>
  SOUND.set(s => ({ ...s, levels: { ...s.levels, [id]: Math.max(0, Math.min(1, v)) } }));
export const toggleSound = (id: SoundId) =>
  SOUND.set(s => ({ ...s, levels: { ...s.levels, [id]: (s.levels[id] ?? 0) > 0 ? 0 : 0.6 } }));
export const loadMix = (levels: Partial<Record<SoundId, number>>) => SOUND.set(s => ({ ...s, levels: { ...levels } }));
export const clearMix = () => SOUND.set(s => ({ ...s, levels: {}, on: false }));
export const soundPlaying = (s: SoundState, timerRunning: boolean) =>
  activeSounds(s).length > 0 && !s.hush && (s.on || (s.mode === 'timer' && timerRunning));
export const activeSounds = (s: SoundState) => SOUNDS.filter(x => (s.levels[x.id] ?? 0) > 0);

/* ---------------------------------------------------------------- engine */

const FADE = 0.8;
type Channel = { out: GainNode; stop: () => void };

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let el: HTMLAudioElement | null = null;
let throughElement = false;
const channels = new Map<SoundId, Channel>();
const buffers = new Map<string, AudioBuffer>();

/** Create or resume the audio context. Must run inside a tap or key press the first time. */
export function unlockAudio() {
  if (typeof window === 'undefined') return;
  if (!ctx) {
    const AC: typeof AudioContext | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = SOUND.get().volume;
    // Prefer an <audio> element as the output: it keeps playing with the screen off and gets lock-screen controls.
    try {
      const dest = ctx.createMediaStreamDestination();
      master.connect(dest);
      el = new Audio();
      el.srcObject = dest.stream;
      el.setAttribute('playsinline', '');
      el.play().then(() => { throughElement = true; }).catch(() => { master!.disconnect(); master!.connect(ctx!.destination); el = null; });
    } catch {
      master.connect(ctx.destination);
    }
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  if (el && el.paused && throughElement) void el.play().catch(() => {});
}

export const audioReady = () => ctx !== null;

export function setMasterVolume(v: number) {
  if (ctx && master) master.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), ctx.currentTime, 0.06);
}

/** Bring the playing channels in line with `levels` (fading in, out and between levels). */
export function applyMix(levels: Partial<Record<SoundId, number>>) {
  if (!ctx || !master) return;
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  const now = ctx.currentTime;
  for (const s of SOUNDS) {
    const want = levels[s.id] ?? 0;
    const ch = channels.get(s.id);
    if (want > 0 && !ch) {
      const c = build(s.id);
      c.out.gain.setValueAtTime(0, now);
      c.out.gain.linearRampToValueAtTime(want, now + FADE);
      c.out.connect(master);
      channels.set(s.id, c);
    } else if (want > 0 && ch) {
      ch.out.gain.setTargetAtTime(want, now, 0.08);
    } else if (want === 0 && ch) {
      channels.delete(s.id);
      const g = ch.out.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(0, now + FADE);
      window.setTimeout(() => ch.stop(), FADE * 1000 + 100);
    }
  }
  if (el && throughElement) {
    if (channels.size && el.paused) void el.play().catch(() => {});
  }
}

/* ---------------------------------------------------------------- building blocks */

function noise(color: 'white' | 'pink' | 'brown', seconds = 8): AudioBuffer {
  const key = color + seconds;
  const hit = buffers.get(key);
  if (hit) return hit;
  const c = ctx!;
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (color === 'white') d[i] = w * 0.4;
      else if (color === 'pink') {
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      } else {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      }
    }
    const seam = Math.min(4096, len >> 2);
    for (let i = 0; i < seam; i++) { const t = i / seam; d[i] = d[i] * t + d[len - seam + i] * (1 - t); }
  }
  buffers.set(key, buf);
  return buf;
}

type Kit = {
  c: AudioContext;
  out: GainNode;
  loop: (color: 'white' | 'pink' | 'brown') => AudioBufferSourceNode;
  filter: (type: BiquadFilterType, freq: number, q?: number, gain?: number) => BiquadFilterNode;
  gain: (v: number) => GainNode;
  /** a source that runs as long as the channel: stopped with it */
  keep: <T extends AudioScheduledSourceNode>(n: T) => T;
  lfo: (hz: number, depth: number, target: AudioParam, type?: OscillatorType) => void;
  /** run `fn` again after a random wait, until the channel stops */
  every: (min: number, max: number, fn: (t: number) => void) => void;
  /** a short burst of filtered noise, for drops, clicks, thumps and clinks */
  burst: (o: { t: number; color?: 'white' | 'pink' | 'brown'; type?: BiquadFilterType; f: number; q?: number; peak: number; attack?: number; decay: number; pan?: number; dest?: AudioNode }) => void;
  tone: (o: { t: number; f: number; to?: number; dur: number; peak: number; type?: OscillatorType; pan?: number; dest?: AudioNode }) => void;
};

function build(id: SoundId): Channel {
  const c = ctx!;
  const out = c.createGain();
  const live: AudioScheduledSourceNode[] = [];
  const timers: number[] = [];
  let stopped = false;

  const kit: Kit = {
    c, out,
    loop(color) {
      const s = c.createBufferSource();
      s.buffer = noise(color);
      s.loop = true;
      s.start(0, Math.random() * s.buffer.duration);
      live.push(s);
      return s;
    },
    filter(type, freq, q = 0.7, gain = 0) {
      const f = c.createBiquadFilter();
      f.type = type; f.frequency.value = freq; f.Q.value = q; f.gain.value = gain;
      return f;
    },
    gain(v) { const g = c.createGain(); g.gain.value = v; return g; },
    keep(n) { live.push(n); return n; },
    lfo(hz, depth, target, type = 'sine') {
      const o = c.createOscillator(); o.type = type; o.frequency.value = hz;
      const d = c.createGain(); d.gain.value = depth;
      o.connect(d).connect(target); o.start(); live.push(o);
    },
    every(min, max, fn) {
      const tick = () => {
        if (stopped) return;
        fn(c.currentTime + 0.02);
        timers.push(window.setTimeout(tick, (min + Math.random() * (max - min)) * 1000));
      };
      timers.push(window.setTimeout(tick, Math.random() * max * 1000));
    },
    burst({ t, color = 'white', type = 'bandpass', f, q = 1, peak, attack = 0.002, decay, pan = 0, dest = out }) {
      const s = c.createBufferSource(); s.buffer = noise(color);
      const fl = kit.filter(type, f, q);
      const e = c.createGain();
      const p = c.createStereoPanner(); p.pan.value = pan;
      e.gain.setValueAtTime(0.0001, t);
      e.gain.exponentialRampToValueAtTime(peak, t + attack);
      e.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
      s.connect(fl).connect(e).connect(p).connect(dest);
      s.start(t, Math.random() * 6); s.stop(t + attack + decay + 0.05);
      s.onended = () => { s.disconnect(); fl.disconnect(); e.disconnect(); p.disconnect(); };
    },
    tone({ t, f, to, dur, peak, type = 'sine', pan = 0, dest = out }) {
      const o = c.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(f, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      const e = c.createGain();
      const p = c.createStereoPanner(); p.pan.value = pan;
      e.gain.setValueAtTime(0.0001, t);
      e.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.015, dur / 3));
      e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(e).connect(p).connect(dest);
      o.start(t); o.stop(t + dur + 0.02);
      o.onended = () => { o.disconnect(); e.disconnect(); p.disconnect(); };
    },
  };

  RECIPES[id](kit);

  return {
    out,
    stop() {
      if (stopped) return;
      stopped = true;
      timers.forEach(clearTimeout);
      for (const s of live) { try { s.stop(); } catch {} s.disconnect(); }
      out.disconnect();
    },
  };
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

const RECIPES: Record<SoundId, (k: Kit) => void> = {
  rain(k) {
    k.loop('pink').connect(k.filter('bandpass', 1600, 0.5)).connect(k.filter('highshelf', 4000, 0.7, -6)).connect(k.gain(1.1)).connect(k.out);
    const drops = k.gain(0.22); drops.connect(k.out);
    k.every(0.03, 0.25, t => k.burst({ t, f: rnd(2200, 5400), q: rnd(8, 16), peak: rnd(0.25, 1), decay: rnd(0.03, 0.08), pan: rnd(-0.8, 0.8), dest: drops }));
  },
  storm(k) {
    // heavy rain bed plus distant rolling thunder every half minute or so
    k.loop('pink').connect(k.filter('lowpass', 2400, 0.4)).connect(k.gain(0.9)).connect(k.out);
    k.every(14, 40, t => {
      const s = k.c.createBufferSource(); s.buffer = noise('brown');
      const lp = k.filter('lowpass', rnd(90, 160), 0.8);
      const e = k.c.createGain();
      const len = rnd(4, 8);
      e.gain.setValueAtTime(0.0001, t);
      e.gain.exponentialRampToValueAtTime(rnd(1.4, 2.4), t + rnd(0.3, 1.2));
      e.gain.setTargetAtTime(rnd(0.6, 1.2), t + 1.5, 0.6);
      e.gain.exponentialRampToValueAtTime(0.0001, t + len);
      s.connect(lp).connect(e).connect(k.out);
      s.start(t, Math.random() * 4); s.stop(t + len + 0.1);
      s.onended = () => { s.disconnect(); lp.disconnect(); e.disconnect(); };
    });
  },
  waves(k) {
    const lp = k.filter('lowpass', 700, 0.4);
    const swell = k.gain(0.55);
    k.lfo(0.09, 0.45, swell.gain);
    k.lfo(0.09, 450, lp.frequency);
    k.loop('pink').connect(lp).connect(swell).connect(k.gain(1.3)).connect(k.out);
  },
  stream(k) {
    k.loop('white').connect(k.filter('bandpass', 2400, 0.6)).connect(k.gain(0.35)).connect(k.out);
    const bub = k.gain(0.5); bub.connect(k.out);
    k.every(0.02, 0.09, t => k.tone({ t, f: rnd(500, 1400), to: rnd(1500, 2600), dur: rnd(0.02, 0.06), peak: rnd(0.02, 0.07), pan: rnd(-0.6, 0.6), dest: bub }));
  },
  wind(k) {
    const bp = k.filter('bandpass', 500, 1.2);
    const g = k.gain(0.7);
    k.lfo(0.05, 260, bp.frequency);
    k.lfo(0.13, 0.35, g.gain);
    k.loop('pink').connect(bp).connect(g).connect(k.gain(1.6)).connect(k.out);
  },
  forest(k) {
    // soft leaves in the wind, and birds calling from both sides
    k.loop('pink').connect(k.filter('bandpass', 900, 0.5)).connect(k.gain(0.18)).connect(k.out);
    k.every(1.2, 4.5, t => {
      const pan = rnd(-0.9, 0.9), base = rnd(2600, 4600), notes = Math.floor(rnd(2, 6)), song = Math.random() < 0.5;
      for (let i = 0; i < notes; i++) {
        const at = t + i * rnd(0.09, 0.16);
        if (song) k.tone({ t: at, f: base * rnd(0.9, 1.1), to: base * rnd(1.15, 1.4), dur: rnd(0.06, 0.12), peak: rnd(0.04, 0.1), pan });
        else k.tone({ t: at, f: base * 1.3, to: base * rnd(0.7, 0.85), dur: rnd(0.05, 0.09), peak: rnd(0.04, 0.09), pan });
      }
    });
  },
  fire(k) {
    k.loop('brown').connect(k.filter('lowpass', 500, 0.5)).connect(k.gain(0.9)).connect(k.out);
    k.every(0.02, 0.22, t => k.burst({ t, type: 'highpass', f: rnd(1800, 5000), q: 0.7, peak: rnd(0.08, 0.5), attack: 0.001, decay: rnd(0.004, 0.02), pan: rnd(-0.5, 0.5) }));
    k.every(1.5, 5, t => k.burst({ t, type: 'bandpass', f: rnd(500, 1200), q: 2, peak: rnd(0.5, 1), attack: 0.001, decay: rnd(0.03, 0.07), pan: rnd(-0.4, 0.4) }));
  },
  cafe(k) {
    // a room of voices (formant-ish bands that rise and fall at their own pace), and the odd cup and spoon
    for (const [f, rate] of [[420, 0.31], [780, 0.47], [1250, 0.23], [560, 0.61]] as const) {
      const g = k.gain(0.25);
      k.lfo(rate, 0.2, g.gain, 'triangle');
      k.loop('pink').connect(k.filter('bandpass', f, 2.2)).connect(g).connect(k.out);
    }
    k.loop('brown').connect(k.filter('lowpass', 250)).connect(k.gain(0.35)).connect(k.out);
    k.every(2, 7, t => {
      const pan = rnd(-0.8, 0.8), f = rnd(2400, 3800);
      for (const [m, p] of [[1, 0.05], [2.76, 0.025], [5.4, 0.012]]) k.tone({ t, f: f * m, dur: rnd(0.35, 0.7), peak: p, pan });
    });
  },
  train(k) {
    // Inside a carriage: a deep body rumble that sways, a faint motor hum, steel-on-steel hiss,
    // the wheels over each rail joint (da-dum … da-dum, front bogie then back), small rattles, and now and then a far horn.
    const sway = k.gain(0.9);
    k.lfo(0.18, 0.18, sway.gain);
    k.loop('brown').connect(k.filter('lowpass', 180, 0.9)).connect(k.filter('peaking', 70, 1.5, 6)).connect(sway).connect(k.gain(1.25)).connect(k.out);
    const hum = k.keep(k.c.createOscillator()); hum.type = 'sawtooth'; hum.frequency.value = 48;
    k.lfo(0.07, 1.5, hum.frequency);
    hum.connect(k.filter('lowpass', 140, 0.7)).connect(k.gain(0.035)).connect(k.out); hum.start();
    const hiss = k.gain(0.035);
    k.lfo(0.11, 0.02, hiss.gain);
    k.loop('pink').connect(k.filter('bandpass', 3200, 1.4)).connect(hiss).connect(k.out);

    // one wheel over a joint: a heavy thunk with a short metallic ring on top
    const clack = (t: number, loud: number, pan: number) => {
      k.burst({ t, color: 'brown', type: 'lowpass', f: 220, q: 1.2, peak: 1.6 * loud, attack: 0.002, decay: 0.12, pan });
      k.tone({ t, f: 95, to: 55, dur: 0.14, peak: 0.35 * loud, pan });
      k.burst({ t: t + 0.004, type: 'bandpass', f: rnd(1900, 2600), q: 9, peak: 0.12 * loud, attack: 0.001, decay: 0.05, pan });
    };
    let speed = 1;      // eases up and down a little, like a real run
    let next = 0;
    k.every(0.04, 0.04, t => {
      if (t < next) return;
      speed = Math.min(1.15, Math.max(0.85, speed + rnd(-0.02, 0.02)));
      const rail = 1.45 / speed;            // time for one rail length
      const axle = 0.11 / speed;            // two axles on a bogie
      const car = 0.62 / speed;             // front bogie to back bogie of the next car
      const j = () => rnd(-0.006, 0.006);
      clack(t + j(), rnd(0.85, 1), -0.25);
      clack(t + axle + j(), rnd(0.75, 0.9), -0.2);
      clack(t + car + j(), rnd(0.6, 0.75), 0.25);
      clack(t + car + axle + j(), rnd(0.55, 0.7), 0.3);
      next = t + rail;
    });
    // loose fittings rattling over rough track
    k.every(2.5, 7, t => {
      const n = Math.floor(rnd(3, 8));
      for (let i = 0; i < n; i++) k.burst({ t: t + i * rnd(0.03, 0.07), type: 'bandpass', f: rnd(900, 1800), q: 4, peak: rnd(0.05, 0.12), attack: 0.001, decay: 0.03, pan: rnd(-0.7, 0.7) });
    });
    // a distant two-tone horn, every minute or two
    k.every(60, 140, t => {
      for (const f of [311, 370]) {
        const o = k.c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * rnd(0.995, 1.005);
        const lp = k.filter('lowpass', 900, 0.8);
        const e = k.c.createGain();
        e.gain.setValueAtTime(0.0001, t);
        e.gain.exponentialRampToValueAtTime(0.03, t + 0.25);
        e.gain.setValueAtTime(0.03, t + 1.3);
        e.gain.exponentialRampToValueAtTime(0.0001, t + 2.1);
        o.connect(lp).connect(e).connect(k.out);
        o.start(t); o.stop(t + 2.2);
        o.onended = () => { o.disconnect(); lp.disconnect(); e.disconnect(); };
      }
    });
  },
  white(k) { k.loop('white').connect(k.filter('lowpass', 9000)).connect(k.gain(0.6)).connect(k.out); },
  pink(k) { k.loop('pink').connect(k.gain(1)).connect(k.out); },
  brown(k) { k.loop('brown').connect(k.filter('lowpass', 1000)).connect(k.gain(0.9)).connect(k.out); },
};

/* ---------------------------------------------------------------- chimes */

/** Ring the chosen end-of-session sound (or `which`, for a preview). Works even when no background sound plays. */
export function ringChime(which?: ChimeId) {
  const kind = which ?? SOUND.get().chime;
  try { navigator.vibrate?.([120, 80, 120]); } catch {}
  if (kind === 'off') return;
  unlockAudio();
  const c = ctx;
  if (!c || !master) return;
  // chimes go straight out at a fixed level, so a quiet background mix doesn't hide them
  const out = c.createGain(); out.gain.value = 0.9;
  out.connect(throughElement ? master : c.destination);
  if (throughElement) out.gain.value = 0.9 / Math.max(0.15, master.gain.value);
  const t0 = c.currentTime + 0.03;
  const partial = (t: number, f: number, peak: number, dur: number, type: OscillatorType = 'sine') => {
    const o = c.createOscillator(); o.type = type; o.frequency.value = f;
    const e = c.createGain();
    e.gain.setValueAtTime(0.0001, t);
    e.gain.exponentialRampToValueAtTime(peak, t + 0.004);
    e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(e).connect(out); o.start(t); o.stop(t + dur + 0.05);
  };
  if (kind === 'bell') {
    // a hotel desk bell, struck twice
    for (const t of [t0, t0 + 0.42]) for (const [m, p, d] of [[1, 0.22, 1.8], [2.4, 0.1, 1.2], [3.9, 0.06, 0.8], [5.6, 0.03, 0.5]]) partial(t, 1760 * m, p, d);
  } else if (kind === 'kitchen') {
    // a wind-up kitchen timer: a hammer rattling on a small bell for a second and a half
    for (let t = t0; t < t0 + 1.5; t += 0.045) for (const [m, p] of [[1, 0.09], [2.7, 0.04], [4.1, 0.02]]) partial(t, 2350 * m * rnd(0.995, 1.005), p, 0.06);
  } else if (kind === 'bowl') {
    for (const [m, p, d] of [[1, 0.2, 5], [2.71, 0.08, 3.6], [5.2, 0.03, 2.2]]) {
      partial(t0, 220 * m, p, d);
      partial(t0, 220 * m * 1.004, p * 0.7, d); // slight beating, like a real bowl
    }
  } else {
    [660, 880, 990].forEach((f, i) => partial(t0 + i * 0.22, f, 0.22, 0.55));
  }
  window.setTimeout(() => out.disconnect(), 6000);
}
