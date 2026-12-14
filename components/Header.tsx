'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePlanner } from './PlannerProvider';
import { BookIcon, CalendarIcon, DeskIcon, HourglassIcon, JournalIcon, Logo, MicIcon, SearchIcon, SunIcon } from './Icons';
import { voiceSupported } from '@/lib/voice';
import { useT } from '@/lib/i18n';
import { InstallApp } from './InstallApp';
import { QuickAdd } from './QuickAdd';
import { Settings } from './Settings';
import { SearchPalette, type Hit } from './SearchPalette';
import { Button, cx } from './ui';

const TABS = [
  { href: '/today', label: 'Today', Icon: SunIcon },
  { href: '/month', label: 'Month', Icon: CalendarIcon },
  { href: '/diary', label: 'Diary', Icon: BookIcon },
  { href: '/journal', label: 'Journal', Icon: JournalIcon },
  { href: '/desk', label: 'Desk', Icon: DeskIcon },
  { href: '/focus', label: 'Focus', Icon: HourglassIcon },
];

// places where single-letter shortcuts would get in the way of typing or of another control
const BUSY = 'input, textarea, select, [contenteditable], [aria-modal="true"], .dayover, [role=slider], [role=grid]';

export function Header() {
  const path = usePathname();
  const router = useRouter();
  const { select, ready, today, openEditor } = usePlanner();
  const tr = useT();
  const [adding, setAdding] = useState(false);
  const [voice, setVoice] = useState(false);
  const [canTalk, setCanTalk] = useState(false);
  useEffect(() => { setCanTalk(voiceSupported()); }, []);
  const [finding, setFinding] = useState(false);
  const [mac, setMac] = useState<boolean | null>(null);
  const searchBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => { setMac(/Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent)); }, []);

  const openFind = useCallback(() => {
    opener.current = document.activeElement as HTMLElement | null;
    setFinding(true);
  }, []);
  const closeFind = useCallback(() => {
    setFinding(false);
    const back = opener.current?.isConnected && opener.current !== document.body ? opener.current : searchBtn.current;
    back?.focus({ preventScroll: true });
  }, []);

  // Shortcuts: Ctrl/⌘ K or / find, 1–4 switch views, N new note, T today.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const el = e.target as HTMLElement;
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        // works while typing too, but never over the note editor
        if (!finding && el.closest('[aria-modal="true"]')) return;
        e.preventDefault();
        if (finding) closeFind(); else openFind();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (el.closest(BUSY)) return;
      const tab = TABS[Number(e.key) - 1];
      if (tab) { e.preventDefault(); router.push(tab.href); return; }
      const k = e.key.toLowerCase();
      if (k === 'n' && ready) { e.preventDefault(); setAdding(true); }
      else if (k === 't' && today) { e.preventDefault(); select(today); if (path !== '/diary') router.push('/month'); }
      else if (k === '/') { e.preventDefault(); openFind(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [router, ready, select, today, path, finding, openFind, closeFind]);

  // the day it's on gets selected and its view opens, then the editor
  const pick = ({ note, day }: Hit) => {
    setFinding(false);
    searchBtn.current?.focus({ preventScroll: true });
    if (day) { select(day); if (path !== '/month' && path !== '/diary') router.push('/month'); }
    else if (path !== '/desk') router.push('/desk');
    openEditor(note.id);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-[color-mix(in_srgb,var(--panel)_88%,transparent)] backdrop-blur-md print:hidden">
      <div className="mx-auto grid min-h-14 max-w-[1320px] grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-2 max-[1000px]:grid-cols-[1fr_auto] max-[1000px]:gap-x-3 max-[640px]:px-4">
        <Link href="/month" className="flex h-10 items-center gap-2 justify-self-start rounded-lg text-[17px] font-bold text-ink no-underline">
          <Logo /><span className="font-serif text-[19px] tracking-[-.01em]">My<span className="text-acc-strong">Paper</span>Day</span>
        </Link>

        <nav aria-label="Views" className="relative flex justify-self-center gap-0.5 rounded-xl bg-soft p-1 max-[1000px]:order-3 max-[1000px]:col-span-full max-[1000px]:justify-between max-[1000px]:justify-self-stretch">
          {TABS.map(({ href, label, Icon }, i) => {
            const on = path === href || (href === '/diary' && path === '/review');
            return (
              <Link
                key={href}
                href={href}
                aria-label={tr(label)}
                aria-current={on ? 'page' : undefined}
                title={`${tr(label)} (${i + 1})`}
                className={cx(
                  'relative flex min-h-[38px] items-center gap-2 rounded-[9px] px-3 text-sm font-medium no-underline transition-colors duration-150',
                  'max-[860px]:flex-1 max-[860px]:justify-center max-[860px]:px-2',
                  // on phones each icon carries its name underneath, so nobody has to guess
                  'max-[480px]:min-h-[46px] max-[480px]:flex-col max-[480px]:gap-[3px] max-[480px]:px-0.5 max-[480px]:py-1 max-[480px]:text-[11px] max-[480px]:leading-none',
                  on ? 'text-acc-ink' : 'text-mute hover:text-ink',
                )}
              >
                {/* one pill slides between tabs, so the eye follows where you went */}
                {on && <motion.span layoutId="navpill" transition={{ type: 'spring', bounce: 0, duration: 0.32 }} className="absolute inset-0 rounded-[9px] bg-acc shadow-[0_1px_3px_#0000001f]" aria-hidden="true" />}
                <Icon className="relative" />
                <span className="relative whitespace-nowrap">{tr(label)}</span>
              </Link>
            );
          })}
        </nav>

        <div className="relative flex items-center justify-end gap-2">
          <Button
            ref={searchBtn}
            variant="ghost"
            aria-label="Search notes"
            aria-haspopup="dialog"
            aria-expanded={finding}
            aria-keyshortcuts="Control+K Meta+K /"
            title={`Search notes (${mac ? '⌘K' : 'Ctrl K'} or / )`}
            onClick={() => (finding ? closeFind() : openFind())}
            className="w-10 px-0"
          >
            <SearchIcon width={18} height={18} />
          </Button>
          <InstallApp />
          {canTalk && (
            <Button variant="icon" aria-label="Add a note by voice" title="Add a note by voice" disabled={!ready} onClick={() => { setVoice(true); setAdding(true); }} className="rounded-full max-[520px]:hidden">
              <MicIcon width={18} height={18} />
            </Button>
          )}
          <QuickAdd open={adding} setOpen={setAdding} voice={voice} onVoiceUsed={() => setVoice(false)} />
          <Settings />
        </div>
      </div>
      <SearchPalette open={finding} onClose={closeFind} onPick={pick} />
    </header>
  );
}
