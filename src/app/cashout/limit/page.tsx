'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, peekGet, Wallet } from '@/lib/api';
import { useAuth } from '@/lib/useAuth';
import { money } from '@/lib/money';
import { readMine, saveMine } from '@/lib/liveCache';
import SponsorTab from '@/components/SponsorTab';
import QuestModal from '@/components/QuestModal';
import GuestCashout from '@/components/GuestCashout';

/** «Увеличить лимит»: задания банков, игр и сервисов. */
export default function LimitPage() {
  const { user, loading } = useAuth();
  // Лимит виден сразу из прошлого ответа: /api/wallet считается долго, свежее число подменит сохранённое следом
  const [budget, setBudget] = useState<number | null>(null);
  const reload = useCallback(() => {
    api.wallet().then(w => { const rub = w.withdrawBudgetRub ?? 0; setBudget(rub); saveMine('budget', rub); }).catch(() => {});
  }, []);
  useEffect(() => {
    if (!localStorage.getItem('egc_token')) return;
    const saved = peekGet<Wallet>('/api/wallet')?.withdrawBudgetRub ?? readMine<number>('budget');
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved != null) setBudget(saved);
    reload(); // не ждём проверки входа: токен уже есть, запросы идут параллельно
  }, [reload]);

  if (!loading && !user) return <GuestCashout />;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-5">
      <Link href="/cashout" className="text-sm font-bold" style={{ color: 'var(--accent2)' }}>‹ Назад к выводу</Link>
      <h1 className="font-gaming text-3xl text-white">Увеличить лимит</h1>
      <p style={{ color: 'var(--muted)' }}>Сейчас лимит вывода: <b className="text-white">{budget === null ? '…' : money(budget * 100)}</b></p>
      <Link href="/cashout?tab=limit" className="text-sm font-bold inline-block" style={{ color: 'var(--accent2)' }}>Мои взятые квесты ›</Link>
      <SponsorTab />
      <QuestModal onClosed={reload} />
    </div>
  );
}
