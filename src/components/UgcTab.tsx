'use client';

import { useEffect, useState } from 'react';
import { api, Quest } from '@/lib/api';
import QuestTile from '@/components/QuestTile';

/** Вкладка «UGC»: контент-квесты (ролики на YouTube, TikTok, Instagram). */
export default function UgcTab() {
  const [quests, setQuests] = useState<Quest[] | null>(null);

  useEffect(() => {
    api.questsFor('UGC').then(list => setQuests(list.filter(q => q.gameName === 'UGC'))).catch(() => setQuests([]));
  }, []);

  if (quests === null) return <div className="py-16 text-center" style={{ color: 'var(--muted)' }}>Загрузка...</div>;
  if (quests.length === 0) return <div className="hm-empty"><b>Нет активных контент-квестов</b></div>;
  return <div className="hm-quests">{quests.map(q => <QuestTile key={q.id} quest={q} />)}</div>;
}
