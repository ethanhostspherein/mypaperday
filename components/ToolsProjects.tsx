'use client';

import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Archive, ArchiveRestore, Pencil, Plus } from 'lucide-react';
import { Button, Check, cx } from './ui';
import { usePlanner, type Color } from './PlannerProvider';
import { useDiscard } from './MoneyArt';
import { DeskObject, EmptyState, FIELD, FOLDER, ProjectFolder, ToolShell } from './ToolsArt';
import { useToolsWords } from './ToolsWords';
import {
  addProject, PROJECT_COLORS, PROJECT_NAME_MAX, projectNameProblem, PROJECTS, projectsFrom, renameProject, renameProjectNotes, setProject,
  type NoteLike, type Project, type ProjectColor,
} from '@/lib/tools';

/*
 * Projects (/tools/projects): a coloured card folder for each project. Its milestones are the planner's
 * own notes that carry the project's name (so Week and Month show them too); ticking one here ticks the
 * real note, and progress is done ÷ total of those notes. Renaming a project renames it on its notes.
 * Only the name, colour and archived flag are kept in mypaperday.projects.v1.
 */

const COLOR_NAME: Record<ProjectColor, string> = { gold: 'Gold', green: 'Green', coral: 'Coral', teal: 'Teal', purple: 'Purple' };
/** the sticky-note colour a new milestone gets, nearest the folder's */
const NOTE_COLOR: Record<ProjectColor, Color> = { gold: 'yellow', green: 'green', coral: 'orange', teal: 'blue', purple: 'pink' };

export function ProjectsView() {
  const w = useToolsWords();
  const { ready, notes } = usePlanner();
  const saved = PROJECTS.use();
  const all = useMemo(() => projectsFrom(saved, notes as unknown as NoteLike[]), [saved, notes]);
  const active = all.filter(p => !p.archived);
  const archived = all.filter(p => p.archived);
  const [adding, setAdding] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <ToolShell title="Projects" tip="projects" count={ready && active.length ? active.length : undefined}
      actions={ready && all.length > 0 && !adding ? <Button ref={opener} variant="primary" className="min-h-11" onClick={() => setAdding(true)}><Plus size={18} aria-hidden />{w.tr('New project')}</Button> : undefined}>
      {!ready ? <div className="min-h-[50vh]" /> : (
        <>
          {(adding || !all.length) && (all.length ? (
            <NewProject onDone={() => { setAdding(false); requestAnimationFrame(() => opener.current?.focus()); }} />
          ) : (
            <EmptyState art={<DeskObject kind="projects" />} title={w.tr('No projects yet')} body={w.tr('A project is a folder for one bigger thing: a wedding, a move, a course. Its steps are your notes.')}>
              <NewProject first />
            </EmptyState>
          ))}
          {active.length > 0 && (
            <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] items-start gap-x-6 gap-y-8 p-0">
              <AnimatePresence initial={false}>
                {active.map(p => (
                  <motion.li key={p.key} layout initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12, transition: { duration: 0.16 } }}>
                    <FolderCard project={p} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
          {all.length > 0 && !active.length && <p className="m-0 text-[16px] text-mute">{w.tr('Every project is archived. Start a new one, or bring one back below.')}</p>}
          {archived.length > 0 && (
            <section aria-labelledby="proj-arch-h" className="mt-10">
              <h2 id="proj-arch-h" className="m-0 mb-3 font-serif text-[1.25rem] font-semibold text-ink">{w.tr('Archived')}</h2>
              <ul className="m-0 grid list-none gap-2 p-0">
                {archived.map(p => (
                  <li key={p.key} className="flex flex-wrap items-center gap-3 rounded-[8px] bg-soft/60 px-3 py-2 ring-1 ring-line/70">
                    <i aria-hidden className="size-3.5 flex-none rounded-[3px]" style={{ background: FOLDER[p.color].dot }} />
                    <span className="min-w-0 flex-1 text-[16px] font-semibold text-ink">{p.name}</span>
                    <span className="text-[14px] text-mute tabular-nums">{w.f('{done} of {total} done', { done: p.done, total: p.total })}</span>
                    <Button variant="ghost" className="min-h-11" onClick={() => PROJECTS.set(s => setProject(s, p.name, { archived: false }, Date.now()))}>
                      <ArchiveRestore size={16} aria-hidden />{w.tr('Bring back')}
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </ToolShell>
  );
}

function ColorPick({ value, onChange, label }: { value: ProjectColor; onChange: (c: ProjectColor) => void; label: string }) {
  const w = useToolsWords();
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = PROJECT_COLORS.indexOf(value);
    const to = PROJECT_COLORS[(i + step + PROJECT_COLORS.length) % PROJECT_COLORS.length];
    onChange(to);
    (e.currentTarget.querySelector(`[data-c="${to}"]`) as HTMLElement | null)?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKey} className="flex flex-wrap gap-2">
      {PROJECT_COLORS.map(c => (
        <button key={c} type="button" role="radio" data-c={c} aria-checked={value === c} tabIndex={value === c ? 0 : -1} aria-label={w.tr(COLOR_NAME[c])} title={w.tr(COLOR_NAME[c])}
          onClick={() => onChange(c)}
          style={{ background: `linear-gradient(180deg, ${FOLDER[c].card}, ${FOLDER[c].tab})` }}
          className={cx('relative size-11 cursor-pointer rounded-[8px] shadow-[inset_0_1px_0_#fff8,0_1px_2px_#0003] ring-1 ring-[#0000002e] transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c4a78]',
            value === c && 'ring-[3px] ring-[#2c4a78]')}>
          {value === c && <svg aria-hidden viewBox="0 0 24 24" className="absolute inset-0 m-auto size-5" fill="none" stroke={FOLDER[c].ink} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
        </button>
      ))}
    </div>
  );
}

function NewProject({ first, onDone }: { first?: boolean; onDone?: () => void }) {
  const w = useToolsWords();
  const { notes } = usePlanner();
  const [name, setName] = useState('');
  const [color, setColor] = useState<ProjectColor>('gold');
  const [err, setErr] = useState('');
  const guard = useDiscard(!first && !!name.trim());
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const bad = projectNameProblem(PROJECTS.get(), notes as unknown as NoteLike[], name);
    if (bad === 'blank') { setErr(w.tr('Give the project a name, like Wedding.')); return; }
    if (bad === 'taken') { setErr(w.tr('There is already a project with that name.')); return; }
    PROJECTS.set(s => addProject(s, name, color, Date.now()));
    setName('');
    onDone?.();
  };
  return (
    <form onSubmit={save} noValidate onKeyDown={e => { if (e.key === 'Escape' && onDone) { e.stopPropagation(); guard.ask(onDone); } }}
      className={cx('mb-8 grid gap-3 text-left', first ? 'mx-auto w-full max-w-[26rem]' : 'max-w-[40rem]')}>
      <label className="grid gap-1.5 text-[15px] font-semibold text-ink">{w.tr('Project name')}
        <input autoFocus={!first} value={name} maxLength={PROJECT_NAME_MAX} onChange={e => { setName(e.target.value); setErr(''); }}
          placeholder={w.tr('Wedding, New house, Exams…')} aria-invalid={!!err || undefined} aria-describedby="proj-new-err" className={cx(FIELD, 'font-normal')} />
      </label>
      <div className="grid gap-1.5"><span className="text-[15px] font-semibold text-ink">{w.tr('Folder colour')}</span><ColorPick value={color} onChange={setColor} label={w.tr('Folder colour')} /></div>
      <p id="proj-new-err" role="alert" className={cx('m-0 text-[15px] font-semibold text-[#b3261e] dark:text-[#ff9b8f]', !err && 'sr-only')}>{err}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" className="min-h-11 px-5 text-[16px]">{w.tr(first ? 'Start a project' : 'Add project')}</Button>
        {onDone && <Button type="button" variant="ghost" className="min-h-11" onClick={onDone}>{w.tr('Cancel')}</Button>}
      </div>
      {guard.confirm}
    </form>
  );
}

function FolderCard({ project: p }: { project: Project }) {
  const w = useToolsWords();
  const { notes, addNote, updateNote, showToast } = usePlanner();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(p.name);
  const [color, setColor] = useState<ProjectColor>(p.color);
  const [err, setErr] = useState('');
  const [step, setStep] = useState('');
  const c = FOLDER[p.color];

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const bad = projectNameProblem(PROJECTS.get(), notes as unknown as NoteLike[], name, p.name);
    if (bad === 'blank') { setErr(w.tr('Give the project a name, like Wedding.')); return; }
    if (bad === 'taken') { setErr(w.tr('There is already a project with that name.')); return; }
    const now = Date.now();
    if (color !== p.color) PROJECTS.set(s => setProject(s, p.name, { color }, now));
    if (name.trim() !== p.name) {
      // the name lives on the notes too: rewrite `project` on every one of them
      for (const patch of renameProjectNotes(notes as unknown as NoteLike[], p.name, name)) updateNote(patch.id, { project: patch.project });
      PROJECTS.set(s => renameProject(s, p.name, name));
    }
    setEditing(false);
  };
  const archive = () => {
    PROJECTS.set(s => setProject(s, p.name, { archived: true }, Date.now()));
    showToast(w.f('“{name}” archived', { name: p.name }), { label: w.tr('Undo'), run: () => PROJECTS.set(s => setProject(s, p.name, { archived: false }, Date.now())) });
  };
  const addStep = (e: React.FormEvent) => {
    e.preventDefault();
    const t = step.trim();
    if (!t) return;
    addNote({ text: t.slice(0, 200), date: '', time: '', color: NOTE_COLOR[p.color], project: p.name });
    setStep('');
  };

  return (
    <ProjectFolder color={p.color} tab={p.name} papers={Math.min(2, p.total)}>
      {editing ? (
        <form onSubmit={saveEdit} noValidate className="grid gap-3" onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setEditing(false); } }}>
          <label className="grid gap-1.5 text-[15px] font-semibold">{w.tr('Project name')}
            <input autoFocus value={name} maxLength={PROJECT_NAME_MAX} onChange={e => { setName(e.target.value); setErr(''); }} aria-invalid={!!err || undefined} className={cx(FIELD, 'font-normal')} />
          </label>
          {p.total > 0 && name.trim() && name.trim() !== p.name && <p className="m-0 text-[14px]">{w.count(p.total, 'Its 1 note will be renamed too.', 'Its {n} notes will be renamed too.')}</p>}
          <div className="grid gap-1.5"><span className="text-[15px] font-semibold">{w.tr('Folder colour')}</span><ColorPick value={color} onChange={setColor} label={w.tr('Folder colour')} /></div>
          <p role="alert" className={cx('m-0 text-[15px] font-semibold text-[#b3261e]', !err && 'sr-only')}>{err}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" className="min-h-11 px-5">{w.tr('Save')}</Button>
            <Button type="button" variant="ghost" className="min-h-11" onClick={() => setEditing(false)}>{w.tr('Cancel')}</Button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="m-0 font-hand text-[24px] leading-tight font-bold" style={{ color: c.ink }}>
                {p.total ? w.f('{done} of {total} done', { done: p.done, total: p.total }) : w.tr('No steps yet')}
              </p>
              {/* progress as a strip of tape filling along the folder */}
              <span aria-hidden className="mt-2 block h-[8px] w-full overflow-hidden rounded-full bg-[#0000001f] shadow-[inset_0_1px_2px_#0003]">
                <motion.span className="block h-full origin-left rounded-full" style={{ background: c.dot }} initial={false} animate={{ scaleX: p.frac }} transition={{ type: 'spring', bounce: 0, duration: 0.5 }} />
              </span>
            </div>
            <Button variant="icon-sm" className="flex-none" aria-label={w.f('Rename or recolour “{name}”', { name: p.name })} title={w.tr('Rename')} onClick={() => { setName(p.name); setColor(p.color); setEditing(true); }}><Pencil size={15} aria-hidden /></Button>
            <Button variant="icon-sm" className="flex-none" aria-label={w.f('Archive “{name}”', { name: p.name })} title={w.tr('Archive')} onClick={archive}><Archive size={15} aria-hidden /></Button>
          </div>
          {/* the milestones: the real notes, on a sheet clipped inside the folder */}
          <div className="mt-3 rounded-[3px] bg-[#fffdf8] px-3 py-2 text-[#2a2418] shadow-[0_1px_1px_#0000002e,0_3px_8px_-4px_#0000003a]">
            {p.notes.length > 0 && (
              <ul className="m-0 grid list-none p-0">
                {p.notes.map(n => (
                  <li key={n.id} className="flex min-h-11 items-center gap-2.5 border-b border-dashed border-[#e3dccb] py-1 last:border-0">
                    <Check done={n.done} onToggle={() => updateNote(n.id, { done: !n.done })} label={w.f(n.done ? 'Untick “{name}”' : 'Tick “{name}”', { name: n.text })} size={22} />
                    <span className={cx('min-w-0 flex-1 text-[16px] leading-snug break-words', n.done && 'text-[#8a8170] line-through')}>{n.text}</span>
                    {n.date && <span className="flex-none text-[13px] text-[#6b6150] tabular-nums">{w.shortDate(n.date)}</span>}
                  </li>
                ))}
              </ul>
            )}
            <form onSubmit={addStep} className="flex gap-2 py-1.5">
              <input value={step} onChange={e => setStep(e.target.value)} maxLength={200} aria-label={w.f('Add a step to “{name}”', { name: p.name })}
                placeholder={w.tr('Add a step…')} className={cx(FIELD, 'min-w-0 flex-1')} />
              <Button type="submit" variant="primary" className="min-h-11 flex-none"><Plus size={18} aria-hidden />{w.tr('Add')}</Button>
            </form>
          </div>
          {p.total > 0 && <p className="m-0 mt-2 text-[13px] opacity-80">{w.tr('Steps are notes: they also show in Week and Month when they have a date.')}</p>}
        </>
      )}
    </ProjectFolder>
  );
}
