'use client';

import Link from 'next/link';
import { usePlanner } from './PlannerProvider';
import { PauseIcon, PlayIcon, HourglassMark } from './Icons';
import { Card } from './ui';
import { fmtTimer } from '@/lib/dates';

export function FocusMini() {
  const { timer, toggleTimer, notes } = usePlanner();
  const task = notes.find(n => n.id === timer.taskId)?.text;
  return (
    <Card className="flex items-center gap-3.5">
      <Link href="/focus" aria-label="Open focus timer" className="block leading-[0]"><HourglassMark size={52} /></Link>
      <div className="min-w-0">
        <small className="block max-w-[160px] truncate text-[13px] text-mute">{task ? task : 'Focus timer'}</small>
        <div className="text-[32px] leading-[1.05] font-extrabold tracking-[-.03em] tabular-nums">{fmtTimer(timer.left)}</div>
      </div>
      <button
        type="button"
        className="ml-auto grid size-[46px] flex-none cursor-pointer place-items-center rounded-full border-0 bg-ink text-panel transition-transform duration-150 ease-out active:scale-[.96] active:duration-[60ms] motion-reduce:active:scale-100"
        onClick={toggleTimer}
        aria-label={timer.running ? 'Pause timer' : 'Start timer'}
      >
        {timer.running ? <PauseIcon width={18} height={18} /> : <PlayIcon width={18} height={18} />}
      </button>
    </Card>
  );
}
