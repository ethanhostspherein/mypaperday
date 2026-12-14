'use client';

import { useEffect, useState } from 'react';
import { MonitorDown } from 'lucide-react';
import { Button } from './ui';

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Registers the offline service worker and offers an Install button where the browser supports it. */
export function InstallApp() {
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);

  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as PromptEvent); };
    const onInstalled = () => setPrompt(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  if (!prompt) return null;
  return (
    <Button variant="icon" aria-label="Install app" title="Install MyPaperDay as an app" className="rounded-full max-[860px]:hidden"
      onClick={async () => { await prompt.prompt(); await prompt.userChoice; setPrompt(null); }}>
      <MonitorDown width={18} height={18} />
    </Button>
  );
}
