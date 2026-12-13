import type { Metadata } from 'next';
import { BriefingView } from '@/components/BriefingView';

export const metadata: Metadata = { title: 'Briefing · MyPaperDay' };

export default function Page() {
  return <BriefingView />;
}
