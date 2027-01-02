'use client';

import { limitLabel } from '@/lib/limit';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, cachedQuestDetail, QuestDetail } from '@/lib/api';
import { CATEGORY_TICKETS, CANCELABLE_STATUSES, STATUS_COLORS, STATUS_LABELS, formatQuestTime, simplifyAutoInstruction, weeklyLimitText, stripUrls } from '@/lib/quests';
import { Icon } from '@/components/Icons';
import { stripEmoji } from '@/lib/clean';
import { bankStartLines } from '@/lib/bankStart';
import GuideSteps from '@/components/GuideSteps';
import QuestActions from '@/components/QuestActions';
import QuestReward from '@/components/QuestReward';
import QuestText from '@/components/QuestText';
import SponsorDescription from '@/components/SponsorDescription';
import { GAME_BANNERS } from '@/lib/gameBanners';
import './quest-modal.css';

const UGC_BANNERS = new Set(['youtube', 'tiktok', 'instagram']);

// Кредитные карты (как categoryOf в боте)
const CREDIT_KEYS = new Set(['sovcom', 'otpcredit', 'tbankcredit', 'vtbcredit']);

function QuestBanner({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="qs-banner" src={src} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none'; }} />;
}

/** Шаги спонсорского квеста: пронумерованные строки из «Как получить» (требования), иначе из инструкции. */
function parseSteps(requirements: string | null, instruction: string | null): string[] {
  const numbered = (t: string | null) => (t ?? '').split('\n').map(l => l.trim()).map(l => l.match(/^(\d+)[.)]\s+(.+)$/)).filter((m): m is RegExpMatchArray => !!m).map(m => m[2]);
  const fromReq = numbered(requirements);
  if (fromReq.length > 0) return fromReq;
  return numbered(instruction);
}

/** Одна строка «что сделать» для простой карточки до взятия: первая строка инструкции без нумерации и ссылок, иначе первое предложение описания. */
function shortTask(instruction: string, description: string): string {
  const clean = (t: string) => t.replace(/^[^\p{L}\p{N}]+/u, '').replace(/^\d+[.)]\s*/, '').replace(/[:;,\s]+$/, '').replace(/\.$/, '').trim();
  const firstLine = (t: string) => t.split('\n').map(clean).find(l => l.length > 3) ?? '';
  let t = firstLine(instruction);
  if (!t) t = clean((description.split(/(?<=[.!?])\s/)[0] ?? ''));
  if (t.length > 140) t = t.slice(0, 137).trimEnd() + '...';
  return t;
}

/** «Кому доступно»: платформа и география из карточки плюс возраст из условий, если он указан. */
function audience(platform: string | null | undefined, requirements: string): string {
  const age = requirements.match(/(\d{1,2})\+/);
  return [platform?.trim(), age ? `от ${age[1]} лет` : ''].filter(Boolean).join(' · ');
}

/** Содержимое квеста. Целой страницей (/quests/ID) или окном поверх списка (modal). */
/** Значок шага из строки бота: номер (до взятия), пустой кружок, готово, проверяется, отказ. */
function StepMark({ mark }: { mark: string }) {
  if (mark.startsWith('\u2705')) return <i className="ok" aria-label="Готово"><Icon name="check" size={14} /></i>;
  if (mark.startsWith('\u23F3')) return <i className="wait" aria-label="Проверяется"><Icon name="clock" size={14} /></i>;
  if (mark.startsWith('\u274C')) return <i className="bad" aria-label="Не засчитано"><Icon name="cross" size={14} /></i>;
  const num = /^\d/.exec(mark)?.[0];
  return <i aria-hidden="true">{num}</i>;
}

export default function QuestView({ id, modal = false, onClose }: { id: string; modal?: boolean; onClose?: () => void }) {
  const [tab, setTab] = useState<'rewards' | 'details'>('rewards');
  const [detail, setDetail] = useState<QuestDetail | null>(() => cachedQuestDetail(id));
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

  const cancelId = detail?.submissionId ?? submissionId;

  async function cancel() {
    if (!cancelId || !window.confirm('Отменить этот квест?')) return;
    try {
      const res = await api.cancelMyQuest(cancelId);
      setCancelMsg(res.message);
      if (res.success) { setSubmissionId(null); reload(); }
    } catch {
      setCancelMsg('Не удалось отменить квест. Попробуй ещё раз.');
    }
  }

  if (failed && !detail) {
    return (
      <div className={modal ? 'py-10 text-center space-y-4' : 'max-w-3xl mx-auto px-4 py-16 text-center space-y-4'}>
        <h1 className="font-heading text-white" style={{ textTransform: 'none' }}>Квест не найден</h1>
        <p style={{ color: 'var(--muted)' }}>Возможно, он уже закрыт или ссылка устарела.</p>
        {modal ? <button type="button" onClick={onClose} className="hm-btn hm-btn-main">Закрыть</button> : <Link href="/quests" className="hm-btn hm-btn-main">К списку квестов</Link>}
      </div>
    );
  }
  if (!detail) {
    return <div className={`flex items-center justify-center ${modal ? 'py-20' : 'py-32'}`}><p style={{ color: 'var(--muted)' }}>Загрузка...</p></div>;
  }

  const auto = detail.brawlAutoVerify && !detail.externalAutoApprove;
  // Спонсорский квест: ссылка на выполнение открывается только после взятия, до этого в тексте её нет
  const lockUrls = (detail.sponsored || detail.externalAutoApprove) && !detail.submissionStatus;
  const cut = (t: string | null | undefined) => (lockUrls ? stripUrls(t) : (t ?? ''));
  const description = cut(detail.description);
  const instructionText = cut(detail.instruction);
  const requirementsText = cut(detail.requirements);

  const bank = detail.bankRewardRub ?? 0;
  const ugcAll = detail.gameName === 'UGC' && !detail.sponsored;
  const tickets = !detail.sponsored && detail.gameName !== 'UGC' ? (detail.ticketReward > 0 ? detail.ticketReward : CATEGORY_TICKETS[detail.category ?? ''] ?? 0) : 0;
  const limit = limitLabel(detail);
  const main = limit ? `${limit} к лимиту вывода`
    : detail.rewardCoins === 0 && (bank > 0 || detail.sponsorReward) ? ''
    : detail.sponsorReward ? `${(detail.rewardCoins / 100).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽`
    : ugcExcash ? 'до 1 500 ₽ за ролик'
    : `${ugcAll ? 'до 25 000' : detail.rewardCoins.toLocaleString('ru-RU')} EXC`;
  const steps = detail.sponsored ? parseSteps(requirementsText, instructionText) : [];
  const isDetails = !modal || tab === 'details';
  const isRewards = !modal || tab === 'rewards';

  // До взятия спонсорского квеста и игрового оффера: только главное, подробный текст и ссылка открываются после «Взять»
  const simple = lockUrls && !auto && !detail.missionQuest;
  // Баннер игры сверху карточки (и до, и после взятия); файла нет - картинка скрывается
  const gameBanner = (detail.sponsored || detail.externalAutoApprove) && !detail.partnerKey && detail.gameName ? GAME_BANNERS[detail.gameName] : undefined;
  const task = simple ? shortTask(instructionText, description) : '';
  const who = simple ? audience(detail.platform, `${requirementsText}\n${description}`) : '';

  const simpleBody = (
    <div className={modal ? 'space-y-5' : 'hm-panel space-y-5'}>
      {gameBanner && <QuestBanner src={gameBanner} />}
      <div className="qs-simple">
        {detail.gameName && <p className="qs-simple-game">{detail.gameName}</p>}
        <h1 className="font-heading" style={{ fontSize: 'clamp(1.4rem, 4vw, 1.9rem)', color: '#fff', textTransform: 'none' }}>{detail.title}</h1>
        {main && (
          <div className="qs-simple-reward"><span>Ты получишь</span><b>{main}</b></div>
        )}
        {task && (
          <div className="qs-simple-row"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 6.5l1.5 1.5 3-3M3.5 12.5l1.5 1.5 3-3M3.5 18.5l1.5 1.5 3-3M12 7h9M12 13h9M12 19h9" /></svg><div><span>Что нужно сделать</span><p>{task}</p></div></div>
        )}
        {who && (
          <div className="qs-simple-row"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.7a3.5 3.5 0 010 6.6M18.5 14.4c1.9.8 3 2.6 3 5.6" /></svg><div><span>Кому доступно</span><p>{who}</p></div></div>
        )}
      </div>
      <QuestActions detail={detail} onChanged={reload} />
      <p className="qs-simple-hint">Подробные шаги и ссылка откроются после «Взять»</p>
    </div>
  );

  // Игровой квест: всё на одном экране без вкладок - награда, задание, кнопка
  const game = !detail.sponsored && !detail.externalAutoApprove && detail.gameName !== 'UGC';
  const extras = [
    detail.rewardXp > 0 && `+${detail.rewardXp} XP`,
    tickets > 0 && `+${tickets} ${tickets === 1 ? 'билет' : tickets < 5 ? 'билета' : 'билетов'} колеса`,
    detail.durationDays > 0 && `срок ${detail.durationDays === 1 ? '24 ч' : `${detail.durationDays} дн`}`,
  ].filter(Boolean).join(' · ');
  const gameBody = (
    <div className={modal ? 'qg' : 'hm-panel qg'}>
      <p className="qg-game">{[detail.gameName, detail.platform].filter(Boolean).join(' · ')}</p>
      <h1 className="qg-title font-heading">{detail.title}</h1>
      <div className="qg-reward">
        {main && <b>{main}</b>}
        {extras && <span>{extras}</span>}
      </div>
      {status && (
        <p className="qg-state" style={{ color: STATUS_COLORS[status] }}>
          ● {status === 'DRAFT' && detail.brawlAutoVerify ? 'Авто-отслеживание' : STATUS_LABELS[status] ?? status}
          {detail.expiresAt && status === 'DRAFT' && <span> · до {formatQuestTime(detail.expiresAt)}</span>}
        </p>
      )}
      {detail.autoVerifyTarget ? <p className="qg-text">Прогресс: <b>{detail.autoVerifyProgress ?? 0} / {detail.autoVerifyTarget}</b></p> : null}
      {auto ? (
        <p className="qg-text">
          {description ? <QuestText text={description} /> : simplifyAutoInstruction(instructionText)}
          {!/автоматически/i.test(description || instructionText) && ' Прогресс засчитывается сам.'}
        </p>
      ) : (
        <>
          {description && <p className="qg-text"><QuestText text={description} /></p>}
          {instructionText && <section><h2 className="qs-h">Как выполнить</h2><p className="qg-text"><QuestText text={instructionText} /></p></section>}
          {requirementsText && <section><h2 className="qs-h">Требования</h2><p className="qg-text"><QuestText text={requirementsText} /></p></section>}
        </>
      )}
      {detail.rewardDiminished && <div className="qs-note">{weeklyLimitText(detail.weeklyLimit, detail.weeklyCompleted)}</div>}
      {(detail.egcPassBonusCoins > 0 || detail.egcPassBonusXp > 0) && (
        <div className="qs-note pass">
          EGC Pass сверху:{' '}
          {[detail.egcPassBonusCoins > 0 && `+${detail.egcPassBonusCoins.toLocaleString('ru-RU')} EXC`, detail.egcPassBonusXp > 0 && `+${detail.egcPassBonusXp.toLocaleString('ru-RU')} XP`].filter(Boolean).join(', ')}
        </div>
      )}
      {detail.egcPassBoostExhausted && <div className="qs-note pass">EGC Pass: бонус +10% за этот месяц исчерпан, вернётся 1-го числа</div>}
      <QuestActions detail={detail} onChanged={reload} />
      {cancelable && cancelId && (
        <div className="qs-cancel">
          <button type="button" onClick={cancel}>Отменить квест</button>
          {cancelMsg && <span>{cancelMsg}</span>}
        </div>
      )}
    </div>
  );

  // Партнёрская игра и банковская карта (30.12.2026): одна карточка до и после «Взять», как в боте; меняются только значки шагов и кнопки
  const stepLines = detail.cardSteps ?? [];
  const cardBanner = detail.partnerKey ? (CREDIT_KEYS.has(detail.partnerKey) ? '/sponsored/credit.webp' : '/sponsored/debit.webp') : gameBanner;
  // «Перед стартом» только у банковских карт: до взятия открыт, после - свёрнут
  const startLines = bankStartLines(detail.partnerKey);
  const startList = <ul className="qc-start">{startLines.map(line => <li key={line}>{line}</li>)}</ul>;
  const cardBody = (
    <div className={modal ? 'space-y-5' : 'hm-panel space-y-5'}>
      {cardBanner && <QuestBanner src={cardBanner} />}
      <div className="space-y-3">
        <h1 className="font-heading" style={{ fontSize: 'clamp(1.4rem, 4vw, 1.9rem)', color: '#fff', textTransform: 'none' }}>{detail.title}</h1>
        {main && <p className="qc-reward">{main}</p>}
        {!!detail.cardAbout?.length && <p className="qc-about">{detail.cardAbout.join(' · ')}</p>}
      </div>
      {startLines.length > 0 && !status && <section><h2 className="qs-h">Перед стартом</h2>{startList}</section>}
      {startLines.length > 0 && <h2 className="qs-h">Как выполнить</h2>}
      <ul className="qc-steps">
        {stepLines.map(line => {
          const space = line.indexOf(' ');
          const mark = line.slice(0, space);
          // у банков «: 0 ₽» после шага не показываем: про бесплатность сказано в условиях
          const text = stripEmoji(line.slice(space + 1).replace(/<\/?b>/g, '')).replace(/:\s*0\s₽$/, '');
          const sum = text.lastIndexOf(':');
          return (
            <li key={line}>
              <StepMark mark={mark} />
              <span>{sum > 0 ? <>{text.slice(0, sum + 1)} <b>{text.slice(sum + 1).trim()}</b></> : text}</span>
            </li>
          );
        })}
      </ul>
      {startLines.length > 0 && status && (
        <details className="qc-terms">
          <summary>Перед стартом</summary>
          {startList}
        </details>
      )}
      {detail.partnerKey && requirementsText && (
        <details className="qc-terms">
          <summary>Условия банка</summary>
          <p className="qs-text"><QuestText text={requirementsText} /></p>
        </details>
      )}
      <QuestActions detail={detail} onChanged={reload} card />
      {cancelable && cancelId && (
        <div className="qs-cancel">
          <button type="button" onClick={cancel}>Отменить квест</button>
          {cancelMsg && <span>{cancelMsg}</span>}
        </div>
      )}
    </div>
  );

  // Подробная карточка игры (30.12.2026): на широком экране слева суть и кнопка, справа шаги; на телефоне всё в колонку
  const howTo = detail.cardHowTo ?? [];
  const guideBody = (
    <div className={`hg ${modal ? '' : 'hm-panel'}`}>
      <div className="hg-cols">
        <div className="space-y-4">
          {gameBanner && <QuestBanner src={gameBanner} />}
          <h1 className="font-heading hg-title">{detail.title}</h1>
          {limit && <p className="hg-reward">{limit} <span>к лимиту вывода</span></p>}
          <div className="hg-chips">{(detail.cardAbout ?? []).map(line => <span key={line}>{line}</span>)}</div>
        </div>
        <div>
          <GuideSteps steps={stepLines} how={howTo} />
          <div className="space-y-3">
            <QuestActions detail={detail} onChanged={reload} card />
            {cancelable && submissionId && (
              <div className="qs-cancel">
                <button type="button" onClick={cancel}>Отменить квест</button>
                {cancelMsg && <span>{cancelMsg}</span>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const body = howTo.length > 0 && stepLines.length > 0 ? guideBody : stepLines.length > 0 ? cardBody : simple ? simpleBody : game ? gameBody : (
    <div className={modal ? 'space-y-5' : 'hm-panel space-y-5'}>
        {gameBanner && <QuestBanner src={gameBanner} />}
        <div className="space-y-3">
          <div className="qs-chips">
            {detail.sponsored && <span className="hm-chip">Партнёрский</span>}
            {detail.gameName === 'UGC' && <span className="hm-chip">Контент</span>}
            {detail.category && !detail.sponsored && detail.gameName !== 'UGC' && <span className="hm-chip">{detail.category}</span>}
            {status && (
              <span className="qs-state" style={{ color: STATUS_COLORS[status] }}>
                ● {status === 'DRAFT' && (detail.brawlAutoVerify || detail.externalAutoApprove) ? 'Авто-отслеживание' : STATUS_LABELS[status] ?? status}
              </span>
            )}
          </div>
          <h1 className="font-heading" style={{ fontSize: 'clamp(1.5rem, 4vw, 2rem)', color: '#fff', textTransform: 'none' }}>{detail.title}</h1>
          {!modal && <QuestReward q={{ ...detail, ugcExcash }} />}
          <div className="qs-meta">
            {detail.durationDays > 0 && <span>Срок {detail.durationDays === 1 ? '24 ч' : `${detail.durationDays} дн`}</span>}
            {detail.platform && <span>{detail.platform}</span>}
            {detail.expiresAt && status === 'DRAFT' && <span>Действует до {formatQuestTime(detail.expiresAt)}</span>}
          </div>
        </div>

        {modal && (
          <div className="qm-tabs">
            <button type="button" className={tab === 'rewards' ? 'on' : ''} onClick={() => setTab('rewards')}>Награды</button>
            <button type="button" className={tab === 'details' ? 'on' : ''} onClick={() => setTab('details')}>Детали</button>
          </div>
        )}

        {modal && tab === 'rewards' && (
          <div className="qm-rows">
            {main && <div className="qm-row big"><span>Награда за квест</span><b>{main}</b></div>}
            {bank > 0 && <div className="qm-row"><span>От банка</span><b>{bank.toLocaleString('ru-RU')} ₽</b></div>}
            {detail.bonusItem && <div className="qm-row"><span>Бонус</span><b>{detail.bonusItem.replace(' на 1 месяц', '')}</b></div>}
            {detail.rewardXp > 0 && <div className="qm-row"><span>Опыт</span><b>{detail.rewardXp} XP</b></div>}
            {tickets > 0 && <div className="qm-row"><span>Билеты колеса</span><b>+{tickets}</b></div>}
            {detail.egcPassBonusCoins > 0 && <div className="qm-row"><span>EGC Pass сверху</span><b>+{detail.egcPassBonusCoins.toLocaleString('ru-RU')} EXC</b></div>}
            {detail.autoVerifyTarget ? <div className="qm-row"><span>Прогресс</span><b>{detail.autoVerifyProgress ?? 0} / {detail.autoVerifyTarget}</b></div> : null}
            {steps.length > 0 && (
              <div className="qm-steps">
                <h2 className="qs-h">Шаги</h2>
                {steps.map((t, i) => (
                  <div key={i} className="qm-step"><i>{i + 1}</i><span><QuestText text={t} /></span></div>
                ))}
              </div>
            )}
            {detail.sponsored && <SponsorDescription part="rewards" text={description} mission={detail.missionQuest} instruction={instructionText} requirements={requirementsText} />}
            {detail.durationDays > 0 && <div className="qm-row"><span>Срок на выполнение</span><b>{detail.durationDays === 1 ? '24 ч' : `${detail.durationDays} дн`}</b></div>}
          </div>
        )}

        {isDetails && detail.sponsored && detail.partnerKey && <QuestBanner src={detail.partnerKey === 'tmobile' ? '/sponsored/tmobile.webp' : CREDIT_KEYS.has(detail.partnerKey) ? '/sponsored/credit.webp' : '/sponsored/debit.webp'} />}
        {isDetails && isUgc && detail.platform && UGC_BANNERS.has(detail.platform.toLowerCase()) && <QuestBanner src={`/ugc/${detail.platform.toLowerCase()}.jpg?v=2`} />}

        {isDetails && (auto ? (
          <p className="qs-text">
            {description ? <QuestText text={description} /> : simplifyAutoInstruction(instructionText)}
            {!/автоматически/i.test(description || instructionText) && ' Прогресс засчитывается сам.'}
          </p>
        ) : detail.sponsored ? (
          <SponsorDescription part={modal ? 'details' : 'all'} text={description} mission={detail.missionQuest} instruction={instructionText} requirements={requirementsText} />
        ) : description && <p className="qs-text"><QuestText text={description} /></p>)}

        {isDetails && !auto && !detail.missionQuest && instructionText && (
          <section>
            <h2 className="qs-h">Как выполнить</h2>
            <p className="qs-text"><QuestText text={instructionText} /></p>
          </section>
        )}

        {isDetails && isUgc && (
          <div className="qs-downloads">
            <a className="hm-btn hm-btn-ghost" href="/ugc/egc-banner-vertical.mp4" download="EGC-banner-vertical.mp4">Скачать баннер: вертикальный</a>
            <a className="hm-btn hm-btn-ghost" href="/ugc/egc-banner.mp4" download="EGC-banner-horizontal.mp4">Скачать баннер: горизонтальный</a>
            <p className="qs-text basis-full">Обычный: с 6-й секунды, все 10 сек, без обрезки и ускорения.</p>
            <a className="hm-btn hm-btn-ghost" href="/ugc/egc-banner-case.mp4" download="EGC-banner-case.mp4">Скачать баннер: «Кейс» с сундуком</a>
            <p className="qs-text basis-full">«Кейс»: весь ролик, на виду сверху или снизу. Длится 11 сек — ставь копии подряд. Фон в CapCut: «Оверлей» → «Удалить фон» → «Хромакей».</p>
          </div>
        )}

        {isDetails && !auto && !detail.missionQuest && requirementsText && (
          <section>
            <h2 className="qs-h">{detail.brawlAutoVerify || detail.externalAutoApprove ? 'Информация' : 'Требования'}</h2>
            <p className="qs-text"><QuestText text={requirementsText} /></p>
          </section>
        )}

        {isRewards && detail.rewardDiminished && <div className="qs-note">{weeklyLimitText(detail.weeklyLimit, detail.weeklyCompleted)}</div>}
        {isRewards && (detail.egcPassBonusCoins > 0 || detail.egcPassBonusXp > 0) && (
          <div className="qs-note pass">
            EGC Pass сверху к награде:{' '}
            {detail.egcPassBonusCoins > 0 && `+${detail.egcPassBonusCoins.toLocaleString('ru-RU')} EXC (+10%)`}
            {detail.egcPassBonusCoins > 0 && detail.egcPassBonusXp > 0 && ', '}
            {detail.egcPassBonusXp > 0 && `+${detail.egcPassBonusXp.toLocaleString('ru-RU')} XP (+5%)`}
          </div>
        )}
        {isRewards && detail.egcPassBoostExhausted && <div className="qs-note pass">EGC Pass: бонус +10% за этот месяц исчерпан, вернётся 1-го числа</div>}

        <QuestActions detail={detail} onChanged={reload} />

        {cancelable && cancelId && (
          <div className="qs-cancel">
            <button type="button" onClick={cancel}>Отменить квест</button>
            {cancelMsg && <span>{cancelMsg}</span>}
          </div>
        )}
    </div>
  );

  if (modal) return body;
  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
      <nav className="qs-crumbs" aria-label="Навигация">
        {detail.sponsored || detail.sponsorReward || detail.partnerKey ? <Link href="/cashout/limit">← Увеличить лимит</Link> : (
          <>
            <Link href="/quests">← Квесты</Link>
            {detail.gameName && <span> / <Link href={`/quests?game=${encodeURIComponent(detail.gameName)}`}>{detail.gameName}</Link></span>}
          </>
        )}
      </nav>
      {body}
    </div>
  );
}
