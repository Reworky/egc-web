import { redirect } from 'next/navigation';
import ShopHub from '@/components/ShopHub';
import { SHOP_ENABLED } from '@/lib/shop';

export default function ShopPage() {
  if (!SHOP_ENABLED) redirect('/');
  return <ShopHub />;
}
