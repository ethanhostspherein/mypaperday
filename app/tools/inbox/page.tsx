import type { Metadata } from 'next';
import { InboxView } from '@/components/ToolsInbox';

export const metadata: Metadata = { title: 'Inbox · MyPaperDay' };

export default function Page() {
  return <InboxView />;
}
