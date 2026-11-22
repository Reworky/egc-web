'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, MyQuest, Quest, QuestSlots } from '@/lib/api';
import { BOT_URL } from '@/lib/contacts';
import PageHead from '@/components/PageHead';
import QuestFilter from '@/components/QuestFilter';
import MyQuests from '@/components/MyQuests';
import QuestBoostBanner from '@/components/QuestBoostBanner';
import SponsorTab from '@/components/SponsorTab';
import UgcTab from '@/components/UgcTab';

type Tab = 'catalog' | 'sponsored' | 'ugc' | 'mine';
const TABS: Tab[] = ['catalog', 'sponsored', 'ugc', 'mine'];

/** Открытая вкладка берётся из ссылки (?tab=sponsored), чтобы на раздел можно было дать прямую ссылку. */
function tabFromUrl(): Tab {
  if (typeof window === 'undefined') return 'catalog';
  const t = new URLSearchParams(window.location.search).get('tab');
  return TABS.includes(t as Tab) ? (t as Tab) : 'catalog';
}

/** Страница «Квесты» для вошедшего игрока: каталог игр и квестов + «Мои квесты». Взять и сдать квест можно прямо на сайте. */
export default function QuestsHub() {
  const [tab, setTab] = useState<Tab>(tabFromUrl);
  const [quests, setQuests] = useState<Quest[] | null>(null);
  const [games, setGames] = useState<string[]>([]);
  const [mine, setMine] = useState<MyQuest[] | null>(null);
  const [slots, setSlots] = useState<QuestSlots | null>(null);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(() => {
    api.questsFor().then(q => { setQuests(q); setFailed(false); }).catch(() => setFailed(true));
    api.gamesFor().then(setGames).catch(() => {});
    api.myQuests().then(setMine).catch(() => setMine([]));
    api.questSlots().then(setSlots).catch(() => {});
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // «Игровые»: без контент-квестов (UGC) и спонсорских, у них свои вкладки (как в мини-аппе)
  const list = (quests ?? []).filter(q => q.gameName !== 'UGC' && !q.sponsored);
  const gameList = games.filter(g => g !== 'UGC');
  const auto = list.filter(q => q.brawlAutoVerify).length;
  const activeCount = (mine ?? []).filter(m => m.status === 'DRAFT' || m.status === 'NEEDS_INFO').length;

  function switchTab(t: Tab) {
    setTab(t);
    // Вкладки «Спонсоры» и «UGC» грузят свои данные сами, общий список нужен только каталогу и «Моим»
    if (t === 'catalog' || t === 'mine') refresh();
    // Адрес обновляем без перезагрузки страницы
    const url = new URL(window.location.href);
    if (t === 'catalog') url.searchParams.delete('tab'); else url.searchParams.set('tab', t);
    window.history.replaceState(null, '', url);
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
          {slots && <span className="pg-chip">Слоты квестов: <b>{slots.used} из {slots.max}</b></span>}
        </>}
        actions={<a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="hm-btn hm-btn-ghost">Открыть бота</a>}
      />

      <QuestBoostBanner />

      <div className="flex flex-wrap gap-1 p-1.5 rounded-2xl w-fit max-w-full" style={{ background: 'var(--bg2)', border: '1px solid var(--border)' }}>
        {([['catalog', 'Игровые'], ['sponsored', 'Спонсоры'], ['ugc', 'UGC'], ['mine', 'Мои']] as const).map(([id, label]) => (
          <button key={id} onClick={() => switchTab(id)} className="px-3 sm:px-5 py-2.5 rounded-xl text-sm font-bold transition-colors"
            style={tab === id ? { background: 'var(--bg3)', color: 'var(--accent2)' } : { color: '#fff' }}>
            {label}
            {id === 'mine' && <span className="hidden sm:inline"> квесты</span>}
            {id === 'mine' && activeCount > 0 && ` · ${activeCount}`}
          </button>
        ))}
      </div>

      {tab === 'sponsored' ? <SponsorTab /> : tab === 'ugc' ? <UgcTab /> : tab === 'catalog' ? (
        quests === null && !failed ? (
          <div className="py-16 text-center" style={{ color: 'var(--muted)' }}>Загрузка...</div>
        ) : failed ? (
          <div className="hm-empty"><b>Не удалось загрузить квесты</b><p>Обнови страницу или попробуй чуть позже</p></div>
        ) : (
          <QuestFilter quests={list} games={gameList} />
        )
      ) : (
        <MyQuests items={mine} onChanged={refresh} />
      )}

      <section className="hm-final reveal">
        <h2 className="font-heading">Нужно привязать игровой тег?</h2>
        <p>Для квестов с автопроверкой тег игры привязывается в боте: кнопка с ссылкой появится на странице квеста, если она понадобится.</p>
        <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="hm-btn hm-btn-main">Открыть EGC в Telegram</a>
      </section>
    </div>
  );
}
