'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, Wallet } from '@/lib/api';
import { useAuth } from '@/lib/useAuth';
import { money } from '@/lib/money';
import SponsorTab from '@/components/SponsorTab';
import QuestModal from '@/components/QuestModal';
import GuestCashout from '@/components/GuestCashout';

const CARD_STATUS: Record<string, string> = { PAID: 'Подтверждена', ORDERED: 'Ждём банк', DRAFT: 'Взято', DECLINED: 'Не подтверждена' };

/** «Увеличить лимит»: задания банков, игр и сервисов и статусы карт игрока. */
export default function LimitPage() {
  const { user, loading } = useAuth();
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const reload = useCallback(() => { api.wallet().then(setWallet).catch(() => {}); }, []);
  useEffect(() => { if (user) reload(); }, [user, reload]);

  if (!loading && !user) return <GuestCashout />;
  const cards = wallet?.cards ?? [];

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-5">
      <Link href="/cashout" className="text-sm font-bold" style={{ color: 'var(--accent2)' }}>‹ Назад к выводу</Link>
      <h1 className="font-gaming text-3xl text-white">Увеличить лимит</h1>
      {wallet && <p style={{ color: 'var(--muted)' }}>Сейчас лимит вывода: <b className="text-white">{money((wallet.withdrawBudgetRub ?? 0) * 100)}</b></p>}
      {cards.length > 0 && (
        <div className="hm-panel space-y-2 text-sm">
          <b className="text-white">Мои карты</b>
          {cards.map(c => (
            <div key={c.key} className="flex justify-between gap-3">
              <span style={{ color: 'var(--muted)' }}>{c.label}</span>
              <span className="text-white text-right">{CARD_STATUS[c.status] ?? c.status}{c.status !== 'DECLINED' ? ` · +${c.rub.toLocaleString('ru-RU')} ₽` : ''}</span>
            </div>
          ))}
        </div>
      )}
      <SponsorTab />
      <QuestModal onClosed={reload} />
    </div>
  );
}
