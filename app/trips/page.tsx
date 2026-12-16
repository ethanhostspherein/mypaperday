import type { Metadata } from 'next';
import { Suspense } from 'react';
import { TripsView } from '@/components/TripPage';

export const metadata: Metadata = { title: 'Trips · MyPaperDay' };

// one trip opens from ?trip=, read on the client (useSearchParams needs a Suspense boundary)
export default function Page() {
  return <Suspense><TripsView /></Suspense>;
}
