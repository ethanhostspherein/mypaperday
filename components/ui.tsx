'use client';
import { motion } from 'motion/react';
import { forwardRef } from 'react';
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
  primary: 'inline-flex items-center justify-center gap-1.5 min-h-10 px-4 rounded-full bg-acc-strong text-acc-ink font-semibold shadow-[0_6px_14px_-8px_#1f5a6399] hover:brightness-110',
  dark: 'inline-flex items-center justify-center gap-2 min-h-[52px] px-5 rounded-xl bg-ink text-panel font-semibold text-base hover:brightness-125',
  ghost: 'inline-flex items-center justify-center gap-[7px] min-h-10 px-3.5 rounded-full border border-line bg-panel text-sm font-medium hover:bg-soft',
  icon: 'grid place-items-center size-10 rounded-[10px] border border-line bg-panel text-ink hover:bg-soft',
  'icon-sm': 'grid place-items-center size-[30px] rounded-lg border border-line bg-panel text-ink hover:bg-soft',
  link: 'inline-flex items-center gap-1.5 py-1.5 px-0.5 text-[13px] text-mute underline underline-offset-[3px] hover:text-ink',
};
/** Buttons press down slightly (scale .96, 60ms) — the press is felt, not seen. */
export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button({ variant = 'ghost', active, className, ...p }, ref) {
  return (
    <button
      ref={ref}
      {...p}
      className={cx(
        BTN[variant],
        'transition-[transform,background-color,color,border-color,filter,box-shadow] duration-150 ease-out active:not-disabled:scale-[.96] active:not-disabled:duration-[60ms] motion-reduce:active:scale-100',
        'disabled:opacity-50 disabled:cursor-default cursor-pointer',
        active && variant === 'ghost' && 'bg-soft border-mute',
        className,
      )}
    />
  );
});

/** Segmented control. A pill slides under the chosen option (shared layout animation). */
export function Seg<T extends string>({ options, value, onChange, label, id, render, className }: {
  options: readonly T[]; value: T; onChange: (v: T) => void; label: string; id: string;
  render?: (v: T) => React.ReactNode; className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cx('relative flex gap-0.5 rounded-[11px] bg-soft p-[3px]', className)}>
      {options.map(o => (
        <button
          key={o}
          role="radio"
          aria-checked={o === value}
          onClick={() => onChange(o)}
          className={cx('relative grid min-h-[38px] min-w-[38px] flex-1 place-items-center rounded-lg px-3 text-sm font-medium transition-colors cursor-pointer', o === value ? 'text-ink' : 'text-mute hover:text-ink')}
        >
          {o === value && <motion.span layoutId={`seg-${id}`} transition={t.spring} className="absolute inset-0 rounded-lg bg-panel shadow-[0_1px_3px_#0000001f]" />}
          <span className="relative">{render ? render(o) : o}</span>
        </button>
      ))}
    </div>
  );
}

const CHK_BORDER = { yellow: 'border-[#c9a514]', pink: 'border-[#d9788f]', blue: 'border-[#5d9fd6]', green: 'border-[#6aae48]', orange: 'border-[#e08a3c]' } as const;
/** The round tick. The tick draws itself in, and un-draws faster. */
export function Check({ done, onToggle, label, color, size = 20 }: { done: boolean; onToggle: () => void; label: string; color?: keyof typeof CHK_BORDER; size?: number }) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      aria-pressed={done}
      onClick={onToggle}
      whileTap={{ scale: 0.82 }}
      transition={t.spring}
      style={{ width: size, height: size }}
      className={cx(
        'relative grid flex-none place-items-center rounded-full border-[1.5px] p-0 text-white transition-colors duration-150 cursor-pointer before:absolute before:-inset-3 before:content-[""]',
        done ? 'border-[#3f8f5a] bg-[#3f8f5a]' : color ? CHK_BORDER[color] : 'border-ink/35',
      )}
    >
      <motion.span initial={false} animate={{ clipPath: done ? 'inset(0 0% 0 0)' : 'inset(0 100% 0 0)' }} transition={done ? { duration: 0.24, delay: 0.05, ease: [0.3, 0, 0.2, 1] } : t.exit} className="grid">
        <CheckIcon width={size * 0.6} height={size * 0.6} />
      </motion.span>
    </motion.button>
  );
}

/**
 * Cards: one recipe everywhere. 16px radius, 20px padding (16px on phones), a hairline edge
 * that keeps the card crisp on the warm ground and in dark mode, and a soft two-layer shadow.
 * `interactive` lifts 2px on hover for cards that are themselves a link or button.
 */
export function Card({ className, interactive, ...p }: React.HTMLAttributes<HTMLElement> & { interactive?: boolean }) {
  return (
    <section
      {...p}
      className={cx(
        'paper-grain rounded-2xl bg-panel p-5 max-[640px]:p-4 shadow-card ring-1 ring-line/70',
        interactive && 'transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-card-hover',
        className,
      )}
    />
  );
}

/** Card title row: title left, optional meta/actions right, on one baseline. */
export function CardHeader({ title, meta, children, id, as: H = 'h2' }: { title: React.ReactNode; meta?: React.ReactNode; children?: React.ReactNode; id?: string; as?: 'h1' | 'h2' | 'h3' }) {
  const tr = useT();
  if (typeof title === 'string') title = tr(title);
  return (
    <header className="mb-4 flex min-h-8 items-center gap-3">
      <H id={id} className="m-0 text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</H>
      {meta && <span className="text-[13px] text-mute tabular-nums">{meta}</span>}
      {children && <div className="ml-auto flex items-center gap-2">{children}</div>}
    </header>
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
        {count != null && <span className="rounded-full bg-soft px-2.5 py-0.5 text-[13px] font-semibold tracking-normal text-mute tabular-nums">{count}</span>}
      </h1>
      {children}
    </div>
  );
}

/** Small stat tile: number on top, label under it. */
export function Stat({ value, label, icon }: { value: React.ReactNode; label: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="flex min-h-[72px] items-center gap-3 rounded-2xl bg-panel px-4 py-3 shadow-card ring-1 ring-line/70">
      {icon}
      <div className="min-w-0">
        <strong className="block text-lg font-bold leading-tight tabular-nums">{value}</strong>
        <small className="block truncate text-xs leading-snug text-mute">{label}</small>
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
        'pin absolute left-1/2 -top-[10px] -ml-[40px] block h-[24px] w-[80px] -rotate-[4deg] mix-blend-multiply shadow-[0_1px_1.5px_#0000002e] dark:mix-blend-normal',
        // see-through paper tape: fibres, a sheen across it, and the colour of the roll
        '[background:linear-gradient(180deg,#ffffff40,#fff0_45%,#0000000d),var(--washi),color-mix(in_srgb,var(--pin,var(--acc))_55%,#ffffff40)] [background-size:auto,120px_60px,auto]',
        '[clip-path:polygon(0_0,4%_12%,0_25%,4%_38%,0_50%,4%_62%,0_75%,4%_88%,0_100%,100%_100%,96%_88%,100%_75%,96%_62%,100%_50%,96%_38%,100%_25%,96%_12%,100%_0)]',
        className,
      )}
    />
  );
}

/** Sticky-note paper colours, as utilities. */
export const NOTE_BG = { yellow: 'bg-note-yellow', pink: 'bg-note-pink', blue: 'bg-note-blue', green: 'bg-note-green', orange: 'bg-note-orange' } as const;
