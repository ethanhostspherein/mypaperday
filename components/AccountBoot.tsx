'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { usePlanner } from './PlannerProvider';
import { Button } from './ui';
import { startSync } from '@/lib/sync';
import { fromStart, parseIcs, type CalItem } from '@/lib/ics';
import { REPEAT_LABEL } from '@/lib/repeat';
import { addDays, dateKey, shortDate } from '@/lib/dates';
import { t } from '@/lib/motion';

/*
 * Starts sync, says how sign-in went, and shows the calendar import dialog: for events coming
 * back from Google (?calendar=…) or from an .ics file picked in Settings (the mypaperday:ics event).
 */

export function AccountBoot() {
  const { ready, showToast, addNote, notes } = usePlanner();
  const [items, setItems] = useState<CalItem[] | null>(null);

  useEffect(() => { startSync(); }, []);

  useEffect(() => {
    if (!ready) return;
    const url = new URL(location.href);
    const signin = url.searchParams.get('signin');
    const cal = url.searchParams.get('calendar');
    if (signin) showToast(signin === 'ok' ? 'Signed in. Your notes now sync across devices.' : 'Sign-in didn’t finish. Please try again.');
    if (cal === 'failed') showToast('Couldn’t read Google Calendar. Please try again.');
    else if (cal)
      fetch(`/api/calendar/pending?id=${encodeURIComponent(cal)}`).then(r => (r.ok ? r.json() : null)).then(d => {
        if (!d?.events) return showToast('That import has expired. Please try again.');
        setItems((d.events as { title: string; start: string; allDay: boolean }[]).map(e => ({ title: e.title, ...fromStart(e.start, e.allDay) })));
      }).catch(() => {});
    if (signin || cal) {
      url.searchParams.delete('signin'); url.searchParams.delete('calendar');
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
    const onIcs = (e: Event) => {
      const text = (e as CustomEvent<string>).detail;
      const list = parseIcs(text, dateKey(addDays(new Date(), -1)));
      if (!list.length) showToast('No upcoming events in that file.'); else setItems(list);
    };
    addEventListener('mypaperday:ics', onIcs);
    return () => removeEventListener('mypaperday:ics', onIcs);
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // events already on the calendar (same title, same day) aren't added twice
  const have = new Set(notes.map(n => `${n.text}|${n.date}`));
  const fresh = items?.filter(i => !have.has(`${i.title}|${i.date}`)) ?? [];

  const add = () => {
    for (const i of fresh) addNote({ text: i.title, date: i.date, time: i.time, color: 'blue', project: 'Calendar', ...(i.repeat ? { repeat: i.repeat } : {}) });
    showToast(`Added ${fresh.length} ${fresh.length === 1 ? 'event' : 'events'} to your calendar`);
    setItems(null);
  };

  return (
    <AnimatePresence>
      {items && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-[#1a1510a6] p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={e => { if (e.target === e.currentTarget) setItems(null); }}>
          <motion.div role="dialog" aria-modal="true" aria-labelledby="imp-title" className="paper-grain grid max-h-[80dvh] w-full max-w-[460px] grid-rows-[auto_minmax(0,1fr)_auto] gap-3 rounded-2xl bg-panel p-5 shadow-card"
            initial={{ y: 14, scale: 0.98 }} animate={{ y: 0, scale: 1, transition: t.base }} exit={{ y: 8, opacity: 0 }}
            onKeyDown={e => { if (e.key === 'Escape') setItems(null); }}>
            <div>
              <h2 id="imp-title" className="m-0 font-serif text-[22px] font-bold">Bring in your calendar</h2>
              <p className="m-0 mt-1 text-[13px] text-mute">
                {fresh.length ? `${fresh.length} upcoming ${fresh.length === 1 ? 'event' : 'events'} will be added as blue notes.` : 'Everything here is already on your calendar.'}
                {items.length > fresh.length && ` ${items.length - fresh.length} already there.`}
              </p>
            </div>
            <ul className="m-0 list-none overflow-y-auto rounded-xl border border-line p-0">
              {fresh.slice(0, 100).map((i, n) => (
                <li key={n} className="flex items-baseline gap-3 border-b border-line px-3 py-2 text-sm last:border-b-0">
                  <span className="w-[118px] flex-none whitespace-nowrap text-[12px] text-mute tabular-nums">{shortDate(i.date)}{i.time && ` · ${i.time}`}</span>
                  <span className="min-w-0 flex-1 truncate">{i.title}</span>
                  {i.repeat && <span className="flex-none text-[11px] text-mute">{REPEAT_LABEL[i.repeat]}</span>}
                </li>
              ))}
              {fresh.length > 100 && <li className="px-3 py-2 text-[12px] text-mute">and {fresh.length - 100} more</li>}
            </ul>
            <div className="flex justify-end gap-2">
              <Button onClick={() => setItems(null)}>Cancel</Button>
              <Button variant="primary" disabled={!fresh.length} onClick={add} autoFocus>Add {fresh.length || ''} to calendar</Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
