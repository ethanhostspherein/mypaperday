import type { Metadata } from 'next';
import { MealsView } from '@/components/MealPage';

export const metadata: Metadata = { title: 'Meals · MyPaperDay' };

export default function Page() {
  return <MealsView />;
}
