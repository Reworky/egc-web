'use client';

import Link from 'next/link';
import { Quest, prefetchQuestDetail } from '@/lib/api';
import { openQuestFromClick } from '@/lib/questModal';
import { STATUS_COLORS, STATUS_LABELS } from '@/lib/quests';
import QuestReward from '@/components/QuestReward';

/** Карточка квеста в каталоге: ведёт на страницу квеста, показывает статус, если квест уже взят. */
export default function QuestTile({ quest }: { quest: Quest }) {
  const st = quest.submissionStatus;
  const isNew = !!quest.highlightNew && !st;
  return (
    <Link href={`/quests/${quest.id}`} onClick={e => openQuestFromClick(e, quest.id)} onPointerEnter={() => prefetchQuestDetail(quest.id)} onTouchStart={() => prefetchQuestDetail(quest.id)} className={`hm-quest qs-tile${st ? ' taken' : ''}${isNew ? ' fresh' : ''}`}>
      <div className="hm-quest-top">
        {quest.sponsored
          ? <span className="hm-chip">Спонсорский</span>
          : quest.gameName === 'UGC'
            ? <span className="hm-chip">Контент</span>
            : quest.category && <span className="hm-chip">{quest.category}</span>}
        {quest.brawlAutoVerify && <span className="hm-chip auto">автопроверка</span>}
        {st && (
          <span className="qs-state" style={{ color: STATUS_COLORS[st] }}>
            ● {st === 'DRAFT' && (quest.brawlAutoVerify || quest.externalAutoApprove) ? 'Авто-отслеживание' : STATUS_LABELS[st] ?? st}
          </span>
        )}
      </div>
      <h3>{quest.title}</h3>
      {quest.description && <p>{quest.description}</p>}
      <QuestReward q={quest} />
      <div className="qs-meta">
        <span>Срок {quest.durationDays === 1 ? '24 ч' : `${quest.durationDays} дн`}</span>
        {quest.platform && <span>{quest.platform}</span>}
      </div>
    </Link>
  );
}
