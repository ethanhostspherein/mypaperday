import type { Metadata } from 'next';
import { MemoriesView } from '@/components/ToolsMemories';

export const metadata: Metadata = { title: 'Memories · MyPaperDay' };

export default function Page() {
  return <MemoriesView />;
}
