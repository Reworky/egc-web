'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api, peekGet, Quest } from '@/lib/api';
import { useAuth } from '@/lib/useAuth';
import { money } from '@/lib/money';
import QuestTile from '@/components/QuestTile';
import './quests-top.css';

const MIN_WITHDRAWAL = 5000;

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
const ru = (n: number) => n.toLocaleString('ru-RU');

/** Верх раздела «Квесты»: путь до вывода, «Лучшее для тебя» и «Продолжить». */
export default function QuestsTop({ quests, platform, onPlatform }: { quests: Quest[]; platform: Platform; onPlatform: (p: Platform) => void }) {
  const { user } = useAuth();
  const [sponsored, setSponsored] = useState<Quest[] | null>(() => peekGet<Quest[]>('/api/quests/sponsored'));
  useEffect(() => { api.sponsoredQuests().then(setSponsored).catch(() => {}); }, []);
  const spons = (sponsored ?? []).filter(q => !q.submissionStatus && !q.campaignClosed).slice(0, 10);
  const taken = quests.filter(q => q.submissionStatus === 'DRAFT' || q.submissionStatus === 'NEEDS_INFO');
  const best = quests
    .filter(q => !q.submissionStatus && !q.campaignClosed && q.gameName !== 'UGC')
    .sort((a, b) => b.rewardCoins - a.rewardCoins)
    .slice(0, 10);

  const rubOn = !!user && (user.sponsorBalanceEnabled || (user.sponsorCoins ?? 0) > 0) && user.sponsorCoins !== undefined;
  const bars = user ? [
    { id: 'exc', label: 'EXC', value: user.coins, text: `${ru(Math.min(user.coins, MIN_WITHDRAWAL))} / ${ru(MIN_WITHDRAWAL)} EXC` },
    ...(rubOn ? [{ id: 'rub', label: 'Рубли', value: user.sponsorCoins ?? 0, text: `${money(Math.min(user.sponsorCoins ?? 0, MIN_WITHDRAWAL))} / ${money(MIN_WITHDRAWAL)}` }] : []),
  ] : [];
  const ready = bars.some(b => b.value >= MIN_WITHDRAWAL);

  return (
    <div className="qt space-y-8">
      {user && (
        <Link href="/cashout" className="qt-plate">
          <div className="qt-plate-head">
            <b>{ready ? 'Можно выводить' : 'До вывода'}</b>
            <span>Вывод →</span>
          </div>
          {bars.map(b => (
            <div key={b.id} className={`qt-bar ${b.id}`}>
              <span className="qt-bar-label">{b.label}</span>
              <div className="hm-xp"><i style={{ width: `${Math.max(3, Math.min(100, Math.round((b.value * 100) / MIN_WITHDRAWAL)))}%` }} /></div>
              <span className="qt-bar-text">{b.text}</span>
            </div>
          ))}
        </Link>
      )}

      <div className="qt-filter" role="group" aria-label="Платформа">
        {PLATFORMS.map(p => (
          <button key={p.id} type="button" className={`hm-pill${platform === p.id ? ' on' : ''}`} onClick={() => onPlatform(p.id)}>{p.label}</button>
        ))}
      </div>

      {best.length > 0 && <Row title="Лучшее для тебя">{best.map(q => <div key={q.id} className="qt-cell"><QuestTile quest={q} /></div>)}</Row>}

      {taken.length > 0 && (
        <Row title="Продолжить" action={<button type="button" className="qt-all" onClick={() => switchTab('mine')}>Смотреть все</button>}>
          {taken.map(q => <div key={q.id} className="qt-cell"><QuestTile quest={q} /></div>)}
        </Row>
      )}

      {spons.length > 0 && (
        <Row title="Спонсоры и банки" action={<button type="button" className="qt-all" onClick={() => switchTab('sponsored')}>Смотреть все</button>}>
          {spons.map(q => <div key={q.id} className="qt-cell"><QuestTile quest={q} /></div>)}
        </Row>
      )}
    </div>
  );
}
