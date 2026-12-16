'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, cx } from './ui';
import { FirstTip, useTip, type TipId } from './FirstTip';
import { useT } from '@/lib/i18n';

/*
 * The top of every page, the same everywhere: the page's name in the serif, a quiet line under it
 * (a date range, a count), a date stepper (‹ December 2026 › and "Today" when you're elsewhere),
 * the page's own controls on the right, and a "?" that brings back the page's first-visit tip.
 * On phones the stepper takes its own row under the title, and the controls wrap under that.
 */

export type Stepper = {
  onPrev: () => void;
  onNext: () => void;
  /** what is being shown, like "December 2026"; announced when it changes */
  label?: React.ReactNode;
  prevLabel: string;
  nextLabel: string;
  /** given only when another period is shown: adds a "Today" button that goes back */
  onToday?: () => void;
  todayLabel?: string;
  prevDisabled?: boolean;
  nextDisabled?: boolean;
};

export function PageHeader({ title, sub, count, stepper, tip, children, className }: {
  title: React.ReactNode;
  /** a quiet line under the title: a date range, what is shown */
  sub?: React.ReactNode;
  /** a number beside the title, like how many notes */
  count?: number;
  stepper?: Stepper;
  /** the page's first-visit tip (components/FirstTip.tsx) */
  tip?: TipId;
  /** the page's own controls, on the right */
  children?: React.ReactNode;
  className?: string;
}) {
  const tr = useT();
  if (typeof title === 'string') title = tr(title);
  const tipState = useTip(tip ?? 'money');
  const [focusTip, setFocusTip] = useState(0);
  return (
    <div className={cx('mb-6 max-[640px]:mb-5 print:hidden', className)}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="mr-auto flex min-w-0 items-start gap-2">
          <div className="min-w-0">
            <h1 className="m-0 flex flex-wrap items-baseline gap-x-3 font-serif text-[clamp(28px,3.4vw,36px)] leading-[1.1] font-semibold tracking-[-0.02em] text-ink">
              {title}
              {count != null && <span className="rounded-full bg-soft px-2.5 py-0.5 font-sans text-[15px] font-semibold tracking-normal text-mute tabular-nums ring-1 ring-line/70">{count}</span>}
            </h1>
            {sub && <p className="m-0 mt-1 text-[15px] text-mute tabular-nums">{sub}</p>}
          </div>
          {tip && (
            <Button variant="icon-sm" className="mt-1 flex-none rounded-full text-[15px] font-bold text-mute hover:text-ink"
              aria-label={tr('Show the tip for this page')} aria-controls={tipState.shown ? `tip-${tip}` : undefined}
              title={tr('Show the tip for this page')}
              onClick={() => { tipState.show(); setFocusTip(n => n + 1); }}>
              ?
            </Button>
          )}
        </div>
        {stepper && <DateStepper {...stepper} />}
        {children && <div className="flex flex-wrap items-center gap-2 max-[640px]:w-full">{children}</div>}
      </div>
      {tip && <FirstTip id={tip} focusKey={focusTip} />}
    </div>
  );
}

/** ‹ label ›, then "Today" when another period is shown; a whole row of its own on phones */
function DateStepper({ onPrev, onNext, label, prevLabel, nextLabel, onToday, todayLabel, prevDisabled, nextDisabled }: Stepper) {
  const tr = useT();
  return (
    <div className="flex items-center gap-1.5 max-[640px]:order-last max-[640px]:w-full">
      <Button variant="icon" className="size-11 flex-none" aria-label={prevLabel} disabled={prevDisabled} onClick={onPrev}><ChevronLeft size={18} aria-hidden /></Button>
      {label != null && (
        <p className="m-0 min-w-[9.5rem] flex-1 text-center text-[17px] font-semibold text-ink tabular-nums min-[641px]:flex-none" aria-live="polite">{label}</p>
      )}
      <Button variant="icon" className="size-11 flex-none" aria-label={nextLabel} disabled={nextDisabled} onClick={onNext}><ChevronRight size={18} aria-hidden /></Button>
      {/* laid out even on the current period (just hidden), so the arrows don't jump when it comes and goes;
          on a phone the label stretches to take up the room instead */}
      <Button variant="ghost" className={cx('min-h-11 flex-none', !onToday && 'invisible max-[640px]:hidden')} aria-hidden={!onToday || undefined}
        tabIndex={onToday ? undefined : -1} onClick={() => onToday?.()}>
        {todayLabel ?? tr('Today')}
      </Button>
    </div>
  );
}
