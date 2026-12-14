import type { Metadata } from 'next';
import { Pinboard } from '@/components/Pinboard';

export const metadata: Metadata = { title: 'Desk · MyPaperDay' };

export default function Page() {
  return <Pinboard />;
}
