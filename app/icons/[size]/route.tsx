import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';
export function generateStaticParams() {
  return [{ size: '192' }, { size: '512' }, { size: '180' }];
}

/** App icon: a red calendar page with a white mountain, drawn at install sizes. */
export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size: raw } = await params;
  const size = [180, 192, 512].includes(Number(raw)) ? Number(raw) : 192;
  return new ImageResponse(
    (
      <div style={{ width: size, height: size, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#e8553d' }}>
        <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 32 32">
          <rect x="3" y="6" width="26" height="23" rx="5" fill="#fffdf9" />
          <path d="M3 13h26" stroke="#e8553d" strokeWidth="1.6" />
          <path d="M6 27l7-8 4 4 3-3 6 7z" fill="#3c4f6e" />
          <path d="M13 19l1.6 1.8-1.6.6-1.6-.6z" fill="#fff" />
          <circle cx="22.5" cy="17.5" r="2.2" fill="#ffb37a" />
          <rect x="9" y="3" width="3" height="7" rx="1.5" fill="#2a241d" />
          <rect x="20" y="3" width="3" height="7" rx="1.5" fill="#2a241d" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
