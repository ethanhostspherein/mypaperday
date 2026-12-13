'use client';
import { useEffect, useRef, useState } from 'react';
import { cx } from './ui';
import { useForecast } from '@/lib/daily';
import { usePrefs } from '@/lib/prefs';
import { wmo } from '@/lib/wmo';

/*
 * Today's weather, played over the month photo: rain, drizzle, snow and stars on a canvas,
 * sun glow, drifting clouds, fog and lightning as soft layers. Pauses off-screen and in hidden
 * tabs; under reduced motion it paints one still frame.
 */

export type SkyKind = 'sun' | 'night' | 'partly' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm';
export const SKY_KINDS: SkyKind[] = ['sun', 'night', 'partly', 'cloudy', 'fog', 'drizzle', 'rain', 'snow', 'storm'];

/** WMO code (+ day or night) to the sky we draw. */
export function skyKind(code: number, day: boolean): SkyKind {
  if (code >= 95) return 'storm';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if (code >= 51 && code <= 57) return 'drizzle';
  if (code === 45 || code === 48) return 'fog';
  if (code === 3) return 'cloudy';
  if (code === 1 || code === 2) return day ? 'partly' : 'night';
  return day ? 'sun' : 'night';
}

/** a wash over the whole photo, so the light matches the weather */
const TINT: Record<SkyKind, string> = {
  sun: 'bg-[radial-gradient(120%_90%_at_88%_0%,#ffd88a40,transparent_60%)]',
  partly: 'bg-[radial-gradient(110%_80%_at_88%_0%,#ffe2a030,transparent_55%)]',
  night: 'bg-[linear-gradient(#0b1630a6,#0b163040_70%,transparent)]',
  cloudy: 'bg-[linear-gradient(#5b667340,#5b667314)]',
  fog: 'bg-[linear-gradient(#e8edf140,#e8edf166)]',
  drizzle: 'bg-[linear-gradient(#3c4a5a4d,#3c4a5a1a)]',
  rain: 'bg-[linear-gradient(#26313f73,#26313f2e)]',
  storm: 'bg-[linear-gradient(#141a24a6,#141a2459)]',
  snow: 'bg-[linear-gradient(#dfe8f240,#ffffff26)]',
};

const CLOUDS: Partial<Record<SkyKind, { n: number; tone: string }>> = {
  partly: { n: 2, tone: '#ffffff' },
  cloudy: { n: 4, tone: '#eef1f4' },
  drizzle: { n: 3, tone: '#c9d1da' },
  rain: { n: 3, tone: '#9aa6b3' },
  storm: { n: 4, tone: '#5d6774' },
  snow: { n: 3, tone: '#f4f7fb' },
};

export function WeatherSky({ kind, wind = 0, className }: { kind: SkyKind; wind?: number; className?: string }) {
  const clouds = CLOUDS[kind];
  return (
    <div aria-hidden="true" className={cx('sky pointer-events-none absolute inset-0 overflow-hidden', className)}>
      <div className={cx('absolute inset-0 transition-[background] duration-700', TINT[kind])} />

      {(kind === 'sun' || kind === 'partly') && (
        <>
          {/* slow-turning rays from the top-right corner, and a breathing glow */}
          <div className="absolute -top-[60%] -right-[30%] aspect-square w-[90%] opacity-50 [animation:sky-spin_90s_linear_infinite] [background:repeating-conic-gradient(from_0deg,#fff6d433_0deg_6deg,transparent_6deg_18deg)] [mask-image:radial-gradient(closest-side,#000_20%,transparent)]" />
          <div className="absolute -top-[30%] -right-[10%] aspect-square w-[45%] rounded-full [animation:sky-breathe_7s_ease-in-out_infinite] [background:radial-gradient(closest-side,#fff3c999,#ffd88a33_55%,transparent)]" />
        </>
      )}

      {clouds && Array.from({ length: clouds.n }, (_, i) => (
        // each cloud crosses the whole photo; negative delays put them mid-way at load
        <div key={i} className="absolute inset-0" style={{ animation: `sky-drift ${70 + i * 23}s linear ${-((i * 37) % 70)}s infinite` }}>
          <div
            className="absolute rounded-[50%] blur-[18px]"
            style={{
              top: `${4 + ((i * 19) % 30)}%`,
              width: `${38 + ((i * 13) % 20)}%`,
              height: `${26 + ((i * 7) % 14)}%`,
              opacity: kind === 'partly' ? 0.55 : 0.7,
              background: `radial-gradient(closest-side, ${clouds.tone}, ${clouds.tone}00)`,
            }}
          />
        </div>
      ))}

      {kind === 'fog' && [0, 1, 2].map(i => (
        <div key={i} className="absolute inset-0" style={{ animation: `sky-drift ${110 + i * 40}s linear ${-i * 45}s infinite` }}>
          <div className="absolute h-[34%] w-[120%] blur-[14px]" style={{ top: `${38 + i * 18}%`, background: 'linear-gradient(90deg,#fff0,#ffffffb3 30%,#ffffff99 70%,#fff0)' }} />
        </div>
      ))}

      {kind === 'storm' && <div className="absolute inset-0 bg-[#eef3ff] opacity-0 [animation:sky-flash_9s_linear_infinite]" />}

      {(kind === 'rain' || kind === 'drizzle' || kind === 'storm' || kind === 'snow' || kind === 'night') && <Particles kind={kind} wind={wind} />}
    </div>
  );
}

type P = { x: number; y: number; v: number; s: number; ph: number };

function Particles({ kind, wind }: { kind: SkyKind; wind: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, dpr = 1, ps: P[] = [];
    // rain leans with the wind (km/h), a little at most
    const slant = Math.max(-0.35, Math.min(0.35, (wind / 40) * 0.35)) + 0.08;

    const seed = () => {
      const area = w * h;
      const per = kind === 'storm' ? 1100 : kind === 'rain' ? 1500 : kind === 'drizzle' ? 2600 : kind === 'snow' ? 2400 : 2800;
      const n = Math.min(420, Math.round(area / per));
      ps = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: kind === 'night' ? Math.random() * h * 0.62 : Math.random() * h,
        v: kind === 'snow' ? 18 + Math.random() * 34 : kind === 'drizzle' ? 260 + Math.random() * 120 : kind === 'night' ? 0.6 + Math.random() * 1.6 : 620 + Math.random() * 380,
        s: kind === 'snow' ? 0.8 + Math.random() * 2.2 : kind === 'night' ? 0.4 + Math.random() * 1.1 : kind === 'drizzle' ? 5 + Math.random() * 5 : 10 + Math.random() * 14,
        ph: Math.random() * Math.PI * 2,
      }));
    };

    const size = () => {
      const r = cv.getBoundingClientRect();
      dpr = Math.min(2, devicePixelRatio || 1);
      w = r.width; h = r.height;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    let shoot: { x: number; y: number; t: number } | null = null;
    const draw = (t: number, dt: number) => {
      ctx.clearRect(0, 0, w, h);
      if (kind === 'night') {
        for (const p of ps) {
          const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 0.001 * p.v + p.ph));
          ctx.fillStyle = `rgba(255,255,255,${a * 0.85})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.fill();
        }
        // now and then, a shooting star
        if (!still) {
          if (!shoot && Math.random() < dt / 14000) shoot = { x: w * (0.2 + Math.random() * 0.6), y: h * Math.random() * 0.3, t: 0 };
          if (shoot) {
            shoot.t += dt;
            const k = shoot.t / 700, x = shoot.x + k * 160, y = shoot.y + k * 60;
            const g = ctx.createLinearGradient(x - 60, y - 22, x, y);
            g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(255,255,255,${0.9 * (1 - k)})`);
            ctx.strokeStyle = g; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(x - 60, y - 22); ctx.lineTo(x, y); ctx.stroke();
            if (k >= 1) shoot = null;
          }
        }
        return;
      }
      if (kind === 'snow') {
        ctx.fillStyle = 'rgba(255,255,255,.9)';
        for (const p of ps) {
          p.y += p.v * dt / 1000;
          p.x += Math.sin(t * 0.0009 + p.ph) * 0.35 + wind * 0.004;
          if (p.y > h + 4) { p.y = -4; p.x = Math.random() * w; }
          if (p.x > w + 4) p.x = -4; else if (p.x < -4) p.x = w + 4;
          ctx.globalAlpha = 0.45 + p.s / 6;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        return;
      }
      // rain, drizzle, storm: thin streaks
      ctx.strokeStyle = kind === 'drizzle' ? 'rgba(235,242,250,.38)' : 'rgba(225,235,248,.45)';
      ctx.lineWidth = kind === 'drizzle' ? 0.8 : 1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (const p of ps) {
        p.y += p.v * dt / 1000;
        p.x += p.v * slant * dt / 1000;
        if (p.y > h + p.s) { p.y = -p.s - Math.random() * 40; p.x = Math.random() * (w + 80) - 40; }
        if (p.x > w + 20) p.x -= w + 40;
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.s * slant, p.y - p.s);
      }
      ctx.stroke();
    };

    size();
    const ro = new ResizeObserver(size);
    ro.observe(cv);

    if (still) {
      draw(0, 0);
      return () => ro.disconnect();
    }

    let raf = 0, last = 0, visible = true;
    const loop = (t: number) => {
      const dt = last ? Math.min(50, t - last) : 16;
      last = t;
      draw(t, dt);
      raf = requestAnimationFrame(loop);
    };
    const start = () => { if (!raf && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); else stop(); });
    io.observe(cv);
    const vis = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', vis);
    start();
    return () => { stop(); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', vis); };
  }, [kind, wind]);

  return <canvas ref={ref} className="absolute inset-0 block size-full" />;
}

/**
 * Today's sky, if there is one to draw: needs a city and the "weather effects" setting.
 * `?sky=rain` (any SkyKind) in the address previews an effect without a city.
 */
export function useTodaySky(): { kind: SkyKind; wind: number; temp?: number; code?: number; label?: string; place?: string } | null {
  const { forecast, place } = useForecast();
  const { sky } = usePrefs();
  const [preview, setPreview] = useState<SkyKind | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(location.search).get('sky');
    if (q && (SKY_KINDS as string[]).includes(q)) setPreview(q as SkyKind);
  }, []);
  if (preview) return { kind: preview, wind: 12, label: `Preview: ${preview}` };
  const now = forecast?.now;
  if (!sky || !now) return null;
  return { kind: skyKind(now.code, now.day !== false), wind: now.wind ?? 0, temp: now.temp, code: now.code, label: wmo(now.code).label, place: place?.name };
}
