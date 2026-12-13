import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MyPaperDay – Daily Planner',
    short_name: 'MyPaperDay',
    description: 'Your day, pinned on paper. Tear-off calendar, weekly diary, cork pinboard, focus timer and a morning briefing.',
    start_url: '/calendar',
    scope: '/',
    display: 'standalone',
    background_color: '#ece8e1',
    theme_color: '#e8553d',
    orientation: 'any',
    icons: [
      { src: '/icons/192', sizes: '192x192', type: 'image/png' },
      { src: '/icons/512', sizes: '512x512', type: 'image/png' },
      { src: '/icons/512', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Week diary', url: '/week' },
      { name: 'Pinboard', url: '/pinboard' },
      { name: 'Focus timer', url: '/focus' },
    ],
  };
}
