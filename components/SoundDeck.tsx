'use client';

import { Bird, CloudLightning, CloudRain, Coffee, Droplets, Flame, TrainFront, Waves, Wind, AudioWaveform, Play, Square, Bell } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { CHIMES, MIXES, SOUND, SOUNDS, activeSounds, soundPlaying, clearMix, loadMix, ringChime, setLevel, toggleSound, unlockAudio, useSound, type ChimeId, type SoundId } from '@/lib/ambient';
import { usePlanner } from './PlannerProvider';
import { Seg, cx } from './ui';

const ICON: Record<SoundId, LucideIcon> = {
  rain: CloudRain, storm: CloudLightning, waves: Waves, stream: Droplets, wind: Wind, forest: Bird,
  fire: Flame, cafe: Coffee, train: TrainFront, white: AudioWaveform, pink: AudioWaveform, brown: AudioWaveform,
};

/**
 * The sound deck on the Focus page: a small hardware-style mixer. Each key turns a sound on (its LED lights)
 * and shows a fader for its level, so several can play together. Plays with the timer, or any time.
 */
export function SoundDeck() {
  const s = useSound();
  const { timer } = usePlanner();
  const on = activeSounds(s);
  const playing = soundPlaying(s, timer.running);

  const press = (id: SoundId) => { unlockAudio(); toggleSound(id); SOUND.set(v => ({ ...v, hush: false })); };

  return (
    <section aria-labelledby="deck-title" className="mt-3.5 border-t border-line pt-3.5">
      <div className="mb-2.5 flex min-h-8 items-center justify-between gap-2">
        <h2 id="deck-title" className="m-0 text-xs font-semibold text-mute">Background sound{on.length > 1 ? ` · ${on.length} mixed` : ''}</h2>
        {on.length > 0 && (
          <button type="button" onClick={clearMix} className="cursor-pointer rounded-md px-1.5 py-1 text-[12px] text-mute underline underline-offset-2 hover:text-ink pointer-coarse:min-h-11">Clear</button>
        )}
      </div>

      {/* the deck itself: a dark anodised panel with walnut cheeks */}
      <div className="deck rounded-[16px] p-2.5">
        <div className="grid grid-cols-4 gap-2 max-[520px]:grid-cols-3">
          {SOUNDS.map(x => {
            const level = s.levels[x.id] ?? 0;
            const lit = level > 0;
            const Icon = ICON[x.id];
            return (
              <div key={x.id} className={cx('deck-key grid content-start rounded-[11px]', lit && 'is-on')}>
                <button type="button" aria-pressed={lit} onClick={() => press(x.id)}
                  className="relative grid min-h-[62px] cursor-pointer justify-items-center gap-1 rounded-[11px] px-1 pt-2.5 pb-1.5 text-[11.5px] leading-tight font-semibold">
                  <span className="deck-led absolute top-1.5 right-1.5" aria-hidden="true" />
                  <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
                  <span className="text-center">{x.label}</span>
                </button>
                {/* the fader slot is always there, so keys keep one size whether lit or not */}
                <label className={cx('px-1.5 pb-2', !lit && 'invisible')} aria-hidden={!lit || undefined}>
                    <span className="sr-only">{x.label} level</span>
                    <input type="range" min={0.05} max={1} step={0.05} value={lit ? level : 0.6}
                      onChange={e => setLevel(x.id, Number(e.target.value))}
                      aria-valuetext={`${Math.round(level * 100)}%`}
                      tabIndex={lit ? 0 : -1} disabled={!lit}
                      className="fader w-full" />
                </label>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Ready-made mixes">
        {MIXES.map(m => (
          <button key={m.id} type="button" onClick={() => { unlockAudio(); loadMix(m.levels); }}
            className="min-h-9 cursor-pointer rounded-full border border-line bg-panel px-3 text-[12.5px] font-medium text-ink transition-[transform,background-color] duration-150 hover:bg-soft active:scale-[.96] pointer-coarse:min-h-10">
            {m.label}
          </button>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5">
        <Seg id="sound-mode" label="When sound plays" options={['timer', 'always'] as const} value={s.mode}
          onChange={mode => SOUND.set(v => ({ ...v, mode }))}
          render={k => <span className="text-[12.5px]">{k === 'timer' ? 'With the timer' : 'Any time'}</span>} />
        <button type="button" disabled={!on.length} aria-pressed={s.on}
          onClick={() => { unlockAudio(); SOUND.set(v => ({ ...v, on: !v.on, hush: false })); }}
          className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] font-semibold text-panel transition-transform duration-150 active:scale-[.96] disabled:cursor-default disabled:opacity-40">
          {s.on ? <Square size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}{s.on ? 'Stop' : 'Play now'}
        </button>
      </div>

      <label className="mt-2 flex min-h-8 items-center gap-2.5 text-mute">
        <span className="sr-only">Volume</span>
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 6h3l4-3v10L5 10H2z" fill="currentColor" /></svg>
        <input type="range" min={0} max={1} step={0.05} value={s.volume}
          aria-valuetext={`${Math.round(s.volume * 100)}%`}
          onChange={e => SOUND.set(v => ({ ...v, volume: Number(e.target.value) }))}
          className="m-0 h-6 flex-1 cursor-pointer accent-acc-strong" />
      </label>

      <p className="m-0 text-xs text-mute" aria-live="polite">
        {!on.length ? 'Press a key to choose a sound. Press more than one to mix them.'
          : playing ? `${on.map(x => x.label).join(' + ')} playing${s.mode === 'always' || s.on ? '. It keeps going on other pages.' : ' while the sand runs.'}`
          : s.mode === 'timer' ? 'Starts when you turn the hourglass over.' : 'Press Play now to start.'}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <Bell size={14} className="text-mute" aria-hidden="true" />
        <label htmlFor="chime" className="text-xs font-semibold text-mute">When time is up</label>
        <select id="chime" value={s.chime} onChange={e => { const chime = e.target.value as ChimeId; SOUND.set(v => ({ ...v, chime })); ringChime(chime); }}
          className="min-h-9 rounded-full border border-line bg-panel px-3 text-[13px]">
          {CHIMES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        {s.chime !== 'off' && (
          <button type="button" onClick={() => ringChime()} className="cursor-pointer text-[12.5px] text-mute underline underline-offset-2 hover:text-ink pointer-coarse:min-h-10">Hear it</button>
        )}
      </div>
    </section>
  );
}
