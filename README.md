<div align="center">

# MyPaperDay

**Your day, pinned on paper.**

**[mypaperday.com](https://mypaperday.com)**

A daily planner that looks and feels like paper: a tear-off photo wall calendar, a hardback week diary, a cork pinboard, a kitchen-timer focus clock and a morning briefing with weather and news.

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Motion](https://img.shields.io/badge/Motion-15-FF0055?logo=framer&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8?logo=pwa&logoColor=white)

</div>

---

## Contents

- [Features](#features)
- [Technology](#technology)
- [Getting started](#getting-started)
- [Project structure](#project-structure)
- [How it works](#how-it-works)
- [Data sources](#data-sources)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Accessibility and motion](#accessibility-and-motion)
- [Deployment](#deployment)

## Features

### Briefing
- A hero with the month's photo, today's weather animated over it (sun, cloud, rain, snow, storm, fog, starry night), a greeting and a 7-day forecast.
- **The Morning Paper:** a broadsheet-style front page with a lead story, columns and "On this day". Choose your sections: World, India, Business, Tech, Science and Sport.
- Today's plan, countdowns, a quick focus timer and a one-line journal.

### Calendar
- A tear-off wall calendar. Drag the page, or use the arrows, to turn the month.
- Weather and public holidays (24 countries) marked on the days.
- A day card with pinned notes, a priority note and rescheduling.
- A Today panel with the current weather and a 7-day strip.
- Print the month on A4 landscape.

### Week
- An open hardback diary with ruled pages and day boxes.
- A habit tracker with streaks, a one-line journal for each day, and weekly goals.
- A **Weekly review** page (`/review`): what got done, focus time and habits.

### Pinboard
- Sticky notes on cork. Drag them anywhere, in five paper colours.
- Grouped and timeline views.

### Focus
- A kitchen-timer dial, linking a session to a note.
- Focus stats and optional background sounds.

### Everywhere
- **Quick add in plain words:** "Lunch with Sam tomorrow 1pm", "Gym every weekday 7am remind me".
- Repeating notes and reminders.
- `Ctrl` / `Cmd` + `K` (or `/`) search across every note.
- Your own photos for each month, photo themes, and light, dark and system appearance.
- Installable as an app (PWA) that keeps working offline.
- **Private by design:** no account, no sign-up and no tracking. Everything is saved on your device.

## Technology

| Area | Technology |
|---|---|
| Framework | [Next.js 16](https://nextjs.org) (App Router, Turbopack, route handlers) |
| UI | [React 19](https://react.dev) |
| Language | [TypeScript 5](https://www.typescriptlang.org) (strict mode) |
| Styling | [Tailwind CSS 4](https://tailwindcss.com) with `@tailwindcss/postcss`, container queries, `light-dark()` colour tokens |
| Animation | [Motion 15](https://motion.dev) (`motion/react`) and CSS keyframes, plus a `<canvas>` particle layer for rain, snow and stars |
| Icons | [Lucide](https://lucide.dev) (`lucide-react`) |
| Fonts | Inter and Caveat through `next/font` |
| State | React context and `useSyncExternalStore` stores over `localStorage`, synced across tabs |
| Photo storage | IndexedDB, for your own month photos |
| Offline | A hand-written service worker (`public/sw.js`) and a web app manifest |
| Server | Next.js route handlers that fetch, parse and cache the public feeds (RSS, ICS, JSON) |
| Runtime | Node.js 20 or later |

No database and no API keys: every data source is free and needs no key.

## Getting started

Requirements: **Node.js 20+** and npm.

```bash
npm install
npm run dev        # development server on http://localhost:3210
```

Production build:

```bash
npm run build
npm run preview    # serves the build on http://localhost:3210
npm start          # production: listens on $PORT (default 3000)
```

Type check, and run the quick-add parser tests:

```bash
npx tsc --noEmit
npx tsx lib/parse.test.ts
npx tsx lib/sync.test.ts
npx tsx --conditions=react-server lib/server/appTokens.test.ts   # phone-app sign-in
```

The phone app (`../mypaperday_app`) signs in with `POST /api/auth/token` (same accounts, password rules
and recovery codes as the website) and then sends `Authorization: Bearer <token>` to `/api/sync` and the
other account routes. `DELETE /api/auth/token` signs that phone out; a password reset ends every phone's sign-in.

## Project structure

```
app/
  briefing/  calendar/  week/  pinboard/  focus/   one route for each view
  review/                    weekly review
  print/                     printable month
  api/
    paper/                   news and "On this day" (RSS + Wikipedia)
    weather/                 forecast (Open-Meteo)
    place/                   city search (Open-Meteo geocoding)
    holidays/                public holidays (Google public calendars, ICS)
  icons/[size]/              app icons drawn at request time
  manifest.ts                PWA manifest
  styles/base.css            colour tokens, element defaults, print rules, keyframes
components/                  views and UI: MonthSheet, WeekDiary, Pinboard, FocusView,
                             BriefingView, MorningPaper, WeatherSky, QuickAdd, ...
lib/
  parse.ts                   plain-words quick add parser (+ parse.test.ts)
  repeat.ts                  repeating notes
  daily.ts                   weather, holidays and paper hooks with caching
  prefs.ts  tracking.ts      settings, habits, journal and countdowns
  store.ts                   small external-store helper over localStorage
  server/fetchText.ts        server fetch with timeout and caching
public/sw.js                 service worker
```

## How it works

- **Notes live on your device.** Notes, focus sessions, habits, journal lines, countdowns and settings are kept in `localStorage`. Custom photos are kept in IndexedDB. Clearing the site data in your browser removes them.
- **Feeds go through the app's own server.** The browser only calls `/api/*`. Those routes fetch the public feeds, parse them, and cache the results (with Next.js `revalidate` and `Cache-Control`), so the browser never calls third-party sites directly.
- **The browser caches too:** weather for 30 minutes, holidays for 7 days and the paper for 3 hours, so the app opens instantly and works offline.

## Data sources

| Data | Source |
|---|---|
| Weather and city search | [Open-Meteo](https://open-meteo.com) |
| Public holidays | Google public holiday calendars (ICS) |
| News | BBC News, The Hindu and Hacker News ([hnrss.org](https://hnrss.org)) RSS feeds |
| On this day | [Wikipedia](https://www.wikipedia.org) REST API |
| Month photos | [Unsplash](https://unsplash.com) |

> Some of these sources allow non-commercial use only (for example, BBC feeds and Open-Meteo's free tier). Check each source's terms before commercial use.

## Keyboard shortcuts

| Keys | Action |
|---|---|
| `N` | New note |
| `Ctrl` / `Cmd` + `K` or `/` | Search |
| `1` – `5` | Switch view (Briefing, Calendar, Week, Pinboard, Focus) |
| `T` | Jump to today |
| `←` `→` `↑` `↓` | Move between days on the calendar |
| `Page Up` / `Page Down` | Previous or next month |

## Accessibility and motion

- All controls can be reached and used with the keyboard, with visible focus rings and labelled buttons.
- With **Reduce motion** turned on in your system settings, animations are switched off, and the weather sky shows a still picture.
- Weather animations pause when they are off screen or the tab is hidden.
- Supports light and dark modes.

## Deployment

This repository holds the **source code only**. The app is not deployed from GitHub.

The live app at [mypaperday.com](https://mypaperday.com) runs on a Node.js web host. It is built from a local copy of the source and uploaded directly.

MyPaperDay runs as a Node.js server, because the `/api` routes need one; static hosting won't work. To run it on a server, build it and start it with `npm run build` and `npm start`. `next.config.mjs` runs PostCSS in worker threads, because some build servers block the local network connection Next.js would otherwise use.

---

© MyPaperDay. All rights reserved.
