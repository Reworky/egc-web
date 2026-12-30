'use client';

import { useEffect, useState } from 'react';
import { api, RecentQuest } from '@/lib/api';
import { older, readLive, saveLive } from '@/lib/liveCache';
import './quest-ticker.css';

const REFRESH_MS = 30_000;

function ago(m: number): string {
  if (m < 1) return 'только что';
  if (m < 60) return `${m} мин назад`;
  if (m < 1440) return `${Math.floor(m / 60)} ч назад`;
  return `${Math.floor(m / 1440)} д назад`;
}

/** Бегущая строка выполненных игровых квестов. Обновляется раз в 30 секунд; если данных нет, не показывается. */
export default function QuestTicker() {
  const [items, setItems] = useState<RecentQuest[]>([]);

  useEffect(() => {
    const saved = readLive<RecentQuest[]>('quests');
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) setItems(older(saved.data, saved.ageMin));
    const load = () => api.recentQuests().then(d => { if (Array.isArray(d)) { setItems(d); saveLive('quests', d); } }).catch(() => {});
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  if (items.length === 0) return null;
  // Короткий список повторяем, чтобы строка заполняла ширину и не рвалась
  const filled = Array.from({ length: Math.ceil(8 / items.length) }, () => items).flat();
  const row = filled.map((it, i) => (
    <span key={i} className="qtk-item">
      {it.coins > 0 && <b>+{it.coins.toLocaleString('ru-RU')} EXC</b>}
      <span>{it.game}: {it.title}</span>
      <em>{ago(it.minutesAgo)} · {it.name}</em>
    </span>
  ));

  return (
    <div className="qtk" aria-label="Недавно выполненные квесты" style={{ '--qtk-time': `${filled.length * 6}s` } as React.CSSProperties}>
      <span className="hm-live"><i />LIVE</span>
      <div className="qtk-track">
        <div className="qtk-row">{row}</div>
        <div className="qtk-row" aria-hidden="true">{row}</div>
      </div>
    </div>
  );
}
