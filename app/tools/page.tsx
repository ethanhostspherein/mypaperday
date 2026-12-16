import type { Metadata } from 'next';
import { ToolsHub } from '@/components/ToolsHub';

export const metadata: Metadata = { title: 'Tools · MyPaperDay' };

export default function Page() {
  return <ToolsHub />;
}
