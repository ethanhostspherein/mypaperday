import type { Metadata } from 'next';
import { DrawView } from '@/components/ToolsDraw';

export const metadata: Metadata = { title: 'Draw · MyPaperDay' };

export default function Page() {
  return <DrawView />;
}
