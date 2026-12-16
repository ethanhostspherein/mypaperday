import type { Metadata } from 'next';
import { Pinboard } from '@/components/Pinboard';

export const metadata: Metadata = { title: 'Notes · MyPaperDay' };

export default function Page() {
  return <Pinboard />;
}
