'use client';

import Link from 'next/link';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { usePlanner } from './PlannerProvider';
import { Logo, MicIcon, SlidersIcon } from './Icons';
import { NavIcon, type NavIconName } from './NavIcons';
import { voiceSupported } from '@/lib/voice';
import { useT } from '@/lib/i18n';
import { usePrefs } from '@/lib/prefs';
import { createStore } from '@/lib/store';
import { useDialog } from '@/lib/useDialog';
import { ease, menu, t } from '@/lib/motion';
import { InstallApp } from './InstallApp';
import { QuickAdd } from './QuickAdd';
import { Settings } from './Settings';
import { SearchPalette, type Hit } from './SearchPalette';
import { SaveStatus } from './SaveStatus';
import { Button, cx } from './ui';
import { Delight } from './Delight';

/* ---------- the views, and which of them sit in the bar ---------- */

type ViewId = 'today' | 'week' | 'month' | 'money' | 'notes' | 'meals' | 'trips' | 'journal' | 'timer';
type View = { id: ViewId; href: string; label: string; icon: NavIconName };

const VIEWS: Record<ViewId, View> = {
  today: { id: 'today', href: '/today', label: 'Today', icon: 'today' },
  week: { id: 'week', href: '/diary', label: 'Week', icon: 'week' },
  month: { id: 'month', href: '/month', label: 'Month', icon: 'month' },
  money: { id: 'money', href: '/money', label: 'Money', icon: 'money' },
  notes: { id: 'notes', href: '/desk', label: 'Notes', icon: 'notes' },
  meals: { id: 'meals', href: '/meals', label: 'Meals', icon: 'meals' },
  trips: { id: 'trips', href: '/trips', label: 'Trips', icon: 'trips' },
  journal: { id: 'journal', href: '/journal', label: 'Journal', icon: 'journal' },
  timer: { id: 'timer', href: '/focus', label: 'Timer', icon: 'timer' },
};
/** every view that can be moved in or out of the bar (Today always stays) */
const SWAPPABLE = ['week', 'month', 'money', 'notes', 'meals', 'trips', 'journal', 'timer'] as const satisfies readonly ViewId[];
type SwapId = (typeof SWAPPABLE)[number];
const BAR_MAX = 4;
/** how many chosen tabs a phone shows beside Today (the phone app shows the same 3) */
const PHONE_MAX = 3;
const DEFAULT_BAR: SwapId[] = ['week', 'money', 'notes', 'month'];

/*
 * Which views sit in the bar, beside Today. Saved in mypaperday.nav.v1 (synced; the phone app
 * reads the same record): { bar: string[] }, an ordered list that never includes Today.
 * The website shows the first 4, phones (website and app) the first 3; the rest wait under More.
 * Unknown ids are skipped, and an empty or missing list means the default.
 */
const NAV = createStore<{ bar: string[] }>('mypaperday.nav.v1', { bar: DEFAULT_BAR });
const isSwap = (id: unknown): id is SwapId => SWAPPABLE.includes(id as SwapId);
function barOf(nav: { bar?: unknown }): SwapId[] {
  const ids = Array.isArray(nav.bar) ? [...new Set(nav.bar.filter(isSwap))] : [];
  return ids.length ? ids.slice(0, BAR_MAX) : DEFAULT_BAR;
}

const isOn = (v: View, path: string) => path === v.href || (v.id === 'week' && path === '/review');
const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

/** true on phone-width screens (where the tabs sit in a bar at the foot of the screen) */
const PHONE = '(max-width: 640px)';
function usePhone() {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = matchMedia(PHONE);
    const read = () => setPhone(mq.matches);
    read();
    mq.addEventListener('change', read);
    return () => mq.removeEventListener('change', read);
  }, []);
  return phone;
}

/** a plain left click, the kind that navigates in place (not a new tab or window) */
const plainClick = (e: React.MouseEvent) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

/* ---------- the tab look, shared by the bar's links and the More button ---------- */

const TAB = cx(
  'group relative flex min-h-11 items-center justify-center rounded-[9px] px-3 text-[15px] font-medium no-underline transition-colors duration-150',
  'min-[1001px]:shrink-0 max-[1180px]:flex-1 max-[1180px]:px-2',
  // phones: each icon carries its name underneath, so nobody has to guess, on a 56px tall tab
  'max-[640px]:min-h-14 max-[640px]:min-w-0 max-[640px]:px-0.5 max-[640px]:text-[13px] max-[640px]:leading-none',
);
/** the icon and label: they give a little when pressed (60ms down, 150ms back), not under Reduce Motion */
const FACE = cx(
  'relative flex max-w-full items-center gap-2 transition-transform duration-150 ease-out',
  'group-active:scale-95 group-active:duration-[60ms] motion-reduce:transition-none motion-reduce:group-active:scale-100',
  'max-[640px]:flex-col max-[640px]:gap-1',
);
/** one pill slides between tabs, so the eye follows where you went (radius in style, so it holds through the move) */
const Pill = () => <motion.span layoutId="navpill" transition={t.pill} style={{ borderRadius: 9 }} className="nav-pill btn-ink absolute inset-0 bg-acc" aria-hidden="true" />;

/* small drawings for the More menu, in the same pen as NavIcons */
const PEN = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const HelpIcon = ({ size = 22, className }: { size?: number; className?: string }) => (
  <svg {...PEN} width={size} height={size} className={className}>
    <circle cx="12" cy="12" r="8.8" />
    <path d="M9.5 9.5a2.6 2.6 0 0 1 5 .9c0 1.8-2.5 2.2-2.5 3.8" />
    <circle cx="12" cy="17.1" r=".95" fill="currentColor" stroke="none" />
  </svg>
);
/** a toolbox with its handle up, for Tools */
const ToolsIcon = ({ size = 22, className }: { size?: number; className?: string }) => (
  <svg {...PEN} width={size} height={size} className={className}>
    <path d="M9 7.5V5.8c0-.7.6-1.3 1.3-1.3h3.4c.7 0 1.3.6 1.3 1.3v1.7" />
    <rect x="3" y="7.5" width="18" height="12" rx="2.2" />
    <path d="M3 12.5h18" />
    <rect x="10.2" y="11" width="3.6" height="3" rx=".8" fill="currentColor" fillOpacity=".22" />
  </svg>
);
const TabsIcon = ({ size = 22, className }: { size?: number; className?: string }) => (
  <svg {...PEN} width={size} height={size} className={className}>
    <rect x="2.8" y="7" width="18.4" height="10" rx="3" />
    <rect x="5.4" y="9.5" width="5.4" height="5" rx="1.5" fill="currentColor" fillOpacity=".22" />
    <path d="M14 12h4.4" />
  </svg>
);

/**
 * The "More" tab: a small paper menu of the other views, then Choose tabs, Help and Settings.
 * It always says More; when the open view is one of its own, the pill sits on More and the view's
 * name shows under it as a caption. A disclosure of links (not an ARIA menu): Tab walks through it,
 * and the arrow keys, Home and End move between its items too. Esc closes it.
 */
function MoreTab({ here, tr, items, onGo, phone }: { here: string; tr: (s: string) => string; items: View[]; onGo: (href: string) => void; phone: boolean }) {
  const [open, setOpen] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const focusTo = useRef<'first' | 'last' | null>(null);
  const id = useId();
  // Tools (and its pages) is a fixed item under More, like Help: when it is open, More says so
  const toolsOn = here === '/tools' || here.startsWith('/tools/');
  const cur: { label: string } | undefined = items.find(v => isOn(v, here)) ?? (toolsOn ? { label: 'Tools' } : undefined);

  useEffect(() => { setOpen(false); }, [here]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', esc);
    // opened with an arrow key: go straight to the first (or last) item
    const to = focusTo.current; focusTo.current = null;
    if (to) { const f = items_(); (to === 'first' ? f[0] : f[f.length - 1])?.focus(); }
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const items_ = () => [...(list.current?.querySelectorAll<HTMLElement>('a[href], button') ?? [])];
  const onListKey = (e: React.KeyboardEvent) => {
    const f = items_();
    const i = f.indexOf(document.activeElement as HTMLElement);
    const to = e.key === 'ArrowDown' ? (i + 1) % f.length : e.key === 'ArrowUp' ? (i - 1 + f.length) % f.length
      : e.key === 'Home' ? 0 : e.key === 'End' ? f.length - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    f[to]?.focus();
  };
  const onBtnKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    if (open) { const f = items_(); (e.key === 'ArrowDown' ? f[0] : f[f.length - 1])?.focus(); return; }
    focusTo.current = e.key === 'ArrowDown' ? 'first' : 'last';
    setOpen(true);
  };
  const go = (href: string) => (e: React.MouseEvent) => { setOpen(false); if (plainClick(e)) onGo(href); };

  const ITEM = 'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-lg border-0 bg-transparent px-3 text-left text-[16px] font-medium text-ink no-underline transition-colors duration-100 hover:bg-soft focus-visible:bg-soft';
  return (
    <div ref={box} className="relative flex min-[1001px]:shrink-0 max-[1180px]:flex-1 max-[640px]:min-w-0"
      onBlur={e => { if (open && !box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <button ref={btn} type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(o => !o)} onKeyDown={onBtnKey}
        aria-current={cur ? 'page' : undefined}
        className={cx(TAB, 'w-full cursor-pointer border-0 bg-transparent', cur ? 'text-acc-ink' : 'text-mute hover:text-ink')}>
        {cur && <Pill />}
        <span className={FACE}>
          <NavIcon name="more" active={!!cur || open} size={20} className="flex-none" />
          <span className="grid min-w-0 max-w-full text-left max-[640px]:text-center">
            <span className="truncate whitespace-nowrap">{tr('More')}</span>
            {/* the open view, when it lives under More: a small caption under the word */}
            {cur && <span className="-mt-px truncate text-[11px] leading-[1.15] font-semibold whitespace-nowrap opacity-85 max-[640px]:mt-0.5">{tr(cur.label)}</span>}
          </span>
        </span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div ref={list} id={id} key="more" variants={menu} initial="hidden" animate="shown" exit="hidden" onKeyDown={onListKey}
            className={cx(
              // a sheet of paper that grows out of the More button: below it on wide screens, above the bar on phones
              'more-menu paper-grain absolute top-[calc(100%+8px)] right-0 z-40 w-60 origin-[calc(100%-32px)_0] rounded-xl bg-panel p-1.5 text-ink shadow-pop ring-1 ring-line',
              'max-[640px]:top-auto max-[640px]:bottom-[calc(100%+12px)] max-[640px]:-right-1 max-[640px]:w-[min(300px,calc(100vw-16px))] max-[640px]:origin-[calc(100%-36px)_100%] max-[640px]:rounded-2xl max-[640px]:p-2',
            )}>
            <ul className="m-0 grid list-none gap-0.5 p-0" aria-label={tr('More views')}>
              {items.map(v => {
                const on = isOn(v, here);
                return (
                  <li key={v.id}>
                    <Link href={v.href} aria-current={on ? 'page' : undefined} onClick={go(v.href)} className={cx(ITEM, on && 'bg-soft font-semibold')}>
                      <NavIcon name={v.icon} active={on} size={22} className={cx('flex-none', on ? 'text-acc-strong' : 'text-mute')} />{tr(v.label)}
                    </Link>
                  </li>
                );
              })}
              <li>
                <Link href="/tools" onClick={go('/tools')} aria-current={toolsOn ? 'page' : undefined} className={cx(ITEM, toolsOn && 'bg-soft font-semibold')}>
                  <ToolsIcon className={cx('flex-none', toolsOn ? 'text-acc-strong' : 'text-mute')} />{tr('Tools')}
                </Link>
              </li>
            </ul>
            <hr className="mx-2 my-1.5 border-0 border-t border-dashed border-line" />
            <ul className="m-0 grid list-none gap-0.5 p-0">
              <li>
                <button type="button" className={ITEM} onClick={() => { setOpen(false); setChoosing(true); }}>
                  <TabsIcon className="flex-none text-mute" />{tr('Choose tabs')}
                </button>
              </li>
              <li>
                <Link href="/help" onClick={go('/help')} aria-current={here === '/help' ? 'page' : undefined} className={cx(ITEM, here === '/help' && 'bg-soft font-semibold')}>
                  <HelpIcon className={cx('flex-none', here === '/help' ? 'text-acc-strong' : 'text-mute')} />{tr('Help')}
                </Link>
              </li>
              <li>
                <button type="button" className={ITEM} onClick={() => { setOpen(false); btn.current?.focus(); dispatchEvent(new Event('tackday:settings')); }}>
                  <SlidersIcon width={20} height={20} className="mx-px flex-none text-mute" />{tr('Settings')}
                </button>
              </li>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
      <ChooseTabs open={choosing} onClose={() => setChoosing(false)} back={() => btn.current} phone={phone} />
    </div>
  );
}

/* ---------- Choose tabs: the bar's tabs in order, then the ones under More ---------- */

/**
 * Pick which views sit in the bar beside Today, and their order. The chosen ones come first, in bar
 * order, each with up and down buttons; the rest are listed under "Under More". Tapping a chosen one
 * sends it under More; tapping one under More adds it, or, when the bar is full, swaps it with the
 * last tab. Every change is said in a polite live region. A bottom drawer on phones.
 */
function ChooseTabs({ open, onClose, back, phone }: { open: boolean; onClose: () => void; back: () => HTMLElement | null; phone: boolean }) {
  const sheet = useRef<HTMLDivElement>(null);
  useDialog(sheet, { open, onClose, returnFocus: back });
  const tr = useT();
  const bar = barOf(NAV.use());
  const full = bar.length >= BAR_MAX;
  const rest = SWAPPABLE.filter(id => !bar.includes(id));
  const [said, setSaid] = useState('');
  // after a card moves between the lists it is a new element: put focus back on it
  const cards = useRef<Partial<Record<SwapId, HTMLButtonElement | null>>>({});
  const [refocus, setRefocus] = useState<SwapId | null>(null);
  useEffect(() => { if (refocus) { cards.current[refocus]?.focus({ preventScroll: false }); setRefocus(null); } }, [refocus, bar]);
  useEffect(() => { if (!open) setSaid(''); }, [open]);

  const name = (id: SwapId) => tr(VIEWS[id].label);
  const save = (next: SwapId[]) => NAV.set(n => ({ ...n, bar: next }));
  const remove = (id: SwapId) => {
    if (bar.length <= 1) { setSaid(tr('Keep at least one tab beside Today.')); return; }
    save(bar.filter(x => x !== id));
    setSaid(fill(tr('{name} moved under More.'), { name: name(id) }));
    setRefocus(id);
  };
  const add = (id: SwapId) => {
    if (!full) {
      save([...bar, id]);
      setSaid(fill(tr('{name} is in the bar now, at place {n}.'), { name: name(id), n: bar.length + 2 }));
    } else {
      const last = bar[bar.length - 1];
      save([...bar.slice(0, -1), id]);
      setSaid(fill(tr('{name} is in the bar now. {old} moved under More.'), { name: name(id), old: name(last) }));
    }
    setRefocus(id);
  };
  const move = (id: SwapId, by: -1 | 1) => {
    const i = bar.indexOf(id), j = i + by;
    if (j < 0 || j >= bar.length) return;
    const next = [...bar];
    [next[i], next[j]] = [next[j], next[i]];
    save(next);
    setSaid(fill(tr('{name} moved to place {n}.'), { name: name(id), n: j + 2 }));
  };

  if (typeof document === 'undefined') return null;
  const shown = bar.slice(0, phone ? PHONE_MAX : BAR_MAX);
  const H3 = 'm-0 mb-2 text-[13px] font-semibold tracking-wide text-mute uppercase';
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[70] grid place-items-center bg-[#1a160f66] p-3 backdrop-blur-[2px] max-[640px]:items-end max-[640px]:p-0"
          initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.2, ease: ease.out } }} exit={{ opacity: 0, transition: t.exit }}
          onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
          <motion.div ref={sheet} role="dialog" aria-modal="true" aria-labelledby="choose-tabs-title" aria-describedby="choose-tabs-hint"
            initial={phone ? { y: '100%' } : { opacity: 0, scale: 0.97, y: 10 }}
            animate={phone ? { y: 0, transition: t.drawer } : { opacity: 1, scale: 1, y: 0, transition: t.base }}
            exit={phone ? { y: '100%', transition: t.drawerExit } : { opacity: 0, scale: 0.97, y: 10, transition: t.exit }}
            className="paper-grain grid max-h-[92dvh] w-full max-w-[540px] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-2xl bg-panel shadow-[0_24px_60px_-20px_#0009] ring-1 ring-line/70 max-[640px]:max-w-none max-[640px]:rounded-b-none">
            <header className="grid gap-3 border-b border-line px-5 pt-4 pb-4">
              {/* the drawer's grip, on phones */}
              <span aria-hidden="true" className="mx-auto -mt-1.5 -mb-1 hidden h-1.5 w-10 rounded-full bg-line min-[641px]:hidden max-[640px]:block" />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 id="choose-tabs-title" className="m-0 text-[20px] font-semibold">{tr('Choose tabs')}</h2>
                  <p id="choose-tabs-hint" className="m-0 mt-1 text-[15px] leading-snug text-mute text-pretty">
                    {tr('Today always comes first. Choose up to 4 more and put them in order. The rest wait under More.')}
                    {phone && <> {tr('Phones show the first 3.')}</>}
                  </p>
                </div>
                <Button variant="icon" aria-label={tr('Close')} onClick={onClose} className="size-11! flex-none rounded-full!">
                  <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
                </Button>
              </div>
              {/* the bar as it will look: a recessed well with the chosen tabs set into it */}
              <div aria-hidden="true" className="nav-well seg-well flex gap-0.5 rounded-xl bg-soft p-1">
                {[VIEWS.today, ...shown.map(id => VIEWS[id]), null].map((v, i) => (
                  <span key={v?.id ?? 'more'} className={cx('flex min-w-0 flex-1 flex-col items-center gap-1 rounded-[9px] px-0.5 py-1.5 text-[12px] leading-none font-medium',
                    i === 0 ? 'nav-pill btn-ink relative bg-acc text-acc-ink' : 'text-mute')}>
                    <NavIcon name={v?.icon ?? 'more'} active={i === 0} size={20} />
                    <span className="max-w-full truncate">{tr(v?.label ?? 'More')}</span>
                  </span>
                ))}
              </div>
            </header>

            <div className="grid content-start gap-5 overflow-y-auto overscroll-contain p-4 [scrollbar-width:thin]">
              <section aria-labelledby="ct-bar">
                <h3 id="ct-bar" className={H3}>{tr('In the bar')}</h3>
                <ol className="m-0 grid list-none gap-2 p-0">
                  <li className={cx(CARD, 'bg-panel ring-line shadow-[0_1px_2px_#00000014,0_6px_12px_-8px_#0000004d]')}>
                    <NavIcon name="today" active size={26} className="flex-none text-acc-strong" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-semibold text-ink">{tr('Today')}</span>
                      <span className="block text-[13px] text-mute">{tr('Always first')}</span>
                    </span>
                    <Tick place={0} />
                  </li>
                  {bar.map((id, i) => {
                    const v = VIEWS[id];
                    const first = i === 0, last = i === bar.length - 1;
                    return (
                      <motion.li key={id} layout="position" transition={t.pill} className="flex items-center gap-2">
                        <button ref={el => { cards.current[id] = el; }} type="button" role="checkbox" aria-checked="true"
                          aria-describedby={`ct-place-${id}`} onClick={() => remove(id)}
                          className={cx(CARD, 'min-w-0 flex-1 cursor-pointer border-0 bg-panel text-left ring-acc-strong/70 shadow-[0_1px_2px_#00000014,0_6px_12px_-8px_#0000004d] transition-[background-color,box-shadow,scale] duration-150 active:scale-[.98] active:duration-[60ms] motion-reduce:active:scale-100')}>
                          <NavIcon name={v.icon} active size={26} className="flex-none text-acc-strong" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[16px] font-semibold text-ink">{tr(v.label)}</span>
                            <span id={`ct-place-${id}`} className="block text-[13px] text-mute">
                              {fill(tr('Place {n}'), { n: i + 2 })}
                              {phone && i >= PHONE_MAX && <> · {tr('under More on phones')}</>}
                            </span>
                          </span>
                          <Tick place={i + 1} />
                        </button>
                        <Button variant="icon" aria-label={fill(tr('Move {name} up'), { name: tr(v.label) })} aria-disabled={first || undefined}
                          onClick={() => move(id, -1)} className={cx('size-11! flex-none rounded-full!', first && 'opacity-40')}>
                          <Arrow up />
                        </Button>
                        <Button variant="icon" aria-label={fill(tr('Move {name} down'), { name: tr(v.label) })} aria-disabled={last || undefined}
                          onClick={() => move(id, 1)} className={cx('size-11! flex-none rounded-full!', last && 'opacity-40')}>
                          <Arrow />
                        </Button>
                      </motion.li>
                    );
                  })}
                </ol>
              </section>

              {rest.length > 0 && (
                <section aria-labelledby="ct-more" aria-describedby={full ? 'ct-full' : undefined}>
                  <h3 id="ct-more" className={H3}>{tr('Under More')}</h3>
                  {full && <p id="ct-full" className="m-0 -mt-1 mb-2 text-[14px] leading-snug text-mute text-pretty">{fill(tr('The bar is full. Tap one here to swap it with {name}.'), { name: name(bar[bar.length - 1]) })}</p>}
                  <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 max-[360px]:grid-cols-1">
                    {rest.map(id => {
                      const v = VIEWS[id];
                      return (
                        <li key={id}>
                          <button ref={el => { cards.current[id] = el; }} type="button" role="checkbox" aria-checked="false" onClick={() => add(id)}
                            className={cx(CARD, 'w-full cursor-pointer border-0 bg-soft/70 text-left ring-line/60 transition-[background-color,scale] duration-150 hover:bg-soft active:scale-[.98] active:duration-[60ms] motion-reduce:active:scale-100')}>
                            <NavIcon name={v.icon} size={26} className="flex-none text-mute" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[16px] font-semibold text-ink">{tr(v.label)}</span>
                              <span className="block text-[13px] text-mute">{tr(full ? 'Tap to swap in' : 'Tap to add')}</span>
                            </span>
                            <Tick place={-1} />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 pt-3 pb-[max(14px,env(safe-area-inset-bottom))]">
              <p className="m-0 min-w-0 flex-1 text-[14px] leading-snug text-mute" aria-live="polite">
                {said || fill(tr('{n} of {max} chosen'), { n: bar.length, max: BAR_MAX })}
              </p>
              <div className="flex items-center gap-3">
                <Button variant="link" onClick={() => { save([...DEFAULT_BAR]); setSaid(tr('Back to the usual tabs.')); }} className="text-[15px]!">{tr('Reset')}</Button>
                <Button variant="primary" onClick={onClose} className="min-h-12 px-6 text-[16px]">{tr('Done')}</Button>
              </div>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

const CARD = 'flex min-h-[64px] items-center gap-3 rounded-xl px-3 py-2 ring-1';

const Arrow = ({ up }: { up?: boolean }) => (
  <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={up ? 'M12 19V5M6 11l6-6 6 6' : 'M12 5v14M6 13l6 6 6-6'} />
  </svg>
);

/** The tick on a card: an inked stamp with the card's place in the bar, or an empty pressed-in ring. */
function Tick({ place }: { place: number }) {
  if (place < 0) return <span aria-hidden="true" className="size-7 flex-none rounded-full ring-1 ring-line shadow-[inset_0_1px_2px_#00000026]" />;
  return (
    <span aria-hidden="true" className="btn-ink grid size-7 flex-none place-items-center rounded-full bg-acc-strong text-[13px] font-bold text-acc-ink">
      {place === 0
        ? <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"><path d="M5.5 12.5l4 4 9-9.5" /></svg>
        : place + 1}
    </span>
  );
}

// places where single-letter shortcuts would get in the way of typing or of another control
const BUSY = 'input, textarea, select, [contenteditable], [aria-modal="true"], .dayover, [role=slider], [role=grid]';

export function Header() {
  const path = usePathname();
  const router = useRouter();
  const { select, ready, today, openEditor } = usePlanner();
  const tr = useT();
  const { shortcuts } = usePrefs();
  const phone = usePhone();
  const barKey = barOf(NAV.use()).join(' ');
  const { tabs, more, all } = useMemo(() => {
    const bar = barKey.split(' ') as SwapId[];
    const tabs = [VIEWS.today, ...bar.map(id => VIEWS[id])];
    const more = SWAPPABLE.filter(id => !bar.includes(id)).map(id => VIEWS[id]);
    return { tabs, more, all: [...tabs, ...more] };
  }, [barKey]);
  // phones show Today and 3 tabs: the 4th waits at the top of More
  const moreItems = phone && tabs.length > PHONE_MAX + 1 ? [...tabs.slice(PHONE_MAX + 1), ...more] : more;

  // the tab you pressed lights up at once, before the next page has loaded
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => { setPending(null); }, [path]);
  const here = pending ?? path;

  const [adding, setAdding] = useState(false);
  const [voice, setVoice] = useState(false);
  const [canTalk, setCanTalk] = useState(false);
  useEffect(() => { setCanTalk(voiceSupported()); }, []);
  const [finding, setFinding] = useState(false);
  // opened from the keyboard: no panel animation (it's opened many times a day)
  const [findByKey, setFindByKey] = useState(false);
  const [mac, setMac] = useState<boolean | null>(null);
  const searchBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => { setMac(/Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent)); }, []);
  // the first load's cards lay themselves down once; after that, views arrive without the cascade
  useEffect(() => {
    let id = 0;
    const raf = requestAnimationFrame(() => { id = window.setTimeout(() => { document.documentElement.dataset.arrived = ''; }, 700); });
    return () => { cancelAnimationFrame(raf); clearTimeout(id); };
  }, []);

  const openFind = useCallback((byKey = false) => {
    opener.current = document.activeElement as HTMLElement | null;
    setFindByKey(byKey);
    setFinding(true);
  }, []);
  const closeFind = useCallback(() => {
    setFinding(false);
    const back = opener.current?.isConnected && opener.current !== document.body ? opener.current : searchBtn.current;
    back?.focus({ preventScroll: true });
  }, []);

  // Shortcuts: Ctrl/⌘ K or / find, 1–9 switch views (the bar's order, then More's), N new note, T today.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const el = e.target as HTMLElement;
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        // works while typing too, but never over the note editor
        if (!finding && el.closest('[aria-modal="true"]')) return;
        e.preventDefault();
        if (finding) { setFindByKey(true); closeFind(); } else openFind(true);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // single keys only when the person wants them (Settings › Keyboard shortcuts)
      if (!shortcuts) return;
      if (el.closest(BUSY)) return;
      const tab = /^[1-9]$/.test(e.key) ? all[Number(e.key) - 1] : undefined;
      if (tab) { e.preventDefault(); setPending(tab.href); router.push(tab.href); return; }
      const k = e.key.toLowerCase();
      if (k === 'n' && ready) { e.preventDefault(); setAdding(true); }
      else if (k === 't' && today) { e.preventDefault(); select(today); if (path !== '/diary') router.push('/month'); }
      else if (k === '/') { e.preventDefault(); openFind(true); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [router, ready, select, today, path, finding, openFind, closeFind, shortcuts, all]);

  // the day it's on gets selected and its view opens, then the editor
  const pick = ({ note, day }: Hit) => {
    setFinding(false);
    searchBtn.current?.focus({ preventScroll: true });
    if (day) { select(day); if (path !== '/month' && path !== '/diary') router.push('/month'); }
    else if (path !== '/desk') router.push('/desk');
    openEditor(note.id);
  };
  // a page picked in search ("Go to Money")
  const goTo = (href: string) => {
    setFinding(false);
    searchBtn.current?.focus({ preventScroll: true });
    if (href === '#settings') { dispatchEvent(new Event('tackday:settings')); return; }
    setPending(href);
    router.push(href);
  };

  const ROUND = 'size-10 rounded-full! px-0 pointer-coarse:size-11';
  return (
    // Paper: a strip of card across the top of the desk, its bottom edge casting a soft shadow.
    // Night: the strip turns into a floating lozenge of glass (.app-header / .app-bar in styles/base.css).
    // Phones: only a slim logo row stays up here; the tabs float in a bar at the foot of the screen.
    // (No backdrop blur on the header on phones: it would pin that fixed bar inside the header.)
    <header className="app-header sticky top-0 z-30 border-b border-line bg-[color-mix(in_srgb,var(--panel)_92%,transparent)] shadow-[0_1px_0_var(--edge-hi)_inset,0_8px_18px_-16px_#3c2d1966] min-[641px]:backdrop-blur-md max-[640px]:bg-[color-mix(in_srgb,var(--panel)_97%,transparent)] print:hidden">
      <a href="#main" className="sr-only rounded-full bg-ink px-5 py-3 text-[16px] font-semibold text-on-ink no-underline shadow-pop focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[90]">
        {tr('Skip to content')}
      </a>
      <Delight />
      <div className="app-bar mx-auto grid min-h-14 max-w-[1320px] grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-2 max-[1180px]:grid-cols-[1fr_auto] max-[1180px]:gap-x-3 max-[640px]:min-h-[58px] max-[640px]:gap-x-1.5 max-[640px]:px-2.5 max-[640px]:py-1.5">
        <div className="flex min-w-0 items-center gap-1 justify-self-start">
          <Link href="/today" aria-label={tr('MyPaperDay, go to Today')} onClick={e => { if (plainClick(e)) setPending('/today'); }}
            className="flex h-10 min-w-0 items-center gap-2 rounded-lg max-[640px]:gap-1.5 text-[17px] font-bold text-ink no-underline">
            <Logo /><span className="truncate font-serif text-[19px] tracking-[-.01em] max-[640px]:text-[17px]">My<span className="text-acc-strong">Paper</span>Day</span>
          </Link>
          <SaveStatus />
        </div>

        <nav aria-label={tr('Views')} className={cx(
          'nav-well seg-well nav-bar relative flex justify-self-center gap-0.5 rounded-xl bg-soft p-1 print:hidden',
          'max-[1180px]:order-3 max-[1180px]:col-span-full max-[1180px]:justify-self-stretch',
          'max-[640px]:fixed max-[640px]:inset-x-2 max-[640px]:bottom-[max(8px,env(safe-area-inset-bottom))] max-[640px]:z-40 max-[640px]:rounded-[18px] max-[640px]:p-1.5',
        )}>
          {tabs.map((v, i) => {
            const onPhone = i <= PHONE_MAX;
            const on = isOn(v, here) && (onPhone || !phone);
            return (
              <Link
                key={v.id}
                href={v.href}
                aria-current={on ? 'page' : undefined}
                title={shortcuts ? `${tr(v.label)} (${i + 1})` : undefined}
                onClick={e => { if (plainClick(e)) setPending(v.href); }}
                className={cx(TAB, on ? 'text-acc-ink' : 'text-mute hover:text-ink', !onPhone && 'max-[640px]:hidden')}
              >
                {on && <Pill />}
                <span className={FACE}>
                  <NavIcon name={v.icon} active={on} size={20} className="flex-none" />
                  <span className="max-w-full truncate whitespace-nowrap">{tr(v.label)}</span>
                </span>
              </Link>
            );
          })}
          <MoreTab here={here} tr={tr} items={moreItems} onGo={setPending} phone={phone} />
        </nav>

        <div className="relative flex items-center justify-end gap-2 max-[640px]:gap-1">
          <Button
            ref={searchBtn}
            variant="icon"
            aria-label={tr('Search')}
            aria-haspopup="dialog"
            aria-expanded={finding}
            aria-keyshortcuts="Control+K Meta+K /"
            title={`${tr('Search')} (${mac ? '⌘K' : 'Ctrl K'} ${tr('or')} / )`}
            onClick={() => (finding ? closeFind() : openFind(false))}
            className={ROUND}
          >
            <NavIcon name="search" size={20} />
          </Button>
          <InstallApp />
          {canTalk && (
            <Button variant="icon" aria-label={tr('Add a note by voice')} title={tr('Add a note by voice')} disabled={!ready} onClick={() => { setVoice(true); setAdding(true); }} className={cx(ROUND, 'max-[520px]:hidden')}>
              <MicIcon width={18} height={18} />
            </Button>
          )}
          <QuickAdd open={adding} setOpen={setAdding} voice={voice} onVoiceUsed={() => setVoice(false)} />
          <Settings />
        </div>
      </div>
      <SearchPalette open={finding} instant={findByKey} onClose={closeFind} onPick={pick} onGo={goTo} />
    </header>
  );
}
