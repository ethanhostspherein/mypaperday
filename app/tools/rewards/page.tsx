import type { Metadata } from 'next';
import { RewardsView } from '@/components/ToolsRewards';

export const metadata: Metadata = { title: 'Rewards · MyPaperDay' };

export default function Page() {
  return <RewardsView />;
}
