import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';
export function generateStaticParams() {
  return [{ size: '192' }, { size: '512' }, { size: '180' }];
}

/** App icon: a teal tile with a desk calendar page and a marigold clip, drawn at install sizes. */
export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size: raw } = await params;
  const size = [180, 192, 512].includes(Number(raw)) ? Number(raw) : 192;
  return new ImageResponse(
    (
      <div style={{ width: size, height: size, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1f5a63' }}>
        <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 32 32">
          <rect x="4" y="7" width="24" height="21" rx="3.5" fill="#fffdf8" />
          <path d="M4 13.5h24" stroke="#1f5a63" strokeWidth="1.8" />
          <path d="M10 4v6M22 4v6" stroke="#efe7da" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M18.5 17.5v6.2a2.3 2.3 0 0 0 4.6 0v-7.4a3.6 3.6 0 0 0-7.2 0v6.4" fill="none" stroke="#e9a23b" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M8 18h6M8 22h5" stroke="#c9bda8" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
