'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, type Variant } from 'motion/react';
import { Pin as PinGlyph, PinOff } from 'lucide-react';
import { usePlanner, type Color, type Note } from './PlannerProvider';
import { Swatches } from './Swatches';
import { CloseIcon, PencilIcon } from './Icons';
import { Button, Check, NOTE_BG, Pin, cx } from './ui';
import { HolidayTag, JournalLine } from './DailyBits';
import { MONTHS, WEEKDAYS, dowIndex, parseKey } from '@/lib/dates';
import { ease, slap, t } from '@/lib/motion';
import { useForecast, useHolidays } from '@/lib/daily';
import { wmo } from '@/lib/wmo';

// struck-through text draws a line left to right instead of snapping
const EASE_OUT = 'easeOut' as const;
const STRIKE = 'justify-self-start bg-[linear-gradient(currentColor_0_0)] bg-no-repeat transition-[background-size,color,opacity] duration-[220ms] ease-[cubic-bezier(.4,0,.2,1)]';
const strike = (done: boolean) => (done ? '[background-position:left_55%] [background-size:100%_1.5px]' : '[background-position:right_55%] [background-size:0_1.5px]');

/**
 * The day page that opens over the month, as in the reel: the month blurs back while one frosted
 * card scales up, and the lead note swings on its pin before it settles. Leaves faster than it arrives.
 * Rendered inside <AnimatePresence>, which plays the exits before unmounting.
 */
export function DayCard({ origin, onClose }: { origin: { x: number; y: number }; onClose: () => void }) {
  const { selected, today, notesOn, priorityOn, setPriority, fresh, addNote, toggleNote, openEditor } = usePlanner();
  const self = useRef<HTMLDivElement>(null);
  const firstField = useRef<HTMLInputElement>(null);
  const returnTo = useRef<Element | null>(null);
  // the hanging swing plays when the card opens, not when a different note is pinned to the front
  const opening = useRef(true);
  useEffect(() => { opening.current = false; }, []);
  useEffect(() => {
    returnTo.current = document.activeElement;
    // ready to type on desktop; on touch, don't throw the keyboard up uninvited
    if (matchMedia('(pointer: fine)').matches) firstField.current?.focus({ preventScroll: true });
    return () => { (returnTo.current as HTMLElement | null)?.focus?.({ preventScroll: true }); };
  }, []);
  const [text, setText] = useState('');
  const [time, setTime] = useState('');
  const [color, setColor] = useState<Color>('yellow');
  const d = parseKey(selected);
  const list = notesOn(selected);
  // the priority takes the front of the day; without one, the first open note stands in
  const pr = priorityOn(selected);
  const lead = pr ?? list.find(n => !n.done) ?? list[0];
  const rest = list.filter(n => n.id !== lead?.id);
  const w = useForecast().on(selected);
  const sky = w ? wmo(w.code) : null;
  const hols = useHolidays([d.getFullYear()]).on(selected);

  useEffect(() => {
    // Escape closes only the top layer: the note editor handles its own first.
    const k = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const above = [...document.querySelectorAll('.modal, [aria-modal="true"]')].some(el => el !== self.current);
      if (!above) onClose();
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [onClose]);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    addNote({ text: text.trim(), date: selected, time, color });
    setText('');
    setTime('');
  };

  return (
    <div
      ref={self}
      className="dayover absolute inset-x-0 top-4 bottom-0 z-[15] rounded-2xl max-[640px]:fixed max-[640px]:inset-0 max-[640px]:z-50 max-[640px]:rounded-none"
      onMouseDown={e => { if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.inner !== undefined) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-label={`${WEEKDAYS[dowIndex(d)]} ${d.getDate()} ${MONTHS[d.getMonth()]}`}
    >
      {/* the month blurs back */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[color-mix(in_srgb,var(--bg)_40%,transparent)]"
        initial={{ opacity: 0, backdropFilter: 'blur(0px) saturate(1)' }}
        animate={{ opacity: 1, backdropFilter: 'blur(14px) saturate(1.05)', transition: { duration: 0.36, ease: ease.out } }}
        exit={{ opacity: 0, backdropFilter: 'blur(0px) saturate(1)', transition: { duration: 0.2, ease: ease.in } }}
      />
      <motion.div
        data-inner
        className="absolute inset-0 flex flex-col items-center justify-center gap-[18px] overflow-y-auto px-[18px] py-7 max-[640px]:justify-start max-[640px]:px-3.5 max-[640px]:pt-16 max-[640px]:pb-6"
        style={{ transformOrigin: `${origin.x}px ${origin.y - 16}px` }}
        initial={{ opacity: 0, y: 14, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.34, delay: 0.04, ease: ease.out } }}
        exit={{ opacity: 0, y: 6, scale: 0.96, transition: { duration: 0.16, ease: ease.in } }}
      >
        <Button variant="icon" className="absolute top-3.5 right-3.5" onClick={onClose} aria-label="Close day"><CloseIcon width={18} height={18} /></Button>
        <div className="flex items-center justify-center gap-[clamp(20px,4vw,44px)] rounded-[26px] border border-[color-mix(in_srgb,#fff_70%,transparent)] bg-[color-mix(in_srgb,var(--paper)_62%,transparent)] px-[clamp(24px,4vw,44px)] py-[clamp(22px,3vw,34px)] shadow-[0_34px_70px_-30px_#0007,inset_0_1px_0_#ffffffc0] backdrop-blur-[20px] backdrop-saturate-[1.2] max-[640px]:w-full max-[640px]:flex-col max-[640px]:gap-[18px] max-[640px]:px-4 max-[640px]:pt-5 max-[640px]:pb-[22px]">
          <div className="relative flex min-w-[170px] flex-col items-start max-[640px]:min-w-0 max-[640px]:items-center">
            <small className="text-[13px] font-semibold text-mute">{MONTHS[d.getMonth()]} {d.getFullYear()}</small>
            <strong className="mt-1.5 mb-1 text-[clamp(80px,9vw,112px)] leading-[.95] font-extrabold tracking-[-.05em] text-[light-dark(#1f2b3a,var(--ink))] max-[640px]:text-[64px]">{d.getDate()}</strong>
            <span className="text-[19px] font-semibold">{WEEKDAYS[dowIndex(d)]}</span>
            <em className="mt-1.5 font-hand text-[19px] font-bold text-acc-strong not-italic">{list.length ? `${list.length} ${list.length === 1 ? 'note' : 'notes'}` : 'Open day'}</em>
            {hols.length > 0 && (
              <ul className="m-0 mt-2 grid max-w-[220px] list-none gap-0.5 p-0 text-[13px] leading-[18px] max-[640px]:justify-items-center">
                {hols.map(h => <li key={h.name} className="flex min-w-0 max-w-full"><HolidayTag h={h} /></li>)}
              </ul>
            )}
            {w && sky && (
              <p className="m-0 mt-2 flex items-center gap-1.5 text-[13px] leading-[18px] text-mute tabular-nums">
                <sky.Icon aria-hidden size={15} strokeWidth={2} className="flex-none text-ink" />
                <span className="text-ink">{sky.label}</span>
                <span>{w.hi}° / {w.lo}°</span>
                {w.rain >= 30 && <span>· {w.rain}% rain</span>}
              </p>
            )}
            {selected <= today && (
              <label className="mt-3 block w-[220px] max-w-full border-b border-line pb-0.5 max-[640px]:w-[min(300px,100%)]">
                <span className="block text-xs font-semibold text-mute">One line</span>
                <JournalLine day={selected} placeholder={selected === today ? 'How did today go?' : 'How did the day go?'} />
              </label>
            )}
          </div>
          <div className="flex items-center gap-[22px] max-[640px]:flex-col max-[640px]:gap-4">
            {lead ? (
              <BigSticky
                key={lead.id}
                n={lead}
                pinned={!!pr}
                swing={opening.current && !fresh.has(lead.id)}
                slapIn={fresh.has(lead.id)}
                onToggle={() => toggleNote(lead.id, lead.date)}
                onEdit={() => openEditor(lead.id)}
                onPin={on => setPriority(lead.id, on)}
              />
            ) : (
              <div className="flex min-h-[200px] w-[220px] flex-col justify-center border-2 border-dashed border-line bg-soft px-4 pt-[34px] pb-3 font-hand text-[22px] leading-[1.1] font-bold text-mute max-[640px]:min-h-[130px] max-[640px]:w-[min(260px,100%)]">
                <span>Nothing pinned yet. Write one below.</span>
              </div>
            )}
            {rest.length > 0 && (
              <ul className="m-0 grid w-[250px] list-none gap-1.5 p-0 max-[640px]:w-[min(300px,100%)]">
                {rest.map(n => (
                  <motion.li
                    key={n.id}
                    layoutId={`daynote-${n.id}`}
                    transition={{ layout: t.layout }}
                    variants={slap(0)}
                    initial={fresh.has(n.id) ? 'hidden' : false}
                    animate="shown"
                    className={cx('flex items-center gap-2 rounded-[4px] px-2 py-[7px] font-hand text-[19px] leading-[1.1] font-bold text-note-ink shadow-[0_4px_10px_-6px_#0006]', NOTE_BG[n.color])}
                  >
                    <Check done={n.done} onToggle={() => toggleNote(n.id, n.date)} label={`Done: ${n.text}`} />
                    <span className={cx('flex-1', STRIKE, strike(n.done))}>{n.text}</span>
                    {n.time && <small className="font-sans text-xs font-semibold text-note-mute">{n.time}</small>}
                    {!n.repeat && (
                      <Button variant="icon-sm" className="border-[#0000001a]! bg-[#ffffff80]! text-note-ink! hover:bg-[#ffffffb0]!" aria-label={`Pin to front: ${n.text}`} title="Pin to front" onClick={() => setPriority(n.id)}>
                        <PinGlyph aria-hidden size={14} strokeWidth={2} />
                      </Button>
                    )}
                    <Button variant="icon-sm" className="border-[#0000001a]! bg-[#ffffff80]! text-note-ink! hover:bg-[#ffffffb0]!" aria-label={`Edit ${n.text}`} onClick={() => openEditor(n.id)}>
                      <PencilIcon width={14} height={14} />
                    </Button>
                  </motion.li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <motion.form
          className="flex w-[min(640px,100%)] flex-wrap items-center gap-2.5 rounded-[14px] bg-panel p-2 shadow-card"
          onSubmit={add}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.24, delay: 0.14, ease: ease.out } }}
        >
          <div className="mx-1"><Swatches value={color} onChange={setColor} label="Note colour" /></div>
          <input ref={firstField} className="min-h-10 flex-[1_1_180px] rounded-[10px] border border-line bg-soft px-3 text-base" value={text} onChange={e => setText(e.target.value)} placeholder="Write a note for this day" aria-label="New note" />
          <input type="time" className="min-h-10 rounded-[10px] border border-line bg-soft px-3 text-base" value={time} onChange={e => setTime(e.target.value)} aria-label="Time" />
          <Button variant="primary" type="submit">Pin it</Button>
        </motion.form>
      </motion.div>
    </div>
  );
}

/** The lead note, big, hanging from its pin. Shares a layoutId with its row in the stack. */
function BigSticky({ n, pinned, onToggle, onEdit, onPin, ...arrive }: {
  n: Note; pinned: boolean; swing: boolean; slapIn: boolean; onToggle: () => void; onEdit: () => void; onPin: (on: boolean) => void;
}) {
  // how it arrives is decided when it mounts, so re-renders (typing below, a tick) never cut the swing short
  const [{ swing, slapIn }] = useState(arrive);
  const r = n.r;
  // drops in tilted, swings past rest and back, then settles (700ms, after the card has grown)
  const hang: Variant = {
    rotate: [r + 11, r - 3.5, r + 1.2, r], y: [-16, 0, 0, 0], opacity: [0, 1, 1],
    transition: {
      rotate: { duration: 0.7, delay: 0.11, times: [0, 0.55, 0.78, 1], ease: EASE_OUT },
      y: { duration: 0.7, delay: 0.11, times: [0, 0.55, 0.78, 1], ease: EASE_OUT },
      opacity: { duration: 0.7, delay: 0.11, times: [0, 0.3, 1], ease: EASE_OUT },
    },
  };
  return (
    <motion.div
      layoutId={`daynote-${n.id}`}
      transition={{ layout: t.layout }}
      variants={{ ...slap(r), hang }}
      initial={slapIn ? 'hidden' : swing ? { rotate: r + 11, y: -16, opacity: 0 } : false}
      animate={slapIn ? 'shown' : swing ? 'hang' : { rotate: r, y: 0, opacity: 1 }}
      style={{ transformOrigin: '50% 18px' }}
      className={cx(
        'relative flex min-h-[200px] w-[220px] flex-col justify-between gap-3 px-4 pt-[34px] pb-3 text-note-ink shadow-[0_2px_2px_#0001,0_22px_30px_-14px_#0007] max-[640px]:min-h-[130px] max-[640px]:w-[min(260px,100%)]',
        NOTE_BG[n.color],
      )}
    >
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ transformOrigin: '50% 18px' }}
        initial={swing || slapIn ? { opacity: 0, y: -10, scale: 1.7 } : false}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, delay: slapIn ? 0.2 : 0.12, ease: ease.out }}
      >
        <Pin />
      </motion.span>
      <button
        type="button"
        className={cx('border-0 bg-transparent p-0 text-left font-hand text-[30px] leading-[1.05] font-bold text-[inherit]', n.done && 'line-through opacity-60')}
        onClick={onEdit}
        aria-label={`Edit ${n.text}`}
      >
        {n.text}
      </button>
      <footer className="flex items-center gap-2">
        <Check done={n.done} onToggle={onToggle} label={`Done: ${n.text}`} />
        <small className="font-sans text-[13px] font-semibold text-note-mute">{n.time || 'Any time'}</small>
        {pinned ? (
          <button
            type="button"
            onClick={() => onPin(false)}
            aria-label={`Priority: ${n.text}. Unpin`}
            title="Unpin priority"
            className="group/pri ml-auto inline-flex min-h-7 items-center gap-1 rounded-full bg-[#ffffff70] px-2 font-sans text-[11px] font-bold tracking-wide text-note-ink uppercase transition-colors hover:bg-[#ffffffb0] pointer-coarse:min-h-11"
          >
            <PinGlyph aria-hidden size={12} strokeWidth={2.5} className="group-hover/pri:hidden" />
            <PinOff aria-hidden size={12} strokeWidth={2.5} className="hidden group-hover/pri:block" />
            Priority
          </button>
        ) : !n.repeat && (
          <button
            type="button"
            onClick={() => onPin(true)}
            className="ml-auto inline-flex min-h-7 items-center gap-1 rounded-full px-1.5 font-sans text-[11px] font-semibold text-note-mute underline-offset-2 transition-colors hover:text-note-ink hover:underline pointer-coarse:min-h-11"
          >
            <PinGlyph aria-hidden size={12} />
            Pin as priority
          </button>
        )}
      </footer>
    </motion.div>
  );
}
