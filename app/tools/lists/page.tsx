import type { Metadata } from 'next';
import { ListsView } from '@/components/ToolsLists';

export const metadata: Metadata = { title: 'Lists · MyPaperDay' };

export default function Page() {
  return <ListsView />;
}
