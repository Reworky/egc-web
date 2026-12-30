'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, MyQuest, peekGet, Quest, Wallet } from '@/lib/api';
import { openQuestFromClick } from '@/lib/questModal';
import { CANCELABLE_STATUSES, STATUS_LABELS, isLimitQuest } from '@/lib/quests';
import './my-limits.css';

type Card = NonNullable<Wallet['cards']>[number];

// Статусы и формулировки - как на экране «Мои лимиты» в боте
const VIEW: Record<string, { title: string; hint: string; step: number; tone: string }> = {
  DRAFT: { title: 'Осталось оформить карту', hint: 'Открой квест и оформи карту по ссылке из него.', step: 1, tone: 'todo' },
  ORDERED: { title: 'Банк проверяет', hint: 'От тебя ничего не нужно. Когда банк подтвердит, лимит вырастет сам.', step: 2, tone: 'wait' },
  PAID: { title: 'Подтверждена', hint: 'Лимит вывода уже увеличен.', step: 3, tone: 'ok' },
  DECLINED: { title: 'Банк не одобрил', hint: 'Лимит за эту карту не добавится. Можно выбрать другую ниже.', step: 0, tone: 'bad' },
};
const STEPS = ['Квест взят', 'Заявка на карту', 'Банк подтвердил'];

const TONE: Record<string, string> = { DRAFT: 'todo', NEEDS_INFO: 'todo', PENDING: 'wait', APPROVED: 'ok', REJECTED: 'bad' };

/** Взятые квесты на увеличение лимита: карты с шагами, затем игры и сервисы. */
export default function MyLimits({ cards, onChanged }: { cards: Card[]; onChanged: () => void }) {
  const [mine, setMine] = useState<MyQuest[] | null>(() => peekGet<MyQuest[]>('/api/quests/mine'));
  const [message, setMessage] = useState<string | null>(null);
  const load = () => api.myQuests().then(d => { if (Array.isArray(d)) setMine(d); }).catch(() => setMine(m => m ?? []));
  useEffect(() => { load(); }, []);
  const [quests, setQuests] = useState<Quest[]>(() => peekGet<Quest[]>('/api/quests/sponsored') ?? []);
  useEffect(() => { api.sponsoredQuests().then(d => { if (Array.isArray(d)) setQuests(d); }).catch(() => {}); }, []);

  // Квест карты уже показан карточкой банка, второй раз строкой его не выводим
  const cardKeys = new Set(cards.map(c => c.key));
  const others = (mine ?? []).filter(m => {
    if (!isLimitQuest(m) || m.status === 'CANCELLED') return false;
    const key = quests.find(q => q.id === m.questId)?.partnerKey;
    return !key || !cardKeys.has(key);
  });

  async function cancel(m: MyQuest) {
    if (!window.confirm(`Отменить квест «${m.title}»?`)) return;
    try {
      const res = await api.cancelMyQuest(m.submissionId);
      setMessage(res.message);
      if (res.success) { load(); onChanged(); }
    } catch { setMessage('Не удалось отменить квест. Попробуй ещё раз.'); }
  }

  if (mine === null && cards.length === 0) return <p className="myc-empty">Загрузка...</p>;
  if (cards.length === 0 && others.length === 0) {
    return <p className="myc-empty">Взятых квестов на лимит пока нет. <Link href="/cashout/limit">Выбрать квест</Link></p>;
  }
  return (
    <div className="myc">
      {message && <div className="qs-message">{message}</div>}
      <div className="myc-list">
        {cards.map(c => {
          const v = VIEW[c.status] ?? { title: c.status, hint: '', step: 0, tone: 'wait' };
          const mine = quests.filter(q => q.partnerKey === c.key);
          const quest = mine.find(q => q.submissionStatus) ?? mine[0];
          return (
            <article key={c.key} className={`myc-card ${v.tone}`}>
              <header>
                <b>{c.label}</b>
                {c.status !== 'DECLINED' && <strong>+{c.rub.toLocaleString('ru-RU')} ₽<small>к лимиту</small></strong>}
              </header>
              {(c.status === 'DRAFT' || c.status === 'ORDERED') && (
                <ol>
                  {STEPS.map((s, i) => <li key={s} className={i < v.step ? 'done' : i === v.step ? 'now' : ''}>{s}</li>)}
                </ol>
              )}
              <p><em>{v.title}</em>{c.status !== 'PAID' && v.hint}</p>
              {c.status === 'DRAFT' && quest && (
                <Link href={`/quests/${quest.id}`} onClick={e => openQuestFromClick(e, quest.id)} className="myc-go">Оформить карту</Link>
              )}
            </article>
          );
        })}
        {others.map(m => {
          const rub = m.bankRewardRub > 0 ? m.bankRewardRub : m.rewardCoins / 100;
          return (
            <article key={m.submissionId} className={`myc-card ${TONE[m.status] ?? 'wait'}`}>
              <header>
                <b>{m.title}</b>
                {m.status !== 'REJECTED' && <strong>+{rub.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽<small>к лимиту</small></strong>}
              </header>
              <p><em>{m.status === 'DRAFT' ? 'В процессе' : STATUS_LABELS[m.status] ?? m.status}</em>{m.moderatorComment && (m.status === 'REJECTED' || m.status === 'NEEDS_INFO') ? m.moderatorComment : ''}</p>
              {m.status !== 'APPROVED' && (
                <div className="myc-actions">
                  <Link href={`/quests/${m.questId}`} onClick={e => openQuestFromClick(e, m.questId)} className="myc-go">Открыть</Link>
                  {CANCELABLE_STATUSES.includes(m.status) && <button type="button" onClick={() => cancel(m)}>Отменить</button>}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
