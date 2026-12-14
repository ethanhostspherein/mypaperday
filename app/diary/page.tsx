import type { Metadata } from 'next';
import { WeekDiary } from '@/components/WeekDiary';

export const metadata: Metadata = { title: 'Diary · MyPaperDay' };

export default function Page() {
  return <WeekDiary />;
}
