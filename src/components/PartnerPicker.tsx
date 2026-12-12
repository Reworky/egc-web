'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

/** Квест «бои в команде»: выбор партнёра из рефералов и участников отряда с привязанным тегом Brawl Stars. */
export default function PartnerPicker({ questId, onPick, busy }: { questId: number; onPick: (telegramId: number) => void; busy: boolean }) {
  const [list, setList] = useState<{ telegramId: number; nickname: string }[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => { api.questPartners(questId).then(setList).catch(() => setFailed(true)); }, [questId]);

  if (failed) return <div className="qs-message">Не удалось загрузить список партнёров. Обнови страницу.</div>;
  if (!list) return <div className="qs-hint"><span>Загружаем партнёров...</span></div>;
  if (list.length === 0) {
    return (
      <div className="qs-hint">
        <b>Нужен партнёр</b>
        <span>Для этого квеста нужен реферал или участник отряда с уже привязанным тегом Brawl Stars. Таких пока нет.</span>
        <span>Пригласи друга или собери отряд, попроси его привязать тег в профиле и возвращайся сюда.</span>
      </div>
    );
  }
  return (
    <div className="qs-hint">
      <b>Выбери партнёра</b>
      <span>С кем сыграете 3 боя в команде вместе?</span>
      {list.map(p => (
        <button key={p.telegramId} className="hm-btn hm-btn-ghost" disabled={busy} onClick={() => onPick(p.telegramId)}>{p.nickname}</button>
      ))}
    </div>
  );
}
