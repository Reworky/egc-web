'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { BOT_URL } from '@/lib/contacts';
import { useAuth } from '@/lib/useAuth';

const POLL_MS = 2000;
/** Код входа переживает перезагрузку страницы (встроенный браузер Telegram закрывается при переходе в бота): 17.12.2026. */
const KEY = 'egc_wl';
const TTL_MS = 9 * 60 * 1000;
const readSaved = (): string | null => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const { code, at } = JSON.parse(raw) as { code: string; at: number };
    return Date.now() - at < TTL_MS ? code : null;
  } catch { return null; }
};
const saveCode = (code: string) => { try { localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() })); } catch { /* приватный режим */ } };

/**
 * Вход на сайт через бота, без виджета Telegram и кодов подтверждения.
 * Код входа готовим заранее, чтобы кнопка была обычной ссылкой (так её не блокирует мобильный браузер):
 * человек открывает бота, жмёт «Войти на сайт», а эта страница сама получает вход.
 */
export default function BotLoginButton() {
  const { loginWithToken } = useAuth();
  const [code, setCode] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [expired, setExpired] = useState(false);
  const busy = useRef(false);

  // Новый код входа: при первом показе и по кнопкам «Повторить» / «Войти через Telegram» после сбоя или истёкшего времени
  const prepare = useCallback(() => {
    setCode(null); setWaiting(false); setExpired(false); setFailed(false);
    try { localStorage.removeItem(KEY); } catch { /* приватный режим */ }
    api.webLoginStart().then(r => { saveCode(r.code); setCode(r.code); }).catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    let alive = true;
    const saved = readSaved();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) { setCode(saved); setWaiting(true); return () => { alive = false; }; } // игрок вернулся из бота: продолжаем ждать тот же код
    api.webLoginStart().then(r => { if (alive) { saveCode(r.code); setCode(r.code); } }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);

  const check = useCallback(async () => {
    if (!code || busy.current) return;
    busy.current = true;
    try {
      const r = await api.webLoginPoll(code);
      if (r.status === 'ok' && r.token) { try { localStorage.removeItem(KEY); } catch { /* приватный режим */ } await loginWithToken(r.token); return; }
      if (r.status === 'expired') { try { localStorage.removeItem(KEY); } catch { /* приватный режим */ } setExpired(true); setWaiting(false); }
    } catch { /* временный сбой сети: попробуем на следующем шаге */ } finally { busy.current = false; }
  }, [code, loginWithToken]);

  // Пока ждём подтверждения: опрашиваем раз в пару секунд и сразу при возврате на вкладку (из бота)
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(check, POLL_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVisible); };
  }, [waiting, check]);

  if (failed) {
    return (
      <div className="space-y-3">
        <p style={{ color: 'var(--muted)' }}>Не получилось подготовить вход. Проверь интернет и попробуй ещё раз.</p>
        <button type="button" className="hm-btn hm-btn-main" onClick={prepare}>Повторить</button>
      </div>
    );
  }

  if (expired) {
    return (
      <div className="space-y-3">
        <p style={{ color: 'var(--muted)' }}>Время на вход вышло.</p>
        <button type="button" className="hm-btn hm-btn-main" onClick={prepare}>Войти через Telegram</button>
      </div>
    );
  }

  const href = code ? `${BOT_URL}?start=wl_${code}` : undefined;
  return (
    <div className="space-y-3">
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="hm-btn hm-btn-main" onClick={() => setWaiting(true)}>
          Войти через Telegram
        </a>
      ) : (
        <span className="hm-btn hm-btn-main" aria-busy="true" style={{ opacity: 0.6 }}>Войти через Telegram</span>
      )}
      {waiting ? (
        <p style={{ color: 'var(--muted)' }}>
          Открой бота и нажми «Войти на сайт». Эта страница откроется сама, коды вводить не нужно.
        </p>
      ) : null}
      {waiting && href && (
        <a href={href} target="_blank" rel="noopener noreferrer" className="hm-link">Открыть бота ещё раз</a>
      )}
    </div>
  );
}
