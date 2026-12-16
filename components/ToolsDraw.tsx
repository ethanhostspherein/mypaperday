'use client';

import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Eraser, FilePlus2, Trash2, Undo2 } from 'lucide-react';
import { Button, cx } from './ui';
import { usePlanner, type Note } from './PlannerProvider';
import { useDiscard } from './MoneyArt';
import { FIELD, ToolShell } from './ToolsArt';
import { useToolsWords } from './ToolsWords';
import {
  DRAWINGS, drawingFullness, drawingList, drawingNoteText, INK_NAMES, INKS, packPoints, PAD_H, PAD_W, putDrawing, removeDrawing,
  restoreDrawing, strokePath, toolId, type Drawing, type Ink, type Stroke,
} from '@/lib/tools';

/*
 * Draw (/tools/draw): a spiral sketch pad. Draw with a finger, a pen or the mouse in four inks and three
 * widths; undo a line, clear the page, give it a title and save. Saved drawings are kept as lines
 * (mypaperday.drawings.v1: straight segments with round caps, points simplified and rounded) and each has
 * a blue note on the Notes board, "✎ Title", that goes when the drawing is removed. Below the pad, every
 * saved drawing, drawn again from its lines.
 */

const INK_NAME: Record<Ink, string> = { pen: 'Blue-black', teal: 'Teal', coral: 'Coral', honey: 'Honey' };
const SIZES = [{ s: 2, name: 'Fine' }, { s: 4, name: 'Medium' }, { s: 8, name: 'Bold' }] as const;
const TITLE_MAX = 80;

type Pad = { id: string | null; title: string; w: number; h: number; strokes: Stroke[] };
const blank = (): Pad => ({ id: null, title: '', w: PAD_W, h: PAD_H, strokes: [] });

/** a drawing's lines as SVG, scaled into its box */
export function DrawingSvg({ d, className, label }: { d: Pick<Drawing, 'w' | 'h' | 'strokes'>; className?: string; label?: string }) {
  return (
    <svg viewBox={`0 0 ${d.w} ${d.h}`} className={className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {d.strokes.map((s, i) => <path key={i} d={strokePath(s.p)} fill="none" stroke={INKS[s.c]} strokeWidth={s.s} strokeLinecap="round" strokeLinejoin="round" />)}
    </svg>
  );
}

export function DrawView() {
  const w = useToolsWords();
  const { ready, notes, addNote, updateNote, removeNote, showToast } = usePlanner();
  const saved = DRAWINGS.use();
  const list = drawingList(saved);
  const [pad, setPad] = useState<Pad>(blank);
  const [history, setHistory] = useState<Stroke[][]>([]);
  const [dirty, setDirty] = useState(false);
  const [ink, setInk] = useState<Ink>('pen');
  const [size, setSize] = useState<number>(4);
  const [live, setLive] = useState<[number, number][] | null>(null);
  const [say, setSay] = useState<{ text: string; bad?: boolean } | null>(null);
  const board = useRef<SVGSVGElement>(null);
  const pts = useRef<[number, number][]>([]);
  const guard = useDiscard(dirty && pad.strokes.length > 0);
  const full = drawingFullness({ id: pad.id ?? 'x', title: pad.title, w: pad.w, h: pad.h, strokes: pad.strokes });

  const change = (strokes: Stroke[]) => { setHistory(h => [...h.slice(-80), pad.strokes]); setPad(p => ({ ...p, strokes })); setDirty(true); setSay(null); };
  const undo = () => { if (!history.length) return; setPad(p => ({ ...p, strokes: history[history.length - 1] })); setHistory(h => h.slice(0, -1)); setDirty(true); };
  const at = (e: React.PointerEvent): [number, number] => {
    const r = board.current!.getBoundingClientRect();
    return [Math.min(pad.w, Math.max(0, ((e.clientX - r.left) / r.width) * pad.w)), Math.min(pad.h, Math.max(0, ((e.clientY - r.top) / r.height) * pad.h))];
  };
  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    pts.current = [at(e)];
    setLive([...pts.current]);
  };
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!live) return;
    const events = typeof e.nativeEvent.getCoalescedEvents === 'function' ? e.nativeEvent.getCoalescedEvents() : [];
    if (events.length) for (const ce of events) pts.current.push(at(ce as unknown as React.PointerEvent));
    else pts.current.push(at(e));
    setLive([...pts.current]);
  };
  const up = () => {
    if (!live) return;
    const p = packPoints(pts.current);
    setLive(null);
    pts.current = [];
    if (p.length >= 2) change([...pad.strokes, { c: ink, s: size, p }]);
  };

  const open = (d: Drawing) => guard.ask(() => {
    setPad({ id: d.id, title: d.title, w: d.w, h: d.h, strokes: d.strokes });
    setHistory([]); setDirty(false); setSay(null);
    board.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  const fresh = () => guard.ask(() => { setPad(blank()); setHistory([]); setDirty(false); setSay(null); });

  const save = () => {
    if (!pad.strokes.length) { setSay({ text: w.tr('Draw something first.'), bad: true }); return; }
    const id = pad.id ?? toolId();
    const text = drawingNoteText(pad.title, w.tr('A drawing'));
    // the blue note that shows it on the Notes board, found by its `drawing` field
    const have = notes.find(n => (n as Note & { drawing?: string }).drawing === id);
    const noteId = have?.id ?? toolId();
    const r = putDrawing(DRAWINGS.get(), { id, title: pad.title, w: pad.w, h: pad.h, strokes: pad.strokes, note: noteId }, Date.now());
    if (!r.value) {
      setSay({ bad: true, text: r.tooBig === 'drawing' ? w.tr('This drawing is too big to save. Try fewer lines, or undo a few.') : w.tr('Your drawings are full. Remove an old one to save this.') });
      return;
    }
    DRAWINGS.set(r.value);
    if (!have) addNote({ id: noteId, text, date: '', time: '', color: 'blue', drawing: id } as Partial<Note> & { text: string });
    else if (have.text !== text) updateNote(have.id, { text });
    setPad(p => ({ ...p, id }));
    setDirty(false);
    setSay({ text: have ? w.tr('Saved.') : w.tr('Saved. It is on your Notes board too.') });
  };

  const del = (d: Drawing) => {
    const all = (DRAWINGS.get() as { list?: unknown[] })?.list ?? [];
    const i = all.findIndex(x => (x as { id?: string })?.id === d.id);
    const gone = all[i];
    const note = notes.find(n => (n as Note & { drawing?: string }).drawing === d.id || (d.note && n.id === d.note));
    DRAWINGS.set(s => removeDrawing(s, d.id));
    if (note) removeNote(note.id);
    if (pad.id === d.id) { setPad(blank()); setHistory([]); setDirty(false); setSay(null); }
    showToast(w.f('Removed “{name}”', { name: d.title || w.tr('A drawing') }), {
      label: w.tr('Undo'), run: () => { DRAWINGS.set(s => restoreDrawing(s, gone, i)); if (note) addNote({ ...note }); },
    });
  };

  return (
    <ToolShell title="Draw" tip="draw" count={ready && list.length ? list.length : undefined}>
      {!ready ? <div className="min-h-[50vh]" /> : (
        <div onKeyDown={e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); undo(); } }}>
          <div className="grid items-start gap-6 min-[900px]:grid-cols-[minmax(0,1fr)_17rem]">
            {/* the sketch pad: wire coils along the top, a sheet of cartridge paper */}
            <div className="relative mx-auto w-full max-w-[min(100%,calc((100svh-260px)*0.818))] min-[900px]:mr-0 min-w-[260px] pt-3 [filter:drop-shadow(0_1px_1px_#0000003a)_drop-shadow(0_14px_20px_#0000002e)] max-[640px]:max-w-full">
              <div aria-hidden className="pointer-events-none absolute inset-x-6 top-0 z-[1] flex justify-between">
                {Array.from({ length: 14 }, (_, i) => <i key={i} className="block h-[20px] w-[7px] rounded-full border-2 border-[#8d939a] shadow-[inset_1px_0_0_#fff9,1px_1px_1px_#0004] [border-bottom-color:transparent] max-[640px]:[&:nth-child(even)]:hidden" />)}
              </div>
              <div className="relative overflow-hidden rounded-[3px] bg-[#fffefb] [background:var(--grain),linear-gradient(180deg,#fffefb,#fbf8f0)] [background-size:240px_240px,auto]">
                <div aria-hidden className="pointer-events-none absolute inset-x-6 top-2 flex justify-between">
                  {Array.from({ length: 14 }, (_, i) => <i key={i} className="block size-[7px] rounded-full bg-[#00000033] shadow-[inset_0_1px_1px_#0005] max-[640px]:[&:nth-child(even)]:hidden" />)}
                </div>
                <svg ref={board} viewBox={`0 0 ${pad.w} ${pad.h}`} role="img" aria-label={w.f('Drawing paper, {n} lines', { n: pad.strokes.length })}
                  onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}
                  className="block h-auto w-full cursor-crosshair touch-none select-none" style={{ aspectRatio: `${pad.w} / ${pad.h}` }}>
                  {pad.strokes.map((s, i) => <path key={i} d={strokePath(s.p)} fill="none" stroke={INKS[s.c]} strokeWidth={s.s} strokeLinecap="round" strokeLinejoin="round" />)}
                  {live && live.length > 0 && (
                    <path d={strokePath(live.flatMap(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]))} fill="none" stroke={INKS[ink]} strokeWidth={size} strokeLinecap="round" strokeLinejoin="round" />
                  )}
                </svg>
                {!pad.strokes.length && !live && (
                  <p aria-hidden className="pointer-events-none absolute inset-0 m-0 grid place-items-center font-hand text-[22px] font-bold text-[#b9b09c]">{w.tr('Draw here')}</p>
                )}
              </div>
            </div>

            {/* the tray beside the pad: inks, widths, and what to do with the page */}
            <div className="grid content-start gap-5">
              <label className="grid gap-1.5 text-[15px] font-semibold text-ink">{w.tr('Title')}
                <input value={pad.title} maxLength={TITLE_MAX} onChange={e => { setPad(p => ({ ...p, title: e.target.value })); setDirty(true); }} placeholder={w.tr('Our new house, a cat…')} className={cx(FIELD, 'font-normal')} />
              </label>
              <fieldset className="m-0 grid gap-2 border-0 p-0">
                <legend className="mb-2 p-0 text-[15px] font-semibold text-ink">{w.tr('Ink')}</legend>
                <div role="radiogroup" aria-label={w.tr('Ink')} className="flex flex-wrap gap-3">
                  {INK_NAMES.map(k => (
                    <button key={k} type="button" role="radio" aria-checked={ink === k} aria-label={w.tr(INK_NAME[k])} title={w.tr(INK_NAME[k])} onClick={() => setInk(k)}
                      className={cx('relative grid size-12 cursor-pointer place-items-center rounded-full border-0 bg-[radial-gradient(circle_at_35%_30%,#fff,#e6e2d8_60%,#bdb6a6)] shadow-[0_1px_2px_#0004,inset_0_-2px_3px_#0002] transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c4a78]',
                        ink === k && '-translate-y-0.5 ring-[3px] ring-acc ring-offset-2 ring-offset-transparent')}>
                      <span className="block size-8 rounded-full shadow-[inset_0_2px_4px_#0006]" style={{ background: `radial-gradient(circle at 40% 35%, color-mix(in srgb, ${INKS[k]} 70%, #fff), ${INKS[k]} 60%)` }} />
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset className="m-0 grid gap-2 border-0 p-0">
                <legend className="mb-2 p-0 text-[15px] font-semibold text-ink">{w.tr('Line')}</legend>
                <div role="radiogroup" aria-label={w.tr('Line')} className="flex flex-wrap gap-2">
                  {SIZES.map(x => (
                    <button key={x.s} type="button" role="radio" aria-checked={size === x.s} onClick={() => setSize(x.s)}
                      className={cx('flex min-h-12 cursor-pointer items-center gap-2 rounded-full border-0 bg-[linear-gradient(180deg,#fffdf6,#f3ead3)] px-3.5 text-[15px] font-medium text-[#2a2418] shadow-[0_1px_0_#fff_inset,0_1px_2px_#0000002e] ring-1 ring-[#d4c7a3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc',
                        size === x.s && 'bg-[linear-gradient(180deg,#eef3f7,#e1eaf1)] font-semibold shadow-[inset_0_1px_2px_#0000001f] ring-[3px] ring-acc')}>
                      <span aria-hidden className="block rounded-full" style={{ width: x.s + 4, height: x.s + 4, background: INKS[ink] }} />{w.tr(x.name)}
                    </button>
                  ))}
                </div>
              </fieldset>
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" className="min-h-11" disabled={!history.length} onClick={undo}><Undo2 size={16} aria-hidden />{w.tr('Undo line')}</Button>
                <Button variant="ghost" className="min-h-11" disabled={!pad.strokes.length} onClick={() => change([])}><Eraser size={16} aria-hidden />{w.tr('Clear')}</Button>
              </div>
              {full > 0.7 && (
                <p className="m-0 text-[14px] text-mute">{full >= 1 ? w.tr('This page is full. Undo a few lines to save it.') : w.tr('This page is nearly full.')}</p>
              )}
              <div className="grid gap-2">
                <Button variant="primary" className="min-h-12 text-[16px]" onClick={save}>{w.tr(pad.id ? 'Save changes' : 'Save drawing')}</Button>
                <Button variant="ghost" className="min-h-11" onClick={fresh}><FilePlus2 size={16} aria-hidden />{w.tr('New page')}</Button>
              </div>
              <p role="status" className={cx('m-0 min-h-[1.4em] text-[15px] font-semibold', say?.bad ? 'text-[#b3261e] dark:text-[#ff9b8f]' : 'text-ink')}>{say?.text}</p>
              {guard.confirm}
            </div>
          </div>

          <section aria-labelledby="draw-saved-h" className="mt-10">
            <h2 id="draw-saved-h" className="m-0 mb-4 font-serif text-[1.25rem] font-semibold text-ink">{w.tr('Your drawings')}</h2>
            {list.length ? (
              <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,180px),1fr))] gap-5 p-0">
                <AnimatePresence initial={false}>
                  {list.map((d, i) => (
                    <motion.li key={d.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} className="grid gap-2">
                      <button type="button" onClick={() => open(d)} aria-label={w.f('Open “{name}”', { name: d.title || w.tr('A drawing') })}
                        style={{ rotate: `${[-1.2, 0.8, -0.4, 1.4][i % 4]}deg` }}
                        className={cx('group grid cursor-pointer gap-1.5 rounded-[3px] border-0 p-2 pb-2.5 text-left [background:var(--grain),linear-gradient(180deg,#fffefb,#f8f4ea)] [background-size:240px_240px,auto] shadow-[0_1px_1px_#0003,0_8px_14px_-10px_#0008] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc',
                          pad.id === d.id && 'ring-2 ring-acc')}>
                        <DrawingSvg d={d} className="block aspect-[360/440] w-full bg-[#fffefb]" />
                        <span className="truncate px-1 font-hand text-[17px] font-bold text-[#1f2b4d]">{d.title || w.tr('A drawing')}</span>
                      </button>
                      <Button variant="ghost" className="min-h-11 justify-self-center" onClick={() => del(d)} aria-label={w.f('Remove “{name}”', { name: d.title || w.tr('A drawing') })}><Trash2 size={15} aria-hidden />{w.tr('Remove')}</Button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            ) : (
              <p className="m-0 text-[16px] text-mute">{w.tr('Nothing saved yet. Your drawings will hang here, and on your Notes board.')}</p>
            )}
          </section>
        </div>
      )}
    </ToolShell>
  );
}
