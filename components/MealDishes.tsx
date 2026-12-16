'use client';

import { useEffect, useRef, useState } from 'react';
import { ChefHat, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, Card, CardHeader } from './ui';
import { usePlanner } from './PlannerProvider';
import { FOCUS, PAPER_INPUT, PEN, PaperButton, RecipeCard } from './MealArt';
import { useDiscard } from './MoneyArt';
import { useMealWords } from './MealWords';
import { INDIAN_FOODS } from '@/lib/indianFoods';
import { deleteDish, saveDish, useMealPlan, type Dish } from '@/lib/meals';

/*
 * Your own dishes, on recipe index cards: a name and what goes in it (and a tag or two, if you
 * like). Planning one puts its ingredients on the grocery list.
 */

const TURNS = [-1.2, 0.8, -0.5, 1.1, -0.9, 0.4];
/** one ingredient per line, or with commas */
const splitList = (s: string) => s.split(/[\n,]+/).map(x => x.trim()).filter(Boolean);

function DishEditor({ dish, onDone }: { dish?: Dish; onDone: (saved?: Dish) => void }) {
  const w = useMealWords();
  const { showToast } = usePlanner();
  const [name, setName] = useState(dish?.name ?? '');
  const [ings, setIngs] = useState((dish?.ingredients ?? []).join('\n'));
  const [tags, setTags] = useState((dish?.tags ?? []).join(', '));
  const [err, setErr] = useState('');
  const nameRef = useRef<HTMLInputElement>(null);
  const guard = useDiscard(name.trim() !== (dish?.name ?? '') || ings.trim() !== (dish?.ingredients ?? []).join('\n') || tags.trim() !== (dish?.tags ?? []).join(', '));
  useEffect(() => { nameRef.current?.focus(); }, []);
  // a dish named like a built-in one can start from its usual ingredients
  const known = !ings.trim() ? INDIAN_FOODS.find(f => f.name.toLowerCase() === name.trim().toLowerCase() || f.hi === name.trim()) : undefined;

  const save = () => {
    if (!name.trim()) { setErr(w.tr('Give the dish a name')); nameRef.current?.focus(); return; }
    const saved = saveDish({ id: dish?.id, name, ingredients: splitList(ings), tags: splitList(tags) });
    onDone(saved);
  };
  const remove = () => {
    if (!dish) return;
    const undo = deleteDish(dish.id);
    if (undo) showToast(w.f('Removed “{name}”', { name: dish.name }), { label: w.tr('Undo'), run: undo });
    onDone();
  };
  const id = dish?.id ?? 'new';
  return (
    <RecipeCard label={dish ? w.f('Change {name}', { name: dish.name }) : w.tr('New dish')}>
      <div className="grid gap-2.5" onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); guard.ask(() => onDone()); } }}>
        <label className="grid gap-1 text-[14px] font-semibold text-[#4a4436]">{w.tr('Dish name')}
          <input ref={nameRef} value={name} onChange={e => { setName(e.target.value); setErr(''); }} placeholder={w.tr('Mom’s sambar, Sunday rajma…')}
            className={PAPER_INPUT} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); save(); } }}
            aria-invalid={!!err} aria-describedby={err ? `dish-err-${id}` : undefined} />
        </label>
        <label className="grid gap-1 text-[14px] font-semibold text-[#4a4436]">{w.tr('What goes in it (one on each line)')}
          <textarea value={ings} onChange={e => setIngs(e.target.value)} rows={5} placeholder={w.tr('Toor dal\nTomato\nTamarind')}
            className={`${PAPER_INPUT} min-h-[120px] py-2 leading-snug`} />
        </label>
        {known && (
          <div>
            <PaperButton onClick={() => setIngs(known.ingredients.join('\n'))}>{w.f('Use the usual for {name}', { name: w.lang === 'hi' ? known.hi : known.name })}</PaperButton>
          </div>
        )}
        <label className="grid gap-1 text-[14px] font-semibold text-[#4a4436]">{w.tr('Tags (optional)')}
          <input value={tags} onChange={e => setTags(e.target.value)} placeholder={w.tr('quick, tiffin, Jain')} className={PAPER_INPUT} />
        </label>
        {err && <p id={`dish-err-${id}`} role="alert" className="m-0 text-[14px] font-semibold text-[#b3261e]">{err}</p>}
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" className="min-h-11" onClick={save}>{w.tr('Save')}</Button>
          <PaperButton onClick={() => onDone()}>{w.tr('Cancel')}</PaperButton>
          {dish && <PaperButton tone="red" onClick={remove}><Trash2 size={15} aria-hidden />{w.tr('Remove')}</PaperButton>}
        </div>
        {guard.confirm}
      </div>
    </RecipeCard>
  );
}

function DishView({ d, turn, onEdit }: { d: Dish; turn: number; onEdit: () => void }) {
  const w = useMealWords();
  return (
    <RecipeCard turn={turn} label={d.name}>
      <div className="flex min-h-[38px] items-start gap-2">
        <h3 className="m-0 min-w-0 flex-1 font-hand text-[22px] leading-[1.25] font-bold [overflow-wrap:anywhere]" style={{ color: PEN }}>{d.name}</h3>
        <button type="button" onClick={onEdit} aria-label={w.f('Change {name}', { name: d.name })}
          className={`-mt-1 -mr-2 grid size-11 flex-none cursor-pointer place-items-center rounded-full text-[#6b5f48] hover:bg-[#1f2b4d12] hover:text-[#1f2b4d] ${FOCUS}`}>
          <Pencil size={16} aria-hidden />
        </button>
      </div>
      {!!d.tags?.length && (
        <p className="m-0 mt-1 flex flex-wrap gap-1.5">
          {d.tags.map(t => <span key={t} className="rounded-full bg-[#f3e6c4] px-2 text-[14px] font-semibold text-[#5d4a1f] ring-1 ring-[#d9c48f]">{t}</span>)}
        </p>
      )}
      {d.ingredients.length ? (
        <ul className="m-0 mt-1.5 list-none p-0 font-hand text-[17px] leading-[28px] text-[#2a2418]">
          {d.ingredients.map(i => <li key={i} className="before:mr-1.5 before:text-[#d9534f] before:content-['•']">{i}</li>)}
        </ul>
      ) : (
        <p className="m-0 mt-1.5 text-[15px] leading-[28px] text-[#6b6150]">{w.tr('No ingredients written yet.')}</p>
      )}
    </RecipeCard>
  );
}

export function DishesCard() {
  const w = useMealWords();
  const plan = useMealPlan();
  const dishes = Array.isArray(plan.dishes) ? plan.dishes : [];
  const [editing, setEditing] = useState<string | null>(null);
  const newBtn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLUListElement>(null);
  // where the keyboard goes once the editor closes: the card that was changed, or "New dish"
  const back = useRef<string | null>(null);
  const done = (saved?: Dish, from?: string) => { back.current = saved?.id ?? from ?? ''; setEditing(null); };
  useEffect(() => {
    if (editing !== null || back.current === null) return;
    const id = back.current;
    back.current = null;
    const el = id ? box.current?.querySelector<HTMLElement>(`[data-dish="${id}"] button`) : null;
    (el ?? newBtn.current)?.focus();
  }, [editing, dishes.length]);
  return (
    <Card aria-labelledby="dishes-h">
      <CardHeader id="dishes-h" title={w.tr('Your dishes')} icon={ChefHat} meta={dishes.length || undefined}>
        {editing !== 'new' && !!dishes.length && (
          <Button ref={newBtn} variant="ghost" className="min-h-11" onClick={() => setEditing('new')}><Plus size={16} aria-hidden />{w.tr('New dish')}</Button>
        )}
      </CardHeader>
      {!dishes.length && editing !== 'new' && (
        <div className="grid justify-items-start gap-3">
          <p className="m-0 max-w-[52ch] text-[16px] text-mute">{w.tr('Write down the dishes your home makes, and what goes in them. When you plan one, its ingredients go on the grocery list.')}</p>
          <Button ref={newBtn} variant="primary" className="min-h-11" onClick={() => setEditing('new')}><Plus size={16} aria-hidden />{w.tr('Add a dish')}</Button>
        </div>
      )}
      <ul ref={box} className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-5 p-0">
        {editing === 'new' && <li><DishEditor onDone={s => done(s)} /></li>}
        {dishes.map((d, i) => (
          <li key={d.id} data-dish={d.id}>
            {editing === d.id
              ? <DishEditor dish={d} onDone={s => done(s, s ? undefined : d.id)} />
              : <DishView d={d} turn={TURNS[i % TURNS.length]} onEdit={() => setEditing(d.id)} />}
          </li>
        ))}
      </ul>
    </Card>
  );
}
