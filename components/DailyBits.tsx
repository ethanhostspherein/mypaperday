'use client';
import { CloudMoon, Moon } from 'lucide-react';
import { cx } from './ui';
import { wmo } from '@/lib/wmo';
import { setJournal, useJournal } from '@/lib/tracking';
import type { DayWeather, Holiday } from '@/lib/sources';
import { shortDate } from '@/lib/dates';

/*
 * Small pieces shared by the calendar, the Today panel, the day card and the diary.
 */

/** Icon plus high (and optionally low) for one day. `size` is the icon's size in px. */
export function WeatherBadge({ w, size = 14, low = false, label = false, className }: {
  w: DayWeather | undefined; size?: number; low?: boolean; label?: boolean; className?: string;
}) {
  if (!w) return null;
  const { label: text, Icon } = wmo(w.code);
  return (
    <span className={cx('inline-flex items-center gap-1 tabular-nums', className)} title={`${text}, ${w.hi}° / ${w.lo}°${w.rain >= 30 ? `, ${w.rain}% rain` : ''}`}>
      <Icon size={size} strokeWidth={2} aria-hidden="true" className="shrink-0" />
      <span className="sr-only">{text}, high </span>
      <span>{w.hi}°</span>
      {low && <><span className="sr-only">, low </span><span className="opacity-60">{w.lo}°</span></>}
      {label && <span className="truncate">· {text}</span>}
    </span>
  );
}

/** A holiday's name, coral for public holidays, quiet for observances. */
export function HolidayTag({ h, className }: { h: Holiday; className?: string }) {
  return (
    <span className={cx('truncate', h.public ? 'font-semibold text-acc-strong' : 'text-mute', className)}
      title={`${h.name}${h.public ? ' (public holiday)' : ''}`}>
      {h.name}
    </span>
  );
}

/** The one-line journal for a day, written in hand. Saves as you type. */
export function JournalLine({ day, className, placeholder = 'How did today go?' }: { day: string; className?: string; placeholder?: string }) {
  const journal = useJournal();
  return (
    <input
      value={journal[day] ?? ''}
      onChange={e => setJournal(day, e.target.value)}
      placeholder={placeholder}
      aria-label={`One line about ${shortDate(day)}`}
      maxLength={200}
      className={cx(
        'w-full min-w-0 border-0 bg-transparent p-0 font-hand text-[19px] leading-[1.2] text-ink outline-none placeholder:text-mute/70 focus-visible:outline-none',
        className,
      )}
    />
  );
}

/**
 * A weather icon that moves a little: the sun turns, clouds bob, rain and snow fall from the cloud,
 * a storm flickers. Still under reduced motion (see .wx in styles/base.css).
 */
export function WeatherIcon({ code, size = 16, night = false, className }: { code: number; size?: number; night?: boolean; className?: string }) {
  const { Icon } = wmo(code);
  const kind = code === 0 || code === 1 ? 'sun' : code === 2 ? 'partly'
    : code >= 95 ? 'storm' : (code >= 71 && code <= 77) || code === 85 || code === 86 ? 'snow'
    : code >= 51 && code <= 82 ? 'rain' : 'cloud';
  const NightIcon = night && (kind === 'sun' || kind === 'partly') ? (kind === 'sun' ? Moon : CloudMoon) : Icon;
  return (
    <span aria-hidden="true" className={cx('wx relative inline-grid shrink-0 place-items-center', className)} style={{ width: size, height: size }}>
      <span
        className="grid place-items-center"
        style={{
          animation: night && kind === 'sun' ? 'wx-sway 6s ease-in-out infinite'
            : kind === 'sun' ? 'sky-spin 14s linear infinite'
            : 'wx-bob 3.2s ease-in-out infinite',
        }}
      >
        <NightIcon size={size} strokeWidth={2} />
      </span>
      {(kind === 'rain' || kind === 'snow') && [0, 1, 2].map(i => (
        // small drops or flakes falling from the cloud's base
        <i key={i} className={cx('absolute rounded-full bg-current', kind === 'snow' ? 'size-[2px]' : 'h-[3px] w-px')}
          style={{ left: `${30 + i * 18}%`, top: '88%', animation: `wx-drop ${kind === 'snow' ? 1.8 : 0.9}s linear ${i * 0.3}s infinite` }} />
      ))}
    </span>
  );
}
