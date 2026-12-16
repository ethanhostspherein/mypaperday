'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, LocateFixed, MapPin, X } from 'lucide-react';
import { Button, cx } from './ui';
import { CardDoodle } from './ArrangeToday';
import { useT } from '@/lib/i18n';
import { setPrefs, usePrefs } from '@/lib/prefs';
import { HOLIDAY_COUNTRIES, type Country, type Place } from '@/lib/sources';
import { t } from '@/lib/motion';
import { finishWelcome, type CardId } from '@/lib/today';

/*
 * The first visit: one sheet of paper, three short steps, big buttons.
 * 1. English or Hindi. 2. What to keep track of (Today then shows only those cards).
 * 3. A town for the weather, if they like. Skip is always there.
 * The phone app asks the same things and saves to the same place (mypaperday.today.v1).
 */

const CHOICES: { id: CardId; label: string }[] = [
  { id: 'plan', label: 'Plan my day' }, { id: 'habits', label: 'Habits' }, { id: 'water', label: 'Water' },
  { id: 'sleep', label: 'Sleep' }, { id: 'meds', label: 'Medicines' }, { id: 'money', label: 'Money' },
  { id: 'steps', label: 'Steps' }, { id: 'reading', label: 'Reading' }, { id: 'news', label: 'News' },
];
const PRE_TICKED: CardId[] = ['plan', 'habits', 'water'];

/** A drawn tick in a paper box, for the tick-cards. */
function PaperTick({ on }: { on: boolean }) {
  return (
    <span aria-hidden className="relative block size-8 flex-none">
      <span className={cx('absolute inset-[3px] rounded-[6px] border-2 shadow-[inset_0_2px_3px_#0000001f]',
        on ? 'border-[color-mix(in_srgb,var(--hand-ink)_60%,transparent)] bg-panel' : 'border-[color-mix(in_srgb,var(--hand-ink)_35%,transparent)] bg-panel')} />
      <svg viewBox="0 0 24 24" className="absolute -top-1.5 -right-2 size-9 overflow-visible">
        <motion.path d="M4.5 12.5c1.8 1.2 3.3 3.2 4.4 6.2C11.6 11.8 15.6 7 21 3.5" fill="none" stroke="var(--hand-ink)" strokeWidth={2.6}
          strokeLinecap="round" strokeLinejoin="round" initial={false} animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }}
          transition={on ? { duration: 0.28, ease: [0.3, 0, 0.2, 1] } : t.exit} />
      </svg>
    </span>
  );
}

export function Welcome() {
  const tr = useT();
  const { lang, place } = usePrefs();
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<CardId[]>(PRE_TICKED);
  const title = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  // each new step: its heading takes focus, so a screen reader reads where you are
  useEffect(() => { if (first.current) { first.current = false; return; } title.current?.focus(); }, [step]);

  const toggle = (id: CardId) => setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id]));
  const start = () => finishWelcome(CHOICES.map(c => c.id).filter(id => picked.includes(id)));
  const skip = () => finishWelcome();

  const STEPS = ['Language', 'What do you want to keep track of?', 'Your town, for the weather'];

  return (
    <section aria-labelledby="welcome-title"
      // one sheet of good paper, lying a touch crooked on the desk
      className="card paper-grain relative mx-auto w-full max-w-[720px] -rotate-[.25deg] rounded-2xl bg-panel p-7 shadow-[0_1px_2px_#0000000f,0_18px_40px_-22px_#00000073] ring-1 ring-line/70 max-[640px]:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="m-0 text-[15px] font-semibold text-mute">{tr('Welcome to MyPaperDay')}</p>
          {/* three punched holes for the three steps */}
          <p className="m-0 mt-2 flex items-center gap-2 text-[14px] text-mute" aria-label={lang === 'hi' ? `चरण ${step + 1} / 3` : `Step ${step + 1} of 3`}>
            {[0, 1, 2].map(i => (
              <span key={i} aria-hidden className={cx('size-3.5 rounded-full shadow-[inset_0_1.5px_2px_#0005]', i <= step ? 'bg-[var(--hand-ink)] opacity-80' : 'bg-soft ring-1 ring-line')} />
            ))}
            <span aria-hidden className="ml-1">{lang === 'hi' ? `चरण ${step + 1} / 3` : `Step ${step + 1} of 3`}</span>
          </p>
        </div>
        <Button variant="ghost" onClick={skip} className="min-h-12 px-5 text-[16px] font-semibold">{tr('Skip for now')}</Button>
      </div>

      <h2 id="welcome-title" ref={title} tabIndex={-1} className="m-0 mt-5 font-serif text-[clamp(26px,4vw,34px)] leading-tight font-bold text-ink outline-none">
        {tr(STEPS[step])}
      </h2>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={t.base} className="mt-5">
          {step === 0 && (
            <div role="group" aria-labelledby="welcome-title" className="grid grid-cols-2 gap-3 max-[420px]:grid-cols-1">
              {([['en', 'English', 'Words on screen in English'], ['hi', 'हिन्दी', 'स्क्रीन पर शब्द हिन्दी में']] as const).map(([v, name, sub]) => (
                <button key={v} type="button" aria-pressed={lang === v} lang={v} onClick={() => setPrefs({ lang: v })}
                  className={cx(TICK_CARD, lang === v ? TICK_ON : TICK_OFF, 'min-h-[88px]')}>
                  <PaperTick on={lang === v} />
                  <span className="grid text-left">
                    <span className="text-[22px] leading-tight font-semibold text-ink">{name}</span>
                    <span className="text-[14px] text-mute">{sub}</span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {step === 1 && (
            <>
              <p className="m-0 mb-4 text-[16px] text-mute">{tr('Tick what you want on Today. You can change this any time.')}</p>
              <div role="group" aria-labelledby="welcome-title" className="grid grid-cols-3 gap-3 max-[640px]:grid-cols-2">
                {CHOICES.map((c, i) => {
                  const on = picked.includes(c.id);
                  return (
                    <button key={c.id} type="button" aria-pressed={on} onClick={() => toggle(c.id)}
                      className={cx(TICK_CARD, on ? TICK_ON : TICK_OFF, 'min-h-[96px] flex-col items-start justify-between', i % 2 ? 'rotate-[.4deg]' : '-rotate-[.3deg]')}>
                      <span className="flex w-full items-start justify-between gap-2">
                        <CardDoodle id={c.id} size={40} />
                        <PaperTick on={on} />
                      </span>
                      <span className="text-[17px] leading-tight font-semibold text-ink">{tr(c.label)}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <p className="m-0 mb-4 text-[16px] text-mute">{tr('Optional. Type your town to see its weather on Today.')}</p>
              {place ? (
                <div className="flex min-h-14 items-center gap-3 rounded-xl bg-soft px-4 text-[17px] ring-1 ring-line">
                  <MapPin size={20} aria-hidden className="flex-none text-acc-strong" />
                  <span className="min-w-0 flex-1 truncate"><b className="font-semibold">{place.name}</b>{place.region && <span className="text-mute">, {place.region}</span>}</span>
                  <Button variant="ghost" className="min-h-11" onClick={() => setPrefs({ place: null })}><X size={16} aria-hidden />{tr('Change')}</Button>
                </div>
              ) : (
                <TownSearch />
              )}
            </>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
        {step > 0 ? (
          <Button variant="ghost" onClick={() => setStep(s => s - 1)} className="min-h-12 px-5 text-[16px]"><ArrowLeft size={18} aria-hidden />{tr('Back')}</Button>
        ) : <span />}
        {step < 2 ? (
          <Button variant="dark" onClick={() => setStep(s => s + 1)} className="min-w-[160px] text-[17px]">{tr('Next')}<ArrowRight size={18} aria-hidden /></Button>
        ) : (
          <Button variant="dark" onClick={start} className="min-w-[180px] text-[17px]">{tr('Start my day')}<ArrowRight size={18} aria-hidden /></Button>
        )}
      </div>
    </section>
  );
}

const TICK_CARD = 'flex cursor-pointer items-center gap-3 rounded-xl border-0 p-4 text-left transition-[transform,box-shadow,background-color] duration-150 active:scale-[.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc';
// an index card: ticked ones lift off the page, the rest lie flat
const TICK_ON = 'bg-[color-mix(in_srgb,var(--panel)_80%,#f5e8c4)] shadow-[0_1px_2px_#00000014,0_8px_16px_-10px_#00000066] ring-2 ring-[color-mix(in_srgb,var(--hand-ink)_45%,transparent)]';
const TICK_OFF = 'bg-panel shadow-[0_1px_1px_#0000000f] ring-1 ring-line hover:shadow-[0_1px_2px_#00000014,0_6px_12px_-10px_#0000004d]';

/** Type a town, pick it; or use this device's location. Uses the same place search as Settings. */
function TownSearch() {
  const tr = useT();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Place[]>([]);
  const [state, setState] = useState<'idle' | 'busy' | 'none' | 'error' | 'denied'>('idle');
  const listId = useId();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    clearTimeout(timer.current);
    const term = q.trim();
    if (term.length < 2) { setHits([]); setState('idle'); return; }
    const ctl = new AbortController();
    timer.current = setTimeout(async () => {
      setState('busy');
      try {
        const res = await fetch(`/api/place?q=${encodeURIComponent(term)}`, { signal: ctl.signal });
        if (!res.ok) throw new Error();
        const list: Place[] = await res.json();
        setHits(list);
        setState(list.length ? 'idle' : 'none');
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setState('error');
      }
    }, 300);
    return () => { clearTimeout(timer.current); ctl.abort(); };
  }, [q]);

  const pick = (p: Place) => setPrefs({ place: p, ...(p.country && p.country in HOLIDAY_COUNTRIES ? { country: p.country as Country } : {}) });
  const locate = () => {
    if (!navigator.geolocation) return setState('error');
    setState('busy');
    navigator.geolocation.getCurrentPosition(
      pos => pick({ name: 'My location', lat: +pos.coords.latitude.toFixed(3), lon: +pos.coords.longitude.toFixed(3) }),
      () => setState('denied'),
      { timeout: 10000, maximumAge: 3600e3 },
    );
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <input value={q} onChange={e => setQ(e.target.value)} placeholder={tr('Your town')} aria-label={tr('Your town')}
          aria-controls={listId} autoComplete="off"
          className="min-h-14 min-w-0 flex-1 basis-[220px] rounded-xl border border-line bg-panel px-4 text-[18px] text-ink shadow-[inset_0_2px_3px_#00000012] placeholder:text-mute focus:border-acc focus:outline-0" />
        <Button variant="ghost" onClick={locate} className="min-h-14 px-4 text-[16px]"><LocateFixed size={18} aria-hidden />{tr('Use my location')}</Button>
      </div>
      <ul id={listId} className="m-0 mt-2 grid list-none gap-1 p-0" aria-live="polite">
        {hits.map(p => (
          <li key={`${p.lat},${p.lon}`}>
            <button type="button" onClick={() => pick(p)}
              className="flex min-h-12 w-full cursor-pointer items-center gap-2.5 rounded-lg border-0 bg-transparent px-3 text-left text-[16px] hover:bg-soft focus-visible:bg-soft">
              <MapPin size={16} className="flex-none text-mute" aria-hidden />
              <span className="truncate"><b className="font-semibold">{p.name}</b><span className="text-mute">{[p.region, p.country].filter(Boolean).map(s => `, ${s}`).join('')}</span></span>
            </button>
          </li>
        ))}
      </ul>
      {state !== 'idle' && (
        <p className="m-0 mt-2 text-[15px] text-mute" role="status">
          {tr(state === 'busy' ? 'Looking…' : state === 'none' ? 'No town by that name.' : state === 'denied' ? 'Location is blocked. Type your town instead.' : 'Couldn’t search just now. You can add your town later.')}
        </p>
      )}
    </div>
  );
}
