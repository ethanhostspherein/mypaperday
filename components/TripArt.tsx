'use client';

import { cx } from './ui';
import type { BookingKind } from '@/lib/trips';

/*
 * The travel objects, drawn as the real things: a kraft luggage tag on a string with a brass eyelet,
 * a manila travel folder with index tabs, and ticket stubs (a railway ticket with its PNR, a boarding pass,
 * a hotel voucher, a bus ticket, a cab slip). Like the money objects they are paper in every theme
 * (light, dark, night): their colours are their own, so the ink on them is always dark.
 */

/** the grain every paper object here shares (the --grain texture from base.css over a tint) */
const GRAIN = '[background-size:240px_240px,auto]';
/**
 * The light theme's colours, set on a paper object so the shared controls on it (Button, Check, inputs)
 * print in dark ink on the paper in every theme, Night glass included.
 */
export const PAPER_VARS =
  '[color-scheme:light] [--ink:#2a2620] [--on-ink:#fffdf8] [--mute:#625a4e] [--line:#ddd2bf] [--soft:#f3ebdd] [--panel:#fffdf8] [--acc:#1f5a63] [--acc-strong:#1f5a63] [--acc-ink:#fffdf8] [--hand-ink:#1f2b4d]';
/** a paper field (the same as the money forms) */
export const FIELD =
  'min-h-11 rounded-xl bg-[#fffdf6] px-3 text-[16px] text-[#2a2418] shadow-[inset_0_2px_4px_#0000001a,0_1px_0_#ffffff] ring-1 ring-[#d6cbaa] outline-none placeholder:text-[#8f856f] focus:ring-2 focus:ring-[#2c4a78] [color-scheme:light]';

/* ------------------------------------------------------------------ luggage tag */

/**
 * A kraft-paper luggage tag: clipped corners at the eyelet end, a brass eyelet with a reinforcing
 * ring, and a loop of string running off it. `children` is written on the tag.
 * `tone` picks the card: kraft (going soon), or cream (the packing list).
 */
export function LuggageTag({ children, className, tone = 'kraft', string = true, compact }: {
  children: React.ReactNode; className?: string; tone?: 'kraft' | 'cream' | 'red'; string?: boolean; compact?: boolean;
}) {
  const bg = tone === 'kraft'
    ? '[background:var(--grain),linear-gradient(175deg,#e6c993,#d5b178_70%,#cba76d)]'
    : tone === 'red'
      ? '[background:var(--grain),linear-gradient(175deg,#e9a08c,#d9806b)]'
      : '[background:var(--grain),linear-gradient(175deg,#fffaf0,#f3e8cf)]';
  const cut = compact ? 18 : 26;
  return (
    <div className={cx('luggage-tag relative [filter:drop-shadow(0_1px_1px_#0000003a)_drop-shadow(0_6px_8px_#00000026)]', className)}>
      {string && (
        // the string, looped through the eyelet and trailing off the left edge
        <svg aria-hidden viewBox="0 0 60 60" className={cx('pointer-events-none absolute z-[1] overflow-visible', compact ? '-top-[6px] -left-[18px] size-[40px]' : '-top-[10px] -left-[26px] size-[56px]')}>
          <path d="M44 32 C 30 30, 18 18, 8 4 M44 32 C 32 36, 16 30, 2 16" fill="none" stroke="#8b6b45" strokeWidth="2" strokeLinecap="round" />
          <path d="M44 32 C 30 30, 18 18, 8 4" fill="none" stroke="#c7a272" strokeWidth=".8" strokeLinecap="round" strokeDasharray="1.5 2.5" />
        </svg>
      )}
      <div
        className={cx('relative text-[#2a2418]', bg, GRAIN, compact ? 'pl-[34px] pr-4 py-2.5' : 'pl-[52px] pr-5 py-4 max-[640px]:pr-4')}
        style={{ clipPath: `polygon(${cut}px 0, 100% 0, 100% 100%, ${cut}px 100%, 0 calc(100% - ${cut}px), 0 ${cut}px)` }}
      >
        {/* a fold line along the tag, the way card stock creases */}
        <i aria-hidden className="pointer-events-none absolute inset-y-0 left-[60%] w-px bg-[linear-gradient(#ffffff00,#ffffff59_30%,#00000014_70%,#ffffff00)]" />
        {/* the brass eyelet and its paper reinforcing ring */}
        <i aria-hidden className={cx('absolute top-1/2 grid -translate-y-1/2 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff6d6,#e3c27a_40%,#9c7a35_80%)] shadow-[0_1px_1px_#0006]', compact ? 'left-[10px] size-[15px]' : 'left-[16px] size-[22px]')}>
          <i className={cx('block rounded-full bg-[#3a2c1a] shadow-[inset_0_1px_2px_#000]', compact ? 'size-[7px]' : 'size-[10px]')} />
        </i>
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ the travel folder */

/**
 * A manila travel folder lying shut, for a trip that is over: a tab with the place on it and
 * a little of the paperwork peeking out of the top.
 */
export function ShutFolder({ children, tab }: { children: React.ReactNode; tab: React.ReactNode }) {
  return (
    <div className="relative pt-[22px] [filter:drop-shadow(0_1px_1px_#0000002e)_drop-shadow(0_6px_9px_#00000024)]">
      {/* the tab */}
      <span className="absolute top-0 left-4 inline-flex h-[26px] max-w-[70%] items-center rounded-t-[8px] px-3 text-[14px] font-bold text-[#4a3a1c] [background:linear-gradient(180deg,#efd9a4,#e5cb8d)] shadow-[inset_0_1px_0_#fff8]">
        <span className="truncate">{tab}</span>
      </span>
      {/* papers peeking out */}
      <i aria-hidden className="absolute top-[14px] right-6 h-4 w-[46%] rotate-[1.5deg] rounded-t-[2px] bg-[#fbf8f0] shadow-[0_0_0_1px_#0000000f]" />
      <i aria-hidden className="absolute top-[17px] right-10 h-4 w-[30%] -rotate-[1deg] rounded-t-[2px] bg-[#dce9f4] shadow-[0_0_0_1px_#0000000f]" />
      <div className={cx('relative rounded-[4px_10px_10px_10px] px-4 pt-3.5 pb-4 text-[#2a2418] [background:var(--grain),linear-gradient(178deg,#ecd59f,#e0c588)]', GRAIN, 'shadow-[inset_0_1px_0_#fff9,inset_0_-2px_0_#0000000d]')}>
        {children}
      </div>
    </div>
  );
}

/**
 * The open folder a trip lives in: manila card with a row of index tabs along the top (`tabs`, the
 * tablist) and a white sheet clipped inside (`children`). The chosen tab is cut from the same card as the
 * folder, so it joins it; the others sit a little lower and darker, behind.
 */
export function OpenFolder({ tabs, children, label }: { tabs: React.ReactNode; children: React.ReactNode; label?: React.ReactNode }) {
  return (
    <div className="trip-folder relative [filter:drop-shadow(0_1px_1px_#0000002e)_drop-shadow(0_14px_22px_#0000002a)]">
      {label}
      <div className="relative z-[1] -mb-px overflow-x-auto px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-[640px]:px-0">{tabs}</div>
      <div className={cx('relative rounded-[4px_12px_12px_12px] p-3 [background:var(--grain),linear-gradient(178deg,#ecd59f,#dfc386)] max-[640px]:p-2', GRAIN, 'shadow-[inset_0_1px_0_#fff9]')}>
        <div className={cx(PAPER_VARS, 'trip-sheet relative min-h-[320px] rounded-[3px] p-6 text-[#2a2418] max-[640px]:px-4 max-[640px]:py-5 [background:var(--grain),linear-gradient(180deg,#fffdf8,#f8f4ea)]', GRAIN, 'shadow-[0_1px_1px_#0000002e,0_3px_8px_-4px_#0000003a]')}>
          {children}
        </div>
      </div>
    </div>
  );
}

/** one index tab on the folder; use inside a role="tablist" */
export function FolderTab({ active, className, ...p }: React.ComponentProps<'button'> & { active: boolean }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      tabIndex={active ? 0 : -1}
      {...p}
      className={cx(
        'relative inline-flex min-h-11 flex-none cursor-pointer items-center gap-1.5 rounded-t-[10px] px-3.5 text-[15px] font-semibold whitespace-nowrap',
        'transition-[transform,background-color] duration-150 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#2c4a78]',
        active
          ? 'z-[2] text-[#2a2418] [background:linear-gradient(180deg,#f0dba8,#ecd59f)] shadow-[inset_0_1px_0_#fffb]'
          : 'translate-y-[3px] text-[#5a4a2c] [background:linear-gradient(180deg,#dcc28a,#d2b67b)] shadow-[inset_0_1px_0_#fff6,inset_0_-3px_4px_-2px_#0000001f] hover:translate-y-px',
        className,
      )}
    />
  );
}

/* ------------------------------------------------------------------ ticket stubs */

type Look = { paper: string; band: string; bandInk: string; ink: string; stubLabel: string };
/** each kind is printed on its own stock */
export const TICKET: Record<BookingKind, Look> = {
  // an Indian Railways ticket: pale pink-buff card with a maroon band
  train: { paper: 'linear-gradient(180deg,#fbe9e0,#f3d9cb)', band: '#7d1f1f', bandInk: '#fff3e6', ink: '#3b1a12', stubLabel: 'PNR' },
  // a boarding pass: white, an airline-blue band
  flight: { paper: 'linear-gradient(180deg,#ffffff,#f1f4f8)', band: '#1f4f8f', bandInk: '#ffffff', ink: '#152338', stubLabel: 'PNR' },
  // a bus ticket: a thin green card
  bus: { paper: 'linear-gradient(180deg,#eef6e4,#dfecd0)', band: '#2f6a35', bandInk: '#f2fbe9', ink: '#1d3320', stubLabel: 'Ticket' },
  // a hotel voucher: cream with a gold rule
  hotel: { paper: 'linear-gradient(180deg,#fffaf0,#f5ead2)', band: '#8a6a1f', bandInk: '#fff8e4', ink: '#33270f', stubLabel: 'Booking' },
  // a cab slip: yellow and black, like the taxis
  cab: { paper: 'linear-gradient(180deg,#fff6c9,#f6e7a0)', band: '#1d1d1d', bandInk: '#ffd84a', ink: '#231f0c', stubLabel: 'Ref' },
  other: { paper: 'linear-gradient(180deg,#f4f1ff,#e6e1f6)', band: '#4b3f7a', bandInk: '#f3efff', ink: '#211a3a', stubLabel: 'Ref' },
};

/**
 * A ticket: a printed band across the top with the kind, the body (`children`), and a stub on the right
 * behind a perforated line, with the reference big on it (`stub`). Half-circle notches are punched
 * either end of the perforation, as on a real ticket. On phones the stub drops below the body.
 */
export function TicketStub({ kind, band, children, stub, icon }: {
  kind: BookingKind; band: React.ReactNode; children: React.ReactNode; stub?: React.ReactNode; icon?: React.ReactNode;
}) {
  const look = TICKET[kind];
  // the punched notches at either end of the tear line (a mask, so the desk shows through)
  const notch = 'radial-gradient(circle 9px at var(--tx) 0, #0000 98%, #000) top/100% 51% no-repeat, radial-gradient(circle 9px at var(--tx) 100%, #0000 98%, #000) bottom/100% 51% no-repeat';
  return (
    <div className="ticket relative [filter:drop-shadow(0_1px_1px_#00000038)_drop-shadow(0_6px_8px_#00000024)]">
      <div
        className="relative grid grid-cols-[minmax(0,1fr)_auto] overflow-hidden rounded-[8px] [--tx:calc(100%-116px)] max-[520px]:grid-cols-1 max-[520px]:[--tx:-20px]"
        style={{ background: `var(--grain), ${look.paper}`, backgroundSize: '240px 240px, auto', color: look.ink, WebkitMask: notch, mask: notch }}
      >
        <div className="min-w-0">
          <div className="flex min-h-9 items-center gap-2 px-4 text-[14px] font-bold tracking-[0.08em] uppercase" style={{ background: look.band, color: look.bandInk }}>
            {icon}<span className="truncate">{band}</span>
          </div>
          <div className="px-4 pt-3 pb-4">{children}</div>
        </div>
        {stub && (
          <div className="relative grid w-[116px] content-center justify-items-center gap-1 px-3 py-4 text-center max-[520px]:w-auto max-[520px]:grid-flow-col max-[520px]:justify-between max-[520px]:py-3">
            {/* the perforation */}
            <i aria-hidden className="absolute inset-y-3 left-0 w-0 border-l-2 border-dotted max-[520px]:inset-x-4 max-[520px]:inset-y-auto max-[520px]:top-0 max-[520px]:h-0 max-[520px]:w-auto max-[520px]:border-t-2 max-[520px]:border-l-0" style={{ borderColor: `${look.ink}55` }} />
            {stub}
          </div>
        )}
      </div>
    </div>
  );
}

/** a strip of printed barcode, decorative, made from the reference so each ticket's is its own */
export function Barcode({ seed, className }: { seed: string; className?: string }) {
  let h = 7;
  for (const c of seed || 'ticket') h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const bars: number[] = [];
  for (let i = 0; i < 26; i++) { h = (h * 1103515245 + 12345) >>> 0; bars.push(1 + (h >>> 28) % 3); }
  let x = 0;
  return (
    <svg aria-hidden viewBox="0 0 90 22" className={cx('h-[22px] w-[90px]', className)} preserveAspectRatio="none">
      {bars.map((w, i) => { const at = x; x += w + 1.4; return i % 2 ? null : <rect key={i} x={at} y="0" width={w} height="22" fill="currentColor" />; })}
    </svg>
  );
}

/* ------------------------------------------------------------------ washi tape for the calendar */

/** see-through paper tape with torn ends, in the trip's colour (see TripBand.tsx) */
export const WASHI =
  '[background:linear-gradient(180deg,#ffffff59,#fff0_45%,#00000012),linear-gradient(90deg,#fff0_47%,#ffffff40_50%,#fff0_53%),var(--washi),color-mix(in_srgb,var(--tape)_62%,#ffffff55)] [background-size:auto,auto,120px_60px,auto]';
/** a tape colour per trip, the same on every device */
export function tapeColour(id: string) {
  const TAPES = ['#5fa8d3', '#e9a23b', '#7fb069', '#e07a8b', '#9b83d6', '#4fb3a4'];
  let h = 0;
  for (const c of id) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  return TAPES[h % TAPES.length];
}
