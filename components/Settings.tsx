'use client';
import Link from 'next/link';
import { AnimatePresence } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { usePlanner } from './PlannerProvider';
import { PrintIcon, SlidersIcon } from './Icons';
import { PopGroup, PopPanel, usePopover } from './Popover';
import { Button, Seg, cx } from './ui';
import { DailySettings } from './DailySettings';
import { AccountSettings } from './AccountSettings';
import { applyAppearance, setPrefs, usePrefs, type Appearance } from '@/lib/prefs';
import { THEMES, photoUrl, type ThemeId } from '@/lib/photos';
import { parseKey } from '@/lib/dates';

const APPEARANCES = ['system', 'light', 'dark', 'night'] as const satisfies readonly Appearance[];
const HINT = 'mt-2 mb-0 text-[13px] leading-snug text-mute text-pretty';

export function Settings() {
  const { theme, appearance, lang } = usePrefs();
  const { selected, today, enableReminders, showToast, notes, clearSamples } = usePlanner();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const box = usePopover(open, close);
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>('default');
  const shown = parseKey(selected || today);
  const m = shown.getMonth();

  // the saved choice wins over the system's once the page is running
  useEffect(() => { applyAppearance(appearance); }, [appearance]);
  // other screens open Settings with: dispatchEvent(new Event('tackday:settings'))
  useEffect(() => {
    const on = () => setOpen(true);
    addEventListener('tackday:settings', on);
    return () => removeEventListener('tackday:settings', on);
  }, []);
  useEffect(() => { if (open) setPerm(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission); }, [open]);

  return (
    <div className="relative">
      <Button variant="icon" aria-label="Settings" title="Settings" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(o => !o)}>
        <SlidersIcon width={18} height={18} />
      </Button>
      <AnimatePresence>
        {open && (
          <PopPanel ref={box} role="dialog" aria-label="Settings" className="max-h-[calc(100dvh-90px)] overflow-y-auto overscroll-contain max-[640px]:max-h-[calc(100dvh-80px)]">
            <AccountSettings />
            {notes.some(n => n.sample) && (
              <PopGroup legend="Sample notes">
                <Button variant="ghost" onClick={clearSamples}>Remove sample notes</Button>
                <p className="mt-2 mb-0 text-[13px] leading-snug text-mute text-pretty">Removes the example notes MyPaperDay started with. Notes you wrote or edited stay.</p>
              </PopGroup>
            )}
            <PopGroup legend="Appearance">
              <Seg
                id="appearance"
                label="Appearance"
                options={APPEARANCES}
                value={appearance}
                onChange={a => setPrefs({ appearance: a })}
                render={a => (a === 'system' ? 'Auto' : a[0].toUpperCase() + a.slice(1))}
              />
              {appearance === 'night' && <p className={HINT}>Night glass: frosted glass on deep plum, lit from behind.</p>}
            </PopGroup>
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
            <PopGroup legend="Calendar photos">
              <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Calendar photos">
                {(Object.keys(THEMES) as ThemeId[]).map(id => (
                  <button
                    key={id}
                    role="radio"
                    aria-checked={theme === id}
                    onClick={() => setPrefs({ theme: id })}
                    className={cx('group grid cursor-pointer gap-1 border-0 bg-transparent p-0 text-xs', theme === id ? 'font-semibold text-ink' : 'font-medium text-mute')}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoUrl(THEMES[id].photos[m], 240)}
                      alt=""
                      draggable={false}
                      className={cx(
                        'block aspect-square w-full rounded-[10px] object-cover outline-2 outline-offset-2 transition-[outline-color,transform] duration-200 ease-out group-hover:scale-[1.04] motion-reduce:group-hover:scale-100',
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
            <PopGroup legend="Reminders">
              {perm === 'granted' ? <p className={HINT}>On. Notes with “Remind me” alert at their time while MyPaperDay is open.</p>
                : perm === 'denied' ? <p className={HINT}>Blocked in this browser’s site settings. Reminders still show inside MyPaperDay.</p>
                : perm === 'unsupported' ? <p className={HINT}>This browser can’t show notifications. Reminders show inside MyPaperDay.</p>
                : <Button variant="ghost" onClick={async () => { const ok = await enableReminders(); setPerm(ok ? 'granted' : Notification.permission); if (ok) showToast('Reminders are on'); }}>Allow notifications</Button>}
            </PopGroup>
            <Link
              href={`/print?y=${shown.getFullYear()}&m=${m + 1}`}
              target="_blank"
              onClick={close}
              className="flex min-h-10 w-full items-center justify-center gap-2 rounded-[10px] border border-line bg-panel px-3.5 text-sm font-medium text-ink no-underline transition-colors duration-150 hover:bg-soft"
            >
              <PrintIcon width={16} height={16} />Print this month
            </Link>
          </PopPanel>
        )}
      </AnimatePresence>
    </div>
  );
}
