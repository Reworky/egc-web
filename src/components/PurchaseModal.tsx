'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { api, RewardItem } from '@/lib/api';
import { money } from '@/lib/money';

const ru = (n: number) => n.toLocaleString('ru-RU');

/** Окно покупки: данные для выдачи, цена, баланс и оплата EXC или рублями с подтверждением вторым нажатием. */
export default function PurchaseModal({ item, coins, rubleUnits, onClose, onBought, image, title, subtitle, dataField, warning, extra, hybrid }: {
  item: RewardItem;
  /** Скидка за рубли для доната: остаток оплачивается звёздами в Telegram, рубли спишутся после оплаты (17.12.2026). */
  hybrid?: { gameKey: string; packageKey: string; stars: number; discount: number; rubUnits: number; tagLinked: boolean } | null;
  /** Картинка товара (скины, кейсы), название и подзаголовок вместо данных товара. */
  image?: string | null;
  title?: string;
  subtitle?: string;
  /** Своё поле данных (ссылка обмена Steam): подпись, подсказка, начальное значение и шаблон проверки. */
  dataField?: { label: string; hint?: string; initial?: string; placeholder?: string; pattern?: RegExp; patternMessage?: string };
  warning?: ReactNode;
  extra?: ReactNode;
  coins: number | null;
  /** null - рублёвого баланса нет или он выключен. */
  rubleUnits: number | null;
  onClose: () => void;
  onBought: () => void;
}) {
  const [userData, setUserData] = useState(dataField?.initial ?? '');
  const [confirm, setConfirm] = useState<'exc' | 'rub' | 'hyb' | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const needData = !!dataField || (!!item.userDataPrompt && item.userDataPrompt.trim() !== '');
  const dataLabel = dataField?.label ?? item.userDataPrompt ?? '';
  const rubPrice = item.sponsorPrice ?? 0;
  // Магазин в рублях (17.12.2026): весь товар платится только рублями с баланса, EXC в окне нет
  const rubMode = item.rubleShop === true && rubPrice > 0;
  const rubBalance = rubleUnits ?? 0;
  const canRub = rubMode || (rubleUnits !== null && rubPrice > 0);
  const excShort = coins !== null && coins < item.effectivePrice ? item.effectivePrice - coins : 0;
  const rubShort = canRub && rubBalance < rubPrice ? rubPrice - rubBalance : 0;
  const hybShort = hybrid && rubBalance < hybrid.rubUnits ? hybrid.rubUnits - rubBalance : 0;
  const dataMissing = needData && !userData.trim();

  async function payHybrid() {
    if (busy || !hybrid) return;
    if (!hybrid.tagLinked) { setResult({ ok: false, text: 'Сначала привяжите тег игры в боте: для доната нужен аккаунт.' }); return; }
    if (confirm !== 'hyb') { setConfirm('hyb'); setResult(null); return; }
    setBusy(true);
    setResult(null);
    try {
      const res = await api.donateHybrid(hybrid.gameKey, hybrid.packageKey);
      if (res.success && res.invoiceUrl) {
        window.open(res.invoiceUrl, '_blank', 'noopener');
        setResult({ ok: true, text: `Откройте Telegram и оплатите остаток ${hybrid.stars} ⭐. Рубли спишутся с баланса только после оплаты.` });
      } else {
        setResult({ ok: false, text: res.message || 'Не получилось создать счёт. Попробуй ещё раз чуть позже.' });
      }
    } catch {
      setResult({ ok: false, text: 'Не получилось. Попробуй ещё раз чуть позже.' });
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  async function pay(kind: 'exc' | 'rub') {
    if (busy) return;
    if (dataMissing) { setResult({ ok: false, text: `Укажи данные: ${dataLabel}` }); return; }
    if (dataField?.pattern && !dataField.pattern.test(userData.trim())) { setResult({ ok: false, text: dataField.patternMessage ?? 'Проверь введённые данные.' }); return; }
    if (confirm !== kind) { setConfirm(kind); setResult(null); return; }
    setBusy(true);
    setResult(null);
    try {
      const res = await api.purchaseItem(item.id, needData ? userData.trim() : null, kind === 'rub' || rubMode);
      setResult({ ok: res.success, text: res.message });
      if (res.success) onBought();
    } catch {
      setResult({ ok: false, text: 'Не получилось. Попробуй ещё раз чуть позже.' });
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  const done = result?.ok === true;
  // Окно выносим в body: внутри страницы его перекрывал подвал сайта
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="shop-overlay" role="dialog" aria-modal="true" aria-label={title ?? item.title} onClick={() => { if (!busy) onClose(); }}>
      <div className="shop-sheet" onClick={e => e.stopPropagation()}>
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="shop-art" src={image} alt="" onError={e => { e.currentTarget.style.display = 'none'; }} />
        )}
        <h3 className="font-heading">{title ?? item.title}</h3>
        {subtitle && <p className="shop-desc">{subtitle}</p>}
        {!subtitle && item.description && <p className="shop-desc">{item.description}</p>}
        {extra}
        {item.statusNote && <p className="shop-desc">{item.statusNote}</p>}

        {!done && needData && (
          <label className="shop-field">
            <span>{dataLabel}</span>
            <input className="qs-input" type="text" value={userData} onChange={e => { setUserData(e.target.value); setConfirm(null); }} autoComplete="off" spellCheck={false} placeholder={dataField?.placeholder} />
            {dataField?.hint && <small>{dataField.hint}</small>}
          </label>
        )}
        {!done && warning}

        {!done && (
          <div className="shop-prices">
            {rubMode ? (
              <>
                <div><span>Цена</span><b>{money(rubPrice)}</b></div>
                <div><span>На рублёвом балансе</span><span>{money(rubBalance)}</span></div>
              </>
            ) : (
              <>
                <div><span>Цена</span><b>{ru(item.effectivePrice)} EXC</b></div>
                {coins !== null && <div><span>На балансе</span><span>{ru(coins)} EXC</span></div>}
                {canRub && <div><span>В рублях</span><b>{money(rubPrice)}</b></div>}
                {canRub && <div><span>На рублёвом балансе</span><span>{money(rubleUnits!)}</span></div>}
              </>
            )}
            {hybrid && <div><span>Со скидкой {hybrid.discount}%</span><b>{money(hybrid.rubUnits)} + {hybrid.stars} ⭐</b></div>}
          </div>
        )}

        {result && <div className={result.ok ? 'qs-status ok' : 'qs-message'}>{result.text}</div>}

        {!done && (
          <div className="shop-actions">
            {rubMode ? (
              <>
                <button className="hm-btn hm-btn-main" disabled={busy || item.locked || rubShort > 0} onClick={() => pay('rub')}>
                  {item.locked ? 'Недоступно'
                    : rubShort > 0 ? `Не хватает ${money(rubShort)}`
                    : busy && confirm === 'rub' ? 'Секунду...'
                    : confirm === 'rub' ? `Подтвердить: ${money(rubPrice)}` : `Купить за ${money(rubPrice)}`}
                </button>
                {rubShort > 0 && <a className="hm-btn hm-btn-ghost" href="/cashout">Обменять EXC на рубли</a>}
                {hybrid && hybrid.stars > 0 && (
                  <button className="hm-btn hm-btn-ghost" disabled={busy || item.locked || !!hybShort} onClick={payHybrid}>
                    {hybShort ? `Для скидки не хватает ${money(hybShort)}`
                      : busy && confirm === 'hyb' ? 'Секунду...'
                      : confirm === 'hyb' ? `Подтвердить: ${money(hybrid.rubUnits)} + ${hybrid.stars} ⭐ в Telegram`
                      : `Со скидкой ${hybrid.discount}%: ${money(hybrid.rubUnits)} + ${hybrid.stars} ⭐`}
                  </button>
                )}
              </>
            ) : (<>
            <button className="hm-btn hm-btn-main" disabled={busy || item.locked || excShort > 0} onClick={() => pay('exc')}>
              {item.locked ? 'Недоступно'
                : excShort > 0 ? `Не хватает ${ru(excShort)} EXC`
                : busy && confirm === 'exc' ? 'Секунду...'
                : confirm === 'exc' ? `Подтвердить: ${ru(item.effectivePrice)} EXC` : `Купить за ${ru(item.effectivePrice)} EXC`}
            </button>
            {canRub && (
              <button className="hm-btn hm-btn-ghost" disabled={busy || item.locked || rubShort > 0} onClick={() => pay('rub')}>
                {rubShort > 0 ? `Не хватает ${money(rubShort)}`
                  : confirm === 'rub' ? `Подтвердить: ${money(rubPrice)}` : `Оплатить рублями: ${money(rubPrice)}`}
              </button>
            )}
            </>)}
          </div>
        )}
        <button className="hm-btn hm-btn-ghost" disabled={busy} onClick={onClose}>{done ? 'Готово' : 'Закрыть'}</button>
      </div>
    </div>,
    document.body,
  );
}
