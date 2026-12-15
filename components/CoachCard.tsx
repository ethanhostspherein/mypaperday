'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, Check as CheckMark, Sparkles } from 'lucide-react';
import { Button, Card, CardHeader } from './ui';
import { usePlanner } from './PlannerProvider';
import { useAccount } from '@/lib/sync';
import { usePrefs } from '@/lib/prefs';
import { CHECKINS } from '@/lib/wellbeing';
import { COUNTDOWNS, JOURNAL } from '@/lib/tracking';
import { addDays, dateKey, pad, parseKey, shortDate } from '@/lib/dates';
import { t } from '@/lib/motion';

/*
 * The coach: ask a planning question, get a short answer on an index card, with notes worth adding.
 * Answered by Claude on the server; only shown when the coach is switched on there.
 */

type Answer = { reply: string; suggestions: { text: string; date: string; time: string }[] };
type Status = { configured: boolean; signedIn: boolean; left: number; limit: number };

const CHIPS = [
  { ask: 'plan', label: 'Plan my day' },
  { ask: 'overwhelmed', label: 'I’m overwhelmed' },
  { ask: 'week', label: 'Review my week' },
] as const;

/** A compact picture of the planner around today: what the coach reads. */
function usePlannerContext(day: string) {
  const { notesOn, priorityOn } = usePlanner();
  return () => {
    const d = parseKey(day);
    const days: Record<string, unknown> = {};
    for (let i = -7; i <= 7; i++) {
      const k = dateKey(addDays(d, i));
      const list = notesOn(k);
      if (!list.length) continue;
      const pri = priorityOn(k)?.id;
      days[k] = list.slice(0, 25).map(n => ({ text: n.text.slice(0, 120), ...(n.time ? { time: n.time } : {}), ...(n.done ? { done: true } : {}), ...(n.id === pri ? { priority: true } : {}) }));
    }
    const back = (o: Record<string, unknown>) =>
      Object.fromEntries(Object.entries(o).filter(([k]) => k <= day && k >= dateKey(addDays(d, -7))));
    const now = new Date();
    return {
      today: day,
      weekday: d.toLocaleDateString('en-GB', { weekday: 'long' }),
      now: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
      notes: days,
      checkins: back(CHECKINS.get()),
      journal: Object.fromEntries(Object.entries(back(JOURNAL.get())).map(([k, v]) => [k, String(v).slice(0, 200)])),
      countdowns: COUNTDOWNS.get().filter(c => c.date >= day && c.date <= dateKey(addDays(d, 45))).slice(0, 8).map(c => ({ title: c.title, date: c.date })),
    };
  };
}

export function CoachCard({ day }: { day: string }) {
  const account = useAccount();
  const { lang } = usePrefs();
  const { addNote, notes, showToast } = usePlanner();
  const context = usePlannerContext(day);
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [added, setAdded] = useState<number[]>([]);

  useEffect(() => {
    fetch('/api/coach', { cache: 'no-store' }).then(r => r.json()).then(setStatus).catch(() => {});
  }, [account.user?.id]);

  if (!status?.configured) return null;

  const ask = async (kind: string, q = '') => {
    if (busy) return;
    setBusy(kind); setError(''); setAdded([]);
    try {
      const r = await fetch('/api/coach', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ask: kind, text: q, context: context(), lang }) });
      const d = await r.json().catch(() => ({}));
      if (typeof d.left === 'number') setStatus(s => s && { ...s, left: d.left });
      if (!r.ok) { setError(d.error || 'The coach couldn’t answer just now.'); return; }
      setAnswer(d); if (kind === 'free') setText('');
    } catch {
      setError('You seem to be offline. The coach needs a connection.');
    } finally {
      setBusy(null);
    }
  };

  const add = (i: number) => {
    const s = answer!.suggestions[i];
    if (notes.some(n => n.text === s.text && n.date === s.date)) return setAdded(a => [...a, i]);
    addNote({ text: s.text, date: s.date, time: s.time, color: 'green' });
    setAdded(a => [...a, i]);
    showToast(`Added “${s.text}”`);
  };

  const signedIn = !!account.user;
  const out = signedIn && status.left <= 0;

  return (
    <Card aria-labelledby="coach-title">
      <CardHeader title="Your coach" id="coach-title" icon={Sparkles} meta={signedIn ? `${status.left} of ${status.limit} left today` : undefined} />
      {!signedIn ? (
        <p className="m-0 text-[13px] leading-snug text-mute text-pretty">
          Plan your day, lighten a heavy one or look back on your week with a coach that reads your planner. Sign in from Settings (top right) to start; it’s free, {status.limit} questions a day.
        </p>
      ) : (
        <div className="grid gap-3">
          <div className="flex flex-wrap gap-2">
            {CHIPS.map(c => (
              <Button key={c.ask} disabled={!!busy || out} onClick={() => ask(c.ask)} className="text-[13px]!">
                {busy === c.ask ? 'Thinking…' : c.label}
              </Button>
            ))}
          </div>
          <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (text.trim()) ask('free', text); }}>
            <input value={text} onChange={e => setText(e.target.value)} maxLength={500} disabled={out} placeholder="Or ask anything about your plans…" aria-label="Ask the coach"
              className="min-h-10 min-w-0 flex-1 rounded-full border border-line bg-soft px-4 text-sm text-ink outline-none transition-[border-color,box-shadow] focus:border-acc focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--acc)_20%,transparent)]" />
            <Button type="submit" variant="primary" disabled={!!busy || out || !text.trim()}>{busy === 'free' ? 'Thinking…' : 'Ask'}</Button>
          </form>
          {error && <p role="alert" className="m-0 text-[13px] text-[#b3412e]">{error}</p>}
          <AnimatePresence mode="wait">
            {answer && (
              <motion.figure key={answer.reply} initial={{ opacity: 0, y: 8, rotate: 0 }} animate={{ opacity: 1, y: 0, rotate: -0.5, transition: t.base }} exit={{ opacity: 0, y: -4 }}
                className="relative m-0 mt-1 rounded-[3px] bg-[#fffdf6] px-5 pt-4 pb-4 text-[#2f2a24] shadow-[0_1px_1px_#0000000f,0_8px_18px_-8px_#4a3a2266] [background-image:linear-gradient(#e9a3a0,#e9a3a0),repeating-linear-gradient(transparent_0_25px,#b9cfe266_25px_26px)] [background-position:0_38px,0_12px] [background-repeat:no-repeat,repeat] [background-size:100%_1.5px,100%_100%]">
                {/* a strip of tape holding the index card down */}
                <span aria-hidden className="absolute -top-2.5 left-1/2 h-5 w-20 -translate-x-1/2 rotate-[1.5deg] bg-[#f3e6b8b3] shadow-[0_1px_2px_#0000001a] [clip-path:polygon(3%_0,97%_4%,100%_100%,0_96%)]" />
                <figcaption className="font-sans text-[10.5px] font-semibold tracking-[0.12em] text-[#9a8d76] uppercase">From your coach · {shortDate(day)}</figcaption>
                <p className="m-0 mt-3 font-[family-name:var(--font-kalam)] text-[16.5px] leading-[26px] whitespace-pre-line">{answer.reply}</p>
                {answer.suggestions.length > 0 && (
                  <ul className="m-0 mt-3 grid list-none gap-1.5 p-0">
                    {answer.suggestions.map((s, i) => {
                      const done = added.includes(i);
                      return (
                        <li key={i} className="flex items-center gap-2 rounded-lg bg-[#eef4e6] px-2.5 py-1.5 text-[13px] text-[#2f3a26]">
                          <span className="min-w-0 flex-1 truncate">{s.text}</span>
                          <span className="flex-none text-[11.5px] text-[#6a7660] tabular-nums">{s.date === day ? 'Today' : shortDate(s.date)}{s.time && ` · ${s.time}`}</span>
                          <button type="button" onClick={() => add(i)} disabled={done} aria-label={done ? `Added ${s.text}` : `Add ${s.text}`}
                            className="grid size-7 flex-none cursor-pointer place-items-center rounded-full border border-[#b9c9a6] bg-white text-[#3f6b2c] transition-colors hover:bg-[#f6faf1] disabled:cursor-default disabled:border-transparent disabled:bg-[#3f9d63] disabled:text-white">
                            {done ? <CheckMark width={14} height={14} /> : <Plus width={14} height={14} />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </motion.figure>
            )}
          </AnimatePresence>
          <p className="m-0 text-[11.5px] leading-snug text-mute">Your notes, check-ins and journal lines from around this week are sent to Claude (Anthropic) to answer. Not medical advice.</p>
        </div>
      )}
    </Card>
  );
}
