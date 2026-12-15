'use client';
import { Compass } from 'lucide-react';

import { useRef, useState } from 'react';
import { Card, CardHeader, cx } from './ui';
import { usePlanner } from './PlannerProvider';
import { renameArea, scoreArea, setAreaGoal, useWheel } from '@/lib/health';
import { MONTHS, pad } from '@/lib/dates';

/*
 * The wheel of life, printed on card and coloured in with felt-tip: one slice per part of life,
 * shaded out from the middle as far as you score it (0–10). Last month's scores show as a
 * pencilled outline, so you can see what moved. Tap anywhere in a slice to score it there.
 */

const S = 340, C = S / 2, R = 118;
const polar = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)] as const;
};
const wedge = (a0: number, a1: number, r: number) => {
  if (r <= 0) return '';
  const [x0, y0] = polar(a0, r), [x1, y1] = polar(a1, r);
  return `M${C} ${C}L${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}Z`;
};
const arcPath = (a0: number, a1: number, r: number) => {
  const [x0, y0] = polar(a0, r), [x1, y1] = polar(a1, r);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
};

export function LifeWheel() {
  const { today } = usePlanner();
  const w = useWheel();
  const svg = useRef<SVGSVGElement>(null);
  const [sel, setSel] = useState(w.areas[0]?.id);
  const month = today.slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  const prevMonth = m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`;
  const before = w.past[prevMonth];
  const n = w.areas.length;
  const step = 360 / n;
  const scored = w.areas.filter(a => a.score > 0);
  const avg = scored.length ? (scored.reduce((s, a) => s + a.score, 0) / scored.length).toFixed(1) : null;
  const area = w.areas.find(a => a.id === sel) ?? w.areas[0];

  // a tap in a slice scores it by how far out the tap was
  const tap = (e: React.PointerEvent<SVGSVGElement>) => {
    const ctm = svg.current?.getScreenCTM();
    if (!ctm) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const dx = p.x - C, dy = p.y - C;
    const dist = Math.hypot(dx, dy);
    if (dist > R + 4) return;
    const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360;
    const a = w.areas[Math.floor(deg / step) % n];
    setSel(a.id);
    scoreArea(a.id, Math.max(1, Math.ceil((dist / R) * 10)), month);
  };

  return (
    <Card aria-labelledby="wheel-title" className="@container">
      <CardHeader title="Wheel of life" id="wheel-title" icon={Compass} meta={avg ? `${MONTHS[m - 1]} · average ${avg}` : MONTHS[m - 1]} />

      <div className="grid items-center gap-4 @[680px]:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
      <div className="relative mx-auto w-full max-w-[400px] rounded-xl bg-[#fbf8f0] p-1 shadow-[inset_0_0_0_1px_#e6dcc6,0_8px_16px_-12px_#0007]">
        <svg ref={svg} viewBox={`0 0 ${S} ${S}`} className="block w-full cursor-crosshair touch-manipulation select-none" onPointerDown={tap}
          role="img" aria-label={`Wheel of life: ${w.areas.map(a => `${a.name} ${a.score} of 10`).join(', ')}`}>
          <defs>
            <pattern id="lw-felt" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-55)">
              <rect width="5" height="5" fill="#fff" fillOpacity="0" /><rect width="2" height="5" fill="#fff" fillOpacity=".18" />
            </pattern>
            <radialGradient id="lw-brass" cx=".35" cy=".3" r=".75"><stop offset="0" stopColor="#fff2c4" /><stop offset=".45" stopColor="#d4a640" /><stop offset="1" stopColor="#7a5a17" /></radialGradient>
            <filter id="lw-sh"><feDropShadow dx="0" dy="1.5" stdDeviation="1.2" floodOpacity=".4" /></filter>
          </defs>

          {/* printed guide: faint slices and rings, numbers up the first spoke */}
          {w.areas.map((a, i) => <path key={'bg' + a.id} d={wedge(i * step, (i + 1) * step, R)} fill={a.color} fillOpacity=".09" stroke="#cbbf9f" strokeWidth=".8" />)}
          {[2, 4, 6, 8, 10].map(r => <circle key={r} cx={C} cy={C} r={(R * r) / 10} fill="none" stroke="#cbbf9f" strokeWidth={r === 10 ? 1.4 : 0.7} strokeDasharray={r === 10 ? undefined : '2 3'} />)}
          {[2, 4, 6, 8].map(r => <text key={r} x={C + 3} y={C - (R * r) / 10 + 3} fontSize="7" fill="#a89b78" fontFamily="Georgia, serif">{r}</text>)}

          {/* the felt-tip colouring */}
          {w.areas.map((a, i) => a.score > 0 && (
            <g key={'f' + a.id}>
              <path d={wedge(i * step + 0.6, (i + 1) * step - 0.6, (R * a.score) / 10)} fill={a.color} style={{ transition: 'd .4s cubic-bezier(.2,1,.3,1)' }} />
              <path d={wedge(i * step + 0.6, (i + 1) * step - 0.6, (R * a.score) / 10)} fill="url(#lw-felt)" style={{ transition: 'd .4s cubic-bezier(.2,1,.3,1)' }} />
            </g>
          ))}

          {/* last month, pencilled */}
          {before && w.areas.map((a, i) => (before[a.id] ?? 0) > 0 && (
            <path key={'p' + a.id} d={arcPath(i * step + 2, (i + 1) * step - 2, (R * before[a.id]) / 10)} fill="none" stroke="#4a4a4a" strokeWidth="1.3" strokeDasharray="3 2.5" strokeLinecap="round" opacity=".7" />
          ))}

          {/* the chosen slice gets an ink outline */}
          {w.areas.map((a, i) => a.id === area?.id && <path key={'s' + a.id} d={wedge(i * step, (i + 1) * step, R)} fill="none" stroke="#2b2a33" strokeWidth="2" />)}

          {/* names round the rim */}
          {w.areas.map((a, i) => {
            const mid = i * step + step / 2;
            const [x, yy] = polar(mid, R + 20);
            return (
              <text key={'t' + a.id} x={x} y={yy + 3} textAnchor="middle" fontSize="11" fontWeight={a.id === area?.id ? 800 : 600}
                fill={a.id === area?.id ? '#2b2a33' : '#6b604c'} fontFamily="var(--font-figtree, system-ui)">
                {a.name.length > 12 ? a.name.split(' ')[0] : a.name}
              </text>
            );
          })}

          {/* the brass split pin holding the card */}
          <g filter="url(#lw-sh)"><circle cx={C} cy={C} r="9" fill="url(#lw-brass)" /><path d={`M${C - 4} ${C}h8`} stroke="#7a5a17" strokeWidth="1.2" /></g>
        </svg>
      </div>

      {/* the chosen slice: its score and one goal for the month */}
      {area && (
        <div className="grid gap-2">
          <div className="flex flex-wrap gap-1" role="tablist" aria-label="Parts of life">
            {w.areas.map(a => (
              <button key={a.id} type="button" role="tab" aria-selected={a.id === area.id} onClick={() => setSel(a.id)}
                className={cx('inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-semibold',
                  a.id === area.id ? 'border-ink bg-ink text-panel' : 'border-line bg-panel text-mute hover:bg-soft')}>
                <span className="size-2.5 rounded-full" style={{ background: a.color }} />{a.name}<span className="tabular-nums opacity-70">{a.score || '–'}</span>
              </button>
            ))}
          </div>
          <div className="grid gap-2 rounded-xl bg-soft p-3">
            <div className="flex items-center gap-3">
              <input value={area.name} onChange={e => renameArea(area.id, e.target.value)} aria-label="Name of this part of life"
                className="min-h-9 w-36 min-w-0 rounded-md border border-transparent bg-transparent px-1 text-[15px] font-semibold focus:border-line focus:bg-panel focus:outline-0" />
              <input type="range" min={0} max={10} value={area.score} onChange={e => scoreArea(area.id, Number(e.target.value), month)}
                aria-label={`How is ${area.name}, 0 to 10`} className="min-w-0 flex-1" style={{ accentColor: area.color }} />
              <span className="w-10 text-right text-[15px] font-bold tabular-nums">{area.score}/10</span>
            </div>
            <input value={area.goal} onChange={e => setAreaGoal(area.id, e.target.value)} placeholder={`One step for ${area.name.toLowerCase()} this month`}
              aria-label={`Goal for ${area.name}`}
              className="min-h-10 rounded-lg border border-dashed border-line bg-panel px-3 font-hand text-[19px] placeholder:text-mute focus:border-acc focus:outline-0" />
            {before && <p className="m-0 text-[12px] text-mute">Dotted line: last month ({before[area.id] ?? 0}/10 for {area.name}).</p>}
          </div>
        </div>
      )}
      </div>
    </Card>
  );
}
