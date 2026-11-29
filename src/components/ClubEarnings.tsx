import type { ClubStats } from '@/lib/api';

const ru = (n: number) => n.toLocaleString('ru');

/** «Сколько зарабатывают в клубе»: цифры считает сервер (/api/stats). Пока их нет (старый сервер, мало данных), раздел или карточка скрыты. */
export default function ClubEarnings({ stats, botUrl }: { stats: ClubStats; botUrl: string }) {
  const median = stats.earnRegularMedianExc ?? 0;
  const top = stats.earnRegularTopExc ?? 0;
  const sponsor = stats.sponsorPrizeRub ?? 0;
  if (median <= 0) return null;

  const cards = [
    { label: 'За игру', value: `около ${ru(median)} EXC`, text: 'Типичный результат игрока, который получал награды хотя бы в 5 разных дней.' },
    top > 0 && { label: 'У самых активных', value: `от ${ru(top)} EXC`, text: 'Столько и больше получил каждый десятый из таких игроков.' },
    sponsor > 0 && { label: 'Спонсорские квесты', value: `до ${ru(sponsor)} ₽`, text: 'Всего по доступным квестам, каждый выполняется один раз.' },
    { label: 'Ролики', value: 'до 1 500 ₽ за ролик', text: 'Сумма зависит от числа просмотров.' },
  ].filter(c => !!c);

  return (
    <section id="earnings" className="hm-section reveal">
      <div className="hm-head">
        <div>
          <div className="hm-kicker">Так выглядят 30 дней активного игрока</div>
          <h2 className="section-title">Сколько зарабатывают в клубе</h2>
        </div>
      </div>
      <div className={`hm-steps${cards.length === 4 ? ' four' : ''}`}>
        {cards.map(c => (
          <div key={c.label} className="hm-step">
            <h3>{c.label}</h3>
            <div className="hm-stat-num gold">{c.value}</div>
            <p>{c.text}</p>
          </div>
        ))}
      </div>
      <p className="hm-disclaimer">
        Это не гарантия дохода. EXC — токены клуба: лимит трат и курс вывода зависят от уровня и статуса. У квестов свои условия, иногда нужны покупки.
      </p>
      <div className="hm-section-cta">
        <a href={botUrl} target="_blank" rel="noopener noreferrer" className="hm-btn hm-btn-main">Начать в боте</a>
      </div>
    </section>
  );
}
