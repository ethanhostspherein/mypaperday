'use client';

import { useRef } from 'react';
import { COLORS, type Color } from './PlannerProvider';
import { NOTE_BG, cx } from './ui';

/** Colour picker as a proper radio group: one tab stop, arrow keys move the choice. */
export function Swatches({ value, onChange, label }: { value: Color; onChange: (c: Color) => void; label: string }) {
  const group = useRef<HTMLDivElement>(null);
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = COLORS[(COLORS.indexOf(value) + step + COLORS.length) % COLORS.length];
    onChange(next);
    group.current?.querySelector<HTMLElement>(`[data-c="${next}"]`)?.focus();
  };
  return (
    <div className="flex gap-2" role="radiogroup" aria-label={label} ref={group} onKeyDown={onKeyDown}>
      {COLORS.map(c => (
        <button
          key={c}
          type="button"
          role="radio"
          data-c={c}
          aria-checked={c === value}
          aria-label={c}
          tabIndex={c === value ? 0 : -1}
          onClick={() => onChange(c)}
          className={cx(
            // the ::before widens the hit area without growing the dot
            'relative size-6 cursor-pointer rounded-full border-2 border-panel p-0 transition-[box-shadow,transform] duration-150 ease-out before:absolute before:-inset-3 before:content-[""] focus-visible:rounded-full',
            NOTE_BG[c],
            c === value ? 'scale-[1.08] shadow-[0_0_0_2px_var(--ink)] motion-reduce:scale-100' : 'shadow-[0_0_0_1px_var(--line)]',
          )}
        />
      ))}
    </div>
  );
}
