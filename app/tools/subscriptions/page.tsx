import type { Metadata } from 'next';
import { SubscriptionsView } from '@/components/ToolsSubscriptions';

export const metadata: Metadata = { title: 'Subscriptions · MyPaperDay' };

export default function Page() {
  return <SubscriptionsView />;
}
