'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import GameBanner from '@/components/GameBanner';

/** Примеры квестов для всплывающей карточки. Показываются только те, что сейчас активны; нет такого - берём другой активный. */
const EXAMPLES: Record<string, string[]> = {
  'CS2': ['Заложи бомбу 8 раз', 'Набери 20 убийств в одном матче', 'Получи 3 звезды MVP за матч'],
  'Dota 2': ['Набери 15 убийств за матч', 'Сделай 10 ассистов за матч', 'Заработай 15,000 золота за матч'],
  'PUBG PC': ['Победи в матче — Chicken Dinner', 'Нанеси 1 000 урона за один матч', 'Выживи до Топ-50'],
  'PUBG Mobile': ['Уничтожь 5 врагов за матч', 'Нанеси 1,200 урона за матч', 'Спаси 1 союзника за матч'],
  'Brawl Stars': ['Набери 80 трофеев', 'Получи любого нового бойца', 'Сыграй 3 боя в команде с другом'],
  'Clash of Clans': ['Набери 80 трофеев', 'Выиграй 3 атаки в мультиплеере', 'Улучши Ратушу до следующего уровня'],
  'Clash Royale': ['Победи в 3 боях в Арене', 'Набери 3 Короны за один бой', 'Задонать 100 карт клану'],
};

/** Карточка игры на главной для гостя: на компьютере подсказка открывается при наведении, на телефоне по нажатию. */
export default function GameCard({ name, titles }: { name: string; titles: string[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const unique = [...new Set(titles)];
  const preferred = (EXAMPLES[name] ?? []).filter(t => unique.includes(t));
  const examples = [...preferred, ...unique.filter(t => !preferred.includes(t))].slice(0, 3);
  const more = unique.length - examples.length;

  return (
    <div ref={ref} className={`gm-card gm-hasq${open ? ' open' : ''}`}>
      <GameBanner name={name} onClick={() => setOpen(v => !v)} />
      <div className="gm-info">
        <b>{name}</b>
      </div>
      <div className="gm-pop">
        <div className="gm-pop-body">
          <strong>{name}</strong>
          <span>Квестов в боте: {unique.length}</span>
          <ul>
            {examples.map(t => <li key={t}>{t.replace(/(\d),(\d{3})/g, '$1 $2')}</li>)}
          </ul>
          {more > 0 && <small>и ещё {more}</small>}
          <Link href="/quests" className="hm-btn hm-btn-main">Смотреть квесты</Link>
        </div>
      </div>
    </div>
  );
}
