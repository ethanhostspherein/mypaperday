import { Suspense } from 'react';
import { PrintMonth } from '@/components/PrintMonth';

export const metadata = { title: 'Print month · MyPaperDay' };

export default function PrintPage() {
  return <Suspense><PrintMonth /></Suspense>;
}
