'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, RewardRequest } from '@/lib/api';
import { money } from '@/lib/money';

const STATUS: Record<string, { label: string; color: string }> = {
  PENDING: { label: 'На проверке', color: '#ffa726' },
  IN_PROGRESS: { label: 'В обработке', color: '#ffa726' },
  APPROVED: { label: 'Выдано', color: '#66bb6a' },
  REJECTED: { label: 'Отклонено', color: '#ef5350' },
  CANCELLED: { label: 'Отменено', color: '#888888' },
};

/** «Мои заявки» в магазине: история покупок со статусами; заявку на проверке можно отменить, оплата вернётся на баланс. */
export default function MyOrders({ onChanged }: { onChanged: () => void }) {
  const [list, setList] = useState<RewardRequest[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ id: number; text: string } | null>(null);

  const load = useCallback(() => {
    api.rewards().then(l => { setList(l); setFailed(false); }).catch(() => setFailed(true));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function cancel(id: number) {
    if (!window.confirm('Отменить заявку? Оплата вернётся на баланс.')) return;
    setBusyId(id);
    setMsg(null);
    try {
      const res = await api.cancelReward(id);
      if (!res.success) setMsg({ id, text: res.message });
      else onChanged();
    } catch {
      setMsg({ id, text: 'Не получилось отменить. Попробуй ещё раз чуть позже.' });
    } finally {
      setBusyId(null);
      load();
    }
  }

  if (failed) return <div className="hm-empty"><b>Не удалось загрузить заявки</b><p>Обнови страницу или попробуй чуть позже</p></div>;
  if (list === null) return <div className="py-16 text-center" style={{ color: 'var(--muted)' }}>Загрузка...</div>;
  if (list.length === 0) return <div className="hm-empty"><b>Заявок пока нет</b><p>Здесь появятся твои покупки и их статусы.</p></div>;

  return (
    <div className="hm-quests">
      {list.map(r => {
        const st = STATUS[r.status] ?? { label: r.status, color: '#94a3b8' };
        return (
          <div key={r.id} className="hm-quest qs-tile shop-order">
            <div className="hm-quest-top">
              <span className="qs-state" style={{ color: st.color }}>● {st.label}</span>
            </div>
            <h3>{r.rewardTitle}</h3>
            <div className="qs-reward">
              <span className="qs-rw exc">{r.fromSponsor ? money(r.priceCoins) : `${r.priceCoins.toLocaleString('ru-RU')} EXC`}</span>
            </div>
            <div className="qs-meta"><span>{r.createdAt}</span></div>
            {r.status === 'REJECTED' && r.adminComment && <div className="qs-message">{r.adminComment}</div>}
            {msg?.id === r.id && <div className="qs-message">{msg.text}</div>}
            {r.status === 'PENDING' && (
              <button className="hm-btn hm-btn-ghost" disabled={busyId === r.id} onClick={() => cancel(r.id)}>
                {busyId === r.id ? 'Секунду...' : 'Отменить заявку'}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
