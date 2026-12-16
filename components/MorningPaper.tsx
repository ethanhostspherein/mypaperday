'use client';

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Pin as PinGlyph, RotateCw } from 'lucide-react';
import { usePlanner } from './PlannerProvider';
import { Button, cx } from './ui';
import { WeatherIcon } from './DailyBits';
import { useEdition, useForecast } from '@/lib/daily';
import { NEWS_SECTIONS, type Headline, type NewsSection, type OnThisDay } from '@/lib/sources';
import { MONTHS, WEEKDAYS, dowIndex, pad, parseKey } from '@/lib/dates';
import { wmo } from '@/lib/wmo';
import { stagger, t } from '@/lib/motion';

/*
 * The morning paper, printed as a broadsheet on the Briefing page: masthead with two ears,
 * a lead story, two seconds, the rest in ruled columns, "on this day" along the foot.
 * Narrow containers (phones) get a single column. Today's paper is fetched; it keeps offline.
 */

const SERIF = "[font-family:ui-serif,Georgia,'Times_New_Roman',serif]";
const KICKER = 'font-sans text-[10.5px] font-bold tracking-[.12em] uppercase text-acc-strong';
const META = 'mt-1 block font-sans text-[11.5px] text-mute tabular-nums';

function ago(iso: string | undefined) {
  if (!iso) return '';
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return '';
  const m = Math.round(ms / 60e3);
  if (m < 60) return `${Math.max(1, m)}m ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
}
const clock = (ms: number) => { const d = new Date(ms); return `${d.getHours()}:${pad(d.getMinutes())}`; };
const dayOfYear = (d: Date) => Math.round((d.getTime() - new Date(d.getFullYear(), 0, 1).getTime()) / 864e5) + 1;

/** the paper stays folded until it's opened; the choice is kept on this device */
const OPEN_KEY = 'tackday.paper.open';
/** Tech comes from Hacker News, which is a lot for most readers: it prints only once asked for */
const TECH_KEY = 'tackday.paper.tech';
const readFlag = (k: string) => { try { return localStorage.getItem(k) === '1'; } catch { return false; } };
const writeFlag = (k: string, on: boolean) => { try { localStorage.setItem(k, on ? '1' : '0'); } catch {} };

export function MorningPaper({ day }: { day: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(readFlag(OPEN_KEY)); }, []);
  const unfold = () => { writeFlag(OPEN_KEY, true); setOpen(true); };
  const fold = () => { writeFlag(OPEN_KEY, false); setOpen(false); };
  return open ? <OpenPaper day={day} onFold={fold} /> : <FoldedPaper day={day} onOpen={unfold} />;
}

/** Today's paper, folded on the desk: one tap opens it. */
function FoldedPaper({ day, onOpen }: { day: string; onOpen: () => void }) {
  const d = parseKey(day);
  return (
    <button type="button" onClick={onOpen} aria-label="Today’s paper: tap to read"
      className={cx(
        'group relative block w-full max-w-[520px] -rotate-[.6deg] cursor-pointer overflow-hidden rounded-[3px] border-0 bg-paper p-0 text-left text-ink',
        'shadow-[0_1px_1px_#0002,0_12px_22px_-12px_#3c2d1980,0_2px_0_-1px_var(--paper),0_3px_0_-1px_#0000001f] ring-1 ring-line/70',
        'transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:rotate-0 active:scale-[.99] motion-reduce:transition-none',
        'focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-acc',
        SERIF,
      )}>
      {/* the fold: a soft crease across the middle, lighter above, shaded below */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-[#0000001f] shadow-[0_1px_0_#ffffff80]" />
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 bottom-0 bg-[linear-gradient(to_bottom,#00000012,transparent_40%)]" />
      <span className="relative block px-6 pt-5 pb-6 max-[640px]:px-4">
        <span className="block text-center text-[clamp(24px,6vw,34px)] leading-none font-black tracking-[-.02em]">The Morning Paper</span>
        <span aria-hidden="true" className="mt-2 block border-t-[3px] border-ink" />
        <span aria-hidden="true" className="mt-[2px] block border-t border-ink/60" />
        <span className="block py-1 text-center font-sans text-[12px] font-medium text-mute tabular-nums">{WEEKDAYS[dowIndex(d)]} {d.getDate()} {MONTHS[d.getMonth()]} {d.getFullYear()}</span>
        {/* a few printed lines peeking out, like columns of type */}
        <span aria-hidden="true" className="mt-3 grid grid-cols-3 gap-4 opacity-40">
          {[0, 1, 2].map(i => (
            <span key={i} className="grid gap-1.5">
              {['w-[95%]', 'w-[80%]', 'w-[88%]'].map(w => <span key={w} className={cx('block h-[5px] rounded-[1px] bg-ink/40', w)} />)}
            </span>
          ))}
        </span>
        <span className="mt-5 flex justify-center">
          <span className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 font-sans text-[15px] font-semibold text-on-ink shadow-[0_2px_6px_#0003] transition-[filter] duration-150 group-hover:brightness-125">
            Today’s paper: tap to read
          </span>
        </span>
      </span>
    </button>
  );
}

function OpenPaper({ day, onFold }: { day: string; onFold: () => void }) {
  const { edition, isToday, refresh, sections: chosen } = useEdition(day);
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [online, setOnline] = useState(true);
  const [tab, setTab] = useState<NewsSection | 'all'>('all');
  const [tech, setTech] = useState(false);
  useEffect(() => { setTech(readFlag(TECH_KEY)); }, []);
  const showTech = (on: boolean) => { writeFlag(TECH_KEY, on); setTech(on); };
  // what prints: the chosen sections, with Tech (Hacker News) left out until it's asked for
  const sections = tech ? chosen : chosen.filter(s => s !== 'tech');
  const techHidden = !tech && chosen.includes('tech');

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    addEventListener('online', sync);
    addEventListener('offline', sync);
    return () => { removeEventListener('online', sync); removeEventListener('offline', sync); };
  }, []);

  const sig = sections.join(',');
  useEffect(() => {
    if (!isToday || !sig) return;
    let live = true;
    setStatus('loading');
    refresh().then(() => live && setStatus('idle'), () => live && setStatus('error'));
    return () => { live = false; };
  }, [isToday, sig, refresh]);
  useEffect(() => { if (tab !== 'all' && !sections.includes(tab)) setTab('all'); }, [sections, tab]);

  const retry = () => {
    setStatus('loading');
    refresh(true).then(() => setStatus('idle'), () => setStatus('error'));
  };

  if (!sections.length) {
    return (
      <section className="rounded-2xl bg-paper p-6 text-center shadow-card ring-1 ring-line/70">
        <p className="m-0 text-[15px] text-mute">No news sections are chosen.</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {techHidden && <Button onClick={() => showTech(true)}>Show Tech news</Button>}
          <Button onClick={() => dispatchEvent(new Event('tackday:settings'))}>Choose sections</Button>
          <Button variant="ghost" onClick={onFold}>Fold the paper</Button>
        </div>
      </section>
    );
  }

  const d = parseKey(day);
  const list = edition ? edition.headlines.filter(h => (tab === 'all' ? sections.includes(h.section) : h.section === tab)) : [];
  let body: React.ReactNode;
  if (edition) {
    body = list.length ? <Spread key={day + tab} list={list} showAgo={isToday} /> : <Quiet>No headlines in this section today.</Quiet>;
  } else if (status === 'error' || !online) {
    body = (
      <div className="flex flex-wrap items-center justify-center gap-3 py-8 font-sans">
        <p className="m-0 text-[14px] text-mute">{online ? 'The paper didn’t arrive this time.' : 'You’re offline. The paper comes when you’re back.'}</p>
        <Button onClick={retry}><RotateCw aria-hidden size={14} />Retry</Button>
      </div>
    );
  } else {
    body = (
      <div className="grid gap-3 py-6 @min-[760px]:grid-cols-3 @min-[760px]:gap-7" aria-label="Loading the paper">
        {[0, 1, 2].map(i => (
          <div key={i} className="grid gap-2">
            {['w-[95%]', 'w-[80%]', 'w-[88%]', 'w-[60%]'].map(w => <span key={w} className={cx('block h-3 animate-pulse rounded bg-soft motion-reduce:animate-none', w)} />)}
          </div>
        ))}
      </div>
    );
  }

  return (
    <article aria-labelledby="paper-title" className={cx('@container rounded-2xl bg-paper px-7 pt-6 pb-6 shadow-card ring-1 ring-line/70 max-[640px]:px-4 max-[640px]:pt-5', SERIF)}>
      {/* masthead: an ear either side of the name, as on a real front page */}
      <header className="grid items-end gap-3 @min-[760px]:grid-cols-[1fr_auto_1fr]">
        <div className="hidden font-sans text-[11px] leading-snug text-mute tabular-nums @min-[760px]:block">
          <b className="block font-semibold text-ink">No. {dayOfYear(d)} · {d.getFullYear()}</b>
          {edition ? `Printed ${clock(edition.fetched)}${isToday && !online ? ' · offline' : ''}` : 'Going to press…'}
        </div>
        <h2 id="paper-title" className="m-0 text-center text-[clamp(30px,5cqw,50px)] leading-none font-black tracking-[-.025em] text-ink">The Morning Paper</h2>
        <WeatherEar />
      </header>
      <div aria-hidden="true" className="mt-3 border-t-[3px] border-ink" />
      <div aria-hidden="true" className="mt-[2px] border-t border-ink/60" />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5 font-sans text-[11.5px] font-medium text-mute tabular-nums">
        <span>{WEEKDAYS[dowIndex(d)]} {d.getDate()} {MONTHS[d.getMonth()]} {d.getFullYear()}</span>
        {sections.length > 1 && (
          <div role="group" aria-label="Sections" className="-mx-1 flex gap-0.5 overflow-x-auto px-1">
            {(['all', ...sections] as const).map(s => (
              <button key={s} type="button" aria-pressed={tab === s} onClick={() => setTab(s)}
                className={cx('min-h-7 flex-none cursor-pointer rounded-md border-0 px-2 text-[12px] font-semibold transition-colors duration-150 pointer-coarse:min-h-10',
                  tab === s ? 'bg-ink text-paper' : 'bg-transparent text-mute hover:bg-soft hover:text-ink')}>
                {s === 'all' ? 'All' : NEWS_SECTIONS[s].name}
              </button>
            ))}
          </div>
        )}
        <span className="@max-[759px]:hidden">{[...new Set(sections.map(s => NEWS_SECTIONS[s].source))].join(' · ')}</span>
      </div>
      <div aria-hidden="true" className="border-t border-ink/60" />
      <div className="flex flex-wrap items-center justify-end gap-x-4 font-sans">
        <button type="button" onClick={() => showTech(!tech)} hidden={!chosen.includes('tech')}
          className="min-h-11 cursor-pointer border-0 bg-transparent px-1 text-[13px] font-semibold text-acc-strong underline-offset-2 hover:underline">
          {tech ? 'Hide Tech news' : 'Show Tech news (Hacker News)'}
        </button>
        <button type="button" onClick={onFold}
          className="min-h-11 cursor-pointer border-0 bg-transparent px-1 text-[13px] font-semibold text-acc-strong underline-offset-2 hover:underline">
          Fold the paper
        </button>
      </div>

      <div aria-live="polite" aria-busy={status === 'loading' && !edition}>{body}</div>

      {edition && edition.onThisDay.length > 0 && <OnThisDayBand items={edition.onThisDay} />}
      {edition && isToday && status === 'error' && online && (
        <p className="m-0 mt-3 font-sans text-[12px] text-mute">
          Couldn’t refresh just now.{' '}
          <button type="button" onClick={retry} className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-acc-strong underline underline-offset-2 pointer-coarse:min-h-10">Retry</button>
        </p>
      )}
    </article>
  );
}

/** the right ear: today's weather, or a nudge to set a city */
function WeatherEar() {
  const { forecast, place } = useForecast();
  const now = forecast?.now;
  const today = forecast?.days[0];
  return (
    <div className="hidden justify-self-end text-right font-sans text-[11px] leading-snug text-mute tabular-nums @min-[760px]:block">
      {now && place ? (
        <>
          <b className="flex items-center justify-end gap-1.5 text-[13px] font-semibold text-ink">
            <WeatherIcon code={now.code} night={now.day === false} size={16} />{now.temp}° {wmo(now.code).label}
          </b>
          {place.name}{today && ` · ${today.hi}° / ${today.lo}°`}
        </>
      ) : (
        <button type="button" onClick={() => dispatchEvent(new Event('tackday:settings'))}
          className="cursor-pointer border-0 bg-transparent p-0 text-[11px] text-mute underline-offset-2 hover:text-ink hover:underline">
          Weather: add your city
        </button>
      )}
    </div>
  );
}

function Quiet({ children }: { children: React.ReactNode }) {
  return <p className="m-0 py-8 text-center text-[15px] text-mute italic">{children}</p>;
}

/** Lead across two columns, two seconds in the third, the rest in three ruled columns. */
function Spread({ list, showAgo }: { list: Headline[]; showAgo: boolean }) {
  const [lead, ...others] = list;
  const seconds = others.slice(0, 2);
  const rest = others.slice(2);
  const [more, setMore] = useState(false);
  const NARROW_FIRST = 4;

  return (
    <motion.div variants={stagger(0.05)} initial="hidden" animate="shown">
      <div className="grid gap-0 @min-[760px]:grid-cols-3 @min-[760px]:gap-x-7 @min-[760px]:pt-4">
        <motion.div variants={rise} className="border-b border-line py-4 @min-[760px]:col-span-2 @min-[760px]:border-b-0 @min-[760px]:py-0">
          <Story h={lead} showAgo={showAgo} size="lead" />
        </motion.div>
        <div className="@min-[760px]:border-l @min-[760px]:border-ink/25 @min-[760px]:pl-7">
          {seconds.map(h => (
            <motion.div key={h.link + h.title} variants={rise} className="border-b border-line py-3.5 first:pt-0 last:border-b-0 max-[759px]:first:pt-3.5 @max-[759px]:last:border-b">
              <Story h={h} showAgo={showAgo} size="second" />
            </motion.div>
          ))}
        </div>
      </div>
      {rest.length > 0 && (
        <>
          <div aria-hidden="true" className="mt-4 hidden border-t border-ink/60 @min-[760px]:block" />
          {/* wide: three ruled columns that read top to bottom, like newsprint */}
          <ul className="m-0 hidden list-none p-0 pt-3 @min-[760px]:block @min-[760px]:columns-3 @min-[760px]:gap-x-14 @min-[760px]:[column-rule:1px_solid_color-mix(in_srgb,var(--ink)_25%,transparent)]">
            {rest.map(h => (
              <motion.li key={h.link + h.title} variants={rise} className="break-inside-avoid border-b border-line py-2.5 last:border-b-0">
                <Story h={h} showAgo={showAgo} size="brief" />
              </motion.li>
            ))}
          </ul>
          {/* narrow: a short list, the rest behind "More" */}
          <ul className="m-0 list-none p-0 @min-[760px]:hidden">
            {rest.slice(0, more ? undefined : NARROW_FIRST).map(h => (
              <li key={h.link + h.title} className="border-b border-line py-3 last:border-b-0"><Story h={h} showAgo={showAgo} size="brief" /></li>
            ))}
          </ul>
          {rest.length > NARROW_FIRST && (
            <button type="button" aria-expanded={more} onClick={() => setMore(m => !m)}
              className="mt-1 min-h-10 cursor-pointer border-0 bg-transparent p-0 font-sans text-[13px] font-semibold text-acc-strong @min-[760px]:hidden">
              {more ? 'Fewer' : `More (${rest.length - NARROW_FIRST})`}
            </button>
          )}
        </>
      )}
    </motion.div>
  );
}

const rise = { hidden: { opacity: 0, y: 6 }, shown: { opacity: 1, y: 0, transition: t.base } };

function Story({ h, showAgo, size }: { h: Headline; showAgo: boolean; size: 'lead' | 'second' | 'brief' }) {
  const { addNote, showToast } = usePlanner();
  const when = showAgo ? ago(h.at) : '';
  const pin = () => {
    addNote({ text: h.title.length > 90 ? h.title.slice(0, 89).trimEnd() + '…' : h.title, date: '', color: 'blue', details: h.link });
    showToast('Pinned to the board');
  };
  return (
    <div className="group/story relative">
      {size !== 'brief' && <p className={cx(KICKER, 'm-0 mb-1.5')}>{NEWS_SECTIONS[h.section].name}</p>}
      <a href={h.link} target="_blank" rel="noopener noreferrer"
        className={cx('block pr-9 text-ink no-underline decoration-1 underline-offset-[3px] hover:underline',
          size === 'lead' ? 'text-[clamp(24px,3.4cqw,34px)] leading-[1.1] font-black tracking-[-.015em]'
            : size === 'second' ? 'text-[18px] leading-[1.2] font-bold' : 'text-[15px] leading-[1.3] font-semibold')}>
        {h.title}
      </a>
      {h.summary && size !== 'brief' && (
        <p className={cx('m-0 mt-2 text-ink/80', size === 'lead' ? 'text-[16px] leading-[1.5] @min-[760px]:max-w-[62ch]' : 'line-clamp-3 text-[14px] leading-[1.45]')}>{h.summary}</p>
      )}
      <small className={META}>{h.source}{when && ` · ${when}`}</small>
      <Button variant="icon-sm" aria-label={`Pin to board: ${h.title}`} title="Pin to board" onClick={pin}
        className="absolute top-0 right-0 border-transparent! bg-transparent! text-mute opacity-0 group-hover/story:opacity-100 group-focus-within/story:opacity-100 hover:text-ink focus-visible:opacity-100 pointer-coarse:size-10 [@media(hover:none)]:opacity-100">
        <PinGlyph aria-hidden size={14} />
      </Button>
    </div>
  );
}

function OnThisDayBand({ items }: { items: OnThisDay[] }) {
  return (
    <section aria-label="On this day" className="mt-5 border-t-[3px] border-ink pt-3">
      <h3 className="m-0 mb-2 font-sans text-[11px] font-bold tracking-[.12em] text-mute uppercase">On this day</h3>
      <ul className="m-0 grid list-none gap-3 p-0 @min-[760px]:grid-cols-3 @min-[760px]:gap-7">
        {items.slice(0, 3).map(e => {
          const inner = <><b className="block text-[22px] leading-none font-black text-acc-strong tabular-nums">{e.year}</b><span className="mt-1 line-clamp-3 block">{e.text}</span></>;
          return (
            <li key={e.year + e.text} className="text-[14px] leading-[1.4] text-ink/85 @min-[760px]:border-l @min-[760px]:border-ink/20 @min-[760px]:pl-4 @min-[760px]:first:border-l-0 @min-[760px]:first:pl-0">
              {e.link ? <a href={e.link} target="_blank" rel="noopener noreferrer" className="text-inherit no-underline hover:underline">{inner}</a> : inner}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** For anything that only wants today's top line (e.g. the calendar). */
export function useTopHeadline(day: string): Headline | undefined {
  return useEdition(day).edition?.headlines[0];
}
