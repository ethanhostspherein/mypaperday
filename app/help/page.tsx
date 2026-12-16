import type { Metadata } from 'next';
import { HelpBook } from './HelpBook';

export const metadata: Metadata = {
  title: 'Help · MyPaperDay',
  description: 'How to use MyPaperDay, in plain words: Today, habits, money, meals, trips, notes, week, month, journal and the timer.',
};

/* The help booklet. The words live in HelpBook.tsx (English and Hindi, and the search box);
 * the contact address comes from the server, like the privacy page. */
export default function Page() {
  return <HelpBook contact={process.env.CONTACT_EMAIL || ''} />;
}
