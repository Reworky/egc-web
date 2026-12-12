'use client';

import { useEffect, useState } from 'react';
import { api, RewardItem } from '@/lib/api';
import { money } from '@/lib/money';

const ru = (n: number) => n.toLocaleString('ru-RU');

/** Окно покупки: данные для выдачи, цена, баланс и оплата EXC или рублями с подтверждением вторым нажатием. */
export default function PurchaseModal({ item, coins, rubleUnits, onClose, onBought }: {
  item: RewardItem;
  coins: number | null;
  /** null - рублёвого баланса нет или он выключен. */
  rubleUnits: number | null;
  onClose: () => void;
  onBought: () => void;
}) {
  const [userData, setUserData] = useState('');
  const [confirm, setConfirm] = useState<'exc' | 'rub' | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const needData = !!item.userDataPrompt && item.userDataPrompt.trim() !== '';
  const rubPrice = item.sponsorPrice ?? 0;
  const canRub = rubleUnits !== null && rubPrice > 0;
  const excShort = coins !== null && coins < item.effectivePrice ? item.effectivePrice - coins : 0;
  const rubShort = canRub && rubleUnits! < rubPrice ? rubPrice - rubleUnits! : 0;
  const dataMissing = needData && !userData.trim();

  async function pay(kind: 'exc' | 'rub') {
    if (busy) return;
    if (dataMissing) { setResult({ ok: false, text: `Укажи данные: ${item.userDataPrompt}` }); return; }
    if (confirm !== kind) { setConfirm(kind); setResult(null); return; }
    setBusy(true);
    setResult(null);
    try {
      const res = await api.purchaseItem(item.id, needData ? userData.trim() : null, kind === 'rub');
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
  return (
    <div className="shop-overlay" role="dialog" aria-modal="true" aria-label={item.title} onClick={() => { if (!busy) onClose(); }}>
      <div className="shop-sheet" onClick={e => e.stopPropagation()}>
        <h3 className="font-heading">{item.title}</h3>
        {item.description && <p className="shop-desc">{item.description}</p>}
        {item.statusNote && <p className="shop-desc">{item.statusNote}</p>}

        {!done && needData && (
          <label className="shop-field">
            <span>{item.userDataPrompt}</span>
            <input className="qs-input" type="text" value={userData} onChange={e => { setUserData(e.target.value); setConfirm(null); }} autoComplete="off" spellCheck={false} />
          </label>
        )}

        {!done && (
          <div className="shop-prices">
            <div><span>Цена</span><b>{ru(item.effectivePrice)} EXC</b></div>
            {coins !== null && <div><span>На балансе</span><span>{ru(coins)} EXC</span></div>}
            {canRub && <div><span>В рублях</span><b>{money(rubPrice)}</b></div>}
            {canRub && <div><span>На рублёвом балансе</span><span>{money(rubleUnits!)}</span></div>}
          </div>
        )}

        {result && <div className={result.ok ? 'qs-status ok' : 'qs-message'}>{result.text}</div>}

        {!done && (
          <div className="shop-actions">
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
          </div>
        )}
        <button className="hm-btn hm-btn-ghost" disabled={busy} onClick={onClose}>{done ? 'Готово' : 'Закрыть'}</button>
      </div>
    </div>
  );
}
