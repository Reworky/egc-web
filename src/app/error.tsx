'use client';

import Link from 'next/link';

/** Общая страница ошибки: вместо белого экрана Next.js - понятное сообщение и кнопка «Повторить». */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="max-w-3xl mx-auto px-4 py-16 text-center">
      <div className="hm-kicker">Что-то пошло не так</div>
      <h1 className="font-gaming" style={{ fontSize: 'clamp(2rem, 7vw, 3.6rem)', lineHeight: 1.08, color: '#fff', margin: '14px 0' }}>
        Страница не загрузилась
      </h1>
      <p style={{ color: 'var(--muted)', maxWidth: 480, margin: '0 auto 28px' }}>
        Скорее всего, это временный сбой или идёт обновление. Попробуй ещё раз через несколько секунд.
      </p>
      <div className="hm-cta-row">
        <button type="button" onClick={reset} className="hm-btn hm-btn-main">Повторить</button>
        <Link href="/" className="hm-btn hm-btn-ghost">На главную</Link>
      </div>
    </div>
  );
}
