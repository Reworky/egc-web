'use client';

import { useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { gamePhotoUrl, prefetchQuestDetail, Quest } from '@/lib/api';
import { GAME_BANNERS } from '@/lib/gameBanners';
import { openQuestFromClick } from '@/lib/questModal';
import QuestReward from '@/components/QuestReward';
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

/** Крупная карточка с баннером игры: картинка, название квеста и награда поверх. Без картинки остаётся фирменный фон. */
function BannerCard({ q }: { q: Quest }) {
  const [broken, setBroken] = useState(false);
  const src = GAME_BANNERS[q.gameName] ?? gamePhotoUrl(q.gameName);
  return (
    <Link href={`/quests/${q.id}`} onClick={e => openQuestFromClick(e, q.id)} onPointerEnter={() => prefetchQuestDetail(q.id)} className="qt-banner">
      {!broken && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
      )}
      <span className="qt-banner-game">{q.gameName}</span>
      <div className="qt-banner-info">
        <b>{q.title}</b>
        <QuestReward q={q} />
      </div>
    </Link>
  );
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

/** Верх раздела «Квесты»: путь до вывода, «Лучшее для тебя» и «Продолжить». */
export default function QuestsTop({ quests, platform, onPlatform, searching = false }: { quests: Quest[]; platform: Platform; onPlatform: (p: Platform) => void; searching?: boolean }) {
  const taken = quests.filter(q => q.submissionStatus === 'DRAFT' || q.submissionStatus === 'NEEDS_INFO');
  const best = quests
    .filter(q => !q.submissionStatus && !q.campaignClosed && q.gameName !== 'UGC')
    .sort((a, b) => b.rewardCoins - a.rewardCoins)
    .slice(0, 10);

  return (
    <div className="qt space-y-8">
      <div className="qt-filter" role="group" aria-label="Платформа">
        {PLATFORMS.map(p => (
          <button key={p.id} type="button" className={`hm-pill${platform === p.id ? ' on' : ''}`} onClick={() => onPlatform(p.id)}>{p.label}</button>
        ))}
      </div>

      {!searching && best.length > 0 && <Row title="Лучшее для тебя">{best.map(q => <div key={q.id} className="qt-cell wide"><BannerCard q={q} /></div>)}</Row>}

      {!searching && taken.length > 0 && (
        <Row title="Продолжить" action={<button type="button" className="qt-all" onClick={() => switchTab('mine')}>Смотреть все</button>}>
          {taken.map(q => <div key={q.id} className="qt-cell"><QuestTile quest={q} /></div>)}
        </Row>
      )}
    </div>
  );
}
