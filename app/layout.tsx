import { PREFS_BOOT } from '@/lib/prefs';
import type { Metadata, Viewport } from 'next';
import { Figtree, Fraunces, Kalam, Noto_Sans_Devanagari } from 'next/font/google';
import './globals.css';
import { PlannerProvider } from '@/components/PlannerProvider';
import { Header } from '@/components/Header';
import { NoteDialog } from '@/components/NoteDialog';
import { MotionRoot } from '@/components/MotionRoot';
import { AccountBoot } from '@/components/AccountBoot';
import { AmbientHost } from '@/components/AmbientHost';
import { MedsHost } from '@/components/MedsHost';

const figtree = Figtree({ subsets: ['latin'], variable: '--font-figtree' });
const fraunces = Fraunces({ subsets: ['latin'], weight: ['500', '700'], variable: '--font-fraunces' });
// Hindi text in the plain font (Kalam already covers handwriting in Devanagari)
const deva = Noto_Sans_Devanagari({ subsets: ['devanagari'], weight: ['400', '600', '700'], variable: '--font-deva' });
const kalam = Kalam({ subsets: ['latin', 'devanagari'], weight: ['400', '700'], variable: '--font-kalam' });

export const metadata: Metadata = {
  title: 'MyPaperDay – Daily Planner & Calendar',
  description: 'Your day, kept on paper. A photo desk calendar, week diary, notes desk, hourglass focus timer and a Today page with check-in, routines, weather and news. Free, no sign-up.',
  icons: { icon: '/icons/192', apple: '/icons/180' },
  appleWebApp: { capable: true, title: 'MyPaperDay', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  themeColor: '#1f5a63',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${figtree.variable} ${fraunces.variable} ${kalam.variable} ${deva.variable}`}>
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
            <AccountBoot />
            <AmbientHost />
            <MedsHost />
          </PlannerProvider>
        </MotionRoot>
      </body>
    </html>
  );
}
