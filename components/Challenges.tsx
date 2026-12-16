'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X, Trophy } from 'lucide-react';
import { Button, Card, CardHeader, cx } from './ui';
import { Sticker } from './Stickers';
import { usePlanner } from './PlannerProvider';
import { useWater } from '@/lib/wellbeing';
import {
  CHALLENGE_IDEAS, challengeDays, endChallenge, isDone, startChallenge, toggleTick, useChallenges, useHealth,
  type Challenge,
} from '@/lib/health';
import { seeded, todayKey } from '@/lib/dates';
import { t } from '@/lib/motion';

/*
 * 30-day challenges as a sticker chart: a printed card of numbered boxes, and a vinyl sticker
 * pressed into each day you kept it. Challenges tied to a tracker (water, steps, reading, sleep)
 * stick their own sticker when the day's log meets the goal.
 */

const AUTO_NOTE = { water: 'from your water', steps: 'from your steps', pages: 'from your reading', sleep: 'from your sleep', phone: 'from your bedtime tick', move: 'from your workouts' } as const;

function Chart({ c, today }: { c: Challenge; today: string }) {
  const h = useHealth();
  useWater(); // re-check water-based challenges when water changes
  const days = challengeDays(c);
  const done = days.filter(d => d <= today && isDone(c, d, h)).length;
  const dayN = Math.min(c.length, days.indexOf(today) + 1 || (today > days[days.length - 1] ? c.length : 0));
  const over = today > days[days.length - 1];
  const rnd = seeded(c.id.split('').reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7));

  return (
    <div className="rounded-xl bg-[#fffdf6] p-3 shadow-[0_1px_0_#fff_inset,0_6px_14px_-10px_#0007] ring-1 ring-[#e7dfcb]">
      <div className="mb-2 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="m-0 font-hand text-[21px] leading-tight text-[#2b2a33]">{c.title}</p>
          <p className="m-0 text-[12px] text-mute tabular-nums">
            {over ? `Finished · ${done} of ${c.length} days` : `Day ${dayN} of ${c.length} · ${done} kept`}
            {c.auto && ` · fills in ${AUTO_NOTE[c.auto]}`}
          </p>
        </div>
        <button type="button" aria-label={`Stop the challenge “${c.title}”`} onClick={() => { if (confirm(`Stop “${c.title}”? It leaves your list; the stickers you earned stay in your records.`)) endChallenge(c.id, todayKey()); }}
          className="grid size-8 flex-none place-items-center rounded-full text-mute hover:bg-soft"><X size={14} /></button>
      </div>
      <div className="grid grid-cols-10 gap-[3px]" role="group" aria-label={`${c.title}: days`}>
        {days.map((d, i) => {
          const on = d <= today && isDone(c, d, h);
          const future = d > today;
          const auto = on && !c.ticks.includes(d);
          const tilt = (rnd() - 0.5) * 34;
          return (
            <button key={d} type="button" disabled={future || auto}
              aria-pressed={on} aria-label={`Day ${i + 1}${on ? ', kept' : ''}${auto ? ` (${AUTO_NOTE[c.auto!]})` : ''}`}
              title={auto ? `Kept, ${AUTO_NOTE[c.auto!]}` : undefined}
              onClick={() => toggleTick(c.id, d)}
              className={cx('relative aspect-square cursor-pointer rounded-[3px] border border-[#d9cfb6] bg-transparent p-0 disabled:cursor-default',
                d === today && 'border-[1.5px] border-acc-strong', future && 'opacity-60')}>
              <span className="absolute top-[2px] left-[3px] text-[8.5px] leading-none font-semibold text-[#a59a80] tabular-nums">{i + 1}</span>
              <AnimatePresence>
                {on && (
                  <motion.span className="absolute inset-0 grid place-items-center"
                    initial={{ scale: 1.6, opacity: 0, rotate: tilt - 20 }} animate={{ scale: 1, opacity: 1, rotate: tilt }} exit={{ scale: 0.6, opacity: 0, transition: t.exit }}
                    transition={{ type: 'spring', stiffness: 520, damping: 22 }}>
                    <Sticker id={c.sticker} size={20} className="max-w-[78%]" />
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ChallengesCard() {
  const { today } = usePlanner();
  const list = useChallenges().list.filter(c => !c.ended);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const shown = list.filter(c => challengeDays(c).at(-1)! >= today || c.start > today).concat(list.filter(c => challengeDays(c).at(-1)! < today)).slice(0, 6);

  return (
    <Card aria-labelledby="chal-title">
      <CardHeader title="30-day challenges" id="chal-title" icon={Trophy} meta={list.length ? `${list.length} going` : undefined}>
        <Button variant="ghost" onClick={() => setAdding(a => !a)} aria-expanded={adding}>{adding ? 'Close' : 'New challenge'}</Button>
      </CardHeader>

      <AnimatePresence initial={false}>
        {(adding || !list.length) && (
          <motion.div key="add" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={t.base} className="overflow-hidden">
            <p className="m-0 mb-2 text-[13px] text-mute">Pick one to start today. You get a sticker for every day you keep it.</p>
            <div className="flex flex-wrap gap-1.5">
              {CHALLENGE_IDEAS.filter(i => !list.some(c => c.title === i.title)).map(i => (
                <button key={i.title} type="button" onClick={() => { startChallenge(i.title, today, i.auto, i.sticker); setAdding(false); }}
                  className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-panel py-1 pr-3 pl-1.5 text-[13px] font-medium hover:bg-soft">
                  <Sticker id={i.sticker} size={20} />{i.title}
                </button>
              ))}
            </div>
            <form className="mt-2 flex gap-2" onSubmit={e => { e.preventDefault(); startChallenge(title, today, undefined, 'star'); setTitle(''); setAdding(false); }}>
              <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Or your own challenge" aria-label="Your own challenge"
                className="min-h-10 min-w-0 flex-1 rounded-full border border-line bg-soft px-4 text-[14px] placeholder:text-mute focus:border-acc focus:bg-panel focus:outline-0" />
              <Button variant="primary" type="submit" disabled={!title.trim()}>Start</Button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {list.length > 0 && (
        <div className={cx('grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] items-start gap-3', adding && 'mt-4')}>
          {shown.map(c => <Chart key={c.id} c={c} today={today} />)}
        </div>
      )}
    </Card>
  );
}
