interface LimitLike {
  limitReward?: string | null;
  gameOfferReward?: string | null;
  externalAutoApprove?: boolean;
  sponsorReward?: boolean;
  partnerKey?: string | null;
  rewardCoins: number;
}

/** «+36 ₽» / «до +72 ₽» - на сколько квест увеличит лимит вывода; null - квест лимит не увеличивает.
 *  limitReward присылает сервер (он же знает суммы банков); запасной расчёт для партнёров - пока бот не обновлён. */
export function limitLabel(q: LimitLike): string | null {
  if (q.limitReward) return q.limitReward;
  if (!q.externalAutoApprove || !q.sponsorReward || q.partnerKey) return null;
  if (q.gameOfferReward) return q.gameOfferReward.startsWith('до ') ? `до +${q.gameOfferReward.slice(3)}` : `+${q.gameOfferReward}`;
  return q.rewardCoins > 0 ? `+${(q.rewardCoins / 100).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽` : null;
}
