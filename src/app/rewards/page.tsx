import RewardsHub from '@/components/RewardsHub';

import { SHOP_ENABLED } from '@/lib/shop';

export const metadata = { title: `${SHOP_ENABLED ? 'Награды' : 'Друзья'} — EXPERIENCE GAMING CLUB` };

export default function RewardsPage() {
  return <RewardsHub />;
}
