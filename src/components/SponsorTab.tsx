'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api, Quest, SponsorOverview, peekGet } from '@/lib/api';
import { openQuestFromClick } from '@/lib/questModal';
import { GAME_BANNERS } from '@/lib/gameBanners';
import { STATUS_LABELS, stripUrls, matchesQuery } from '@/lib/quests';
import { SKIN_CARDS, skinNameOf } from '@/lib/skinCards';
import { limitLabel } from '@/lib/limit';
import { readMine, saveMine } from '@/lib/liveCache';
import './sponsor.css';

const ru = (n: number) => n.toLocaleString('ru-RU');

/** Картинка карточки: баннер партнёра, баннер игры или картинка раздела. */
function cardImage(q: Quest, cat: string): string {
  // Банки: общие баннеры из бота - дебетовые «Экси встречает курьера», кредитные «Экси в банке»; свой только у Т-Мобайла
  if (q.partnerKey) return q.partnerKey === 'tmobile' ? '/sponsored/tmobile.webp' : `/sponsored/${q.sponsorCategory === 'credit' ? 'credit' : 'debit'}.webp`;
  return GAME_BANNERS[q.gameName] ?? `/sponsored/${cat}.webp`;
}

/** Максимум награды в рублях для сортировки: из подписи «до 54 ₽», иначе из суммы квеста. */
function rewardKey(q: Quest): number {
  const m = String(limitLabel(q) || q.gameOfferReward || '').match(/(\d[\d\s]*(?:[.,]\d+)?)/);
  if (m) return parseFloat(m[1].replace(/\s/g, '').replace(',', '.')) || 0;
  if ((q.bankRewardRub ?? 0) > 0) return q.bankRewardRub!;
  return q.sponsorReward ? q.rewardCoins / 100 : 0;
}

function rewardText(q: Quest): { main: string; note?: string } {
  const limit = limitLabel(q);
  if ((q.bankRewardRub ?? 0) > 0) return { main: `${ru(q.bankRewardRub!)} ₽`, note: limit ? `от банка и ${limit} к лимиту вывода` : 'от банка' };
  if (limit) return { main: limit, note: 'к лимиту вывода' };
  if (q.gameOfferReward) return { main: q.gameOfferReward };
  if (q.bonusItem) return { main: q.bonusItem.replace(' на 1 месяц', '') };
  if (q.sponsorReward) return { main: q.rewardCoins > 0 ? `${ru(q.rewardCoins / 100)} ₽` : '' };
  return { main: `${ru(q.rewardCoins)} EXC` };
}

function SponsorCard({ q, cat }: { q: Quest; cat: string }) {
  const st = q.submissionStatus;
  const skin = q.bonusItem?.includes('скин ') && q.partnerKey ? SKIN_CARDS[q.partnerKey] : null;
  const href = `/quests/${q.id}`;
  const status = (
    <div className="sp-meta">
      {!skin && q.durationDays > 0 && <span>Срок {q.durationDays === 1 ? '24 ч' : `${q.durationDays} дн`}</span>}
      {q.channelCheck && q.seatsLeft != null && <span>Осталось мест: {q.seatsLeft}</span>}
      {st && <span>{STATUS_LABELS[st] ?? st}</span>}
    </div>
  );
  const go = <span className="sp-go">{st === 'APPROVED' ? 'Открыть' : st ? 'Продолжить' : 'Начать квест'}</span>;

  // Банковский квест со скином: картинка скина, «скин до N ₽», название скина и условия
  if (skin) {
    const withMoney = q.bonusItem!.includes('или скин');
    const rub = q.sponsorReward ? Math.round(q.rewardCoins / 100) : 0;
    return (
      <Link href={href} onClick={e => openQuestFromClick(e, q.id)} className={`sp-card${st ? ' taken' : ''}`}>
        <div className="sp-card-h">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="sp-skin" src={`/sponsored/skins/${q.partnerKey}.webp`} alt="" loading="lazy" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} />
          <div><b>{skin.bank}</b><p className="sp-skin-name">{skinNameOf(q.bonusItem!, skin)}</p></div>
        </div>
        <div className="sp-reward">
          {withMoney ? `${ru(skin.price)} ₽ или скин` : `Скин до ${ru(skin.price)} ₽`}
          {(q.bankRewardRub ?? 0) > 0 && <small>+ {ru(q.bankRewardRub!)} ₽ от банка</small>}
          {rub > 0 && <small>+ {ru(rub)} ₽ на баланс</small>}
        </div>
        <div className="sp-terms">{skin.terms.map(t => <span key={t}>{t}</span>)}</div>
        {status}
        {go}
      </Link>
    );
  }

  const r = rewardText(q);
  return (
    <Link href={href} onClick={e => openQuestFromClick(e, q.id)} className={`sp-card${st ? ' taken' : ''}`}>
      <div className="sp-card-h">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cardImage(q, cat)} alt="" loading="lazy" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} />
        <div>
          <b>{q.title}</b>
          {q.description && <p>{stripUrls(q.description)}</p>}
        </div>
      </div>
      {r.main && <div className="sp-reward">{r.main}{r.note && <small>{r.note}</small>}</div>}
      {status}
      {go}
    </Link>
  );
}

const CAT_KEY = 'egc_limit_cat';
const COUNTRIES = ['Россия', 'Беларусь', 'Казахстан', 'Украина', 'Узбекистан', 'Кыргызстан', 'Германия', 'Польша'];

/** Страна неизвестна: спрашиваем сразу, как бот. После выбора список обновляется под игрока. */
function CountryPicker({ onDone }: { onDone: () => void }) {
  const [other, setOther] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(false); // закрыл без выбора: спросим снова при следующем открытии раздела
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setHidden(true); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const pick = async (country: string) => {
    setBusy(true); setError('');
    try {
      const r = await api.chooseCountry(country);
      if (r.success) onDone(); else setError(r.message);
    } catch {
      setError('Не получилось сохранить страну. Попробуй ещё раз.');
    }
    setBusy(false);
  };
  if (hidden) return null;
  return (
    <div className="sp-modal" onClick={() => setHidden(true)}>
    <div className="sp-modal-box space-y-3" role="dialog" aria-modal="true" aria-label="Выбор страны" onClick={e => e.stopPropagation()}>
      <button type="button" className="sp-modal-x" aria-label="Закрыть" onClick={() => setHidden(true)}>×</button>
      <b className="text-white">Выбери свою страну</b>
      <p className="text-sm" style={{ color: 'var(--muted)' }}>Карты и игры зависят от страны. Укажи ту, где ты сейчас находишься: если ошибиться, квест могут не засчитать.</p>
      <div className="sp-sort sp-countries">
        {COUNTRIES.map(c => <button key={c} type="button" className="hm-pill" disabled={busy} onClick={() => pick(c)}>{c}</button>)}
      </div>
      <form className="sp-country" onSubmit={e => { e.preventDefault(); if (other.trim()) pick(other.trim()); }}>
        <input value={other} onChange={e => setOther(e.target.value)} placeholder="Другая страна" aria-label="Другая страна" />
        <button type="submit" className="hm-pill" disabled={busy || !other.trim()}>Сохранить</button>
      </form>
      {error && <p className="text-sm" style={{ color: '#ffb4b4' }}>{error}</p>}
    </div>
    </div>
  );
}

/** Вкладка «Увеличить лимит»: слева разделы со счётчиками, справа сетка карточек выбранного раздела. */
export default function SponsorTab({ search = '' }: { search?: string }) {
  const [overview, setOverview] = useState<SponsorOverview | null>(() => peekGet<SponsorOverview>('/api/quests/sponsored/overview'));
  const [overviewDone, setOverviewDone] = useState(() => peekGet<SponsorOverview>('/api/quests/sponsored/overview') !== null);
  const [quests, setQuests] = useState<Quest[] | null>(() => peekGet<Quest[]>('/api/quests/sponsored'));
  // Выбранный раздел помним до закрытия вкладки: «назад» из карточки квеста возвращает туда же
  const [cat, pickCat] = useState<string | null>(() => { try { return sessionStorage.getItem(CAT_KEY); } catch { return null; } });
  const setCat = (key: string) => { pickCat(key); try { sessionStorage.setItem(CAT_KEY, key); } catch { /* приватный режим */ } };
  const [sort, setSort] = useState<'new' | 'desc' | 'asc'>('new');

  const load = useCallback(() => {
    api.sponsoredOverview().then(d => { setOverview(d); saveMine('sponsorOverview', d); }).catch(() => setOverview(o => o)).finally(() => setOverviewDone(true));
    api.sponsoredQuests().then(d => { setQuests(d); saveMine('sponsorQuests', d); }).catch(() => setQuests(q => q ?? []));
  }, []);
  useEffect(() => {
    // Сначала прошлый список (считается долго), свежий подменит его следом
    const savedOverview = readMine<SponsorOverview>('sponsorOverview');
    const savedQuests = readMine<Quest[]>('sponsorQuests');
    if (savedOverview && savedQuests) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setOverview(o => o ?? savedOverview);
      setQuests(q => q ?? savedQuests);
      setOverviewDone(true);
      /* eslint-enable react-hooks/set-state-in-effect */
    }
    load();
  }, [load]);

  const searching = search.trim().length > 0;
  const cats = useMemo(() => (overview?.categories ?? []).filter(c => c.count > 0), [overview]);
  const known = cat !== null && (cats.some(c => c.key === cat) || (cat === 'picks' && !!overview?.picks.length));
  const active = known ? cat : cats[0]?.key ?? (overview?.picks.length ? 'picks' : null);

  const list = useMemo(() => {
    const needle = search.trim().toLowerCase();
    // Есть запрос: ищем по всем разделам спонсоров сразу
    let l = (quests ?? []).filter(q => needle ? matchesQuery(q, needle) : q.sponsorCategory === active);
    if (active === 'games' && l.length > 1) {
      const dir = sort === 'asc' ? 1 : -1;
      l = sort === 'new'
        ? [...l].sort((a, b) => (b.highlightNew ? 1 : 0) - (a.highlightNew ? 1 : 0) || rewardKey(b) - rewardKey(a))
        : [...l].sort((a, b) => dir * (rewardKey(a) - rewardKey(b)));
    }
    return l;
  }, [quests, active, sort, search]);

  if (!overviewDone || quests === null) {
    return <div className="py-16 text-center" style={{ color: 'var(--muted)' }}>Загрузка...</div>;
  }

  // Запасной вид, пока у бэкенда нет разделов: плоский список
  if (!overview) {
    const flat = searching ? quests.filter(q => matchesQuery(q, search)) : quests;
    return flat.length === 0
      ? <div className="hm-empty"><b>{searching ? 'Ничего не найдено' : 'Задания появятся скоро'}</b></div>
      : <div className="sp-grid">{flat.map(q => <SponsorCard key={q.id} q={q} cat="quests" />)}</div>;
  }

  const hasDone = cats.length > 0 && cats.every(c => c.done != null);
  const total = cats.reduce((n, c) => n + c.count, 0);
  const doneAll = hasDone ? cats.reduce((n, c) => n + (c.done ?? 0), 0) : 0;
  const current = cats.find(c => c.key === active);

  return (
    <div className="space-y-5">
      <div className="sp-top">
        <div>
          <small>Можно увеличить лимит</small>
          <div className="sp-top-sum">{overview.prizeRub > 0 ? `до ${ru(overview.prizeRub)} ₽` : 'Всё получено'}</div>
        </div>
        <div className="sp-top-side">
          <small>{hasDone ? 'выполнено' : 'квестов'}</small>
          <b>{hasDone ? `${doneAll} из ${total}` : total}</b>
        </div>
      </div>

      {overview.needsCountry && <CountryPicker onDone={load} />}

      <div className="sp-layout">
        <nav className="sp-side" aria-label="Разделы заданий">
          {cats.map(c => (
            <button key={c.key} className={active === c.key ? 'on' : ''} onClick={() => setCat(c.key)}>
              <span>{c.title}</span><i>{c.count}</i>
            </button>
          ))}
          {overview.picks.length > 0 && (
            <button className={active === 'picks' ? 'on' : ''} onClick={() => setCat('picks')}>
              <span>Экси рекомендует</span><i>{overview.picks.length}</i>
            </button>
          )}
        </nav>

        <div>
          {active === 'picks' && !searching ? (
            <>
              <div className="sp-head"><h2>Экси рекомендует</h2><span>{overview.picks.length}</span></div>
              <p className="qs-prize-note" style={{ marginBottom: 14 }}>Это не квесты: EXC за такие переходы не начисляются. Экси просто показывает то, что нашёл за пределами игр клуба.</p>
              <div className="sp-picks">
                {overview.picks.map(p => (
                  <div key={p.key} className="sp-card">
                    <div className="sp-card-h"><div><b>{p.title}</b><p>{p.description}</p></div></div>
                    {p.adLabel && <details className="qs-quote"><summary>Реклама</summary><div><i>{p.adLabel}</i></div></details>}
                    <a className="sp-go" href={p.url} target="_blank" rel="noopener noreferrer">{p.buttonLabel}</a>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="sp-head"><h2>{searching ? 'Результаты поиска' : current?.title ?? 'Задания'}</h2><span>{list.length} квестов</span></div>
              {!searching && current && (current.prizeRub > 0 || current.premium) && (
                <div className="sp-prize">
                  В этом разделе: {current.prizeRub > 0 ? `до +${ru(current.prizeRub)} ₽ к лимиту` : ''}{current.premium ? `${current.prizeRub > 0 ? ', включая ' : ''}скины CS2` : ''}
                </div>
              )}
              {!searching && active === 'games' && list.length > 1 && (
                <div className="sp-sort">
                  <button className={`hm-pill${sort === 'new' ? ' on' : ''}`} onClick={() => setSort('new')}>Сначала новые</button>
                  <button className={`hm-pill${sort === 'desc' ? ' on' : ''}`} onClick={() => setSort('desc')}>Награда ↓</button>
                  <button className={`hm-pill${sort === 'asc' ? ' on' : ''}`} onClick={() => setSort('asc')}>Награда ↑</button>
                </div>
              )}
              {list.length === 0
                ? <div className="hm-empty"><b>{searching ? 'Ничего не найдено' : 'Скоро здесь появятся новые задания'}</b></div>
                : <div className="sp-grid">{list.map(q => <SponsorCard key={q.id} q={q} cat={searching ? q.sponsorCategory ?? 'quests' : active ?? 'quests'} />)}</div>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
