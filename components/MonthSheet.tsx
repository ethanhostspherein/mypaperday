'use client';

import { useEffect, useRef, useState } from 'react';
import {
  animate, motion, useAnimate, useMotionValue, useReducedMotion,
  type AnimationPlaybackControls, type MotionValue,
} from 'motion/react';
import { usePlanner } from './PlannerProvider';
import { Chip } from './CalendarChip';
import { CameraIcon, ChevronRight } from './Icons';
import { PageHeader } from './PageHeader';
import { Pin, cx } from './ui';
import { MonthTripBands } from './TripBand';
import { tripsOn, useTrips } from '@/lib/trips';
import { WeatherSky, useTodaySky } from './WeatherSky';
import { usePrefs } from '@/lib/prefs';
import { WeatherIcon } from './DailyBits';
import { Quote } from 'lucide-react';
import { useForecast, useHolidays } from '@/lib/daily';
import { Mark, festivalKind } from './Marks';
import { useCountdowns, useJournal, yearlyOn } from '@/lib/tracking';
import { wmo } from '@/lib/wmo';
import { DOW, MONTHS, WEEKDAYS, addDays, dateKey, dowIndex, pad, parseKey } from '@/lib/dates';
import { paperFallback } from '@/lib/scene';
import { PHOTO_SIZES } from '@/lib/photos';
import { useMonthPhotos, type ShownPhoto } from '@/lib/monthPhoto';
import { removeCustomPhoto, saveCustomPhoto } from '@/lib/customPhotos';
import { ease, t } from '@/lib/motion';

type Month = { y: number; m: number };
type Falling = { id: number; month: Month; from?: number };

const mkey = (mo: Month) => `${mo.y}-${mo.m}`;
const shift = (mo: Month, step: number): Month => {
  const d = new Date(mo.y, mo.m + step, 1);
  return { y: d.getFullYear(), m: d.getMonth() };
};
/** A desk calendar page hinges on its spiral, along the top edge. */
const HINGE = '50% 0%';
const DEPTH = 1400;

export function MonthSheet({ month, setMonth, onOpenDay }: { month: Month; setMonth: (m: Month) => void; onOpenDay: (cell: HTMLElement) => void }) {
  const { select, selected } = usePlanner();
  const reduce = useReducedMotion();
  // Pages flipping up over the spiral, drawn over the new month while they go. Each has its own key,
  // so quick presses send several pages over instead of swapping one mid-air.
  const [falling, setFalling] = useState<Falling[]>([]);
  // how the current page arrived: 1 revealed under a flipped page, -1 flipped back down over the spiral
  const [dir, setDir] = useState<0 | 1 | -1>(0);
  // a page is lifted by hand: the next month is laid out underneath it
  const [turning, setTurning] = useState(false);
  const airborne = useRef(new Set<AnimationPlaybackControls>());

  // the lifted page, driven straight from the pointer
  const tilt = useMotionValue(0); // degrees the page is lifted up off the stand (negative = towards the spiral)
  const lift = useMotionValue(0); // 0 flat … 1 about to go
  const shade = useMotionValue(0); // shadow on the page underneath

  const go = (step: number, from?: number) => {
    const next = shift(month, step);
    setDir(step > 0 ? 1 : -1);
    if (reduce) {
      // no paper physics: the old page simply fades over the new one
      setFalling(f => [...f, { id: performance.now(), month }].slice(-3));
    } else if (step > 0) {
      // pages already in the air hurry out of the way
      airborne.current.forEach(c => { c.speed = 2.5; });
      setFalling(f => [...f, { id: performance.now(), month, from }].slice(-3));
      if (!from) shade.set(1);
      animate(shade, 0, { duration: 0.56, ease: ease.out });
    }
    setMonth(next);
    // keep the selection inside the visible month
    const sel = selected ? parseKey(selected) : null;
    if (!sel || sel.getMonth() !== next.m || sel.getFullYear() !== next.y) {
      const now = new Date();
      select(now.getFullYear() === next.y && now.getMonth() === next.m ? dateKey(now) : dateKey(new Date(next.y, next.m, 1)));
    }
  };
  const goRef = useRef(go);
  goRef.current = go;

  // the pages either side are fetched ahead, so a flip reveals a finished photo
  const photos = useMonthPhotos();
  useEffect(() => { photos.preload(month.m + 1); photos.preload(month.m - 1); }, [month.m]); // eslint-disable-line react-hooks/exhaustive-deps

  // ← → flip months when nothing has focus (inside the grid, arrows move between days)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || drag.current?.active) return;
      if (e.target !== document.body || document.querySelector('.modal, [aria-modal="true"]')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  /* ---------- turning the page by hand ---------- */
  const drag = useRef<null | {
    id: number; x0: number; y0: number; w: number; touch: boolean; corner: boolean; active: boolean;
    mode: 'next' | 'prev' | null; back: number; samples: { x: number; y: number; t: number }[];
  }>(null);
  const settling = useRef<AnimationPlaybackControls[]>([]);
  const page = useRef<HTMLDivElement>(null);
  const settleToken = useRef(0);

  const pose = (dx: number, dy: number, w: number) => {
    const d = drag.current!;
    // up (or, on a phone, left) lifts the page towards the spiral; down or right asks for the month before
    const fwd = Math.max(0, -dy) + Math.max(0, -dx) * 0.7;
    const back = Math.max(0, dy) + Math.max(0, dx) * 0.7;
    if (fwd >= back) {
      const p = Math.min(1, fwd / Math.min(520, w * 0.75));
      d.mode = 'next';
      tilt.set(-p * 72);
      lift.set(p);
      shade.set(p);
    } else {
      // the page sags towards you a little, then the previous month flips down over it on release
      d.mode = 'prev';
      d.back = Math.min(1, back / (w * 0.5));
      tilt.set(d.back * 5);
      lift.set(0); shade.set(0);
    }
  };

  const settle = () => {
    const token = ++settleToken.current;
    settling.current = [tilt, lift, shade].map(v => animate(v, 0, t.spring));
    Promise.all(settling.current.map(c => c.finished)).then(() => { if (token === settleToken.current && !drag.current) setTurning(false); });
  };

  const reset = () => {
    settling.current.forEach(c => c.stop());
    [tilt, lift].forEach(v => v.set(0));
  };

  const onMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
    if (!d.active) {
      const dist = Math.hypot(dx, dy);
      if (d.touch && !d.corner) {
        // on touch, a vertical swipe on the photo is a page scroll: only a sideways one flips (the lift bar takes any direction)
        if (dist < 10) return;
        if (Math.abs(dy) >= Math.abs(dx)) return end();
      } else if (dist < 6) return;
      d.active = true;
      settleToken.current++;
      settling.current.forEach(c => c.stop());
      setTurning(true);
    }
    d.samples.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    if (d.samples.length > 6) d.samples.shift();
    pose(dx, dy, d.w);
  };

  const end = (e?: PointerEvent) => {
    const d = drag.current;
    if (e && d && e.pointerId !== d.id) return;
    drag.current = null;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    return d;
  };

  const onCancel = (e: PointerEvent) => { if (end(e)?.active) settle(); };

  const onUp = (e: PointerEvent) => {
    const d = end(e);
    if (!d?.active) return;
    // release speed over the last few moves, px/ms
    const a = d.samples[0], b = d.samples[d.samples.length - 1];
    const dt = Math.max(1, b.t - a.t);
    const vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
    if (d.mode === 'next') {
      const flick = -vy + Math.max(0, -vx) * 0.7;
      if (lift.get() > 0.33 || (flick > 0.5 && lift.get() > 0.04)) {
        goRef.current(1, tilt.get());
        reset();
        setTurning(false);
        return;
      }
    } else if (d.mode === 'prev') {
      const flick = vy + Math.max(0, vx) * 0.7;
      if (d.back > 0.45 || (flick > 0.5 && d.back > 0.05)) {
        reset();
        shade.set(0);
        setTurning(false);
        goRef.current(-1);
        return;
      }
    }
    settle();
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (reduce || e.button !== 0 || !e.isPrimary || drag.current) return;
    const target = e.target as Element;
    const zone = target.closest<HTMLElement>('[data-turn]');
    if (!zone || target.closest('button, a, input, label, select, textarea')) return;
    const touch = e.pointerType !== 'mouse';
    if (!touch) e.preventDefault(); // no text selection while a page is in the hand
    drag.current = {
      id: e.pointerId, x0: e.clientX, y0: e.clientY, w: page.current?.offsetWidth || 800, touch,
      corner: zone.dataset.turn === 'corner', active: false, mode: null, back: 0,
      samples: [{ x: e.clientX, y: e.clientY, t: e.timeStamp }],
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  };
  useEffect(() => () => { end(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // a hint of the page lifting when a mouse finds the lift bar
  const barHover = (on: boolean) => {
    if (drag.current || turning) return;
    animate(tilt, on ? -4 : 0, t.quick);
  };

  const next = shift(month, 1);
  // the page's title is the month on show; "Today" comes back to this month
  const { lang } = usePrefs();
  const now = new Date();
  const away = (now.getFullYear() - month.y) * 12 + now.getMonth() - month.m;
  const heading = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-GB', { month: 'long', year: 'numeric' }).format(new Date(month.y, month.m, 1));
  return (
    <>
    <PageHeader title={heading} tip="month" stepper={{
      onPrev: () => go(-1), onNext: () => go(1), prevLabel: 'Previous month', nextLabel: 'Next month',
      onToday: away ? () => go(away) : undefined,
    }} />
    <div className="relative pt-4 pb-3.5">
      {/* the spiral: open wire loops through the top of every page */}
      <div className="pointer-events-none absolute top-0 right-[7%] left-[7%] z-[10] flex justify-between" aria-hidden="true">
        {Array.from({ length: 14 }, (_, i) => <Coil key={i} />)}
      </div>
      {/* One keyed list, so when a lifted page goes, the page laid out under it simply becomes
          the current one (same element: its photo doesn't fade in a second time). */}
      {[
        turning && (
          <motion.div key={mkey(next)} className="absolute inset-x-0 top-4 z-0">
            <Sheet month={next} role="under" shade={shade} arrival={0} />
          </motion.div>
        ),
        <motion.div
          key={mkey(month)}
          ref={page}
          className="relative z-[1]"
          style={turning ? { rotateX: tilt, transformOrigin: HINGE, transformPerspective: DEPTH } : undefined}
          onPointerDown={onPointerDown}
        >
          <Sheet
            month={month}
            role="current"
            go={go}
            onOpenDay={onOpenDay}
            arrival={dir}
            shade={turning ? undefined : shade}
            lift={lift}
            turnable={!reduce}
            onBarHover={barHover}
          />
        </motion.div>,
      ]}
      {falling.map(f => (
        <FallingSheet
          key={f.id}
          f={f}
          reduce={!!reduce}
          airborne={airborne.current}
          onDone={() => setFalling(l => l.filter(x => x.id !== f.id))}
        />
      ))}
      {/* the stand the calendar sits on */}
      <div aria-hidden="true" className="absolute bottom-0 left-1/2 w-[76%] -translate-x-1/2">
        {/* a walnut base: its top face in perspective, then the front edge, then its shadow on the desk */}
        <div className="wood h-2 [clip-path:polygon(2.5%_0,97.5%_0,100%_100%,0_100%)] brightness-125" />
        <div className="wood h-3.5 rounded-b-[6px] shadow-[0_10px_14px_-6px_#2a1a0a99,0_2px_3px_#0004]" />
      </div>
    </div>
    </>
  );
}

/**
 * A page flipping up over the spiral to show the next month. It swings on its top edge towards
 * you and over, darkening as it turns away from the light. A page let go by hand carries on from
 * the angle it was at.
 */
function FallingSheet({ f, reduce, airborne, onDone }: { f: Falling; reduce: boolean; airborne: Set<AnimationPlaybackControls>; onDone: () => void }) {
  const [scope, run] = useAnimate();
  useEffect(() => {
    const el = scope.current as HTMLElement;
    const dim = el.querySelector('[data-bend]')!;
    let all: AnimationPlaybackControls[];
    if (reduce) {
      all = [run(el, { opacity: [1, 0] }, { duration: 0.2, ease: ease.in })];
    } else {
      const from = f.from ?? 0;
      const left = 1 - Math.min(1, -from / 100); // how much of the turn is still to go
      const duration = 0.32 + 0.36 * left;
      all = [
        run(el, { rotateX: [from, -100], y: [0, -18] }, { duration, ease: [0.45, 0, 0.55, 1] }),
        run(el, { opacity: [1, 1, 0] }, { duration, times: [0, 0.72, 1] }),
        run(dim, { opacity: [Math.min(1, -from / 70), 1] }, { duration }),
      ];
    }
    all.forEach(c => airborne.add(c));
    let live = true;
    all[0].finished.then(() => { if (live) onDone(); }, () => {});
    return () => { live = false; all.forEach(c => { airborne.delete(c); c.stop(); }); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <motion.div
      ref={scope}
      className="pointer-events-none absolute inset-x-0 top-4 z-[9] will-change-transform"
      // starts exactly where the hand let go (or flat), before the first animation frame
      style={{ transformOrigin: HINGE, transformPerspective: DEPTH, rotateX: f.from ?? 0 }}
    >
      <Sheet month={f.month} role="falling" arrival={0} />
      <div data-bend className="absolute inset-0 rounded-2xl opacity-0 [background:linear-gradient(#00000014,#00000038)]" />
    </motion.div>
  );
}

/** The month's photograph. Fades in over the drawn scene once it has decoded, so it never pops. */
function MonthPhotoImg({ photo }: { photo: ShownPhoto }) {
  const ref = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  // a cached image can finish before React attaches onLoad
  useEffect(() => { if (ref.current?.complete && ref.current.naturalWidth) setLoaded(true); }, []);
  return (
    <motion.img
      ref={ref}
      className="absolute inset-0 block size-full object-cover select-none"
      src={photo.src}
      srcSet={photo.srcSet}
      sizes={photo.srcSet ? PHOTO_SIZES : undefined}
      alt=""
      decoding="async"
      draggable={false}
      style={{ objectPosition: photo.pos }}
      initial={{ opacity: 0, scale: 1.06 }}
      animate={loaded ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 1.06 }}
      transition={{ opacity: { duration: 0.6, ease: ease.out }, scale: { duration: 1.6, ease: ease.out } }}
      onLoad={() => setLoaded(true)}
    />
  );
}

const SCRIM = {
  dark: "after:[background:linear-gradient(#0000_55%,#0b141c55)]",
  light: "after:[background:linear-gradient(#0000_50%,#0b141c66)]",
};
const CREDIT = 'text-[12px] text-[#ffffffd0] no-underline [text-shadow:0_1px_4px_#0009] hover:text-white hover:underline';

function Sheet({ month, role, go, onOpenDay, arrival, shade, lift, turnable, onBarHover }: {
  month: Month; role: 'current' | 'under' | 'falling'; go?: (n: number) => void; onOpenDay?: (cell: HTMLElement) => void;
  arrival: 0 | 1 | -1; shade?: MotionValue<number>; lift?: MotionValue<number>;
  turnable?: boolean; onBarHover?: (on: boolean) => void;
}) {
  const { notesOn, priorityOn, today, selected, select, notes, updateNote, showToast } = usePlanner();
  const reduce = useReducedMotion();
  const live = role === 'current';
  const { on: weatherOn } = useForecast();
  // today's weather plays over the photo, on this month's page only
  const todaySky = useTodaySky();
  // December also asks for next year's, so the countdowns can find the next holiday
  const { on: holidaysOn } = useHolidays(month.m === 11 ? [month.y, month.y + 1] : [month.y]);
  const journal = useJournal();
  const countdowns = useCountdowns();
  const trips = useTrips();
  const inert = !live;
  const { y, m } = month;
  // how this page arrived is fixed when it mounts (a page lifted off it later doesn't replay it)
  const [arrived] = useState(arrival);
  const photo = useMonthPhotos().get(m);
  const fileRef = useRef<HTMLInputElement>(null);
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try { await saveCustomPhoto(m, file); showToast(`New photo for ${MONTHS[m]}`); }
    catch { showToast('That picture couldn’t be opened. Try a JPEG or PNG.'); }
  };
  const days = new Date(y, m + 1, 0).getDate();
  const lead = dowIndex(new Date(y, m, 1));
  const weeks = Math.ceil((lead + days) / 7);
  // every note on every day of the month, repeats counted once per day they land on
  const monthCount = Array.from({ length: days }, (_, i) => notesOn(dateKey(new Date(y, m, i + 1))).length).reduce((a, b) => a + b, 0);

  // Roving focus: one tab stop (the selected day, or the 1st when it's elsewhere).
  const inMonth = selected && parseKey(selected).getMonth() === m && parseKey(selected).getFullYear() === y;
  const focusKey = inMonth ? selected : dateKey(new Date(y, m, 1));
  const gridRef = useRef<HTMLDivElement>(null);
  const keyNav = useRef(false);
  useEffect(() => {
    if (!keyNav.current) return;
    keyNav.current = false;
    gridRef.current?.querySelector<HTMLElement>(`[data-k="${selected}"]`)?.focus();
  });
  const onGridKey = (e: React.KeyboardEvent) => {
    if (!go) return;
    const cur = parseKey(focusKey);
    const first = new Date(y, m, 1), last = new Date(y, m, days);
    // Only this month's days are cells: arrows that leave the month turn the page to the day
    // they land on; Home / End stop at the month's edge rather than a blank.
    const moves: Record<string, () => Date> = {
      ArrowLeft: () => addDays(cur, -1), ArrowRight: () => addDays(cur, 1),
      ArrowUp: () => addDays(cur, -7), ArrowDown: () => addDays(cur, 7),
      Home: () => { const d = addDays(cur, -dowIndex(cur)); return d < first ? first : d; },
      End: () => { const d = addDays(cur, 6 - dowIndex(cur)); return d > last ? last : d; },
      PageUp: () => new Date(cur.getFullYear(), cur.getMonth() - 1, Math.min(cur.getDate(), 28)),
      PageDown: () => new Date(cur.getFullYear(), cur.getMonth() + 1, Math.min(cur.getDate(), 28)),
    };
    const to = moves[e.key]?.();
    if (!to) return;
    e.preventDefault();
    e.stopPropagation();
    keyNav.current = true;
    const step = (to.getFullYear() - y) * 12 + to.getMonth() - m;
    if (step) go(step > 0 ? 1 : -1);
    select(dateKey(to));
  };

  const rehang = arrived === -1 && !reduce;
  return (
    <motion.section
      className={cx(
        'paper-grain relative origin-[50%_0] overflow-hidden rounded-[8px_8px_14px_14px] bg-paper shadow-[0_1px_0_var(--line),0_1px_0_1px_#0000000a,0_16px_32px_-14px_#3c2d1966]',
        // the punched holes the spiral runs through
        "before:pointer-events-none before:absolute before:top-[8px] before:right-[7%] before:left-[7%] before:z-[5] before:h-2 before:content-[''] before:[background:radial-gradient(circle_at_5px_4px,#3b2f22_0_2.6px,#00000030_3px,transparent_3.7px)_0_0/calc(100%/13.6)_8px_repeat-x]",
      )}
      // going back: the previous page flips down over the spiral onto the stand
      initial={rehang ? { rotateX: -100, opacity: 0 } : arrived && reduce ? { opacity: 0 } : false}
      animate={rehang ? { rotateX: [-100, 4, 0], opacity: [0, 1, 1] } : { opacity: 1 }}
      transition={rehang ? { duration: 0.5, times: [0, 0.72, 1], ease: ease.out } : { opacity: { duration: 0.14, ease: 'easeOut' } }}
      style={rehang ? { transformPerspective: DEPTH } : undefined}
      inert={inert}
      aria-hidden={inert || undefined}
    >
      <div
        data-turn={turnable ? 'strip' : undefined}
        className={cx(
          'group/scene relative h-[clamp(190px,27vw,290px)] overflow-hidden select-none',
          // a soft scrim at the foot so the photo credit reads on bright frames
          "after:pointer-events-none after:absolute after:inset-0 after:z-[1] after:content-['']",
          SCRIM[photo.tone],
          turnable && 'cursor-grab touch-pan-y active:cursor-grabbing',
        )}
      >
        {/* plain paper tones underneath: they show while the photo loads, and offline */}
        <div className="absolute inset-0" aria-hidden="true" style={{ background: paperFallback(m) }} />
        {/* keyed: a new photo fades in rather than swapping under the old one */}
        <MonthPhotoImg key={photo.key} photo={photo} />
        {live && todaySky && (todaySky.label?.startsWith('Preview') || today.startsWith(`${y}-${pad(m + 1)}`)) && <WeatherSky kind={todaySky.kind} wind={todaySky.wind} />}
        <div className="paper-grain absolute bottom-4 left-[22px] z-[2] max-w-[calc(100%-44px)] -rotate-[1deg] rounded-[2px] bg-[#fffdf8] px-4 pt-2.5 pb-2.5 text-[#2a2620] shadow-[0_1px_1px_#0003,0_10px_18px_-8px_#0008] max-[640px]:bottom-3 max-[640px]:left-3.5 max-[640px]:px-3">
          <Pin color="#e9a23b" className="-top-[11px]! left-[18%]! rotate-[3deg]!" />
          <h2 className="m-0 font-serif text-[clamp(30px,4.2vw,44px)] leading-none font-bold">{MONTHS[m]}</h2>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] font-medium text-[#6a6155]">
            <span>{y} · {monthCount} {monthCount === 1 ? 'note' : 'notes'} this month</span>
            {live && todaySky?.temp != null && todaySky.code != null && today.startsWith(`${y}-${pad(m + 1)}`) && (
              <SkyPill temp={todaySky.temp} code={todaySky.code} place={todaySky.place} />
            )}
          </span>
        </div>
        {/* the month buttons live in the page title (PageHeader) */}
        {/* on phones this sits top left, and wraps rather than running off the photo */}
        <div className="absolute right-2.5 bottom-[7px] z-[2] flex items-center gap-1.5 max-[640px]:top-3 max-[640px]:right-auto max-[640px]:left-3 max-[640px]:bottom-auto max-[640px]:max-w-[calc(100%-24px)] max-[640px]:flex-wrap">
          {photo.by && (
            <a className={CREDIT} href="https://unsplash.com/?utm_source=mypaperday&utm_medium=referral" target="_blank" rel="noopener noreferrer" tabIndex={inert ? -1 : undefined}>
              Photo: {photo.by} · Unsplash
            </a>
          )}
          {go && (
            <>
              <PhotoBtn onClick={() => fileRef.current?.click()}>
                <CameraIcon width={13} height={13} />{photo.custom ? 'Change' : 'Your photo'}
              </PhotoBtn>
              {photo.custom && (
                <PhotoBtn onClick={() => removeCustomPhoto(m).then(() => showToast(`${MONTHS[m]} is back to the set photo`))}>Reset</PhotoBtn>
              )}
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} aria-label={`Choose a photo for ${MONTHS[m]}`} />
            </>
          )}
        </div>
      </div>
      <div className="grid grid-cols-7" aria-hidden="true">
        {DOW.map(d => <div key={d} className="px-2.5 pt-2.5 pb-1.5 text-xs font-semibold text-mute">{d}</div>)}
      </div>
      {/* The grid is the same height every month (six rows' worth); a 4- or 5-week month gets taller
          days, so tearing or re-hanging a page never changes its size. */}
      <div className="relative">
      <div
        className="grid h-[588px] border-t border-line max-[640px]:h-[360px]"
        style={{ gridTemplateRows: `repeat(${weeks}, minmax(0, 1fr))` }}
        role="grid"
        aria-label={`${MONTHS[m]} ${y}`}
        ref={gridRef}
        onKeyDown={onGridKey}
      >
        {Array.from({ length: weeks }, (_, w) => (
          <div role="row" key={w} className="grid grid-cols-7">
            {Array.from({ length: 7 }, (_, j) => {
              const date = w * 7 + j - lead + 1;
              const edge = cx('border-line', j < 6 && 'border-r', w < weeks - 1 && 'border-b');
              // Only this month's days: the spaces before the 1st and after the last are blank paper.
              if (date < 1 || date > days) return <div key={j} role="gridcell" aria-hidden="true" className={edge} />;
              const d = new Date(y, m, date);
              const k = dateKey(d);
              const list = notesOn(k);
              const pr = priorityOn(k);
              const shown = pr ? [pr, ...list.filter(n => n.id !== pr.id)] : list;
              const done = list.filter(n => n.done).length;
              const isToday = k === today, isSel = k === selected;
              const wx = weatherOn(k);
              const sky = wx ? wmo(wx.code) : null;
              // birthdays and anniversaries sit with the holidays, under the date
              const hols = [...holidaysOn(k), ...yearlyOn(countdowns, k).map(c => ({ day: k, name: c.title, public: false, bday: true }))];
              const hol = hols[0];
              const mark = hol && ('bday' in hol ? 'cake' as const : festivalKind(hol.name));
              const line = journal[k];
              // a holiday line takes a chip's room on larger screens
              const cap = hol ? 1 : 2;
              return (
                <button
                  key={k}
                  type="button"
                  role="gridcell"
                  data-k={k}
                  tabIndex={k === focusKey ? 0 : -1}
                  aria-selected={isSel}
                  aria-current={isToday ? 'date' : undefined}
                  className={cx(
                    'group/day relative flex min-h-0 flex-col items-stretch gap-1 overflow-hidden bg-transparent p-1.5 text-left transition-colors duration-[120ms] hover:bg-soft',
                    'focus-visible:rounded-none focus-visible:-outline-offset-3',
                    'max-[640px]:gap-[3px] max-[640px]:p-1',
                    'data-over:bg-[color-mix(in_srgb,var(--acc)_12%,var(--paper))] data-over:shadow-[inset_0_0_0_2px_var(--acc)]',
                    edge,
                    isSel && 'bg-soft shadow-[inset_0_0_0_2px_color-mix(in_srgb,var(--acc)_45%,transparent)]',
                    // public holidays: a faint coral wash, as an image so hover and selection colours still apply
                    // a trip's tape lies along the foot of the day: keep the chips clear of it
                    tripsOn(trips, k).length > 0 && 'pb-[26px] max-[640px]:pb-[22px]',
                    hol?.public && '[background-image:linear-gradient(color-mix(in_srgb,var(--acc)_7%,transparent),color-mix(in_srgb,var(--acc)_7%,transparent))]',
                  )}
                  aria-label={[
                    `${WEEKDAYS[dowIndex(d)]} ${date} ${MONTHS[m]}`,
                    isToday ? 'today' : '',
                    hols.length ? hols.map(h => h.public ? `${h.name} (public holiday)` : h.name).join(', ') : '',
                    wx && sky ? `${sky.label}, ${wx.hi}°` : '',
                    pr ? `priority: ${pr.text}` : '',
                    list.length ? `${list.length} ${list.length === 1 ? 'note' : 'notes'}${done ? `, ${done} done` : ''}: ${list.map(n => n.text).join(', ')}` : 'no notes',
                    line ? `one line: ${line}` : '',
                  ].filter(Boolean).join(', ')}
                  onDragOver={e => { if (e.dataTransfer.types.includes('text/x-tackday-note')) { e.preventDefault(); e.currentTarget.dataset.over = ''; } }}
                  onDragLeave={e => { delete e.currentTarget.dataset.over; }}
                  onDrop={e => {
                    e.preventDefault();
                    delete e.currentTarget.dataset.over;
                    const id = e.dataTransfer.getData('text/x-tackday-note');
                    const n = notes.find(x => x.id === id);
                    if (n && n.date !== k) updateNote(id, { date: k, sample: n.sample });
                  }}
                  onClick={e => { select(k); onOpenDay?.(e.currentTarget); }}
                >
                  <span aria-hidden="true" className="flex min-w-0 items-start gap-1">
                    <b className={cx('relative grid size-[26px] flex-none place-items-center rounded-full text-sm font-semibold', isToday && 'bg-gold text-gold-ink')}>
                      {date}
                      {/* phones: a dot by the number stands in for the holiday's name */}
                      {hol && <i className={cx('absolute -top-px -right-px hidden size-1.5 rounded-full ring-2 ring-paper max-[640px]:block', hol.public ? 'bg-acc' : 'bg-mute')} />}
                    </b>
                    <span className="ml-auto flex min-w-0 items-center gap-1 pt-[7px] text-[11px] leading-3 text-mute tabular-nums max-[640px]:pt-[3px]">
                      {line && (
                        <span title={line} className="grid flex-none place-items-center max-[640px]:hidden">
                          <Quote size={10} strokeWidth={2.25} />
                        </span>
                      )}
                      {wx && sky && (
                        <span className="inline-flex flex-none items-center gap-0.5" title={`${sky.label}, ${wx.hi}° / ${wx.lo}°`}>
                          <sky.Icon size={12} strokeWidth={2} className="flex-none opacity-85" />
                          <span className="max-[640px]:hidden">{wx.hi}°</span>
                        </span>
                      )}
                    </span>
                  </span>
                  {hol && (
                    <span aria-hidden="true" className="-mt-1 flex min-w-0 items-center pl-0.5 text-[10.5px] leading-[13px] max-[640px]:hidden" title={hols.map(h => h.name).join(', ')}>
                      {mark && <Mark kind={mark} size={13} className="mr-1" />}<span className={cx('truncate', hol.public ? 'font-semibold text-acc-strong' : 'text-mute')}>{hol.name}</span>
                    </span>
                  )}
                  {shown.slice(0, 2).map((n, i) => <Chip key={n.id} n={n} priority={n.id === pr?.id} className={i >= cap ? 'min-[641px]:hidden' : undefined} />)}
                  {list.length > cap && <span className="pl-1 text-[11px] text-mute max-[640px]:hidden" aria-hidden="true">+{list.length - cap} more</span>}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {/* trips: washi tape across their days, linked to the trip (an overlay; the grid keeps its size) */}
      <MonthTripBands y={y} m={m} lead={lead} weeks={weeks} days={days} inert={inert} />
      </div>

      {/* the lift bar: take hold of the page's foot and lift it up over the spiral, or just press */}
      {(live || role === 'under') && (
        <div
          data-turn={turnable && live ? 'corner' : undefined}
          className={cx('flex justify-center border-t border-line py-1.5', turnable && live && 'cursor-grab touch-none active:cursor-grabbing')}
          onPointerEnter={e => { if (e.pointerType === 'mouse') onBarHover?.(true); }}
          onPointerLeave={e => { if (e.pointerType === 'mouse') onBarHover?.(false); }}
        >
          <button
            type="button"
            tabIndex={live ? undefined : -1}
            onClick={() => go?.(1)}
            className="inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold text-acc-strong transition-colors duration-150 hover:bg-soft"
          >
            <ChevronRight width={16} height={16} className="-rotate-90" />
            {turnable ? 'Lift the page to flip to' : 'Flip to'} {MONTHS[(m + 1) % 12]}
          </button>
        </div>
      )}
      {lift && live && (
        // the lifted page tips away from the light: darker towards its foot
        <motion.div aria-hidden="true" style={{ opacity: lift }} className="pointer-events-none absolute inset-0 z-[6] [background:linear-gradient(#0000_20%,#0000002e),linear-gradient(#ffffff26,#fff0_30%)]" />
      )}
      {/* the page underneath catches the shadow of the one lifting off it */}
      {shade && <motion.div aria-hidden="true" style={{ opacity: shade }} className="pointer-events-none absolute inset-0 z-[6] bg-[linear-gradient(#00000030,#0000_60%)]" />}
      {rehang && <motion.div aria-hidden="true" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.44, ease: ease.out }} className="pointer-events-none absolute inset-0 z-[6] bg-[#00000026]" />}
    </motion.section>
  );
}

/** One loop of the spiral binding: steel wire, lit from the top-left, with its shadow on the paper. */
function Coil() {
  return (
    <svg width="14" height="32" viewBox="0 0 14 32" className="overflow-visible drop-shadow-[1px_2px_1.5px_#0005]">
      <defs>
        <linearGradient id="coil-steel" x1="0" x2="1">
          <stop offset="0" stopColor="#5d5850" /><stop offset=".35" stopColor="#f4f2ec" /><stop offset=".55" stopColor="#9d978d" /><stop offset=".75" stopColor="#ecebe6" /><stop offset="1" stopColor="#56514a" />
        </linearGradient>
      </defs>
      {/* the half behind the page is darker */}
      <path d="M4 29C1 22 1 8 5 3" fill="none" stroke="#3b362f" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M5 3C9 -1 13 6 12 16S8 31 4 29" fill="none" stroke="url(#coil-steel)" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M6.4 2.6C9 1.5 11.2 5 11 11" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth=".9" strokeLinecap="round" />
    </svg>
  );
}

function PhotoBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        CREDIT,
        'inline-flex min-h-[26px] items-center gap-[5px] rounded-full border border-[#ffffff40] bg-[#0000002e] px-[9px] py-[3px] opacity-0 backdrop-blur-[8px] transition-[opacity,background-color] duration-200 [text-shadow:none]',
        'group-hover/scene:bg-[#00000055] group-hover/scene:opacity-100 hover:bg-[#00000055] hover:no-underline hover:opacity-100 focus-visible:opacity-100',
        '[@media(hover:none)]:opacity-100 pointer-coarse:min-h-11',
      )}
    >
      {children}
    </button>
  );
}

/** today's weather, on the month slip beside the notes count */
function SkyPill({ temp, code, place }: { temp: number; code: number; place?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#efe7da] px-2.5 py-px text-xs font-semibold text-[#2a2620] tabular-nums">
      <WeatherIcon code={code} size={14} />{temp}°{place && <span className="font-medium opacity-85 max-[640px]:hidden">{place}</span>}
    </span>
  );
}
