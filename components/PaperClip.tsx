/** A steel paper clip: bent wire with a highlight along it and a soft shadow on the paper. */
export function PaperClip({ className, gold = false }: { className?: string; gold?: boolean }) {
  const id = gold ? 'clip-gold' : 'clip-steel';
  const wire = 'M8 52V13a4.5 4.5 0 0 1 9 0v34a7.5 7.5 0 0 1-15 0V8.5a10.5 10.5 0 0 1 21 0V40';
  return (
    <svg aria-hidden="true" width="26" height="60" viewBox="0 0 26 60" className={className} style={{ overflow: 'visible', filter: 'drop-shadow(1.5px 2.5px 1.5px rgba(40,25,10,.35))' }}>
      <defs>
        <linearGradient id={id} x1="0" x2="1" y1="0" y2="0.15">
          {gold
            ? <><stop offset="0" stopColor="#8a5a12" /><stop offset=".4" stopColor="#f7d488" /><stop offset=".6" stopColor="#b8801f" /><stop offset="1" stopColor="#f0c86a" /></>
            : <><stop offset="0" stopColor="#6c675f" /><stop offset=".35" stopColor="#f5f3ee" /><stop offset=".6" stopColor="#9c968c" /><stop offset="1" stopColor="#e6e3dc" /></>}
        </linearGradient>
      </defs>
      <path d={wire} fill="none" stroke={`url(#${id})`} strokeWidth="2.6" strokeLinecap="round" />
      <path d={wire} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth=".7" strokeLinecap="round" transform="translate(-.5 -.5)" />
    </svg>
  );
}
