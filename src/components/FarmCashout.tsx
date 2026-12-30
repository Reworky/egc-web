'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import { api, peekGet, ActionResponse, FarmWallet, Currency, Wallet } from '@/lib/api';
import { money } from '@/lib/money';
import MyLimits from '@/components/MyLimits';
import QuestModal from '@/components/QuestModal';
import './farm-cashout.css';

const NAMES: Record<Currency, string> = { rub: 'Рубли', stars: 'Звёзды', gram: 'GRAM' };
const ORDER: Currency[] = ['rub', 'stars', 'gram'];
const GRAM = 10_000; // единиц в одном GRAM
const ru = (n: number) => n.toLocaleString('ru-RU');
const gramText = (units: number) => (Math.floor(units / 100) / 100).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const amountText = (c: Currency, units: number) => (c === 'rub' ? money(units) : c === 'stars' ? `${ru(units)} звёзд` : `${gramText(units)} GRAM`);
const balanceOf = (w: FarmWallet, c: Currency) => (c === 'rub' ? w.rubUnits : c === 'stars' ? w.stars : w.gramUnits);
const canOf = (w: FarmWallet, c: Currency) => (c === 'rub' ? w.canRubUnits : c === 'stars' ? w.canStars : w.canGramUnits);
/** Что получится из excAmount EXC - те же округления, что на сервере. */
const preview = (w: FarmWallet, c: Currency, exc: number) =>
  c === 'rub' ? exc - (exc % 100) : c === 'stars' ? Math.floor(exc / w.excPerStar) : w.gramRate ? Math.floor((exc * 100) / w.gramRate) : 0;

type View = 'main' | 'out' | 'switch';
type Msg = { ok: boolean; text: string } | null;

function Back({ onClick }: { onClick: () => void }) {
  return <button type="button" className="fc-link" onClick={onClick}>‹ Назад</button>;
}

/** «Что значит сменить валюту?»: пояснение во всплывающем окне. Правила как в боте: 30 дней (CURRENCY_SWITCH_DAYS), раньше - через поддержку. */
function CurrencyHelp() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <>
      <button type="button" className="fc-ask" onClick={() => setOpen(true)}><i>?</i>Что значит сменить валюту?</button>
      {open && createPortal(
        <div className="fc-modal" onClick={() => setOpen(false)}>
          <div className="fc-modal-box" role="dialog" aria-modal="true" aria-label="Что значит сменить валюту" onClick={e => e.stopPropagation()}>
            <h2>Что значит сменить валюту?</h2>
            <p>Активная валюта всегда одна: рубли, звёзды или GRAM. В неё ты обмениваешь токены EXC и в ней выводишь.</p>
            <p>Когда меняешь валюту, весь баланс переводится в новую по текущему курсу. Токены EXC не меняются.</p>
            <p>Менять валюту можно раз в 30 дней. Нужно раньше: напиши в поддержку в боте.</p>
            <button type="button" className="fc-btn white" onClick={() => setOpen(false)}>Понятно</button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

/** Вывод по схеме «лимит вывода»: обмен EXC, баланс в основной валюте, лимит и заявка - те же правила, что в боте. */
export default function FarmCashout({ wallet, onChanged, history }: { wallet: Wallet; onChanged: () => void; history: ReactNode }) {
  const [w, setW] = useState<FarmWallet | null>(() => peekGet<FarmWallet>('/api/wallet/farm'));
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<View>('main');
  // Нижний блок: заявки на вывод или взятые квесты на лимит (/cashout?tab=limit открывает вторые)
  const [list, setList] = useState<'out' | 'limit'>(() => new URLSearchParams(window.location.search).get('tab') === 'limit' ? 'limit' : 'out');
  const [picked, setPicked] = useState<Currency>('rub');
  const [exc, setExc] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  const load = useCallback(() => api.farm().then(r => { setW(r); setFailed(false); }).catch(() => setFailed(true)), []);
  useEffect(() => { load(); }, [load]);

  const go = (v: View) => { setView(v); setMsg(null); window.scrollTo(0, 0); };

  async function run(call: () => Promise<ActionResponse>, after?: () => void) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await call();
      setMsg({ ok: res.success, text: res.message });
      if (res.success) after?.();
    } catch {
      setMsg({ ok: false, text: 'Нет ответа от сервера. Обнови страницу и проверь баланс и заявки, прежде чем повторять.' });
    } finally {
      await load();
      onChanged();
      setBusy(false);
    }
  }

  // Бот ещё не обновлён: вывода через сайт нет, отправляем в Telegram
  if (failed || (w && !w.enabled)) {
    return (
      <div className="fc">
        <h1 className="fc-h">Вывод</h1>
        <div className="fc-card">
          <p>Не получилось открыть вывод на сайте. Он доступен в боте.</p>
          <a href="https://t.me/invitetogamebot?start=src_site_cashout_wallet" target="_blank" rel="noopener noreferrer" className="fc-btn acc">Открыть в Telegram</a>
          <Link href="/cashout/limit" className="fc-btn">Увеличить лимит</Link>
        </div>
      </div>
    );
  }
  if (!w) return <div className="flex items-center justify-center py-32"><p style={{ color: 'var(--muted)' }}>Загрузка...</p></div>;

  const several = w.held.length > 1;
  const main: Currency | null = w.held.length === 1 ? w.held[0] : null;
  const cur: Currency = main ?? (several ? w.held[0] : picked);
  const note = msg && <div className={`fc-note ${msg.ok ? 'ok' : 'bad'}`}>{msg.text}</div>;
  if (view === 'out') {
    return (
      <div className="fc">
        <Back onClick={() => go('main')} />
        <h1 className="fc-h">Вывод: {NAMES[cur].toLowerCase()}</h1>
        <WithdrawForm key={cur} w={w} cur={cur} busy={busy} run={run} />
        {note}
      </div>
    );
  }

  const switching = several || view === 'switch';
  if (switching) {
    return (
      <div className="fc">
        {!several && <Back onClick={() => go('main')} />}
        <h1 className="fc-h">{several ? 'Вывод' : 'Сменить валюту'}</h1>
        <div className="fc-card">
          <p>{several ? 'На балансе несколько валют. Переведи всё в одну, чтобы обменивать и выводить.' : 'Весь баланс переведётся в новую валюту по текущему курсу.'}</p>
          <p className="fc-m">{ORDER.filter(c => w.held.includes(c)).map(c => amountText(c, balanceOf(w, c))).join(' · ')}</p>
          {!several && w.switchWaitDays > 0 ? <p>Сменить валюту снова можно через {w.switchWaitDays} дн.</p> : (
            ORDER.filter(c => c !== main).map(c => (
              <button key={c} type="button" className="fc-btn" disabled={busy || w.switchPreview[c] === undefined}
                onClick={() => {
                  if (window.confirm(`Перевести всё в «${NAMES[c]}»? Получится ≈ ${amountText(c, w.switchPreview[c] ?? 0)}. Снова сменить валюту можно будет через 30 дней.`)) {
                    run(() => api.farmSwitch(c), () => setView('main'));
                  }
                }}>
                {NAMES[c]}{w.switchPreview[c] !== undefined ? `: ≈ ${amountText(c, w.switchPreview[c]!)}` : ' - курс недоступен'}
              </button>
            ))
          )}
        </div>
        <CurrencyHelp />
        {note}
      </div>
    );
  }

  const amount = parseInt(exc.replace(/\D/g, ''), 10) || 0;
  const get = amount >= w.minExc && amount <= w.exc ? preview(w, cur, amount) : 0;
  const rateText = cur === 'rub' ? '1 000 EXC = 10 ₽' : cur === 'stars' ? `${w.excPerStar} EXC = 1 звезда`
    : w.gramRate ? `1 GRAM ≈ ${ru(Math.round(w.gramRate))} ₽` : 'Курс GRAM сейчас недоступен';
  const can = canOf(w, cur);
  const minStars = w.starsPackages[0]?.stars ?? 0;
  const enough = cur === 'rub' ? can >= w.minWithdrawUnits : cur === 'stars' ? can >= minStars && minStars > 0 : (can * (w.gramRate ?? 0)) / 100 >= w.minWithdrawUnits;
  const pendingCards = (wallet.cards ?? []).filter(c => c.status === 'ORDERED').length;

  // Крупная сумма: копейки (и «₽») бледнее рублей
  const [whole, ...rest] = amountText(cur, can).split(/(?=,)| (?=₽|звёзд|GRAM)/).filter(Boolean);
  const locked = !enough || !!w.block;

  return (
    <div className="fc wide">
      <div className="fc-row fc-top">
        <h1 className="fc-h">Вывод</h1>
        {main ? (
          <span className="fc-m">Валюта: <b>{NAMES[main]}</b> <button type="button" className="fc-link" onClick={() => go('switch')}>Сменить</button></span>
        ) : (
          <div className="fc-chips">
            {ORDER.map(c => <button key={c} type="button" className={`fc-chip${cur === c ? ' on' : ''}`} onClick={() => setPicked(c)}>{NAMES[c]}</button>)}
          </div>
        )}
      </div>

      <div className="fc-grid">
        <section className="fc-card fc-main">
          <div className="fc-m">Можно вывести сейчас</div>
          <div className="fc-hero">{whole}<small>{rest.join(' ')}</small></div>
          <div className="fc-pair">
            <div><div className="fc-m">Баланс</div><b>{amountText(cur, balanceOf(w, cur))}</b></div>
            <div><div className="fc-m">Лимит вывода</div><b>{money(w.budgetUnits)}</b></div>
          </div>
          {w.block && <p className="fc-hint">{w.block}</p>}
          {!enough && <p className="fc-hint">
            {w.budgetUnits <= 0 ? 'Выполни задание на увеличение лимита, и вывод откроется. Баланс сохраняется.'
              : `Минимум: ${cur === 'stars' ? `${minStars} звёзд` : `на ${money(w.minWithdrawUnits)}`}. Нужно больше баланса или лимита.`}
          </p>}
          {pendingCards > 0 && <p className="fc-hint">Карт ждут подтверждения банка: {pendingCards}</p>}
          <div className="fc-two">
            <button type="button" className={`fc-btn ${locked ? 'clear' : 'paper'}`} disabled={locked} onClick={() => go('out')}>Вывести</button>
            <Link href="/cashout/limit" className={`fc-btn ${locked ? 'white' : 'clear'}`}>Увеличить лимит</Link>
          </div>
        </section>

        <section className="fc-card">
          <div>
            <div className="fc-m">Токены</div>
            <div className="fc-big">{ru(w.exc)} EXC</div>
          </div>
          <div className="fc-ex">
            <input value={exc} onChange={e => setExc(e.target.value)} inputMode="numeric" placeholder={`Сколько EXC, от ${ru(w.minExc)}`} aria-label="Сколько EXC обменять" />
            <button type="button" onClick={() => setExc(String(w.exc))}>Всё</button>
          </div>
          <button type="button" className="fc-btn" disabled={busy || get <= 0}
            onClick={() => run(() => api.farmConvert(cur, amount, cur === 'gram' ? get : 0), () => setExc(''))}>
            {busy ? '...' : cur === 'rub' ? 'Обменять на рубли' : cur === 'stars' ? 'Обменять на звёзды' : 'Обменять на GRAM'}
          </button>
          <p className="fc-m fc-center">{get > 0 ? <>Получишь <b>{amountText(cur, get)}</b> · </> : amount > w.exc ? 'Не хватает EXC · ' : ''}{rateText}</p>
        </section>
      </div>
      {note}

      <section className="fc-hist">
        <div className="myc-tabs">
          <button type="button" className={list === 'out' ? 'on' : ''} onClick={() => setList('out')}>Мои заявки</button>
          <button type="button" className={list === 'limit' ? 'on' : ''} onClick={() => setList('limit')}>Квесты на лимит</button>
        </div>
        {list === 'out' ? history : <><MyLimits cards={wallet.cards ?? []} onChanged={onChanged} /><QuestModal onClosed={onChanged} /></>}
      </section>
    </div>
  );
}

function WithdrawForm({ w, cur, busy, run }: {
  w: FarmWallet; cur: Currency; busy: boolean;
  run: (call: () => Promise<ActionResponse>, after?: () => void) => Promise<void>;
}) {
  const [amount, setAmount] = useState('');
  const [bank, setBank] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [name, setName] = useState('');
  const [pack, setPack] = useState<number | null>(null);
  const [error, setError] = useState('');
  const can = canOf(w, cur);

  function send(question: string, call: () => Promise<ActionResponse>) {
    setError('');
    if (window.confirm(question)) run(call, () => { setAmount(''); setPack(null); });
  }

  function submit() {
    if (cur === 'rub') {
      const units = (parseInt(amount.replace(/\D/g, ''), 10) || 0) * 100;
      if (units < w.minWithdrawUnits) return setError(`Минимум ${money(w.minWithdrawUnits)}.`);
      if (units > can) return setError(`Сейчас можно вывести до ${money(can)}.`);
      if (!bank.trim() || phone.replace(/\D/g, '').length < 10) return setError('Укажи банк и номер телефона полностью.');
      const requisites = `${bank.trim()}, ${phone.trim()}`;
      return send(`Вывести ${money(units)} на ${requisites}?`, () => api.withdrawRub(units, requisites, true));
    }
    if (cur === 'gram') {
      const units = Math.floor((parseFloat(amount.replace(',', '.')) || 0) * 100) * (GRAM / 100);
      if (units <= 0 || units > can) return setError(`Сейчас можно вывести до ${gramText(can)} GRAM.`);
      if (address.trim().length < 20) return setError('Укажи адрес кошелька TON: он начинается с UQ или EQ.');
      return send(`Вывести ${gramText(units)} GRAM на ${address.trim()}?`, () => api.farmGram(String(units / GRAM), address.trim()));
    }
    const item = w.starsPackages.find(p => p.id === pack);
    if (!item) return setError('Выбери пакет звёзд.');
    if (!name.trim()) return setError('Укажи @username в Telegram.');
    return send(`Отправить ${item.stars} звёзд на @${name.trim().replace(/^@/, '')}?`, () => api.farmStars(item.id, name.trim()));
  }

  return (
    <div className="fc-card">
      <p className="fc-m">Можно вывести сейчас: <b>{amountText(cur, can)}</b></p>
      {cur === 'stars' ? (
        <div className="fc-chips">
          {w.starsPackages.map(p => (
            <button key={p.id} type="button" disabled={p.stars > can} className={`fc-chip${pack === p.id ? ' on' : ''}`} onClick={() => setPack(p.id)}>{p.stars}</button>
          ))}
        </div>
      ) : (
        <input value={amount} onChange={e => setAmount(e.target.value)} inputMode="decimal" aria-label="Сумма"
          placeholder={cur === 'rub' ? `Сумма в рублях, от ${w.minWithdrawUnits / 100}` : 'Сумма в GRAM, например 0,50'} />
      )}
      {cur === 'rub' && <>
        <input value={bank} onChange={e => setBank(e.target.value)} placeholder="Банк" aria-label="Банк" />
        <input value={phone} onChange={e => setPhone(e.target.value)} type="tel" placeholder="Телефон: +7 900 000-00-00" aria-label="Номер телефона" />
      </>}
      {cur === 'gram' && <input value={address} onChange={e => setAddress(e.target.value)} placeholder="Адрес кошелька TON" aria-label="Адрес кошелька TON" />}
      {cur === 'stars' && <input value={name} onChange={e => setName(e.target.value)} placeholder="@username в Telegram" aria-label="Username в Telegram" />}
      {error && <div className="fc-note bad">{error}</div>}
      <button type="button" className="fc-btn white" disabled={busy} onClick={submit}>{busy ? 'Секунду...' : 'Отправить заявку'}</button>
      <p className="fc-m">
        Обработаем в течение 24 часов. Пока заявка ожидает, её можно отменить.
        {cur === 'gram' && ' Комиссия сети вычитается из суммы.'}
        {cur === 'stars' && ' Одна заявка на звёзды в сутки.'}
      </p>
    </div>
  );
}
