import type { Metadata } from 'next';
import { PeopleView } from '@/components/ToolsPeople';

export const metadata: Metadata = { title: 'People · MyPaperDay' };

export default function Page() {
  return <PeopleView />;
}
