'use client';

import Link from 'next/link';
import { Quest } from '@/lib/api';
import { useAuth } from '@/lib/useAuth';
import { money } from '@/lib/money';
import QuestTile from '@/components/QuestTile';
import './quests-top.css';

const MIN_WITHDRAWAL = 5000;
const ru = (n: number) => n.toLocaleString('ru-RU');

/** Верх раздела «Квесты»: путь до вывода, «Лучшее для тебя» и «Продолжить». */
export default function QuestsTop({ quests }: { quests: Quest[] }) {
  const { user } = useAuth();
  const taken = quests.filter(q => q.submissionStatus === 'DRAFT' || q.submissionStatus === 'NEEDS_INFO');
  const best = quests
    .filter(q => !q.submissionStatus && !q.campaignClosed && q.gameName !== 'UGC')
    .sort((a, b) => b.rewardCoins - a.rewardCoins)
    .slice(0, 4);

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

      {best.length > 0 && (
        <section>
          <h2 className="qt-h">Лучшее для тебя</h2>
          <div className="qt-grid">{best.map(q => <QuestTile key={q.id} quest={q} />)}</div>
        </section>
      )}

      {taken.length > 0 && (
        <section>
          <h2 className="qt-h">Продолжить</h2>
          <div className="qt-grid">{taken.slice(0, 4).map(q => <QuestTile key={q.id} quest={q} />)}</div>
        </section>
      )}
    </div>
  );
}
