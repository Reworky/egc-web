'use client';

import { useEffect, useRef, useState } from 'react';
import { api, GameLinkResult } from '@/lib/api';
import { GameLink } from '@/lib/quests';
import './game-link.css';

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

  // Форма появляется под кнопкой: подводим к ней, чтобы игрок не искал, что случилось
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, []);

  return (
    <div className="gl" ref={box}>
      <b className="gl-title">{link.title}</b>
      {found ? (
        <>
          <div className="gl-found"><b>{found.name}</b>{found.detail && <span>{found.detail}</span>}</div>
          <p className="gl-why">Это ты? После привязки квест возьмётся сам.</p>
          <button className="hm-btn hm-btn-main" disabled={busy} onClick={confirm}>{busy ? 'Секунду...' : 'Да, это я'}</button>
          <button className="hm-btn hm-btn-ghost" disabled={busy} onClick={() => { setFound(null); setError(null); }}>Ввести другой</button>
        </>
      ) : (
        <>
          <p className="gl-why">{link.why}</p>
          {link.hintImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="qs-banner" src={link.hintImage} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} />
          )}
          <ol className="gl-steps">
            {link.steps.map((st, i) => (
              <li key={i}>
                <i>{i + 1}</i>
                <div>{st.text}{st.url && <a href={st.url} target="_blank" rel="noopener noreferrer">{st.label} ↗</a>}</div>
              </li>
            ))}
            <li><i>{link.steps.length + 1}</i><div>Вставь в поле ниже и нажми «Найти».</div></li>
          </ol>
          <label className="gl-field">
            <span>{link.field}</span>
            <input
              type="text" className="qs-input" placeholder={link.placeholder} value={value}
              autoCapitalize={link.placeholder.startsWith('#') ? 'characters' : 'off'} autoCorrect="off" spellCheck={false}
              onChange={e => setValue(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') search(); }}
            />
          </label>
          <button className="hm-btn hm-btn-main" disabled={busy || !value.trim()} onClick={search}>{busy ? 'Ищем...' : 'Найти'}</button>
        </>
      )}
      {error && <div className="qs-message">{error}</div>}
    </div>
  );
}
