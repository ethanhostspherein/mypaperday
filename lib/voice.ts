'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

/* Voice input through the browser's own speech recognition (Chrome, Edge, Safari). Nothing is sent to MyPaperDay. */

type Rec = {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};
const ctor = () => (typeof window === 'undefined' ? undefined : ((window as unknown as Record<string, new () => Rec>).SpeechRecognition ?? (window as unknown as Record<string, new () => Rec>).webkitSpeechRecognition));

export const voiceSupported = () => !!ctor();

/** Listen once; `onText` gets the words as they come, `final` on the last call. */
export function useVoice(onText: (text: string, final: boolean) => void) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Rec | null>(null);
  const cb = useRef(onText);
  cb.current = onText;

  const stop = useCallback(() => { rec.current?.stop(); }, []);
  const start = useCallback(() => {
    const C = ctor();
    if (!C) { setError('Voice needs Chrome, Edge or Safari.'); return; }
    rec.current?.abort();
    const r = new C();
    r.lang = navigator.language || 'en-IN';
    r.interimResults = true;
    r.continuous = false;
    r.onresult = e => {
      let text = '', final = false;
      for (let i = 0; i < e.results.length; i++) { text += e.results[i][0].transcript; final = e.results[i].isFinal; }
      cb.current(text.trim(), final);
    };
    r.onerror = e => setError(e.error === 'not-allowed' ? 'Allow the microphone to add notes by voice.' : e.error === 'no-speech' ? 'Didn’t catch that. Try again.' : 'Voice stopped. Try again.');
    r.onend = () => setListening(false);
    rec.current = r;
    setError(null);
    setListening(true);
    try { r.start(); } catch { setListening(false); }
  }, []);
  useEffect(() => () => rec.current?.abort(), []);
  return { listening, error, start, stop };
}
