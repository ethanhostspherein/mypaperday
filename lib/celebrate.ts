/**
 * celebrate(): MyPaperDay's small paper moments, callable from anywhere on the client.
 *
 *   import { celebrate } from '@/lib/celebrate';
 *
 *   celebrate('day-done');                          // everything on today's plan is ticked off
 *   celebrate('streak', { n: 7, label: 'Walk' });   // a streak reached a milestone (7, 30, 100)
 *   celebrate('confetti', { at: buttonEl });        // just the burst of paper confetti
 *
 *   isMilestone(n)   true for 7, 30 and 100
 *
 * Options (all optional):
 *   at     where it bursts from: an Element, a DOMRect or { x, y } in viewport px. Default: the focused
 *          control if it is on screen (the tick you just pressed), else the middle of the screen.
 *   n      the streak length, for 'streak'
 *   label  what the streak is for ('Walk'), shown on the paper slip
 *
 * What you see: 'day-done' presses a red ink "DAY DONE" stamp onto the page with a little confetti;
 * 'streak' bursts paper confetti and slides up a small paper slip ("7 days in a row · Walk").
 * Everything is fast (confetti ~1s, stamp ~1.6s on screen), pointer-transparent, and removed after.
 * The words are also read out through a polite live region.
 *
 * Reduce Motion: no flying confetti and no press; the stamp or slip just fades in and out.
 * The same kind is ignored if it fired less than 1.5s ago, so two callers can't double up.
 * The Header already watches today's plan and habit streaks (components/Delight.tsx), so cards
 * don't need to call this for those two moments; call it for your own milestones.
 */

export type CelebrateKind = 'day-done' | 'streak' | 'confetti';
type Point = { x: number; y: number };
export type CelebrateOptions = { at?: Element | DOMRect | Point | null; n?: number; label?: string };

export const isMilestone = (n: number) => n === 7 || n === 30 || n === 100;

const PAPER = ['#fbe3b5', '#f6d3cf', '#d3e3f1', '#cfe8d9', '#f7d2b0', '#fffdf8', '#e9a23b'];
const last: Partial<Record<CelebrateKind, number>> = {};

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const night = () => document.documentElement.dataset.scheme === 'night';

function origin(at: CelebrateOptions['at']): Point {
  const vw = innerWidth, vh = innerHeight;
  let r: DOMRect | null = null;
  if (at instanceof Element) r = at.getBoundingClientRect();
  else if (at && 'width' in at) r = at as DOMRect;
  else if (at) return at as Point;
  else {
    const f = document.activeElement;
    if (f && f !== document.body && f instanceof HTMLElement) {
      const b = f.getBoundingClientRect();
      if (b.width && b.bottom > 0 && b.top < vh) r = b;
    }
  }
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: vw / 2, y: vh * 0.42 };
}

function layer(): HTMLDivElement {
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:fixed;inset:0;z-index:90;pointer-events:none;overflow:hidden;contain:strict';
  document.body.appendChild(el);
  return el;
}

let live: HTMLDivElement | null = null;
function say(text: string) {
  if (!live) {
    live = document.createElement('div');
    live.setAttribute('role', 'status');
    live.setAttribute('aria-live', 'polite');
    live.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
    document.body.appendChild(live);
  }
  live.textContent = '';
  setTimeout(() => { if (live) live.textContent = text; }, 50);
}

/** A burst of torn paper bits and hole-punch dots: up and out on an ease-out, then drifting down. */
function confetti(at: Point, count = 26) {
  const box = layer();
  let left = count;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    const dot = i % 5 === 0;
    const w = dot ? 6 : 5 + Math.random() * 4, h = dot ? 6 : 8 + Math.random() * 6;
    p.style.cssText = `position:absolute;left:${at.x - w / 2}px;top:${at.y - h / 2}px;width:${w}px;height:${h}px;`
      + `background:${PAPER[i % PAPER.length]};border-radius:${dot ? '50%' : '1px'};box-shadow:0 1px 1px #0003`;
    box.appendChild(p);
    const a = (-90 + (Math.random() - 0.5) * 150) * (Math.PI / 180);
    const d = 60 + Math.random() * 90;
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d;
    const spin = (Math.random() - 0.5) * 720;
    const anim = p.animate([
      { transform: 'translate(0,0) rotate(0deg) scale(.6)', opacity: 1 },
      { transform: `translate(${dx}px,${dy}px) rotate(${spin * 0.6}deg) scale(1)`, opacity: 1, offset: 0.38 },
      { transform: `translate(${dx * 1.25}px,${dy + 120 + Math.random() * 60}px) rotate(${spin}deg) scale(1)`, opacity: 0 },
    ], { duration: 900 + Math.random() * 300, easing: 'cubic-bezier(.16,1,.3,1)' });
    anim.onfinish = () => { p.remove(); if (--left === 0) box.remove(); };
  }
  setTimeout(() => box.remove(), 1600); // in case a finish never fires (tab hidden)
}

/** The rubber stamp: double ring, words round the edge, a tick in the middle, slightly rough ink. */
function stampSvg(top: string, bottom: string, ink: string) {
  return `<svg width="168" height="168" viewBox="-50 -50 100 100" style="overflow:visible">
  <defs>
    <filter id="cel-ink" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="5" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -5 3.5" result="holes"/>
      <feComposite in="SourceGraphic" in2="holes" operator="in" result="s"/>
      <feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="2" seed="3" result="w"/>
      <feDisplacementMap in="s" in2="w" scale="2" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <path id="cel-arc" d="M-33 0a33 33 0 1 1 66 0"/><path id="cel-arcb" d="M-35 0a35 35 0 1 0 70 0"/>
  </defs>
  <circle data-spread r="47" fill="${ink}" opacity="0" style="filter:blur(3px)"/>
  <g filter="url(#cel-ink)" fill="none" stroke="${ink}" opacity=".9">
    <circle r="45" stroke-width="3.2"/><circle r="40" stroke-width="1.2"/>
    <text fill="${ink}" stroke="none" font-family="var(--font-figtree), system-ui, sans-serif" font-weight="800" font-size="11" letter-spacing="2"><textPath href="#cel-arc" startOffset="50%" text-anchor="middle">${top}</textPath></text>
    <text fill="${ink}" stroke="none" font-family="var(--font-figtree), system-ui, sans-serif" font-weight="700" font-size="7" letter-spacing="1.6"><textPath href="#cel-arcb" startOffset="50%" text-anchor="middle" dominant-baseline="hanging">${bottom}</textPath></text>
    <path d="M-14 1l9 9 20-21" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;
}

function dayDone(at: Point, still: boolean) {
  const box = layer();
  const ink = night() ? '#ff9ccb' : '#b3261e';
  const date = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' }).toUpperCase();
  const wrap = document.createElement('div');
  const x = Math.min(Math.max(at.x, 100), innerWidth - 100), y = Math.min(Math.max(at.y - 40, 100), innerHeight - 100);
  wrap.style.cssText = `position:absolute;left:${x - 84}px;top:${y - 84}px;width:168px;height:168px;rotate:-9deg;`
    + (night() ? 'filter:drop-shadow(0 0 10px #ff9ccb66)' : 'mix-blend-mode:multiply');
  wrap.innerHTML = stampSvg('DAY DONE', `★ ${date} ★`, ink);
  box.appendChild(wrap);
  const hold = 1500;
  if (still) {
    wrap.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.82 }, { opacity: 0 }], { duration: hold + 400 }).onfinish = () => box.remove();
    return;
  }
  // down onto the paper (300ms ease-out), the ink bleeds a little, it sits, then lifts away
  wrap.animate([
    { opacity: 0, scale: 1.5 },
    { opacity: 1, scale: 1, offset: 0.16 },
    { opacity: 1, scale: 1, offset: 0.84 },
    { opacity: 0, scale: 1 },
  ], { duration: hold + 400, easing: 'cubic-bezier(.2,0,0,1)' }).onfinish = () => box.remove();
  wrap.querySelector('[data-spread]')?.animate(
    [{ opacity: 0.3, scale: 0.8 }, { opacity: 0, scale: 1.15 }],
    { duration: 600, delay: 280, easing: 'cubic-bezier(.16,1,.3,1)' },
  );
  setTimeout(() => confetti({ x, y }, 18), 260);
}

function streakSlip(at: Point, n: number | undefined, label: string | undefined, still: boolean) {
  const box = layer();
  const slip = document.createElement('div');
  const words = n ? `${n} days in a row` : 'Streak';
  slip.style.cssText = 'position:absolute;left:50%;bottom:84px;translate:-50% 0;rotate:-1.2deg;padding:10px 18px;'
    + 'background:#fffdf8 var(--paper-fibres);color:#2a241d;font:600 15px/1.3 var(--font-figtree),system-ui,sans-serif;'
    + 'border-radius:2px;box-shadow:0 1px 1px #0002,0 12px 24px -10px #0007;white-space:nowrap;max-width:calc(100vw - 32px);overflow:hidden;text-overflow:ellipsis';
  // a hand-inked tick, the same stroke as the diary's
  slip.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" style="display:inline-block;vertical-align:-4px;margin-right:8px;overflow:visible"><path d="M4.5 12.5c1.8 1.2 3.3 3.2 4.4 6.2C11.6 11.8 15.6 7 21 3.5" fill="none" stroke="#b3261e" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  slip.append(label ? `${words} · ${label}` : words);
  box.appendChild(slip);
  const frames = still
    ? [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }]
    : [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none', offset: 0.1 }, { opacity: 1, transform: 'none', offset: 0.88 }, { opacity: 0, transform: 'translateY(8px)' }];
  slip.animate(frames, { duration: 2400, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = () => box.remove();
  if (!still) confetti(at, n && n >= 30 ? 36 : 26);
}

export function celebrate(kind: CelebrateKind, opts: CelebrateOptions = {}): void {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !document.body) return;
  const now = performance.now();
  if (now - (last[kind] ?? -1e9) < 1500) return;
  last[kind] = now;
  const still = reduced();
  const at = origin(opts.at);
  if (typeof Element.prototype.animate !== 'function') return;
  if (kind === 'day-done') { dayDone(at, still); say('Day done. Everything on today’s plan is ticked off.'); }
  else if (kind === 'streak') { streakSlip(at, opts.n, opts.label, still); say(`${opts.n ? `${opts.n} days in a row` : 'Streak'}${opts.label ? ` for ${opts.label}` : ''}.`); }
  else if (!still) confetti(at);
}
