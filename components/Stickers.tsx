'use client';
import { useId } from 'react';
import type { StickerId } from '@/lib/journal';

/*
 * Vinyl stickers: each drawing gets a die-cut white border, a glossy top and a soft shadow,
 * like a sticker peeled off a sheet and pressed onto paper.
 */

export const STICKER_LIST: { id: StickerId; label: string }[] = [
  { id: 'sun', label: 'Sun' }, { id: 'heart', label: 'Heart' }, { id: 'star', label: 'Gold star' },
  { id: 'chai', label: 'Cup of chai' }, { id: 'plant', label: 'Plant' }, { id: 'rainbow', label: 'Rainbow' },
  { id: 'welldone', label: 'Well done' }, { id: 'flower', label: 'Flower' }, { id: 'moon', label: 'Moon' },
  { id: 'mango', label: 'Mango' },
];

function Art({ id, u, g }: { id: StickerId; u: (n: string) => string; g: (n: string) => string }) {
  switch (id) {
    case 'sun':
      return (
        <>
          <defs><radialGradient id={g('a')} cx=".4" cy=".35" r=".7"><stop offset="0" stopColor="#fff07a" /><stop offset=".6" stopColor="#ffc21a" /><stop offset="1" stopColor="#f08c00" /></radialGradient></defs>
          {Array.from({ length: 12 }, (_, i) => <path key={i} d="M32 3l4 11h-8z" fill="#ffb300" transform={`rotate(${i * 30} 32 32)`} />)}
          <circle cx="32" cy="32" r="16" fill={u('a')} />
          <circle cx="26" cy="30" r="1.9" fill="#5a3200" /><circle cx="38" cy="30" r="1.9" fill="#5a3200" />
          <path d="M25.5 36.5c3.5 4 9.5 4 13 0" fill="none" stroke="#5a3200" strokeWidth="2" strokeLinecap="round" />
          <circle cx="23" cy="35" r="2.4" fill="#ff7a59" opacity=".45" /><circle cx="41" cy="35" r="2.4" fill="#ff7a59" opacity=".45" />
        </>
      );
    case 'heart':
      return (
        <>
          <defs><radialGradient id={g('a')} cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#ff8a8a" /><stop offset=".55" stopColor="#e5303f" /><stop offset="1" stopColor="#9e1424" /></radialGradient></defs>
          <path d="M32 55C14 42 7 32 7 22.5 7 15 12.8 9 20 9c5 0 9.4 3 12 7.4C34.6 12 39 9 44 9c7.2 0 13 6 13 13.5C57 32 50 42 32 55z" fill={u('a')} />
          <ellipse cx="19" cy="19" rx="6" ry="3.6" fill="#fff" opacity=".55" transform="rotate(-35 19 19)" />
        </>
      );
    case 'star':
      return (
        <>
          <defs><radialGradient id={g('a')} cx=".42" cy=".38" r=".7"><stop offset="0" stopColor="#fff6c0" /><stop offset=".5" stopColor="#ffcf33" /><stop offset="1" stopColor="#c98700" /></radialGradient></defs>
          <path d="M32 4l8.4 17.4 19.1 2.6-13.9 13.3 3.4 18.9L32 47.1l-17 9.1 3.4-18.9L4.5 24l19.1-2.6z" fill={u('a')} stroke="#b77900" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M32 4v43.1M4.5 24 32 33.5 59.5 24M15 56.2 32 33.5l17 22.7" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="1" />
        </>
      );
    case 'chai':
      return (
        <>
          <defs>
            <linearGradient id={g('a')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8f3d1a" /><stop offset=".35" stopColor="#c8693a" /><stop offset=".7" stopColor="#b5552a" /><stop offset="1" stopColor="#7a3214" /></linearGradient>
            <radialGradient id={g('t')} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#d9a066" /><stop offset="1" stopColor="#a8682e" /></radialGradient>
          </defs>
          <path d="M24 14c-2-3 2-5 0-8M32 13c-2-3 2-5 0-8M40 14c-2-3 2-5 0-8" fill="none" stroke="#9aa3ad" strokeWidth="2" strokeLinecap="round" opacity=".8" />
          <path d="M14 22h36l-5 32c-.4 2.4-2.4 4-4.8 4H23.8c-2.4 0-4.4-1.6-4.8-4z" fill={u('a')} />
          <ellipse cx="32" cy="22" rx="18" ry="5" fill="#7a3214" /><ellipse cx="32" cy="22.5" rx="15.5" ry="3.6" fill={u('t')} />
          <path d="M18 32h28" stroke="#e8a274" strokeWidth="1.2" opacity=".6" /><path d="M19.5 42h25" stroke="#e8a274" strokeWidth="1.2" opacity=".5" />
        </>
      );
    case 'plant':
      return (
        <>
          <defs>
            <linearGradient id={g('p')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#c45a32" /><stop offset=".5" stopColor="#e07a4a" /><stop offset="1" stopColor="#a8461f" /></linearGradient>
            <linearGradient id={g('l')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7fd36b" /><stop offset="1" stopColor="#2f8a3a" /></linearGradient>
          </defs>
          <path d="M32 38C30 26 20 18 10 18c0 12 9 20 22 20z" fill={u('l')} /><path d="M32 38c2-12 12-20 22-20 0 12-9 20-22 20z" fill={u('l')} />
          <path d="M32 36c-1-12 1-22 6-30 4 9 2 21-6 30z" fill={u('l')} />
          <path d="M32 38V22M32 38 18 24M32 38l13-13" stroke="#1f6b2a" strokeWidth="1.2" opacity=".6" />
          <path d="M17 38h30l-3.5 19c-.3 1.6-1.7 2.7-3.3 2.7H23.8c-1.6 0-3-1.1-3.3-2.7z" fill={u('p')} />
          <rect x="15" y="36" width="34" height="6" rx="2" fill="#d4693d" />
        </>
      );
    case 'rainbow':
      return (
        <>
          {['#e84a4a', '#f59a2b', '#f7d046', '#5cc36b', '#4a9ae8', '#8a62d6'].map((c, i) => (
            <path key={c} d={`M${6 + i * 3.4} 46a${26 - i * 3.4} ${26 - i * 3.4} 0 0 1 ${52 - i * 6.8} 0`} fill="none" stroke={c} strokeWidth="3.6" />
          ))}
          <g fill="#fff">
            <circle cx="10" cy="48" r="6" /><circle cx="17" cy="47" r="7" /><circle cx="6" cy="51" r="4.5" /><rect x="5" y="49" width="17" height="7" rx="3.5" />
            <circle cx="54" cy="48" r="6" /><circle cx="47" cy="47" r="7" /><circle cx="58" cy="51" r="4.5" /><rect x="42" y="49" width="17" height="7" rx="3.5" />
          </g>
          <path d="M5 55.5h17M42 55.5h17" stroke="#c9d6e3" strokeWidth="1.4" />
        </>
      );
    case 'welldone':
      return (
        <>
          <defs><radialGradient id={g('a')} cx=".4" cy=".35" r=".75"><stop offset="0" stopColor="#5fc1cc" /><stop offset="1" stopColor="#1f5a63" /></radialGradient></defs>
          <path d="M22 40 15 60l8-4 5 7 4-21zM42 40l7 20-8-4-5 7-4-21z" fill="#e9a23b" stroke="#b97812" strokeWidth=".8" />
          {Array.from({ length: 16 }, (_, i) => <circle key={i} cx="32" cy="9" r="5" fill="#2a7c86" transform={`rotate(${i * 22.5} 32 28)`} />)}
          <circle cx="32" cy="28" r="17" fill={u('a')} />
          <circle cx="32" cy="28" r="13.5" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="1" strokeDasharray="2 2" />
          <text x="32" y="26.5" textAnchor="middle" fontFamily="Georgia, serif" fontWeight="700" fontSize="8.5" fill="#fff">WELL</text>
          <text x="32" y="35" textAnchor="middle" fontFamily="Georgia, serif" fontWeight="700" fontSize="8.5" fill="#fff">DONE</text>
        </>
      );
    case 'flower':
      return (
        <>
          <defs><radialGradient id={g('a')} cx=".5" cy=".2" r=".9"><stop offset="0" stopColor="#ffe0ec" /><stop offset="1" stopColor="#f46f9c" /></radialGradient>
            <radialGradient id={g('c')} cx=".4" cy=".35" r=".7"><stop offset="0" stopColor="#ffe36b" /><stop offset="1" stopColor="#e09400" /></radialGradient></defs>
          {Array.from({ length: 8 }, (_, i) => <ellipse key={i} cx="32" cy="15" rx="8" ry="13" fill={u('a')} stroke="#e0507f" strokeWidth=".6" transform={`rotate(${i * 45} 32 32)`} />)}
          <circle cx="32" cy="32" r="9" fill={u('c')} />
          {Array.from({ length: 9 }, (_, i) => <circle key={'d' + i} cx={32 + Math.cos(i * 0.7) * 5} cy={32 + Math.sin(i * 0.7) * 5} r=".9" fill="#a86400" />)}
        </>
      );
    case 'moon':
      return (
        <>
          <defs><linearGradient id={g('a')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff4bf" /><stop offset=".6" stopColor="#f5cf5a" /><stop offset="1" stopColor="#c99a1c" /></linearGradient></defs>
          <path d="M38 6a26 26 0 1 0 20 40A21 21 0 1 1 38 6z" fill={u('a')} />
          <path d="M22 34c2 2 5 2 7 0" fill="none" stroke="#7a5a00" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M18 40c3.5 3 8 3.2 11.5.5" fill="none" stroke="#7a5a00" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="16" cy="44" r="2.6" fill="#ff8a6b" opacity=".4" />
          <path d="M50 10l1.4 3.2 3.4.4-2.6 2.2.8 3.4-3-1.8-3 1.8.8-3.4-2.6-2.2 3.4-.4zM56 26l.9 2 2.1.3-1.6 1.4.5 2.1-1.9-1.1-1.9 1.1.5-2.1-1.6-1.4 2.1-.3z" fill="#ffd94d" />
        </>
      );
    case 'mango':
      return (
        <>
          <defs><radialGradient id={g('a')} cx=".35" cy=".35" r=".8"><stop offset="0" stopColor="#ffe05a" /><stop offset=".5" stopColor="#ffa726" /><stop offset="1" stopColor="#e2541f" /></radialGradient>
            <linearGradient id={g('l')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8ad66a" /><stop offset="1" stopColor="#2c8a3c" /></linearGradient></defs>
          <path d="M36 14c12 2 20 13 18 26-2 12-12 19-24 18C16 57 9 46 11 34c2-14 13-22 25-20z" fill={u('a')} />
          <path d="M34 14c2-5 8-9 16-8-2 7-8 10-16 8z" fill={u('l')} /><path d="M34 14c4-2 10-5 16-8" stroke="#1f6b2a" strokeWidth="1" />
          <path d="M33 15c0-3 0-6 1.5-8" fill="none" stroke="#6b4a1f" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="22" cy="28" rx="5" ry="8" fill="#fff" opacity=".35" transform="rotate(25 22 28)" />
        </>
      );
  }
}

export function Sticker({ id, size = 64, lifted = false, className }: { id: StickerId; size?: number; lifted?: boolean; className?: string }) {
  const uidv = useId().replace(/:/g, '');
  const g = (n: string) => `${uidv}${n}`;
  const u = (n: string) => `url(#${uidv}${n})`;
  return (
    <svg width={size} height={size} viewBox="-6 -6 76 76" aria-hidden="true" className={className} style={{ overflow: 'visible', display: 'block' }}>
      <defs>
        {/* the die-cut: grow the drawing's outline into a white rim, then shade it */}
        <filter id={g('cut')} x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
          <feMorphology in="SourceAlpha" operator="dilate" radius="3.4" result="grow" />
          <feGaussianBlur in="grow" stdDeviation=".5" result="soft" />
          <feComponentTransfer in="soft" result="rim"><feFuncA type="linear" slope="3" /></feComponentTransfer>
          <feFlood floodColor="#fdfcf8" /><feComposite in2="rim" operator="in" result="white" />
          <feGaussianBlur in="rim" stdDeviation={lifted ? 3.2 : 1.1} result="sb" />
          <feOffset in="sb" dx={lifted ? 1.5 : 0.6} dy={lifted ? 5 : 1.4} result="so" />
          <feFlood floodColor="#2a2016" floodOpacity={lifted ? 0.32 : 0.38} /><feComposite in2="so" operator="in" result="shadow" />
          <feMerge><feMergeNode in="shadow" /><feMergeNode in="white" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        {/* light catching the vinyl from the top left */}
        <linearGradient id={g('gloss')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".42" /><stop offset=".38" stopColor="#fff" stopOpacity=".08" /><stop offset=".4" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id={g('m')}><g filter={`url(#${g('cut')})`}><Art id={id} u={() => '#fff'} g={n => g('mk' + n)} /></g></mask>
      </defs>
      <g filter={`url(#${g('cut')})`}><Art id={id} u={u} g={g} /></g>
      <rect x="-6" y="-6" width="76" height="76" fill={`url(#${g('gloss')})`} mask={`url(#${g('m')})`} />
    </svg>
  );
}
