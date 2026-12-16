'use client';

import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, Star, Trash2 } from 'lucide-react';
import { Button, cx } from './ui';
import { usePlanner } from './PlannerProvider';
import { useDiscard } from './MoneyArt';
import { DeskObject, EmptyState, FIELD, PAPER, PhotoElsewhere, Polaroid, ToolShell } from './ToolsArt';
import { useToolsWords } from './ToolsWords';
import { todayKey } from '@/lib/dates';
import { useJournal } from '@/lib/tracking';
import { usePages } from '@/lib/journal';
import { addMemory, featuredMemory, MEMORIES, MEMORY_MAX, memoryList, onThisDay, removeMemory, showMemory, type Memory } from '@/lib/tools';

/*
 * Memories (/tools/memories): a scrapbook of instant prints. "On this day" brings back what you wrote on
 * today's date in earlier years (the one-line journal, journal pages and memories); below it every memory,
 * by year. One memory is featured large (`show`). A memory with a photo shows a slip where the picture
 * would be: photos stay on the phone that took them. Saved in mypaperday.memories.v1.
 */

const TINTS = ['#f4e3c1', '#dcebf3', '#e6f0dc', '#f6dfe2', '#ece4f4'];

export function MemoriesView() {
  const w = useToolsWords();
  const { ready, today: t } = usePlanner();
  const today = t || todayKey();
  const saved = MEMORIES.use();
  const journal = useJournal();
  const pages = usePages();
  const list = memoryList(saved);
  const featured = featuredMemory(saved);
  const otd = useMemo(() => onThisDay(today, { journal, pages, memories: saved }), [today, journal, pages, saved]);
  const years = useMemo(() => {
    const by = new Map<string, Memory[]>();
    for (const m of list) by.set(m.date.slice(0, 4), [...(by.get(m.date.slice(0, 4)) ?? []), m]);
    return [...by];
  }, [list]);
  const [adding, setAdding] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <ToolShell title="Memories" tip="memories" count={ready && list.length ? list.length : undefined}
      actions={ready && list.length > 0 && !adding ? <Button ref={opener} variant="primary" className="min-h-11" onClick={() => setAdding(true)}><Plus size={18} aria-hidden />{w.tr('Add a memory')}</Button> : undefined}>
      {!ready ? <div className="min-h-[50vh]" /> : (
        <>
          {(adding || !list.length) && (list.length ? (
            <NewMemory today={today} onDone={() => { setAdding(false); requestAnimationFrame(() => opener.current?.focus()); }} />
          ) : (
            <EmptyState art={<DeskObject kind="memories" />} title={w.tr('An empty scrapbook')} body={w.tr('Keep the small good things: a first word, a family lunch, a day by the sea. A few lines and the date are enough.')}>
              <NewMemory today={today} first />
            </EmptyState>
          ))}

          <div className={cx('grid items-start gap-8', (!!featured || otd.length > 0) && 'min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]')}>
            {featured && (
              <section aria-labelledby="mem-feat-h" className="grid justify-items-center gap-2">
                <h2 id="mem-feat-h" className="sr-only">{w.tr('Featured memory')}</h2>
                <motion.div key={featured.id} initial={{ opacity: 0, y: 8, rotate: -4 }} animate={{ opacity: 1, y: 0, rotate: -2 }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }} className="relative w-full max-w-[380px]">
                  <i aria-hidden className="absolute -top-2 left-1/2 z-[1] h-6 w-24 -translate-x-1/2 rotate-[3deg] bg-[#e9d79bd9] shadow-[0_1px_1px_#0002] [clip-path:polygon(0_0,4%_15%,0_30%,4%_50%,0_70%,4%_85%,0_100%,100%_100%,96%_85%,100%_70%,96%_50%,100%_30%,96%_15%,100%_0)]" />
                  <Polaroid caption={w.longDate(featured.date)}>
                    <MemoryFace m={featured} big />
                  </Polaroid>
                </motion.div>
              </section>
            )}
            {(otd.length > 0 || featured) && (
              <section aria-labelledby="mem-otd-h">
                <h2 id="mem-otd-h" className="m-0 mb-1 font-serif text-[1.25rem] font-semibold text-ink">{w.tr('On this day')}</h2>
                <p className="m-0 mb-3 text-[15px] text-mute">{w.longDate(today).replace(/\s?\d{4}$/, '')}</p>
                {otd.length ? (
                  <ul className="m-0 grid list-none gap-3 p-0">
                    {otd.map(o => (
                      <li key={`${o.kind}-${o.date}-${o.id ?? ''}`} className={cx(PAPER, 'rounded-[3px] px-4 py-3 shadow-[0_1px_1px_#0003,0_8px_14px_-10px_#0008]')}>
                        <p className="m-0 text-[14px] font-semibold text-[#6b6150]">
                          {w.yearsAgo(+today.slice(0, 4) - +o.date.slice(0, 4))} · {w.tr(o.kind === 'line' ? 'Journal line' : o.kind === 'page' ? 'Journal page' : 'Memory')}
                        </p>
                        <p className="m-0 mt-1 line-clamp-4 font-hand text-[19px] leading-snug font-bold whitespace-pre-wrap text-[#1f2b4d]">{o.text}</p>
                      </li>
                    ))}
                  </ul>
                ) : <p className="m-0 text-[16px] text-mute">{w.tr('Nothing from this date in earlier years yet. Next year, what you write today will be here.')}</p>}
              </section>
            )}
          </div>

          {years.map(([year, ms]) => (
            <section key={year} aria-labelledby={`mem-${year}-h`} className="mt-10">
              <h2 id={`mem-${year}-h`} className="m-0 mb-4 font-serif text-[1.25rem] font-semibold text-ink tabular-nums">{year}</h2>
              <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,230px),1fr))] gap-6 p-0">
                <AnimatePresence initial={false}>
                  {ms.map((m, i) => (
                    <motion.li key={m.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
                      <Print m={m} tilt={[-2, 1.5, -0.8, 2.2][i % 4]} featured={featured?.id === m.id} />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))}
        </>
      )}
    </ToolShell>
  );
}

/** what is on the print: the photo's slip, or the words written on a coloured card */
function MemoryFace({ m, big }: { m: Memory; big?: boolean }) {
  const tint = TINTS[[...m.id].reduce((h, c) => h + c.charCodeAt(0), 0) % TINTS.length];
  return (
    <div className="grid size-full content-center justify-items-center gap-2 p-4 text-center" style={{ background: m.hasPhoto ? '#e8e2d2' : tint }}>
      {m.hasPhoto && <PhotoElsewhere compact={!big} />}
      {m.text && <p className={cx('m-0 font-hand leading-snug font-bold break-words text-[#1f2b4d]', big ? 'line-clamp-6 text-[22px]' : 'line-clamp-4 text-[17px]')}>{m.text}</p>}
    </div>
  );
}

function Print({ m, tilt, featured }: { m: Memory; tilt: number; featured: boolean }) {
  const w = useToolsWords();
  const { showToast } = usePlanner();
  const del = () => {
    const before = MEMORIES.get();
    MEMORIES.set(s => removeMemory(s, m.id));
    showToast(w.tr('Memory removed'), { label: w.tr('Undo'), run: () => MEMORIES.set(before) });
  };
  return (
    <div className="grid gap-2">
      <Polaroid tilt={tilt} caption={w.longDate(m.date)}><MemoryFace m={m} /></Polaroid>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {featured ? (
          <span className="inline-flex min-h-11 items-center gap-1.5 px-2 text-[14px] font-semibold text-mute"><Star size={15} aria-hidden className="fill-current" />{w.tr('Featured')}</span>
        ) : (
          <Button variant="ghost" className="min-h-11" onClick={() => MEMORIES.set(s => showMemory(s, m.id))} aria-label={w.f('Feature the memory from {date}', { date: w.longDate(m.date) })}>
            <Star size={15} aria-hidden />{w.tr('Feature')}
          </Button>
        )}
        <Button variant="icon" aria-label={w.f('Remove the memory from {date}', { date: w.longDate(m.date) })} title={w.tr('Remove')} onClick={del}><Trash2 size={17} aria-hidden /></Button>
      </div>
    </div>
  );
}

function NewMemory({ today, first, onDone }: { today: string; first?: boolean; onDone?: () => void }) {
  const w = useToolsWords();
  const [text, setText] = useState('');
  const [date, setDate] = useState(today);
  const [err, setErr] = useState('');
  const guard = useDiscard(!first && !!text.trim());
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) { setErr(w.tr('Write a few words about it.')); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { setErr(w.tr('Pick the date it happened.')); return; }
    MEMORIES.set(s => addMemory(s, text, date, Date.now()));
    setText('');
    onDone?.();
  };
  const left = MEMORY_MAX - text.length;
  return (
    <form onSubmit={save} noValidate onKeyDown={e => { if (e.key === 'Escape' && onDone) { e.stopPropagation(); guard.ask(onDone); } }}
      className={cx(PAPER, 'mb-8 grid gap-3 rounded-[4px] p-4 text-left shadow-[0_1px_1px_#0003,0_10px_18px_-12px_#0007] ring-1 ring-[#e3dccb]', first ? 'mx-auto w-full max-w-[30rem]' : 'max-w-[40rem]')}>
      <label className="grid gap-1.5 text-[15px] font-semibold">{w.tr('What happened?')}
        <textarea autoFocus={!first} value={text} rows={3} maxLength={MEMORY_MAX} onChange={e => { setText(e.target.value); setErr(''); }}
          placeholder={w.tr('Dadi’s 80th birthday, everyone in one room…')} aria-invalid={!!err || undefined} aria-describedby="mem-err mem-left" className={cx(FIELD, 'resize-y py-2 font-normal')} />
      </label>
      <p id="mem-left" className={cx('-mt-2 m-0 text-[13px] text-[#6b6150]', left > 60 && 'sr-only')}>{w.f('{n} letters left', { n: left })}</p>
      <label className="grid max-w-[14rem] gap-1.5 text-[15px] font-semibold">{w.tr('When')}
        <input type="date" value={date} max={today} min="1900-01-01" onChange={e => { setDate(e.target.value); setErr(''); }} className={cx(FIELD, 'font-normal')} />
      </label>
      <p id="mem-err" role="alert" className={cx('m-0 text-[15px] font-semibold text-[#b3261e]', !err && 'sr-only')}>{err}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" className="min-h-11 px-5 text-[16px]">{w.tr('Keep this memory')}</Button>
        {onDone && <Button type="button" variant="ghost" className="min-h-11" onClick={onDone}>{w.tr('Cancel')}</Button>}
      </div>
      {guard.confirm}
    </form>
  );
}
