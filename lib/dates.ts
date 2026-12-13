export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const pad = (n: number) => String(n).padStart(2, '0');

/** Local-date key, YYYY-MM-DD. Never toISOString: that is UTC. */
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** 0 = Monday … 6 = Sunday */
export const dowIndex = (d: Date) => (d.getDay() + 6) % 7;

export const startOfWeek = (d: Date) => addDays(d, -dowIndex(d));

export const todayKey = () => dateKey(new Date());

export const shortDate = (k: string) => {
  const d = parseKey(k);
  return `${DOW[dowIndex(d)]} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
};

export const fmtTimer = (s: number) => {
  const t = Math.max(0, Math.ceil(s));
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
};

/** Seeded random (mulberry32): the same month always draws the same scene and torn edge. */
export const seeded = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
