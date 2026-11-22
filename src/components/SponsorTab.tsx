'use client';

import { useEffect, useState } from 'react';
import { api, Quest, SponsorOverview } from '@/lib/api';
import QuestTile from '@/components/QuestTile';

function Banner({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="qs-banner" src={src} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} />;
}

const ru = (n: number) => n.toLocaleString('ru-RU');

/** Вкладка «Спонсоры»: разделы спонсорских квестов (дебетовые/кредитные карты, игры, мобильная связь, подработки), подборка «Экси рекомендует» и списки квестов. Порт спонсорского раздела мини-аппа. */
export default function SponsorTab() {
  const [overview, setOverview] = useState<SponsorOverview | null>(null);
  const [overviewDone, setOverviewDone] = useState(false);
  const [quests, setQuests] = useState<Quest[] | null>(null);
  const [cat, setCat] = useState<string | null>(null);

  useEffect(() => {
    api.sponsoredOverview().then(setOverview).catch(() => setOverview(null)).finally(() => setOverviewDone(true));
    api.sponsoredQuests().then(setQuests).catch(() => setQuests([]));
  }, []);

  if (!overviewDone || quests === null) {
    return <div className="py-16 text-center" style={{ color: 'var(--muted)' }}>Загрузка...</div>;
  }

  // Запасной вид, пока у бэкенда нет разделов: плоский список
  if (!overview) {
    return quests.length === 0
      ? <div className="hm-empty"><b>Спонсорские квесты появятся скоро</b></div>
      : <div className="hm-quests">{quests.map(q => <QuestTile key={q.id} quest={q} />)}</div>;
  }

  if (cat === 'picks') {
    return (
      <div className="space-y-4">
        <button className="qs-back" onClick={() => setCat(null)}>← Разделы</button>
        <h2 className="qs-sponsor-title">🤝 Экси рекомендует</h2>
        <p className="qs-prize-note">Это не квесты: EXC за такие переходы не начисляются. Экси просто показывает то, что нашёл за пределами игр клуба.</p>
        <div className="hm-quests">
          {overview.picks.map(p => (
            <div key={p.key} className="hm-quest qs-pick">
              <h3>🎮 {p.title}</h3>
              <p className="qs-pick-text">{p.description}</p>
              {p.adLabel && <details className="qs-quote"><summary>Реклама</summary><div><i>{p.adLabel}</i></div></details>}
              <a className="hm-btn hm-btn-main" href={p.url} target="_blank" rel="noopener noreferrer">{p.buttonLabel}</a>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (cat) {
    const c = overview.categories.find(x => x.key === cat);
    const list = quests.filter(q => q.sponsorCategory === cat);
    return (
      <div className="space-y-4">
        <button className="qs-back" onClick={() => setCat(null)}>← Разделы</button>
        <Banner src={`/sponsored/${cat}.jpg`} />
        <h2 className="qs-sponsor-title">💼 Спонсорские квесты{c ? ` · ${c.title}` : ''}</h2>
        {c && (c.prizeRub > 0 || c.premium) && (
          <div className="qs-prize">
            🎁 В этом разделе: {c.prizeRub > 0 ? `до ${ru(c.prizeRub)} ₽` : ''}{c.premium ? `${c.prizeRub > 0 ? ' и ' : ''}Telegram Premium` : ''}
          </div>
        )}
        {list.length === 0
          ? <div className="hm-empty"><b>👀 Скоро здесь появятся новые задания</b></div>
          : <div className="hm-quests">{list.map(q => <QuestTile key={q.id} quest={q} />)}</div>}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Banner src="/sponsored/quests.jpg" />
      <h2 className="qs-sponsor-title">💼 Спонсорские квесты</h2>
      {overview.prizeRub > 0 && (
        <div className="qs-prize">
          🎁 Выполни все квесты из этого раздела и получи суммарно более <b>{ru(overview.prizeRub)} ₽</b> на карту.
          <div className="qs-prize-note">Каждый квест доступен один раз на аккаунт.</div>
        </div>
      )}
      <div className="qs-intro">
        🤝 Деньги спонсоров идут в фонд выплат, а от его размера зависит курс вывода для всех игроков.
        <details>
          <summary>Подробнее</summary>
          <div>
            Спонсоры — одна из причин, по которой проект работает и платит вам реальные деньги. Чем лояльнее вы относитесь к таким квестам, тем стабильнее проект может выплачивать вам дальше. Чаще заглядывайте сюда и выполняйте задания: чем больше спонсоров мы привлечём вместе, тем выгоднее будет курс.
          </div>
        </details>
      </div>
      <div className="qs-pick-title">Выбери тип задания:</div>
      <div className="qs-cats">
        {overview.categories.map(c => (
          <button key={c.key} className="qs-cat-btn" onClick={() => setCat(c.key)}>{c.label} · {c.count}</button>
        ))}
        {overview.picks.length > 0 && <button className="qs-cat-btn" onClick={() => setCat('picks')}>🤝 Экси рекомендует</button>}
      </div>
    </div>
  );
}
