'use client';

import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X, CalendarClock } from 'lucide-react';
import { usePlanner } from './PlannerProvider';
import { PlusIcon } from './Icons';
import { Button, Card, CardHeader, cx } from './ui';
import { useHolidays } from '@/lib/daily';
import { addCountdown, daysBetween, nextYearly, removeCountdown, useCountdowns } from '@/lib/tracking';
import { Mark, festivalKind, type MarkKind } from './Marks';
import { addDays, dateKey, parseKey, shortDate } from '@/lib/dates';
import { t } from '@/lib/motion';

/** "Coming up": the person's own countdowns and birthdays, the next public holiday and the next festival. */

type Row = { id: string; title: string; date: string; days: number; holiday?: boolean; mark?: MarkKind | null; turns?: number; yearly?: boolean };
const LIMIT = 4;

export function Countdowns() {
  const { today, showToast } = usePlanner();
  const list = useCountdowns();
  const now = parseKey(today);
  const y = now.getFullYear();
  // December looks into next year too, for the next holiday
  const { on } = useHolidays(now.getMonth() === 11 ? [y, y + 1] : [y]);
  const [all, setAll] = useState(false);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [yearly, setYearly] = useState(false);
  const addBtn = useRef<HTMLButtonElement>(null);

  // the next public holiday, and the next festival if that's a different day
  const { next, fest } = useMemo(() => {
    const end = new Date(now.getMonth() === 11 ? y + 1 : y, 11, 31);
    let next: { k: string; name: string } | null = null, fest: { k: string; name: string } | null = null;
    for (let d = now; d <= end && !(next && fest); d = addDays(d, 1)) {
      const k = dateKey(d);
      const list = on(k);
      const h = list.find(x => x.public);
      if (h && !next) next = { k, name: h.name };
      const f = list.find(x => festivalKind(x.name));
      if (f && !fest && f !== h) fest = { k, name: f.name };
    }
    return { next, fest };
  }, [on, today]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows: Row[] = [
    ...list.map((c): Row => {
      if (!c.yearly) return { ...c, days: daysBetween(today, c.date) };
      const k = nextYearly(c.date, today);
      const turns = Number(k.slice(0, 4)) - Number(c.date.slice(0, 4));
      return { ...c, date: k, days: daysBetween(today, k), mark: 'cake', turns: turns > 0 ? turns : undefined };
    }),
    ...(next ? [{ id: 'holiday', title: next.name, date: next.k, days: daysBetween(today, next.k), holiday: true, mark: festivalKind(next.name) }] : []),
    ...(fest && fest.k !== next?.k ? [{ id: 'festival', title: fest.name, date: fest.k, days: daysBetween(today, fest.k), holiday: true, mark: festivalKind(fest.name) }] : []),
  ].filter(r => r.days >= 0).sort((a, b) => a.days - b.days || Number(!!b.holiday) - Number(!!a.holiday));
  const shown = all ? rows : rows.slice(0, LIMIT);

  const close = () => { setAdding(false); setTitle(''); setDate(''); setYearly(false); requestAnimationFrame(() => addBtn.current?.focus()); };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    addCountdown(title, date, yearly);
    close();
  };
  const remove = (r: Row) => {
    removeCountdown(r.id);
    const c = list.find(x => x.id === r.id);
    showToast(`Removed “${r.title}”`, { label: 'Undo', run: () => c && addCountdown(c.title, c.date, c.yearly) });
  };

  return (
    <Card aria-labelledby="countdowns-title">
      <CardHeader title="Coming up" id="countdowns-title" icon={CalendarClock}>
        {!adding && (
          <Button ref={addBtn} variant="link" className="no-underline! font-semibold text-acc-strong! hover:underline! pointer-coarse:min-h-10" onClick={() => setAdding(true)}>
            <PlusIcon width={12} height={12} />Countdown
          </Button>
        )}
      </CardHeader>

      <AnimatePresence initial={false}>
        {adding && (
          <motion.form
            key="add"
            onSubmit={save}
            onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } }}
            className="overflow-hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1, transition: t.base }}
            exit={{ height: 0, opacity: 0, transition: t.exit }}
          >
            <div className="grid gap-2 pb-3">
              <input
                autoFocus
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder={yearly ? 'Whose birthday, or which anniversary?' : 'What are you counting down to?'}
                aria-label="Countdown title"
                maxLength={60}
                className="min-h-10 w-full min-w-0 rounded-[10px] border border-line bg-soft px-3 text-base"
              />
              <div className="flex gap-2">
                <input
                  type="date"
                  value={date}
                  min={yearly ? undefined : today}
                  onChange={e => setDate(e.target.value)}
                  aria-label="Date"
                  className="min-h-10 min-w-0 flex-1 rounded-[10px] border border-line bg-soft px-3 text-base tabular-nums"
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="mr-auto flex min-h-10 cursor-pointer items-center gap-2 text-[13px] text-mute">
                  <input type="checkbox" checked={yearly} onChange={e => setYearly(e.target.checked)} className="size-4 accent-[var(--acc)]" />
                  <Mark kind="cake" size={16} />Every year (birthday)
                </label>
                <Button type="button" onClick={close}>Cancel</Button>
                <Button variant="primary" type="submit" disabled={!title.trim() || !date}>Save</Button>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {rows.length === 0 ? (
        !adding && <p className="m-0 text-[13px] text-mute">Nothing to count down to yet.</p>
      ) : (
        <ul className="m-0 grid list-none p-0">
          <AnimatePresence initial={false}>
            {shown.map(r => (
              <motion.li
                key={r.id}
                layout="position"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0, transition: t.base }}
                exit={{ opacity: 0, transition: t.exit }}
                transition={{ layout: t.layout }}
                className="group/cd flex min-h-12 items-center gap-3 border-b border-line py-1.5 last:border-b-0"
              >
                <span className="flex w-[52px] flex-none flex-col items-center text-acc-strong">
                  {r.days > 1 ? (
                    <>
                      <b className="text-[24px] leading-none font-extrabold tracking-[-.03em] tabular-nums">{r.days}</b>
                      <small className="text-[11px] leading-4 font-semibold text-mute">days</small>
                    </>
                  ) : (
                    <b className="text-[13px] leading-5 font-bold">{r.days === 0 ? 'Today' : 'Tomorrow'}</b>
                  )}
                </span>
                <span className="grid min-w-0 flex-1 leading-5">
                  <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium">{r.mark && <Mark kind={r.mark} size={17} />}<span className="truncate">{r.title}</span></span>
                  <small className="flex items-center gap-1.5 text-xs leading-4 text-mute tabular-nums">
                    {shortDate(r.date)}
                    {r.turns && <span>· turns {r.turns}</span>}
                    {r.holiday && <span className="rounded-full bg-acc-strong/12 px-1.5 text-[10px] leading-4 font-semibold text-acc-strong">{r.id === 'festival' ? 'Festival' : 'Holiday'}</span>}
                  </small>
                </span>
                {!r.holiday && (
                  <Button
                    variant="icon-sm"
                    aria-label={`Remove countdown: ${r.title}`}
                    title="Remove"
                    onClick={() => remove(r)}
                    className={cx(
                      'flex-none border-transparent! bg-transparent! text-mute hover:text-ink pointer-coarse:size-10',
                      'opacity-0 group-hover/cd:opacity-100 group-focus-within/cd:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100 [@media(hover:none)]:opacity-100',
                    )}
                  >
                    <X aria-hidden size={14} />
                  </Button>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
      {rows.length > LIMIT && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(a => !a)}
          className="mt-2 min-h-8 cursor-pointer border-0 bg-transparent p-0 text-[13px] font-semibold text-acc-strong underline-offset-[3px] hover:underline pointer-coarse:min-h-10"
        >
          {all ? 'Show fewer' : `Show all (${rows.length})`}
        </button>
      )}
    </Card>
  );
}
