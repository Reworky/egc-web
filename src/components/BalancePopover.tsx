'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/useAuth';
import Balances from '@/components/Balances';
import './quests-top.css';

/** Капсулы баланса в шапке: по клику открывается окно с балансами. */
export default function BalancePopover() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [open]);

  if (!user) return null;
  const rubOn = (user.sponsorBalanceEnabled || (user.sponsorCoins ?? 0) > 0) && user.sponsorCoins !== undefined;
  const rub = user.sponsorCoins ?? 0;

  return (
    <div className="relative" onClick={e => e.stopPropagation()}>
      <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open} aria-label="Баланс" className="cursor-pointer">
        <Balances variant="pills" coins={user.coins} rubleUnits={rubOn ? rub : null} />
      </button>
      {open && (
        <div className="bal-pop">
          <b className="bal-pop-title">Твой баланс</b>
          <Balances variant="rows" coins={user.coins} rubleUnits={rubOn ? rub : null} />
          <Link href="/cashout" onClick={() => setOpen(false)} className="hm-btn hm-btn-main" style={{ display: 'block', textAlign: 'center' }}>Вывод</Link>
        </div>
      )}
    </div>
  );
}
