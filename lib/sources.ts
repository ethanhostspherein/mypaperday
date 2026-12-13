/**
 * Free, keyless data sources MyPaperDay reads through its own server routes.
 * The routes only fetch from these lists, so they can't be used as an open proxy.
 * Shared by the server routes and the Settings screen.
 */

export const NEWS_SECTIONS = {
  world: { name: 'World', source: 'BBC News', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
  india: { name: 'India', source: 'The Hindu', url: 'https://www.thehindu.com/news/national/feeder/default.rss' },
  business: { name: 'Business', source: 'BBC News', url: 'https://feeds.bbci.co.uk/news/business/rss.xml' },
  tech: { name: 'Tech', source: 'Hacker News', url: 'https://hnrss.org/frontpage' },
  science: { name: 'Science', source: 'BBC News', url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml' },
  sport: { name: 'Sport', source: 'BBC Sport', url: 'https://feeds.bbci.co.uk/sport/rss.xml' },
} as const;
export type NewsSection = keyof typeof NEWS_SECTIONS;
export const isSection = (s: string): s is NewsSection => s in NEWS_SECTIONS;

/** Google's public holiday calendars (ICS, no key). Code → [label, calendar id]. */
export const HOLIDAY_COUNTRIES = {
  IN: ['India', 'en.indian'],
  AE: ['United Arab Emirates', 'en.ae'],
  AU: ['Australia', 'en.australian'],
  BD: ['Bangladesh', 'en.bd'],
  BR: ['Brazil', 'en.brazilian'],
  CA: ['Canada', 'en.canadian'],
  DE: ['Germany', 'en.german'],
  ES: ['Spain', 'en.spain'],
  FR: ['France', 'en.french'],
  GB: ['United Kingdom', 'en.uk'],
  ID: ['Indonesia', 'en.indonesian'],
  IE: ['Ireland', 'en.irish'],
  IT: ['Italy', 'en.italian'],
  JP: ['Japan', 'en.japanese'],
  LK: ['Sri Lanka', 'en.lk'],
  MY: ['Malaysia', 'en.malaysia'],
  NL: ['Netherlands', 'en.dutch'],
  NP: ['Nepal', 'en.np'],
  NZ: ['New Zealand', 'en.new_zealand'],
  PH: ['Philippines', 'en.philippines'],
  PK: ['Pakistan', 'en.pk'],
  SA: ['Saudi Arabia', 'en.sa'],
  SG: ['Singapore', 'en.singapore'],
  US: ['United States', 'en.usa'],
} as const;
export type Country = keyof typeof HOLIDAY_COUNTRIES;
export const isCountry = (s: string): s is Country => s in HOLIDAY_COUNTRIES;

/* ---------- shapes the routes return ---------- */

export type Headline = { title: string; link: string; source: string; section: NewsSection; at?: string; summary?: string };
export type OnThisDay = { year: number; text: string; link?: string };
export type Edition = { day: string; fetched: number; headlines: Headline[]; onThisDay: OnThisDay[] };

export type DayWeather = { day: string; code: number; hi: number; lo: number; rain: number; sunrise?: string; sunset?: string };
export type Forecast = { fetched: number; tz: string; now?: { temp: number; code: number; day: boolean; feels?: number; wind?: number }; days: DayWeather[] };

export type Holiday = { day: string; name: string; public: boolean };

export type Place = { name: string; region?: string; country?: string; lat: number; lon: number };
