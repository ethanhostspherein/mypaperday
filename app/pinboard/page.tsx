import type { Metadata } from 'next';
import { Pinboard } from '@/components/Pinboard';

export const metadata: Metadata = { title: 'Pinboard · MyPaperDay' };

export default function Page() {
  return <Pinboard />;
}
