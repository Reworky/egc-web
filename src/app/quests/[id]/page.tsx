'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api, QuestDetail } from '@/lib/api';
import { CANCELABLE_STATUSES, STATUS_COLORS, STATUS_LABELS, formatQuestTime, simplifyAutoInstruction, weeklyLimitText } from '@/lib/quests';
import QuestActions from '@/components/QuestActions';
import QuestReward from '@/components/QuestReward';
import QuestText from '@/components/QuestText';

export default function QuestPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<QuestDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [submissionId, setSubmissionId] = useState<number | null>(null);
  const [cancelMsg, setCancelMsg] = useState<string | null>(null);
  const [ugcExcash, setUgcExcash] = useState(false);

  const reload = useCallback(() => {
    api.questDetail(id).then(d => { setDetail(d); setFailed(false); }).catch(() => setFailed(true));
  }, [id]);

  useEffect(() => { reload(); }, [reload]);

  // В деталях квеста нет признака «UGC платит EXCASH» (он приходит только в списке): для UGC берём его оттуда, чтобы валюта награды совпала с каталогом
  const isUgc = detail?.gameName === 'UGC' && !detail.sponsored;
  useEffect(() => {
    if (!isUgc) return;
    api.questsFor('UGC').then(list => setUgcExcash(!!list.find(x => String(x.id) === String(id))?.ugcExcash)).catch(() => {});
  }, [isUgc, id]);

  // У квеста с автопроверкой прогресс растёт сам: подтягиваем свежие цифры раз в полминуты
  const autoWatch = !!detail?.brawlAutoVerify && detail.submissionStatus === 'DRAFT';
  useEffect(() => {
    if (!autoWatch) return;
    const t = setInterval(reload, 30_000);
    return () => clearInterval(t);
  }, [autoWatch, reload]);

  // Для «Отменить квест» нужен номер заявки: он есть в «Моих квестах»
  const status = detail?.submissionStatus ?? null;
  const cancelable = !!status && CANCELABLE_STATUSES.includes(status);
  useEffect(() => {
    if (!cancelable) return;
    api.myQuests()
      .then(list => {
        const mine = list.filter(m => String(m.questId) === String(id) && CANCELABLE_STATUSES.includes(m.status));
        setSubmissionId(mine.length ? mine[mine.length - 1].submissionId : null);
      })
      .catch(() => setSubmissionId(null));
  }, [cancelable, id, status]);

  async function cancel() {
    if (!submissionId || !window.confirm('Отменить этот квест?')) return;
    try {
      const res = await api.cancelMyQuest(submissionId);
      setCancelMsg(res.message);
      if (res.success) { setSubmissionId(null); reload(); }
    } catch {
      setCancelMsg('Не удалось отменить квест. Попробуй ещё раз.');
    }
  }

  if (failed && !detail) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-heading text-white" style={{ textTransform: 'none' }}>Квест не найден</h1>
        <p style={{ color: 'var(--muted)' }}>Возможно, он уже закрыт или ссылка устарела.</p>
        <Link href="/quests" className="hm-btn hm-btn-main">К списку квестов</Link>
      </div>
    );
  }
  if (!detail) {
    return <div className="flex items-center justify-center py-32"><p style={{ color: 'var(--muted)' }}>Загрузка...</p></div>;
  }

  const auto = detail.brawlAutoVerify && !detail.externalAutoApprove;
  const description = detail.description || '';

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
      <nav className="qs-crumbs" aria-label="Навигация">
        <Link href="/quests">← Квесты</Link>
        {detail.gameName && <span> / <Link href={`/quests?game=${encodeURIComponent(detail.gameName)}`}>{detail.gameName}</Link></span>}
      </nav>

      <div className="hm-panel space-y-5">
        <div className="space-y-3">
          <div className="qs-chips">
            {detail.sponsored && <span className="hm-chip">💼 Спонсорский</span>}
            {detail.gameName === 'UGC' && <span className="hm-chip">🤳 Контент</span>}
            {detail.category && !detail.sponsored && detail.gameName !== 'UGC' && <span className="hm-chip">{detail.category}</span>}
            {detail.brawlAutoVerify && <span className="hm-chip auto">автопроверка</span>}
            {status && (
              <span className="qs-state" style={{ color: STATUS_COLORS[status] }}>
                ● {status === 'DRAFT' && (detail.brawlAutoVerify || detail.externalAutoApprove) ? 'Авто-отслеживание' : STATUS_LABELS[status] ?? status}
              </span>
            )}
          </div>
          <h1 className="font-heading" style={{ fontSize: 'clamp(1.5rem, 4vw, 2rem)', color: '#fff', textTransform: 'none' }}>{detail.title}</h1>
          <QuestReward q={{ ...detail, ugcExcash }} />
          <div className="qs-meta">
            <span>⏱ {detail.durationDays === 1 ? '24 ч' : `${detail.durationDays} дн`}</span>
            {detail.platform && <span>{detail.platform}</span>}
            {detail.expiresAt && status === 'DRAFT' && <span>Срок: до {formatQuestTime(detail.expiresAt)}</span>}
          </div>
        </div>

        {auto ? (
          <p className="qs-text">
            {description ? <QuestText text={description} /> : simplifyAutoInstruction(detail.instruction)}{' '}
            Прогресс засчитывается сам, ничего отправлять не нужно.
          </p>
        ) : description && <p className="qs-text"><QuestText text={description} /></p>}

        {!auto && !detail.missionQuest && detail.instruction && (
          <section>
            <h2 className="qs-h">Как выполнить</h2>
            <p className="qs-text"><QuestText text={detail.instruction} /></p>
          </section>
        )}
        {!auto && !detail.missionQuest && detail.requirements && (
          <section>
            <h2 className="qs-h">{detail.brawlAutoVerify || detail.externalAutoApprove ? 'Информация' : 'Требования'}</h2>
            <p className="qs-text"><QuestText text={detail.requirements} /></p>
          </section>
        )}

        {detail.rewardDiminished && <div className="qs-note">{weeklyLimitText(detail.weeklyLimit, detail.weeklyCompleted)}</div>}
        {(detail.egcPassBonusCoins > 0 || detail.egcPassBonusXp > 0) && (
          <div className="qs-note pass">
            ⭐ EGC Pass сверху к награде:{' '}
            {detail.egcPassBonusCoins > 0 && `+${detail.egcPassBonusCoins.toLocaleString('ru-RU')} EXC (+10%)`}
            {detail.egcPassBonusCoins > 0 && detail.egcPassBonusXp > 0 && ', '}
            {detail.egcPassBonusXp > 0 && `+${detail.egcPassBonusXp.toLocaleString('ru-RU')} XP (+5%)`}
          </div>
        )}
        {detail.egcPassBoostExhausted && <div className="qs-note pass">⭐ EGC Pass: бонус +10% за этот месяц исчерпан, вернётся 1-го числа</div>}

        <QuestActions detail={detail} onChanged={reload} />

        {cancelable && submissionId && (
          <div className="qs-cancel">
            <button type="button" onClick={cancel}>Отменить квест</button>
            {cancelMsg && <span>{cancelMsg}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
