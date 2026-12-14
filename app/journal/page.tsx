import type { Metadata } from 'next';
import { JournalView } from '@/components/JournalView';

export const metadata: Metadata = { title: 'Journal · MyPaperDay' };

export default function Page() {
  return <JournalView />;
}
