'use client';

import { useState } from 'react';
import { api, QuestDetail } from '@/lib/api';
import { Icon } from '@/components/Icons';
import { GAME_LINK, GameLink, firstUrl, lastStepAt, stepHint } from '@/lib/quests';
import GameLinkForm from '@/components/GameLinkForm';
import ChannelGate from '@/components/ChannelGate';
import PartnerPicker from '@/components/PartnerPicker';

function GoPlayHint({ gameName, auto, ugc, sponsored }: { gameName: string; auto?: boolean; ugc?: boolean; sponsored?: boolean }) {
  // У контент-квестов и спонсорских заданий игры нет: подсказка «заходи в игру» тут была бы неверной
  if (ugc) {
    return (
      <div className="qs-hint">
        <b>Сними и опубликуй ролик</b>
        <span>Когда ролик выйдет, возвращайся сюда и отправь ссылку на него.</span>
      </div>
    );
  }
  if (sponsored) return null;
  return (
    <div className="qs-hint">
      <b>Теперь заходи в игру{gameName ? ` «${gameName}»` : ''} и выполняй задание</b>
      <span>{auto ? 'Квест засчитается сам, и бот напишет тебе в Telegram. Сайт можно закрыть.' : 'Когда закончишь, возвращайся сюда и отправь отчёт.'}</span>
    </div>
  );
}

function Status({ tone, children }: { tone: 'ok' | 'wait' | 'bad'; children: React.ReactNode }) {
  return (
    <div className={`qs-status ${tone}`}>
      <Icon name={tone === 'ok' ? 'check' : tone === 'bad' ? 'cross' : 'clock'} size={20} />
      <div>{children}</div>
    </div>
  );
}

/** Ссылка на выполнение спонсорского квеста: появляется только после того, как квест взят. */
function GoLink({ detail }: { detail: QuestDetail }) {
  const url = firstUrl(detail.instruction) ?? firstUrl(detail.requirements);
  if (!url) return null;
  return (
    <div className="qs-hint">
      <b>Квест взят: переходи к выполнению</b>
      <span>Ссылка открывается в новой вкладке. Выполни задание по шагам, награду начислим после подтверждения.</span>
      <a className="hm-btn hm-btn-main" href={url} target="_blank" rel="noopener noreferrer">Перейти к выполнению</a>
    </div>
  );
}

/** Блок действий на странице квеста: взять, сдать отчёт, «Я подписался», прогресс автопроверки. Порт QuestActions из мини-аппа, правила (кулдауны, слоты, лимиты) проверяет сервер. */
export default function QuestActions({ detail, onChanged, card = false }: { detail: QuestDetail; onChanged: () => void; card?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [gameLink, setGameLink] = useState<GameLink | null>(null);
  const [needsChannel, setNeedsChannel] = useState(false);
  const [needsPartner, setNeedsPartner] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [externalLink, setExternalLink] = useState('');
  const [comment, setComment] = useState('');
  const status = detail.submissionStatus;
  // После отмены квеста ответ на «Взять» («Квест активен!…») уже неверен: убираем его
  const [seenStatus, setSeenStatus] = useState(status);
  if (status !== seenStatus) {
    setSeenStatus(status);
    if (!status) setMessage(null);
  }

  async function run(fn: () => Promise<{ success: boolean; status: string; message: string }>, onOk?: () => void) {
    setBusy(true);
    setMessage(null);
    setGameLink(null);
    setNeedsChannel(false);
    setNeedsPartner(false);
    try {
      const res = await fn();
      const link = GAME_LINK[res.status] ?? null;
      setGameLink(link);
      const channel = res.status === 'NEEDS_CHANNEL_SUBSCRIPTION';
      const partner = res.status === 'NEEDS_BRAWL_PARTNER';
      setNeedsChannel(channel);
      setNeedsPartner(partner);
      setMessage(link || channel || (partner && !res.message.startsWith('Партнёр не найден')) ? null : res.message);
      if (res.success) { onOk?.(); onChanged(); }
    } catch {
      setMessage('Не получилось. Попробуй ещё раз чуть позже.');
    } finally {
      setBusy(false);
    }
  }

  const take = () => run(() => api.takeQuest(detail.id));
  const takeWithPartner = (partner: number) => run(() => api.takeQuest(detail.id, partner));
  const channelCheck = () => run(() => api.questChannelCheck(detail.id));
  const submit = () => {
    if (!photo && !externalLink.trim()) { setMessage('Прикрепи скриншот или ссылку на подтверждение.'); return; }
    return run(() => api.submitQuestReport(detail.id, { photo, externalLink, comment }), () => { setPhoto(null); setExternalLink(''); setComment(''); });
  };

  const msg = message && <div className="qs-message">{message}</div>;
  const seats = detail.channelCheck && detail.seatsTotal != null
    ? <div className="qs-seats">Осталось мест: <b>{detail.seatsLeft}</b> из {detail.seatsTotal}</div>
    : null;

  // Спонсорская подписка на канал: сдаётся кнопкой «Я подписался»
  if (detail.channelCheck) {
    if (status === 'APPROVED') return <div>{seats}<Status tone="ok">Подписка подтверждена, квест выполнен и оплачен</Status></div>;
    if (detail.campaignClosed) return <div>{seats}<Status tone="wait">Квест закрыт: места заняты. Спонсор оплатил ограниченное число подписчиков.</Status></div>;
    if (status === 'DRAFT') {
      return (
        <div className="qs-form">
          {seats}
          <div className="qs-hint"><b>Подпишись на канал и вернись сюда</b><span>Нажми «Я подписался»: подписку проверим сами и сразу начислим награду.</span></div>
          {detail.channelUrl && <a className="hm-btn hm-btn-ghost" href={detail.channelUrl} target="_blank" rel="noopener noreferrer">Открыть канал</a>}
          <button className="hm-btn hm-btn-main" disabled={busy} onClick={channelCheck}>{busy ? 'Проверяем...' : 'Я подписался'}</button>
          {msg}
        </div>
      );
    }
  }

  // Партнёрский квест (банк, оператор): всё ведёт менеджер, отчётов нет. Как в боте, признак - сам партнёр,
  // а не сумма от банка: у большинства партнёров bankRewardRub = 0, и с проверкой по сумме им показывалась форма отчёта.
  if (detail.partnerKey) {
    if (status === 'DRAFT' && detail.partnerManagerFlow) {
      const hint = detail.partnerApplyHint?.trim();
      return (
        <div className="qs-form">
          {/* В карточке с шагами инструкция уже есть выше: здесь только кнопки */}
          {!card && <div className="qs-hint">
            <b>Квест взят!</b>
            <span>Что нужно сделать:</span>
            <span>
              {detail.partnerApplyUrl
                ? <>1. Нажми «Оформить карту»: откроется страница с онлайн-заявкой.{hint ? ` ${hint}` : ''}</>
                : '1. Нажми «Начать выполнять квест»: менеджер пришлёт ссылку для оформления.'}
            </span>
            <span>2. Когда выполнишь условия, дождись подтверждения банка: после этого вырастет лимит вывода.</span>
            {detail.partnerApplyUrl && <span>Если что-то непонятно, напиши менеджеру.</span>}
          </div>}
          {detail.partnerApplyUrl && <a className="hm-btn hm-btn-main" href={detail.partnerApplyUrl} target="_blank" rel="noopener noreferrer">Оформить карту</a>}
          {detail.partnerManagerUrl && <a className={`hm-btn ${detail.partnerApplyUrl ? 'hm-btn-ghost' : 'hm-btn-main'}`} href={detail.partnerManagerUrl} target="_blank" rel="noopener noreferrer">{detail.partnerApplyUrl ? 'Вопрос менеджеру' : 'Начать выполнять квест'}</a>}
        </div>
      );
    }
    if (status === 'APPROVED') {
      return (
        <div className="qs-form">
          <Status tone="ok">Квест засчитан. Когда банк подтвердит карту, лимит вывода вырастет сам. Если этого не произошло, напиши менеджеру.</Status>
          {detail.partnerManagerUrl && <a className="hm-btn hm-btn-ghost" href={detail.partnerManagerUrl} target="_blank" rel="noopener noreferrer">Написать менеджеру</a>}
        </div>
      );
    }
    if (status === 'REJECTED') {
      return (
        <div className="qs-form">
          <Status tone="wait">Квест не засчитан{detail.moderatorComment ? `: ${detail.moderatorComment}` : ''}. Если считаешь это ошибкой, напиши менеджеру.</Status>
          {detail.partnerManagerUrl && <a className="hm-btn hm-btn-ghost" href={detail.partnerManagerUrl} target="_blank" rel="noopener noreferrer">Написать менеджеру</a>}
        </div>
      );
    }
  }

  // Квест-веха и внешние партнёрские авто-квесты: повтор невозможен
  if (status === 'APPROVED' && (detail.externalAutoApprove || detail.oneTimePerAccount)) {
    return <Status tone="ok">Квест выполнен и оплачен</Status>;
  }

  if (status === 'APPROVED') {
    const note = detail.repeatableNoCooldownEligible
      ? 'Засчитано! Награда за следующее прохождение сегодня меньше, завтра снова полная.'
      : 'Выполнен и оплачен. Когда закончится кулдаун на повтор, можно пройти ещё раз.';
    return (
      <div className="qs-form">
        <Status tone="ok">{note}</Status>
        <button className="hm-btn hm-btn-main" disabled={busy} onClick={take}>{busy ? 'Секунду...' : 'Пройти ещё раз'}</button>
        {msg}
        {gameLink && <GameLinkForm link={gameLink} onLinked={take} />}
      {needsChannel && <ChannelGate onDone={take} />}
      {needsPartner && <PartnerPicker questId={detail.id} onPick={takeWithPartner} busy={busy} />}
      </div>
    );
  }

  if (status === 'PENDING') return <Status tone="wait">Отчёт на проверке у модератора</Status>;

  if (detail.externalAutoApprove && status === 'DRAFT') {
    // Карточка с шагами: что засчитано, видно по значкам - нужна только кнопка игры
    const play = card ? firstUrl(detail.instruction) ?? firstUrl(detail.requirements) : null;
    if (play) return <div className="qs-form"><a className="hm-btn hm-btn-main text-center" href={play} target="_blank" rel="noopener noreferrer">Играть</a></div>;
    return (
      <div className="qs-form">
        {(detail.sponsored || detail.externalAutoApprove) && <GoLink detail={detail} />}
        <Status tone="wait">Ждём подтверждения от партнёра</Status>
      </div>
    );
  }

  if (detail.brawlAutoVerify && status === 'DRAFT') {
    const target = detail.autoVerifyTarget;
    const progress = detail.autoVerifyProgress;
    if (target != null && progress != null) {
      const pct = Math.min(100, Math.round((progress / target) * 100));
      return (
        <div className="qs-form">
          <GoPlayHint gameName={detail.gameName} auto />
          <Status tone="wait">
            <div>Прогресс отслеживается автоматически по твоему аккаунту {detail.gameName}</div>
            <div className="qs-progress">
              <i style={{ width: `${pct}%` }} />
              {target >= 5 && (
                <>
                  <b className={progress * 2 >= target ? 'on' : ''} style={{ left: '50%' }} />
                  <b className={progress >= lastStepAt(target) ? 'on' : ''} style={{ left: `${(lastStepAt(target) / target) * 100}%` }} />
                </>
              )}
            </div>
            <div className="qs-progress-label">{progress} / {target}</div>
            {target >= 5 && progress < target && <div className="qs-progress-hint">{stepHint(progress, target)}</div>}
          </Status>
        </div>
      );
    }
    return (
      <div className="qs-form">
        <GoPlayHint gameName={detail.gameName} auto />
        <Status tone="wait">Прогресс отслеживается автоматически по твоему аккаунту {detail.gameName}: идёт первый замер…</Status>
      </div>
    );
  }

  if (status === 'DRAFT' || status === 'REJECTED' || status === 'NEEDS_INFO') {
    return (
      <div className="qs-form">
        {status === 'DRAFT' && (detail.sponsored || detail.externalAutoApprove) && <GoLink detail={detail} />}
        {status === 'DRAFT' && <GoPlayHint gameName={detail.gameName} ugc={detail.gameName === 'UGC' && !detail.sponsored} sponsored={detail.sponsored} />}
        {(status === 'REJECTED' || status === 'NEEDS_INFO') && detail.moderatorComment && (
          <div className="qs-mod"><b>Комментарий модератора</b><p>{detail.moderatorComment}</p></div>
        )}
        <label className="qs-file">
          <span>{photo ? photo.name : 'Скриншот или видео'}</span>
          <input type="file" accept="image/*,video/*" onChange={e => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
        <input type="text" className="qs-input" placeholder="Ссылка на подтверждение (необязательно)" value={externalLink} onChange={e => setExternalLink(e.target.value)} />
        <textarea className="qs-input" rows={3} placeholder="Комментарий (необязательно)" value={comment} onChange={e => setComment(e.target.value)} />
        <button className="hm-btn hm-btn-main" disabled={busy} onClick={submit}>{busy ? 'Отправка...' : 'Отправить отчёт'}</button>
        {msg}
      </div>
    );
  }

  // Квест ещё не взят
  return (
    <div className="qs-form">
      {seats}
      {!gameLink && (
        <button className="hm-btn hm-btn-main" disabled={busy} onClick={take}>
          {busy ? 'Секунду...' : detail.missionQuest ? 'Взять: мне 18+, я из РФ' : 'Взять квест'}
        </button>
      )}
      {msg}
      {gameLink && <GameLinkForm link={gameLink} onLinked={take} />}
      {needsChannel && <ChannelGate onDone={take} />}
      {needsPartner && <PartnerPicker questId={detail.id} onPick={takeWithPartner} busy={busy} />}
    </div>
  );
}
