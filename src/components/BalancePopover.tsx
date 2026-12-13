'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/useAuth';
import { money } from '@/lib/money';
import Balances from '@/components/Balances';
import './quests-top.css';

const MIN_WITHDRAWAL = 5000;
const ru = (n: number) => n.toLocaleString('ru-RU');

/** Капсулы баланса в шапке: по клику открывается окно с полосами до вывода. */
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
  const bars = [
    { id: 'exc', label: 'EXC', value: user.coins, text: `${ru(Math.min(user.coins, MIN_WITHDRAWAL))} / ${ru(MIN_WITHDRAWAL)} EXC` },
    ...(rubOn ? [{ id: 'rub', label: 'Рубли', value: rub, text: `${money(Math.min(rub, MIN_WITHDRAWAL))} / ${money(MIN_WITHDRAWAL)}` }] : []),
  ];
  const ready = bars.some(b => b.value >= MIN_WITHDRAWAL);

  return (
    <div className="relative" onClick={e => e.stopPropagation()}>
      <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open} aria-label="Баланс" className="cursor-pointer">
        <Balances variant="pills" coins={user.coins} rubleUnits={rubOn ? rub : null} />
      </button>
      {open && (
        <div className="bal-pop">
          <b className="bal-pop-title">Твой баланс</b>
          {bars.map(b => (
            <div key={b.id} className={`qt-bar ${b.id}`}>
              <span className="qt-bar-label">{b.label}</span>
              <div className="hm-xp"><i style={{ width: `${Math.max(3, Math.min(100, Math.round((b.value * 100) / MIN_WITHDRAWAL)))}%` }} /></div>
              <span className="qt-bar-text">{b.text}</span>
            </div>
          ))}
          <p className="bal-pop-note">{ready ? 'Можно выводить' : 'Накопи минимум, чтобы вывести'}</p>
          <Link href="/cashout" onClick={() => setOpen(false)} className="hm-btn hm-btn-main" style={{ display: 'block', textAlign: 'center' }}>Вывод</Link>
        </div>
      )}
    </div>
  );
}
