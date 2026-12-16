import type { Metadata } from 'next';
import { WishlistView } from '@/components/ToolsWishlist';

export const metadata: Metadata = { title: 'Wishlist · MyPaperDay' };

export default function Page() {
  return <WishlistView />;
}
