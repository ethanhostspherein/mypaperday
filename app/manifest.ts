import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MyPaperDay – Daily Planner',
    short_name: 'MyPaperDay',
    description: 'Your day, kept on paper. Today page, photo desk calendar, week diary, notes desk and hourglass focus timer.',
    start_url: '/today',
    scope: '/',
    display: 'standalone',
    background_color: '#efe7da',
    theme_color: '#1f5a63',
    orientation: 'any',
    icons: [
      { src: '/icons/192', sizes: '192x192', type: 'image/png' },
      { src: '/icons/512', sizes: '512x512', type: 'image/png' },
      { src: '/icons/512', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Month', url: '/month' },
      { name: 'Diary', url: '/diary' },
      { name: 'Desk', url: '/desk' },
      { name: 'Focus timer', url: '/focus' },
    ],
  };
}
