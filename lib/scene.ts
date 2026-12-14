/**
 * What the month's photo slot shows while the photo loads, or offline: plain warm paper tones,
 * one pair per month, with a soft light from the top-left. No drawing, so it can never clash
 * with the photo that fades in over it.
 */
const TONES = [
  ['#d9e3e6', '#efe7da'], ['#e4dbe6', '#f3ece4'], ['#d6e6dc', '#f1efe2'], ['#f1dcd3', '#f6efe4'],
  ['#dfe9d2', '#f3f1e0'], ['#cfe3e6', '#eef1e6'], ['#d3e6e0', '#f5efdc'], ['#f2d9c2', '#f8ecdc'],
  ['#ecd9c4', '#f6ecdf'], ['#ebcfb6', '#f6e7d6'], ['#d9d6d2', '#efe9e1'], ['#dfd4cf', '#f4ebe2'],
];

export function paperFallback(month: number): string {
  const [a, b] = TONES[((month % 12) + 12) % 12];
  return `radial-gradient(120% 140% at 15% 0%, #ffffff66, transparent 60%), linear-gradient(160deg, ${a}, ${b})`;
}
