'use client';

import { useState } from 'react';
import ShopHub from '@/components/ShopHub';
import Friends from '@/components/Friends';
import WheelPage from '@/app/wheel/page';

type Tab = 'shop' | 'wheel' | 'friends';
const TABS: { id: Tab; label: string }[] = [
  { id: 'shop', label: 'Магазин' },
  { id: 'wheel', label: 'Колесо' },
  { id: 'friends', label: 'Друзья' },
];

function tabFromUrl(): Tab {
  if (typeof window === 'undefined') return 'shop';
  const t = new URLSearchParams(window.location.search).get('tab');
  return TABS.some(x => x.id === t) ? (t as Tab) : 'shop';
}

/** «Награды»: куда потратить заработанное и как получить больше. Одна страница, три вкладки, как «Квесты». */
export default function RewardsHub() {
  const [tab, setTab] = useState<Tab>(tabFromUrl);

  function pick(t: Tab) {
    setTab(t);
    const url = new URL(window.location.href);
    if (t === 'shop') url.searchParams.delete('tab'); else url.searchParams.set('tab', t);
    window.history.replaceState(null, '', url);
  }

  return (
    <div>
      <div className="max-w-6xl mx-auto px-4 pt-6">
        <div className="inline-flex gap-1 p-1 rounded-2xl" style={{ background: 'var(--bg2)', border: '1px solid var(--border)' }}>
          {TABS.map(t => (
            <button key={t.id} onClick={() => pick(t.id)} className="px-5 py-2.5 rounded-xl text-sm font-bold transition-colors"
              style={tab === t.id ? { background: 'var(--bg3)', color: 'var(--accent2)' } : { color: '#fff' }}>
              {t.label}
            </button>
          ))}
        </div>
      </div>
      {tab === 'shop' && <ShopHub />}
      {tab === 'wheel' && <WheelPage />}
      {tab === 'friends' && <Friends />}
    </div>
  );
}
