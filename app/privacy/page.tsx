import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy · MyPaperDay',
  description: 'What MyPaperDay keeps, where it is kept, and how to delete it.',
};

const UPDATED = '15 December 2026';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="m-0 mb-2 text-[19px] font-semibold text-ink">{title}</h2>
      <div className="space-y-3 text-[16px] leading-relaxed text-ink">{children}</div>
    </section>
  );
}

/* A plain-language privacy policy for the website and the phone app. Keep it true to the code:
 * lib/server/db.ts (what the server stores), app/api/* (outside services), CoachCard (what the coach sends). */
export default function Page() {
  const contact = process.env.CONTACT_EMAIL;
  return (
    <main className="mx-auto w-[min(760px,100%)] px-5 py-10">
      <article className="card paper-grain rounded-2xl bg-paper p-7 shadow-pop ring-1 ring-line/60 max-[640px]:p-5">
        <h1 className="m-0 font-serif text-[30px] leading-tight text-ink">Privacy</h1>
        <p className="mt-1 mb-0 text-[14px] text-mute">Last updated {UPDATED}. This covers the MyPaperDay website and the MyPaperDay phone app.</p>

        <Section title="The short version">
          <ul className="m-0 list-disc space-y-1.5 pl-5">
            <li>You can use MyPaperDay without an account. Then everything stays on your device.</li>
            <li>If you sign in, we keep a copy of your planner on our server so it can sync between your devices.</li>
            <li>Health data (steps, sleep, workouts) is read only if you allow it, and only to show it in your planner and tick off your habits.</li>
            <li>We never sell your data, never show ads, and never use your health data for advertising.</li>
            <li>You can delete your account and everything synced to it at any time, from Settings.</li>
          </ul>
        </Section>

        <Section title="What stays on your device">
          <p className="m-0">Your notes, plans, habits, journal, medicines, water, sleep, moods, timers and settings are saved on the device you use. Without an account, nothing of this leaves it.</p>
          <p className="m-0">Money you note down (what you spent, your budget, bills and savings goals) is kept like the rest of your planner: it stays on your device unless you sign in, and it is never sent to the AI coach.</p>
        </Section>

        <Section title="If you make an account">
          <p className="m-0">We keep:</p>
          <ul className="m-0 list-disc space-y-1.5 pl-5">
            <li>your email address and name (and your picture, if you sign in with Google);</li>
            <li>your password and recovery code, only in a scrambled (hashed) form that cannot be turned back into the original;</li>
            <li>a copy of your planner, so your phone and computer show the same things;</li>
            <li>reminders you set, and the browser or phone address needed to send them;</li>
            <li>for each phone you sign in on, a scrambled sign-in key, so you stay signed in.</li>
          </ul>
          <p className="m-0">This is stored in a database at our hosting provider. We use it only to run MyPaperDay for you.</p>
          <p className="m-0">What you keep in Tools (your inbox, lists, projects, people, wishlist, memories and drawings) syncs with your account like the rest of your planner. The Vault and your photos never leave your phone.</p>
        </Section>

        <Section title="Health data on the phone app">
          <p className="m-0">On Android the app can read from Health Connect, and on iPhone from Apple Health, but only the kinds of data you allow: steps, sleep and workouts. You can change this at any time in the phone&rsquo;s health settings.</p>
          <ul className="m-0 list-disc space-y-1.5 pl-5">
            <li>We use it only to show your days in the planner and to tick off habits for you, such as &ldquo;walk 8,000 steps&rdquo;.</li>
            <li>It stays on your phone unless you sign in. If you sign in, it syncs with the rest of your planner so you can see it on your other devices.</li>
            <li>It is never sold, never shared with advertisers or data brokers, and never sent to the AI coach.</li>
          </ul>
        </Section>

        <Section title="Services we use">
          <ul className="m-0 list-disc space-y-1.5 pl-5">
            <li><b>Google</b>, only if you choose to sign in with Google or connect Google Calendar.</li>
            <li><b>Open-Meteo</b> for the weather, using only the town you picked.</li>
            <li><b>Wikipedia and news feeds</b> for &ldquo;On this day&rdquo; and the morning paper. Nothing about you is sent.</li>
            <li><b>Anthropic</b>, only when you ask the coach a question: your question, plus last week&rsquo;s notes, check-ins, one-line journal entries and upcoming countdowns, are sent so it can answer. Health data from your phone is not included.</li>
          </ul>
        </Section>

        <Section title="Deleting your data">
          <p className="m-0">In Settings, under your account, choose <b>Delete account and synced data</b>. This erases your account and everything synced to it from our server straight away. What is on your device stays there until you clear it or remove the app.</p>
        </Section>

        <Section title="Children">
          <p className="m-0">MyPaperDay is not made for children under 13, and we do not knowingly keep their data.</p>
        </Section>

        <Section title="Questions">
          <p className="m-0">
            {contact
              ? <>Write to <a className="text-acc-strong underline" href={`mailto:${contact}`}>{contact}</a>. If this policy changes, we will update the date at the top.</>
              : <>Contact us through mypaperday.com. If this policy changes, we will update the date at the top.</>}
          </p>
        </Section>

        <p className="mt-10 mb-0"><Link href="/today" className="text-acc-strong underline">Back to MyPaperDay</Link></p>
      </article>
    </main>
  );
}
