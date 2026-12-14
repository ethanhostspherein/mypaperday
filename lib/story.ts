'use client';

/*
 * The share-to-Story picture: a 1080×1920 photo-like image of today's journal page taped to a desk,
 * drawn on a canvas so it can go straight to Instagram or WhatsApp Status.
 */

export type StoryData = {
  weekday: string;
  date: string;
  mood?: { face: string; label: string };
  done: string[];
  open: number;
  line?: string;
  page?: string;
  water?: { n: number; goal: number };
  focus?: number;
  stamps: number;
  /** the stickers on the page, as they look on screen */
  stickers: SVGSVGElement[];
};

const W = 1080, H = 1920;

function family(varName: string, fallback: string) {
  const el = document.createElement('span');
  el.style.fontFamily = `var(${varName}), ${fallback}`;
  document.body.appendChild(el);
  const f = getComputedStyle(el).fontFamily;
  el.remove();
  return f;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const out: string[] = [];
  for (const para of text.split(/\n+/)) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > width && line) { out.push(line); line = word; } else line = next;
    }
    if (line) out.push(line);
  }
  return out;
}

function svgImage(svg: SVGSVGElement): Promise<HTMLImageElement | null> {
  return new Promise(res => {
    const copy = svg.cloneNode(true) as SVGSVGElement;
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    copy.setAttribute('width', '220');
    copy.setAttribute('height', '220');
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }));
    const img = new Image();
    img.onload = () => { res(img); URL.revokeObjectURL(url); };
    img.onerror = () => { res(null); URL.revokeObjectURL(url); };
    img.src = url;
  });
}

function noise(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, amount: number) {
  const img = ctx.getImageData(x, y, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, x, y);
}

export async function makeStory(s: StoryData): Promise<Blob> {
  const hand = family('--font-kalam', 'cursive');
  const serif = family('--font-fraunces', 'Georgia, serif');
  const sans = family('--font-figtree', 'system-ui, sans-serif');
  await Promise.all([`700 64px ${serif}`, `400 46px ${hand}`, `700 46px ${hand}`, `600 30px ${sans}`].map(f => document.fonts.load(f).catch(() => null)));

  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;

  // the desk: warm oak, lit from the top left, with grain
  const desk = ctx.createLinearGradient(0, 0, W, H);
  desk.addColorStop(0, '#c99a66'); desk.addColorStop(0.5, '#b07f4d'); desk.addColorStop(1, '#8a5f35');
  ctx.fillStyle = desk; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.13;
  for (let i = 0; i < 90; i++) {
    const y = Math.random() * H;
    ctx.strokeStyle = Math.random() > 0.5 ? '#5a3a1a' : '#e8c79a';
    ctx.lineWidth = 1 + Math.random() * 3;
    ctx.beginPath(); ctx.moveTo(0, y);
    ctx.bezierCurveTo(W * 0.3, y + Math.random() * 30 - 15, W * 0.7, y + Math.random() * 30 - 15, W, y + Math.random() * 20 - 10);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const vign = ctx.createRadialGradient(W * 0.4, H * 0.35, 200, W / 2, H / 2, H * 0.75);
  vign.addColorStop(0, '#ffffff1a'); vign.addColorStop(1, '#00000059');
  ctx.fillStyle = vign; ctx.fillRect(0, 0, W, H);

  // the page, a touch crooked, with a soft shadow under it
  const px = 110, py = 250, pw = 860, ph = 1360;
  ctx.save();
  ctx.translate(W / 2, py + ph / 2); ctx.rotate(-0.022); ctx.translate(-W / 2, -(py + ph / 2));
  ctx.shadowColor = '#00000066'; ctx.shadowBlur = 50; ctx.shadowOffsetX = 10; ctx.shadowOffsetY = 26;
  ctx.fillStyle = '#fffdf6'; ctx.fillRect(px, py, pw, ph);
  ctx.shadowColor = 'transparent';
  const shade = ctx.createLinearGradient(px, py, px + pw, py + ph);
  shade.addColorStop(0, '#ffffff'); shade.addColorStop(1, '#efe6d4');
  ctx.fillStyle = shade; ctx.globalAlpha = 0.6; ctx.fillRect(px, py, pw, ph); ctx.globalAlpha = 1;

  // ruled lines and the red margin
  const top = py + 300, lh = 58;
  ctx.strokeStyle = '#9dbbd9'; ctx.lineWidth = 2;
  for (let y = top; y < py + ph - 60; y += lh) { ctx.beginPath(); ctx.moveTo(px + 20, y); ctx.lineTo(px + pw - 20, y); ctx.stroke(); }
  ctx.strokeStyle = '#e2706a'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(px + 110, py); ctx.lineTo(px + 110, py + ph); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(px + 118, py); ctx.lineTo(px + 118, py + ph); ctx.stroke();

  // header: weekday, date, mood
  const tx = px + 150;
  ctx.fillStyle = '#6a6155'; ctx.font = `600 30px ${sans}`;
  ctx.fillText(s.weekday.toUpperCase(), tx, py + 120);
  ctx.fillStyle = '#2a2620'; ctx.font = `700 76px ${serif}`;
  ctx.fillText(s.date, tx, py + 205);
  if (s.mood) {
    ctx.font = '96px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
    ctx.fillText(s.mood.face, px + pw - 170, py + 190);
    ctx.fillStyle = '#6a6155'; ctx.font = `400 34px ${hand}`; ctx.textAlign = 'center';
    ctx.fillText(s.mood.label, px + pw - 118, py + 245); ctx.textAlign = 'left';
  }

  // the writing, sat on the lines
  let y = top - 14;
  const write = (text: string, colour = '#25324a', bold = false) => {
    ctx.fillStyle = colour; ctx.font = `${bold ? 700 : 400} 44px ${hand}`;
    ctx.fillText(text, tx, y); y += lh;
  };
  if (s.line) for (const l of wrap(ctx, `“${s.line}”`, pw - 200).slice(0, 2)) write(l, '#25324a', true);
  if (s.done.length) {
    if (s.line) y += lh * 0.3;
    write(`Done today`, '#1f5a63', true);
    for (const d of s.done.slice(0, 5)) {
      ctx.strokeStyle = '#2d6a3e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tx, y - 18); ctx.lineTo(tx + 12, y - 6); ctx.lineTo(tx + 34, y - 36); ctx.stroke();
      ctx.fillStyle = '#25324a'; ctx.font = `400 42px ${hand}`;
      const t = d.length > 34 ? d.slice(0, 33) + '…' : d;
      ctx.fillText(t, tx + 52, y); y += lh;
    }
  }
  if (s.page && y < py + ph - lh * 4) {
    y += lh * 0.3;
    ctx.font = `400 42px ${hand}`;
    const room = Math.floor((py + ph - 220 - y) / lh);
    const lines = wrap(ctx, s.page, pw - 200);
    for (const l of lines.slice(0, room)) write(l === lines[room - 1] && lines.length > room ? l + '…' : l);
  }

  // little stats along the foot of the page
  const stats = [
    s.water && `💧 ${s.water.n}/${s.water.goal} glasses`,
    s.focus ? `⏳ ${s.focus} min focus` : null,
    s.stamps ? `★ ${s.stamps} stamps` : null,
  ].filter(Boolean) as string[];
  ctx.font = `600 30px ${sans}`; ctx.fillStyle = '#6a6155';
  let sx = tx;
  for (const t of stats) { ctx.fillText(t, sx, py + ph - 70); sx += ctx.measureText(t).width + 44; }

  // stickers pressed onto the page
  const imgs = (await Promise.all(s.stickers.slice(0, 3).map(svgImage))).filter(Boolean) as HTMLImageElement[];
  const spots = [[px + pw - 250, py + ph - 330, 0.2], [px + pw - 210, top + 120, -0.15], [px + 140, py + ph - 300, 0.1]];
  imgs.forEach((img, i) => {
    const [x, yy, r] = spots[i];
    ctx.save(); ctx.translate(x + 100, yy + 100); ctx.rotate(r); ctx.drawImage(img, -110, -110, 220, 220); ctx.restore();
  });
  ctx.restore();

  // washi tape holding the page down
  ctx.save();
  ctx.translate(W / 2, py + 6); ctx.rotate(-0.06);
  ctx.fillStyle = '#e9a23bc4';
  ctx.beginPath();
  const tw = 300, th = 74;
  ctx.moveTo(-tw / 2, -th / 2);
  for (let i = 0; i <= 8; i++) ctx.lineTo(-tw / 2 + (i % 2 ? 7 : 0), -th / 2 + (th / 8) * i);
  ctx.lineTo(tw / 2, th / 2);
  for (let i = 8; i >= 0; i--) ctx.lineTo(tw / 2 - (i % 2 ? 7 : 0), -th / 2 + (th / 8) * i);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff30'; ctx.fillRect(-tw / 2 + 8, -th / 2 + 6, tw - 16, 14);
  ctx.restore();

  noise(ctx, 0, 0, W, H, 14);

  // signature
  ctx.fillStyle = '#fff8ec'; ctx.font = `700 46px ${serif}`; ctx.textAlign = 'center';
  ctx.shadowColor = '#00000066'; ctx.shadowBlur = 12;
  ctx.fillText('MyPaperDay', W / 2, H - 140);
  ctx.font = `600 26px ${sans}`; ctx.globalAlpha = 0.8;
  ctx.fillText('mypaperday.com', W / 2, H - 96);

  return new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('No image'))), 'image/png'));
}
