import { NEWS_SECTIONS, isSection, type Headline, type NewsSection, type OnThisDay } from '@/lib/sources';
import { decode, fetchText, json } from '@/lib/server/fetchText';

/** The morning paper: headlines from the chosen sections, plus Wikipedia's "on this day". */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const sections = [...new Set((q.get('s') || 'world').split(',').filter(isSection))].slice(0, 6) as NewsSection[];
  const md = /^(\d{2})-(\d{2})$/.exec(q.get('md') || '');

  const [lists, otd] = await Promise.all([
    Promise.all(sections.map(async s => parseFeed(await fetchText(NEWS_SECTIONS[s].url, 1800), s))),
    md ? onThisDay(md[1], md[2]) : Promise.resolve([]),
  ]);

  // interleave the sections so a short paper still covers each one
  const headlines: Headline[] = [];
  const seen = new Set<string>();
  for (let i = 0; headlines.length < 12 && lists.some(l => l[i]); i++) {
    for (const l of lists) {
      const h = l[i];
      if (h && !seen.has(h.title.toLowerCase()) && headlines.length < 12) { seen.add(h.title.toLowerCase()); headlines.push(h); }
    }
  }
  if (!headlines.length && !otd.length) return json({ error: 'No sources answered' }, 60, 502);
  return json({ headlines, onThisDay: otd }, 900);
}

function parseFeed(xml: string | null, section: NewsSection): Headline[] {
  if (!xml) return [];
  const out: Headline[] = [];
  for (const m of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/g)) {
    const item = m[0];
    const pick = (tag: string) => { const r = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`).exec(item); return r ? decode(r[1]) : ''; };
    const title = pick('title');
    const link = pick('link') || pick('guid');
    if (!title || !/^https?:\/\//.test(link)) continue;
    const date = pick('pubDate');
    const at = date && !isNaN(Date.parse(date)) ? new Date(date).toISOString() : undefined;
    // a line of standfirst where the feed has a real one (Hacker News only carries links)
    let summary = pick('description');
    if (!summary || /Article URL:|Comments URL:/i.test(summary) || summary.toLowerCase() === title.toLowerCase()) summary = '';
    if (summary.length > 240) summary = summary.slice(0, 237).replace(/\s+\S*$/, '') + '…';
    out.push({ title, link, source: NEWS_SECTIONS[section].source, section, at, ...(summary ? { summary } : {}) });
    if (out.length >= 6) break;
  }
  return out;
}

type WikiEvent = { text: string; year: number; pages?: { content_urls?: { desktop?: { page?: string } } }[] };

async function onThisDay(mm: string, dd: string): Promise<OnThisDay[]> {
  const raw = await fetchText(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/selected/${mm}/${dd}`, 86400);
  if (!raw) return [];
  try {
    const events = (JSON.parse(raw).selected as WikiEvent[]).filter(e => e.text && e.year).sort((a, b) => b.year - a.year);
    // three, spread across the centuries rather than the three most recent
    const step = Math.max(1, Math.floor(events.length / 3));
    return [0, step, step * 2].map(i => events[i]).filter(Boolean).map(e => ({
      year: e.year, text: e.text, link: e.pages?.[0]?.content_urls?.desktop?.page,
    }));
  } catch {
    return [];
  }
}
