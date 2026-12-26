'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

import { gamePhotoUrl } from '@/lib/api';

interface Pic { src: string; alt: string }

const TICK_MS = 2800;

/** Четыре «вылетающих» карточки с обложками игр клуба (магазин выключен, поэтому без скинов). Наборы слотов не пересекаются: две одинаковые обложки рядом не встанут. */
const covers = (list: [string, string][]): Pic[] => list.map(([file, alt]) => ({ src: `/games/${file}.jpg`, alt }));
const SLOTS: { tone: 'green' | 'gold' | 'cyan' | 'blue'; pics: Pic[] }[] = [
  { tone: 'gold', pics: covers([['cs2', 'CS2'], ['pubg-pc', 'PUBG PC']]) },
  { tone: 'blue', pics: covers([['brawl-stars', 'Brawl Stars'], ['clash-of-clans', 'Clash of Clans']]) },
  { tone: 'gold', pics: [...covers([['clash-royale', 'Clash Royale']]), { src: gamePhotoUrl('Dota 2'), alt: 'Dota 2' }] },
  { tone: 'green', pics: covers([['pubg-mobile', 'PUBG Mobile']]) },
];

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

  const n = SLOTS.length;
  const slots = SLOTS.map((spec, s) => {
    // тик, на котором этот слот обновлялся в последний раз: слоты обновляются по очереди, каждый раз с новой картинкой
    const last = still ? s : Math.max(tick - ((((tick - s) % n) + n) % n), s);
    const round = Math.floor(last / n);
    return { spec, pic: spec.pics[round % spec.pics.length], key: `${s}-${spec.pics.length > 1 ? last : 0}` };
  });

  return (
    <figure className="hm-hero-art">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/hero-exi.webp" alt="Экси, маскот клуба EGC, играет в телефон на кресле-мешке" width={1300} height={1114} fetchPriority="high" />
      <div className="hn-layer" aria-hidden="true">
        {slots.map((s, i) => (
          <div key={s.key} className={`hn-chip hn-pic hn-s${i} ${s.spec.tone}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.pic.src} alt="" width={480} height={270} loading="eager" />
          </div>
        ))}
      </div>
    </figure>
  );
}
