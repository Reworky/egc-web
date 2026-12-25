'use client';
import './quests-top.css';

import { useState } from 'react';
import Link from 'next/link';
import { api, MyQuest } from '@/lib/api';
import { openQuestFromClick } from '@/lib/questModal';
import { CANCELABLE_STATUSES, STATUS_COLORS, STATUS_LABELS, formatQuestTime } from '@/lib/quests';

const FILTERS = [
  { id: 'all', label: 'Все', match: (s: string) => s !== 'CANCELLED' },
  { id: 'active', label: 'В процессе', match: (s: string) => s === 'DRAFT' || s === 'NEEDS_INFO' },
  { id: 'pending', label: 'На проверке', match: (s: string) => s === 'PENDING' },
  { id: 'approved', label: 'Выполнены', match: (s: string) => s === 'APPROVED' },
  { id: 'rejected', label: 'Отклонены', match: (s: string) => s === 'REJECTED' },
];

/** Вкладка «Мои квесты»: заявки игрока по статусам, прогресс автоквестов, отмена. */
export default function MyQuests({ items, onChanged }: { items: MyQuest[] | null; onChanged: () => void }) {
  const [filter, setFilter] = useState('all');
  const [message, setMessage] = useState<string | null>(null);

  if (!items) return <div className="py-10 text-center" style={{ color: 'var(--muted)' }}>Загрузка...</div>;

  const f = FILTERS.find(x => x.id === filter) ?? FILTERS[0];
  const list = items.filter(m => f.match(m.status));

  // Квесты одной игры собраны в одну группу: сверху игра и сколько по ней уже получено, ниже шаги
  const byGame = new Map<string, MyQuest[]>();
  list.forEach(m => byGame.set(m.gameName, [...(byGame.get(m.gameName) ?? []), m]));
  const groups = [...byGame.entries()];
  const earnedOf = (rows: MyQuest[]) => {
    const done = rows.filter(m => m.status === 'APPROVED');
    const exc = done.filter(m => !m.sponsorReward && !m.bankRewardRub).reduce((a, m) => a + m.rewardCoins, 0);
    const rub = done.reduce((a, m) => a + (m.bankRewardRub > 0 ? m.bankRewardRub : m.sponsorReward ? m.rewardCoins / 100 : 0), 0);
    return [exc > 0 ? `${exc.toLocaleString('ru-RU')} EXC` : '', rub > 0 ? `${rub.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽` : ''].filter(Boolean).join(' + ');
  };

  async function cancel(m: MyQuest) {
    if (!window.confirm(`Отменить квест «${m.title}»?`)) return;
    try {
      const res = await api.cancelMyQuest(m.submissionId);
      setMessage(res.message);
      if (res.success) onChanged();
    } catch {
      setMessage('Не удалось отменить квест. Попробуй ещё раз.');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap">
        {FILTERS.map(x => {
          const n = items.filter(m => x.match(m.status)).length;
          return (
            <button key={x.id} onClick={() => setFilter(x.id)} className={`hm-pill${filter === x.id ? ' on' : ''}`}>
              {x.label}{n > 0 ? ` · ${n}` : ''}
            </button>
          );
        })}
      </div>
      {message && <div className="qs-message">{message}</div>}

      {list.length === 0 ? (
        <div className="hm-empty">
          <b>Здесь пока пусто</b>
          <p>Возьми квест в каталоге, и он появится в этом списке</p>
        </div>
      ) : (
        <div className="qs-mine">
          {groups.map(([game, rows]) => (
            <div key={game} className="qs-mine-group">
              <div className="qs-mine-ghead">
                <b>{game}</b>
                <span>{rows.length} {rows.length === 1 ? 'квест' : 'квестов'}{earnedOf(rows) ? ` · получено ${earnedOf(rows)}` : ''}</span>
              </div>
          {rows.map(m => {
            const pct = m.autoVerifyTarget ? Math.min(100, Math.round(((m.autoVerifyProgress ?? 0) / m.autoVerifyTarget) * 100)) : null;
            return (
              <div key={m.submissionId} className="qs-mine-row">
                <div className="qs-mine-main">
                  <Link href={`/quests/${m.questId}`} onClick={e => openQuestFromClick(e, m.questId)} className="qs-mine-title">{m.title}</Link>
                  <div className="qs-meta">
                    <span>{m.gameName}</span>
                    {m.category && <span>{m.category}</span>}
                    {m.status === 'DRAFT' && m.expiresAt && <span>до {formatQuestTime(m.expiresAt)}</span>}
                  </div>
                  {m.status === 'DRAFT' && m.brawlAutoVerify && pct != null && (
                    <div className="qs-progress slim"><i style={{ width: `${pct}%` }} /><em>{m.autoVerifyProgress ?? 0} / {m.autoVerifyTarget}</em></div>
                  )}
                  {(m.status === 'REJECTED' || m.status === 'NEEDS_INFO') && m.moderatorComment && (
                    <div className="qs-mod"><b>Комментарий модератора</b><p>{m.moderatorComment}</p></div>
                  )}
                </div>
                <div className="qs-mine-side">
                  <span className="qs-state" style={{ color: STATUS_COLORS[m.status] }}>
                    ● {m.status === 'DRAFT' && (m.brawlAutoVerify || m.externalAutoApprove) ? 'Авто-отслеживание' : STATUS_LABELS[m.status] ?? m.status}
                  </span>
                  <span className="qs-mine-rw">
                    {m.ugcExcash ? 'до 1 500 ₽' : m.bankRewardRub > 0 ? `${m.bankRewardRub.toLocaleString('ru-RU')} ₽` : m.sponsorReward ? `${m.externalAutoApprove && m.status !== 'APPROVED' ? '+' : ''}${(m.rewardCoins / 100).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽${m.externalAutoApprove && m.status !== 'APPROVED' ? ' к лимиту' : ''}` : `${m.rewardCoins.toLocaleString('ru-RU')} EXC`}
                  </span>
                  <div className="qs-mine-btns">
                    <Link href={`/quests/${m.questId}`} onClick={e => openQuestFromClick(e, m.questId)} className="hm-pill">Открыть</Link>
                    {CANCELABLE_STATUSES.includes(m.status) && <button type="button" className="qs-cancel-btn" onClick={() => cancel(m)}>Отменить</button>}
                  </div>
                </div>
              </div>
            );
          })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
