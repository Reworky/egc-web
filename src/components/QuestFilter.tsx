'use client';

import { useState, useMemo, useRef } from 'react';
import { Quest } from '@/lib/api';
import QuestTile from './QuestTile';
import { CATEGORY_COLORS, CATEGORY_ORDER } from '@/lib/quests';
import GameBanner from './GameBanner';

type Sort = 'reward' | 'short' | 'default';

const SORTS: { id: Sort; label: string }[] = [
  { id: 'default', label: 'По порядку' },
  { id: 'reward', label: 'Больше награда' },
  { id: 'short', label: 'Короче срок' },
];

const STATIC_GAMES = ['Brawl Stars', 'Clash Royale', 'Clash of Clans', 'PUBG Mobile', 'PUBG PC', 'CS2', 'Dota 2'];

/** Квесты игры: без сложности сразу списком, остальные по группам «Лёгкие / Средние / Сложные» (как в мини-аппе и боте). */
function QuestList({ list }: { list: Quest[] }) {
  const flat = list.filter(q => !q.category || !CATEGORY_ORDER.includes(q.category));
  const groups = CATEGORY_ORDER.map(cat => ({ cat, items: list.filter(q => q.category === cat) })).filter(g => g.items.length);
  return (
    <div className="space-y-5">
      {flat.length > 0 && <div className="hm-quests">{flat.map(q => <QuestTile key={q.id} quest={q} />)}</div>}
      {groups.map(g => (
        <div key={g.cat} className="space-y-3">
          <div className="qs-cat" style={{ color: CATEGORY_COLORS[g.cat] }}>{g.cat}</div>
          <div className="hm-quests">{g.items.map(q => <QuestTile key={q.id} quest={q} />)}</div>
        </div>
      ))}
    </div>
  );
}

export default function QuestFilter({ quests, games: apiGames }: { quests: Quest[]; games: string[] }) {
  const games = apiGames.length > 0 ? apiGames : STATIC_GAMES;
  const [search, setSearch] = useState('');
  // Переход с главной: /quests?game=Название сразу открывает нужную игру
  const [game, setGame] = useState(() => {
    if (typeof window === 'undefined') return 'Все';
    const g = new URLSearchParams(window.location.search).get('game');
    return g && games.includes(g) ? g : 'Все';
  });
  const [autoOnly, setAutoOnly] = useState(false);
  const [sort, setSort] = useState<Sort>('default');
  const resultsRef = useRef<HTMLDivElement>(null);

  // Выбрали игру: прокручиваем к началу списка её квестов
  function pickGame(g: string) {
    setGame(g);
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  const filtered = useMemo(() => {
    const list = quests.filter(q => {
      if (game !== 'Все' && q.gameName !== game) return false;
      if (autoOnly && !q.brawlAutoVerify) return false;
      if (search && !q.title.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
    if (sort === 'reward') list.sort((a, b) => b.rewardCoins - a.rewardCoins);
    if (sort === 'short') list.sort((a, b) => (a.durationDays || 999) - (b.durationDays || 999));
    return list;
  }, [quests, game, autoOnly, search, sort]);

  const byGame = useMemo(() => {
    const activeGames = game === 'Все' ? games : [game];
    return activeGames.reduce<Record<string, Quest[]>>((acc, g) => {
      const list = filtered.filter(q => q.gameName === g);
      if (list.length) acc[g] = list;
      return acc;
    }, {});
  }, [filtered, games, game]);

  return (
    <div className="space-y-6">
      {/* Поиск */}
      <div className="relative">
        <input
          type="text"
          placeholder="Поиск по названию квеста..."
          aria-label="Поиск по названию квеста"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="hm-search"
        />
      </div>

      {/* Фильтры */}
      <div className="space-y-4">
        <div className="space-y-2">
          <div className="hm-filter-label">Игра</div>
          <div className="gm-grid">
            {games.map(g => (
              <GameBanner key={g} name={g} active={game === g} onClick={() => pickGame(game === g ? 'Все' : g)} />
            ))}
            <button type="button" onClick={() => pickGame('Все')} className={`gm-banner no-img${game === 'Все' ? ' on' : ''}`} aria-pressed={game === 'Все'}>
              <span className="gm-name">Все игры</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-x-8 gap-y-4">
          <div className="space-y-2">
            <div className="hm-filter-label">Проверка</div>
            <div className="flex gap-2">
              <button onClick={() => setAutoOnly(false)} className={`hm-pill${!autoOnly ? ' on' : ''}`}>Все</button>
              <button onClick={() => setAutoOnly(true)} className={`hm-pill${autoOnly ? ' on' : ''}`}>Автопроверка</button>
            </div>
          </div>
          <div className="space-y-2">
            <div className="hm-filter-label">Сортировка</div>
            <div className="flex gap-2 flex-wrap">
              {SORTS.map(s => (
                <button key={s.id} onClick={() => setSort(s.id)} className={`hm-pill${sort === s.id ? ' on' : ''}`}>{s.label}</button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Счётчик */}
      <div className="hm-count" ref={resultsRef} style={{ scrollMarginTop: 80 }}><span>{filtered.length} квестов</span></div>

      {/* Результаты */}
      {Object.entries(byGame).map(([g, list]) => (
        <section key={g} className="space-y-4">
          <div className="hm-subhead">
            <h2 className="font-heading">{g}</h2>
            <span>{list.length}</span>
          </div>
          <QuestList list={list} />
        </section>
      ))}

      {filtered.length === 0 && (
        <div className="hm-empty">
          <b>Ничего не найдено</b>
          <p>Попробуй изменить фильтры или поисковый запрос</p>
        </div>
      )}
    </div>
  );
}
