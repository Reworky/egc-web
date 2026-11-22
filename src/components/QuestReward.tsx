import { CATEGORY_TICKETS } from '@/lib/quests';

interface RewardLike {
  rewardCoins: number;
  rewardXp: number;
  gameName?: string | null;
  category?: string | null;
  sponsored?: boolean;
  sponsorReward?: boolean;
  ugcExcash?: boolean;
  bankRewardRub?: number;
  bonusItem?: string | null;
  ticketReward?: number;
  rewardDiminished?: boolean;
}

/** Награда квеста: те же правила показа, что в мини-аппе (EXCASH у спонсорских, рубли банка, «до 25 000» у UGC, билеты). */
export default function QuestReward({ q }: { q: RewardLike }) {
  const ugc = q.gameName === 'UGC' && !q.sponsored;
  const bank = q.bankRewardRub ?? 0;
  const tickets = !q.sponsored && q.gameName !== 'UGC' ? ((q.ticketReward ?? 0) > 0 ? q.ticketReward! : CATEGORY_TICKETS[q.category ?? ''] ?? 0) : 0;
  return (
    <div className="qs-reward">
      {bank > 0 && <span className="qs-rw bank">💳 {bank.toLocaleString('ru-RU')} ₽ от банка</span>}
      {q.bonusItem && <span className="qs-rw xp">🎁 {q.bonusItem.replace(' на 1 месяц', '')}</span>}
      {!(q.rewardCoins === 0 && bank > 0) && (
        q.sponsorReward
          ? <span className="qs-rw exc">💎 {q.rewardCoins.toLocaleString('ru-RU')} EXCASH <i>(≈ {Math.round(q.rewardCoins / 100).toLocaleString('ru-RU')} ₽)</i></span>
          : q.ugcExcash
            ? <span className="qs-rw exc">💎 до 25 000 EXCASH <i>(≈ 250 ₽)</i></span>
            : <span className="qs-rw exc">{ugc ? 'до 25 000' : q.rewardCoins.toLocaleString('ru-RU')} EXC</span>
      )}
      {q.rewardDiminished && <span className="qs-rw dim">×½ лимит недели</span>}
      {!(q.rewardXp === 0 && bank > 0) && <span className="qs-rw xp">{q.rewardXp} XP</span>}
      {tickets > 0 && <span className="qs-rw tk">🎟 +{tickets}</span>}
    </div>
  );
}
