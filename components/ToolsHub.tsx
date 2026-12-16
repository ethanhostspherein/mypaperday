'use client';

import Link from 'next/link';
import { cx } from './ui';
import { PageHeader } from './PageHeader';
import { usePlanner } from './PlannerProvider';
import { DeskObject, VaultTin, type ToolKind } from './ToolsArt';
import { useToolsWords } from './ToolsWords';
import { useKeepsakes } from './ToolsRewards';
import { formatRupees, useMoney } from '@/lib/money';
import { useJournal } from '@/lib/tracking';
import { usePages } from '@/lib/journal';
import {
  checklists, DRAWINGS, drawingList, INBOX, inboxItems, isSubscription, LISTS, MEMORIES, memoryList, monthlyTotal, onThisDay, PEOPLE,
  PROJECTS, projectsFrom, upcomingDates, WISHLIST, wishes, type NoteLike, type Upcoming,
} from '@/lib/tools';

/*
 * The Tools desk (/tools): every tool lying on a green felt desk blotter as the thing it is, an in-tray,
 * a notepad, folders, an address card and so on, each with a paper label saying what is waiting
 * ("3 to sort", "Asha’s birthday in 4 days"). The Vault is a locked tin: it lives only on the phone.
 */

export const TOOL_HREF: Record<ToolKind, string> = {
  inbox: '/tools/inbox', lists: '/tools/lists', projects: '/tools/projects', people: '/tools/people', wishlist: '/tools/wishlist',
  subscriptions: '/tools/subscriptions', rewards: '/tools/rewards', memories: '/tools/memories', draw: '/tools/draw',
};
export const TOOL_NAME: Record<ToolKind, string> = {
  inbox: 'Inbox', lists: 'Lists', projects: 'Projects', people: 'People', wishlist: 'Wishlist',
  subscriptions: 'Subscriptions', rewards: 'Rewards', memories: 'Memories', draw: 'Draw',
};
const GROUPS: { title: string; tools: ToolKind[] }[] = [
  { title: 'Sort and organise', tools: ['inbox', 'lists', 'projects', 'people'] },
  { title: 'Money', tools: ['wishlist', 'subscriptions'] },
  { title: 'Keepsakes', tools: ['rewards', 'memories', 'draw'] },
];

/** "Asha’s birthday in 4 days", "Ravi: Lunch tomorrow" */
export function useUpcomingLine() {
  const w = useToolsWords();
  return (u: Upcoming) => {
    const when = w.until(u.days);
    if (u.date.kind === 'birthday') return w.f('{name}’s birthday {when}', { name: u.person.name, when });
    if (u.date.kind === 'anniversary') return w.f('{name}’s anniversary {when}', { name: u.person.name, when });
    return w.f('{name}: {what} {when}', { name: u.person.name, what: u.date.label || w.tr(u.date.kind === 'yearly' ? 'Every year' : 'Plan'), when });
  };
}

/** the small live line on each object's label */
function useCounts(): Record<ToolKind, string> {
  const w = useToolsWords();
  const { notes, today } = usePlanner();
  const money = useMoney();
  const journal = useJournal();
  const pages = usePages();
  const upLine = useUpcomingLine();
  const inbox = inboxItems(INBOX.use()).length;
  const lists = checklists(LISTS.use());
  const left = lists.reduce((t, l) => t + l.items.filter(i => !i.done).length, 0);
  const projects = projectsFrom(PROJECTS.use(), notes as unknown as NoteLike[]).filter(p => !p.archived);
  const up = today ? upcomingDates(PEOPLE.use(), today)[0] : undefined;
  const wish = wishes(WISHLIST.use()).filter(x => !x.got).length;
  const subs = money.bills.filter(isSubscription);
  const earned = useKeepsakes().filter(k => k.earned).length;
  const memSaved = MEMORIES.use();
  const otd = today ? onThisDay(today, { journal, pages, memories: memSaved }).length : 0;
  const mems = memoryList(memSaved).length;
  const draws = drawingList(DRAWINGS.use()).length;
  return {
    inbox: inbox ? w.f('{n} to sort', { n: inbox }) : w.tr('All sorted'),
    lists: !lists.length ? w.tr('No lists yet') : left ? w.count(left, '1 thing to do', '{n} things to do') : w.count(lists.length, '1 list, all done', '{n} lists, all done'),
    projects: projects.length ? w.count(projects.length, '1 project', '{n} projects') : w.tr('No projects yet'),
    people: up ? upLine(up) : w.tr('Nothing coming up'),
    wishlist: wish ? w.count(wish, '1 wish', '{n} wishes') : w.tr('No wishes yet'),
    subscriptions: subs.length ? w.f('{amt} a month', { amt: formatRupees(monthlyTotal(subs)) }) : w.tr('None marked yet'),
    rewards: w.f('{n} of {total} stickers', { n: earned, total: 5 }),
    memories: otd ? w.f('{n} on this day', { n: otd }) : mems ? w.count(mems, '1 memory', '{n} memories') : w.tr('Empty scrapbook'),
    draw: draws ? w.count(draws, '1 drawing', '{n} drawings') : w.tr('A fresh pad'),
  };
}

export function ToolsHub() {
  const w = useToolsWords();
  const { ready } = usePlanner();
  return (
    <div className="mx-auto max-w-[1180px] px-5 py-6 max-[640px]:px-3 max-[640px]:py-4">
      <PageHeader title="Tools" tip="tools" sub={w.tr('Small tools for everyday life')} />
      {!ready ? <div className="min-h-[60vh]" /> : <Desk />}
    </div>
  );
}

function Desk() {
  const w = useToolsWords();
  const counts = useCounts();
  return (
    // a green felt desk blotter, stitched round its edge, with leather corners
    <div className="tools-desk relative rounded-[18px] p-7 pt-6 [background:radial-gradient(120%_90%_at_30%_10%,#3f6a55,#2c4d3e_60%,#243f33)] shadow-[inset_0_1px_0_#ffffff26,inset_0_0_0_1px_#0000004d,0_2px_3px_#0003,0_24px_40px_-24px_#000c] max-[640px]:rounded-[14px] max-[640px]:p-4 max-[640px]:pt-4">
      <i aria-hidden className="pointer-events-none absolute inset-2.5 rounded-[12px] border border-dashed border-[#ffffff2e] max-[640px]:inset-1.5" />
      <i aria-hidden className="pointer-events-none absolute inset-0 rounded-[18px] opacity-40 mix-blend-overlay [background:var(--grain)] [background-size:240px_240px] max-[640px]:rounded-[14px]" />
      <div className="relative grid gap-7 max-[640px]:gap-5">
        {GROUPS.map(g => (
          <section key={g.title} aria-labelledby={`tools-${g.tools[0]}-h`}>
            {/* the group's name on a strip of masking tape */}
            <h2 id={`tools-${g.tools[0]}-h`} className="m-0 mb-4 inline-block -rotate-1 px-3 py-0.5 font-hand text-[19px] leading-snug font-bold text-[#3b3122] [background:linear-gradient(180deg,#ffffff40,#fff0),#e9dcb5] shadow-[0_1px_1px_#0004] [clip-path:polygon(0_8%,2%_0,98%_4%,100%_0,99%_92%,100%_100%,1%_96%,0_100%)]">
              {w.tr(g.title)}
            </h2>
            <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,220px),1fr))] gap-5 p-0 max-[640px]:grid-cols-2 max-[640px]:gap-3">
              {g.tools.map((k, i) => (
                <li key={k}>
                  <Link href={TOOL_HREF[k]} className="group grid h-full justify-items-center rounded-[12px] px-2 pt-3 pb-2 no-underline outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6e7b4]">
                    <span className="transition-transform duration-200 ease-out group-hover:-translate-y-1 group-active:translate-y-0 motion-reduce:transition-none max-[640px]:scale-[.82]">
                      <DeskObject kind={k} />
                    </span>
                    {/* the paper label beside the object */}
                    <span style={{ rotate: `${i % 2 ? 1 : -1.2}deg` }}
                      className="mt-2 grid w-full max-w-[15rem] gap-0.5 rounded-[2px] px-3 py-2 text-center text-[#2a2418] [background:var(--grain),linear-gradient(180deg,#fffdf8,#f4ecda)] [background-size:240px_240px,auto] shadow-[0_1px_1px_#0004,0_6px_10px_-6px_#0008]">
                      <span className="text-[17px] leading-tight font-bold">{w.tr(TOOL_NAME[k])}</span>
                      <span className="text-[14px] leading-snug text-[#5d5440] tabular-nums">{counts[k]}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <section aria-labelledby="tools-vault-h" className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-dashed border-[#ffffff2e] pt-6 max-[640px]:pt-4">
          <span className="flex-none opacity-95"><VaultTin size={110} /></span>
          <div className={cx('min-w-0 flex-1 basis-[16rem]')}>
            <h2 id="tools-vault-h" className="m-0 flex items-center gap-2 font-serif text-[1.25rem] font-semibold text-[#f3efe2]">
              <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
              {w.tr('Vault')}
            </h2>
            <p className="m-0 mt-1 max-w-[36rem] text-[16px] leading-relaxed text-[#dfe8e1]">{w.tr('Your Vault lives only on your phone, locked with your fingerprint or face.')}</p>
            <p className="m-0 mt-1 max-w-[36rem] text-[15px] leading-relaxed text-[#bccdc2]">{w.tr('Open it in the MyPaperDay app. Nothing in it is ever sent to the website.')}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
