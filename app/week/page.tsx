import type { Metadata } from 'next';
import { WeekDiary } from '@/components/WeekDiary';

export const metadata: Metadata = { title: 'Week · MyPaperDay' };

export default function Page() {
  return <WeekDiary />;
}
