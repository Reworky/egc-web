'use client';

import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/useAuth';

/** Главная в двух видах: гостю презентация клуба, вошедшему игроку кабинет. Оба куска приходят с сервера готовыми, здесь только выбор. */
export default function HomeSwitch({ guest }: { guest: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const hasToken = useSyncExternalStore(() => () => {}, () => !!localStorage.getItem('egc_token'), () => false);

  // Вошедший игрок с главной сразу попадает в «Квесты»: кабинет теперь там
  useEffect(() => { if (user) router.replace('/quests'); }, [user, router]);

  if (user || (loading && hasToken)) return <div className="py-24 text-center" style={{ color: 'var(--muted)' }}>Загрузка...</div>;
  return <>{guest}</>;
}
