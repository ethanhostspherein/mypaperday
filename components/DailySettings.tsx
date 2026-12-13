'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { LocateFixed, MapPin, X } from 'lucide-react';
import { PopGroup } from './Popover';
import { Seg, cx } from './ui';
import { setPrefs, usePrefs } from '@/lib/prefs';
import { HOLIDAY_COUNTRIES, NEWS_SECTIONS, type Country, type NewsSection, type Place } from '@/lib/sources';

const HINT = 'mt-2 mb-0 text-[13px] leading-snug text-mute text-pretty';
const FIELD = 'min-h-10 w-full rounded-[10px] border border-line bg-panel px-3 text-sm text-ink outline-none transition-[border-color,box-shadow] duration-150 focus:border-acc focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--acc)_20%,transparent)]';

/** Settings for the daily feeds: where the weather is, what the paper prints, whose holidays show. */
export function DailySettings() {
  const { place, units, news, country, observances, sky } = usePrefs();
  return (
    <>
      <PopGroup legend="Weather">
        {place ? (
          <div className="flex min-h-10 items-center gap-2 rounded-[10px] bg-soft py-1.5 pr-1.5 pl-3 text-sm">
            <MapPin size={15} className="shrink-0 text-acc-strong" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">
              <b className="font-semibold">{place.name}</b>
              {place.region && <span className="text-mute">, {place.region}</span>}
            </span>
            <button type="button" aria-label={`Forget ${place.name}`} onClick={() => setPrefs({ place: null })}
              className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-mute hover:bg-panel hover:text-ink">
              <X size={15} />
            </button>
          </div>
        ) : (
          <PlaceSearch onPick={p => setPrefs({ place: p, ...(p.country && p.country in HOLIDAY_COUNTRIES ? { country: p.country as Country } : {}) })} />
        )}
        <Seg id="units" label="Temperature units" options={['c', 'f'] as const} value={units} onChange={u => setPrefs({ units: u })}
          render={u => (u === 'c' ? '°C' : '°F')} className="mt-2" />
        <label className="mt-2.5 flex cursor-pointer items-center gap-2.5 text-sm">
          <input type="checkbox" checked={sky} onChange={e => setPrefs({ sky: e.target.checked })} className="size-4 cursor-pointer accent-[var(--acc-strong)]" />
          Show today’s weather on the calendar photo
        </label>
        <p className={HINT}>Forecast from Open-Meteo, shown on the calendar, the Today card, the diary and the briefing.</p>
      </PopGroup>

      <PopGroup legend="Morning paper">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Sections">
          {(Object.keys(NEWS_SECTIONS) as NewsSection[]).map(s => {
            const on = news.includes(s);
            return (
              <button key={s} type="button" aria-pressed={on}
                onClick={() => setPrefs({ news: on ? news.filter(x => x !== s) : [...news, s] })}
                className={cx('min-h-9 cursor-pointer rounded-full border px-3 text-[13px] font-medium transition-colors duration-150',
                  on ? 'border-ink bg-ink text-panel' : 'border-line bg-panel text-mute hover:text-ink')}>
                {NEWS_SECTIONS[s].name}
              </button>
            );
          })}
        </div>
        <p className={HINT}>{news.length ? `From ${[...new Set(news.map(s => NEWS_SECTIONS[s].source))].join(', ')}, plus Wikipedia’s “on this day”.` : 'No sections chosen, so the paper is hidden.'}</p>
      </PopGroup>

      <PopGroup legend="Holidays">
        <select aria-label="Country" value={country ?? ''} onChange={e => setPrefs({ country: (e.target.value || null) as Country | null })} className={cx(FIELD, 'cursor-pointer')}>
          <option value="">Don’t show holidays</option>
          {(Object.keys(HOLIDAY_COUNTRIES) as Country[]).sort((a, b) => HOLIDAY_COUNTRIES[a][0].localeCompare(HOLIDAY_COUNTRIES[b][0])).map(c => (
            <option key={c} value={c}>{HOLIDAY_COUNTRIES[c][0]}</option>
          ))}
        </select>
        {country && (
          <label className="mt-2.5 flex cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" checked={observances} onChange={e => setPrefs({ observances: e.target.checked })} className="size-4 cursor-pointer accent-[var(--acc-strong)]" />
            Also show festivals and observances
          </label>
        )}
      </PopGroup>
    </>
  );
}

/** Type a city, pick one of the matches; or use this device's location. */
function PlaceSearch({ onPick }: { onPick: (p: Place) => void }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Place[]>([]);
  const [state, setState] = useState<'idle' | 'busy' | 'none' | 'error' | 'denied'>('idle');
  const listId = useId();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    clearTimeout(timer.current);
    const term = q.trim();
    if (term.length < 2) { setHits([]); setState('idle'); return; }
    const ctl = new AbortController();
    timer.current = setTimeout(async () => {
      setState('busy');
      try {
        const res = await fetch(`/api/place?q=${encodeURIComponent(term)}`, { signal: ctl.signal });
        const list: Place[] = res.ok ? await res.json() : [];
        if (!res.ok) throw new Error();
        setHits(list);
        setState(list.length ? 'idle' : 'none');
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setState('error');
      }
    }, 280);
    return () => { clearTimeout(timer.current); ctl.abort(); };
  }, [q]);

  const locate = () => {
    if (!navigator.geolocation) return setState('error');
    setState('busy');
    navigator.geolocation.getCurrentPosition(
      pos => onPick({ name: 'My location', lat: +pos.coords.latitude.toFixed(3), lon: +pos.coords.longitude.toFixed(3) }),
      () => setState('denied'),
      { timeout: 10000, maximumAge: 3600e3 },
    );
  };

  return (
    <div>
      <div className="flex gap-2">
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Your city" aria-label="City for the weather"
          aria-controls={listId} autoComplete="off" className={FIELD} />
        <button type="button" onClick={locate} aria-label="Use my location" title="Use my location"
          className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-[10px] border border-line bg-panel text-ink transition-colors hover:bg-soft">
          <LocateFixed size={16} />
        </button>
      </div>
      <ul id={listId} className="m-0 mt-1.5 grid list-none gap-0.5 p-0" aria-live="polite">
        {hits.map(p => (
          <li key={`${p.lat},${p.lon}`}>
            <button type="button" onClick={() => onPick(p)}
              className="flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-lg border-0 bg-transparent px-2.5 text-left text-sm hover:bg-soft">
              <MapPin size={14} className="shrink-0 text-mute" aria-hidden="true" />
              <span className="truncate"><b className="font-semibold">{p.name}</b><span className="text-mute">{[p.region, p.country].filter(Boolean).map(s => `, ${s}`).join('')}</span></span>
            </button>
          </li>
        ))}
      </ul>
      {state !== 'idle' && (
        <p className={HINT}>
          {state === 'busy' ? 'Looking…' : state === 'none' ? 'No town by that name.' : state === 'denied' ? 'Location is blocked for this site. Type a city instead.' : 'Couldn’t search just now. Check the connection.'}
        </p>
      )}
    </div>
  );
}
