'use client';

import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react';
import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { usePlanner, type Note } from './PlannerProvider';
import { GridIcon, SortIcon } from './Icons';
import { Button, Seg, cx } from './ui';
import { PageHeader } from './PageHeader';
import { addDays, dateKey, parseKey, startOfWeek } from '@/lib/dates';
import { ease, t } from '@/lib/motion';
import { PinTimeline } from './PinTimeline';
import { PinNote, type NoteHandle } from './PinNote';

const VIEWS = ['Board', 'Grouped', 'Timeline'] as const;
type View = (typeof VIEWS)[number];
const FILTERS = ['All', 'Open', 'Done', 'No date'] as const;
type Filter = (typeof FILTERS)[number];
type Spot = { x: number; y: number };
type Label = { key: string; text: string; x: number; count: number };

const EMPTY: Record<Filter, string> = {
  All: 'No notes yet. Jot one down and it lands here.',
  Open: 'Everything’s done. Nice.',
  Done: 'Nothing finished yet.',
  'No date': 'Every note has a date.',
};

/** Piles by when they're due. Each pile is a column; notes overlap like a real stack. */
function grouped(list: Note[], today: string) {
  const weekEnd = dateKey(addDays(startOfWeek(parseKey(today)), 6));
  const order = ['Overdue', 'Today', 'This week', 'Later', 'Repeating', 'No date', 'Earlier'];
  const bucket = (n: Note) =>
    n.repeat ? 'Repeating' : !n.date ? 'No date' : n.date < today ? (n.done ? 'Earlier' : 'Overdue') : n.date === today ? 'Today' : n.date <= weekEnd ? 'This week' : 'Later';
  const piles = new Map<string, Note[]>();
  for (const n of [...list].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))) {
    const b = bucket(n);
    piles.set(b, [...(piles.get(b) || []), n]);
  }
  const cols = order.filter(o => piles.has(o));
  const spots = new Map<string, Spot>();
  const labels: Label[] = cols.map((c, ci) => {
    const pile = piles.get(c)!;
    const x = cols.length > 1 ? ci / (cols.length - 1) : 0.5;
    const step = pile.length > 1 ? Math.min(0.2, 0.86 / (pile.length - 1)) : 0;
    pile.forEach((n, i) => spots.set(n.id, { x, y: 0.1 + i * step }));
    return { key: c, text: c, x, count: pile.length };
  });
  return { spots, labels, order: cols.flatMap(c => piles.get(c)!) };
}

/** Lay notes out in tidy rows, as fractions of the board's free space. */
function gridSpot(i: number, total: number) {
  // Three rows fit any board height; columns grow with the count.
  const cols = Math.max(3, Math.min(8, Math.ceil(total / 3)));
  const rows = Math.max(2, Math.ceil(total / cols));
  const c = i % cols, r = Math.floor(i / cols);
  // a little jitter so the desk looks hand-laid, not printed
  const jx = (((i * 37) % 7) - 3) / 400, jy = (((i * 53) % 5) - 2) / 200;
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return { x: clamp((cols > 1 ? c / (cols - 1) : 0.5) + jx), y: clamp((rows > 1 ? Math.min(1, r / (rows - 1)) : 0.5) + jy) };
}

/** Small screens: the desk becomes a wrapping grid (layout is CSS; this only switches behaviour). */
const FLOW = '(max-width: 700px)';
function useFlow() {
  return useSyncExternalStore(
    cb => { const m = matchMedia(FLOW); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => matchMedia(FLOW).matches,
    () => false,
  );
}

export function Pinboard() {
  const { ready, notes, fresh, updateNote, placeNotes, openEditor, today, newNote } = usePlanner();
  const [filter, setFilter] = useState<Filter>('All');
  const [view, setView] = useState<View>('Board');
  const [sortByDate, setSortByDate] = useState(false);
  const [top, setTop] = useState('');
  const flow = useFlow();
  const reduce = !!useReducedMotion();

  // every note on the desk, so a re-layout can glide each one from where it was
  const handles = useRef(new Map<string, NoteHandle>());
  const register = useCallback((id: string, h: NoteHandle | null) => { if (h) handles.current.set(id, h); else handles.current.delete(id); }, []);
  const before = useRef<Map<string, { left: number; top: number }> | null>(null);
  const order = useRef<string[]>([]);

  /** Remember where every note is on screen, just before something re-lays them out. */
  const snapshot = () => {
    const m = new Map<string, { left: number; top: number }>();
    handles.current.forEach((h, id) => m.set(id, { left: h.el.offsetLeft + h.x.get(), top: h.el.offsetTop + h.y.get() }));
    before.current = m;
  };

  // FLIP with Motion values: each note starts where it was and glides to its new spot, with a
  // little motion blur for the trip; notes that weren't there settle onto the desk.
  useLayoutEffect(() => {
    const first = before.current;
    before.current = null;
    if (!first) return;
    order.current.forEach((id, i) => {
      const h = handles.current.get(id);
      if (!h) return;
      const a = first.get(id);
      if (!a) {
        if (reduce) { h.opacity.jump(0); animate(h.opacity, 1, { duration: 0.2 }); return; }
        const o = { duration: 0.32, delay: Math.min(i * 22, 300) / 1000, ease: ease.out };
        h.opacity.jump(0); h.y.jump(-10); h.scale.jump(0.92); h.rotate.jump(h.r + 4);
        animate(h.opacity, 1, o); animate(h.y, 0, o); animate(h.scale, 1, o); animate(h.rotate, h.r, o);
        return;
      }
      if (reduce) { h.x.jump(0); h.y.jump(0); return; }
      const dx = a.left - h.el.offsetLeft, dy = a.top - h.el.offsetTop;
      const dist = Math.hypot(dx, dy);
      if (dist < 2) return;
      h.x.jump(dx);
      h.y.jump(dy);
      const o = { duration: 0.56, delay: Math.min(i * 18, 260) / 1000, ease: ease.out };
      animate(h.x, 0, o);
      animate(h.y, 0, o);
      // more blur for longer trips, peaking early in the move
      const blur = Math.min(2.2, dist / 260);
      if (blur > 0.15) {
        animate(h.filter, ['blur(0px)', `blur(${blur.toFixed(2)}px)`, 'blur(0px)'], { ...o, times: [0, 0.3, 1], ease: 'easeOut', onComplete: () => h.filter.set('none') });
      }
    });
  });

  if (!ready) return <div className="min-h-[70vh]" />;

  const shown = notes.filter(n => n.text).filter(n => filter === 'All' || (filter === 'Open' && !n.done) || (filter === 'Done' && n.done) || (filter === 'No date' && !n.date));
  const byDate = (list: Note[]) => [...list].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  const layout = view === 'Grouped' ? grouped(shown, today) : null;
  const ordered = view === 'Timeline' ? [] : layout ? layout.order : sortByDate ? byDate(shown) : shown;
  order.current = ordered.map(n => n.id);
  const free = view === 'Board';

  const tidy = (list: Note[], label = 'Notes tidied') => {
    snapshot();
    placeNotes(list.map((n, i) => ({ id: n.id, ...gridSpot(i, list.length) })), label);
  };
  const place = (id: string, x: number, y: number) => updateNote(id, { x, y, sample: notes.find(n => n.id === id)?.sample });

  return (
    <div>
      {/* one row on desktop; on phones each control group gets its own full-width row */}
      <PageHeader title="Notes" count={shown.length} tip="notes">
        <Seg id="pin-filter" label="Filter notes" options={FILTERS} value={filter} className="whitespace-nowrap max-[700px]:w-full" onChange={f => { if (f === filter) return; snapshot(); setFilter(f); }} />
        <Seg id="pin-layout" label="Layout" options={VIEWS} value={view} className="whitespace-nowrap max-[700px]:w-full" onChange={v => { if (v === view) return; snapshot(); setView(v); }} />
        {/* no second “Jot a note” here: the one in the page header already adds a note */}
        {free && (
          <div className="flex items-center gap-2 whitespace-nowrap max-[700px]:w-full">
            <Button onClick={() => tidy(ordered)}><GridIcon />Tidy up</Button>
            <Button active={sortByDate} aria-pressed={sortByDate} onClick={() => { if (!sortByDate) tidy(byDate(shown), 'Sorted by date'); setSortByDate(s => !s); }}>
              <SortIcon />By date
            </Button>
          </div>
        )}
      </PageHeader>

      <div
        className={cx(
          'kraft relative h-[max(560px,calc(100dvh_-_210px))] overflow-hidden rounded-[14px] pt-3 [--nw:clamp(128px,11.5vw,166px)]',
          'shadow-[inset_0_1px_0_#ffffff40,inset_0_0_40px_#6b4a2026,0_18px_40px_-22px_#3c2d1999]',
          view === 'Timeline'
            ? 'max-[700px]:h-[560px]'
            : 'touch-none max-[700px]:grid max-[700px]:h-auto max-[700px]:min-h-[420px] max-[700px]:touch-pan-y max-[700px]:grid-cols-[repeat(auto-fill,minmax(140px,1fr))] max-[700px]:content-start max-[700px]:gap-x-4 max-[700px]:gap-y-6 max-[700px]:px-3 max-[700px]:py-5 max-[700px]:[--nw:auto]',
        )}
      >
        {view === 'Timeline' && <PinTimeline shown={shown} />}
        {layout?.labels.map(l => (
          <motion.span
            key={'l-' + l.key}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.3, ease: ease.out } }}
            style={{ '--x': l.x, order: ordered.findIndex(n => layout.spots.get(n.id)?.x === l.x) * 2 } as React.CSSProperties}
            className={cx(
              'pointer-events-none absolute top-2.5 z-[1] flex w-(--nw) items-center whitespace-nowrap justify-center gap-1.5 left-[calc(16px_+_var(--x)_*_(100%_-_32px_-_var(--nw)))]',
              'font-sans text-xs font-semibold uppercase tracking-[.04em] text-[#3e372e]',
              'max-[700px]:static max-[700px]:col-span-full max-[700px]:-mb-1.5 max-[700px]:mt-1.5 max-[700px]:mx-0.5 max-[700px]:w-auto max-[700px]:justify-start',
            )}
          >
            {l.text}
            {l.count ? <b className="rounded-full bg-black/10 px-[7px] text-[11px] tabular-nums">{l.count}</b> : null}
          </motion.span>
        ))}
        <AnimatePresence mode="popLayout" initial={false}>
          {ordered.map((n, i) => (
            <PinNote
              key={n.id}
              note={n}
              spot={layout ? layout.spots.get(n.id)! : n.x == null || n.y == null ? gridSpot(i, ordered.length) : { x: n.x, y: n.y }}
              order={i * 2 + 1}
              grouped={!free}
              flow={flow}
              reduce={reduce}
              lifted={top === n.id}
              fresh={fresh.has(n.id)}
              register={register}
              onLift={setTop}
              onPlace={place}
              onEdit={openEditor}
            />
          ))}
        </AnimatePresence>
        <AnimatePresence>
          {view !== 'Timeline' && ordered.length === 0 && (
            <motion.p
              key={filter}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0, transition: { ...t.base, delay: 0.1 } }}
              exit={{ opacity: 0, transition: t.exit }}
              className="absolute inset-0 m-0 grid place-content-center justify-items-center gap-4 p-5 text-center font-hand text-[28px] font-bold text-[#3e372e] max-[700px]:static max-[700px]:col-span-full"
            >
              {EMPTY[filter]}
              {filter === 'All' && <Button variant="primary" className="min-h-11 font-sans text-[16px]" onClick={() => newNote()}>Jot a note</Button>}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      <p className="mx-0.5 mb-0 mt-3 text-xs text-mute">
        {view === 'Board' ? 'Drag notes anywhere on the board, or focus one and use the arrow keys. Notes with a date also show in Week and Month.'
          : view === 'Grouped' ? 'Piled by when they’re due. Tap a note to edit it; switch to Board to move notes by hand.'
          : 'Scroll sideways through time. Repeating notes show as small chips on each day they fall.'}
      </p>
    </div>
  );
}
