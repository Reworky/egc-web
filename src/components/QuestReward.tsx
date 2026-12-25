import { CATEGORY_TICKETS } from '@/lib/quests';
import { limitLabel } from '@/lib/limit';

interface RewardLike {
  rewardCoins: number;
  rewardXp: number;
  gameName?: string | null;
  category?: string | null;
  sponsored?: boolean;
  sponsorReward?: boolean;
  ugcExcash?: boolean;
  bankRewardRub?: number;
  limitReward?: string | null;
  gameOfferReward?: string | null;
  externalAutoApprove?: boolean;
  partnerKey?: string | null;
  bonusItem?: string | null;
  ticketReward?: number;
  rewardDiminished?: boolean;
}

/** Награда квеста: те же правила показа, что в мини-аппе (рубли у спонсорских, рубли банка, «до 25 000» у UGC, билеты). */
export default function QuestReward({ q }: { q: RewardLike }) {
  const ugc = q.gameName === 'UGC' && !q.sponsored;
  const bank = q.bankRewardRub ?? 0;
  const tickets = !q.sponsored && q.gameName !== 'UGC' ? ((q.ticketReward ?? 0) > 0 ? q.ticketReward! : CATEGORY_TICKETS[q.category ?? ''] ?? 0) : 0;
  const limit = limitLabel(q);
  return (
    <div className="qs-reward">
      {bank > 0 && <span className="qs-rw bank">{bank.toLocaleString('ru-RU')} ₽ от банка</span>}
      {q.bonusItem && <span className="qs-rw xp">{q.bonusItem.replace(' на 1 месяц', '')}</span>}
      {limit && <span className="qs-rw exc">{limit} к лимиту вывода</span>}
      {!limit && !(q.rewardCoins === 0 && (bank > 0 || q.sponsorReward)) && (
        q.sponsorReward
          ? <span className="qs-rw exc">💰 {(q.rewardCoins / 100).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽</span>
          : q.ugcExcash
            ? <span className="qs-rw exc">💰 до 1 500 ₽ за ролик</span>
            : <span className="qs-rw exc">{ugc ? 'до 25 000' : q.rewardCoins.toLocaleString('ru-RU')} EXC</span>
      )}
      {q.rewardDiminished && <span className="qs-rw dim">×½ лимит недели</span>}
      {!(q.rewardXp === 0 && bank > 0) && <span className="qs-rw xp">{q.rewardXp} XP</span>}
      {tickets > 0 && <span className="qs-rw tk">+{tickets} бил.</span>}
    </div>
  );
}
