'use client';
import { useId } from 'react';

/*
 * Small drawn objects for special days: a lit clay diya for Diwali, powder colours for Holi,
 * a kite for Sankranti, a marigold for pujas, the tricolour for national days, a crescent for Eid,
 * a star for Christmas and a candle-lit cake for birthdays. Each is shaded like the real thing.
 */

export type MarkKind = 'diya' | 'colours' | 'kite' | 'marigold' | 'flag' | 'crescent' | 'star' | 'rakhi' | 'cake';

const RULES: [RegExp, MarkKind][] = [
  [/diwali|deepavali|dhanteras|kali puja|naraka/i, 'diya'],
  [/holi\b|holika|dhulandi/i, 'colours'],
  [/sankranti|pongal|lohri|uttarayan|bihu/i, 'kite'],
  [/raksha|rakhi|bhai dooj|bhaiya dooj/i, 'rakhi'],
  [/independence|republic|gandhi jayanti/i, 'flag'],
  [/\beid\b|ramadan|ramzan|bakrid|muharram|milad/i, 'crescent'],
  [/christmas/i, 'star'],
  [/ganesh|navratri|dussehra|durga|janmashtami|ram navami|onam|karva|chhath|vasant|basant|maha shivaratri|shivratri|ugadi|gudi|vishu|guru nanak|mahavir|buddha|baisakhi|vaisakhi|hanuman/i, 'marigold'],
];

export function festivalKind(name: string): MarkKind | null {
  for (const [re, k] of RULES) if (re.test(name)) return k;
  return null;
}

export function Mark({ kind, size = 16, className }: { kind: MarkKind; size?: number; className?: string }) {
  const id = useId().replace(/:/g, '');
  const g = (n: string) => `${id}${n}`;
  const u = (n: string) => `url(#${id}${n})`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className} style={{ flex: 'none', filter: 'drop-shadow(0 .6px .5px #0000004d)', overflow: 'visible' }}>
      {kind === 'diya' && (
        <>
          <defs>
            <radialGradient id={g('glow')}><stop offset="0" stopColor="#ffd36b" stopOpacity=".85" /><stop offset="1" stopColor="#ffb02e" stopOpacity="0" /></radialGradient>
            <linearGradient id={g('clay')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d9793a" /><stop offset=".55" stopColor="#a54b1d" /><stop offset="1" stopColor="#6e2c0e" /></linearGradient>
            <linearGradient id={g('fl')} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ff7a00" /><stop offset=".5" stopColor="#ffc531" /><stop offset="1" stopColor="#fff6c9" /></linearGradient>
          </defs>
          <circle cx="12" cy="8" r="8" fill={u('glow')} />
          <path d="M12 3.2c1.9 2.3 2.4 4 1.6 5.4-.4.7-1 1-1.6 1s-1.2-.3-1.6-1c-.8-1.4-.3-3.1 1.6-5.4z" fill={u('fl')} />
          <path d="M2.5 12.4c2.6 1 5.6 1.4 9.5 1.4s7.3-.6 10-2.2c-.6 4.6-4.6 7.9-10 7.9-4.6 0-8.4-2.8-9.5-7.1z" fill={u('clay')} />
          <path d="M3.4 13c2.4.8 5.1 1.1 8.6 1.1 3.4 0 6.3-.5 8.8-1.6" fill="none" stroke="#f3b27a" strokeWidth=".7" opacity=".8" />
          <circle cx="8" cy="16.4" r=".7" fill="#f7c58e" opacity=".7" /><circle cx="12" cy="17" r=".7" fill="#f7c58e" opacity=".7" /><circle cx="16" cy="16.4" r=".7" fill="#f7c58e" opacity=".7" />
        </>
      )}
      {kind === 'colours' && (
        <>
          <defs>
            {[['p', '#ff5fa2', '#c3236a'], ['y', '#ffd84a', '#d99a00'], ['gr', '#5fd38a', '#1f8f4e'], ['b', '#5aa9ff', '#2160c4']].map(([n, a, b]) => (
              <radialGradient key={n} id={g(n)} cx=".4" cy=".35" r=".7"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></radialGradient>
            ))}
          </defs>
          <path d="M3 15c-.6-3 1.6-5.6 4.2-5.4 1.3-2.4 4.6-2.2 5.3.4 2.6-.2 3.6 2.8 1.8 4.4.6 2.2-1.8 3.8-3.6 2.6-1.8 1.6-4.6.6-4.6-1.6-1.4.6-2.8.2-3.1-.4z" fill={u('p')} />
          <circle cx="16.5" cy="7.5" r="4" fill={u('y')} />
          <circle cx="18" cy="16.5" r="3.6" fill={u('gr')} />
          <circle cx="7.5" cy="6" r="2.4" fill={u('b')} />
          <circle cx="12" cy="20.5" r=".9" fill="#ff5fa2" /><circle cx="21.5" cy="11" r=".7" fill="#ffd84a" /><circle cx="3" cy="9" r=".6" fill="#5fd38a" />
        </>
      )}
      {kind === 'kite' && (
        <>
          <defs>
            <linearGradient id={g('a')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff6b4a" /><stop offset="1" stopColor="#c92f1c" /></linearGradient>
            <linearGradient id={g('b')} x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd34d" /><stop offset="1" stopColor="#e09a00" /></linearGradient>
          </defs>
          <path d="M12 1.5 20 9.5 12 17.5 4 9.5z" fill={u('a')} />
          <path d="M12 1.5 20 9.5 12 9.5z" fill={u('b')} /><path d="M4 9.5 12 17.5 12 9.5z" fill={u('b')} />
          <path d="M12 1.5V17.5M4 9.5h16" stroke="#7a3b14" strokeWidth=".6" />
          <path d="M12 17.5c-1 2 1.5 2.6.2 4.8" fill="none" stroke="#555" strokeWidth=".6" />
          <path d="M11.1 19.4l-1.4-.6.4 1.4zM12.6 21.2l1.5-.3-1 1.1z" fill="#ff6b4a" />
        </>
      )}
      {kind === 'marigold' && (
        <>
          <defs>
            <radialGradient id={g('m')} cx=".5" cy=".45" r=".6"><stop offset="0" stopColor="#ffb42c" /><stop offset=".7" stopColor="#f07d00" /><stop offset="1" stopColor="#b84d00" /></radialGradient>
          </defs>
          {Array.from({ length: 14 }, (_, i) => (
            <ellipse key={i} cx="12" cy="5.2" rx="2.6" ry="4" fill={u('m')} transform={`rotate(${i * (360 / 14)} 12 12)`} />
          ))}
          {Array.from({ length: 9 }, (_, i) => (
            <ellipse key={'i' + i} cx="12" cy="8" rx="2" ry="2.8" fill="#ffa21a" stroke="#c96200" strokeWidth=".3" transform={`rotate(${i * 40 + 20} 12 12)`} />
          ))}
          <circle cx="12" cy="12" r="2.4" fill="#d96a00" /><circle cx="11.4" cy="11.4" r=".9" fill="#ffc35c" opacity=".7" />
        </>
      )}
      {kind === 'flag' && (
        <>
          <defs><linearGradient id={g('sh')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".4" stopColor="#fff" stopOpacity=".35" /><stop offset=".7" stopColor="#000" stopOpacity=".12" /><stop offset="1" stopColor="#fff" stopOpacity=".2" /></linearGradient></defs>
          <rect x="3" y="2" width="1.3" height="20" rx=".6" fill="#8a8a8a" />
          <path d="M4.3 4c3-1 5.4 1 8.4 0s5.3-1 7.3 0v4.4c-2-1-4.3-1-7.3 0s-5.4-1-8.4 0z" fill="#ff9933" />
          <path d="M4.3 8.4c3-1 5.4 1 8.4 0s5.3-1 7.3 0v4.4c-2-1-4.3-1-7.3 0s-5.4-1-8.4 0z" fill="#fff" />
          <path d="M4.3 12.8c3-1 5.4 1 8.4 0s5.3-1 7.3 0v4.4c-2-1-4.3-1-7.3 0s-5.4-1-8.4 0z" fill="#138808" />
          <circle cx="12.2" cy="10.6" r="1.6" fill="none" stroke="#000080" strokeWidth=".55" />
          <path d="M4.3 4c3-1 5.4 1 8.4 0s5.3-1 7.3 0v13.2c-2-1-4.3-1-7.3 0s-5.4-1-8.4 0z" fill={u('sh')} />
        </>
      )}
      {kind === 'crescent' && (
        <>
          <defs><linearGradient id={g('c')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff1b8" /><stop offset=".5" stopColor="#f2c14e" /><stop offset="1" stopColor="#b98317" /></linearGradient></defs>
          <path d="M14.5 2.6A9.6 9.6 0 1 0 21 17.4 8 8 0 1 1 14.5 2.6z" fill={u('c')} />
          <path d="M18.5 6.2l.8 1.8 1.9.2-1.4 1.3.4 1.9-1.7-1-1.7 1 .4-1.9-1.4-1.3 1.9-.2z" fill={u('c')} />
        </>
      )}
      {kind === 'star' && (
        <>
          <defs><radialGradient id={g('s')} cx=".45" cy=".4" r=".65"><stop offset="0" stopColor="#fff6c4" /><stop offset=".55" stopColor="#f5c443" /><stop offset="1" stopColor="#b8810f" /></radialGradient></defs>
          <path d="M12 1.8l2.9 6.4 7 .7-5.2 4.7 1.5 6.9L12 16.9l-6.2 3.6 1.5-6.9-5.2-4.7 7-.7z" fill={u('s')} stroke="#a3720c" strokeWidth=".4" />
          <path d="M12 1.8v15.1M2.1 8.9l9.9 3.5M21.9 8.9 12 12.4M5.8 20.5 12 12.4l6.2 8.1" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth=".4" />
        </>
      )}
      {kind === 'rakhi' && (
        <>
          <defs><radialGradient id={g('r')} cx=".4" cy=".35" r=".7"><stop offset="0" stopColor="#ff8fb1" /><stop offset="1" stopColor="#c2185b" /></radialGradient></defs>
          <path d="M0 12.5c4 .8 6-.6 8-.6M16 11.9c2 0 4 1.4 8 .6" stroke="#d62d2d" strokeWidth="1.2" fill="none" />
          {Array.from({ length: 8 }, (_, i) => <circle key={i} cx="12" cy="6.4" r="2.2" fill={u('r')} transform={`rotate(${i * 45} 12 12)`} />)}
          <circle cx="12" cy="12" r="3" fill="#ffd34d" stroke="#c48a00" strokeWidth=".5" /><circle cx="11.2" cy="11.2" r="1" fill="#fff4c2" />
        </>
      )}
      {kind === 'cake' && (
        <>
          <defs>
            <linearGradient id={g('k')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f8d9b8" /><stop offset="1" stopColor="#c98b5a" /></linearGradient>
            <linearGradient id={g('ic')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd0dd" /><stop offset="1" stopColor="#f08aa8" /></linearGradient>
          </defs>
          <path d="M12 2.2c.9 1.1 1.1 2 .6 2.6a.8.8 0 0 1-1.2 0c-.5-.6-.3-1.5.6-2.6z" fill="#ffb02e" />
          <rect x="11.4" y="5.3" width="1.2" height="4.4" rx=".4" fill="#5aa9ff" />
          <rect x="3.5" y="10" width="17" height="10.5" rx="2" fill={u('k')} />
          <path d="M3.5 12c0-1.1.9-2 2-2h13c1.1 0 2 .9 2 2v1.2c-1 .9-1.8-.6-2.8.3s-1.9-.6-2.9.3-1.9-.6-2.8.3-1.9-.6-2.9.3-1.9-.6-2.8.3S4.4 13.9 3.5 13.2z" fill={u('ic')} />
          <rect x="2.5" y="20" width="19" height="1.6" rx=".8" fill="#e8e3da" />
        </>
      )}
    </svg>
  );
}
