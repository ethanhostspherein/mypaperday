'use client';

import { Children, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';

/**
 * Cards packed into columns with no holes, like papers laid on a desk.
 * Each card goes to the shortest column once (in reading order) and stays there,
 * so a card that grows only pushes down the cards under it, never reshuffles the page.
 * One column on narrow screens is plain flow. Until the cards are measured they sit in
 * one plain column at the final width, so nothing is ever hidden.
 */
export function Masonry({ children, gap = 20, min = 300, max = 3, className }: {
  children: React.ReactNode; gap?: number; min?: number; max?: number; className?: string;
}) {
  const items = Children.toArray(children);
  const box = useRef<HTMLDivElement>(null);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const [w, setW] = useState(0);
  const [hs, setHs] = useState<number[]>([]);
  const plan = useRef<{ key: string; col: number[] } | null>(null);
  const still = useReducedMotion();
  const itemKeys = items.map((it, i) => (it as { key?: string | null }).key ?? String(i)).join(',');

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const cols = w ? Math.max(1, Math.min(max, Math.floor((w + gap) / (min + gap)))) : 0;

  // re-measure whenever the set of cards changes, not only their number
  useLayoutEffect(() => {
    if (cols < 2) return;
    const n = refs.current.length = items.length;
    const read = () => setHs(prev => {
      const next = refs.current.slice(0, n).map(r => r?.offsetHeight ?? 0);
      return next.length === prev.length && next.every((v, i) => v === prev[i]) ? prev : next;
    });
    read();
    const ro = new ResizeObserver(read);
    refs.current.slice(0, n).forEach(r => r && ro.observe(r));
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cols, itemKeys]);

  if (cols < 2) {
    return (
      <div ref={box} className={className} style={{ display: 'grid', gap }}>
        {/* display: contents, so the grid still lays out the cards; only --rise-i passes down */}
        {items.map((child, i) => <div key={(child as { key?: string }).key ?? i} style={{ ...rise(i), display: 'contents' }}>{child}</div>)}
      </div>
    );
  }

  const colW = (w - gap * (cols - 1)) / cols;
  const measured = hs.length === items.length && hs.some(h => h > 0);
  const key = `${cols}:${itemKeys}`;
  if (measured && plan.current?.key !== key) {
    const tall = Array<number>(cols).fill(0);
    plan.current = {
      key,
      col: hs.map(h => { const c = tall.indexOf(Math.min(...tall)); if (h) tall[c] += h + gap; return c; }),
    };
  }
  const col = plan.current?.key === key ? plan.current.col : items.map((_, i) => i % cols);
  const y = Array<number>(cols).fill(0);
  const pos = items.map((_, i) => { const c = col[i], top = y[c]; if (hs[i]) y[c] += hs[i] + gap; return { left: c * (colW + gap), top }; });
  const height = Math.max(0, ...y) - gap;

  return (
    <div ref={box} className={className} style={measured ? { position: 'relative', height } : { display: 'grid', gap, justifyContent: 'start' }}>
      {items.map((child, i) => (
        <div
          key={(child as { key?: string }).key ?? i}
          ref={el => { refs.current[i] = el; }}
          style={measured ? {
            ...rise(i),
            // left/top, not transform: a transform would trap the cards' full-screen dialogs inside the card
            position: 'absolute', left: pos[i].left, top: pos[i].top, width: colW,
            transition: still ? undefined : 'top .35s cubic-bezier(.16,1,.3,1), left .35s cubic-bezier(.16,1,.3,1)',
          } : { ...rise(i), width: colW }}
        >
          {child}
        </div>
      ))}
    </div>
  );
}

/** Each card's place in reading order, for the staggered fade-rise in styles/base.css (.card). */
const rise = (i: number) => ({ '--rise-i': i } as React.CSSProperties);
