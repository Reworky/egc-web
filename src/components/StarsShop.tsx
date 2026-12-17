'use client';

import { useEffect, useState } from 'react';
import { api, StarsItem } from '@/lib/api';
import { money } from '@/lib/money';

/** Покупка Telegram Stars за рубли (17.12.2026, владелец): звёзды - товар магазина, а не способ вывода. Заявку обрабатывает администратор. */
export default function StarsShop({ rubleUnits, onBought }: { rubleUnits: number; onBought: () => void }) {
  const [items, setItems] = useState<StarsItem[] | null>(null);
  const [itemId, setItemId] = useState<number | null>(null);
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => { api.starsItems().then(setItems).catch(() => setItems([])); }, []);

  const list = (items ?? []).filter(it => (it.sponsorPrice ?? 0) > 0);
  if (items !== null && list.length === 0) return null;
  const chosen = list.find(it => it.id === itemId) ?? null;

  async function buy() {
    if (!chosen) { setResult({ ok: false, text: 'Выбери пакет.' }); return; }
    if (!username.trim()) { setResult({ ok: false, text: 'Введи юзернейм получателя в Telegram.' }); return; }
    setBusy(true); setResult(null);
    try {
      const res = await api.withdrawStars(chosen.id, username.trim().replace(/^@/, ''), true);
      setResult({ ok: res.success, text: res.message });
      if (res.success) { setItemId(null); setUsername(''); onBought(); }
    } catch {
      setResult({ ok: false, text: 'Не удалось отправить заявку. Попробуй ещё раз чуть позже.' });
    } finally { setBusy(false); }
  }

  return (
    <section className="space-y-4">
      <div className="hm-subhead"><h2 className="font-heading">Telegram Stars</h2><span>за рубли</span></div>
      <div className="flex items-center justify-center rounded-2xl overflow-hidden" style={{ height: 120, background: '#7c4dff' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/cashout/stars.png" alt="Telegram Stars" style={{ maxHeight: 90, maxWidth: '70%', objectFit: 'contain' }} />
      </div>
      {items === null ? <p style={{ color: 'var(--muted)' }}>Загрузка...</p> : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {list.map(it => {
              const short = (it.sponsorPrice ?? 0) > rubleUnits;
              return (
                <button key={it.id} type="button" disabled={short} onClick={() => setItemId(it.id)}
                  className="rounded-xl px-3 py-3 text-sm text-center transition-colors"
                  style={{ background: itemId === it.id ? 'var(--accent)' : 'var(--bg2)', border: '1px solid var(--border)', color: '#fff', opacity: short ? 0.5 : 1 }}>
                  <div className="font-bold">{it.title.replace(/.*- /, '')}</div>
                  <div className="text-xs mt-1" style={{ opacity: 0.8 }}>{money(it.sponsorPrice ?? 0)}</div>
                </button>
              );
            })}
          </div>
          {list.some(it => (it.sponsorPrice ?? 0) > rubleUnits) && (
            <p className="text-xs" style={{ color: 'var(--muted)' }}>Затемнённым пакетам не хватает рублей. Обменять EXC на рубли можно в разделе «Вывод».</p>
          )}
          <input type="text" value={username} onChange={e => setUsername(e.target.value)} placeholder="Юзернейм получателя (без @)"
            className="w-full rounded-xl px-4 py-3 text-sm text-white" style={{ background: 'var(--bg3)', border: '1px solid var(--border)', outline: 'none' }} />
          <button type="button" className="hm-btn hm-btn-main" disabled={busy || !chosen} onClick={buy}>
            {busy ? 'Секунду...' : chosen ? `Купить за ${money(chosen.sponsorPrice ?? 0)}` : 'Купить'}
          </button>
          {result && <p className="text-sm" style={{ color: result.ok ? '#22c55e' : '#ef4444' }}>{result.text}</p>}
        </>
      )}
    </section>
  );
}
