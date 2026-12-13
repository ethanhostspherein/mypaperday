'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useAnimate, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { usePlanner } from './PlannerProvider';
import { CheckIcon, PauseIcon, PlayIcon } from './Icons';
import { Button, Card, Seg, cx } from './ui';
import { fmtTimer } from '@/lib/dates';
import { ease, t } from '@/lib/motion';
import { Ambient, SOUNDS, loadSoundPrefs, saveSoundPrefs, type SoundKind, type SoundPrefs } from '@/lib/ambient';
import { FocusStats } from './FocusStats';
import { FocusTaskPicker } from './FocusTaskPicker';

const PRESETS = [15, 25, 30, 45, 60];
/** done: the big time blinks twice, like a ringing clock */
const RANG = { opacity: [1, 0.45, 1, 0.45, 1, 1], transition: { duration: 1.6, times: [0, 0.15, 0.3, 0.45, 0.6, 1], ease: ease.out } };
const STILL = { opacity: 1, transition: t.quick };

export function FocusView() {
  const { ready, timer, toggleTimer, resetTimer, setTimerLength, setTimerTask, notes, today, sessions, toggleNote } = usePlanner();
  if (!ready) return <div className="min-h-[70vh]" />;

  const task = notes.find(n => n.id === timer.taskId);
  const label = timer.running ? 'Pause' : timer.left > 0 && timer.left < timer.len ? 'Resume focus' : 'Start focus';
  const todayMins = sessions.filter(s => new Date(s.at).toDateString() === new Date().toDateString()).reduce((a, s) => a + s.minutes, 0);
  const rang = timer.left === 0;

  return (
    <div className="grid min-h-[calc(100dvh-160px)] grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-center gap-7 max-[860px]:min-h-0 max-[860px]:grid-cols-[minmax(0,1fr)]">
      <div className="grid justify-items-center gap-2.5">
        <Dial />
        <p className="m-0 min-h-5 text-[13px] text-mute">
          {timer.running ? 'Ticking. Pause to adjust the time.' : rang ? `Done. ${Math.round(timer.len / 60)} min logged.` : 'Turn the dial to set the time'}
        </p>
      </div>
      <div className="grid content-center gap-4">
        <Card className="p-[26px]">
          <h1 className="m-0 text-lg font-semibold">Focus timer</h1>
          <motion.div
            aria-live="off"
            initial={false}
            animate={rang ? RANG : STILL}
            className={cx(
              'mt-1.5 mb-[18px] text-[clamp(64px,8vw,96px)] leading-none font-bold tracking-[-.04em] tabular-nums transition-colors duration-300',
              rang && 'text-acc-strong',
            )}
          >
            {fmtTimer(timer.left)}
          </motion.div>
          <div className="mb-[18px] grid grid-cols-5 gap-1.5" role="group" aria-label="Length">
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
          <Button variant="dark" className="w-full" onClick={toggleTimer}>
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
          <SoundControl running={timer.running} />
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
    </div>
  );
}

/**
 * Background sound picker. Sound plays while the timer runs, or any time with "Play now".
 * The AudioContext is only created inside a user gesture (first click/keypress on the page once a sound is chosen).
 */
function SoundControl({ running }: { running: boolean }) {
  const engine = useRef<Ambient | null>(null);
  const [prefs, setPrefs] = useState<SoundPrefs>({ kind: 'off', volume: 0.5 });
  const [loaded, setLoaded] = useState(false);
  const [playNow, setPlayNow] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  const get = () => (engine.current ??= new Ambient());
  const unlock = () => {
    const e = get();
    e.unlock();
    if (e.unlocked) setUnlocked(true);
  };

  useEffect(() => { setPrefs(loadSoundPrefs()); setLoaded(true); }, []);
  useEffect(() => { if (loaded) saveSoundPrefs(prefs); }, [loaded, prefs]);
  useEffect(() => () => { engine.current?.dispose(); engine.current = null; }, []);

  // Browsers only allow audio after a gesture: the first click or key anywhere (e.g. on Start) creates the context.
  useEffect(() => {
    if (unlocked || prefs.kind === 'off') return;
    const on = () => unlock();
    document.addEventListener('pointerdown', on, true);
    document.addEventListener('keydown', on, true);
    return () => { document.removeEventListener('pointerdown', on, true); document.removeEventListener('keydown', on, true); };
  }, [unlocked, prefs.kind]); // eslint-disable-line react-hooks/exhaustive-deps

  const active = prefs.kind !== 'off' && (running || playNow);
  useEffect(() => { engine.current?.setVolume(prefs.volume); }, [prefs.volume, unlocked]);
  useEffect(() => { engine.current?.play(active ? prefs.kind : 'off'); }, [active, prefs.kind, unlocked]);

  const pick = (kind: SoundKind) => {
    if (kind !== 'off') unlock();
    else setPlayNow(false);
    setPrefs(p => ({ ...p, kind }));
  };

  return (
    <div className="mt-3.5 grid gap-2 border-t border-line pt-3.5">
      <div className="flex min-h-7 items-center justify-between gap-2.5">
        <span className="text-xs font-semibold text-mute" id="sound-lab">Background sound</span>
        {prefs.kind !== 'off' && (!running || playNow) && (
          <Button variant="link" type="button" className="p-0.5 pointer-coarse:min-h-11 pointer-coarse:px-2" aria-pressed={playNow} onClick={() => { unlock(); setPlayNow(v => !v); }}>
            {playNow ? 'Stop' : 'Play now'}
          </Button>
        )}
      </div>
      <Seg
        id="focus-sound"
        label="Background sound"
        options={SOUNDS.map(s => s.id)}
        value={prefs.kind}
        onChange={pick}
        render={k => <span className="text-[13px]">{SOUNDS.find(s => s.id === k)?.label}</span>}
        className="[&>button]:px-1.5"
      />
      <label className="flex min-h-8 items-center gap-2.5 text-mute">
        <span className="sr-only">Volume</span>
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 6h3l4-3v10L5 10H2z" fill="currentColor" /></svg>
        <input
          type="range" min={0} max={1} step={0.05} value={prefs.volume}
          disabled={prefs.kind === 'off'}
          aria-valuetext={`${Math.round(prefs.volume * 100)}%`}
          onChange={e => setPrefs(p => ({ ...p, volume: Number(e.target.value) }))}
          className="m-0 h-6 flex-1 cursor-pointer accent-acc-strong disabled:cursor-default disabled:opacity-45"
        />
      </label>
      <p className="m-0 text-xs text-mute" aria-live="polite">
        {prefs.kind === 'off' ? 'Plays while the timer runs.' : active ? `${SOUNDS.find(s => s.id === prefs.kind)?.label} is playing.` : 'Starts with the timer.'}
      </p>
    </div>
  );
}

const TICKS = Array.from({ length: 60 }, (_, i) => {
  const a = (-i * 6 * Math.PI) / 180, big = i % 5 === 0, r1 = 166, r2 = big ? 148 : 156;
  return { big, x1: 200 + r1 * Math.sin(a), y1: 200 - r1 * Math.cos(a), x2: 200 + r2 * Math.sin(a), y2: 200 - r2 * Math.cos(a) };
});
const NUMBERS = Array.from({ length: 12 }, (_, i) => {
  const a = (-i * 30 * Math.PI) / 180;
  return { n: i * 5, x: 200 + 128 * Math.sin(a), y: 200 - 128 * Math.cos(a) };
});

/** A wind-up kitchen timer: numbers run anticlockwise, the face turns so the time left sits under the pointer. */
function Dial() {
  const { timer, setTimerLength } = usePlanner();
  const reduce = useReducedMotion();
  const ref = useRef<SVGSVGElement>(null);
  const pointer = useRef<SVGPathElement>(null);
  const [shell, animateShell] = useAnimate<HTMLDivElement>();
  const turning = useRef<{ startAngle: number; startMin: number } | null>(null);
  const [grabbed, setGrabbed] = useState(false);

  // One angle turns the face; the numbers turn back by the same amount so they stay upright.
  const target = (timer.left / 60) * 6;
  const rot = useMotionValue(target);
  const upright = useTransform(rot, v => -v);
  useEffect(() => {
    // while turning, the face follows the finger 1:1 (set in move)
    if (grabbed) return;
    if (reduce) { rot.jump(target); return; }
    // running: ticks down linearly between the 250ms updates; set by presets/keys/release: a knob's short settle
    const c = timer.running
      ? animate(rot, target, { duration: 0.25, ease: 'linear' })
      : animate(rot, target, { type: 'spring', bounce: 0.25, duration: 0.5 });
    return () => c.stop();
  }, [target, timer.running, grabbed, reduce, rot]);

  // When a session runs out, the timer rings: a short bell-like shake of the whole dial.
  const wasRunning = useRef(false);
  useEffect(() => {
    if (wasRunning.current && !timer.running && timer.left === 0 && shell.current && !reduce) {
      animateShell(shell.current, { rotate: [0, -4, 4, -3, 3, -2, 2, -1, 0] }, { duration: 0.7, ease: [0.3, 0, 0.3, 1], repeat: 1 });
    }
    wasRunning.current = timer.running;
  }, [timer.running, timer.left]); // eslint-disable-line react-hooks/exhaustive-deps

  const centre = () => { const r = ref.current!.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, s: r.width / 400 }; };
  const angleOf = (e: React.PointerEvent) => {
    const c = centre();
    return (Math.atan2(e.clientX - c.x, -(e.clientY - c.y)) * 180) / Math.PI;
  };
  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    if (timer.running) return;
    // On touch, only the numbered ring winds the timer; the knob and outside let the page scroll.
    const c = centre(), dist = Math.hypot(e.clientX - c.x, e.clientY - c.y) / c.s;
    if (e.pointerType === 'touch' && (dist < 100 || dist > 190)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    turning.current = { startAngle: angleOf(e), startMin: Math.round(timer.len / 60) };
    setGrabbed(true);
  };
  const move = (e: React.PointerEvent) => {
    const tr = turning.current;
    if (!tr) return;
    let delta = angleOf(e) - tr.startAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const raw = Math.min(60, Math.max(1, tr.startMin + delta / 6));
    const m = Math.round(raw);
    // re-anchor so the dial winds past half a turn, clamped so there's no dead zone at the stops
    turning.current = { startAngle: angleOf(e), startMin: raw };
    rot.set(raw * 6);
    if (m * 60 !== timer.len) {
      setTimerLength(m * 60);
      // a detent: the pointer ticks and (on phones) a tiny buzz, once per minute
      try { navigator.vibrate?.(3); } catch {}
      if (!reduce && pointer.current) animate(pointer.current, { y: [-2, 0] }, { duration: 0.09, ease: 'easeOut' });
    }
  };
  const release = () => { turning.current = null; setGrabbed(false); };
  const key = (e: React.KeyboardEvent) => {
    if (timer.running) return;
    const m = Math.round(timer.len / 60);
    const to = ({ ArrowUp: m + 1, ArrowRight: m + 1, ArrowDown: m - 1, ArrowLeft: m - 1, PageUp: m + 5, PageDown: m - 5, Home: 1, End: 60 } as Record<string, number>)[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setTimerLength(Math.min(60, Math.max(1, to)) * 60);
  };

  return (
    <div ref={shell} className="w-[min(470px,100%)] max-[860px]:w-[min(300px,78vw)]">
      <svg
        ref={ref}
        className={cx(
          'group/dial block aspect-square w-full touch-none overflow-visible select-none focus-visible:outline-none max-[860px]:touch-pan-y',
          timer.running ? 'cursor-default' : grabbed ? 'cursor-grabbing' : 'cursor-grab',
        )}
        viewBox="0 0 400 400"
        role="slider"
        tabIndex={0}
        aria-label="Timer length in minutes"
        aria-disabled={timer.running}
        aria-valuemin={1}
        aria-valuemax={60}
        aria-valuenow={Math.round(timer.len / 60)}
        aria-valuetext={timer.running ? `${fmtTimer(timer.left)} left` : `${Math.round(timer.len / 60)} minutes`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onKeyDown={key}
      >
        <defs>
          <radialGradient id="bezel" cx=".5" cy=".35" r=".7"><stop offset="0" stopColor="#ffffff" /><stop offset=".7" stopColor="#d9d9d4" /><stop offset="1" stopColor="#a9a9a3" /></radialGradient>
          <radialGradient id="knob" cx=".38" cy=".3" r=".8"><stop offset="0" stopColor="#ff8a6b" /><stop offset=".6" stopColor="#e8553d" /><stop offset="1" stopColor="#b3321c" /></radialGradient>
          <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#000" floodOpacity=".25" /></filter>
        </defs>
        {/* the bezel carries the keyboard focus ring */}
        <circle cx="200" cy="200" r="186" fill="url(#bezel)" filter="url(#soft)" className="group-focus-visible/dial:stroke-acc group-focus-visible/dial:[stroke-width:4]" />
        <circle cx="200" cy="200" r="170" fill="#f7f6f2" stroke="#c9c8c2" strokeWidth="2" />
        {/* the face's bounding box is centred on (200,200), so Motion's default fill-box origin turns it about the spindle */}
        <motion.g style={{ rotate: rot }}>
          {TICKS.map((k, i) => (
            <line key={i} x1={k.x1} y1={k.y1} x2={k.x2} y2={k.y2} stroke="#3a3530" strokeWidth={k.big ? 3 : 1.4} strokeLinecap="round" />
          ))}
          {NUMBERS.map(k => (
            <motion.text key={k.n} style={{ rotate: upright }} x={k.x} y={k.y} dy="7" textAnchor="middle" fontSize="20" fontWeight="700" fill="#2a241d">{k.n}</motion.text>
          ))}
          <circle cx="200" cy="200" r="98" fill="url(#knob)" />
          <circle cx="200" cy="200" r="98" fill="none" stroke="#9d2b17" strokeOpacity=".35" strokeWidth="2" />
          <rect x="112" y="188" width="176" height="24" rx="12" fill="#fff" opacity=".92" />
          <rect x="112" y="188" width="176" height="24" rx="12" fill="none" stroke="#b3321c" strokeOpacity=".25" />
        </motion.g>
        <path ref={pointer} d="M200 30l-9 -16h18z" fill="#e8553d" />
      </svg>
    </div>
  );
}
