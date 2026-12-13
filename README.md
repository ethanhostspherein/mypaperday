# MyPaperDay

**Your day, pinned on paper.** A daily planner that feels like paper: a tear-off wall calendar with photos, a weekly diary, a cork pinboard, a focus timer and a morning briefing with weather and news.

## Features

- **Briefing:** today's sky animated over the month's photo, a 7-day forecast, today's plan, countdowns and *The Morning Paper* (BBC, The Hindu, Hacker News, plus Wikipedia's "On this day").
- **Calendar:** tear-off month sheet (drag the page to turn it), weather and public holidays on the days, a day card with a priority note, and a one-line journal.
- **Week:** an open hardback diary with ruled pages, a habit tracker and a weekly review.
- **Pinboard:** drag sticky notes on cork, grouped and timeline views.
- **Focus:** kitchen-timer dial, focus stats and background sounds.
- **Also:** plain-words quick add ("lunch with Sam tomorrow 1pm"), repeat and reminders, Ctrl/Cmd+K search, light/dark themes, print the month, installable PWA that works offline.

Everything is saved on your device (localStorage / IndexedDB). No account and no API keys needed.

## Run it

```bash
npm install
npm run dev      # http://localhost:3210
npm run build && npm start
```

Needs Node.js 20+. The `/api` routes (news, weather, holidays, city search) run on the server, so host it on a Node.js server (not static hosting).

## Data sources

Weather and city search: [Open-Meteo](https://open-meteo.com) · Holidays: Google public holiday calendars · News: BBC News, The Hindu and Hacker News RSS · On this day: Wikipedia · Photos: Unsplash.
Check each source's terms before commercial use.

## Stack

Next.js 16, React 19, TypeScript, Tailwind CSS 4, Motion, Lucide.
