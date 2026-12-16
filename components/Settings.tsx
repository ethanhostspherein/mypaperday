'use client';
import Link from 'next/link';
import { AnimatePresence } from 'motion/react';
import { useCallback, useEffect, useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { usePlanner } from './PlannerProvider';
import { PrintIcon, SlidersIcon } from './Icons';
import { PopGroup, PopPanel, usePopover } from './Popover';
import { Button, Seg, cx } from './ui';
import { DailySettings } from './DailySettings';
import { AccountSettings } from './AccountSettings';
import { applyAppearance, applyLargeText, setPrefs, usePrefs, type Appearance } from '@/lib/prefs';
import { THEMES, photoUrl, type ThemeId } from '@/lib/photos';
import { parseKey } from '@/lib/dates';
import { useT } from '@/lib/i18n';

const APPEARANCES = ['system', 'light', 'dark', 'night'] as const satisfies readonly Appearance[];
const APPEARANCE_NAME: Record<Appearance, string> = { system: 'Auto', light: 'Light', dark: 'Dark', night: 'Night glass' };
const HINT = 'mt-2 mb-0 text-[13px] leading-snug text-mute text-pretty';

/** An on/off rocker: a recessed track and a raised knob that slides across. The whole row is the switch. */
function Switch({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (on: boolean) => void }) {
  const hintId = useId();
  return (
    <div className="grid gap-1">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={hint ? hintId : undefined}
        onClick={() => onChange(!checked)}
        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-[10px] border-0 bg-transparent p-0 text-left text-[15px] font-medium text-ink"
      >
        <span>{label}</span>
        <span
          aria-hidden="true"
          className={cx(
            'relative h-[28px] w-[50px] flex-none rounded-full ring-1 transition-colors duration-200',
            'shadow-[inset_0_2px_4px_#00000040,inset_0_-1px_0_#ffffff66]',
            checked ? 'bg-acc-strong ring-[color-mix(in_srgb,var(--acc-strong)_70%,#000)]' : 'bg-[linear-gradient(180deg,#0000002e,#00000010)] ring-line',
          )}
        >
          <span
            className={cx(
              'absolute top-[3px] left-[3px] size-[22px] rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffffff,#ebe6dd_60%,#cfc8bb)] shadow-[0_2px_4px_-1px_#0007,inset_0_1px_0_#fff] transition-transform duration-200 ease-out motion-reduce:transition-none',
              checked && 'translate-x-[22px]',
            )}
          />
          <span className={cx('absolute top-1/2 -translate-y-1/2 text-[10px] font-bold tracking-wide uppercase', checked ? 'left-[7px] text-acc-ink' : 'right-[6px] text-mute')}>{checked ? 'On' : 'Off'}</span>
        </span>
      </button>
      {hint && <p id={hintId} className="m-0 text-[13px] leading-snug text-mute text-pretty">{hint}</p>}
    </div>
  );
}

export function Settings() {
  const { theme, appearance, lang, largeText, shortcuts } = usePrefs();
  const { selected, today, enableReminders, showToast, notes, clearSamples } = usePlanner();
  const tr = useT();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const box = usePopover(open, close);
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>('default');
  const shown = parseKey(selected || today);
  const m = shown.getMonth();

  // the saved choice wins over the system's once the page is running
  useEffect(() => { applyAppearance(appearance); }, [appearance]);
  useEffect(() => { applyLargeText(largeText); }, [largeText]);
  // other screens open Settings with: dispatchEvent(new Event('tackday:settings'))
  useEffect(() => {
    const on = () => setOpen(true);
    addEventListener('tackday:settings', on);
    return () => removeEventListener('tackday:settings', on);
  }, []);
  useEffect(() => { if (open) setPerm(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission); }, [open]);

  return (
    <div className="relative">
      <Button
        variant="ghost"
        aria-label={tr('Settings')}
        title={tr('Settings')}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(o => !o)}
        className="max-[900px]:size-10 max-[900px]:rounded-full max-[900px]:px-0 pointer-coarse:max-[900px]:size-11"
      >
        <SlidersIcon width={18} height={18} />
        <span className="max-[900px]:hidden">{tr('Settings')}</span>
      </Button>
      <AnimatePresence>
        {open && (
          <PopPanel ref={box} role="dialog" aria-label={tr('Settings')} className="max-h-[calc(100dvh-90px)] overflow-y-auto overscroll-contain max-[640px]:max-h-[calc(100dvh-80px)]">
            {/* the everyday choices first; the rest folds away below */}
            <PopGroup legend="Language · भाषा">
              <Seg
                id="lang"
                label="Language"
                options={['en', 'hi'] as const}
                value={lang}
                onChange={l => setPrefs({ lang: l })}
                render={l => (l === 'en' ? 'English' : 'हिन्दी')}
              />
            </PopGroup>
            <PopGroup legend={tr('Appearance')}>
              <Seg
                id="appearance"
                label="Appearance"
                options={APPEARANCES}
                value={appearance}
                onChange={a => setPrefs({ appearance: a })}
                render={a => <span className="whitespace-nowrap">{APPEARANCE_NAME[a]}</span>}
              />
              {appearance === 'night' && <p className={HINT}>Night glass: frosted glass on deep plum, lit from behind.</p>}
              <div className="mt-3">
                <Switch label={tr('Larger text')} hint="Makes the words bigger on every page." checked={largeText} onChange={on => setPrefs({ largeText: on })} />
              </div>
            </PopGroup>
            <PopGroup legend={tr('Reminders')}>
              {perm === 'granted' ? <p className={HINT}>On. Notes with “Remind me” alert at their time while MyPaperDay is open.</p>
                : perm === 'denied' ? <p className={HINT}>Blocked in this browser’s site settings. Reminders still show inside MyPaperDay.</p>
                : perm === 'unsupported' ? <p className={HINT}>This browser can’t show notifications. Reminders show inside MyPaperDay.</p>
                : <Button variant="ghost" onClick={async () => { const ok = await enableReminders(); setPerm(ok ? 'granted' : Notification.permission); if (ok) showToast('Reminders are on'); }}>Allow notifications</Button>}
            </PopGroup>
            <PopGroup legend="Keyboard">
              <Switch
                label={tr('Keyboard shortcuts')}
                hint="Single keys: 1–6 switch pages, N writes a note, T goes to today, / searches. Turn off if keys get pressed by accident."
                checked={shortcuts}
                onChange={on => setPrefs({ shortcuts: on })}
              />
            </PopGroup>
            <Link
              href={`/print?y=${shown.getFullYear()}&m=${m + 1}`}
              target="_blank"
              onClick={close}
              className="mb-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-line bg-panel px-3.5 text-sm font-medium text-ink no-underline transition-colors duration-150 hover:bg-soft"
            >
              <PrintIcon width={16} height={16} />Print this month
            </Link>

            {/* a sheet folded under: open it to see the rest */}
            <details className="group relative rounded-[10px] bg-[color-mix(in_srgb,var(--soft)_70%,var(--panel))] shadow-[0_1px_0_#ffffff80_inset,0_2px_6px_-3px_#0000004d] ring-1 ring-line">
              <summary
                className={cx(
                  'relative flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-[10px] px-3.5 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden',
                  // the dog-eared corner of a folded page
                  "after:pointer-events-none after:absolute after:top-0 after:right-0 after:size-4 after:rounded-tr-[10px] after:bg-[linear-gradient(225deg,var(--panel)_50%,#00000024_50%,#0000000d)] after:content-['']",
                  'group-open:rounded-b-none group-open:border-b group-open:border-dashed group-open:border-line',
                )}
              >
                {tr('More settings')}
                <span className="flex items-center gap-1.5 text-[13px] font-normal text-mute">
                  <span className="group-open:hidden">Account, photos, weather…</span>
                  <ChevronDown size={18} aria-hidden className="transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" />
                </span>
              </summary>
              <div className="px-3.5 pt-4 pb-0.5">
                <AccountSettings />
                {notes.some(n => n.sample) && (
                  <PopGroup legend="Sample notes">
                    <Button variant="ghost" onClick={clearSamples}>Remove sample notes</Button>
                    <p className={HINT}>Removes the example notes MyPaperDay started with. Notes you wrote or edited stay.</p>
                  </PopGroup>
                )}
                <PopGroup legend="Calendar photos">
                  <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Calendar photos">
                    {(Object.keys(THEMES) as ThemeId[]).map(id => (
                      <button
                        key={id}
                        role="radio"
                        aria-checked={theme === id}
                        onClick={() => setPrefs({ theme: id })}
                        className={cx('group/ph grid cursor-pointer gap-1 border-0 bg-transparent p-0 text-xs', theme === id ? 'font-semibold text-ink' : 'font-medium text-mute')}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photoUrl(THEMES[id].photos[m], 240)}
                          alt=""
                          draggable={false}
                          className={cx(
                            'block aspect-square w-full rounded-[10px] object-cover outline-2 outline-offset-2 transition-[outline-color,transform] duration-200 ease-out group-hover/ph:scale-[1.04] motion-reduce:group-hover/ph:scale-100',
                            theme === id ? 'outline-acc' : 'outline-transparent',
                          )}
                        />
                        <span>{THEMES[id].name}</span>
                      </button>
                    ))}
                  </div>
                  <p className={HINT}>Your own photo for a month: use “Your photo” on the calendar.</p>
                </PopGroup>
                <DailySettings />
              </div>
            </details>
          </PopPanel>
        )}
      </AnimatePresence>
    </div>
  );
}
