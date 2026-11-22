'use client';

import { useEffect, useState } from 'react';
import { api, QuestBoost } from '@/lib/api';

/** Баннер буста выходных на EXC за квесты, с обратным отсчётом (скрыт, если буста нет). */
export default function QuestBoostBanner() {
  const [boost, setBoost] = useState<QuestBoost | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    api.questBoost().then(setBoost).catch(() => setBoost(null));
  }, []);

  useEffect(() => {
    if (!boost?.active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [boost?.active]);

  if (!boost?.active || !boost.endsAt) return null;
  const diff = new Date(boost.endsAt).getTime() - now;
  if (diff <= 0) return null;
  const sec = Math.floor(diff / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const countdown = `${pad(Math.floor(sec / 3600))}:${pad(Math.floor((sec % 3600) / 60))}:${pad(sec % 60)}`;
  const max = boost.maxQuests || 3;

  return (
    <div className="qs-boost">
      {boost.percent != null && boost.percent % 100 !== 0
        ? `🔥 Буст выходных: +${boost.percent}% EXC за первые ${max} ${max < 5 ? 'квеста' : 'квестов'}!`
        : `🔥 Буст выходных ×${boost.multiplier}! EXC за квесты умножены`}
      <span>Осталось: {countdown}</span>
    </div>
  );
}
