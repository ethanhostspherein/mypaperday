'use client';

import { Children, useLayoutEffect, useRef, useState } from 'react';

/**
 * Cards packed into columns with no holes, like papers laid on a desk.
 * Each card goes to the shortest column once (in reading order) and stays there,
 * so a card that grows only pushes down the cards under it, never reshuffles the page.
 * One column on narrow screens is plain flow.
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

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const cols = w ? Math.max(1, Math.min(max, Math.floor((w + gap) / (min + gap)))) : 0;

  useLayoutEffect(() => {
    if (cols < 2) return;
    const read = () => setHs(prev => {
      const next = refs.current.slice(0, items.length).map(r => r?.offsetHeight ?? 0);
      return next.length === prev.length && next.every((v, i) => v === prev[i]) ? prev : next;
    });
    read();
    const ro = new ResizeObserver(read);
    refs.current.slice(0, items.length).forEach(r => r && ro.observe(r));
    return () => ro.disconnect();
  }, [cols, items.length]);

  if (cols < 2) {
    return <div ref={box} className={className} style={{ display: 'grid', gap }}>{items}</div>;
  }

  const colW = (w - gap * (cols - 1)) / cols;
  const measured = hs.length === items.length && hs.some(h => h > 0);
  const key = `${cols}:${items.map(i => (i as { key?: string }).key).join(',')}`;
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
    <div ref={box} className={className} style={{ position: 'relative', height: measured ? height : undefined, visibility: measured ? undefined : 'hidden' }}>
      {items.map((child, i) => (
        <div
          key={(child as { key?: string }).key ?? i}
          ref={el => { refs.current[i] = el; }}
          style={{
            // left/top, not transform: a transform would trap the cards' full-screen dialogs inside the card
            position: 'absolute', left: pos[i].left, top: pos[i].top, width: colW,
            transition: measured ? 'top .35s cubic-bezier(.16,1,.3,1), left .35s cubic-bezier(.16,1,.3,1)' : undefined,
          }}
        >
          {child}
        </div>
      ))}
    </div>
  );
}
