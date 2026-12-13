import { seeded } from './dates';

// One palette per month: sky top, sky bottom, sun, far ridge, mid ridge, near ridge, snow
const PALETTES = [
  ['#bcd7ee', '#eef3f6', '#fffaf0', '#a9bfd4', '#7593b0', '#45607c', '#ffffff'],
  ['#c9d3ea', '#f3eef2', '#fff6e8', '#b1b6d2', '#8088ac', '#4c5378', '#ffffff'],
  ['#bfe0e6', '#f1f5e8', '#fff1c9', '#a7c9c3', '#79a69c', '#4a7a6c', '#ffffff'],
  ['#ffd9d0', '#fdf3e4', '#fff0b8', '#c6c0d8', '#9a93bd', '#5f5b8a', '#ffffff'],
  ['#bfe6f5', '#f6f7e3', '#ffe37a', '#9fcdb8', '#5fae8c', '#2f7a5d', '#ffffff'],
  ['#8fd3f0', '#e9f7f2', '#ffd34d', '#8ec5c2', '#4f9e9a', '#236b67', '#ffffff'],
  ['#7ec6ec', '#fff3d6', '#ffc94a', '#9cc79a', '#5c9e62', '#2e6b3a', '#ffffff'],
  ['#ffc48a', '#ffe9c7', '#ff8a4c', '#d89b86', '#b0685c', '#6e3a3c', '#ffe8d8'],
  ['#f7c59f', '#fbeedd', '#ff9f5a', '#c9a98a', '#9a7b5f', '#5a4636', '#ffffff'],
  ['#f5a96b', '#fde5cc', '#ffefc2', '#d48d6a', '#a65a43', '#5e2f2a', '#ffffff'],
  ['#a9b7c9', '#e9e2da', '#ffe0b8', '#9aa3b0', '#6c7584', '#3e4552', '#ffffff'],
  ['#f6b38a', '#fbe3d2', '#ff6b4a', '#a5b4c8', '#6f86a6', '#3c4f6e', '#ffffff'],
];

const W = 800;
const H = 260;

/**
 * Draws the illustrated alpine banner for a month as SVG markup.
 * Everything is generated from numbers, so it is safe to inject.
 */
export function sceneSvg(year: number, month: number): string {
  const R = seeded(year * 12 + month + 7);
  const [s1, s2, sun, far, mid, near, snow] = PALETTES[month];

  const ridge = (base: number, amp: number, n: number, fill: string, caps: boolean) => {
    const step = W / n;
    const pts: [number, number][] = [];
    for (let i = -1; i <= n + 1; i++) {
      const peak = i % 2 !== 0;
      pts.push([i * step + (R() - 0.5) * step * 0.5, peak ? base - amp * (0.55 + R() * 0.45) : base - amp * R() * 0.2]);
    }
    const d = `M-40 ${H}` + pts.map(p => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('') + `L${W + 40} ${H}Z`;
    let cap = '';
    if (caps) {
      for (let i = 1; i < pts.length - 1; i++) {
        const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
        if (b[1] >= a[1] || b[1] >= c[1]) continue;
        const t = 0.26 + R() * 0.1;
        const L = [b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t];
        const Rr = [b[0] + (c[0] - b[0]) * t, b[1] + (c[1] - b[1]) * t];
        const zig = [0, 1, 2, 3].map(k => {
          const f = (k + 1) / 5;
          return [L[0] + (Rr[0] - L[0]) * f, L[1] + (Rr[1] - L[1]) * f + (k % 2 ? -6 : 5)];
        });
        cap += `<path d="M${b[0]} ${b[1]}L${L[0]} ${L[1]}${zig.map(p => `L${p[0]} ${p[1]}`).join('')}L${Rr[0]} ${Rr[1]}Z" fill="${snow}" opacity=".95"/>`;
      }
    }
    return `<path d="${d}" fill="${fill}"/>${cap}`;
  };

  const sx = 420 + R() * 320;
  const sy = 70 + R() * 40;
  const sr = month >= 4 && month <= 7 ? 40 : 30;

  let clouds = '';
  for (let i = 0; i < 3; i++) {
    const cx = R() * W, cy = 40 + R() * 70, w = 50 + R() * 50;
    clouds += `<g fill="#fff" opacity=".75"><ellipse cx="${cx}" cy="${cy}" rx="${w}" ry="10"/><ellipse cx="${cx + w * 0.2}" cy="${cy - 8}" rx="${w * 0.45}" ry="13"/></g>`;
  }

  let trees = '';
  for (let i = 0; i < 26; i++) {
    const x = R() * W, h = 18 + R() * 30, b = H - 4 - R() * 16;
    trees += `<path d="M${x} ${b - h}l${h * 0.32} ${h * 0.55}h-${h * 0.14}l${h * 0.24} ${h * 0.45}h-${h * 0.84}l${h * 0.24} -${h * 0.45}h-${h * 0.14}z" fill="${near}" opacity=".9"/>`;
  }

  let birds = '';
  if (month >= 3 && month <= 8) {
    for (let i = 0; i < 3; i++) {
      const x = 120 + R() * 260, y = 90 + R() * 40;
      birds += `<path d="M${x} ${y}q5 -6 10 0q5 -6 10 0" stroke="#2a3a4a" stroke-width="2" fill="none" opacity=".55"/>`;
    }
  }

  let flakes = '';
  if (month <= 1 || month >= 10) {
    for (let i = 0; i < 40; i++) {
      flakes += `<circle cx="${(R() * W).toFixed(0)}" cy="${(R() * H * 0.8).toFixed(0)}" r="${(1 + R() * 1.6).toFixed(1)}" fill="#fff" opacity=".8"/>`;
    }
  }

  const id = `sky-${year}-${month}`;
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s1}"/><stop offset="1" stop-color="${s2}"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="url(#${id})"/>
<circle cx="${sx}" cy="${sy}" r="${sr + 16}" fill="${sun}" opacity=".35"/><circle cx="${sx}" cy="${sy}" r="${sr}" fill="${sun}"/>
${clouds}${birds}${ridge(H * 0.62, 110, 9, far, true)}${ridge(H * 0.8, 95, 7, mid, true)}${ridge(H * 0.98, 60, 11, near, false)}${trees}${flakes}`;
}

export const SCENE_VIEWBOX = `0 0 ${W} ${H}`;

/**
 * Ragged top edge for a page torn off the pad, as a CSS clip-path polygon.
 * Points march across the width with a small random drop, like real paper.
 */
export function tearOutline(seed: number): string {
  const R = seeded(seed * 9301 + 49297);
  const pts: string[] = [];
  // The rip runs just below the ring holes (which sit 9–17px down), so the holes stay on the pad.
  for (let x = 0; x <= 100; x += 1.2 + R() * 1.6) pts.push(`${x.toFixed(2)}% ${(20 + R() * 7).toFixed(1)}px`);
  pts.push(`100% ${(21 + R() * 5).toFixed(1)}px`, '100% 100%', '0% 100%');
  return `polygon(${pts.join(',')})`;
}
