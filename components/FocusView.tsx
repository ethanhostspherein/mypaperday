'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, animate, motion, useAnimate, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { usePlanner, usePlannerTimer } from './PlannerProvider';
import { CheckIcon, HourglassMark, PauseIcon, PlayIcon } from './Icons';
import { Button, Card, Seg, cx } from './ui';
import { PageHeader } from './PageHeader';
import { fmtTimer } from '@/lib/dates';
import { ease, t } from '@/lib/motion';
import { SoundDeck } from './SoundDeck';
import { FocusFullscreen } from './FocusFullscreen';
import { Maximize2 } from 'lucide-react';
import { FocusStats } from './FocusStats';
import { FocusTaskPicker } from './FocusTaskPicker';

const PRESETS = [15, 25, 30, 45, 60, 90];
/** done: the big time blinks twice, like a ringing clock */
const RANG = { opacity: [1, 0.45, 1, 0.45, 1, 1], transition: { duration: 1.6, times: [0, 0.15, 0.3, 0.45, 0.6, 1], ease: ease.out } };
const STILL = { opacity: 1, transition: t.quick };

export function FocusView() {
  const { ready, toggleTimer, resetTimer, setTimerLength, setTimerTask, notes, today, sessions, toggleNote } = usePlanner();
  const timer = usePlannerTimer();
  const [big, setBig] = useState(false);
  const closeBig = useCallback(() => setBig(false), []);
  if (!ready) return <div className="min-h-[70vh]" />;

  const task = notes.find(n => n.id === timer.taskId);
  const label = timer.running ? 'Pause' : timer.left > 0 && timer.left < timer.len ? 'Resume' : 'Start timer';
  const todayMins = sessions.filter(s => new Date(s.at).toDateString() === new Date().toDateString()).reduce((a, s) => a + s.minutes, 0);
  const rang = timer.left === 0;

  return (
    <div>
    <PageHeader title="Timer" tip="timer">
      <Button variant="ghost" onClick={() => setBig(true)} className="min-h-11" aria-label="Full screen timer">
        <Maximize2 size={16} aria-hidden />Full screen
      </Button>
    </PageHeader>
    <div className="grid min-h-[calc(100dvh-260px)] grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-center gap-7 max-[860px]:min-h-0 max-[860px]:grid-cols-[minmax(0,1fr)]">
      <div className="grid justify-items-center gap-2.5">
        <Dial />
        <p className="m-0 min-h-5 text-[13px] text-mute">
          {timer.running ? 'The sand is running. Pause to change the length.' : rang ? `Done. ${Math.round(timer.len / 60)} min logged.` : 'Pick a length, then start the timer. Drag to spin the glass.'}
        </p>
      </div>
      <div className="grid content-center gap-4">
        <Card className="p-[26px]" aria-label="Timer">
          <motion.div
            aria-live="off"
            initial={false}
            animate={rang ? RANG : STILL}
            className={cx(
              'mt-1.5 mb-[18px] text-[clamp(64px,8vw,96px)] leading-none font-bold tracking-[-.04em] tabular-nums transition-colors duration-300',
              rang && 'text-acc-strong',
            )}
          >
            {/* once it rings, show the length that was finished, not 00:00 */}
            {fmtTimer(rang ? timer.len : timer.left)}
          </motion.div>
          <div className="mb-[18px] grid grid-cols-6 gap-1.5 max-[420px]:grid-cols-3" role="group" aria-label="Length">
            {PRESETS.map(p => {
              const on = timer.len === p * 60;
              return (
                <button
                  key={p}
                  aria-pressed={on}
                  onClick={() => setTimerLength(p * 60)}
                  disabled={timer.running}
                  className={cx(
                    'min-h-[42px] cursor-pointer rounded-[10px] border px-1 text-[13px] font-medium whitespace-nowrap',
                    'transition-[transform,background-color,color,border-color] duration-150 ease-out active:not-disabled:scale-[.96] active:not-disabled:duration-[60ms] motion-reduce:active:scale-100',
                    'disabled:cursor-default disabled:opacity-50',
                    on ? 'border-acc-strong bg-[color-mix(in_srgb,var(--acc)_8%,var(--panel))] text-acc-strong' : 'border-line bg-panel hover:not-disabled:bg-soft',
                  )}
                >
                  {p} min
                </button>
              );
            })}
          </div>
          <FocusTaskPicker />
          <Button variant="dark" className="w-full text-on-ink" onClick={toggleTimer}>
            {timer.running ? <PauseIcon width={16} height={16} /> : <PlayIcon width={16} height={16} />}{label}
          </Button>
          <div className="mt-2.5 mb-1 flex flex-wrap justify-center gap-4">
            <Button variant="link" className="pointer-coarse:min-h-11 pointer-coarse:px-2" onClick={resetTimer}>Reset</Button>
            {task && !task.done && (
              <Button variant="link" className="pointer-coarse:min-h-11 pointer-coarse:px-2" onClick={() => { toggleNote(task.id, task.repeat ? today : undefined); setTimerTask(''); }}>
                <CheckIcon width={12} height={12} />Mark “{task.text}” done
              </Button>
            )}
          </div>
          <SoundDeck />
          <h2 className="mt-5 mb-2 flex justify-between border-t border-line pt-[18px] text-sm font-semibold">
            Recent sessions <small className="font-medium text-mute">{todayMins} min today</small>
          </h2>
          {sessions.length ? (
            <ul className="m-0 list-none p-0">
              <AnimatePresence initial={false}>
                {sessions.slice(0, 5).map(s => (
                  <motion.li
                    key={s.at}
                    layout
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: ease.out } }}
                    exit={{ opacity: 0, transition: t.exit }}
                    transition={t.layout}
                    className="flex justify-between gap-2.5 border-b border-line py-[7px] text-sm last:border-b-0"
                  >
                    <span>{s.task}</span>
                    <small className="whitespace-nowrap text-mute">{s.minutes} min · {new Date(s.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          ) : (
            <p className="m-0 text-sm text-mute">Finished sessions will show up here.</p>
          )}
        </Card>
        <FocusStats sessions={sessions} />
      </div>
      <FocusFullscreen open={big} onClose={closeBig} />
    </div>
    </div>
  );
}

const Hourglass3D = dynamic(() => import('./Hourglass3D'), {
  ssr: false,
  loading: () => <div className="grid size-full place-items-center"><HourglassMark size={96} /></div>,
});

/**
 * The 3D hourglass. Before a session the sand lies in the bottom bulb; Start timer swings the glass
 * end over end, and the sand runs from the top bulb into the bottom one as the time goes.
 * Arrow keys (or the length buttons) set the time while it isn't running; Enter turns it over.
 */
function Dial() {
  const { setTimerLength, toggleTimer } = usePlanner();
  const timer = usePlannerTimer();
  const reduce = useReducedMotion();
  const fresh = !timer.running && timer.left === timer.len;
  const fill = fresh || timer.left === 0 ? 0 : timer.left / timer.len;

  // starting from a fresh glass turns it over
  const [flipAt, setFlipAt] = useState(0);
  const was = useRef(timer.running);
  useEffect(() => {
    if (timer.running && !was.current && timer.left >= timer.len - 1) setFlipAt(Date.now());
    was.current = timer.running;
  }, [timer.running, timer.left, timer.len]);

  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleTimer(); return; }
    if (timer.running) return;
    const m = Math.round(timer.len / 60);
    const to = ({ ArrowUp: m + 1, ArrowRight: m + 1, ArrowDown: m - 1, ArrowLeft: m - 1, PageUp: m + 5, PageDown: m - 5, Home: 1, End: 90 } as Record<string, number>)[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setTimerLength(Math.min(90, Math.max(1, to)) * 60);
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Focus length in minutes. Enter starts the timer."
      aria-valuemin={1}
      aria-valuemax={90}
      aria-valuenow={Math.round(timer.len / 60)}
      aria-valuetext={timer.running ? `${fmtTimer(timer.left)} left` : `${Math.round(timer.len / 60)} minutes`}
      onKeyDown={key}
      onDoubleClick={() => { if (!timer.running) toggleTimer(); }}
      className="aspect-[4/5] w-[min(380px,100%)] rounded-3xl focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-acc max-[860px]:w-[min(250px,64vw)]"
    >
      <Hourglass3D fill={fill} running={timer.running} flipAt={flipAt} still={!!reduce} />
    </div>
  );
}
