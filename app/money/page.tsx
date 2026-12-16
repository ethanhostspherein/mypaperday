import type { Metadata } from 'next';
import { Suspense } from 'react';
import { MoneyView } from '@/components/MoneyPage';

export const metadata: Metadata = { title: 'Money · MyPaperDay' };

// the part shown (Spending, Bills, Savings) comes from ?tab=, read on the client (useSearchParams needs a Suspense boundary)
export default function Page() {
  return <Suspense><MoneyView /></Suspense>;
}
