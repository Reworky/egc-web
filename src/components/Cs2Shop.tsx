'use client';

import { useEffect, useMemo, useState } from 'react';
import { api, Cs2Case, Cs2Skins, RewardItem } from '@/lib/api';
import { CAPSULE_IMAGES } from '@/lib/cs2Capsules';
import PurchaseModal from '@/components/PurchaseModal';
import { money } from '@/lib/money';

const ru = (n: number) => n.toLocaleString('ru-RU');

/** Цена позиции: рубли (единицы 100 = 1 ₽) в магазине за рубли, иначе EXC; fallback - цена каталога, пока позиции нет. */
const priceOf = (item: RewardItem | null | undefined, fallback: number) =>
  item ? (item.rubleShop && (item.sponsorPrice ?? 0) > 0 ? item.sponsorPrice! : item.effectivePrice) : fallback;

const TRADE_URL = /^https?:\/\/steamcommunity\.com\/tradeoffer\/new\/\?partner=\d+/i;

/** Предупреждение про обмен: то же, что в мини-аппе и боте. */
const WARNING = (
  <div className="shop-warn">
    <b>Прими обмен за 5 минут и не отменяй.</b><br />
    Иначе кейсы, скины и капсулы закроются на 30 дней, возможны ограничения Steam и маркетплейса.<br />
    Отменишь принятый: рубли не вернутся, Steam на 30 дней закроет обмены и отменит обмены за 7 дней.
  </div>
);

interface Entry {
  key: string;
  title: string;
  sub?: string | null;
  sheetTitle: string;
  subtitle: string;
  image: string;
  price: number;
  item: RewardItem | null;
  buyWhat?: string;
  details?: React.ReactNode;
}

type Sub = 'skins' | 'cases' | 'capsules';

/** CS2 в магазине сайта: скины, кейсы и капсулы за EXC и рубли, выдача обменом Steam по ссылке игрока. */
export default function Cs2Shop({ items, coins, rubleUnits, onBought }: {
  items: RewardItem[];
  coins: number | null;
  rubleUnits: number | null;
  onBought: () => void;
}) {
  const [skins, setSkins] = useState<Cs2Skins | null>(null);
  const [cases, setCases] = useState<Cs2Case[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [sub, setSub] = useState<Sub>('skins');
  const [type, setType] = useState('all');
  const [onlyAffordable, setOnlyAffordable] = useState(false);
  const [expensiveFirst, setExpensiveFirst] = useState(false);
  const [picked, setPicked] = useState<Entry | null>(null);
  const [usedUrl, setUsedUrl] = useState<string | null>(null);

  useEffect(() => {
    api.cs2Skins().then(setSkins).catch(() => setFailed(true));
    api.cs2Cases().then(setCases).catch(() => setFailed(true));
  }, []);

  const byId = useMemo(() => new Map(items.map(i => [i.id, i])), [items]);
  const hasSkins = (skins?.skins.length ?? 0) > 0;
  const tab: Sub = sub === 'skins' && skins && !hasSkins ? 'cases' : sub;

  const entries: Entry[] | null = useMemo(() => {
    if (tab === 'skins') {
      if (!skins) return null;
      return skins.skins.filter(s => type === 'all' || s.type === type).map(s => {
        const [weapon, finish] = s.name.split(' | ');
        const item = s.itemId ? byId.get(s.itemId) ?? null : null;
        return { key: s.key, title: finish || s.name, sub: finish ? weapon : null, sheetTitle: s.name, subtitle: `Состояние: ${s.wear}`,
          image: `/cs2/skins/${s.key}.jpg`, price: priceOf(item, s.priceExc), item };
      });
    }
    if (tab === 'cases') {
      if (!cases) return null;
      return cases.map(c => {
        const item = c.itemId ? byId.get(c.itemId) ?? null : null;
        return {
          key: c.key, title: c.name, sheetTitle: `Кейс «${c.name}»`, image: `/cs2/cases/${c.key}.jpg`, item, price: priceOf(item, c.priceExc),
          subtitle: c.withKey ? 'Кейс + ключ' : 'Без ключа: ключ покупается в Steam', buyWhat: 'кейс',
          details: c.skins.length > 0 && (
            <details className="shop-contents">
              <summary>Что может выпасть ({c.skins.length})</summary>
              <ul>{c.skins.map(x => <li key={x}>{x}</li>)}</ul>
              <p className="shop-desc">Ножи и перчатки в список не входят.</p>
            </details>
          ),
        };
      });
    }
    return items.filter(i => i.category === 'CS2 капсулы').map(i => {
      const name = i.title.replace(/^CS2 (скин|кейс|капсула) - /, '');
      const t = name.replace(/^Капсула с наклейками /, '');
      return { key: String(i.id), title: t.charAt(0).toUpperCase() + t.slice(1), sheetTitle: name, subtitle: 'Открывается без ключа',
        image: CAPSULE_IMAGES[i.title] ?? '', price: priceOf(i, i.effectivePrice), item: i };
    });
  }, [tab, skins, cases, items, byId, type]);

  const shown = (entries ?? [])
    .filter(e => !onlyAffordable || (e.item?.rubleShop ? rubleUnits !== null && e.price <= rubleUnits : coins !== null && e.price <= coins))
    .sort((a, b) => (expensiveFirst ? b.price - a.price : a.price - b.price));

  if (failed && !skins && !cases) return <div className="hm-empty"><b>Не удалось загрузить CS2</b><p>Обнови страницу или попробуй чуть позже</p></div>;

  const subs: [Sub, string][] = [...(hasSkins || !skins ? [['skins', 'Скины'] as [Sub, string]] : []), ['cases', 'Кейсы'], ['capsules', 'Капсулы']];

  return (
    <div className="space-y-4">
      <div className="shop-subtabs">
        {subs.map(([id, label]) => (
          <button key={id} className={`hm-pill${tab === id ? ' on' : ''}`} onClick={() => { setSub(id); setPicked(null); }}>{label}</button>
        ))}
      </div>

      {tab === 'skins' && skins && (
        <div className="shop-subtabs">
          {Object.entries({ all: 'Все', ...skins.types }).map(([k, label]) => (
            <button key={k} className={`hm-pill${type === k ? ' on' : ''}`} onClick={() => setType(k)}>{label}</button>
          ))}
        </div>
      )}

      <div className="shop-subtabs">
        <button className={`hm-pill${onlyAffordable ? ' on' : ''}`} disabled={coins === null} onClick={() => setOnlyAffordable(v => !v)}>Хватает рублей</button>
        <button className="hm-pill" onClick={() => setExpensiveFirst(v => !v)}>{expensiveFirst ? 'Цена: сначала дорогие' : 'Цена: сначала дешёвые'}</button>
      </div>

      {entries === null ? (
        <div className="py-12 text-center" style={{ color: 'var(--muted)' }}>Загрузка...</div>
      ) : shown.length === 0 ? (
        <div className="hm-empty"><b>{entries.length === 0 ? 'Скоро появятся' : 'Пока ни на что не хватает'}</b></div>
      ) : (
        <div className="hm-quests">
          {shown.map(e => (
            <button key={e.key} type="button" className={`hm-quest qs-tile shop-tile${!e.item || e.item.locked ? ' taken' : ''}`} onClick={() => setPicked(e)}>
              {e.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="shop-art-tile" src={e.image} alt="" loading="lazy" onError={ev => { ev.currentTarget.style.display = 'none'; }} />
              )}
              <h3>{e.title}</h3>
              {e.sub && <p>{e.sub}</p>}
              <div className="qs-reward">{e.item?.rubleShop
                ? <span className="qs-rw bank">{money(e.price)}</span>
                : <span className="qs-rw exc">{ru(e.price)} EXC</span>}</div>
              {(!e.item || e.item.locked) && <div className="qs-meta"><span>{!e.item ? 'Скоро откроется' : 'Недоступно'}</span></div>}
            </button>
          ))}
        </div>
      )}

      {picked && (
        <PurchaseModal
          item={picked.item ?? { id: 0, title: picked.sheetTitle, description: '', category: 'CS2', priceCoins: picked.price, effectivePrice: picked.price, locked: true, statusNote: 'Скоро откроется' }}
          image={picked.image}
          title={picked.sheetTitle}
          subtitle={picked.subtitle}
          extra={picked.details}
          warning={WARNING}
          dataField={{
            label: 'Ссылка обмена Steam (Trade URL)',
            hint: 'Steam, Инвентарь, Предложения обмена. Нужны открытые профиль и инвентарь, мобильный аутентификатор и обмены без ограничений.',
            initial: usedUrl ?? skins?.lastTradeUrl ?? '',
            placeholder: 'https://steamcommunity.com/tradeoffer/new/?partner=…',
            pattern: TRADE_URL,
            patternMessage: 'Вставь ссылку обмена Steam целиком: она начинается с https://steamcommunity.com/tradeoffer/new/?partner=',
          }}
          coins={coins}
          rubleUnits={rubleUnits}
          onClose={() => setPicked(null)}
          onBought={() => { setUsedUrl(null); onBought(); }}
        />
      )}
    </div>
  );
}
