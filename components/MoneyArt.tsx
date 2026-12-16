'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { cx } from './ui';
import { useT } from '@/lib/i18n';
import type { BudgetState } from '@/lib/money';

/*
 * The money objects, drawn as the real things: a kraft-paper cash envelope with notes peeking out,
 * a tear-off bill slip with a rubber PAID stamp, and a glass jar that fills with coins.
 * They are paper and glass in every theme (light, dark, night): their colours are their own.
 */

/** ink colours for the stamp and the words, by how the month is going */
export const INK: Record<BudgetState, string> = { none: '#2c4a78', ok: '#2c4a78', near: '#a85a00', over: '#b3261e' };

/* ------------------------------------------------------------------ banknotes */

/** Indian notes: ₹500 stone grey, ₹200 bright yellow, ₹100 lavender, ₹50 fluorescent blue */
const NOTES = [
  { face: '500', paper: '#c9c6b4', dark: '#6f6c5a', light: '#e4e2d4' },
  { face: '200', paper: '#efc75e', dark: '#9a7420', light: '#f8e3a6' },
  { face: '100', paper: '#bfb2dc', dark: '#64568c', light: '#dfd7f0' },
  { face: '500', paper: '#c4c3ae', dark: '#6b6a55', light: '#e2e1d2' },
];
const NOTE_SPOTS = [
  { x: 32, rot: -4 }, { x: 44, rot: 3 }, { x: 36, rot: -1 }, { x: 40, rot: 5 },
];

function Banknote({ n, uidp }: { n: (typeof NOTES)[number]; uidp: string }) {
  return (
    <g>
      <rect width="240" height="118" rx="3" fill={n.paper} stroke={n.dark} strokeOpacity=".35" />
      <rect width="240" height="118" rx="3" fill={`url(#${uidp}-sheen)`} />
      <rect x="7" y="7" width="226" height="104" rx="2" fill="none" stroke={n.dark} strokeOpacity=".45" strokeDasharray="1 2" />
      {/* fine guilloche lines */}
      {[0, 1, 2, 3].map(i => (
        <path key={i} d={`M12 ${28 + i * 7} q 20 -6 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0`} fill="none" stroke={n.dark} strokeOpacity=".16" strokeWidth=".8" />
      ))}
      {/* watermark window and the portrait medallion */}
      <ellipse cx="190" cy="56" rx="24" ry="28" fill={n.light} stroke={n.dark} strokeOpacity=".3" />
      <circle cx="120" cy="58" r="22" fill="none" stroke={n.dark} strokeOpacity=".35" strokeWidth="1.2" />
      <circle cx="120" cy="58" r="15" fill={n.dark} fillOpacity=".14" />
      {/* security thread */}
      <line x1="152" y1="0" x2="152" y2="118" stroke="#3d5a5a" strokeOpacity=".45" strokeWidth="2.2" strokeDasharray="7 4" />
      <text x="16" y="26" fontSize="19" fontWeight="800" fill={n.dark} fillOpacity=".85" fontFamily="Georgia, serif">₹{n.face}</text>
      <text x="200" y="106" fontSize="15" fontWeight="800" fill={n.dark} fillOpacity=".75" fontFamily="Georgia, serif" textAnchor="middle">{n.face}</text>
    </g>
  );
}

/* ------------------------------------------------------------------ the cash envelope */

/**
 * A kraft-paper cash envelope, flap open, with banknotes standing in it. The more of the budget is left,
 * the more notes there are and the higher they stand. `children` is written on the front (the stamp and the amount).
 */
export function CashEnvelope({ fill, state, children, label }: { fill: number; state: BudgetState; children?: React.ReactNode; label: string }) {
  const uidp = useId().replace(/:/g, '');
  const f = Math.max(0, Math.min(1, fill));
  const count = state === 'over' ? 0 : state === 'none' ? 3 : Math.ceil(f * 4);
  return (
    <div role="img" aria-label={label} className="envelope relative mx-auto aspect-[320/214] w-full max-w-[380px] select-none">
      <svg viewBox="0 0 320 214" className="absolute inset-0 size-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id={`${uidp}-back`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a8783f" /><stop offset="1" stopColor="#8c6232" /></linearGradient>
          <linearGradient id={`${uidp}-flap`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#b88a51" /><stop offset="1" stopColor="#cfa46b" /></linearGradient>
          <linearGradient id={`${uidp}-front`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dcb87f" /><stop offset="1" stopColor="#cda266" /></linearGradient>
          <linearGradient id={`${uidp}-bottom`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e3c08a" /><stop offset="1" stopColor="#d3a96d" /></linearGradient>
          <linearGradient id={`${uidp}-sheen`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".35" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".08" /></linearGradient>
          <filter id={`${uidp}-fibre`} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency=".9 .35" numOctaves="2" seed="4" />
            <feColorMatrix values="0 0 0 0 .35  0 0 0 0 .22  0 0 0 0 .08  0 0 0 .16 0" />
            <feComposite in2="SourceGraphic" operator="in" />
          </filter>
          <filter id={`${uidp}-soft`}><feGaussianBlur stdDeviation="5" /></filter>
          <clipPath id={`${uidp}-pocket`}><rect x="0" y="-80" width="320" height="282" /></clipPath>
        </defs>
        {/* the shadow it casts on the desk */}
        <ellipse cx="160" cy="206" rx="150" ry="9" fill="#000" opacity=".28" filter={`url(#${uidp}-soft)`} />
        {/* back panel and the open flap */}
        <rect x="12" y="62" width="296" height="142" rx="7" fill={`url(#${uidp}-back)`} />
        <path d="M14 64 L160 6 Q164 4.5 168 6 L306 64 Z" fill={`url(#${uidp}-flap)`} stroke="#7c5428" strokeOpacity=".35" />
        <path d="M14 64 L160 6 Q164 4.5 168 6 L306 64 Z" fill="#000" filter={`url(#${uidp}-fibre)`} opacity=".9" />
        <path d="M30 60 L160 10 L292 60" fill="none" stroke="#fff" strokeOpacity=".18" />
        {/* the notes, standing higher the more is left */}
        <g clipPath={`url(#${uidp}-pocket)`}>
          <AnimatePresence initial={false}>
            {NOTES.slice(0, count).map((n, i) => {
              const peek = 10 + f * 44 - i * 7;
              const s = NOTE_SPOTS[i];
              return (
                <motion.g key={i} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 70, opacity: 0, transition: { duration: 0.35, ease: [0.4, 0, 1, 1] } }}
                  transition={{ type: 'spring', bounce: 0, duration: 0.6, delay: i * 0.04 }}>
                  <g transform={`translate(${s.x} ${78 - Math.max(state === 'none' ? 26 : 4, peek)}) rotate(${s.rot} 120 59)`}>
                    <Banknote n={n} uidp={uidp} />
                  </g>
                </motion.g>
              );
            })}
          </AnimatePresence>
        </g>
        {/* front pocket, with the thumb notch at the top */}
        <path d="M12 80 Q12 74 18 74 L132 74 A28 16 0 0 0 188 74 L302 74 Q308 74 308 80 L308 197 Q308 204 301 204 L19 204 Q12 204 12 197 Z"
          fill={`url(#${uidp}-front)`} stroke="#8a6234" strokeOpacity=".4" />
        {/* side flaps and the bottom flap, folded in */}
        <path d="M12 76 L136 146 L12 202 Z" fill="#000" opacity=".05" />
        <path d="M308 76 L184 146 L308 202 Z" fill="#000" opacity=".05" />
        <path d="M13 203 L148 134 Q160 128 172 134 L307 203 Z" fill={`url(#${uidp}-bottom)`} />
        <path d="M13 203 L148 134 Q160 128 172 134 L307 203" fill="none" stroke="#7c5428" strokeOpacity=".35" />
        <path d="M15 205 L150 136 Q160 131 170 136 L305 205" fill="none" stroke="#fff" strokeOpacity=".22" />
        <path d="M12 80 Q12 74 18 74 L132 74 A28 16 0 0 0 188 74 L302 74 Q308 74 308 80 L308 197 Q308 204 301 204 L19 204 Q12 204 12 197 Z"
          fill="#000" filter={`url(#${uidp}-fibre)`} />
        {/* the crisp top edge of the pocket catching the light */}
        <path d="M18 74.6 L132 74.6 A28 16 0 0 0 188 74.6 L302 74.6" fill="none" stroke="#fff" strokeOpacity=".45" />
      </svg>
      {/* what is written and stamped on the front */}
      <div className="absolute inset-x-[7%] top-[39%] bottom-[5%] flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

/** A rubber stamp, inked: double border, capitals, set slightly askew. */
export function RubberStamp({ children, color, className }: { children: React.ReactNode; color: string; className?: string }) {
  return (
    <span
      style={{ color, borderColor: color, boxShadow: `inset 0 0 0 2px ${color}22, 0 0 0 1px ${color}55` }}
      className={cx('rubber-stamp inline-block rounded-[5px] border-2 px-2.5 py-0.5 text-sm font-extrabold tracking-[0.14em] uppercase opacity-[.88] mix-blend-multiply', className)}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ the bill slip */

/**
 * A tear-off slip: a stub on the left (the due date, in big type) along a perforated line, and the slip itself.
 * `paid` presses a red PAID stamp onto it.
 */
export function BillSlip({ stub, children, paid, late }: { stub: React.ReactNode; children: React.ReactNode; paid?: boolean; late?: boolean }) {
  return (
    <div className="bill-slip relative [filter:drop-shadow(0_1px_1px_#0000002e)_drop-shadow(0_6px_8px_#00000022)]">
      <div
        className={cx(
          'relative flex min-h-[76px] items-stretch overflow-hidden rounded-[6px] text-[#2a2418]',
          // paper, its grain, and a faint printed band at the top
          '[background:linear-gradient(180deg,#0000000a,#0000_14px),var(--grain),linear-gradient(180deg,#fffcf1,#f6efdc)] [background-size:auto,240px_240px,auto]',
          // two half-moon notches where the perforation meets the edges
          '[mask:radial-gradient(circle_at_68px_0,#0000_7px,#000_7.5px)_top/100%_51%_no-repeat,radial-gradient(circle_at_68px_100%,#0000_7px,#000_7.5px)_bottom/100%_51%_no-repeat]',
        )}
      >
        <div className={cx('grid w-[68px] flex-none place-items-center border-r-2 border-dashed border-[#c9bb98] px-1 py-2 text-center leading-tight', late ? 'bg-[#f6ddd2]' : 'bg-[#efe5c9]')}>
          {stub}
        </div>
        <div className="relative flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2 py-2.5 pr-2.5 pl-3.5">{children}</div>
      </div>
      <AnimatePresence>
        {paid && (
          <motion.span
            aria-hidden
            initial={{ scale: 1.9, opacity: 0, rotate: -4 }}
            animate={{ scale: 1, opacity: 0.9, rotate: -13 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.55, 0, 0.85, 0.35] }}
            className="pointer-events-none absolute top-1/2 left-[96px] -mt-[19px] rounded-md border-[3px] border-[#c0281e] px-3 py-0.5 font-serif text-[26px] leading-none font-black tracking-[0.12em] text-[#c0281e] mix-blend-multiply [box-shadow:inset_0_0_0_2px_#c0281e33] [mask:var(--grain),linear-gradient(#000,#000)] [mask-composite:exclude]"
          >
            PAID
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ the coin jar */

const rand = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483647, 7) || 1;

/**
 * A glass jar with a screw lid, filling with coins (steel ₹1, ₹2 and ₹5, and bimetal ₹10)
 * up to `fill` (0..1). `label` is the little paper label on the glass.
 */
export function CoinJar({ fill, seed, label, lid = 'steel', size = 120 }: { fill: number; seed: string; label?: string; lid?: 'steel' | 'brass'; size?: number }) {
  const uidp = useId().replace(/:/g, '');
  const f = Math.max(0, Math.min(1, fill));
  const coins = useMemo(() => {
    const r = rand(hash(seed));
    const out: { x: number; y: number; kind: number; tilt: number }[] = [];
    const rows = Math.round(f * 20);
    for (let row = 0; row < rows; row++) {
      const y = 138 - row * 4.9;
      const per = 4 + Math.round(r());
      for (let k = 0; k < per; k++) out.push({ x: 24 + (k + 0.5) * (72 / per) + (r() - 0.5) * 9, y: y + (r() - 0.5) * 2.2, kind: Math.floor(r() * 4), tilt: (r() - 0.5) * 22 });
    }
    return out;
  }, [f, seed]);
  const COIN = [
    { top: '#d8dcdf', edge: '#8a9096' }, // steel
    { top: '#c9ced2', edge: '#7d848a' },
    { top: '#e5c35a', edge: '#9a7618' }, // brass ring of a ₹10
    { top: '#dfe2e4', edge: '#949aa0' },
  ];
  const lidStops = lid === 'brass' ? ['#f2d78e', '#a8802e', '#e3c06a'] : ['#eef0f2', '#8c9399', '#d4d8db'];
  const level = 140 - f * 98;
  return (
    <svg viewBox="0 0 120 156" width={size} height={size * 1.3} className="block overflow-visible" aria-hidden>
      <defs>
        <linearGradient id={`${uidp}-lid`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={lidStops[0]} /><stop offset=".55" stopColor={lidStops[1]} /><stop offset="1" stopColor={lidStops[2]} />
        </linearGradient>
        <linearGradient id={`${uidp}-glass`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#bfe0ea" stopOpacity=".42" /><stop offset=".22" stopColor="#ffffff" stopOpacity=".1" />
          <stop offset=".8" stopColor="#bfe0ea" stopOpacity=".12" /><stop offset="1" stopColor="#7fb0c0" stopOpacity=".45" />
        </linearGradient>
        <linearGradient id={`${uidp}-shine`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".85" /><stop offset="1" stopColor="#fff" stopOpacity=".1" />
        </linearGradient>
        <clipPath id={`${uidp}-in`}><path d="M23 38 L97 38 Q100 38 100 42 L100 133 Q100 143 90 143 L30 143 Q20 143 20 133 L20 42 Q20 38 23 38 Z" /></clipPath>
        <filter id={`${uidp}-blur`}><feGaussianBlur stdDeviation="3" /></filter>
      </defs>
      <ellipse cx="60" cy="150" rx="46" ry="5" fill="#000" opacity=".3" filter={`url(#${uidp}-blur)`} />
      {/* the back of the glass */}
      <path d="M26 26 L94 26 L94 34 Q104 36 104 46 L104 134 Q104 147 90 147 L30 147 Q16 147 16 134 L16 46 Q16 36 26 34 Z" fill="#dff1f6" fillOpacity=".18" />
      {/* coins */}
      <g clipPath={`url(#${uidp}-in)`}>
        {coins.map((c, i) => (
          <g key={i} transform={`rotate(${c.tilt} ${c.x} ${c.y})`}>
            <ellipse cx={c.x} cy={c.y + 1.6} rx="10" ry="3.6" fill={COIN[c.kind].edge} />
            <ellipse cx={c.x} cy={c.y} rx="10" ry="3.6" fill={COIN[c.kind].top} />
            {c.kind === 2 && <ellipse cx={c.x} cy={c.y} rx="5.6" ry="2" fill="#cfd3d6" />}
            <ellipse cx={c.x - 2} cy={c.y - 1} rx="5" ry="1.2" fill="#fff" opacity=".45" />
          </g>
        ))}
        {f > 0 && <rect x="18" y={level - 2} width="84" height="5" fill="#000" opacity=".06" />}
      </g>
      {/* the glass itself, with its thickness and reflections */}
      <path d="M26 26 L94 26 L94 34 Q104 36 104 46 L104 134 Q104 147 90 147 L30 147 Q16 147 16 134 L16 46 Q16 36 26 34 Z"
        fill={`url(#${uidp}-glass)`} stroke="#5f8f9d" strokeOpacity=".5" strokeWidth="1.4" />
      <path d="M20 48 Q20 40 28 38" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1.5" />
      <rect x="24" y="48" width="6" height="84" rx="3" fill={`url(#${uidp}-shine)`} opacity=".75" />
      <rect x="33" y="52" width="2" height="60" rx="1" fill="#fff" opacity=".4" />
      <rect x="92" y="54" width="3.5" height="70" rx="1.75" fill="#fff" opacity=".35" />
      <path d="M24 142 Q60 150 96 142" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1.5" />
      {/* the paper label */}
      {label && (
        <g transform="rotate(-2 60 92)">
          <rect x="33" y="80" width="54" height="25" rx="2" fill="#fbf5e3" stroke="#b8a77c" strokeOpacity=".7" />
          <text x="60" y="98" textAnchor="middle" fontSize="15" fontWeight="700" fill="#2a3b5c" style={{ fontFamily: 'var(--font-kalam), Segoe Print, cursive' }}>{label}</text>
        </g>
      )}
      {/* the screw lid */}
      <rect x="22" y="10" width="76" height="18" rx="3.5" fill={`url(#${uidp}-lid)`} stroke="#5c6166" strokeOpacity=".55" />
      {Array.from({ length: 18 }, (_, i) => <line key={i} x1={26 + i * 4} y1="12" x2={26 + i * 4} y2="26" stroke="#000" strokeOpacity=".13" />)}
      <rect x="24" y="11.5" width="72" height="3" rx="1.5" fill="#fff" opacity=".55" />
    </svg>
  );
}

/** a few coins that hop out of a jar and fade: a quiet well-done */
export function CoinBurst({ show }: { show: boolean }) {
  return (
    <AnimatePresence>
      {show && (
        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-2 flex justify-center">
          {[-36, -18, 0, 18, 36].map((dx, i) => (
            <motion.i key={i} className="absolute block size-3.5 rounded-full border border-[#9a7618] bg-[radial-gradient(circle_at_35%_30%,#fff3c2,#e5c35a_55%,#b18a22)] shadow-[0_1px_2px_#0004]"
              initial={{ x: 0, y: 30, opacity: 0, scale: 0.6 }}
              animate={{ x: dx * 1.4, y: [30, -28 - (i % 2) * 14, 6], opacity: [0, 1, 0], scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.3, delay: i * 0.06, ease: 'easeOut' }} />
          ))}
        </span>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ the amount field */

/** a paper field with a ₹ in front, for typing an amount */
export function RupeeInput({ value, onChange, label, big, id, onEnter, inputRef, invalid, describedBy }: {
  value: string; onChange: (v: string) => void; label: string; big?: boolean; id?: string; onEnter?: () => void;
  inputRef?: React.Ref<HTMLInputElement>; invalid?: boolean; describedBy?: string;
}) {
  return (
    <span className={cx(
      'rupee-field flex items-center gap-1 rounded-xl bg-[#fffdf6] px-3 text-[#1f2b4d] ring-1 shadow-[inset_0_2px_4px_#0000001a,0_1px_0_#ffffff] focus-within:ring-2 focus-within:ring-[#2c4a78]',
      invalid ? 'ring-[#b3261e]' : 'ring-[#d6cbaa]',
      big ? 'min-h-14' : 'min-h-11',
    )}>
      <span aria-hidden className={cx('font-semibold text-[#6b6150]', big ? 'text-2xl' : 'text-base')}>₹</span>
      <input
        id={id} ref={inputRef} value={value} inputMode="decimal" autoComplete="off" enterKeyHint="done" aria-label={label}
        aria-invalid={invalid || undefined} aria-describedby={describedBy}
        placeholder="0"
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && onEnter) { e.preventDefault(); onEnter(); } }}
        className={cx('w-full min-w-0 bg-transparent font-semibold tabular-nums outline-none placeholder:text-[#b4aa94]', big ? 'text-[28px]' : 'text-[17px]')}
      />
    </span>
  );
}

/* ------------------------------------------------------------------ "Discard this?" */

/** the forms open right now with something typed in them, newest last (for sheets closed by their backdrop) */
const DIRTY = new Set<{ ask: (then: () => void) => void }>();

/**
 * Closes a sheet, unless a form inside it has something typed in it: then that form asks
 * "Discard this?" first, and the sheet closes only if the answer is Discard.
 */
export function guardedClose(close: () => void) {
  const open = [...DIRTY];
  const last = open[open.length - 1];
  if (last) last.ask(close); else close();
}

/**
 * Keeps a half-filled add or edit form from being lost by accident. While `dirty` (something was
 * typed), closing it with Esc or a sheet's backdrop, following a link away, or leaving the page
 * asks "Discard this?" first. Use `ask(close)` wherever the form would close by itself (not on its
 * Cancel button, which is a clear choice), and render `confirm` at the foot of the form.
 */
export function useDiscard(dirty: boolean) {
  const router = useRouter();
  const [pending, setPending] = useState<null | (() => void)>(null);
  const isDirty = useRef(dirty);
  isDirty.current = dirty;
  const ask = useRef((then: () => void) => { if (isDirty.current) setPending(() => then); else then(); }).current;

  useEffect(() => {
    if (!dirty) return;
    const me = { ask };
    DIRTY.add(me);
    const unload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    // a link to another page (the tabs, "Open Money", "All trips"): ask before going
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
      e.preventDefault();
      e.stopPropagation();
      setPending(() => () => router.push(url.pathname + url.search + url.hash));
    };
    addEventListener('beforeunload', unload);
    document.addEventListener('click', click, true);
    return () => {
      DIRTY.delete(me);
      removeEventListener('beforeunload', unload);
      document.removeEventListener('click', click, true);
    };
  }, [dirty, ask, router]);

  const confirm = (
    <AnimatePresence initial={false}>
      {pending && (
        <DiscardConfirm key="discard"
          onDiscard={() => { const go = pending; setPending(null); go(); }}
          onKeep={() => setPending(null)} />
      )}
    </AnimatePresence>
  );
  return { ask, confirm, asking: !!pending };
}

/** a small slip of paper: "Discard this?" with Discard and Keep editing (the one that takes the keyboard) */
function DiscardConfirm({ onDiscard, onKeep }: { onDiscard: () => void; onKeep: () => void }) {
  const tr = useT();
  const keep = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    keep.current?.focus({ preventScroll: true });
  }, []);
  return (
    <motion.div ref={box} role="alertdialog" aria-labelledby={`${id}-q`} aria-describedby={`${id}-why`}
      initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.18, ease: [0.23, 1, 0.32, 1] } }} exit={{ opacity: 0, transition: { duration: 0.12 } }}
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); onKeep(); } }}
      className="discard-slip relative grid gap-2 rounded-[3px] px-4 py-3 text-left text-[#2a2418] ring-1 ring-[#d8cfb5] shadow-[0_1px_2px_#0002,0_8px_16px_-10px_#0006] [background:var(--grain),linear-gradient(180deg,#fffdf6,#f8f1de)] [background-size:240px_240px,auto]">
      <p id={`${id}-q`} className="m-0 text-[16px] font-bold">{tr('Discard this?')}</p>
      <p id={`${id}-why`} className="m-0 text-[15px] text-[#5d5440]">{tr('What you typed will not be saved.')}</p>
      <div className="flex flex-wrap gap-2">
        <button ref={keep} type="button" onClick={onKeep}
          className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-[linear-gradient(180deg,#fffdf7,#f1e9d4)] px-4 text-[15px] font-semibold text-[#2a2418] shadow-[inset_0_1px_0_#fff,0_1px_2px_#0000002e] ring-1 ring-[#d4c7a3] transition-transform duration-150 ease-out active:scale-[.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c4a78]">
          {tr('Keep editing')}
        </button>
        <button type="button" onClick={onDiscard}
          className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-[linear-gradient(180deg,#fffaf6,#f7e6dc)] px-4 text-[15px] font-semibold text-[#a3231a] shadow-[inset_0_1px_0_#fff,0_1px_2px_#0003] ring-1 ring-[#c0281e80] transition-transform duration-150 ease-out active:scale-[.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a3231a]">
          {tr('Discard')}
        </button>
      </div>
    </motion.div>
  );
}
