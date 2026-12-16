'use client';
import { motion, useReducedMotion } from 'motion/react';
import { forwardRef, useRef } from 'react';
import { CheckIcon } from './Icons';
import { t } from '@/lib/motion';
import { useT } from '@/lib/i18n';

/**
 * Shared building blocks. Every area uses these rather than restyling its own buttons,
 * so a primary button looks and presses the same in every view.
 */
const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
export { cx };

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'icon' | 'icon-sm' | 'link' | 'dark'; active?: boolean };
const BTN: Record<NonNullable<BtnProps['variant']>, string> = {
  // an inked stamp pad: solid colour, a lit top edge, a darker foot; sinks when pressed (base.css .btn-ink)
  primary: 'btn-ink inline-flex items-center justify-center gap-1.5 min-h-10 px-4 rounded-full bg-acc-strong text-acc-ink font-semibold hover:brightness-110 pointer-coarse:min-h-11',
  dark: 'btn-ink inline-flex items-center justify-center gap-2 min-h-[52px] px-5 rounded-xl bg-ink text-on-ink font-semibold text-base hover:brightness-125',
  // a tab of card stock standing a hair proud of the page (base.css .btn-paper)
  ghost: 'btn-paper inline-flex items-center justify-center gap-[7px] min-h-10 px-3.5 rounded-full border border-line bg-panel text-sm font-medium hover:bg-soft pointer-coarse:min-h-11',
  icon: 'btn-paper grid place-items-center size-10 rounded-[10px] border border-line bg-panel text-ink hover:bg-soft pointer-coarse:size-11',
  // 30px drawn; on touch screens an invisible ring makes the tap area 44px
  'icon-sm': 'btn-paper grid place-items-center size-[30px] rounded-lg border border-line bg-panel text-ink hover:bg-soft pointer-coarse:before:absolute pointer-coarse:before:-inset-[7px] pointer-coarse:before:content-[""]',
  link: 'inline-flex items-center gap-1.5 py-1.5 px-0.5 text-sm text-mute underline underline-offset-[3px] hover:text-ink pointer-coarse:min-h-11',
};
/** Buttons press like paper: the edge shadow collapses, the button sinks 1px and gives a little (scale .97, 60ms). */
export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button({ variant = 'ghost', active, className, ...p }, ref) {
  return (
    <button
      ref={ref}
      {...p}
      className={cx(
        BTN[variant],
        'transition-[transform,scale,translate,background-color,color,border-color,filter,box-shadow] duration-150 ease-out active:not-disabled:scale-[.97] active:not-disabled:duration-[60ms] motion-reduce:active:scale-100',
        'disabled:opacity-50 disabled:cursor-default cursor-pointer',
        active && variant === 'ghost' && 'bg-soft border-mute',
        // the small icon's touch ring needs a positioned button (unless the caller already places it)
        variant === 'icon-sm' && !/\b(absolute|fixed|sticky)\b/.test(className ?? '') && 'relative',
        className,
      )}
    />
  );
});

/**
 * Segmented control. A pill slides under the chosen option (shared layout animation).
 * Behaves as a radio group: one Tab stop (the chosen option), arrow keys move the choice.
 */
export function Seg<T extends string>({ options, value, onChange, label, id, render, className }: {
  options: readonly T[]; value: T; onChange: (v: T) => void; label: string; id: string;
  render?: (v: T) => React.ReactNode; className?: string;
}) {
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.max(0, options.indexOf(value));
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? options.length - 1 : step ? (current + step + options.length) % options.length : -1;
    if (to < 0) return;
    e.preventDefault();
    onChange(options[to]);
    btns.current[to]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKey} className={cx('seg-well relative flex gap-0.5 rounded-[11px] bg-soft p-[3px]', className)}>
      {options.map((o, i) => (
        <button
          key={o}
          ref={el => { btns.current[i] = el; }}
          type="button"
          role="radio"
          aria-checked={o === value}
          tabIndex={i === current ? 0 : -1}
          onClick={() => onChange(o)}
          className={cx('relative grid min-h-[38px] min-w-[38px] flex-1 place-items-center rounded-lg px-3 text-sm font-medium transition-colors cursor-pointer pointer-coarse:min-h-11 pointer-coarse:min-w-11', o === value ? 'text-ink' : 'text-mute hover:text-ink')}
        >
          {o === value && <motion.span layoutId={`seg-${id}`} transition={t.pill} className="seg-thumb absolute inset-0 rounded-lg bg-panel" />}
          <span className="relative">{render ? render(o) : o}</span>
        </button>
      ))}
    </div>
  );
}

const CHK_BORDER = { yellow: 'border-[#c9a514]', pink: 'border-[#d9788f]', blue: 'border-[#5d9fd6]', green: 'border-[#6aae48]', orange: 'border-[#e08a3c]' } as const;
/**
 * The round tick. Ticking it off draws the tick in, the paper under it gives a tiny hop, and a ring
 * of ink spreads out from the dot into the fibres. Un-ticking is quicker and plain.
 */
export function Check({ done, onToggle, label, color, size = 20 }: { done: boolean; onToggle: () => void; label: string; color?: keyof typeof CHK_BORDER; size?: number }) {
  const hop = usePaperHop<HTMLButtonElement>();
  return (
    <motion.button
      ref={hop.ref}
      type="button"
      aria-label={label}
      aria-pressed={done}
      onClick={() => { if (!done) hop.play(); onToggle(); }}
      whileTap={{ scale: 0.82 }}
      transition={t.spring}
      style={{ width: size, height: size }}
      className={cx(
        'relative grid flex-none place-items-center rounded-full border-[1.5px] p-0 text-white transition-colors duration-150 cursor-pointer before:absolute before:-inset-3 before:content-[""]',
        done ? 'border-[#3f8f5a] bg-[#3f8f5a]' : color ? CHK_BORDER[color] : 'border-ink/35',
      )}
    >
      {/* the ink spreading out from the dot (plays only on the press, see usePaperHop) */}
      <span aria-hidden="true" data-spread className="pointer-events-none absolute -inset-[3px] rounded-full border-2 border-[#3f8f5a] opacity-0" />
      <motion.span initial={false} animate={{ clipPath: done ? 'inset(0 0% 0 0)' : 'inset(0 100% 0 0)' }} transition={done ? { duration: 0.24, delay: 0.05, ease: [0.3, 0, 0.2, 1] } : t.exit} className="grid">
        <CheckIcon width={size * 0.6} height={size * 0.6} />
      </motion.span>
    </motion.button>
  );
}

/**
 * The little hop a piece of paper gives when you tick something on it: up 2px and back, 240ms,
 * ease-out, nothing springy. Also fades out a `[data-spread]` ink ring inside the element if it has
 * one. Played from the click (not on mount), and not at all under Reduce Motion.
 */
export function usePaperHop<E extends HTMLElement>() {
  const ref = useRef<E>(null);
  const still = useReducedMotion();
  const play = () => {
    const el = ref.current;
    if (!el || still || typeof el.animate !== 'function') return;
    el.animate([{ translate: '0 0' }, { translate: '0 -2px', offset: 0.35 }, { translate: '0 0' }], { duration: 240, easing: 'cubic-bezier(.16,1,.3,1)' });
    el.querySelector('[data-spread]')?.animate(
      [{ opacity: 0.5, scale: 0.7 }, { opacity: 0, scale: 1.35 }],
      { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)', delay: 60 },
    );
  };
  return { ref, play };
}

/**
 * Cards: one recipe everywhere, a real sheet of paper. A paper corner (10px, not a pill), 24px of
 * margin round the writing (20px on phones), grain and fibres in the stock, light catching the
 * uneven cut of the top edge, a hairline so the sheet stays crisp on the warm desk and in dark mode,
 * and a desk shadow with the sheet underneath just peeking out (see .card in styles/base.css).
 * In Night the same sheet becomes liquid glass. `interactive` lifts 2px on hover for cards that are
 * themselves a link or button.
 */
export function Card({ className, interactive, ...p }: React.HTMLAttributes<HTMLElement> & { interactive?: boolean }) {
  return (
    <section
      {...p}
      className={cx(
        'card rounded-[10px] bg-panel p-6 max-[640px]:p-5 shadow-card ring-1 ring-line/70',
        interactive && 'transition-[transform,translate,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-card-hover',
        className,
      )}
    />
  );
}

export type Tone = 'good' | 'mid' | 'low';
const TONE: Record<Tone, string> = {
  good: 'bg-[#3f8f5a1f] text-[#2f7a48] ring-[#3f8f5a40] dark:text-[#8fd6a6]',
  mid: 'bg-[#e9a23b24] text-[#9a6412] ring-[#e9a23b4d] dark:text-[#f3c57e]',
  low: 'bg-soft text-mute ring-line',
};
/** A small moulded label on a card's title row: how today is going (Done, Getting there, Not yet). */
export function StatusChip({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className={cx('status-chip inline-flex min-h-6 flex-none items-center gap-1.5 rounded-full px-2.5 text-[0.8125rem] font-semibold ring-1 shadow-[inset_0_1px_0_#ffffff59]', TONE[tone])}>
      <i aria-hidden className={cx('size-1.5 rounded-full', tone === 'good' ? 'bg-[#3f8f5a]' : tone === 'mid' ? 'bg-[#e9a23b]' : 'bg-mute/50')} />
      {children}
    </span>
  );
}
/** Turns progress (0..1+) into a status: done at the goal, getting there from a third. */
export function progressStatus(f: number, words: [string, string, string] = ['Done', 'Getting there', 'Not yet']): { tone: Tone; label: string } {
  return f >= 1 ? { tone: 'good', label: words[0] } : f >= 1 / 3 ? { tone: 'mid', label: words[1] } : { tone: 'low', label: words[2] };
}

type IconT = React.ComponentType<{ size?: number; strokeWidth?: number; 'aria-hidden'?: boolean }>;
/**
 * Card title row, the same on every card: an icon in a small pressed tile, the title,
 * a quiet note, how it's going, and any controls on the right.
 */
export function CardHeader({ title, meta, children, id, icon: Icon, status, as: H = 'h2' }: {
  title: React.ReactNode; meta?: React.ReactNode; children?: React.ReactNode; id?: string; icon?: IconT;
  status?: { tone: Tone; label: string } | null; as?: 'h1' | 'h2' | 'h3';
}) {
  const tr = useT();
  if (typeof title === 'string') title = tr(title);
  return (
    <header className="mb-5 flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1.5">
      {/* the icon is a quiet embossed tile in ink, so the card's one accent is left for its action */}
      {Icon && (
        <span aria-hidden className="card-ico grid size-8 flex-none place-items-center rounded-[8px] bg-soft text-ink/75 shadow-[inset_0_1px_0_#ffffff80,inset_0_-1px_2px_#0000000f] ring-1 ring-line/80">
          <Icon size={16} strokeWidth={2} aria-hidden />
        </span>
      )}
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5">
        <H id={id} className="m-0 font-serif text-[1.1875rem] leading-tight font-semibold tracking-[-0.015em] text-ink">{title}</H>
        {meta && <span className="text-sm font-normal text-mute tabular-nums">{meta}</span>}
      </div>
      {status && <StatusChip tone={status.tone}>{tr(status.label)}</StatusChip>}
      {children && <div className="ml-auto flex items-center gap-2">{children}</div>}
    </header>
  );
}

/* 5×7 dot-matrix figures, like a lit LED sign or a stitched number */
const GLYPHS: Record<string, string[]> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ':': ['0', '1', '1', '0', '1', '1', '0'],
  ' ': ['0', '0', '0', '0', '0', '0', '0'],
};
/** A number drawn in round dots: lit dots glow, the unlit ones stay faintly visible behind. */
export function DotNumber({ value, dot = 5, className, label }: { value: string | number; dot?: number; className?: string; label?: string }) {
  const chars = String(value).split('').filter(c => GLYPHS[c]);
  const gap = dot * 0.28, step = dot + gap;
  let x = 0;
  const cols = chars.map(c => { const at = x; x += GLYPHS[c][0].length * step + step * 0.9; return at; });
  const w = Math.max(step, x - step * 0.9 - gap), h = 7 * step - gap;
  return (
    <svg role="img" aria-label={label ?? String(value)} viewBox={`0 0 ${w} ${h}`} width={w} height={h} className={cx('dot-number overflow-visible', className)}>
      {chars.map((c, i) => GLYPHS[c].map((row, r) => row.split('').map((on, k) => (
        <circle key={`${i}-${r}-${k}`} cx={cols[i] + k * step + dot / 2} cy={r * step + dot / 2} r={dot / 2}
          fill="currentColor" opacity={on === '1' ? 1 : 0.09} className={on === '1' ? 'lit' : undefined} />
      ))))}
    </svg>
  );
}

/** A page's title row: big title (with optional count) left, controls right; wraps on phones. */
export function PageHeader({ title, count, children }: { title: React.ReactNode; count?: number; children?: React.ReactNode }) {
  const tr = useT();
  if (typeof title === 'string') title = tr(title);
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3">
      <h1 className="m-0 mr-auto flex items-center gap-2.5 text-[clamp(24px,3vw,32px)] font-bold leading-[1.1] tracking-[-0.02em]">
        {title}
        {count != null && <span className="rounded-full bg-soft px-2.5 py-0.5 text-sm font-semibold tracking-normal text-mute tabular-nums">{count}</span>}
      </h1>
      {children}
    </div>
  );
}

/** Small stat tile: number on top, label under it. */
export function Stat({ value, label, icon }: { value: React.ReactNode; label: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="flex min-h-[72px] items-center gap-3 rounded-[10px] bg-panel px-4 py-3 shadow-card ring-1 ring-line/70">
      {icon}
      <div className="min-w-0">
        <strong className="block text-lg font-bold leading-tight tabular-nums">{value}</strong>
        <small className="block truncate text-sm leading-snug text-mute">{label}</small>
      </div>
    </div>
  );
}

/** A push-pin. Colour via --pin (defaults to the accent). */
/**
 * A strip of washi tape holding a note to the desk: see-through paper tape in the note's
 * tape colour (--pin), with torn, zig-zag ends. Kept under the old name so every note uses it.
 */
export function Pin({ className, color }: { className?: string; color?: string }) {
  return (
    <i
      aria-hidden="true"
      style={color ? ({ '--pin': color } as React.CSSProperties) : undefined}
      className={cx(
        // the outer strip carries the shadow the tape throws on the note (a clip-path would cut a box-shadow off);
        // it multiplies onto the paper, shadow and all, so the tape stays see-through
        'pin absolute left-1/2 -top-[10px] -ml-[40px] block h-[24px] w-[80px] -rotate-[4deg] drop-shadow-[0_1.5px_1px_#0000002b] mix-blend-multiply dark:mix-blend-normal',
        className,
      )}
    >
      <i
        className={cx(
          'absolute inset-0 block',
          // see-through paper tape: fibres, a sheen across it, the colour of the roll, a crease where it was pressed down
          '[background:linear-gradient(180deg,#ffffff4d,#fff0_40%,#0000000f),linear-gradient(90deg,#fff0_47%,#ffffff33_50%,#fff0_53%),var(--washi),color-mix(in_srgb,var(--pin,var(--acc))_55%,#ffffff40)] [background-size:auto,auto,120px_60px,auto]',
          '[clip-path:polygon(0_0,4%_12%,0_25%,4%_38%,0_50%,4%_62%,0_75%,4%_88%,0_100%,100%_100%,96%_88%,100%_75%,96%_62%,100%_50%,96%_38%,100%_25%,96%_12%,100%_0)]',
        )}
      />
    </i>
  );
}

/** Sticky-note paper colours, as utilities. */
export const NOTE_BG = { yellow: 'bg-note-yellow', pink: 'bg-note-pink', blue: 'bg-note-blue', green: 'bg-note-green', orange: 'bg-note-orange' } as const;
