'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, RewardItem, Wallet, DonateCatalog, peekGet } from '@/lib/api';
import { money } from '@/lib/money';
import { useAuth } from '@/lib/useAuth';
import PageHead from '@/components/PageHead';
import GameBanner from '@/components/GameBanner';
import PurchaseModal from '@/components/PurchaseModal';
import MyOrders from '@/components/MyOrders';
import Balances from '@/components/Balances';
import Cs2Shop from '@/components/Cs2Shop';
import StarsShop from '@/components/StarsShop';
import './shop.css';

const STEAM = 'Пополнение Steam';
/** Порядок плиток: как в мини-аппе и боте. Остальные категории идут следом. */
/** Скидка за рубли с доплатой звёздами Telegram: выключена до решения владельца (17.12.2026). */
const HYBRID_STARS_ENABLED = false;

const ORDER = ['CS2', STEAM, 'PUBG Mobile', 'PUBG PC', 'Brawl Stars', 'Clash Royale', 'Clash of Clans'];
/** Эти разделы пока не на сайте: CS2 (скины, кейсы, капсулы), рамки и титулы. */
const HIDDEN = new Set(['Кастомизация', 'CS2 кейсы', 'CS2 скины', 'CS2 капсулы']);

const ru = (n: number) => n.toLocaleString('ru-RU');

/** Положение блока на странице так, чтобы он встал сразу под закреплённой шапкой. */
function elementTop(el: HTMLElement | null): number | null {
  if (!el) return null;
  const navH = document.querySelector('nav')?.getBoundingClientRect().height ?? 0;
  return el.getBoundingClientRect().top + window.scrollY - navH - 24;
}

/** Плавный доезд (около 0,9 с, с замедлением у цели). Цель пересчитывается на каждом кадре: страница дорисовывается
 *  не сразу, и движение не рвётся. Пользователь крутит сам - уступаем сразу. Возвращает отмену. */
function smoothScrollTo(getTop: () => number | null, delayMs: number): () => void {
  let raf = 0;
  let cancelled = false;
  const stop = () => { cancelled = true; };
  window.addEventListener('wheel', stop, { passive: true, once: true });
  window.addEventListener('touchmove', stop, { passive: true, once: true });
  const start = setTimeout(() => {
    const from = window.scrollY;
    const t0 = performance.now();
    const step = (now: number) => {
      if (cancelled) return;
      const target = getTop();
      if (target === null) return;
      const t = Math.min(1, (now - t0) / 900);
      window.scrollTo(0, from + (target - from) * (1 - Math.pow(1 - t, 3)));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }, delayMs);
  return () => {
    clearTimeout(start);
    cancelAnimationFrame(raf);
    window.removeEventListener('wheel', stop);
    window.removeEventListener('touchmove', stop);
  };
}

/** Магазин для вошедшего игрока: плитки игр и товары за EXC и рубли. Telegram Stars покупаются здесь за рубли. */
export default function ShopHub() {
  const [items, setItems] = useState<RewardItem[] | null>(() => peekGet<RewardItem[]>('/api/shop/items'));
  const [wallet, setWallet] = useState<Wallet | null>(() => peekGet<Wallet>('/api/wallet'));
  const [donate, setDonate] = useState<DonateCatalog | null>(null);
  const [failed, setFailed] = useState(false);
  const [game, setGame] = useState<string>('Все');
  const [buying, setBuying] = useState<RewardItem | null>(null);
  const [tab, setTab] = useState<'items' | 'mine'>(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === 'mine' ? 'mine' : 'items');

  function switchTab(t: 'items' | 'mine') {
    setTab(t);
    const url = new URL(window.location.href);
    if (t === 'items') url.searchParams.delete('tab'); else url.searchParams.set('tab', t);
    window.history.replaceState(null, '', url);
  }

  const load = useCallback(() => {
    api.shopItemsFor().then(i => { setItems(i); setFailed(false); }).catch(() => setFailed(true));
    api.wallet().then(setWallet).catch(() => {});
    api.donateCatalog().then(setDonate).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);
  // После покупки или отмены заявки обновляем и профиль: балансы в шапке меняются сразу
  const { refresh } = useAuth();
  // Выбрал игру - страница сама подводит к товарам этой игры, листать вручную не нужно
  const productsRef = useRef<HTMLDivElement | null>(null);
  const scrollPending = useRef(false);
  function pickGame(g: string) {
    setGame(g);
    scrollPending.current = g !== 'Все';
  }
  useEffect(() => {
    if (!scrollPending.current) return;
    scrollPending.current = false;
    return smoothScrollTo(() => elementTop(productsRef.current), 80);
  }, [game]);

  const changed = useCallback(() => { refresh(); load(); }, [refresh, load]);

  // Раздел «CS2» в данных - это пополнение Steam: у него своя плитка, как в мини-аппе
  const byGame = useMemo(() => {
    const acc: Record<string, RewardItem[]> = {};
    for (const it of items ?? []) {
      if (HIDDEN.has(it.category)) continue;
      const cat = !it.category || it.category === 'CS2' ? STEAM : it.category;
      (acc[cat] ??= []).push(it);
    }
    return acc;
  }, [items]);
  const games = useMemo(() => {
    const names = Object.keys(byGame);
    // CS2 (скины, кейсы, капсулы) идёт отдельным разделом и есть всегда: каталог подгружается сам
    const all = ['CS2', ...names.filter(n => n !== 'CS2')];
    return [...ORDER.filter(n => all.includes(n)), ...all.filter(n => !ORDER.includes(n))];
  }, [byGame]);

  /** Скидка за рубли для позиции доната: остаток оплачивается звёздами в Telegram (17.12.2026). */
  const hybridFor = useCallback((it: RewardItem) => {
    if (!HYBRID_STARS_ENABLED) return null; // 17.12.2026 (владелец): звёзды пока скрыты, оплата только рублями

    for (const g of donate?.games ?? []) {
      const p = g.packages.find(x => x.excItemId === it.id);
      if (p && p.sponsorPart > 0 && p.excStars > 0 && p.starsPrice > 0) {
        return { gameKey: g.gameKey, packageKey: p.key, stars: p.excStars, rubUnits: p.sponsorPart, tagLinked: g.tagLinked,
          discount: Math.max(0, Math.round((100 * (p.starsPrice - p.excStars)) / p.starsPrice)) };
      }
    }
    return null;
  }, [donate]);

  const rubles = wallet?.sponsorBalanceEnabled && (wallet.sponsorApi ?? 0) >= 1;
  // Ссылка из мини-аппа «?to=stars» / «?to=cs2»: сразу ведём к нужному разделу, а не оставляем на общей витрине
  const wantedRef = useRef<string | null>(null);
  const starsRef = useRef<HTMLDivElement | null>(null);
  const [starsPing, setStarsPing] = useState(0);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const to = params.get('to');
    if (!to) return;
    wantedRef.current = to.toLowerCase();
    params.delete('to');
    window.history.replaceState(null, '', window.location.pathname + (params.size ? `?${params}` : '') + window.location.hash);
  }, []);
  useEffect(() => {
    const to = wantedRef.current;
    if (!to || items === null || wallet === null) return;
    wantedRef.current = null;
    if (to === 'cs2') pickGame('CS2');
    else if (to === 'stars') setStarsPing(n => n + 1);
    else {
      // игра по названию или ключу из мини-аппа: «Brawl Stars» / brawl_stars; пополнение Steam приходит как steam_topup
      const norm = (v: string) => v.toLowerCase().replace(/_/g, ' ').trim();
      const want = norm(to) === 'steam topup' ? norm(STEAM) : norm(to);
      const found = games.find(g => norm(g) === want);
      if (found) pickGame(found);
    }
  }, [items, wallet, games]);
  useEffect(() => {
    if (!starsPing) return;
    return smoothScrollTo(() => elementTop(starsRef.current), 150);
  }, [starsPing]);
  const shown = game === 'Все' ? games : games.filter(g => g === game);
  const total = games.reduce((n, g) => n + (byGame[g]?.length ?? 0), 0);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
      <PageHead
        kicker="Награды"
        title="Магазин"
        text="Выбери игру и товар: цена в рублях видна до покупки. Рубли можно получить, обменяв EXC в разделе «Вывод»."
        chips={<span className="pg-chip"><b>{total}</b> товаров</span>}
      />
      {wallet && <Balances coins={wallet.coins} rubleUnits={rubles ? (wallet.sponsorCoins ?? 0) : null} />}

      <div className="seg flex flex-wrap gap-1 w-fit max-w-full" style={{ background: 'var(--bg2)', border: '1px solid var(--border)' }}>
        {([['items', 'Товары'], ['mine', 'Мои заявки']] as const).map(([id, label]) => (
          <button key={id} onClick={() => switchTab(id)} className="px-3 sm:px-5 py-2.5 rounded-xl text-sm font-bold transition-colors"
            style={tab === id ? { background: 'var(--bg3)', color: 'var(--accent2)' } : { color: '#fff' }}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'mine' ? (
        <MyOrders onChanged={changed} />
      ) : items === null && !failed ? (
        <div className="py-16 text-center" style={{ color: 'var(--muted)' }}>Загрузка...</div>
      ) : failed ? (
        <div className="hm-empty"><b>Не удалось загрузить магазин</b><p>Обнови страницу или попробуй чуть позже</p></div>
      ) : (
        <>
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

          {/* Минимальная высота: у игры с малым числом товаров страница иначе короче экрана и до шапки не доезжает */}
          <div ref={productsRef} className="space-y-8" style={game !== 'Все' ? { minHeight: 'calc(100dvh - 90px)' } : undefined}>
          {shown.map(g => (
            <section key={g} className="space-y-4">
              <div className="hm-subhead"><h2 className="font-heading">{g}</h2>{g !== 'CS2' && <span>{byGame[g].length}</span>}</div>
              {g === 'CS2' ? (
                game === 'CS2' ? (
                  <Cs2Shop items={items ?? []} coins={wallet?.coins ?? null} rubleUnits={rubles ? (wallet?.sponsorCoins ?? 0) : null} onBought={changed} />
                ) : (
                  <button type="button" className="hm-quest qs-tile shop-tile" onClick={() => setGame('CS2')}>
                    <h3>Скины, кейсы и капсулы</h3>
                    <p>Предметы CS2 приходят обменом Steam. Нажми, чтобы открыть раздел.</p>
                  </button>
                )
              ) : (
              <div className="hm-quests">
                {byGame[g].map(it => (
                  <button key={it.id} type="button" className={`hm-quest qs-tile shop-tile${it.locked ? ' taken' : ''}`} onClick={() => setBuying(it)}>
                    <h3>{it.title}</h3>
                    {it.description && <p>{it.description}</p>}
                    <div className="qs-reward">
                      {it.rubleShop && (it.sponsorPrice ?? 0) > 0
                        ? <span className="qs-rw bank">{money(it.sponsorPrice!)}</span>
                        : <span className="qs-rw exc">{ru(it.effectivePrice)} EXC</span>}
                    </div>
                    {it.locked && <div className="qs-meta"><span>{it.statusNote || 'Недоступно'}</span></div>}
                  </button>
                ))}
              </div>
              )}
            </section>
          ))}
          </div>

          {rubles && game === 'Все' && <div ref={starsRef}><StarsShop rubleUnits={wallet?.sponsorCoins ?? 0} onBought={changed} /></div>}

          {total === 0 && (
            <div className="hm-empty"><b>Товары не найдены</b><p>Загляни чуть позже: ассортимент обновляется.</p></div>
          )}
        </>
      )}

      {buying && (
        <PurchaseModal
          item={buying}
          coins={wallet?.coins ?? null}
          rubleUnits={rubles ? (wallet?.sponsorCoins ?? 0) : null}
          hybrid={hybridFor(buying)}
          onClose={() => setBuying(null)}
          onBought={changed}
        />
      )}
    </div>
  );
}
