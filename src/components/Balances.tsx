import { money } from '@/lib/money';
import './balances.css';

const ru = (n: number) => n.toLocaleString('ru-RU');

/** Два баланса клуба: EXC и рубли. Равные по весу, но разные цветом и подписью: EXC сиреневый, рубли золотые.
 *  rubleUnits = null - рублёвый баланс выключен, показывается только EXC. */
export default function Balances({ coins, rubleUnits, variant = 'cards' }: {
  coins: number;
  rubleUnits: number | null;
  variant?: 'cards' | 'pills' | 'rows';
}) {
  if (variant === 'pills') {
    return (
      <span className="bal-pills" aria-label="Балансы">
        <span className="bal-pill exc"><i>EXC</i><b>{ru(coins)}</b></span>
        {rubleUnits !== null && <span className="bal-pill rub"><i>Рубли</i><b>{money(rubleUnits)}</b></span>}
      </span>
    );
  }
  if (variant === 'rows') {
    return (
      <div className="bal-rows" aria-label="Балансы">
        <div className="bal-row exc"><span>Баланс EXC</span><b>{ru(coins)}<small> EXC</small></b></div>
        {rubleUnits !== null && <div className="bal-row rub"><span>Баланс в рублях</span><b>{money(rubleUnits)}</b></div>}
      </div>
    );
  }
  return (
    <div className={`bal-cards${rubleUnits === null ? ' one' : ''}`} aria-label="Балансы">
      <div className="bal-card exc">
        <span className="bal-label">Баланс EXC</span>
        <b>{ru(coins)}<small> EXC</small></b>
      </div>
      {rubleUnits !== null && (
        <div className="bal-card rub">
          <span className="bal-label">Баланс в рублях</span>
          <b>{money(rubleUnits)}</b>
        </div>
      )}
    </div>
  );
}
