'use client';
import { useT } from '@/lib/i18n';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePlanner } from './PlannerProvider';
import { PopPanel, usePopover } from './Popover';
import { MicIcon, PlusIcon } from './Icons';
import { useVoice, voiceSupported } from '@/lib/voice';
import { Button, NOTE_BG, cx } from './ui';
import { parseQuick, type Parsed } from '@/lib/parse';
import { shortDate } from '@/lib/dates';
import { ease } from '@/lib/motion';

const EXAMPLES = ['Dentist fri 3pm #blue', 'Standup every weekday 9:30', 'Call mum tomorrow 6pm remind me'];

const CHIP = 'inline-flex items-center rounded-full px-2.5 py-[3px] text-[13px] font-semibold';
const CHIP_KIND: Record<Parsed['tokens'][number]['kind'] | 'soft', string> = {
  date: 'bg-[color-mix(in_srgb,var(--acc)_14%,var(--panel))] text-acc-strong',
  time: 'bg-[color-mix(in_srgb,var(--acc)_14%,var(--panel))] text-acc-strong',
  color: 'text-note-ink',
  repeat: 'bg-[color-mix(in_srgb,var(--ring)_16%,var(--panel))] text-ring',
  remind: 'bg-[color-mix(in_srgb,var(--ring)_16%,var(--panel))] text-ring',
  soft: 'bg-soft text-mute',
};

/** A chip that pops in as the parser recognises a word. */
function Chip({ kind, className, children }: { kind: keyof typeof CHIP_KIND; className?: string; children: React.ReactNode }) {
  return (
    <motion.span
      layout="position"
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1, transition: { duration: 0.18, ease: ease.out } }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.1, ease: ease.in } }}
      className={cx(CHIP, CHIP_KIND[kind], className)}
    >
      {children}
    </motion.span>
  );
}

/** One line, plain words: “Lunch with Sam tomorrow 1pm #pink”. */
export function QuickAdd({ open, setOpen, voice, onVoiceUsed }: { open: boolean; setOpen: (o: boolean) => void; voice?: boolean; onVoiceUsed?: () => void }) {
  const { addNote, selected, today, openEditor, newNote, showToast, enableReminders, ready } = usePlanner();
  const tr = useT();
  const [text, setText] = useState('');
  const close = useCallback(() => { setOpen(false); setText(''); }, [setOpen]);
  const box = usePopover(open, close);
  const parsed = useMemo(() => (text.trim() ? parseQuick(text) : null), [text]);
  const day = parsed?.date ?? selected ?? today;
  const mic = useVoice(words => setText(words));
  const [canTalk, setCanTalk] = useState(false);
  useEffect(() => { setCanTalk(voiceSupported()); }, []);
  // opened from the mic button: start listening straight away
  useEffect(() => { if (open && voice) { mic.start(); onVoiceUsed?.(); } }, [open, voice]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!open) mic.stop(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = (edit = false) => {
    if (!parsed?.text) { if (edit) { close(); newNote(); } return; }
    const n = addNote({
      text: parsed.text, date: day, time: parsed.time ?? '', color: parsed.color ?? 'yellow',
      repeat: parsed.repeat, remind: parsed.remind && !!parsed.time,
      x: 0.35 + Math.random() * 0.3, y: 0.25 + Math.random() * 0.3,
    });
    if (n.remind) enableReminders();
    close();
    if (edit) openEditor(n.id);
    else showToast(`Added to ${shortDate(day)}`, { label: 'Edit', run: () => openEditor(n.id) });
  };

  return (
    <div className="relative">
      <Button
        variant="primary"
        title="Jot a note ( N )"
        aria-keyshortcuts="N"
        disabled={!ready}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => (open ? close() : setOpen(true))}
        aria-label="Jot a note"
        className="whitespace-nowrap bg-gold! text-gold-ink! shadow-[0_6px_14px_-8px_#b9781a99]! max-[860px]:px-3 max-[420px]:w-10 max-[420px]:px-0"
      >
        <PlusIcon width={16} height={16} /><span className="max-[420px]:sr-only">{tr('Jot a note')}</span>
      </Button>
      <AnimatePresence>
        {open && (
          <PopPanel ref={box} role="dialog" aria-label="Quick add" className="w-[min(420px,calc(100vw-24px))]">
            <form onSubmit={e => { e.preventDefault(); add(); }} className="relative">
              <input
                autoFocus
                value={text}
                onChange={e => setText(e.target.value)}
                placeholder={mic.listening ? 'Listening… say it in plain words' : 'Lunch with Sam tomorrow 1pm'}
                aria-label="New note, in plain words"
                aria-describedby="qa-read"
                autoComplete="off"
                enterKeyHint="done"
                className="min-h-12 w-full rounded-xl border border-line bg-soft pr-14 pl-4 text-[17px] text-ink transition-[border-color,background-color,box-shadow] duration-150 placeholder:text-mute focus:border-acc focus:bg-panel focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--acc)_18%,transparent)] focus:outline-0"
              />
              {canTalk && (
                <button
                  type="button"
                  onClick={() => (mic.listening ? mic.stop() : mic.start())}
                  aria-label={mic.listening ? 'Stop listening' : 'Say the note'}
                  aria-pressed={mic.listening}
                  className={cx('absolute top-1 right-1 grid size-10 place-items-center rounded-full transition-colors duration-150',
                    mic.listening ? 'animate-pulse bg-acc text-acc-ink' : 'text-mute hover:bg-panel hover:text-ink')}
                >
                  <MicIcon width={18} height={18} />
                </button>
              )}
            </form>
            {mic.error && <p className="m-0 mt-2 text-[13px] text-acc-strong" role="status">{mic.error}</p>}
            <div className="mt-3 mb-4 flex min-h-8 flex-wrap items-center gap-2" id="qa-read" aria-live="polite">
              {parsed ? (
                <AnimatePresence>
                  {!parsed.date && <Chip key="soft" kind="soft">{shortDate(day)}</Chip>}
                  {parsed.tokens.map(tk => (
                    <Chip key={tk.kind} kind={tk.kind} className={tk.kind === 'color' ? NOTE_BG[parsed.color ?? 'yellow'] : undefined}>{tk.label}</Chip>
                  ))}
                </AnimatePresence>
              ) : (
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-mute">
                  Try {EXAMPLES.map(x => (
                    <button
                      key={x}
                      type="button"
                      onClick={() => setText(x)}
                      className="cursor-pointer rounded-full border border-dashed border-line bg-transparent px-2 py-0.5 text-[13px] text-mute transition-colors hover:border-mute hover:text-ink"
                    >
                      {x}
                    </button>
                  ))}
                </span>
              )}
            </div>
            <div className="-mx-5 -mb-5 flex items-center justify-end gap-2 border-t border-line px-5 py-4">
              <Button type="button" variant="ghost" onClick={() => add(true)}>More options</Button>
              <Button type="button" variant="primary" disabled={!parsed?.text} onClick={() => add()}>Add note</Button>
            </div>
          </PopPanel>
        )}
      </AnimatePresence>
    </div>
  );
}
