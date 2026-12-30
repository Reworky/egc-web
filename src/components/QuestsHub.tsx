'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api, MyQuest, Quest, peekGet } from '@/lib/api';
import { isLimitQuest, matchesQuery } from '@/lib/quests';
import PageHead from '@/components/PageHead';
import QuestFilter from '@/components/QuestFilter';
import MyQuests from '@/components/MyQuests';
import QuestBoostBanner from '@/components/QuestBoostBanner';
import QuestModal from '@/components/QuestModal';
import QuestTicker from '@/components/QuestTicker';
import { matchPlatform, PLATFORMS, type Platform } from '@/components/QuestsTop';

type Tab = 'catalog' | 'mine';
const TABS: Tab[] = ['catalog', 'mine'];

/** Открытая вкладка берётся из ссылки (?tab=mine), чтобы на раздел можно было дать прямую ссылку. */
function tabFromUrl(): Tab {
  if (typeof window === 'undefined') return 'catalog';
  const t = new URLSearchParams(window.location.search).get('tab');
  return TABS.includes(t as Tab) ? (t as Tab) : 'catalog';
}

/** Страница «Квесты» для вошедшего игрока: каталог игр и квестов + «Мои квесты». Взять и сдать квест можно прямо на сайте. */
export default function QuestsHub() {
  const [tab, setTab] = useState<Tab>(tabFromUrl);
  const tabRef = useRef(tab);
  useEffect(() => { tabRef.current = tab; }, [tab]);
  const [quests, setQuests] = useState<Quest[] | null>(() => peekGet<Quest[]>('/api/quests'));
  const [games, setGames] = useState<string[]>(() => peekGet<string[]>('/api/quests/games') ?? []);
  const [mine, setMine] = useState<MyQuest[] | null>(() => peekGet<MyQuest[]>('/api/quests/mine'));
  const [failed, setFailed] = useState(false);
  const [platform, setPlatform] = useState<Platform>('all');
  const [search, setSearch] = useState('');

  const refresh = useCallback(() => {
    api.questsFor().then(q => { setQuests(q); setFailed(false); }).catch(() => setFailed(true));
    api.gamesFor().then(setGames).catch(() => {});
    api.myQuests().then(setMine).catch(() => setMine([]));
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // Задания на лимит переехали в «Вывод»: старые ссылки ?tab=sponsored ведут туда
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('tab') === 'sponsored') window.location.replace('/cashout/limit');
  }, []);

  // Меню сайта («Квесты» / «Мои квесты») переключает вкладку без перезагрузки страницы
  useEffect(() => {
    const on = (e: Event) => {
      const t = (e as CustomEvent<string>).detail as Tab;
      if (TABS.includes(t) && t !== tabRef.current) { setTab(t); refresh(); }
    };
    window.addEventListener('egc:quests-tab', on);
    return () => window.removeEventListener('egc:quests-tab', on);
  }, [refresh]);

  // «Игровые»: без контент-квестов (UGC), спонсорских и партнёрских игр - задания на лимит живут в «Увеличить лимит»
  const needle = search.trim().toLowerCase();
  const catalog = (quests ?? []).filter(q => q.gameName !== 'UGC' && !q.sponsored && !q.externalAutoApprove);
  const list = catalog.filter(q => matchPlatform(q, platform) && (!needle || matchesQuery(q, needle)));
  // Кнопки платформ, под которыми нет ни одного квеста, не показываем
  const platforms = PLATFORMS.map(p => p.id).filter(id => id === 'all' || catalog.some(q => matchPlatform(q, id)));
  const gameList = games.filter(g => g !== 'UGC');
  const activeCount = (mine ?? []).filter(m => !isLimitQuest(m)).filter(m => m.status === 'DRAFT' || m.status === 'NEEDS_INFO').length;

  function switchTab(t: Tab) {
    setTab(t);
    refresh();
    // Адрес обновляем без перезагрузки страницы
    const url = new URL(window.location.href);
    if (t === 'catalog') url.searchParams.delete('tab'); else url.searchParams.set('tab', t);
    window.history.replaceState(null, '', url);
    window.dispatchEvent(new CustomEvent('egc:quests-tab', { detail: t }));
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
      <PageHead
        title="Квесты"
      />

      <QuestTicker />

      <QuestBoostBanner />

      <div className="seg flex flex-wrap gap-1 w-fit max-w-full" style={{ background: 'var(--bg2)', borderRadius: 999 }}>
        {([['catalog', 'Игровые'], ['mine', 'Мои']] as const).map(([id, label]) => (
          <button key={id} onClick={() => switchTab(id)} className="px-3 sm:px-5 py-2.5 rounded-full text-sm font-bold transition-colors"
            style={tab === id ? { background: 'var(--btn-main)', color: '#fff' } : { color: '#fff' }}>
            {label}
            {id === 'mine' && <span className="hidden sm:inline"> квесты</span>}
            {id === 'mine' && activeCount > 0 && ` · ${activeCount}`}
          </button>
        ))}
      </div>

      {tab === 'catalog' && (
        <input type="text" value={search} onChange={e => setSearch(e.target.value)} className="hm-search"
          placeholder="Поиск по названию квеста..." aria-label="Поиск по названию квеста" />
      )}

      {tab === 'catalog' ? (
        quests === null && !failed ? (
          <div className="py-16 text-center" style={{ color: 'var(--muted)' }}>Загрузка...</div>
        ) : failed ? (
          <div className="hm-empty"><b>Не удалось загрузить квесты</b><p>Обнови страницу или попробуй чуть позже</p></div>
        ) : (
          <QuestFilter quests={list} games={gameList} platform={platform} onPlatform={setPlatform} platforms={platforms} searching={!!needle} />
        )
      ) : (
        <MyQuests items={mine && mine.filter(m => !isLimitQuest(m))} onChanged={refresh} />
      )}

      <QuestModal onClosed={refresh} />
    </div>
  );
}
