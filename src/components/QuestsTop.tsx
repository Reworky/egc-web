'use client';

import { useRef, type ReactNode } from 'react';
import { Quest } from '@/lib/api';
import QuestTile from '@/components/QuestTile';
import './quests-top.css';

export type Platform = 'all' | 'mobile' | 'pc' | 'online';
export const PLATFORMS: { id: Platform; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'mobile', label: 'Мобильные' },
  { id: 'pc', label: 'ПК' },
  { id: 'online', label: 'Онлайн' },
];
/** Платформа квеста приходит строкой («Android», «ПК · Россия», «Онлайн»), без поля - показываем при любом фильтре. */
export function matchPlatform(q: Quest, p: Platform): boolean {
  if (p === 'all' || !q.platform) return true;
  const v = q.platform.toLowerCase();
  if (p === 'mobile') return /android|ios|mobile|моб/.test(v);
  if (p === 'pc') return v.startsWith('пк') || v.includes('pc');
  return /онлайн|браузер|online/.test(v);
}

/** Ряд карточек с прокруткой стрелками. */
function Row({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const go = (d: number) => ref.current?.scrollBy({ left: d * Math.max(240, ref.current.clientWidth * 0.8), behavior: 'smooth' });
  return (
    <section>
      <div className="qt-rowhead">
        <h2 className="qt-h">{title}</h2>
        <div className="qt-arrows">
          {action}
          <button type="button" aria-label="Назад" onClick={() => go(-1)}>‹</button>
          <button type="button" aria-label="Вперёд" onClick={() => go(1)}>›</button>
        </div>
      </div>
      <div className="qt-row" ref={ref}>{children}</div>
    </section>
  );
}

const switchTab = (t: string) => window.dispatchEvent(new CustomEvent('egc:quests-tab', { detail: t }));

export function PlatformFilter({ platform, onPlatform, available }: { platform: Platform; onPlatform: (p: Platform) => void; available: Platform[] }) {
  return (
    <div className="qt-filter" role="group" aria-label="Платформа">
      {PLATFORMS.filter(p => available.includes(p.id)).map(p => (
        <button key={p.id} type="button" className={`hm-pill${platform === p.id ? ' on' : ''}`} onClick={() => onPlatform(p.id)}>{p.label}</button>
      ))}
    </div>
  );
}

/** Верх раздела «Квесты»: ряд «Продолжить» с взятыми квестами. */
export default function QuestsTop({ quests }: { quests: Quest[] }) {
  const taken = quests.filter(q => q.submissionStatus === 'DRAFT' || q.submissionStatus === 'NEEDS_INFO');

  if (taken.length === 0) return null;

  return (
    <div className="qt space-y-8">
      <Row title="Продолжить" action={<button type="button" className="qt-all" onClick={() => switchTab('mine')}>Смотреть все</button>}>
        {taken.map(q => <div key={q.id} className="qt-cell"><QuestTile quest={q} /></div>)}
      </Row>
    </div>
  );
}
