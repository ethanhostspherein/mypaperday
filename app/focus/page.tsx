import type { Metadata } from 'next';
import { FocusView } from '@/components/FocusView';

export const metadata: Metadata = { title: 'Focus · MyPaperDay' };

export default function Page() {
  return <FocusView />;
}
