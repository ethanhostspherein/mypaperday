import type { Metadata } from 'next';
import { CalendarView } from '@/components/CalendarView';

export const metadata: Metadata = { title: 'Month · MyPaperDay' };

export default function Page() {
  return <CalendarView />;
}
