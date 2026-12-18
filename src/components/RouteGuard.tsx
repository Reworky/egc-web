'use client';

import { usePathname } from 'next/navigation';
import { useSyncExternalStore, type ReactNode } from 'react';
import { useAuth } from '@/lib/useAuth';
import BotLoginButton from '@/components/BotLoginButton';
import PageHead from '@/components/PageHead';
import '@/app/dash.css';

/** Разделы, которые видны только после входа. Гость вместо них получает экран входа (/cashout исключён: у него своя гостевая страница). */
/** Разделы игрока, оформленные в стиле профиля (см. dash.css). */
const DASH = ['/quests', '/shop', '/rewards', '/cashout', '/wheel'];

const MEMBER_ONLY = ['/quests', '/shop', '/wheel', '/rewards'];

export default function RouteGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, loading, error } = useAuth();
  // Есть сохранённый вход: страницу рисуем и начинаем грузить её данные сразу, не ждём ответа про профиль (раньше запросы шли друг за другом). Колесо ждёт профиль (ему нужен игрок). Если вход недействителен, любой запрос ответит 401 и покажется экран входа.
  const hasToken = useSyncExternalStore(() => () => {}, () => !!localStorage.getItem('egc_token'), () => false);

  const dash = DASH.some(p => pathname === p || pathname.startsWith(p + '/'));
  const closed = MEMBER_ONLY.some(p => pathname === p || pathname.startsWith(p + '/'));
  if (!closed || user || (loading && hasToken && !pathname.startsWith('/wheel'))) return dash ? <div className="dash">{children}</div> : <>{children}</>;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <p style={{ color: 'var(--muted)' }}>Загрузка...</p>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-16 space-y-6">
      <PageHead
        kicker="Только для игроков"
        title="Войди, чтобы продолжить"
        text="Квесты и магазин доступны после входа через Telegram. Если ты ещё не в клубе, бот сначала предложит пройти регистрацию."
      />
      <div className="hm-panel space-y-4 text-center">
        <BotLoginButton />
        {error && (
          <div className="text-xs rounded-lg px-3 py-2 text-left break-all" style={{ background: '#ef444422', color: '#ef4444', border: '1px solid #ef444444' }}>
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
