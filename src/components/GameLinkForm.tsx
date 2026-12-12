'use client';

import { useState } from 'react';
import { api, GameLinkResult } from '@/lib/api';
import { GameLink } from '@/lib/quests';

/** Привязка игрового аккаунта прямо на странице квеста: ввести тег, «Это ты?», привязать. Бот не нужен. */
export default function GameLinkForm({ link, onLinked }: { link: GameLink; onLinked: () => void }) {
  const [value, setValue] = useState('');
  const [found, setFound] = useState<GameLinkResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try { await fn(); } catch { setError('Нет ответа от сервера. Проверь интернет и попробуй ещё раз.'); } finally { setBusy(false); }
  }

  const search = () => {
    if (!value.trim()) return;
    run(async () => {
      const res = await api.gameLinkLookup(link.game, value.trim());
      if (res.success) setFound(res); else setError(res.message ?? 'Не нашли такой аккаунт.');
    });
  };

  const confirm = () => run(async () => {
    const res = await api.gameLinkConfirm(link.game, value.trim());
    if (res.success) onLinked(); else { setFound(null); setError(res.message ?? 'Не удалось привязать аккаунт.'); }
  });

  return (
    <div className="qs-hint">
      <b>{link.title}</b>
      {found ? (
        <>
          <span><b>{found.name}</b>{found.detail ? `, ${found.detail}` : ''}</span>
          <span>Это ты?</span>
          <button className="hm-btn hm-btn-main" disabled={busy} onClick={confirm}>{busy ? 'Секунду...' : 'Да, это я'}</button>
          <button className="hm-btn hm-btn-ghost" disabled={busy} onClick={() => { setFound(null); setError(null); }}>Ввести другой</button>
        </>
      ) : (
        <>
          {link.hintImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="qs-banner" src={link.hintImage} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} />
          )}
          {link.hintText && <span>{link.hintText}</span>}
          <input
            type="text" className="qs-input" placeholder={link.placeholder} value={value}
            autoCapitalize={link.placeholder.startsWith('#') ? 'characters' : 'off'} autoCorrect="off" spellCheck={false}
            onChange={e => setValue(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') search(); }}
          />
          <button className="hm-btn hm-btn-main" disabled={busy || !value.trim()} onClick={search}>{busy ? 'Ищем...' : 'Найти'}</button>
        </>
      )}
      {error && <div className="qs-message">{error}</div>}
    </div>
  );
}
