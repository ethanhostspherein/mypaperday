'use client';

import { useEffect, useRef, useState } from 'react';
import {
  animate, motion, useAnimate, useMotionValue, useReducedMotion, useTransform,
  type AnimationPlaybackControls, type MotionValue,
} from 'motion/react';
import { usePlanner } from './PlannerProvider';
import { Chip } from './CalendarChip';
import { CameraIcon, ChevronLeft, ChevronRight } from './Icons';
import { cx } from './ui';
import { WeatherSky, useTodaySky } from './WeatherSky';
import { WeatherIcon } from './DailyBits';
import { Quote } from 'lucide-react';
import { useForecast, useHolidays } from '@/lib/daily';
import { useJournal } from '@/lib/tracking';
import { wmo } from '@/lib/wmo';
import { DOW, MONTHS, WEEKDAYS, addDays, dateKey, dowIndex, pad, parseKey } from '@/lib/dates';
import { SCENE_VIEWBOX, sceneSvg, tearOutline } from '@/lib/scene';
import { PHOTO_SIZES } from '@/lib/photos';
import { useMonthPhotos, type ShownPhoto } from '@/lib/monthPhoto';
import { removeCustomPhoto, saveCustomPhoto } from '@/lib/customPhotos';
import { ease, t } from '@/lib/motion';

type Month = { y: number; m: number };
type Pose = { x: number; y: number; rotate: number };
type Falling = { id: number; month: Month; from?: Pose; lift?: number };

const mkey = (mo: Month) => `${mo.y}-${mo.m}`;
const shift = (mo: Month, step: number): Month => {
  const d = new Date(mo.y, mo.m + step, 1);
  return { y: d.getFullYear(), m: d.getMonth() };
};
/** The page pivots where the reel's page does: near its top-left ring. */
const PIVOT = '10% 3%';

export function MonthSheet({ month, setMonth, onOpenDay }: { month: Month; setMonth: (m: Month) => void; onOpenDay: (cell: HTMLElement) => void }) {
  const { select, selected } = usePlanner();
  const reduce = useReducedMotion();
  // Pages being torn off, drawn over the new month while they fall. Each has its own key,
  // so quick presses send several pages down instead of swapping one mid-air.
  const [falling, setFalling] = useState<Falling[]>([]);
  // how the current page arrived: 1 revealed under a torn page, -1 re-hung from the binding
  const [dir, setDir] = useState<0 | 1 | -1>(0);
  // a page is lifted by hand: the next month is laid out underneath it
  const [turning, setTurning] = useState(false);
  const airborne = useRef(new Set<AnimationPlaybackControls>());

  // the lifted page, driven straight from the pointer
  const x = useMotionValue(0), y = useMotionValue(0), rotate = useMotionValue(0);
  const lift = useMotionValue(0); // 0 flat … 1 about to go
  const fold = useMotionValue(0); // px of the bottom-right corner curled over
  const shade = useMotionValue(0); // shadow on the page underneath
  const cut = useTransform(fold, f => (f > 0.5 ? `polygon(0 0,100% 0,100% calc(100% - ${f}px),calc(100% - ${f}px) 100%,0 100%)` : 'none'));

  const go = (step: number, from?: Pose) => {
    const next = shift(month, step);
    setDir(step > 0 ? 1 : -1);
    if (reduce) {
      // no paper physics: the old page simply fades over the new one
      setFalling(f => [...f, { id: performance.now(), month }].slice(-3));
    } else if (step > 0) {
      // pages already in the air hurry out of the way
      airborne.current.forEach(c => { c.speed = 2.5; });
      setFalling(f => [...f, { id: performance.now(), month, from, lift: from ? lift.get() : 0 }].slice(-3));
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

  // the pages either side are fetched ahead, so a tear reveals a finished photo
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
    const fwd = Math.max(0, -dx) + Math.max(0, dy) * 0.8;
    const back = Math.max(0, dx) + Math.max(0, -dy) * 0.8;
    if (fwd >= back) {
      // pulled left or down: the page peels off its rings, swinging clockwise from the top-left
      const p = Math.min(1, fwd / (w * 0.85));
      d.mode = 'next';
      rotate.set(p * 20);
      x.set(dx * 0.45);
      y.set(Math.max(0, dy) * 0.45 + p * 50);
      lift.set(p);
      fold.set(p * Math.min(200, w * 0.28));
      shade.set(p);
    } else {
      // pushed right or up: the page resists a little, then the previous month re-hangs on release
      d.mode = 'prev';
      d.back = Math.min(1, back / (w * 0.6));
      x.set(dx * 0.12);
      y.set(Math.min(0, dy) * 0.12);
      rotate.set(-d.back * 1.5);
      lift.set(0); fold.set(0); shade.set(0);
    }
  };

  const settle = () => {
    const token = ++settleToken.current;
    settling.current = [x, y, rotate, lift, fold, shade].map(v => animate(v, 0, t.spring));
    Promise.all(settling.current.map(c => c.finished)).then(() => { if (token === settleToken.current && !drag.current) setTurning(false); });
  };

  const reset = () => {
    settling.current.forEach(c => c.stop());
    [x, y, rotate, lift, fold].forEach(v => v.set(0));
  };

  const onMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
    if (!d.active) {
      const dist = Math.hypot(dx, dy);
      if (d.touch && !d.corner) {
        // on touch, a vertical swipe is a page scroll: only a clearly sideways one turns the page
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
      const flick = -vx + Math.max(0, vy) * 0.8;
      if (lift.get() > 0.33 || (flick > 0.5 && lift.get() > 0.04)) {
        const from = { x: x.get(), y: y.get(), rotate: rotate.get() };
        goRef.current(1, from);
        reset();
        setTurning(false);
        return;
      }
    } else if (d.mode === 'prev') {
      const flick = vx + Math.max(0, -vy) * 0.8;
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

  // a hint of the corner lifting when a mouse finds it
  const cornerHover = (on: boolean) => {
    if (drag.current || turning) return;
    animate(fold, on ? 16 : 0, t.quick);
  };

  const next = shift(month, 1);
  return (
    <div className="relative pt-4">
      <div className="pointer-events-none absolute top-0 right-[4%] left-[4%] z-[8] flex justify-between" aria-hidden="true">
        {Array.from({ length: 18 }, (_, i) => (
          <i key={i} className="h-[30px] w-[7px] rounded-[5px] shadow-[0_3px_3px_#0004] [background:linear-gradient(90deg,#2e2a25,#9a9186_45%,#3a342d)]" />
        ))}
      </div>
      {/* One keyed list, so when a lifted page goes, the page laid out under it simply becomes
          the current one (same element: its photo doesn't fade in a second time). */}
      {[
        turning && (
          <motion.div key={mkey(next)} className="absolute inset-x-0 top-4 z-0 [perspective:1600px]">
            <Sheet month={next} role="under" shade={shade} arrival={0} />
          </motion.div>
        ),
        <motion.div
          key={mkey(month)}
          ref={page}
          className="relative z-[1] [perspective:1600px]"
          style={turning ? { x, y, rotate, transformOrigin: PIVOT } : undefined}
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
            fold={fold}
            cut={cut}
            turnable={!reduce}
            onCornerHover={cornerHover}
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
    </div>
  );
}

/**
 * A torn-off page on its way to the floor. Ripped along a ragged edge just under the ring holes,
 * it swings clockwise from its top-left and falls off the desk, with a touch of motion blur while
 * it's quickest. Timed off the reel: 950ms. A page let go by hand carries on from where it was.
 */
function FallingSheet({ f, reduce, airborne, onDone }: { f: Falling; reduce: boolean; airborne: Set<AnimationPlaybackControls>; onDone: () => void }) {
  const [scope, run] = useAnimate();
  useEffect(() => {
    const el = scope.current as HTMLElement;
    const bend = el.querySelector('[data-bend]')!;
    let all: AnimationPlaybackControls[];
    if (reduce) {
      all = [run(el, { opacity: [1, 0] }, { duration: 0.2, ease: ease.in })];
    } else if (f.from) {
      const { x, y, rotate } = f.from;
      const fall = innerHeight * 1.18;
      const o = { duration: 0.68, times: [0, 0.42, 1], ease: [[0.4, 0, 0.7, 0.6], ease.gravity] as const };
      all = [
        run(el, {
          x: [x, x - 34, x - 150], y: [y, y + 150, fall], rotate: [rotate, Math.max(rotate + 10, 30), 44],
          filter: ['blur(0.3px)', 'blur(0.6px)', 'blur(1.2px)'],
        }, { ...o, ease: [...o.ease] }),
        run(bend, { opacity: [f.lift ?? 0, 1] }, { duration: 0.25 }),
      ];
    } else {
      const fall = innerHeight * 1.18;
      const o = {
        duration: 0.95, times: [0, 0.18, 0.44, 0.7, 1],
        ease: [[0.45, 0, 0.6, 1], [0.3, 0.1, 0.5, 1], [0.4, 0, 0.7, 0.6], [...ease.gravity]] as [number, number, number, number][],
      };
      all = [
        run(el, {
          x: [0, 10, -6, -40, -150], y: [0, 12, 60, 190, fall], rotate: [0, 7, 18, 30, 44],
          filter: ['blur(0px)', 'blur(0.7px)', 'blur(0.4px)', 'blur(0.6px)', 'blur(1.2px)'],
        }, o),
        run(bend, { opacity: [0, 1, 1] }, { duration: 0.95, times: [0, 0.3, 1] }),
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
      className="pointer-events-none absolute inset-x-0 top-4 z-[9] will-change-[transform,filter]"
      // starts exactly where the hand let go (or flat), before the first animation frame
      style={{ transformOrigin: PIVOT, clipPath: reduce ? undefined : tearOutline(f.month.y * 12 + f.month.m), x: f.from?.x ?? 0, y: f.from?.y ?? 0, rotate: f.from?.rotate ?? 0 }}
    >
      <Sheet month={f.month} role="falling" arrival={0} />
      <div data-bend className="absolute inset-0 rounded-2xl opacity-0 [background:linear-gradient(160deg,#0000_40%,#00000024)]" />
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
  dark: "after:[background:linear-gradient(100deg,#0b141c99_0%,#0b141c40_38%,#0b141c00_62%),linear-gradient(#0000_60%,#0b141c33)]",
  light: "after:[background:linear-gradient(100deg,#0b141cb0_0%,#0b141c55_40%,#0b141c00_66%),linear-gradient(#0000_55%,#0b141c40)]",
};
const CREDIT = 'text-[11px] text-[#ffffffd0] no-underline [text-shadow:0_1px_4px_#0009] hover:text-white hover:underline';

function Sheet({ month, role, go, onOpenDay, arrival, shade, lift, fold, cut, turnable, onCornerHover }: {
  month: Month; role: 'current' | 'under' | 'falling'; go?: (n: number) => void; onOpenDay?: (cell: HTMLElement) => void;
  arrival: 0 | 1 | -1; shade?: MotionValue<number>; lift?: MotionValue<number>; fold?: MotionValue<number>;
  cut?: MotionValue<string>; turnable?: boolean; onCornerHover?: (on: boolean) => void;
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
        'relative origin-[50%_0] overflow-hidden rounded-2xl bg-paper shadow-card',
        // the ring holes punched along the top of the pad
        "before:pointer-events-none before:absolute before:top-[9px] before:right-[4%] before:left-[4%] before:z-[5] before:h-2 before:content-[''] before:[background:radial-gradient(circle_at_3.5px_4px,#00000055_3px,transparent_3.6px)_0_0/calc(100%/17)_8px_repeat-x]",
      )}
      // going back: the previous page swings down over the rings and re-hangs
      initial={rehang ? { rotateX: -82 } : arrived && reduce ? { opacity: 0 } : false}
      animate={rehang ? { rotateX: [-82, 3, 0] } : { opacity: 1 }}
      transition={{ rotateX: { duration: 0.44, times: [0, 0.7, 1], ease: ease.out }, opacity: { duration: 0.14, ease: 'easeOut' } }}
      style={cut && live ? { clipPath: cut } : undefined}
      inert={inert}
      aria-hidden={inert || undefined}
    >
      <div
        data-turn={turnable ? 'strip' : undefined}
        className={cx(
          'group/scene relative h-[clamp(190px,27vw,290px)] overflow-hidden bg-[#c9d3da] select-none',
          // a scrim so the month name reads on any photo; a little heavier on bright, snowy frames
          "after:pointer-events-none after:absolute after:inset-0 after:z-[1] after:content-['']",
          SCRIM[photo.tone],
          turnable && 'cursor-grab touch-pan-y active:cursor-grabbing',
        )}
      >
        {/* the drawn scene sits underneath: it shows while the photo loads, and offline */}
        <svg className="absolute inset-0 block size-full" viewBox={SCENE_VIEWBOX} preserveAspectRatio="xMidYMax slice" aria-hidden="true" dangerouslySetInnerHTML={{ __html: sceneSvg(y, m) }} />
        {/* keyed: a new photo fades in rather than swapping under the old one */}
        <MonthPhotoImg key={photo.key} photo={photo} />
        {live && todaySky && (todaySky.label?.startsWith('Preview') || today.startsWith(`${y}-${pad(m + 1)}`)) && <WeatherSky kind={todaySky.kind} wind={todaySky.wind} />}
        <div className="absolute top-[34px] right-[18px] left-[26px] z-[2] flex items-start gap-2.5 text-white [text-shadow:0_1px_14px_#0006] max-[640px]:top-[22px] max-[640px]:left-4">
          <div>
            <span className="block text-sm font-semibold opacity-85">{y}</span>
            <h2 className="mt-0 mb-2.5 text-[clamp(38px,5.6vw,62px)] leading-none font-extrabold tracking-[-.03em]">{MONTHS[m]}</h2>
            <span className="inline-block rounded-full border border-[#ffffff40] bg-[#ffffff26] px-[11px] py-[3px] text-xs font-semibold backdrop-blur-[8px] [text-shadow:none]">
              {monthCount} {monthCount === 1 ? 'note' : 'notes'} pinned
            </span>
            {live && todaySky?.temp != null && todaySky.code != null && today.startsWith(`${y}-${pad(m + 1)}`) && (
              <SkyPill temp={todaySky.temp} code={todaySky.code} place={todaySky.place} />
            )}
          </div>
          {go && (
            <div className="ml-auto flex gap-1.5">
              <NavBtn onClick={() => go(-1)} label="Previous month"><ChevronLeft width={20} height={20} /></NavBtn>
              <NavBtn onClick={() => go(1)} label="Next month, tear off this page"><ChevronRight width={20} height={20} /></NavBtn>
            </div>
          )}
        </div>
        <div className="absolute right-2.5 bottom-[7px] z-[2] flex items-center gap-1.5">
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
              const hols = holidaysOn(k);
              const hol = hols[0];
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
                    <b className={cx('relative grid size-[26px] flex-none place-items-center rounded-full text-sm font-semibold', isToday && 'bg-acc-strong text-white')}>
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
                    <span aria-hidden="true" className="-mt-1 flex min-w-0 pl-0.5 text-[10.5px] leading-[13px] max-[640px]:hidden" title={hols.map(h => h.name).join(', ')}>
                      <span className={cx('truncate', hol.public ? 'font-semibold text-acc-strong' : 'text-mute')}>{hol.name}</span>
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

      {/* lifting by hand: the paper's bottom edge and its corner can be taken hold of */}
      {turnable && live && (
        <>
          <div data-turn="edge" aria-hidden="true" className="absolute inset-x-0 bottom-0 z-[3] h-3 cursor-grab touch-pan-y active:cursor-grabbing" />
          <div
            data-turn="corner"
            aria-hidden="true"
            title="Drag to turn the page"
            className="absolute right-0 bottom-0 z-[4] size-12 cursor-grab touch-none active:cursor-grabbing"
            onPointerEnter={e => { if (e.pointerType === 'mouse') onCornerHover?.(true); }}
            onPointerLeave={e => { if (e.pointerType === 'mouse') onCornerHover?.(false); }}
          />
        </>
      )}
      {lift && live && (
        <>
          {/* the lifted page bends: shading across it and a sheen on the curve */}
          <motion.div aria-hidden="true" style={{ opacity: lift }} className="pointer-events-none absolute inset-0 z-[6] [background:linear-gradient(160deg,#0000_40%,#00000024),linear-gradient(115deg,#ffffff30,#fff0_35%)]" />
          {/* the corner curls over, showing the back of the paper */}
          <motion.div
            aria-hidden="true"
            style={{ width: fold, height: fold }}
            className="pointer-events-none absolute right-0 bottom-0 z-[7] drop-shadow-[-3px_-3px_5px_#0003] [clip-path:polygon(0_0,100%_0,0_100%)] [background:linear-gradient(135deg,color-mix(in_srgb,var(--paper)_80%,#000)_0%,color-mix(in_srgb,var(--paper)_94%,#fff)_45%,var(--paper)_100%)]"
          />
        </>
      )}
      {/* the page underneath catches the shadow of the one lifting off it */}
      {shade && <motion.div aria-hidden="true" style={{ opacity: shade }} className="pointer-events-none absolute inset-0 z-[6] bg-[linear-gradient(#00000030,#0000_60%)]" />}
      {rehang && <motion.div aria-hidden="true" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.44, ease: ease.out }} className="pointer-events-none absolute inset-0 z-[6] bg-[#00000026]" />}
    </motion.section>
  );
}

function NavBtn({ onClick, label, children }: { onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid size-11 cursor-pointer place-items-center rounded-full border-0 bg-[#ffffffe0] text-[#1d2731] shadow-[0_2px_8px_#0002] [text-shadow:none] transition-[transform,background-color] duration-150 ease-out hover:bg-white active:scale-[.96] active:duration-[60ms] motion-reduce:active:scale-100"
    >
      {children}
    </button>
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

/** today's weather, frosted, beside the notes count */
function SkyPill({ temp, code, place }: { temp: number; code: number; place?: string }) {
  return (
    <span className="ml-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#ffffff40] bg-[#ffffff26] px-[11px] py-[3px] text-xs font-semibold backdrop-blur-[8px] [text-shadow:none] tabular-nums">
      <WeatherIcon code={code} size={14} />{temp}°{place && <span className="font-medium opacity-85 max-[640px]:hidden">{place}</span>}
    </span>
  );
}
