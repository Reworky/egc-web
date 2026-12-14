'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

interface Pic { src: string; alt: string }

const TICK_MS = 2800;

/** Четыре «вылетающих» карточки с картинками того, что игрок получает из магазина клуба: скины CS2, кейсы, UC и G-Coin PUBG. Только то, что есть в магазине. */
const skins = (names: string[]): Pic[] => names.map(f => ({ src: `/cs2/skins/${f}.jpg`, alt: 'Скин CS2' }));
const cases = (names: string[]): Pic[] => names.map(f => ({ src: `/cs2/cases/${f}.jpg`, alt: 'Кейс CS2' }));
const SLOTS: { tone: 'green' | 'gold' | 'cyan' | 'blue'; pics: Pic[] }[] = [
  { tone: 'gold', pics: skins(['alpine_camo', 'atheris', 'bronze_deco', 'capillary', 'elite_build', 'fever_dream', 'heat_treated', 'night_terror', 'power_loader', 'seasons', 'solitude', 'ticket_to_hell', 'wintergreen']) },
  { tone: 'blue', pics: cases(['clutch', 'cs20', 'danger_zone', 'dreams_nightmares', 'falchion', 'fever', 'fracture', 'gallery', 'gamma', 'horizon', 'kilowatt', 'prisma', 'prisma2', 'recoil', 'revolution', 'revolver', 'shadow', 'snakebite', 'spectrum2']) },
  { tone: 'gold', pics: [{ src: '/shop/pubg-mobile-uc.jpg', alt: 'UC для PUBG Mobile' }, { src: '/shop/pubg-pc-gcoin.jpg', alt: 'G-Coin для PUBG' }] },
  { tone: 'green', pics: skins(['amber_fade_r8', 'block18', 'candy_apple', 'cortex', 'etch_lord', 'food_chain', 'moonrise', 'pit_viper', 'red_quartz', 'slate', 'steel_delta', 'tooth_fairy']) },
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
    return { spec, pic: spec.pics[round % spec.pics.length], key: `${s}-${last}` };
  });

  return (
    <figure className="hm-hero-art">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/hero-exi.webp" alt="Экси, маскот клуба EGC, играет в телефон на кресле-мешке" width={1300} height={1114} fetchPriority="high" />
      <div className="hn-layer" aria-hidden="true">
        {slots.map((s, i) => (
          <div key={s.key} className={`hn-chip hn-pic hn-s${i} ${s.spec.tone}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.pic.src} alt="" width={480} height={360} loading="eager" />
          </div>
        ))}
      </div>
    </figure>
  );
}
