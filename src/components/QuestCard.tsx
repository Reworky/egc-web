import { Quest } from '@/lib/api';
import { stripUrls } from '@/lib/quests';

/** Карточка квеста в стиле главной (hm-quest). Сложность показываем только если она задана: у большинства квестов её нет. */
export default function QuestCard({ quest }: { quest: Quest }) {
  return (
    <div className="hm-quest">
      <div className="hm-quest-top">
        {quest.category && <span className="hm-chip">{quest.category}</span>}
        {quest.highlightNew && <span className="hm-chip new">NEW</span>}
      </div>
      <h3>{quest.title}</h3>
      {quest.description && <p>{quest.sponsored ? stripUrls(quest.description) : quest.description}</p>}
      <div className="hm-reward">
        <b>+{quest.rewardCoins.toLocaleString('ru')} EXC</b>
        <span>
          +{quest.rewardXp} XP{quest.ticketReward ? ` · ${quest.ticketReward} бил.` : ''}
          {quest.durationDays ? ` · ${quest.durationDays} дн.` : ''}
          {quest.platform ? ` · ${quest.platform}` : ''}
        </span>
      </div>
    </div>
  );
}
