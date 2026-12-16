'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BellRing, CalendarDays, ChevronLeft, ChevronRight, Pencil, Plus, Printer, Trash2, X, Pill as PillIcon } from 'lucide-react';
import { Button, Card, CardHeader, cx, progressStatus } from './ui';
import { AllowRemindersCard, RemindersOffLine, useNotifyPermission } from './ReminderPrompt';
import { useDialog } from '@/lib/useDialog';
import { addDays, dateKey, parseKey } from '@/lib/dates';
import {
  FORMS, MEDS, PILL_COLORS, adherence, dayStatus, daysLeft, deleteMed, doseLine, dosesOn, logDose, newMed, saveMed, stockLeft, unitOf, useMeds,
  type Med, type MedForm,
} from '@/lib/meds';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** the lid colours of a real seven-day organiser */
const LIDS = ['#e0565b', '#f08a3c', '#f2c443', '#6cc070', '#4fa8d8', '#6d7ce0', '#b06ad6'];
const hhmm = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const nice = (time: string) => { const [h, m] = time.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };

/* ------------------------------------------------------------------ the pill itself */

/** A tablet, capsule, bottle, dropper or inhaler drawn with real light and shade, in the medicine's colour. */
export function Pill({ form, color, size = 30, className }: { form: MedForm; color: string; size?: number; className?: string }) {
  const id = useMemo(() => 'p' + Math.random().toString(36).slice(2, 8), []);
  const shade = `color-mix(in srgb, ${color} 72%, #000)`;
  const light = `color-mix(in srgb, ${color} 55%, #fff)`;
  const defs = (
    <defs>
      <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={light} /><stop offset=".55" stopColor={color} /><stop offset="1" stopColor={shade} /></linearGradient>
      <radialGradient id={`${id}h`} cx=".35" cy=".3" r=".5"><stop offset="0" stopColor="#fff" stopOpacity=".85" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
    </defs>
  );
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className={className} aria-hidden="true">
      {defs}
      {form === 'capsule' ? (
        <g transform="rotate(-35 20 20)">
          <ellipse cx="20" cy="31" rx="13" ry="3" fill="#0002" transform="rotate(35 20 31)" />
          <rect x="5" y="13" width="30" height="14" rx="7" fill={`url(#${id}g)`} />
          <path d="M20 13h8a7 7 0 0 1 0 14h-8z" fill="#f7f4ee" />
          <path d="M20 13h8a7 7 0 0 1 0 14h-8z" fill="url(#hgrey)" opacity=".25" />
          <rect x="7" y="15" width="24" height="4" rx="2" fill="#fff" opacity=".55" />
          <path d="M20 13v14" stroke="#0002" />
        </g>
      ) : form === 'liquid' ? (
        <g>
          <ellipse cx="20" cy="36" rx="10" ry="2" fill="#0002" />
          <rect x="14" y="3" width="12" height="6" rx="1.5" fill="#f2efe8" stroke="#0001" />
          <path d="M12 12q0-3 3-3h10q3 0 3 3v21q0 3-3 3H15q-3 0-3-3z" fill="#8a4b1d" opacity=".9" />
          <path d="M13 19h14v14q0 2-2 2H15q-2 0-2-2z" fill={`url(#${id}g)`} />
          <rect x="14" y="21" width="12" height="8" rx="1" fill="#fbf7ee" />
          <path d="M14 11h3v22h-3z" fill="#fff" opacity=".25" />
        </g>
      ) : form === 'drops' ? (
        <g>
          <ellipse cx="20" cy="36" rx="8" ry="2" fill="#0002" />
          <path d="M17 2h6v6h-6z" fill="#3a3a3a" /><path d="M16 8h8l1 5H15z" fill="#4a4a4a" />
          <path d="M14 13h12v20q0 3-3 3h-6q-3 0-3-3z" fill={`url(#${id}g)`} opacity=".9" />
          <rect x="15.5" y="19" width="9" height="9" rx="1" fill="#fbf7ee" />
          <path d="M15 14h2.5v19H15z" fill="#fff" opacity=".35" />
        </g>
      ) : form === 'inhaler' ? (
        <g>
          <ellipse cx="21" cy="36" rx="12" ry="2" fill="#0002" />
          <rect x="15" y="3" width="10" height="22" rx="3" fill="#cfd6dc" />
          <rect x="16" y="4" width="3" height="20" rx="1.5" fill="#fff" opacity=".5" />
          <path d="M12 22h16v8q0 4-4 4h-8q-4 0-4-4z" fill={`url(#${id}g)`} />
          <path d="M28 25h6v6h-6z" fill={shade} />
        </g>
      ) : form === 'injection' ? (
        <g transform="rotate(-40 20 20)">
          <rect x="16" y="6" width="8" height="22" rx="1.5" fill="#eef3f6" stroke="#0002" />
          <rect x="16.5" y="14" width="7" height="13" fill={`url(#${id}g)`} opacity=".85" />
          <path d="M14 5h12M20 5V1M20 28v9" stroke="#8a9097" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <ellipse cx="20" cy="32" rx="13" ry="3.2" fill="#0002" />
          <ellipse cx="20" cy="21" rx="14" ry="11" fill={shade} />
          <ellipse cx="20" cy="19" rx="14" ry="11" fill={`url(#${id}g)`} />
          <path d="M8 19h24" stroke="#0002" strokeWidth="1.1" />
          <path d="M8 18.4h24" stroke="#fff" strokeOpacity=".35" strokeWidth=".6" />
          <ellipse cx="20" cy="19" rx="14" ry="11" fill={`url(#${id}h)`} />
        </g>
      )}
    </svg>
  );
}

/* ------------------------------------------------------------------ weekly organiser */

/** Seven compartments with flip-up lids. A day's lid opens once everything that day is taken. */
function PillBox({ day, today, onPick }: { day: string; today: string; onPick: (d: string) => void }) {
  const s = useMeds();
  const reduce = useReducedMotion();
  const monday = addDays(parseKey(today), -((parseKey(today).getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => dateKey(addDays(monday, i)));
  return (
    <div className="pillbox mb-4" role="group" aria-label="This week's pill organiser">
      {week.map((d, i) => {
        const doses = dosesOn(s, d);
        const left = doses.filter(x => x.log?.s !== 'taken');
        const st = dayStatus(s, d, today);
        const open = st === 'all';
        const missed = d < today && left.length > 0;
        const dow = parseKey(d).getDay();
        return (
          <button key={d} type="button" onClick={() => onPick(d)} aria-pressed={d === day}
            aria-label={`${DOW[dow]} ${parseKey(d).getDate()}: ${doses.length ? `${doses.length - left.length} of ${doses.length} taken` : 'nothing due'}${missed ? ', missed doses' : ''}`}
            className={cx('pillbox-cell', d === day && 'is-picked', d === today && 'is-today')}>
            <span className="pillbox-tray">
              {left.slice(0, 6).map((x, j) => (
                <span key={x.key + j} className="pillbox-pill" style={{ left: `${12 + (j % 2) * 34 + (j > 3 ? 8 : 0)}%`, top: `${18 + Math.floor(j / 2) * 24}%`, transform: `rotate(${(j * 47) % 60 - 30}deg)` }}>
                  <Pill form={x.med.form === 'capsule' ? 'capsule' : 'tablet'} color={x.med.color} size={18} />
                </span>
              ))}
            </span>
            <motion.span
              className="pillbox-lid"
              style={{ ['--lid' as string]: LIDS[(dow + 6) % 7], transformOrigin: '50% 0%' }}
              initial={false}
              animate={{ rotateX: open ? 112 : 0, opacity: open ? 0.85 : 1 }}
              transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 170, damping: 18 }}
            >
              <span className="pillbox-letter">{DOW[dow][0]}</span>
            </motion.span>
            <span className="pillbox-label">{DOW[dow]}</span>
            {missed && <span className="pillbox-missed" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ the card on Today */

export function MedsCard({ day: today }: { day: string }) {
  const s = useMeds();
  const [day, setDay] = useState(today);
  const [manage, setManage] = useState<'list' | 'history' | null>(null);
  const [editing, setEditing] = useState<Med | null>(null);
  // the medicine whose reminder needs the browser's permission, asked in plain words first
  const [askFor, setAskFor] = useState<string | null>(null);
  const [perm, refreshPerm] = useNotifyPermission();
  const reminding = s.list.some(m => m.remind && !m.paused);
  useEffect(() => setDay(today), [today]);
  const doses = dosesOn(s, day);
  const taken = doses.filter(d => d.log?.s === 'taken').length;
  const low = s.list.filter(m => !m.paused && (daysLeft(s, m) ?? 99) <= m.lowDays);
  const now = new Date();
  const nowHM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const label = day === today ? 'Today' : parseKey(day).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' });

  return (
    <Card aria-labelledby="meds-title">
      <CardHeader title="Vitamins & medicines" id="meds-title" icon={PillIcon} status={doses.length ? progressStatus(taken / doses.length, ['All taken', 'Getting there', 'Not yet']) : null} meta={doses.length ? `${taken}/${doses.length}` : undefined}>
        {s.list.length > 0 && (
          <>
            {/* icon-sm grows a 44px touch ring; the gap keeps the two rings from overlapping */}
            <Button variant="icon-sm" aria-label="History" title="History" onClick={() => setManage('history')}><CalendarDays size={15} /></Button>
            <Button variant="icon-sm" aria-label="Edit medicines" title="Edit medicines" className="pointer-coarse:ml-3.5" onClick={() => setManage('list')}><Pencil size={14} /></Button>
          </>
        )}
      </CardHeader>

      {s.list.length === 0 ? (
        <div className="grid justify-items-center gap-3 py-2 text-center">
          <div className="flex gap-1" aria-hidden="true">
            <Pill form="tablet" color="#f2c94c" size={34} /><Pill form="capsule" color="#e8774d" size={34} /><Pill form="liquid" color="#7fb6e6" size={34} />
          </div>
          <p className="m-0 max-w-[30ch] text-[13.5px] text-mute">Add what you take, with its dose and times. You'll get a reminder, and you can tick each dose off.</p>
          <Button variant="primary" onClick={() => setEditing(newMed(today))}><Plus size={15} />Add a medicine</Button>
        </div>
      ) : (
        <>
          <PillBox day={day} today={today} onPick={setDay} />
          {askFor && perm === 'default' && (
            <AllowRemindersCard className="mb-3" name={askFor} onDone={() => { setAskFor(null); refreshPerm(); }} />
          )}
          {reminding && perm === 'denied' && <RemindersOffLine className="mb-3" />}
          {low.map(m => (
            <p key={m.id} className="m-0 mb-2.5 flex items-center gap-2 rounded-xl bg-[color-mix(in_srgb,#f2a93b_16%,var(--panel))] px-3 py-2 text-[12.5px] text-ink">
              <BellRing size={14} className="flex-none text-[#b86d0b]" />
              <span><b>{m.name}</b>: {unitOf(m, stockLeft(s, m) ?? 0)} left, about {daysLeft(s, m)} days. Time to refill.</span>
            </p>
          ))}
          <h3 className="m-0 mb-1 text-[12px] font-semibold text-mute">{label}</h3>
          {doses.length ? (
            <ul className="m-0 grid list-none p-0">
              <AnimatePresence initial={false}>
                {doses.map(d => {
                  const done = d.log?.s === 'taken', skipped = d.log?.s === 'skipped';
                  const late = !d.log && (day < today || (day === today && d.time < nowHM));
                  return (
                    <motion.li key={d.key} layout className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line/70 py-2.5 last:border-b-0">
                      <span className={cx('grid size-10 flex-none place-items-center self-start rounded-xl bg-soft transition-opacity', (done || skipped) && 'opacity-45')}>
                        <Pill form={d.med.form} color={d.med.color} size={30} />
                      </span>
                      {/* nothing here is cut off: the dose and how to take it matter */}
                      <span className="grid min-w-[min(100%,11rem)] flex-1 gap-0.5">
                        <span className={cx('text-[15px] leading-snug font-semibold break-words', done && 'text-mute line-through', skipped && 'text-mute')}>{d.med.name}</span>
                        <span className="text-[13px] leading-snug text-mute break-words tabular-nums">{nice(d.time)} · {doseLine(d.med)}</span>
                        {d.med.note && <span className="text-[14px] leading-snug text-ink break-words">{d.med.note}</span>}
                        {late && (
                          // a written tag, so lateness never depends on colour alone
                          <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-[4px] border border-[#c4541f80] bg-[#fdeee4] px-1.5 py-px text-[12.5px] font-semibold text-[#9c3d12] shadow-[inset_0_1px_0_#fff8] tabular-nums dark:bg-[#3a1f12] dark:text-[#f5ad85]">
                            Late · {nice(d.time)}
                          </span>
                        )}
                      </span>
                      {d.log ? (
                        <button type="button" onClick={() => logDose(day, d.med.id, d.time, null)}
                          className={cx('ml-auto min-h-9 cursor-pointer rounded-full px-3 text-[13px] font-semibold pointer-coarse:min-h-11', done ? 'bg-[#e3f1e6] text-[#2f7a45] dark:bg-[#1f3a28] dark:text-[#9fd8ad]' : 'border border-line bg-soft text-mute')}
                          aria-label={`Undo: ${d.med.name} ${done ? 'taken' : 'skipped'}`}>
                          {done ? `✓ Taken ${hhmm(d.log.at)}` : 'Skipped'}
                        </button>
                      ) : (
                        <span className="ml-auto flex items-center gap-3">
                          <button type="button" onClick={() => logDose(day, d.med.id, d.time, 'skipped')}
                            aria-label={`Skip ${d.med.name}`}
                            className="min-h-9 cursor-pointer rounded-full border border-line bg-panel px-3.5 text-[13px] font-medium text-ink shadow-[0_1px_2px_#0000001a] hover:bg-soft pointer-coarse:min-h-11">
                            Skip
                          </button>
                          <button type="button" onClick={() => logDose(day, d.med.id, d.time, 'taken')}
                            aria-label={`Mark ${d.med.name} taken`}
                            className={cx('min-h-9 cursor-pointer rounded-full px-4 text-[13.5px] font-semibold shadow-[inset_0_1px_0_#ffffff40,0_4px_10px_-6px_#0007] transition-transform active:scale-[.95] pointer-coarse:min-h-11', late ? 'bg-[#b9481a] text-white' : 'bg-acc-strong text-acc-ink')}>
                            Mark taken
                          </button>
                        </span>
                      )}
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          ) : (
            <p className="m-0 text-[13px] text-mute">Nothing due {day === today ? 'today' : 'this day'}.</p>
          )}
        </>
      )}

      <MedsDialog view={manage} setView={setManage} today={today} onEdit={m => setEditing(m)} />
      <MedEditor med={editing} onClose={() => setEditing(null)}
        onSaved={m => { if (m.remind && !m.paused && typeof Notification !== 'undefined' && Notification.permission === 'default') setAskFor(m.name); refreshPerm(); }} />
    </Card>
  );
}

/* ------------------------------------------------------------------ dialogs */

function Sheet({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  // focus, Tab, Esc (top sheet only), the page behind made inert, focus handed back on close
  useDialog(box, { open, onClose });
  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[70] grid place-items-center bg-[#1a160f66] p-3 backdrop-blur-[2px] max-[560px]:items-end max-[560px]:p-0"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
          <motion.div ref={box} role="dialog" aria-modal="true" aria-label={title}
            initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            className={cx('paper-grain grid max-h-[90dvh] w-full grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-2xl bg-panel shadow-card max-[560px]:rounded-b-none', wide ? 'max-w-[620px]' : 'max-w-[480px]')}>
            <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
              <h2 className="m-0 text-[16px] font-semibold">{title}</h2>
              <Button variant="icon-sm" aria-label="Close" onClick={onClose}><X size={15} /></Button>
            </header>
            <div className="overflow-y-auto px-5 py-4 pb-[max(16px,env(safe-area-inset-bottom))]">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function MedsDialog({ view, setView, today, onEdit }: { view: 'list' | 'history' | null; setView: (v: 'list' | 'history' | null) => void; today: string; onEdit: (m: Med) => void }) {
  const s = useMeds();
  const close = () => setView(null);
  return (
    <Sheet open={!!view} onClose={close} title={view === 'history' ? 'Medicine history' : 'Your medicines'} wide={view === 'history'}>
      <div className="mb-4 flex gap-1 rounded-[11px] bg-soft p-[3px]" role="tablist">
        {(['list', 'history'] as const).map(v => (
          <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}
            className={cx('min-h-9 flex-1 cursor-pointer rounded-lg text-[13px] font-medium', view === v ? 'bg-panel text-ink shadow-[0_1px_3px_#0000001f]' : 'text-mute')}>
            {v === 'list' ? 'Medicines' : 'History'}
          </button>
        ))}
      </div>
      {view === 'history' ? <History today={today} /> : (
        <>
          <ul className="m-0 grid list-none gap-2 p-0">
            {s.list.map(m => {
              const left = stockLeft(s, m);
              return (
                <li key={m.id} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
                  <Pill form={m.form} color={m.color} size={32} />
                  <span className="grid min-w-0 flex-1">
                    <span className="truncate text-[14px] font-semibold">{m.name}{m.paused && <span className="ml-1.5 text-[11px] font-medium text-mute">paused</span>}</span>
                    <span className="truncate text-[12px] text-mute">
                      {doseLine(m)} · {m.times.map(nice).join(', ')} · {schedText(m)}{left != null ? ` · ${unitOf(m, left)} left` : ''}
                    </span>
                  </span>
                  <Button variant="icon-sm" aria-label={`Edit ${m.name}`} onClick={() => onEdit(m)}><Pencil size={13} /></Button>
                </li>
              );
            })}
          </ul>
          <Button variant="primary" className="mt-3 w-full" onClick={() => onEdit(newMed(today))}><Plus size={15} />Add a medicine</Button>
          <p className="mt-3 mb-0 text-[11.5px] leading-snug text-mute">Reminders arrive as notifications when they're switched on in Settings › Reminders. This is a personal log, not medical advice; follow your doctor's instructions.</p>
        </>
      )}
    </Sheet>
  );
}

const schedText = (m: Med) =>
  m.every > 1 ? `every ${m.every} days` : !m.days.length || m.days.length === 7 ? 'every day' : m.days.slice().sort().map(d => DOW[d]).join(' ');

function MedEditor({ med, onClose, onSaved }: { med: Med | null; onClose: () => void; onSaved: (m: Med) => void }) {
  const s = useMeds();
  const [m, setM] = useState<Med | null>(med);
  const [stockOn, setStockOn] = useState(false);
  // the stock field shows what's left now; saving counts again from this moment
  useEffect(() => { setM(med && med.stock != null ? { ...med, stock: stockLeft(MEDS.get(), med) } : med); setStockOn(med?.stock != null); }, [med]);
  const exists = !!med && s.list.some(x => x.id === med.id);
  const set = (p: Partial<Med>) => setM(v => (v ? { ...v, ...p } : v));
  const sched = m ? (m.every > 1 ? 'every' : m.days.length && m.days.length < 7 ? 'days' : 'daily') : 'daily';
  const field = 'min-h-10 w-full rounded-xl border border-line bg-soft px-3 text-[14px] focus:border-acc focus:bg-panel focus:outline-0';
  const lab = 'grid gap-1 text-[12px] font-semibold text-mute';

  const save = () => {
    if (!m || !m.name.trim()) return;
    const saved: Med = { ...m, name: m.name.trim().slice(0, 60), strength: m.strength.trim().slice(0, 30), note: m.note.trim().slice(0, 60), times: [...new Set(m.times)].sort(), stock: stockOn ? m.stock ?? 0 : null, stockAt: Date.now() };
    saveMed(saved);
    onClose();
    onSaved(saved);
  };

  return (
    <Sheet open={!!med} onClose={onClose} title={exists ? `Edit ${med?.name}` : 'Add a medicine'}>
      {m && (
        <form className="grid gap-3.5" onSubmit={e => { e.preventDefault(); save(); }}>
          <div className="flex items-end gap-3">
            <span className="grid size-14 flex-none place-items-center rounded-2xl bg-soft"><Pill form={m.form} color={m.color} size={42} /></span>
            <label className={cx(lab, 'flex-1')}>Name
              <input className={field} value={m.name} onChange={e => set({ name: e.target.value })} placeholder="Vitamin D, Metformin…" required maxLength={60} />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className={lab}>Type
              <select className={field} value={m.form} onChange={e => set({ form: e.target.value as MedForm })}>
                {FORMS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </label>
            <label className={lab}>Strength (optional)
              <input className={field} value={m.strength} onChange={e => set({ strength: e.target.value })} placeholder="500 mg" maxLength={30} />
            </label>
          </div>

          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-end gap-3">
            <label className={lab}>Each time
              <span className="flex items-center gap-1.5">
                <input type="number" min={0.25} max={50} step={0.25} className={cx(field, 'w-20')} value={m.perDose} onChange={e => set({ perDose: Math.max(0.25, Number(e.target.value) || 1) })} />
                <span className="text-[13px] font-normal text-ink">{unitOf(m).replace(/^[\d.]+ /, '')}</span>
              </span>
            </label>
            <fieldset className="m-0 grid gap-1 border-0 p-0">
              <legend className="mb-1 text-[12px] font-semibold text-mute">Colour</legend>
              <div className="flex flex-wrap gap-1.5">
                {PILL_COLORS.map(c => (
                  <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={m.color === c} onClick={() => set({ color: c })}
                    className={cx('size-7 cursor-pointer rounded-full border shadow-[inset_0_-3px_4px_#0003,inset_0_2px_3px_#fff8]', m.color === c ? 'border-ink ring-2 ring-acc ring-offset-1 ring-offset-panel' : 'border-line')}
                    style={{ background: c }} />
                ))}
              </div>
            </fieldset>
          </div>

          <fieldset className="m-0 grid gap-1.5 border-0 p-0">
            <legend className="mb-1 text-[12px] font-semibold text-mute">Times</legend>
            <div className="flex flex-wrap items-center gap-2">
              {m.times.map((t, i) => (
                <span key={i} className="flex items-center gap-1 rounded-xl border border-line bg-soft pr-1 pl-2">
                  <input type="time" aria-label={`Time ${i + 1}`} value={t} required onChange={e => set({ times: m.times.map((x, j) => (j === i ? e.target.value : x)) })}
                    className="min-h-9 bg-transparent text-[14px] focus:outline-0" />
                  {m.times.length > 1 && (
                    <button type="button" aria-label={`Remove time ${nice(t)}`} onClick={() => set({ times: m.times.filter((_, j) => j !== i) })}
                      className="grid size-7 cursor-pointer place-items-center rounded-full text-mute hover:bg-panel"><X size={13} /></button>
                  )}
                </span>
              ))}
              {m.times.length < 6 && (
                <button type="button" onClick={() => set({ times: [...m.times, m.times.includes('21:00') ? '13:00' : '21:00'] })}
                  className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-xl border border-dashed border-line px-3 text-[13px] text-mute hover:text-ink">
                  <Plus size={13} />Add a time
                </button>
              )}
            </div>
          </fieldset>

          <fieldset className="m-0 grid gap-2 border-0 p-0">
            <legend className="mb-1 text-[12px] font-semibold text-mute">How often</legend>
            <div className="flex gap-1 rounded-[11px] bg-soft p-[3px]">
              {([['daily', 'Every day'], ['days', 'Some days'], ['every', 'Every few days']] as const).map(([k, l]) => (
                <button key={k} type="button" aria-pressed={sched === k}
                  onClick={() => set(k === 'daily' ? { days: [], every: 1 } : k === 'days' ? { days: [1, 3, 5], every: 1 } : { days: [], every: 2 })}
                  className={cx('min-h-9 flex-1 cursor-pointer rounded-lg px-1 text-[12.5px] font-medium', sched === k ? 'bg-panel text-ink shadow-[0_1px_3px_#0000001f]' : 'text-mute')}>{l}</button>
              ))}
            </div>
            {sched === 'days' && (
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5, 6, 0].map(d => {
                  const on = m.days.includes(d);
                  return (
                    <button key={d} type="button" aria-pressed={on} onClick={() => set({ days: on ? m.days.filter(x => x !== d) : [...m.days, d] })}
                      className={cx('min-h-9 flex-1 cursor-pointer rounded-lg border text-[12px] font-semibold', on ? 'border-acc-strong bg-acc-strong text-acc-ink' : 'border-line text-mute')}>
                      {DOW[d].slice(0, 2)}
                    </button>
                  );
                })}
              </div>
            )}
            {sched === 'every' && (
              <label className="flex items-center gap-2 text-[13px]">Every
                <input type="number" min={2} max={60} className={cx(field, 'w-20')} value={m.every} onChange={e => set({ every: Math.max(2, Math.min(60, Number(e.target.value) || 2)) })} />
                days, from the start date
              </label>
            )}
            <div className="grid grid-cols-2 gap-3">
              <label className={lab}>Start
                <input type="date" className={field} value={m.start} required onChange={e => set({ start: e.target.value })} />
              </label>
              <label className={lab}>End (optional)
                <input type="date" className={field} value={m.end} min={m.start} onChange={e => set({ end: e.target.value })} />
              </label>
            </div>
          </fieldset>

          <fieldset className="m-0 grid gap-2 rounded-xl border border-line p-3">
            <label className="flex cursor-pointer items-center justify-between gap-3 text-[13.5px] font-medium">
              Count what's left and warn me to refill
              <input type="checkbox" checked={stockOn} onChange={e => { setStockOn(e.target.checked); if (e.target.checked && m.stock == null) set({ stock: 30 }); }} className="size-5 accent-acc-strong" />
            </label>
            {stockOn && (
              <div className="grid grid-cols-2 gap-3">
                <label className={lab}>{FORMS.find(f => f.id === m.form)?.unit === 'ml' ? 'ml' : 'How many'} you have now
                  <input type="number" min={0} max={5000} className={field} value={m.stock ?? 0} onChange={e => set({ stock: Math.max(0, Number(e.target.value) || 0) })} />
                </label>
                <label className={lab}>Warn when days left
                  <input type="number" min={1} max={60} className={field} value={m.lowDays} onChange={e => set({ lowDays: Math.max(1, Number(e.target.value) || 5) })} />
                </label>
              </div>
            )}
          </fieldset>

          <label className={lab}>Note (optional)
            <input className={field} value={m.note} onChange={e => set({ note: e.target.value })} placeholder="After food, with water…" maxLength={60} />
          </label>

          <div className="grid gap-2 rounded-xl bg-soft p-3">
            <label className="flex cursor-pointer items-center justify-between gap-3 text-[13.5px] font-medium">
              Remind me at these times
              <input type="checkbox" checked={m.remind} onChange={e => set({ remind: e.target.checked })} className="size-5 accent-acc-strong" />
            </label>
            {exists && (
              <label className="flex cursor-pointer items-center justify-between gap-3 text-[13.5px] font-medium">
                Pause this medicine
                <input type="checkbox" checked={!!m.paused} onChange={e => set({ paused: e.target.checked })} className="size-5 accent-acc-strong" />
              </label>
            )}
          </div>

          <div className="flex items-center gap-2 pt-1">
            {exists && (
              <Button type="button" variant="ghost" className="text-[#b23c2a]" onClick={() => { if (confirm(`Delete ${med!.name}? Its history stays in the log.`)) { deleteMed(med!.id); onClose(); } }}>
                <Trash2 size={14} />Delete
              </Button>
            )}
            <Button type="submit" variant="primary" className="ml-auto min-w-28" disabled={!m.name.trim() || !m.times.length}>Save</Button>
          </div>
        </form>
      )}
    </Sheet>
  );
}

/* ------------------------------------------------------------------ history */

function History({ today }: { today: string }) {
  const s = useMeds();
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const first = parseKey(`${month}-01`);
  const daysIn = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const end = dateKey(new Date(first.getFullYear(), first.getMonth(), daysIn));
  const a = adherence(s, `${month}-01`, end < today ? end : today);
  const shift = (n: number) => setMonth(dateKey(new Date(first.getFullYear(), first.getMonth() + n, 1)).slice(0, 7));
  const from30 = dateKey(addDays(parseKey(today), -29));

  const print = () => {
    const rows: string[] = [];
    for (let d = from30; d <= today; d = dateKey(addDays(parseKey(d), 1)))
      for (const x of dosesOn(s, d)) rows.push(`<tr><td>${esc(d)}</td><td>${esc(x.time)}</td><td>${esc(x.med.name)}</td><td>${esc(doseLine(x.med))}</td><td>${x.log?.s === 'taken' ? 'Taken ' + hhmm(x.log.at) : x.log?.s === 'skipped' ? 'Skipped' : d < today ? 'Missed' : '—'}</td></tr>`);
    const w = window.open('', '_blank');
    if (!w) return;
    const a30 = adherence(s, from30, today);
    w.document.write(`<!doctype html><title>Medicine log</title><style>body{font:14px system-ui;margin:24px;color:#222}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ddd;padding:6px 8px;text-align:left}th{background:#f4f1ea}</style><h1>Medicine log</h1><p>${from30} to ${today}. ${a30.taken} of ${a30.due} doses taken (${a30.pct ?? 0}%).</p><table><tr><th>Date</th><th>Time</th><th>Medicine</th><th>Dose</th><th>Status</th></tr>${rows.join('')}</table><script>print()</script>`);
    w.document.close();
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <Button variant="icon-sm" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft size={15} /></Button>
        <div className="text-center">
          <div className="text-[15px] font-semibold">{first.toLocaleDateString([], { month: 'long', year: 'numeric' })}</div>
          <div className="text-[12px] text-mute">{a.pct == null ? 'Nothing due yet' : `${a.taken} of ${a.due} doses taken · ${a.pct}%`}</div>
        </div>
        <Button variant="icon-sm" aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => shift(1)}><ChevronRight size={15} /></Button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-mute">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: lead }, (_, i) => <span key={'x' + i} />)}
        {Array.from({ length: daysIn }, (_, i) => {
          const d = dateKey(new Date(first.getFullYear(), first.getMonth(), i + 1));
          const st = d > today ? null : dayStatus(s, d, today);
          const tone = st === 'all' ? 'bg-[#5aa575] text-white' : st === 'some' ? 'bg-[#f2c443] text-[#3a2c05]' : st === 'none' ? 'bg-[#e0565b] text-white' : st === 'open' ? 'bg-soft ring-1 ring-acc' : 'bg-soft/60 text-mute';
          return <span key={d} className={cx('grid aspect-square place-items-center rounded-lg text-[12.5px] font-semibold tabular-nums', tone)} title={st ?? undefined}>{i + 1}</span>;
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-[11.5px] text-mute">
        <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm bg-[#5aa575]" />All taken</span>
        <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm bg-[#f2c443]" />Some</span>
        <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm bg-[#e0565b]" />Missed</span>
      </div>
      <h3 className="mt-5 mb-2 text-[13px] font-semibold">Last 30 days</h3>
      <ul className="m-0 grid list-none gap-1.5 p-0">
        {s.list.map(m => {
          let due = 0, taken = 0;
          for (let d = from30; d <= today; d = dateKey(addDays(parseKey(d), 1))) for (const x of dosesOn(s, d)) if (x.med.id === m.id) { due++; if (x.log?.s === 'taken') taken++; }
          const pct = due ? Math.round((taken / due) * 100) : 0;
          return (
            <li key={m.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 text-[13px]">
              <Pill form={m.form} color={m.color} size={22} />
              <span className="grid gap-1">
                <span className="truncate">{m.name}</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-soft"><span className="block h-full rounded-full bg-[#5aa575]" style={{ width: `${pct}%` }} /></span>
              </span>
              <span className="text-[12px] text-mute tabular-nums">{due ? `${taken}/${due}` : '—'}</span>
            </li>
          );
        })}
      </ul>
      <Button variant="ghost" className="mt-4 w-full" onClick={print}><Printer size={14} />Print the last 30 days for your doctor</Button>
    </div>
  );
}

const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
