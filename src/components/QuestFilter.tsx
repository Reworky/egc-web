'use client';

import { useState, useMemo, useRef } from 'react';
import { Quest } from '@/lib/api';
import QuestTile from './QuestTile';
import { CATEGORY_COLORS, CATEGORY_ORDER, pluralQuests } from '@/lib/quests';
import QuestsTop, { PlatformFilter, type Platform } from './QuestsTop';
import './sponsor.css';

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

export default function QuestFilter({ quests, games: apiGames, platform, onPlatform, platforms, searching }: {
  quests: Quest[]; games: string[]; platform: Platform; onPlatform: (p: Platform) => void; platforms: Platform[]; searching: boolean;
}) {
  const games = apiGames.length > 0 ? apiGames : STATIC_GAMES;
  const [game, setGame] = useState(() => {
    if (typeof window === 'undefined') return 'Все';
    const g = new URLSearchParams(window.location.search).get('game');
    return g && games.includes(g) ? g : 'Все';
  });
  const [sort, setSort] = useState<Sort>('default');
  const resultsRef = useRef<HTMLDivElement>(null);

  function pickGame(g: string) {
    setGame(g);
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    quests.forEach(q => { m[q.gameName] = (m[q.gameName] ?? 0) + 1; });
    return m;
  }, [quests]);
  // В столбике только игры, где что-то осталось после поиска и фильтра платформы. Если у выбранной ничего нет, показываем «Все игры»
  // (сам выбор помним: вернётся фильтр - вернётся игра)
  const sideGames = games.filter(g => (counts[g] ?? 0) > 0);
  const active = game !== 'Все' && counts[game] ? game : 'Все';

  const shown = useMemo(() => {
    const list = quests.filter(q => searching || active === 'Все' || q.gameName === active);
    if (sort === 'reward') list.sort((a, b) => b.rewardCoins - a.rewardCoins);
    if (sort === 'short') list.sort((a, b) => (a.durationDays || 999) - (b.durationDays || 999));
    return list;
  }, [quests, active, sort, searching]);

  const byGame = useMemo(() => {
    const names = [...games, ...Array.from(new Set(shown.map(q => q.gameName))).filter(n => !games.includes(n))];
    return names.reduce<Record<string, Quest[]>>((acc, g) => {
      const list = shown.filter(q => q.gameName === g);
      if (list.length) acc[g] = list;
      return acc;
    }, {});
  }, [shown, games]);

  return (
    <div className="sp-layout">
      <nav className="sp-side" aria-label="Игры">
        <button className={active === 'Все' ? 'on' : ''} onClick={() => pickGame('Все')}><span>Все игры</span><i>{quests.length}</i></button>
        {sideGames.map(g => (
          <button key={g} className={active === g ? 'on' : ''} onClick={() => pickGame(g)}><span>{g}</span><i>{counts[g] ?? 0}</i></button>
        ))}
      </nav>

      <div className="space-y-6" ref={resultsRef} style={{ scrollMarginTop: 80 }}>
        <PlatformFilter platform={platform} onPlatform={onPlatform} available={platforms} />

        {active === 'Все' && !searching && <QuestsTop quests={quests} />}

        {active !== 'Все' && !searching && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="hm-subhead" style={{ margin: 0 }}><h2 className="font-heading">{active}</h2><span>{shown.length}</span></div>
            <div className="flex gap-2 flex-wrap">
              {SORTS.map(s => (
                <button key={s.id} onClick={() => setSort(s.id)} className={`hm-pill${sort === s.id ? ' on' : ''}`}>{s.label}</button>
              ))}
            </div>
          </div>
        )}

        {searching && <div className="hm-count"><span>{shown.length} {pluralQuests(shown.length)}</span></div>}

        {(active === 'Все' || searching)
          ? Object.entries(byGame).map(([g, list]) => (
            <section key={g} className="space-y-4">
              <div className="hm-subhead"><h2 className="font-heading">{g}</h2><span>{list.length}</span></div>
              <QuestList list={list} />
            </section>
          ))
          : shown.length > 0 && <QuestList list={shown} />}

        {shown.length === 0 && (
          <div className="hm-empty">
            <b>Ничего не найдено</b>
            <p>Попробуй изменить фильтры или поисковый запрос</p>
          </div>
        )}
      </div>
    </div>
  );
}
