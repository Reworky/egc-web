'use client';

import PayoutFeed from '@/components/PayoutFeed';
import MyLimits from '@/components/MyLimits';
import QuestModal from '@/components/QuestModal';
import { fetchPayoutsFeed } from '@/lib/payoutsFeed';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { api, Wallet, Withdrawal, StarsItem, TonQuote } from '@/lib/api';
import { useAuth } from '@/lib/useAuth';
import { DataTable, RelDate, StatusBadge } from '@/components/ProfileTabs';
import GuestCashout from '@/components/GuestCashout';
import { money } from '@/lib/money';
import FarmCashout from '@/components/FarmCashout';

const MIN_WITHDRAWAL = 5000;

type Method = 'rub' | 'stars' | 'ton';
/** Откуда списываем: балансы раздельные, общего вывода и смешанной оплаты нет. */
type Source = 'exc' | 'rubles';

const excText = (n: number) => `${n.toLocaleString('ru-RU')} EXC`;

const METHODS: Record<Method, { title: string; hint: string; img: string; imgBg: string }> = {
  rub:   { title: 'Рубли (СБП)',     hint: 'Любой банк, по номеру телефона', img: '/cashout/sbp.png',   imgBg: '#ffffff' },
  stars: { title: 'Telegram Stars',  hint: 'Отправим по юзернейму',          img: '/cashout/stars.png', imgBg: '#7c4dff' },
  ton:   { title: 'GRAM (TON)',      hint: 'На адрес кошелька TON',          img: '/cashout/ton.png',   imgBg: '#ffffff' },
};

const WITHDRAW_LABELS = { APPROVED: 'Выплачено' };

function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
}

function Notice({ ok, children }: { ok: boolean; children: ReactNode }) {
  const c = ok ? '#22c55e' : '#ef4444';
  return (
    <div className="text-sm rounded-xl px-4 py-3" style={{ background: c + '1f', border: `1px solid ${c}55`, color: c }}>
      {children}
    </div>
  );
}

/** Карточка способа: картинка, название и полоса «баланс / минимум» как в референсе. */
function MethodCard({ method, source, balance, enabled, onOpen }: {
  method: Method; source: Source; balance: number; enabled: boolean; onOpen: () => void;
}) {
  const m = METHODS[method];
  const pct = Math.min(100, Math.round((balance * 100) / MIN_WITHDRAWAL));
  return (
    <button type="button" onClick={onOpen}
      className="text-left rounded-2xl p-4 transition-transform hover:-translate-y-1"
      style={{ background: 'var(--bg2)', border: '1px solid var(--border)', opacity: enabled ? 1 : 0.6, width: '100%' }}>
      <div className="text-center font-bold text-white mb-3">{m.title}</div>
      <div className="flex items-center justify-center rounded-xl overflow-hidden" style={{ height: 130, background: m.imgBg }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={m.img} alt={m.title} style={{ maxHeight: method === 'rub' ? 80 : 90, maxWidth: '70%', objectFit: 'contain' }} />
      </div>
      <div className="text-xs mt-3 text-center" style={{ color: 'var(--muted)' }}>{m.hint}</div>
      <div className="hm-xp mt-3"><i style={{ width: `${Math.max(pct, 4)}%` }} /></div>
      <div className="flex justify-between text-xs mt-2" style={{ color: 'var(--muted)' }}>
        <span>Минимум</span>
        <span>{source === 'rubles'
          ? `${money(Math.min(balance, MIN_WITHDRAWAL))} / ${money(MIN_WITHDRAWAL)}`
          : `${Math.min(balance, MIN_WITHDRAWAL).toLocaleString('ru')} / ${excText(MIN_WITHDRAWAL)}`}</span>
      </div>
    </button>
  );
}

function Field(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input {...props}
      className="w-full rounded-xl px-4 py-3 text-sm text-white"
      style={{ background: 'var(--bg3)', border: '1px solid var(--border)', outline: 'none' }} />
  );
}

function WithdrawForm({ method, source, wallet, onDone }: { method: Method; source: Source; wallet: Wallet; onDone: () => void }) {
  const [amount, setAmount] = useState('');
  const [details, setDetails] = useState('');
  // Для СБП банк и телефон вводятся отдельно; на сервер уходит одна строка «Банк, телефон», как раньше
  const [bank, setBank] = useState('');
  const [phone, setPhone] = useState('');
  const [items, setItems] = useState<StarsItem[] | null>(null);
  const [itemId, setItemId] = useState<number | null>(null);
  const [quote, setQuote] = useState<TonQuote | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const rubles = source === 'rubles';
  const balance = wallet.sponsorCoins ?? 0;
  // Рубли выводят только целыми: копейки остаются на балансе
  const available = rubles ? balance - (balance % 100) : Math.min(wallet.coins, wallet.remainingWithdrawalLimit);
  // amt - всегда в единицах сервера: EXC или рубли * 100
  const typed = amount.trim().replace(',', '.');
  const whole = !rubles || !typed || /^\d+(\.0{0,2})?$/.test(typed);
  const amt = rubles ? Math.round((parseFloat(typed) || 0) * 100) : parseInt(typed, 10) || 0;
  const rubApprox = Math.round((amt * wallet.healthRatioPercent) / 10000);

  useEffect(() => {
    if (method !== 'stars') return;
    api.starsItems().then(setItems).catch(() => setItems([]));
  }, [method]);

  // Расчёт в GRAM: запрос с задержкой, чтобы не дёргать API на каждую цифру.
  useEffect(() => {
    if (method !== 'ton' || amt < 1) return;
    // alive: ответ на прежнюю сумму не должен заменить расчёт для новой
    let alive = true;
    const t = setTimeout(() => {
      api.tonQuote(amt, rubles).then(q => { if (alive) setQuote(q); }).catch(() => { if (alive) setQuote(null); });
    }, 400);
    return () => { alive = false; clearTimeout(t); };
  }, [method, amt, rubles]);

  async function submit() {
    setResult(null);
    setBusy(true);
    try {
      let res;
      if (method !== 'stars') {
        const problem = !amt ? 'Введите сумму числом.'
          : !whole || (rubles && amt % 100 !== 0) ? 'Выводим только целые рубли. Копейки останутся на балансе.'
          : rubles && amt < MIN_WITHDRAWAL ? `Минимум для вывода: ${money(MIN_WITHDRAWAL)}.`
          : rubles && amt > balance ? `Недостаточно баланса. Доступно: ${money(balance)}.`
          : null;
        if (problem) { setResult({ ok: false, text: problem }); return; }
        if (method === 'rub') {
          if (!bank.trim()) { setResult({ ok: false, text: 'Укажи банк получателя.' }); return; }
          if (phone.replace(/\D/g, '').length < 10) { setResult({ ok: false, text: 'Укажи номер телефона полностью.' }); return; }
        }
        const target = method === 'rub' ? `${bank.trim()}, ${phone.trim()}` : details;
        res = await (method === 'rub' ? api.withdrawRub : api.withdrawTon)(amt, target, rubles);
      } else {
        if (!itemId) { setResult({ ok: false, text: 'Выберите номинал.' }); return; }
        if (!details.trim()) { setResult({ ok: false, text: 'Введите юзернейм получателя.' }); return; }
        res = await api.withdrawStars(itemId, details.trim().replace(/^@/, ''), rubles);
      }
      setResult({ ok: res.success, text: res.message });
      if (res.success) { setAmount(''); setDetails(''); setBank(''); setPhone(''); setItemId(null); onDone(); }
    } catch {
      setResult({ ok: false, text: 'Не удалось отправить заявку. Попробуй ещё раз чуть позже.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm" style={{ color: 'var(--muted)' }}>
        {rubles
          ? `Целые рубли, минимум ${money(MIN_WITHDRAWAL)}, курс 100%, без месячного лимита. Доступно: ${money(balance)}.`
          : `Минимум ${excText(MIN_WITHDRAWAL)}. Доступно сейчас: ${excText(available)} (лимит месяца: ещё ${wallet.remainingWithdrawalLimit.toLocaleString('ru')}).`}
        {' '}Заявку обработает администратор в течение 24 часов, 1 заявка в сутки.
      </p>

      {method === 'stars' ? (
        items === null ? <p style={{ color: 'var(--muted)' }}>Загрузка...</p> : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {items.filter(it => !rubles || (it.sponsorPrice ?? 0) > 0).map(it => {
              // Замки магазина считаются по EXC, для рублей их не применяем: причину отказа назовёт сервер
              const short = rubles && (it.sponsorPrice ?? 0) > balance;
              const off = rubles ? short : !!it.locked;
              return (
              <button key={it.id} type="button" disabled={off} onClick={() => setItemId(it.id)}
                className="rounded-xl px-3 py-3 text-sm text-center transition-colors"
                style={{
                  background: itemId === it.id ? 'var(--accent)' : 'var(--bg3)',
                  border: '1px solid var(--border)', color: '#fff', opacity: off ? 0.5 : 1,
                }}>
                <div className="font-bold">{it.title.replace(/.*- /, '')}</div>
                <div className="text-xs mt-1" style={{ opacity: 0.8 }}>{rubles ? money(it.sponsorPrice ?? 0) : excText(it.effectivePrice)}</div>
              </button>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-2">
          <Field type="text" inputMode="numeric" placeholder={rubles ? 'Сколько рублей вывести' : 'Сумма в EXC'} value={amount} onChange={e => setAmount(e.target.value)} />
          <button type="button" className="text-xs font-bold" style={{ color: 'var(--accent2)' }}
            onClick={() => setAmount(String(rubles ? available / 100 : available))}>
            Всё доступное: {rubles ? money(available) : excText(available)}
          </button>
          {method === 'rub' && !rubles && amt > 0 && (
            <p className="text-sm" style={{ color: 'var(--muted)' }}>≈ {rubApprox.toLocaleString('ru')} ₽ по курсу фонда ({wallet.healthRatioPercent}%)</p>
          )}
          {method === 'ton' && amt > 0 && quote && (
            <p className="text-sm" style={{ color: 'var(--muted)' }}>
              ≈ {quote.rubles.toLocaleString('ru')} ₽ → ≈ {quote.tonAmount} GRAM
              {quote.usingFallback ? ' (курс приблизительный)' : ` (1 GRAM ≈ ${quote.tonRate} ₽)`}
            </p>
          )}
        </div>
      )}

      {method === 'rub' ? (
        <div className="space-y-2">
          <Field type="text" value={bank} onChange={e => setBank(e.target.value)} placeholder="Банк получателя (например, Сбербанк)" autoComplete="off" />
          <Field type="tel" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Телефон: +7 900 000-00-00" autoComplete="off" />
        </div>
      ) : (
        <Field type="text" value={details} onChange={e => setDetails(e.target.value)}
          placeholder={method === 'ton' ? 'Адрес TON-кошелька (UQ... / EQ...)' : 'Юзернейм получателя (без @)'} />
      )}

      <button type="button" className="hm-btn hm-btn-main" disabled={busy} onClick={submit}>
        {busy ? 'Секунду...' : 'Отправить заявку'}
      </button>
      {result && <Notice ok={result.ok}>{result.text}</Notice>}
    </div>
  );
}

/** Обмен EXC на рубли (вместо вывода EXC): все проверки делает сервер, причину отказа показываем после нажатия. */
function ConvertForm({ wallet, onDone }: { wallet: Wallet; onDone: () => void }) {
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const ratio = wallet.withdrawalRatioPercent ?? wallet.healthRatioPercent;
  const max = Math.max(0, Math.min(wallet.coins, wallet.remainingWithdrawalLimit));
  const amt = parseInt(amount.trim().replace(/\s/g, ''), 10) || 0;
  const rubles = Math.floor((amt * ratio) / 10000);
  const showPartner = ratio < 100 && wallet.partnerCompare !== false;
  const limitPct = wallet.monthlyWithdrawalLimit > 0 ? Math.min(100, Math.round((wallet.remainingWithdrawalLimit * 100) / wallet.monthlyWithdrawalLimit)) : 0;

  async function submit() {
    setResult(null);
    const problem = !amt ? 'Введите сумму числом.'
      : amt < MIN_WITHDRAWAL ? `Минимум для обмена: ${excText(MIN_WITHDRAWAL)}.`
      : amt > wallet.coins ? `Недостаточно EXC. Баланс: ${excText(wallet.coins)}.`
      : amt > wallet.remainingWithdrawalLimit ? `Превышен месячный лимит. Доступно: ${excText(wallet.remainingWithdrawalLimit)}.`
      : null;
    if (problem) { setResult({ ok: false, text: problem }); return; }
    setBusy(true);
    try {
      const res = await api.convertExc(amt);
      setResult({ ok: res.success, text: res.message.replace(/открыть вывод/, 'открыть обмен') });
      if (res.success) { setAmount(''); onDone(); }
    } catch {
      setResult({ ok: false, text: 'Не получили ответ. Проверь баланс, прежде чем повторять.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
        <div className="rounded-2xl py-3" style={{ background: 'var(--bg3)', border: '1px solid var(--border)' }}>
          <div className="text-xs" style={{ color: 'var(--muted)' }}>Отдаёшь</div>
          <div className="text-xl font-bold text-white">{amt > 0 ? amt.toLocaleString('ru') : '0'}</div>
          <div className="text-xs" style={{ color: 'var(--muted)' }}>EXC</div>
        </div>
        <div className="text-2xl" style={{ color: 'var(--accent2)' }}>→</div>
        <div className="rounded-2xl py-3" style={{ background: 'var(--bg3)', border: '1px solid var(--accent)' }}>
          <div className="text-xs" style={{ color: 'var(--muted)' }}>Получаешь</div>
          <div className="text-xl font-bold gradient-text-gold">{amt > 0 ? `≈ ${rubles.toLocaleString('ru')}` : '0'}</div>
          <div className="text-xs" style={{ color: 'var(--muted)' }}>рублей</div>
        </div>
      </div>

      <Field type="text" inputMode="numeric" placeholder="Сколько EXC обменять" value={amount} onChange={e => setAmount(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        {[5000, 10000].filter(v => v <= max).map(v => (
          <button key={v} type="button" className="rounded-full px-3 py-1 text-xs font-bold text-white"
            style={{ background: 'var(--bg3)', border: '1px solid var(--border)' }} onClick={() => setAmount(String(v))}>{v.toLocaleString('ru')}</button>
        ))}
        <button type="button" className="text-xs font-bold px-2" style={{ color: 'var(--accent2)' }} onClick={() => setAmount(String(max))}>
          Всё доступное: {excText(max)}
        </button>
      </div>

      <div className="rounded-2xl p-4 space-y-2 text-sm" style={{ background: 'var(--bg3)', border: '1px solid var(--border)' }}>
        <div className="flex justify-between"><span style={{ color: 'var(--muted)' }}>Баланс</span><b className="text-white">{excText(wallet.coins)}</b></div>
        <div className="flex justify-between"><span style={{ color: 'var(--muted)' }}>Курс</span><b className="text-white">{ratio}%</b></div>
        <div className="flex justify-between"><span style={{ color: 'var(--muted)' }}>Доступно по рангу</span>
          <b className="text-white">{wallet.remainingWithdrawalLimit.toLocaleString('ru')} из {wallet.monthlyWithdrawalLimit.toLocaleString('ru')}</b></div>
        <div className="hm-xp"><i style={{ width: `${Math.max(2, limitPct)}%` }} /></div>
      </div>
      {showPartner && (
        <p className="text-sm rounded-xl px-4 py-3" style={{ background: 'rgba(168,85,247,.12)', border: '1px solid rgba(168,85,247,.3)', color: '#d8b4fe' }}>
          С картой банка-партнёра курс 100%{amt > 0 ? ` → ≈ ${Math.floor(amt / 100).toLocaleString('ru')} ₽` : ''}
        </p>
      )}
      <p className="text-xs" style={{ color: 'var(--muted)' }}>Обмен открыт после трёх квестов от партнёров или карты банка-партнёра. Минимум {excText(MIN_WITHDRAWAL)}, 1 обмен в сутки. Рубли придут на рублёвый баланс, оттуда их можно вывести.</p>

      <button type="button" className="hm-btn hm-btn-main" disabled={busy} onClick={submit}>{busy ? 'Секунду...' : 'Обменять'}</button>
      {result && <Notice ok={result.ok}>{result.text}</Notice>}
    </div>
  );
}

function Modal({ title, onClose, children, center }: { title: string; onClose: () => void; children: ReactNode; center?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    // Страница под окном не прокручивается: окно закреплено, нижняя панель не наезжает на него
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    };
  }, [onClose]);
  // Через портал: блок страницы имеет свой слой (z-index), и подвал иначе рисуется поверх окна
  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 overscroll-contain"
      style={{ background: 'rgba(5,5,12,0.82)', backdropFilter: 'blur(6px)' }} onClick={onClose}>
      <div className="hm-panel w-full max-w-lg max-h-[calc(100dvh-32px)] overflow-y-auto overscroll-contain space-y-4" style={{ background: '#12122a', backdropFilter: 'none', paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-4">
          <h2 className={`font-heading text-white${center ? ' flex-1 text-center pl-8' : ''}`} style={{ fontSize: '1.4rem', textTransform: 'none' }}>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Закрыть" className="text-2xl leading-none" style={{ color: 'var(--muted)' }}>×</button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

function WithdrawalsTable({ rows, onChanged }: { rows: Withdrawal[] | null; onChanged: () => void }) {
  const [sel, setSel] = useState<Withdrawal | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function close() { setSel(null); setMsg(null); }

  async function cancel(w: Withdrawal) {
    if (!window.confirm('Отменить заявку? Деньги вернутся на баланс.')) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await api.cancelReward(w.id);
      setMsg({ ok: res.success, text: res.message });
      if (res.success) onChanged();
    } catch {
      setMsg({ ok: false, text: 'Не получилось отменить. Попробуй ещё раз чуть позже.' });
    } finally {
      setBusy(false);
    }
  }

  // Карточка читает свежую строку из списка: после отмены статус в ней обновляется сам
  const current = sel ? (rows?.find(r => r.id === sel.id) ?? sel) : null;
  const amount = (w: Withdrawal) => (w.fromSponsor ? money(w.amountExc) : excText(w.amountExc));

  return (
    <div className="hm-panel" style={{ padding: 0, overflow: 'hidden' }}>
      <DataTable<Withdrawal>
        cols={[
          { title: 'Заявка', width: 'minmax(0,1fr)' },
          { title: 'Способ', width: 'minmax(0,1.3fr)' },
          { title: 'Сумма', width: 'minmax(0,1fr)' },
          { title: 'Статус', width: 'minmax(0,1fr)' },
          { title: 'Дата', width: 'minmax(0,1fr)' },
        ]}
        rows={rows}
        pageSize={3}
        empty="Заявок на вывод ещё не было"
        onRowClick={w => { setMsg(null); setSel(w); }}
        render={w => [
          <div key="id">
            <p className="font-medium text-white">В-{w.displayId}</p>
            {w.adminComment && <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>Администратор: {w.adminComment}</p>}
          </div>,
          <span key="m">{w.method}</span>,
          <span key="a" className="text-yellow-400 font-semibold">{amount(w)}</span>,
          <StatusBadge key="s" status={w.status} labels={WITHDRAW_LABELS} />,
          <RelDate key="d" value={w.createdAt} />,
        ]}
      />
      {current && (
        <Modal title={`Заявка В-${current.displayId}`} onClose={close}>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between gap-4"><span style={{ color: 'var(--muted)' }}>Сумма</span><b className="text-white">{amount(current)}</b></div>
            <div className="flex justify-between gap-4"><span style={{ color: 'var(--muted)' }}>Способ</span><span className="text-white text-right">{current.method}</span></div>
            {current.details && <div className="flex justify-between gap-4"><span style={{ color: 'var(--muted)' }}>Реквизиты</span><span className="text-white text-right break-all">{current.details}</span></div>}
            <div className="flex justify-between gap-4 items-center"><span style={{ color: 'var(--muted)' }}>Статус</span><StatusBadge status={current.status} labels={WITHDRAW_LABELS} /></div>
            <div className="flex justify-between gap-4"><span style={{ color: 'var(--muted)' }}>Дата</span><span className="text-white">{current.createdAt ?? '—'}</span></div>
            {current.adminComment && <p className="rounded-xl px-3 py-2" style={{ background: 'var(--bg3)', color: 'var(--muted)' }}>Администратор: {current.adminComment}</p>}
          </div>
          {current.status === 'PENDING' && (
            <button type="button" className="hm-btn hm-btn-ghost w-full" disabled={busy} onClick={() => cancel(current)}>
              {busy ? 'Секунду...' : 'Отменить заявку'}
            </button>
          )}
          {msg && <Notice ok={msg.ok}>{msg.text}</Notice>}
        </Modal>
      )}
    </div>
  );
}

export default function CashoutPage() {
  const { user, loading, refresh } = useAuth();
  const [tab, setTab] = useState<'cashout' | 'mine'>('cashout');
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[] | null>(null);
  const [open, setOpen] = useState<Method | null>(null);
  const [convertOpen, setConvertOpen] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [picked, setPicked] = useState<Source | null>(null);

  const reload = useCallback(() => {
    api.farm().catch(() => {}); // заранее, чтобы экран вывода открылся сразу после кошелька
    fetchPayoutsFeed(); // ленту тоже: она стоит под кошельком и иначе начинала бы грузиться после него
    api.wallet().then(setWallet).catch(() => {});
    api.withdrawals().then(setWithdrawals).catch(() => setWithdrawals([]));
  }, []);

  // После заявки, отмены или обмена обновляем и профиль: балансы в шапке меняются сразу
  const changed = useCallback(() => { refresh(); reload(); }, [refresh, reload]);

  useEffect(() => { if (user) reload(); }, [user, reload]);

  // Гостю вместо кошелька - страница о выводе и донате (как у входа: сначала дожидаемся ответа авторизации)
  if (!loading && !user) return <GuestCashout />;
  if (!user || !wallet) {
    return <div className="flex items-center justify-center py-32"><p style={{ color: 'var(--muted)' }}>Загрузка...</p></div>;
  }

  // Схема «фарм + карта»: обмен EXC, лимит вывода и заявки по правилам бота
  if (wallet.cardLock) {
    return (
      <>
        <FarmCashout wallet={wallet} onChanged={changed} history={<WithdrawalsTable rows={withdrawals} onChanged={changed} />} />
        <div className="cash-feed"><PayoutFeed /></div>
      </>
    );
  }

  const rub = Math.round((wallet.coins * wallet.healthRatioPercent) / 10000);
  const rubBalance = wallet.sponsorCoins ?? 0;
  const rubOn = wallet.sponsorBalanceEnabled === true && (wallet.sponsorApi ?? 0) >= 1;
  const pending = wallet.sponsorPendingExcash ?? 0;
  // Пока игрок сам не выбрал: открываем рубли, только если вывести можно именно их
  const source: Source = rubOn ? picked ?? (rubBalance >= MIN_WITHDRAWAL && wallet.coins < MIN_WITHDRAWAL ? 'rubles' : 'exc') : 'exc';
  const balance = source === 'rubles' ? rubBalance : wallet.coins;
  const short = balance < MIN_WITHDRAWAL;
  const show = (n: number) => (source === 'rubles' ? money(n) : excText(n));
  const codesLeft = Math.max(0, (wallet.withdrawalCodesNeed ?? 0) - (wallet.withdrawalCodesHave ?? 0));
  const waiting = wallet.withdrawalQuestsLeft > 0 || wallet.withdrawalDaysLeft > 0;
  // Рубли выводятся без телефона, ожидания по квестам/дням и кодов (как на сервере): только минимум; EXC - со всеми условиями
  const convertMode = wallet.excConvert === true && source === 'exc';
  const enabled = source === 'rubles' ? !short : !waiting && !codesLeft && wallet.phoneConfirmed && !short;

  // Закрыт ли вывод — решаем по клику на карточку: вместо красных плашек игрок видит окно с причиной.
  const pick = (m: Method) => (enabled ? setOpen(m) : setBlocked(true));

  const waitParts: string[] = [];
  if (wallet.withdrawalQuestsLeft > 0) {
    waitParts.push(`${wallet.withdrawalQuestsLeft} ${plural(wallet.withdrawalQuestsLeft, 'одобренный квест', 'одобренных квеста', 'одобренных квестов')}`);
  }
  if (wallet.withdrawalDaysLeft > 0) {
    waitParts.push(wallet.withdrawalDaysLeft > 0 && wallet.withdrawalHoursLeft > 0 && wallet.withdrawalHoursLeft < 24
      ? `${wallet.withdrawalHoursLeft} ч.`
      : `${wallet.withdrawalDaysLeft} ${plural(wallet.withdrawalDaysLeft, 'день', 'дня', 'дней')}`);
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="seg inline-flex gap-1" style={{ background: 'var(--bg2)', border: '1px solid var(--border)' }}>
          {([['cashout', 'Вывод'], ['mine', 'Мои выводы']] as const).map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)} className="px-5 py-2.5 rounded-xl text-sm font-bold transition-colors"
              style={tab === id ? { background: 'var(--bg3)', color: 'var(--accent2)' } : { color: '#fff' }}>
              {label}
            </button>
          ))}
        </div>
        {source === 'exc' && short && (!rubOn || rubBalance < MIN_WITHDRAWAL) && (
          <div className="rounded-xl px-4 py-2.5 text-sm font-semibold text-white" style={{ background: 'var(--bg2)', border: '1px solid var(--border)' }}>
            Заработай ещё <span className="gradient-text-gold font-bold">{(MIN_WITHDRAWAL - wallet.coins).toLocaleString('ru')} EXC</span> {convertMode ? 'для обмена' : 'для первого вывода'}
          </div>
        )}
      </div>

      {tab === 'mine' ? (
        <>
          <WithdrawalsTable rows={withdrawals} onChanged={changed} />
          <MyLimits cards={wallet.cards ?? []} onChanged={changed} />
          <QuestModal onClosed={changed} />
        </>
      ) : (
        <>
          <div className="text-center space-y-1 py-4">
            <div className="text-lg" style={{ color: 'var(--muted)' }}>{convertMode ? 'Доступно к обмену' : 'Доступно к выводу'}</div>
            <div className="gradient-text-gold" style={{ fontFamily: "'Exo 2', sans-serif", fontWeight: 800, fontSize: 'clamp(2.6rem, 9vw, 4.5rem)', lineHeight: 1.1 }}>
              {source === 'rubles' ? money(rubBalance) : <>{wallet.coins.toLocaleString('ru')} <span style={{ fontSize: '0.45em' }}>EXC</span></>}
            </div>
            <div className="text-base" style={{ color: 'var(--muted)' }}>
              {source === 'rubles'
                ? 'курс 100% · без месячного лимита'
                : `≈ ${rub.toLocaleString('ru')} ₽ · лимит месяца: ещё ${excText(wallet.remainingWithdrawalLimit)}`}
            </div>
            {rubOn && pending > 0 && (
              <div className="text-sm" style={{ color: 'var(--accent2)' }}>Ждёт подтверждения банка: +{money(pending)}</div>
            )}
          </div>

          {rubOn && (
            <div className="flex flex-col items-center gap-2">
              <span className="text-sm" style={{ color: 'var(--muted)' }}>{wallet.excConvert ? 'Что показать' : 'Откуда выводим'}</span>
              <div className="grid grid-cols-2 gap-2 w-full max-w-md">
                {([['exc', 'EXC'], ['rubles', 'Рубли']] as const).map(([id, title]) => (
                  <button key={id} type="button" aria-pressed={source === id} onClick={() => setPicked(id)}
                    className="rounded-2xl px-4 py-3 text-center transition-colors"
                    style={{ background: source === id ? 'var(--bg3)' : 'var(--bg2)', border: `1px solid ${source === id ? 'var(--accent)' : 'var(--border)'}` }}>
                    <div className="font-bold text-white">{title}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {convertMode && (
            <section className="space-y-4">
              <button type="button" onClick={() => setConvertOpen(true)} className="w-full rounded-2xl p-6 text-center transition-transform hover:-translate-y-1"
                style={{ background: 'var(--bg2)', border: '1px solid var(--accent)' }}>
                <div className="font-heading text-white" style={{ fontSize: '1.5rem', textTransform: 'none' }}>Обменять EXC на рубли</div>
                <div className="text-sm mt-2" style={{ color: 'var(--muted)' }}>Рубли приходят на рублёвый баланс, а оттуда выводятся по СБП, в Stars или GRAM</div>
              </button>
            </section>
          )}

          {!convertMode && (<>
          <section className="space-y-4">
            <h2 className="font-heading text-white" style={{ fontSize: '1.5rem', textTransform: 'none' }}>Популярные</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <MethodCard method="rub" source={source} balance={balance} enabled={enabled} onOpen={() => pick('rub')} />
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="font-heading text-white" style={{ fontSize: '1.5rem', textTransform: 'none' }}>Крипто</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <MethodCard method="ton" source={source} balance={balance} enabled={enabled} onOpen={() => pick('ton')} />
            </div>
          </section>
          </>)}
        </>
      )}

      {tab === 'cashout' && <PayoutFeed />}

      {blocked && (
        <Modal title={short ? 'Ты почти у цели!' : 'Вывод пока закрыт'} center onClose={() => setBlocked(false)}>
          <div className="space-y-5 text-center">
            {short && (
              <>
                <p style={{ color: 'var(--muted)', fontSize: '1.05rem' }}>
                  Продолжай зарабатывать, чтобы набрать минимальную сумму для вывода
                </p>
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-3 text-left">
                    <span className="text-white font-semibold">Твой прогресс</span>
                    <span style={{ color: 'var(--muted)' }}>
                      {source === 'rubles' ? money(balance) : balance.toLocaleString('ru')} / <b className="text-white">{show(MIN_WITHDRAWAL)}</b>
                    </span>
                  </div>
                  <div className="hm-xp"><i style={{ width: `${Math.max(2, Math.round((balance * 100) / MIN_WITHDRAWAL))}%` }} /></div>
                </div>
              </>
            )}
            {source === 'exc' && waiting && (
              <p style={{ color: 'var(--muted)' }}>
                Вывод откроется, когда пройдёт ещё: <b className="text-white">{waitParts.join(' и ')}</b>
                <br />(нужно 3 дня с регистрации и 3 одобренных квеста).
              </p>
            )}
            {source === 'exc' && codesLeft > 0 && (
              <p style={{ color: 'var(--muted)' }}>
                Коды дня за 30 дней: <b className="text-white">{wallet.withdrawalCodesHave} из {wallet.withdrawalCodesNeed}</b>. Код выходит в канале, вводится в боте кнопкой «Код дня».
              </p>
            )}
            {source === 'exc' && !wallet.phoneConfirmed && (
              <p style={{ color: 'var(--muted)' }}>
                Один раз подтверди номер телефона в боте: открой «Вывод» и поделись контактом.
              </p>
            )}
            <button type="button" className="hm-btn hm-btn-ghost" onClick={() => setBlocked(false)}>Понятно</button>
          </div>
        </Modal>
      )}

      {convertOpen && (
        <Modal title="Обмен EXC на рубли" onClose={() => setConvertOpen(false)}>
          <ConvertForm wallet={wallet} onDone={changed} />
        </Modal>
      )}

      {open && (
        <Modal title={`${source === 'rubles' ? 'Вывод рублей' : 'Вывод EXC'}: ${METHODS[open].title}`} onClose={() => setOpen(null)}>
          <WithdrawForm method={open} source={source} wallet={wallet} onDone={changed} />
        </Modal>
      )}
    </div>
  );
}
