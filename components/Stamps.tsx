'use client';
import { Stamp } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Card, CardHeader } from './ui';
import { usePlanner } from './PlannerProvider';
import { useHabits, useJournal, bestRun } from '@/lib/tracking';
import { useCheckins, useRoutines, useWater } from '@/lib/wellbeing';
import { usePages, useStickers } from '@/lib/journal';

/*
 * Stamps you earn by using the planner, inked like a rubber stamp pressed onto paper:
 * double ring, lettering round the edge, a little uneven where the ink didn't take.
 */

type Glyph = 'pen' | 'flame' | 'drop' | 'hourglass' | 'book' | 'sun' | 'smile' | 'star' | 'check' | 'sticker' | 'grid' | 'moon';
type StampDef = { id: string; title: string; glyph: Glyph; ink: string; earned: boolean; hint: string };

const INK = { red: '#b3261e', blue: '#24489b', green: '#2d6a3e', purple: '#5b3a8c', brown: '#7a4a1e' };

export function useStamps(): StampDef[] {
  const { notes, sessions } = usePlanner();
  const habits = useHabits();
  const journal = useJournal();
  const pages = usePages();
  const checkins = useCheckins();
  const routines = useRoutines();
  const water = useWater();
  const stickers = useStickers();
  return useMemo(() => {
    const mine = notes.filter(n => !n.sample);
    const done = mine.filter(n => n.done).length + mine.reduce((a, n) => a + (n.doneOn?.length ?? 0), 0);
    const focusMin = sessions.reduce((a, s) => a + s.minutes, 0);
    const best = Math.max(0, ...habits.list.map(h => bestRun(habits, h.id)));
    const written = new Set([...Object.keys(journal), ...Object.keys(pages)]).size;
    const moods = Object.values(checkins).filter(c => c.mood).length;
    const checks = Object.values(checkins).filter(c => c.energy || c.sleep != null).length;
    const watered = Object.values(water.glasses).filter(n => n >= water.goal).length;
    const early = Object.values(routines.done).some(ids => routines.morning.length > 0 && routines.morning.every(m => ids.includes(m.id)));
    const stuck = Object.values(stickers).some(l => l.length > 0);
    return [
      { id: 'first', title: 'First note', glyph: 'pen', ink: INK.blue, earned: mine.length > 0, hint: 'Jot your first note' },
      { id: 'done50', title: 'Fifty done', glyph: 'check', ink: INK.green, earned: done >= 50, hint: `Tick off 50 notes (${Math.min(done, 50)}/50)` },
      { id: 'streak7', title: '7 day streak', glyph: 'flame', ink: INK.red, earned: best >= 7, hint: 'Keep a habit 7 days in a row' },
      { id: 'water', title: 'Well watered', glyph: 'drop', ink: INK.blue, earned: watered >= 7, hint: `Reach your water goal on 7 days (${Math.min(watered, 7)}/7)` },
      { id: 'focus1', title: 'First focus', glyph: 'hourglass', ink: INK.brown, earned: sessions.length > 0, hint: 'Finish a focus session' },
      { id: 'focus10', title: '10 hours deep', glyph: 'hourglass', ink: INK.purple, earned: focusMin >= 600, hint: `Focus for 10 hours in all (${Math.floor(focusMin / 60)}/10)` },
      { id: 'page7', title: 'A week of pages', glyph: 'book', ink: INK.brown, earned: written >= 7, hint: `Write on 7 days (${Math.min(written, 7)}/7)` },
      { id: 'page30', title: 'A month of pages', glyph: 'book', ink: INK.red, earned: written >= 30, hint: `Write on 30 days (${Math.min(written, 30)}/30)` },
      { id: 'early', title: 'Early bird', glyph: 'sun', ink: INK.red, earned: early, hint: 'Finish your whole morning routine' },
      { id: 'checkin', title: 'Checked in', glyph: 'smile', ink: INK.green, earned: checks >= 7, hint: `Check in on 7 mornings (${Math.min(checks, 7)}/7)` },
      { id: 'pixels', title: 'Colourful month', glyph: 'grid', ink: INK.purple, earned: moods >= 30, hint: `Colour in 30 days (${Math.min(moods, 30)}/30)` },
      { id: 'sticker', title: 'Sticker happy', glyph: 'sticker', ink: INK.blue, earned: stuck, hint: 'Put a sticker on a journal page' },
    ];
  }, [notes, sessions, habits, journal, pages, checkins, routines, water, stickers]);
}

function GlyphPath({ g }: { g: Glyph }) {
  switch (g) {
    case 'pen': return <path d="M-7 7l2-6 9-9 4 4-9 9zM2-6l4 4" />;
    case 'check': return <path d="M-8 0l5 5 11-11" />;
    case 'flame': return <path d="M0-10c5 5 7 9 5 13-1 3-3 5-5 5s-5-2-5-5c0-3 2-4 2-7 2 2 2 3 3 4 1-3 0-6 0-10z" />;
    case 'drop': return <path d="M0-10C5-3 7 1 7 4a7 7 0 0 1-14 0c0-3 2-7 7-14z" />;
    case 'hourglass': return <path d="M-6-9h12M-6 9h12M-5-9c0 6 9 6 9 9s-9 3-9 9M5-9c0 6-9 6-9 9s9 3 9 9" />;
    case 'book': return <path d="M0-6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V-7c-3-1-6-1-9 1zM0-6V8" />;
    case 'sun': return <path d="M0-4a4 4 0 1 1 0 8 4 4 0 1 1 0-8M0-11v3M0 8v3M-11 0h3M8 0h3M-8-8l2 2M6 6l2 2M-8 8l2-2M6-6l2-2" />;
    case 'smile': return <path d="M0-9a9 9 0 1 1 0 18 9 9 0 1 1 0-18M-4 2c2 3 6 3 8 0M-3.5-3h.1M3.5-3h.1" />;
    case 'grid': return <path d="M-8-8h16v16h-16zM-8-2.7h16M-8 2.7h16M-2.7-8v16M2.7-8v16" />;
    case 'sticker': return <path d="M-8-8h16v9l-7 7h-9zM1 8V1h7" />;
    case 'star': return <path d="M0-9l2.6 5.6 6 .7-4.5 4 1.3 6L0 4.2-5.4 7.3l1.3-6-4.5-4 6-.7z" />;
    case 'moon': return <path d="M3-9a9 9 0 1 0 6 13 7 7 0 1 1-6-13z" />;
  }
}

/**
 * `press` brings the stamp down onto the paper (a quick drop from above, 300ms ease-out) with the
 * ink spreading out into the fibres round its rim; `delay` staggers a row of them (ms).
 */
export function InkStamp({ s, size = 92, tilt = 0, press, delay = 0 }: { s: StampDef; size?: number; tilt?: number; press?: boolean; delay?: number }) {
  const id = useId().replace(/:/g, '');
  const top = s.title.toUpperCase();
  if (!s.earned) {
    // not yet: a faint pencil outline where the stamp will go
    return (
      <svg width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true">
        <circle r="44" fill="none" stroke="#a49a8a" strokeWidth="1.2" strokeDasharray="3 4" opacity=".7" />
        <text y="5" textAnchor="middle" style={{ fontFamily: 'var(--font-kalam), cursive' }} fontSize="18" fill="#a49a8a">?</text>
      </svg>
    );
  }
  return (
    <svg
      width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true"
      className={press ? 'stamp-ink stamp-press overflow-visible' : 'stamp-ink overflow-visible'}
      style={{ transform: `rotate(${tilt}deg)`, mixBlendMode: 'multiply', animationDelay: press ? `${delay}ms` : undefined }}
    >
      <defs>
        {/* ink that didn't quite take: speckles knocked out, edges a little rough */}
        <filter id={`${id}ink`} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed={s.id.length * 7} result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -5 3.4" result="holes" />
          <feComposite in="SourceGraphic" in2="holes" operator="in" result="speckled" />
          <feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="2" seed={s.id.length} result="w" />
          <feDisplacementMap in="speckled" in2="w" scale="2.2" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <path id={`${id}arc`} d="M-33 0a33 33 0 1 1 66 0" />
        <path id={`${id}arcb`} d="M-35 0a35 35 0 1 0 70 0" />
      </defs>
      {/* the ink bleeding a little into the paper as the stamp lands */}
      {press && <circle className="ink-spread" r="46" fill={s.ink} opacity="0" style={{ filter: 'blur(2px)' }} />}
      <g filter={`url(#${id}ink)`} fill="none" stroke={s.ink} opacity=".86">
        <circle r="45" strokeWidth="3" />
        <circle r="40" strokeWidth="1.2" />
        <circle r="20" strokeWidth="1.2" />
        <text fill={s.ink} stroke="none" style={{ fontFamily: 'var(--font-figtree), system-ui, sans-serif' }} fontWeight="800" fontSize={top.length > 13 ? 8.2 : 9.5} letterSpacing="1.4">
          <textPath href={`#${id}arc`} startOffset="50%" textAnchor="middle">{top}</textPath>
        </text>
        <text fill={s.ink} stroke="none" style={{ fontFamily: 'var(--font-figtree), system-ui, sans-serif' }} fontWeight="700" fontSize="6.4" letterSpacing="2.2">
          <textPath href={`#${id}arcb`} startOffset="50%" textAnchor="middle" dominantBaseline="hanging">★ MYPAPERDAY ★</textPath>
        </text>
        <g strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><GlyphPath g={s.glyph} /></g>
      </g>
    </svg>
  );
}

let stampsShown = false;
export function StampsCard() {
  const stamps = useStamps();
  const got = stamps.filter(s => s.earned).length;
  // Stamps press down the first time the sheet is seen after the app opens, one after another, and
  // again whenever one is newly earned while you watch. Otherwise they simply sit there, already inked.
  const [pressAll] = useState(() => !stampsShown);
  useEffect(() => { stampsShown = true; }, []);
  const had = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  useEffect(() => {
    const now = new Set(stamps.filter(s => s.earned).map(s => s.id));
    if (had.current) {
      const gained = [...now].filter(x => !had.current!.has(x));
      if (gained.length) setFresh(f => new Set([...f, ...gained]));
    }
    had.current = now;
  }, [stamps]);
  let order = 0;
  return (
    <Card aria-labelledby="stamps-title">
      <CardHeader title="Stamps" id="stamps-title" icon={Stamp} meta={`${got} of ${stamps.length}`} />
      <ul className="m-0 grid list-none grid-cols-4 gap-x-1 gap-y-2 p-0 max-[400px]:grid-cols-3">
        {stamps.map((s, i) => (
          <li key={s.id} className="grid justify-items-center gap-0.5 text-center" title={s.earned ? s.title : s.hint}>
            <InkStamp s={s} size={78} tilt={((i * 37) % 21) - 10}
              press={s.earned && (pressAll || fresh.has(s.id))} delay={fresh.has(s.id) ? 0 : 120 + 70 * (s.earned ? order++ : 0)} />
            <span className={s.earned ? 'text-sm leading-tight font-semibold text-ink' : 'text-sm leading-tight text-mute'}>
              {s.earned ? s.title : s.hint.replace(/ \(.*\)$/, '')}
            </span>
            <span className="sr-only">{s.earned ? 'earned' : 'not yet'}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
