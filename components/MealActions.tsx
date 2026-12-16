'use client';

import { usePlanner } from './PlannerProvider';
import { useMealWords } from './MealWords';
import { celebrate } from '@/lib/celebrate';
import { copyLastWeek, makeGroceryList } from '@/lib/meals';

/** "Make grocery list" and "Copy last week" for the week starting `monday`, with their toasts (Undo on each) */
export function useWeekActions(monday: string) {
  const w = useMealWords();
  const { showToast } = usePlanner();
  const undoLabel = w.tr('Undo');
  const groceries = (at?: Element | null) => {
    const r = makeGroceryList(monday);
    if (!r.needed) { showToast(w.tr('Plan some meals for this week first, then make the list.')); return; }
    if (!r.added && !r.again) { showToast(w.tr('Everything for this week is already on the list.')); return; }
    const n = r.added + r.again;
    showToast(n === 1 ? w.tr('Added 1 thing to the grocery list') : w.f('Added {n} things to the grocery list', { n }), { label: undoLabel, run: r.undo });
    celebrate('confetti', { at });
  };
  const copy = () => {
    const r = copyLastWeek(monday);
    if (!r.copied) { showToast(w.tr('Nothing was planned last week, so there is nothing to copy.')); return; }
    showToast(r.copied === 1 ? w.tr('Copied 1 day from last week') : w.f('Copied {n} days from last week', { n: r.copied }), { label: undoLabel, run: r.undo });
  };
  return { groceries, copy };
}
