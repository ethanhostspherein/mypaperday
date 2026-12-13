import { PREFS_BOOT } from '@/lib/prefs';
import type { Metadata, Viewport } from 'next';
import { Caveat, Inter } from 'next/font/google';
import './globals.css';
import { PlannerProvider } from '@/components/PlannerProvider';
import { Header } from '@/components/Header';
import { NoteDialog } from '@/components/NoteDialog';
import { MotionRoot } from '@/components/MotionRoot';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const caveat = Caveat({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-caveat' });

export const metadata: Metadata = {
  title: 'MyPaperDay – Daily Planner & Calendar',
  description: 'Your day, pinned on paper. A tear-off calendar, weekly diary, cork pinboard, focus timer and a morning briefing with weather and news. Free, no sign-up.',
  icons: { icon: '/icons/192', apple: '/icons/180' },
  appleWebApp: { capable: true, title: 'MyPaperDay', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  themeColor: '#e8553d',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${caveat.variable}`}>
      <head>
        {/* a saved Light/Dark choice applies before first paint */}
        <script dangerouslySetInnerHTML={{ __html: PREFS_BOOT }} />
      </head>
      <body>
        <MotionRoot>
          <PlannerProvider>
            <Header />
            {/* width and padding come from base.css (the week widens it); paper gets the whole page */}
            <main className="print:m-0 print:max-w-none print:p-0">{children}</main>
            <NoteDialog />
          </PlannerProvider>
        </MotionRoot>
      </body>
    </html>
  );
}
