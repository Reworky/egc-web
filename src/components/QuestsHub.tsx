'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api, MyQuest, Quest, peekGet } from '@/lib/api';
import PageHead from '@/components/PageHead';
import QuestFilter from '@/components/QuestFilter';
import MyQuests from '@/components/MyQuests';
import QuestBoostBanner from '@/components/QuestBoostBanner';
import SponsorTab from '@/components/SponsorTab';
import QuestModal from '@/components/QuestModal';
import QuestsTop, { matchPlatform, type Platform } from '@/components/QuestsTop';
import LeaderboardTabs from '@/components/LeaderboardTabs';

type Tab = 'catalog' | 'sponsored' | 'mine';
const TABS: Tab[] = ['catalog', 'sponsored', 'mine'];

/** Открытая вкладка берётся из ссылки (?tab=sponsored), чтобы на раздел можно было дать прямую ссылку. */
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

  const refresh = useCallback(() => {
    api.questsFor().then(q => { setQuests(q); setFailed(false); }).catch(() => setFailed(true));
    api.gamesFor().then(setGames).catch(() => {});
    api.myQuests().then(setMine).catch(() => setMine([]));
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // Меню сайта («Квесты» / «Мои квесты») переключает вкладку без перезагрузки страницы
  useEffect(() => {
    const on = (e: Event) => {
      const t = (e as CustomEvent<string>).detail as Tab;
      if (TABS.includes(t) && t !== tabRef.current) { setTab(t); if (t !== 'sponsored') refresh(); }
    };
    window.addEventListener('egc:quests-tab', on);
    return () => window.removeEventListener('egc:quests-tab', on);
  }, [refresh]);

  // «Игровые»: без контент-квестов (UGC) и спонсорских, у них свои вкладки (как в мини-аппе)
  const list = (quests ?? []).filter(q => q.gameName !== 'UGC' && !q.sponsored && matchPlatform(q, platform));
  const gameList = games.filter(g => g !== 'UGC');
  const auto = list.filter(q => q.brawlAutoVerify).length;
  const activeCount = (mine ?? []).filter(m => m.status === 'DRAFT' || m.status === 'NEEDS_INFO').length;

  function switchTab(t: Tab) {
    setTab(t);
    // Вкладка «Спонсоры» грузит свои данные сами, общий список нужен только каталогу и «Моим»
    if (t === 'catalog' || t === 'mine') refresh();
    // Адрес обновляем без перезагрузки страницы
    const url = new URL(window.location.href);
    if (t === 'catalog') url.searchParams.delete('tab'); else url.searchParams.set('tab', t);
    window.history.replaceState(null, '', url);
    window.dispatchEvent(new CustomEvent('egc:quests-tab', { detail: t }));
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
      <PageHead
        kicker="Каталог"
        title="Квесты"
        text="Выбери игру и квест: награда в EXC видна до старта. Для многих квестов прогресс считается сам по твоему игровому тегу, остальные подтверждаются скриншотом."
        chips={<>
          <span className="pg-chip"><b>{list.length}</b> квестов</span>
          <span className="pg-chip"><b>{gameList.length}</b> игр</span>
          {auto > 0 && <span className="pg-chip green"><b>{auto}</b> с автопроверкой</span>}
        </>}
      />

      <QuestBoostBanner />

      <div className="flex flex-wrap gap-1 p-1.5 rounded-2xl w-fit max-w-full" style={{ background: 'var(--bg2)', border: '1px solid var(--border)' }}>
        {([['catalog', 'Игровые'], ['sponsored', 'Спонсоры'], ['mine', 'Мои']] as const).map(([id, label]) => (
          <button key={id} onClick={() => switchTab(id)} className="px-3 sm:px-5 py-2.5 rounded-xl text-sm font-bold transition-colors"
            style={tab === id ? { background: 'var(--bg3)', color: 'var(--accent2)' } : { color: '#fff' }}>
            {label}
            {id === 'mine' && <span className="hidden sm:inline"> квесты</span>}
            {id === 'mine' && activeCount > 0 && ` · ${activeCount}`}
          </button>
        ))}
      </div>

      {tab === 'sponsored' ? <SponsorTab /> : tab === 'catalog' ? (
        quests === null && !failed ? (
          <div className="py-16 text-center" style={{ color: 'var(--muted)' }}>Загрузка...</div>
        ) : failed ? (
          <div className="hm-empty"><b>Не удалось загрузить квесты</b><p>Обнови страницу или попробуй чуть позже</p></div>
        ) : (
          <>
            <QuestsTop quests={list} platform={platform} onPlatform={setPlatform} />
            <QuestFilter quests={list} games={gameList} />
          </>
        )
      ) : (
        <MyQuests items={mine} onChanged={refresh} />
      )}

      {tab === 'catalog' && (
        <section className="space-y-4">
          <h2 className="qt-h">Рейтинг игроков</h2>
          <LeaderboardTabs limit={10} />
        </section>
      )}

      <QuestModal onClosed={refresh} />
    </div>
  );
}
