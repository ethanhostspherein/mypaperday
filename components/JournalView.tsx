'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X, Sticker as StickerIcon } from 'lucide-react';
import { usePlanner } from './PlannerProvider';
import { JournalLine } from './DailyBits';
import { ShareIcon } from './Icons';
import { Button, Card, CardHeader, cx } from './ui';
import { PageHeader } from './PageHeader';
import { Sticker, STICKER_LIST } from './Stickers';
import { InkStamp, StampsCard, useStamps } from './Stamps';
import { YearPixels } from './YearPixels';
import { CycleCard } from './CycleCard';
import { LifeWheel } from './LifeWheel';
import { ChallengesCard } from './Challenges';
import { DaysWithoutCard, StarCard } from './ExtraCards';
import { MAX_STICKERS, addSticker, moveSticker, removeSticker, setPage, usePages, useStickers, type Placed } from '@/lib/journal';
import { MOODS, useCheckins, useWater } from '@/lib/wellbeing';
import { useJournal } from '@/lib/tracking';
import { addDays, dateKey, dowIndex, MONTHS, parseKey, WEEKDAYS } from '@/lib/dates';
import { makeStory } from '@/lib/story';
import { t } from '@/lib/motion';
import { useDayName, useT } from '@/lib/i18n';
import { useDialog } from '@/lib/useDialog';

const MOOD_STAMP_INK = { 1: '#24489b', 2: '#24489b', 3: '#7a4a1e', 4: '#2d6a3e', 5: '#b3261e' } as const;

export function JournalView() {
  const { today, ready } = usePlanner();
  const [day, setDay] = useState('');
  const shown = day || today;
  const [story, setStory] = useState<{ url: string; blob: Blob } | null>(null);
  const [making, setMaking] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const shareBtn = useRef<HTMLButtonElement>(null);
  const data = useStoryData(shown);
  const tr = useT();
  const dayName = useDayName();

  const go = (n: number) => setDay(dateKey(addDays(parseKey(shown), n)));

  const share = async () => {
    setMaking(true);
    try {
      const blob = await makeStory({ ...data, stickers: [...(page.current?.querySelectorAll<SVGSVGElement>('[data-sticker] svg') ?? [])] });
      setStory({ blob, url: URL.createObjectURL(blob) });
    } finally { setMaking(false); }
  };

  if (!ready || !shown) return <main className="mx-auto max-w-[1320px] px-5 py-6" />;
  const d = parseKey(shown);

  return (
    <main className="mx-auto max-w-[1320px] px-5 py-6 max-[640px]:px-3 max-[640px]:py-4">
      <PageHeader title="Journal" tip="journal" stepper={{
        label: dayName(d), onPrev: () => go(-1), onNext: () => go(1), prevLabel: 'Previous day', nextLabel: 'Next day',
        nextDisabled: shown >= today, onToday: shown === today ? undefined : () => setDay(''),
      }}>
        <Button ref={shareBtn} variant="primary" onClick={share} disabled={making}>
          <ShareIcon width={16} height={16} />{making ? '…' : tr('Share as Story')}
        </Button>
      </PageHeader>

      <div className="grid grid-cols-[minmax(0,1fr)_400px] items-start gap-6 max-[1040px]:grid-cols-1">
        <div className="grid gap-6">
          <NotebookPage key={shown} day={shown} date={d} pageRef={page} />
          <StickerSheet day={shown} />
          <ChallengesCard />
          <LifeWheel />
        </div>
        <div className="grid gap-5">
          <StarCard day={today} />
          <YearPixels />
          <DaysWithoutCard day={today} />
          <StampsCard />
          <CycleCard />
        </div>
      </div>

      <AnimatePresence>{story && <StoryDialog story={story} day={shown} returnTo={() => shareBtn.current} onClose={() => { URL.revokeObjectURL(story.url); setStory(null); }} />}</AnimatePresence>
    </main>
  );
}

function useStoryData(day: string) {
  const { notesOn, sessions } = usePlanner();
  const checkins = useCheckins();
  const water = useWater();
  const journal = useJournal();
  const pages = usePages();
  const stamps = useStamps();
  if (!day) return { weekday: '', date: '', done: [], open: 0, stamps: 0 };
  const d = parseKey(day);
  const list = notesOn(day);
  const mood = checkins[day]?.mood;
  const focus = sessions.filter(s => dateKey(new Date(s.at)) === day).reduce((a, s) => a + s.minutes, 0);
  return {
    weekday: WEEKDAYS[dowIndex(d)],
    date: `${d.getDate()} ${MONTHS[d.getMonth()]}`,
    mood: mood ? { face: MOODS[mood - 1].face, label: MOODS[mood - 1].label } : undefined,
    done: list.filter(n => n.done).map(n => n.text),
    open: list.filter(n => !n.done).length,
    line: journal[day],
    page: pages[day],
    water: water.glasses[day] ? { n: water.glasses[day], goal: water.goal } : undefined,
    focus,
    stamps: stamps.filter(s => s.earned).length,
  };
}

/* ---------- the notebook page ---------- */

function NotebookPage({ day, date, pageRef }: { day: string; date: Date; pageRef: React.RefObject<HTMLDivElement | null> }) {
  const pages = usePages();
  const stickers = useStickers()[day] ?? [];
  const mood = useCheckins()[day]?.mood;
  const area = useRef<HTMLTextAreaElement>(null);
  const text = pages[day] ?? '';
  const dayName = useDayName();
  const tr = useT();

  // the page grows with the writing, a line at a time
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(576, Math.ceil(el.scrollHeight / 32) * 32)}px`;
  }, [text]);

  return (
    <div className="relative pb-2 pr-2">
      {/* the pages underneath, peeking out */}
      <div aria-hidden="true" className="absolute inset-0 top-2 left-2 rounded-[3px] bg-[#f3ecdd] shadow-[0_1px_2px_#0000001f]" />
      <div aria-hidden="true" className="absolute inset-0 top-1 left-1 right-1 bottom-1 rounded-[3px] bg-[#f8f2e6] shadow-[0_1px_2px_#0000001a]" />

      <div ref={pageRef} className="ruled relative overflow-hidden rounded-[3px] shadow-[0_1px_1px_#0000001a,0_10px_26px_-8px_#3a2a1a59]">
        {/* punched holes down the left */}
        <div aria-hidden="true" className="absolute top-0 bottom-0 left-[18px] flex flex-col justify-around py-10">
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className="block size-[18px] rounded-full bg-bg shadow-[inset_1px_2px_3px_#00000047,0_1px_0_#ffffffb3]" />
          ))}
        </div>

        <header className="h-32 pr-6 pl-20">
          <p className="m-0 h-16 truncate pt-5 font-hand text-[34px] leading-[44px] font-bold text-[#25324a] max-[640px]:pt-6 max-[640px]:text-[25px] max-[640px]:leading-[40px]">
            {dayName(date)}
          </p>
          <div className="flex h-8 items-end">
            <JournalLine day={day} placeholder={tr('Today in one line…')} className="h-8! text-[21px]! leading-8! text-[#25324a]! placeholder:text-[#8a95a8]!" />
          </div>
        </header>

        {mood && (
          <div className="pointer-events-none absolute top-3 right-4 max-[640px]:top-14 max-[640px]:right-1" title={`Feeling ${MOODS[mood - 1].label.toLowerCase()}`}>
            <InkStamp s={{ id: 'mood' + mood, title: `Feeling ${MOODS[mood - 1].label}`, glyph: 'smile', ink: MOOD_STAMP_INK[mood], earned: true, hint: '' }} size={96} tilt={-12} />
          </div>
        )}

        <textarea
          ref={area}
          value={text}
          onChange={e => setPage(day, e.target.value)}
          aria-label={`Journal page for ${date.getDate()} ${MONTHS[date.getMonth()]}`}
          placeholder="Write about your day. What happened, what you felt, what you're grateful for…"
          spellCheck
          className="block min-h-[576px] w-full resize-none overflow-hidden border-0 bg-transparent pt-0 pr-6 pb-8 pl-20 font-hand text-[21px] leading-8 text-[#25324a] outline-none placeholder:text-[#8a95a8] max-[640px]:pr-3"
        />

        {/* the stickers, stuck on top */}
        <div className="pointer-events-none absolute inset-0">
          {stickers.map(p => <PlacedSticker key={p.id} p={p} day={day} pageRef={pageRef} />)}
        </div>

        {/* the bottom corner curls up a little */}
        <div aria-hidden="true" className="pointer-events-none absolute right-0 bottom-0 size-14 bg-[linear-gradient(135deg,transparent_50%,#e8dcc6_50%,#fbf6ea_70%)] shadow-[-3px_-3px_6px_-2px_#0000002e] [clip-path:polygon(100%_0,100%_100%,0_100%)]" />
      </div>
    </div>
  );
}

function PlacedSticker({ p, day, pageRef }: { p: Placed; day: string; pageRef: React.RefObject<HTMLDivElement | null> }) {
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const start = useRef<{ dx: number; dy: number } | null>(null);
  const label = STICKER_LIST.find(s => s.id === p.s)?.label ?? 'Sticker';
  const at = drag ?? { x: p.x, y: p.y };

  const rel = (e: React.PointerEvent) => {
    const r = pageRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };

  return (
    <button
      type="button"
      data-sticker=""
      aria-label={`${label} sticker. Drag to move, Delete to peel off.`}
      title="Drag to move · double-click to peel off"
      className={cx('pointer-events-auto absolute cursor-grab touch-none border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-acc', drag && 'z-10 cursor-grabbing')}
      style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%`, transform: `translate(-50%,-50%) rotate(${p.r}deg) scale(${drag ? 1.08 : 1})`, transition: drag ? 'none' : 'transform .2s ease-out' }}
      onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const r = rel(e);
        start.current = { dx: r.x - p.x, dy: r.y - p.y };
        setDrag({ x: p.x, y: p.y });
      }}
      onPointerMove={e => {
        if (!start.current) return;
        const r = rel(e);
        setDrag({ x: Math.max(0.03, Math.min(0.97, r.x - start.current.dx)), y: Math.max(0.02, Math.min(0.98, r.y - start.current.dy)) });
      }}
      onPointerUp={() => {
        if (drag) moveSticker(day, p.id, drag.x, drag.y);
        start.current = null;
        setDrag(null);
      }}
      onDoubleClick={() => removeSticker(day, p.id)}
      onKeyDown={e => {
        if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSticker(day, p.id); return; }
        const step = e.shiftKey ? 0.05 : 0.01;
        const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
        if (mv) { e.preventDefault(); moveSticker(day, p.id, p.x + mv[0], p.y + mv[1]); }
      }}
    >
      <Sticker id={p.s} size={84} lifted={!!drag} />
    </button>
  );
}

/* ---------- the sticker sheet ---------- */

function StickerSheet({ day }: { day: string }) {
  const placed = useStickers()[day]?.length ?? 0;
  const full = placed >= MAX_STICKERS;
  return (
    <Card aria-labelledby="sheet-title">
      <CardHeader title="Stickers" id="sheet-title" icon={StickerIcon} meta={full ? 'This page is full' : 'Tap one to stick it on the page'} />
      {/* the backing sheet: glossy, with faint kiss-cut outlines */}
      <div className="rounded-[10px] bg-[linear-gradient(160deg,#ffffff,#eef1f4_45%,#e3e7ec)] p-4 shadow-[inset_0_0_0_1px_#d5dbe2,inset_0_1px_0_#fff,0_2px_6px_-2px_#0000002e]">
        <ul className="m-0 grid list-none grid-cols-5 gap-3 p-0 max-[520px]:grid-cols-4">
          {STICKER_LIST.map(s => (
            <li key={s.id} className="grid place-items-center">
              <motion.button
                type="button"
                aria-label={`Stick a ${s.label.toLowerCase()} on the page`}
                title={s.label}
                disabled={full}
                whileHover={{ y: -3, rotate: -4 }}
                whileTap={{ scale: 0.92 }}
                transition={{ type: 'spring', duration: 0.3, bounce: 0 }}
                onClick={() => addSticker(day, s.id)}
                className="grid cursor-pointer place-items-center rounded-xl border-0 bg-transparent p-1 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Sticker id={s.id} size={58} />
              </motion.button>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

/* ---------- the story preview ---------- */

function StoryDialog({ story, day, onClose, returnTo }: { story: { url: string; blob: Blob }; day: string; onClose: () => void; returnTo: () => HTMLElement | null }) {
  const box = useRef<HTMLDivElement>(null);
  const [canShare, setCanShare] = useState(false);
  const file = new File([story.blob], `mypaperday-${day}.png`, { type: 'image/png' });
  useEffect(() => { setCanShare(!!navigator.canShare?.({ files: [file] })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // focus, Tab, Esc, the page behind made inert; focus goes back to the Share button
  useDialog(box, { onClose, returnFocus: returnTo });

  return (
    <motion.div
      className="fixed inset-0 z-50 grid place-items-center bg-[#1a1510b3] p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        ref={box} role="dialog" aria-modal="true" aria-label="Share as Story"
        className="grid max-h-full gap-3 rounded-2xl bg-panel p-4 shadow-card"
        initial={{ y: 16, scale: 0.97 }} animate={{ y: 0, scale: 1, transition: t.base }} exit={{ y: 8, opacity: 0 }}
      >
        <div className="flex items-center">
          <h2 className="m-0 mr-auto text-[15px] font-semibold">Your Story</h2>
          <Button variant="icon" aria-label="Close" onClick={onClose}><X size={16} aria-hidden /></Button>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={story.url} alt="Today's journal page as a Story picture" className="block h-[min(62dvh,640px)] w-auto rounded-lg shadow-[0_6px_20px_-6px_#0006]" />
        <div className="flex gap-2">
          {canShare && (
            <Button variant="primary" className="flex-1" onClick={() => navigator.share({ files: [file], title: 'My day' }).catch(() => {})}>
              <ShareIcon width={16} height={16} />Share
            </Button>
          )}
          <a href={story.url} download={file.name} className="inline-flex min-h-10 flex-1 items-center justify-center rounded-full border border-line bg-panel px-4 text-sm font-medium text-ink no-underline hover:bg-soft">
            Save picture
          </a>
        </div>
      </motion.div>
    </motion.div>
  );
}
