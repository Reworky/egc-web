'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, Wallet } from '@/lib/api';
import { useAuth } from '@/lib/useAuth';
import { money } from '@/lib/money';
import SponsorTab from '@/components/SponsorTab';
import QuestModal from '@/components/QuestModal';
import GuestCashout from '@/components/GuestCashout';

/** «Увеличить лимит»: задания банков, игр и сервисов и статусы карт игрока. */
export default function LimitPage() {
  const { user, loading } = useAuth();
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const reload = useCallback(() => { api.wallet().then(setWallet).catch(() => {}); }, []);
  useEffect(() => { if (user) reload(); }, [user, reload]);

  if (!loading && !user) return <GuestCashout />;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-5">
      <Link href="/cashout" className="text-sm font-bold" style={{ color: 'var(--accent2)' }}>‹ Назад к выводу</Link>
      <h1 className="font-gaming text-3xl text-white">Увеличить лимит</h1>
      {wallet && <p style={{ color: 'var(--muted)' }}>Сейчас лимит вывода: <b className="text-white">{money((wallet.withdrawBudgetRub ?? 0) * 100)}</b></p>}
      <Link href="/cashout?tab=limit" className="text-sm font-bold inline-block" style={{ color: 'var(--accent2)' }}>Мои взятые квесты ›</Link>
      <SponsorTab />
      <QuestModal onClosed={reload} />
    </div>
  );
}
