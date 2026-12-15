'use client';
import { Droplet } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, CardHeader, cx } from './ui';
import { usePlanner } from './PlannerProvider';
import { cycleOn, logPeriod, setCycle, unlogPeriod, useCycle } from '@/lib/journal';
import { daysBetween } from '@/lib/tracking';
import { shortDate } from '@/lib/dates';

/*
 * Cycle tracking, off until turned on and kept only on this device. The cycle is drawn as a
 * ring of paper beads: red for period days, green for the likely fertile days, today circled.
 */

export function CycleCard() {
  const { today, showToast } = usePlanner();
  const c = useCycle();
  const [edit, setEdit] = useState(false);
  const now = cycleOn(c, today);

  if (!c.on) {
    return (
      <Card aria-labelledby="cycle-title">
        <CardHeader title="Cycle" id="cycle-title" icon={Droplet} />
        <p className="m-0 text-[13px] leading-snug text-mute text-pretty">Track your period and see when the next one is likely. It stays on this device and is never sent anywhere.</p>
        <Button className="mt-3" onClick={() => setCycle({ on: true })}>Track my cycle</Button>
      </Card>
    );
  }

  const len = now?.len ?? c.length;
  const R = 62, beads = Array.from({ length: len }, (_, i) => i + 1);
  const ov = len - 14;
  const last = c.starts.at(-1);

  return (
    <Card aria-labelledby="cycle-title">
      <CardHeader title="Cycle" id="cycle-title" icon={Droplet} meta={now ? `day ${now.day} of ${now.len}` : undefined}>
        <Button variant="link" className="text-[13px]!" onClick={() => setEdit(e => !e)} aria-expanded={edit}>{edit ? 'Done' : 'Settings'}</Button>
      </CardHeader>

      <div className="flex items-center gap-4 max-[400px]:flex-col">
        <svg width="150" height="150" viewBox="-80 -80 160 160" role="img" aria-label={now ? `Day ${now.day} of a ${now.len} day cycle` : 'No period logged yet'} className="flex-none">
          <defs>
            <radialGradient id="cy-red" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#f08a84" /><stop offset="1" stopColor="#a8231d" /></radialGradient>
            <radialGradient id="cy-green" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#bfe5b5" /><stop offset="1" stopColor="#4f9a57" /></radialGradient>
            <radialGradient id="cy-paper" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#fffdf7" /><stop offset="1" stopColor="#ddd3c2" /></radialGradient>
            <filter id="cy-sh" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx=".4" dy="1.1" stdDeviation=".8" floodColor="#3a2a1a" floodOpacity=".35" /></filter>
          </defs>
          <circle r={R} fill="none" stroke="#d8ccb8" strokeWidth="1" strokeDasharray="1 3" />
          {beads.map(d => {
            const a = ((d - 1) / len) * Math.PI * 2 - Math.PI / 2;
            const period = d <= c.period, fertile = d >= ov - 5 && d <= ov + 1;
            const isNow = now?.day === d;
            return (
              <g key={d} transform={`translate(${Math.cos(a) * R} ${Math.sin(a) * R})`} filter="url(#cy-sh)">
                <circle r={d === ov ? 6.4 : 5.2} fill={period ? 'url(#cy-red)' : fertile ? 'url(#cy-green)' : 'url(#cy-paper)'} />
                {isNow && <circle r="9" fill="none" stroke="#2a2620" strokeWidth="1.6" />}
              </g>
            );
          })}
          <text y="-4" textAnchor="middle" style={{ fontFamily: 'var(--font-fraunces), serif' }} fontWeight="700" fontSize="30" fill="#2a2620">{now ? now.day : '–'}</text>
          <text y="16" textAnchor="middle" style={{ fontFamily: 'var(--font-figtree), sans-serif' }} fontSize="10.5" fill="#6a6155">{now ? (now.inPeriod ? 'period' : now.fertile ? 'fertile window' : 'cycle day') : 'not logged'}</text>
        </svg>

        <div className="grid min-w-0 gap-2 text-[13px] leading-snug">
          {now ? (
            <p className="m-0 text-ink">
              Next period in about <b>{daysBetween(today, now.nextStart)} days</b>
              <span className="block text-mute">{shortDate(now.nextStart)}</span>
            </p>
          ) : (
            <p className="m-0 text-mute">Log the first day of your period to start.</p>
          )}
          <Button
            variant="primary"
            onClick={() => {
              logPeriod(today);
              showToast('Period logged for today', { label: 'Undo', run: () => unlogPeriod(today) });
            }}
            disabled={last === today}
          >
            {last === today ? 'Logged today' : 'Period started today'}
          </Button>
          <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-[11.5px] text-mute">
            <li className="flex items-center gap-1"><i className="size-2.5 rounded-full bg-[#c0392b]" />Period</li>
            <li className="flex items-center gap-1"><i className="size-2.5 rounded-full bg-[#6fb36f]" />Likely fertile</li>
          </ul>
        </div>
      </div>

      {edit && (
        <div className="mt-4 grid gap-3 border-t border-line pt-3 text-[13px]">
          <label className="flex items-center justify-between gap-3">Usual cycle length
            <input type="number" min={21} max={40} value={c.length} onChange={e => setCycle({ length: Math.max(21, Math.min(40, Number(e.target.value) || 28)) })} className="min-h-9 w-20 rounded-[10px] border border-line bg-soft px-2 text-base tabular-nums" />
          </label>
          <label className="flex items-center justify-between gap-3">Period length (days)
            <input type="number" min={2} max={8} value={c.period} onChange={e => setCycle({ period: Math.max(2, Math.min(8, Number(e.target.value) || 5)) })} className="min-h-9 w-20 rounded-[10px] border border-line bg-soft px-2 text-base tabular-nums" />
          </label>
          {c.starts.length > 0 && (
            <div>
              <p className="m-0 mb-1 text-mute">Logged starts</p>
              <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                {c.starts.slice(-6).reverse().map(s => (
                  <li key={s}>
                    <button type="button" onClick={() => unlogPeriod(s)} title="Remove" className="cursor-pointer rounded-full border border-line bg-soft px-2.5 py-1 text-[12px] hover:border-ink">{shortDate(s)} ×</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Button variant="ghost" className={cx('justify-self-start')} onClick={() => setCycle({ on: false })}>Turn off cycle tracking</Button>
        </div>
      )}
      <p className="m-0 mt-3 text-[11.5px] leading-snug text-mute">An estimate from the dates you log. Not for birth control or medical advice.</p>
    </Card>
  );
}
