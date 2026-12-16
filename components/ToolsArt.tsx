'use client';

import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { cx } from './ui';
import { PageHeader } from './PageHeader';
import { PAPER_VARS } from './TripArt';
import type { TipId } from './FirstTip';
import { useToolsWords } from './ToolsWords';
import type { KeepsakeId, ProjectColor } from '@/lib/tools';

/*
 * The Tools objects, drawn as the real things: a wooden in-tray, a spiral notepad, coloured project
 * folders, address-book cards, price tags on string, die-cut stickers, instant-camera prints, a sketch
 * pad and a locked tin. Like the money and travel objects they are paper (or wood, or tin) in every
 * theme, Night glass included: their colours are their own, so the ink on them stays dark.
 */

const GRAIN = '[background-size:240px_240px,auto]';
/** cream writing paper, with its grain */
export const PAPER = cx(PAPER_VARS, 'text-[#2a2418] [background:var(--grain),linear-gradient(180deg,#fffdf8,#f7f1e3)]', GRAIN);
/** a paper field, the same as the money and trip forms */
export { FIELD } from './TripArt';

/* ------------------------------------------------------------------ the page around each tool */

/** every tool page: a way back to the Tools desk, the shared page header, then the page */
export function ToolShell({ title, tip, sub, count, actions, children, wide }: {
  title: string; tip: TipId; sub?: React.ReactNode; count?: number; actions?: React.ReactNode; children: React.ReactNode; wide?: boolean;
}) {
  const w = useToolsWords();
  return (
    <div className={cx('mx-auto px-5 py-6 max-[640px]:px-3 max-[640px]:py-4', wide === false ? 'max-w-[860px]' : 'max-w-[1180px]')}>
      <Link href="/tools" className="-ml-1 mb-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-1 text-[15px] font-semibold text-mute no-underline hover:text-ink focus-visible:outline-2 focus-visible:outline-acc">
        <ChevronLeft size={18} aria-hidden />{w.tr('All tools')}
      </Link>
      <PageHeader title={title} tip={tip} sub={sub} count={count}>{actions}</PageHeader>
      {children}
    </div>
  );
}

/** the empty page of a tool: its object, one line on what it is for, and one clear button */
export function EmptyState({ art, title, body, children }: { art: React.ReactNode; title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-[30rem] justify-items-center gap-3 py-6 text-center">
      <div aria-hidden className="mb-1">{art}</div>
      <h2 className="m-0 font-serif text-[1.375rem] font-semibold text-ink">{title}</h2>
      <p className="m-0 text-[16px] leading-relaxed text-mute">{body}</p>
      {children && <div className="mt-2">{children}</div>}
    </div>
  );
}

/** a small slip where a photo would be: photos stay on the phone that took them */
export function PhotoElsewhere({ className, compact }: { className?: string; compact?: boolean }) {
  const w = useToolsWords();
  return (
    <span className={cx('inline-flex items-center gap-2 rounded-[3px] px-2.5 py-1.5 text-[14px] font-semibold text-[#5d5440] ring-1 ring-[#d8cfb5] [background:repeating-linear-gradient(135deg,#f3ecda_0_6px,#ede4cc_6px_12px)] shadow-[inset_0_1px_0_#fff8]', className)}>
      <svg aria-hidden width={compact ? 16 : 18} height={compact ? 16 : 18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="7" y="2.5" width="10" height="19" rx="2.2" /><path d="M10.5 18.5h3" /><path d="M9.5 9.5l1.6 1.6 3.4-3.6" />
      </svg>
      {w.tr('Photo on your other phone')}
    </span>
  );
}

/* ------------------------------------------------------------------ the in-tray */

/** a wooden letter tray: a dark slot behind, a front lip with its grain, `children` the slips lying in it */
export function InTray({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <div className="in-tray relative rounded-[14px] p-3 pb-6 [background:linear-gradient(180deg,#8a6038,#6f4a2a)] shadow-[inset_0_2px_0_#b0814f,inset_0_-1px_0_#0004,0_2px_2px_#0003,0_18px_30px_-18px_#000a] max-[640px]:p-2 max-[640px]:pb-5">
      <div className="relative min-h-[120px] rounded-[8px] p-3 [background:linear-gradient(180deg,#3d2a19,#5a3d23_30%,#6b4a2c)] shadow-[inset_0_6px_14px_#000a,inset_0_-1px_0_#ffffff22] max-[640px]:p-2">
        {children}
      </div>
      {/* the front lip, with a little brass label holder */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-5 rounded-b-[14px] [background:linear-gradient(180deg,#9a6c40,#7b5330)] shadow-[inset_0_1px_0_#c59561]">
        {label && (
          <span className="absolute left-1/2 top-[3px] -translate-x-1/2 rounded-[2px] bg-[linear-gradient(180deg,#f1d98f,#b68f3a)] px-[3px] py-px shadow-[0_1px_1px_#0006]">
            <span className="block bg-[#fffaf0] px-2 text-[10px] leading-[11px] font-bold tracking-[0.12em] text-[#4a3a1c] uppercase">{label}</span>
          </span>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ the notepad */

/** a page of a spiral notepad: a row of wire coils along the top, a red margin and blue lines */
export function NotepadPage({ children, className, tilt = 0 }: { children: React.ReactNode; className?: string; tilt?: number }) {
  return (
    <div style={{ rotate: `${tilt}deg` }} className={cx('notepad relative pt-3 [filter:drop-shadow(0_1px_1px_#0000002e)_drop-shadow(0_8px_12px_#00000024)]', className)}>
      {/* the wire coils */}
      <div aria-hidden className="pointer-events-none absolute inset-x-5 top-0 z-[1] flex justify-between">
        {Array.from({ length: 12 }, (_, i) => (
          <i key={i} className="block h-[18px] w-[7px] rounded-full border-2 border-[#8d939a] bg-transparent shadow-[inset_1px_0_0_#fff9,1px_1px_1px_#0004] [border-bottom-color:transparent] max-[640px]:[&:nth-child(even)]:hidden" />
        ))}
      </div>
      <div className={cx(PAPER, 'relative rounded-[3px] px-5 pt-6 pb-5 max-[640px]:px-4',
        '[background:linear-gradient(90deg,#0000_38px,#e8857a99_38px,#e8857a99_39.5px,#0000_39.5px),repeating-linear-gradient(180deg,#0000_0_31px,#9cc0de66_31px_32px),var(--grain),linear-gradient(180deg,#fffef9,#fbf6ea)] [background-size:auto,auto,240px_240px,auto] [background-position:0_0,0_14px,0_0,0_0]')}>
        {/* the holes the wire goes through */}
        <div aria-hidden className="pointer-events-none absolute inset-x-5 top-2 flex justify-between">
          {Array.from({ length: 12 }, (_, i) => <i key={i} className="block size-[7px] rounded-full bg-[#00000033] shadow-[inset_0_1px_1px_#0005] max-[640px]:[&:nth-child(even)]:hidden" />)}
        </div>
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ project folders */

export const FOLDER: Record<ProjectColor, { card: string; tab: string; ink: string; dot: string }> = {
  gold: { card: '#ecd59f', tab: '#e5cb8d', ink: '#4a3a1c', dot: '#c89a2c' },
  green: { card: '#bcd9b0', tab: '#aecfa0', ink: '#24401e', dot: '#4f8a46' },
  coral: { card: '#f2bfae', tab: '#eeb09c', ink: '#5a2617', dot: '#d3744b' },
  teal: { card: '#a9d3d0', tab: '#9ac9c5', ink: '#173e3c', dot: '#1f5a63' },
  purple: { card: '#cdbfe6', tab: '#c1b1df', ink: '#33215a', dot: '#7a5bb0' },
};
/** a card folder in the project's colour, a tab with its name, a few papers peeking out */
export function ProjectFolder({ color, tab, children, papers = 2 }: { color: ProjectColor; tab: React.ReactNode; children: React.ReactNode; papers?: number }) {
  const c = FOLDER[color];
  return (
    <div className="relative pt-[24px] [filter:drop-shadow(0_1px_1px_#0000002e)_drop-shadow(0_8px_12px_#00000026)]">
      <span style={{ background: `linear-gradient(180deg, ${c.card}, ${c.tab})`, color: c.ink }}
        className="absolute top-0 left-4 inline-flex h-[28px] max-w-[75%] items-center rounded-t-[8px] px-3 text-[15px] font-bold shadow-[inset_0_1px_0_#fff8]">
        <span className="truncate">{tab}</span>
      </span>
      {papers > 0 && <i aria-hidden className="absolute top-[15px] right-6 h-4 w-[46%] rotate-[1.5deg] rounded-t-[2px] bg-[#fbf8f0] shadow-[0_0_0_1px_#0000000f]" />}
      {papers > 1 && <i aria-hidden className="absolute top-[18px] right-12 h-4 w-[28%] -rotate-[1deg] rounded-t-[2px] bg-[#eef3f8] shadow-[0_0_0_1px_#0000000f]" />}
      <div style={{ background: `var(--grain), linear-gradient(178deg, ${c.card}, ${c.tab})`, color: c.ink }}
        className={cx(PAPER_VARS, 'relative rounded-[4px_10px_10px_10px] px-4 pt-3.5 pb-4', GRAIN, 'shadow-[inset_0_1px_0_#fff9,inset_0_-2px_0_#0000000d]')}>
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ the address book */

/** an index card from an address book: a red rule under the name, faint blue lines, two punched holes */
export function AddressCard({ children, tilt = 0 }: { children: React.ReactNode; tilt?: number }) {
  return (
    <div style={{ rotate: `${tilt}deg` }} className="relative [filter:drop-shadow(0_1px_1px_#0000002e)_drop-shadow(0_8px_12px_#00000022)]">
      <div className={cx(PAPER, 'relative rounded-[4px] px-5 pt-4 pb-8 max-[640px]:px-4',
        '[background:linear-gradient(180deg,#0000_52px,#d9584a_52px,#d9584a_53.5px,#0000_53.5px),repeating-linear-gradient(180deg,#0000_0_27px,#a9c6e255_27px_28px),var(--grain),linear-gradient(180deg,#fffef8,#f8f2e2)] [background-size:auto,auto,240px_240px,auto] [background-position:0_0,0_53px,0_0,0_0]')}>
        {children}
        {/* the two holes the rings go through */}
        <i aria-hidden className="absolute bottom-2.5 left-[30%] h-3 w-5 rounded-full bg-[#0000002e] shadow-[inset_0_1px_2px_#0006]" />
        <i aria-hidden className="absolute bottom-2.5 left-[62%] h-3 w-5 rounded-full bg-[#0000002e] shadow-[inset_0_1px_2px_#0006]" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ the price tag */

/** a shop's price tag: a pointed end with a reinforced hole and a loop of cotton string */
export function PriceTag({ children, tone = 'cream', className }: { children: React.ReactNode; tone?: 'cream' | 'kraft'; className?: string }) {
  return (
    <div className={cx('price-tag relative pl-3 [filter:drop-shadow(0_1px_1px_#0000003a)_drop-shadow(0_6px_8px_#00000024)]', className)}>
      <svg aria-hidden viewBox="0 0 40 60" className="pointer-events-none absolute top-1/2 -left-1 z-[1] h-[60px] w-[40px] -translate-y-[70%] overflow-visible">
        <path d="M30 42 C 18 38, 8 24, 2 4 M30 42 C 20 44, 6 34, -4 18" fill="none" stroke="#c8b9a0" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <div className={cx(PAPER_VARS, 'relative min-h-[96px] py-3.5 pr-4 pl-[46px] text-[#2a2418]',
        tone === 'kraft' ? '[background:var(--grain),linear-gradient(175deg,#e6c993,#d5b178)]' : '[background:var(--grain),linear-gradient(175deg,#fffdf6,#f4ead3)]', GRAIN,
        '[clip-path:polygon(26px_0,100%_0,100%_100%,26px_100%,0_50%)] rounded-r-[6px]')}>
        <i aria-hidden className="absolute top-1/2 left-[16px] grid size-[16px] -translate-y-1/2 place-items-center rounded-full bg-[#fffaf0] shadow-[0_0_0_1.5px_#c9b78f,0_1px_1px_#0003]">
          <i className="block size-[7px] rounded-full bg-[#3a2c1a] shadow-[inset_0_1px_2px_#000]" />
        </i>
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ stickers */

const STICKER_ART: Record<KeepsakeId, { bg: string; draw: React.ReactNode }> = {
  firstseed: {
    bg: '#e6f2d9',
    draw: (
      <>
        <path d="M32 50 C 32 42, 32 36, 32 30" stroke="#4f8a46" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M32 34 C 24 34, 18 28, 18 20 C 26 20, 32 26, 32 34 Z" fill="#7cbf5e" stroke="#4f8a46" strokeWidth="1.5" />
        <path d="M32 30 C 38 30, 46 24, 46 16 C 38 16, 32 22, 32 30 Z" fill="#94d070" stroke="#4f8a46" strokeWidth="1.5" />
        <path d="M18 50 Q 32 44 46 50 L 44 54 Q 32 50 20 54 Z" fill="#8a6038" />
      </>
    ),
  },
  bookworm: {
    bg: '#f6e6d2',
    draw: (
      <>
        <path d="M12 20 Q 22 16 32 21 L 32 48 Q 22 43 12 47 Z" fill="#fffdf6" stroke="#2c4a78" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M52 20 Q 42 16 32 21 L 32 48 Q 42 43 52 47 Z" fill="#fffdf6" stroke="#2c4a78" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M16 27 Q 22 25 28 27 M16 33 Q 22 31 28 33 M36 27 Q 42 25 48 27 M36 33 Q 42 31 48 33" stroke="#9cb4d2" strokeWidth="1.4" fill="none" />
        <circle cx="44" cy="44" r="5" fill="#8fbf5a" /><circle cx="49" cy="41" r="4" fill="#a3cf6c" /><circle cx="50.5" cy="40" r=".9" fill="#2a2418" />
      </>
    ),
  },
  earlybird: {
    bg: '#fdeec2',
    draw: (
      <>
        <path d="M10 46 H 54" stroke="#c88a2a" strokeWidth="2" strokeLinecap="round" />
        <path d="M18 46 A 14 14 0 0 1 46 46 Z" fill="#f4b53f" stroke="#d1861b" strokeWidth="1.5" />
        {[-70, -40, -10, 20, 50].map(a => (
          <line key={a} x1={32 + Math.cos(((a - 90) * Math.PI) / 180) * 19} y1={46 + Math.sin(((a - 90) * Math.PI) / 180) * 19} x2={32 + Math.cos(((a - 90) * Math.PI) / 180) * 25} y2={46 + Math.sin(((a - 90) * Math.PI) / 180) * 25} stroke="#e39a2a" strokeWidth="2.4" strokeLinecap="round" />
        ))}
      </>
    ),
  },
  storyteller: {
    bg: '#e7e0f4',
    draw: (
      <>
        <rect x="18" y="13" width="28" height="38" rx="3" fill="#7a5bb0" stroke="#4e3580" strokeWidth="1.5" />
        <rect x="22" y="13" width="3" height="38" fill="#5e4392" />
        <rect x="28" y="20" width="14" height="7" rx="1" fill="#fffdf6" />
        <path d="M44 45 L 52 23 L 55 24 L 47 46 Z" fill="#e9a23b" stroke="#a8721e" strokeWidth="1" /><path d="M44 45 L 45.5 48.5 L 47 46" fill="#2a2418" />
      </>
    ),
  },
  firstbloom: {
    bg: '#f9dde3',
    draw: (
      <>
        <path d="M32 52 V 30" stroke="#4f8a46" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M32 42 C 26 42, 22 38, 22 33 C 28 33, 32 37, 32 42 Z" fill="#7cbf5e" />
        {[0, 72, 144, 216, 288].map(a => (
          <ellipse key={a} cx="32" cy="17" rx="5.2" ry="8" fill="#ec8fa6" stroke="#cf5f7d" strokeWidth="1" transform={`rotate(${a} 32 25)`} />
        ))}
        <circle cx="32" cy="25" r="4.5" fill="#f4c14a" stroke="#d1951b" strokeWidth="1" />
        <path d="M22 52 H 42 L 40 58 H 24 Z" fill="#c8754a" />
      </>
    ),
  },
};
/**
 * A die-cut sticker: the drawing on its colour, a white border, a soft shadow and a lifted corner.
 * Not earned yet, it is only a faint dashed outline where the sticker will go.
 */
export function Sticker({ id, earned, size = 96, tilt = 0 }: { id: KeepsakeId; earned: boolean; size?: number; tilt?: number }) {
  const a = STICKER_ART[id];
  if (!earned) {
    return (
      <svg aria-hidden viewBox="0 0 64 64" width={size} height={size} className="block opacity-60">
        <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="3 3" />
        <g opacity=".22" style={{ filter: 'grayscale(1)' }}>{a.draw}</g>
      </svg>
    );
  }
  return (
    <svg aria-hidden viewBox="0 0 64 64" width={size} height={size} style={{ rotate: `${tilt}deg` }} className="block overflow-visible [filter:drop-shadow(0_1px_1px_#0000004d)_drop-shadow(0_4px_5px_#00000030)]">
      <circle cx="32" cy="32" r="30" fill="#fffefb" />
      <circle cx="32" cy="32" r="26.5" fill={a.bg} />
      {a.draw}
      {/* the sheen across the vinyl, and one corner lifting */}
      <path d="M12 18 A 24 24 0 0 1 40 8" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M50 54 Q 55 50 58 45 Q 52 52 50 54 Z" fill="#00000018" />
    </svg>
  );
}

/* ------------------------------------------------------------------ the instant print */

/** an instant-camera print: a white frame, a deeper bottom edge to write on, and the picture (or words) */
export function Polaroid({ children, caption, tilt = 0, className }: { children: React.ReactNode; caption?: React.ReactNode; tilt?: number; className?: string }) {
  return (
    <figure style={{ rotate: `${tilt}deg` }} className={cx('polaroid m-0 rounded-[2px] p-3 pb-2 [background:var(--grain),linear-gradient(180deg,#fffefb,#f6f2e8)] [background-size:240px_240px,auto] shadow-[0_1px_1px_#0003,0_10px_18px_-10px_#0007]', className)}>
      <div className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-[1px] shadow-[inset_0_0_0_1px_#0000001a,inset_0_2px_6px_#0000002a]">{children}</div>
      {caption && <figcaption className="px-1 pt-2 font-hand text-[18px] leading-tight font-bold text-[#1f2b4d]">{caption}</figcaption>}
    </figure>
  );
}

/* ------------------------------------------------------------------ the vault tin */

/** a steel tin with a padlock through its hasp: the Vault, which lives only on the phone */
export function VaultTin({ size = 120 }: { size?: number }) {
  return (
    <svg aria-hidden viewBox="0 0 120 96" width={size} height={size * 0.8} className="block overflow-visible">
      <defs>
        <linearGradient id="tin-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9ced3" /><stop offset=".5" stopColor="#9aa2aa" /><stop offset="1" stopColor="#7b838b" /></linearGradient>
        <linearGradient id="tin-lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e4e8eb" /><stop offset="1" stopColor="#a9b0b6" /></linearGradient>
        <linearGradient id="tin-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f6dc8e" /><stop offset=".6" stopColor="#c79a3a" /><stop offset="1" stopColor="#8c6a22" /></linearGradient>
        <filter id="tin-soft"><feGaussianBlur stdDeviation="3" /></filter>
      </defs>
      <ellipse cx="60" cy="90" rx="50" ry="5" fill="#000" opacity=".3" filter="url(#tin-soft)" />
      <rect x="10" y="30" width="100" height="58" rx="6" fill="url(#tin-body)" stroke="#5e656c" strokeOpacity=".6" />
      <rect x="14" y="36" width="92" height="3" rx="1.5" fill="#fff" opacity=".35" />
      <rect x="6" y="20" width="108" height="16" rx="5" fill="url(#tin-lid)" stroke="#5e656c" strokeOpacity=".6" />
      <rect x="10" y="22" width="100" height="3" rx="1.5" fill="#fff" opacity=".7" />
      {/* the hasp and the padlock */}
      <rect x="54" y="30" width="12" height="14" rx="2" fill="#8a9199" stroke="#5e656c" strokeOpacity=".7" />
      <path d="M53 52 V 46 A 7 7 0 0 1 67 46 V 52" fill="none" stroke="#9aa2aa" strokeWidth="3.4" />
      <rect x="49" y="51" width="22" height="18" rx="3" fill="url(#tin-brass)" stroke="#7a5a1a" strokeOpacity=".7" />
      <circle cx="60" cy="58.5" r="2.4" fill="#3a2c1a" /><rect x="59" y="59" width="2" height="5" rx="1" fill="#3a2c1a" />
      {/* a paper label on the side */}
      <rect x="20" y="56" width="22" height="16" rx="1.5" fill="#fbf5e3" transform="rotate(-3 31 64)" />
    </svg>
  );
}

/* ------------------------------------------------------------------ the objects on the Tools desk */

export type ToolKind = 'inbox' | 'lists' | 'projects' | 'people' | 'wishlist' | 'subscriptions' | 'rewards' | 'memories' | 'draw';
/** each tool as a small object lying on the desk, 120 × 90 */
export function DeskObject({ kind }: { kind: ToolKind }) {
  const common = { 'aria-hidden': true, viewBox: '0 0 120 90', width: 120, height: 90, className: 'block overflow-visible [filter:drop-shadow(0_1px_1px_#00000040)_drop-shadow(0_6px_6px_#00000030)]' } as const;
  switch (kind) {
    case 'inbox':
      return (
        <svg {...common}>
          <path d="M14 40 L106 40 L112 74 Q112 80 106 80 L14 80 Q8 80 8 74 Z" fill="#6f4a2a" />
          <rect x="24" y="22" width="66" height="40" rx="1.5" fill="#fffdf6" transform="rotate(-4 57 42)" />
          <rect x="30" y="26" width="64" height="38" rx="1.5" fill="#f3ecda" transform="rotate(3 62 45)" />
          <path d="M38 34 H 80 M38 40 H 72" stroke="#9cb4d2" strokeWidth="1.6" transform="rotate(3 62 45)" />
          <path d="M8 56 L112 56 L112 74 Q112 80 106 80 L14 80 Q8 80 8 74 Z" fill="#9a6c40" />
          <path d="M8 56 L112 56" stroke="#c59561" strokeWidth="1.5" />
          <rect x="50" y="62" width="20" height="8" rx="1" fill="#e7c76f" /><rect x="52" y="63.5" width="16" height="5" fill="#fffaf0" />
        </svg>
      );
    case 'lists':
      return (
        <svg {...common}>
          <rect x="22" y="8" width="76" height="78" rx="3" fill="#fffef9" transform="rotate(-3 60 47)" />
          <g transform="rotate(-3 60 47)">
            <path d="M36 8 V 86" stroke="#e8857a" strokeWidth="1.2" />
            {[26, 40, 54, 68].map(y => <path key={y} d={`M22 ${y} H 98`} stroke="#9cc0de" strokeWidth="1" />)}
            <path d="M41 22 l3 3 6-7 M41 36 l3 3 6-7" stroke="#2f7a48" strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d="M56 22 H 86 M56 36 H 80 M56 50 H 84" stroke="#1f2b4d" strokeWidth="2" strokeLinecap="round" opacity=".75" />
            <rect x="42" y="45" width="7" height="7" rx="1.5" fill="none" stroke="#1f2b4d" strokeWidth="1.4" />
            {[30, 42, 54, 66, 78, 90].map(x => <rect key={x} x={x - 3} y="3" width="5" height="11" rx="2.5" fill="none" stroke="#8d939a" strokeWidth="1.8" />)}
          </g>
        </svg>
      );
    case 'projects':
      return (
        <svg {...common}>
          <path d="M16 24 h26 l5 -8 h-31 z" fill="#aecfa0" transform="rotate(4 60 50)" />
          <rect x="16" y="24" width="88" height="56" rx="4" fill="#bcd9b0" transform="rotate(4 60 50)" />
          <path d="M12 20 h24 l5 -8 h-29 z" fill="#e5cb8d" />
          <rect x="26" y="14" width="70" height="20" rx="1" fill="#fbf8f0" transform="rotate(-2 60 24)" />
          <rect x="12" y="20" width="90" height="58" rx="4" fill="#ecd59f" />
          <rect x="12" y="20" width="90" height="4" fill="#fff" opacity=".4" />
          <rect x="22" y="58" width="60" height="6" rx="3" fill="#0000001f" /><rect x="22" y="58" width="38" height="6" rx="3" fill="#2f7a48" />
        </svg>
      );
    case 'people':
      return (
        <svg {...common}>
          <ellipse cx="60" cy="78" rx="34" ry="6" fill="#3a2c1a" opacity=".35" />
          <rect x="24" y="12" width="74" height="54" rx="3" fill="#f3ecda" transform="rotate(5 60 40)" />
          <rect x="20" y="16" width="78" height="56" rx="3" fill="#fffef8" />
          <path d="M20 32 H 98" stroke="#d9584a" strokeWidth="1.4" />
          {[44, 54, 64].map(y => <path key={y} d={`M26 ${y} H 92`} stroke="#a9c6e2" strokeWidth="1" />)}
          <path d="M28 26 H 62" stroke="#1f2b4d" strokeWidth="3" strokeLinecap="round" />
          <path d="M30 42 H 56" stroke="#1f2b4d" strokeWidth="1.8" strokeLinecap="round" opacity=".7" />
          <rect x="40" y="66" width="10" height="5" rx="2.5" fill="#00000033" /><rect x="68" y="66" width="10" height="5" rx="2.5" fill="#00000033" />
          <path d="M84 40 l3 -3 3 3 -3 6 z" fill="#d9584a" />
        </svg>
      );
    case 'wishlist':
      return (
        <svg {...common}>
          <path d="M20 26 C 30 10, 50 12, 44 30" stroke="#c8b9a0" strokeWidth="1.6" fill="none" />
          <path d="M40 30 L 102 30 Q 106 30 106 34 L 106 70 Q 106 74 102 74 L 40 74 L 24 52 Z" fill="#fffdf6" transform="rotate(-8 65 52)" />
          <g transform="rotate(-8 65 52)">
            <circle cx="40" cy="52" r="5" fill="#fffaf0" stroke="#c9b78f" strokeWidth="1.5" /><circle cx="40" cy="52" r="2.2" fill="#3a2c1a" />
            <text x="54" y="58" fontSize="20" fontWeight="800" fill="#1f2b4d" style={{ fontFamily: 'var(--font-kalam), cursive' }}>₹</text>
            <path d="M70 46 H 96 M70 58 H 90" stroke="#1f2b4d" strokeWidth="2.4" strokeLinecap="round" opacity=".7" />
          </g>
        </svg>
      );
    case 'subscriptions':
      return (
        <svg {...common}>
          <path d="M18 18 H 102 V 70 L 96 74 L 90 70 L 84 74 L 78 70 L 72 74 L 66 70 L 60 74 L 54 70 L 48 74 L 42 70 L 36 74 L 30 70 L 24 74 L 18 70 Z" fill="#fffcf1" />
          <path d="M40 18 V 72" stroke="#c9bb98" strokeWidth="1.6" strokeDasharray="3 3" />
          <rect x="18" y="18" width="22" height="52" fill="#efe5c9" />
          <text x="29" y="44" textAnchor="middle" fontSize="13" fontWeight="800" fill="#2a2418">5</text>
          <path d="M48 32 H 92 M48 44 H 80" stroke="#2a2418" strokeWidth="2.4" strokeLinecap="round" opacity=".7" />
          <path d="M60 56 a 7 7 0 1 0 14 0 a 7 7 0 1 0 -14 0 M67 51 v5 l3 2" stroke="#1f5a63" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'rewards':
      return (
        <svg {...common}>
          <rect x="16" y="10" width="88" height="70" rx="5" fill="#fffefb" transform="rotate(-3 60 45)" />
          <g transform="rotate(-3 60 45)">
            <circle cx="40" cy="32" r="14" fill="#e6f2d9" stroke="#fff" strokeWidth="3" />
            <path d="M40 40 V 30 M40 32 C 35 32 32 28 32 24 C 37 24 40 28 40 32 Z M40 30 C 45 30 48 26 48 22 C 43 22 40 26 40 30 Z" fill="#7cbf5e" stroke="#4f8a46" strokeWidth="1" />
            <circle cx="78" cy="34" r="14" fill="#fdeec2" stroke="#fff" strokeWidth="3" /><circle cx="78" cy="38" r="6" fill="#f4b53f" />
            <circle cx="58" cy="62" r="13" fill="none" stroke="#9a8f7c" strokeWidth="1.2" strokeDasharray="2.5 2.5" />
          </g>
        </svg>
      );
    case 'memories':
      return (
        <svg {...common}>
          <rect x="34" y="8" width="62" height="72" rx="2" fill="#f6f2e8" transform="rotate(8 65 44)" />
          <rect x="20" y="10" width="62" height="74" rx="2" fill="#fffefb" transform="rotate(-6 51 47)" />
          <g transform="rotate(-6 51 47)">
            <rect x="26" y="16" width="50" height="44" fill="#9fc6d8" />
            <path d="M26 50 L 40 36 L 52 46 L 60 40 L 76 54 V 60 H 26 Z" fill="#5f9a5a" />
            <circle cx="64" cy="26" r="5" fill="#f4c14a" />
            <path d="M32 72 Q 44 68 58 72" stroke="#1f2b4d" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity=".7" />
          </g>
          <rect x="44" y="4" width="26" height="9" fill="#e9d79b" opacity=".85" transform="rotate(-10 57 8)" />
        </svg>
      );
    case 'draw':
      return (
        <svg {...common}>
          <rect x="20" y="12" width="74" height="72" rx="3" fill="#fffefb" />
          {[28, 38, 48, 58, 68, 78, 86].map(x => <rect key={x} x={x - 2.5} y="6" width="5" height="12" rx="2.5" fill="none" stroke="#8d939a" strokeWidth="1.8" />)}
          <path d="M32 60 C 38 34, 52 30, 58 46 S 74 62, 80 36" stroke="#1F5A63" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M34 72 C 44 66, 54 74, 64 68" stroke="#D3744B" strokeWidth="3" fill="none" strokeLinecap="round" />
          <g transform="rotate(38 96 56)">
            <rect x="90" y="22" width="9" height="52" rx="1" fill="#E9A23B" /><rect x="90" y="22" width="3" height="52" fill="#f6c46a" />
            <path d="M90 74 L 94.5 86 L 99 74 Z" fill="#f2d8b0" /><path d="M93 82 L 94.5 86 L 96 82 Z" fill="#1F2B4D" />
            <rect x="90" y="18" width="9" height="5" rx="1" fill="#d58c9c" />
          </g>
        </svg>
      );
  }
}
