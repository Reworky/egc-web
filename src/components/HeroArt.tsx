'use client';

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';

type Kind = 'gems' | 'pass' | 'gold' | 'case';
interface Variant { amount: string; note: string }

const TICK_MS = 2800;

/** Четыре уведомления «получено из магазина клуба»: гемы, пропуск, игровой набор и кейс. Названия только того, что реально есть в магазине. */
const KINDS: { kind: Kind; label: string; tone: 'green' | 'gold' | 'cyan' | 'blue'; fallback: Variant[] }[] = [
  { kind: 'gems', label: 'гемы в игру из магазина', tone: 'cyan', fallback: [{ amount: '+30 гемов', note: 'за EXC' }, { amount: '+80 гемов', note: 'за EXC' }, { amount: '+170 гемов', note: 'за EXC' }] },
  { kind: 'pass', label: 'пропуск получен', tone: 'gold', fallback: [{ amount: 'Brawl Pass', note: 'Brawl Stars' }, { amount: 'Mini Pass', note: 'Clash Royale' }, { amount: 'Brawl Pass +Plus', note: 'Brawl Stars' }] },
  { kind: 'gold', label: 'игровой набор получен', tone: 'blue', fallback: [{ amount: 'Gold Pass', note: 'Clash of Clans' }, { amount: '+60 UC', note: 'PUBG Mobile' }] },
  { kind: 'case', label: 'кейс из магазина', tone: 'green', fallback: [{ amount: 'Кейс CS2', note: 'за EXC' }, { amount: 'Кейс CS2', note: 'получен' }] },
];

function variantsFor(kind: Kind): Variant[] {
  return KINDS.find(k => k.kind === kind)!.fallback;
}

function KindIcon({ kind }: { kind: Kind }) {
  const p = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  const icons: Record<Kind, ReactNode> = {
    gems: <><path d="M6 4h12l3 5-9 11L3 9z" /><path d="M3 9h18" /></>,
    pass: <path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" />,
    gold: <><rect x="4" y="9" width="16" height="11" rx="2" /><path d="M12 9v11M4 14h16M12 9c-2-4-6-3-5 0M12 9c2-4 6-3 5 0" /></>,
    case: <><path d="M3 8l9-5 9 5v8l-9 5-9-5z" /><path d="M3 8l9 5 9-5M12 13v8" /></>,
  };
  return <svg {...p}>{icons[kind]}</svg>;
}

/** Арт первого экрана: Экси играет в телефон, вокруг по очереди вылетают четыре уведомления (СБП, звёзды, гемы, GRAM). Числа берутся из публичной ленты выплат, если способ в ней есть, иначе показывается пример. */
export default function HeroArt() {
  const [tick, setTick] = useState(0);
  const still = useSyncExternalStore(
    cb => {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      mq.addEventListener('change', cb);
      return () => mq.removeEventListener('change', cb);
    },
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    () => false,
  );

  useEffect(() => {
    if (still) return;
    const t = window.setInterval(() => setTick(v => v + 1), TICK_MS);
    return () => window.clearInterval(t);
  }, [still]);

  const n = KINDS.length;
  const slots = KINDS.map((spec, s) => {
    // тик, на котором этот слот обновлялся в последний раз: слоты обновляются по очереди, каждый раз с новой суммой
    const last = still ? s : Math.max(tick - ((((tick - s) % n) + n) % n), s);
    const variants = variantsFor(spec.kind);
    const round = Math.floor(last / n);
    return { spec, v: variants[round % variants.length], key: `${s}-${last}` };
  });

  return (
    <figure className="hm-hero-art">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/hero-exi.webp" alt="Экси, маскот клуба EGC, играет в телефон на кресле-мешке" width={1300} height={1114} fetchPriority="high" />
      <div className="hn-layer" aria-hidden="true">
        {slots.map((s, i) => (
          <div key={s.key} className={`hn-chip hn-s${i} ${s.spec.tone}`}>
            <i className="hn-ic"><KindIcon kind={s.spec.kind} /></i>
            <b>{s.v.amount}</b>
            <span>{s.spec.label}<small>{s.v.note}</small></span>
          </div>
        ))}
      </div>
    </figure>
  );
}
