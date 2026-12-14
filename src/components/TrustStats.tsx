import CountUp from '@/components/CountUp';

/** Цифра под заголовком: сколько игроков в клубе. Суммы и число выплат на публичной главной не показываем. */
export default function TrustStats({ players }: { players: number }) {
  return (
    <div className="pt-stats-wrap">
      <section className="hm-stats pt-stats reveal" aria-label="Клуб в цифрах">
        <div className="hm-stat"><div className="hm-stat-num"><CountUp value={players} /></div><div className="hm-stat-label">игроков в клубе</div></div>
      </section>
    </div>
  );
}
