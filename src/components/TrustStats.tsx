import CountUp from '@/components/CountUp';

interface Props { players: number; games?: number; quests?: number; shop?: number }

/** Факты о клубе под заголовком: игроки, игры, задания, позиции магазина. Суммы и число выплат на публичной главной не показываем. */
export default function TrustStats({ players, games, quests, shop }: Props) {
  const items = [
    { n: players, label: 'игроков в клубе' },
    { n: games, label: 'игр с квестами' },
    { n: quests, label: 'заданий в клубе' },
    { n: shop, label: 'товаров в магазине' },
  ].filter(i => !!i.n);
  return (
    <div className="pt-stats-wrap">
      <section className="hm-stats pt-stats reveal" aria-label="Клуб в цифрах" style={{ ["--n" as string]: items.length }}>
        {items.map(i => (
          <div key={i.label} className="hm-stat"><div className="hm-stat-num"><CountUp value={i.n as number} /></div><div className="hm-stat-label">{i.label}</div></div>
        ))}
      </section>
    </div>
  );
}
