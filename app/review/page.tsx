import type { Metadata } from 'next';
import { Suspense } from 'react';
import { WeeklyReview } from '@/components/WeeklyReview';

export const metadata: Metadata = { title: 'Weekly review · MyPaperDay' };

// the week comes from ?w=, read on the client (useSearchParams needs a Suspense boundary)
export default function Page() {
  return <Suspense><WeeklyReview /></Suspense>;
}
