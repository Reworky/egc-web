'use client';

import { useEffect, useState } from 'react';
import { api, ReferralFriend, ReferralInfo } from '@/lib/api';
import { useAuth } from '@/lib/useAuth';
import { readMine, saveMine } from '@/lib/liveCache';
import './friends.css';

// Суммы и условия как в боте (раздел «Рефералы»): меняются там - поменять и здесь
const JOIN_YOU = 300;
const JOIN_FRIEND = 500;
const ACTIVE_YOU = 2500;
const ACTIVE_FRIEND = 3000;
const SHARE_PERCENT = 10;
const NEED_QUESTS = 3;
const PER_FRIEND = JOIN_YOU + ACTIVE_YOU;
const COUNTS = [1, 3, 5, 10];

const num = (n: number) => n.toLocaleString('ru-RU');

/** Раздел «Друзья»: сколько даёт один друг, ссылка, шаги и прогресс приглашённых. */
export default function Friends() {
  const { user } = useAuth();
  const [info, setInfo] = useState<ReferralInfo | null>(null);
  const [friends, setFriends] = useState<ReferralFriend[] | null>(null);
  const [copied, setCopied] = useState(false);
  const [count, setCount] = useState(5);
  // Курс 1 000 EXC = 10 ₽ действует при схеме «лимит вывода»; без неё рубли не показываем, чтобы не обещать лишнего
  const [fixedRate, setFixedRate] = useState(false);

  // Сначала показываем прошлые ответы, свежие запрашиваем сразу: не ждём проверки входа, токен уже есть
  useEffect(() => {
    if (!localStorage.getItem('egc_token')) return;
    const savedInfo = readMine<ReferralInfo>('referral');
    const savedFriends = readMine<ReferralFriend[]>('friends');
    /* eslint-disable react-hooks/set-state-in-effect */
    if (savedInfo) setInfo(savedInfo);
    if (savedFriends) setFriends(savedFriends);
    if (readMine<boolean>('fixedRate')) setFixedRate(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    api.referral().then(d => { setInfo(d); saveMine('referral', d); }).catch(() => {});
    api.referralFriends().then(d => { setFriends(d); saveMine('friends', d); }).catch(() => setFriends(f => f ?? []));
    api.wallet().then(w => { setFixedRate(!!w.cardLock); saveMine('fixedRate', !!w.cardLock); }).catch(() => {});
  }, [user?.telegramId]);

  function copy() {
    if (!info) return;
    navigator.clipboard?.writeText(info.referralLink).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  }

  const rub = (exc: number) => (fixedRate ? ` = ${num(Math.floor(exc / 100))} ₽` : '');
  const boost = info?.boostActive ? info.boostMultiplier ?? 1 : 1;

  return (
    <div className="fr">
      <section className="fr-hero">
        <h1>Позови друга в клуб</h1>
        <div className="fr-big">+{num(PER_FRIEND)} EXC</div>
        <p>за каждого активного друга{fixedRate && ` (${num(PER_FRIEND / 100)} ₽)`} и ещё {SHARE_PERCENT}% с его квестов. У друга эти проценты не отнимаются.</p>
        {boost > 1 && <div className="fr-boost">Сейчас буст: награда за вступление друга ×{boost}</div>}
        <div className="fr-actions">
          <a className="hm-btn hm-btn-main" href={info?.shareUrl} target="_blank" rel="noopener noreferrer" aria-disabled={!info}>Отправить другу в Telegram</a>
          <button type="button" className="hm-btn hm-btn-ghost" onClick={copy} disabled={!info}>{copied ? 'Ссылка скопирована' : 'Скопировать ссылку'}</button>
        </div>
        {info && <code className="fr-link">{info.referralLink}</code>}
      </section>

      <section className="fr-card">
        <h2>Что получаете вы оба</h2>
        <div className="fr-table">
          <div className="fr-row fr-th"><span>Когда</span><span>Тебе</span><span>Другу</span></div>
          <div className="fr-row"><span><b>Друг вступил</b>по твоей ссылке</span><span>+{num(JOIN_YOU * boost)}</span><span>+{num(JOIN_FRIEND * boost)}</span></div>
          <div className="fr-row"><span><b>Друг освоился</b>{NEED_QUESTS} квеста и {NEED_QUESTS} дня в клубе</span><span>+{num(ACTIVE_YOU)}</span><span>+{num(ACTIVE_FRIEND)}</span></div>
          <div className="fr-row"><span><b>Дальше</b>каждый его квест</span><span>+{SHARE_PERCENT}%</span><span>как обычно</span></div>
        </div>
        <p className="fr-note">Если у друга 14 дней нет квестов, проценты встают на паузу и включаются снова с его следующим квестом.</p>
      </section>

      <section className="fr-card">
        <h2>Сколько выйдет</h2>
        <div className="fr-counts" role="group" aria-label="Сколько друзей">
          {COUNTS.map(c => (
            <button key={c} type="button" className={count === c ? 'on' : ''} aria-pressed={count === c} onClick={() => setCount(c)}>{c}</button>
          ))}
          <span>{count === 1 ? 'друг' : count < 5 ? 'друга' : 'друзей'}</span>
        </div>
        <div className="fr-sum">{num(count * PER_FRIEND)} EXC<small>{rub(count * PER_FRIEND)}</small></div>
        <p className="fr-note">
          Бонусы за вступление и освоение. Сверху проценты: если каждый наберёт квестами по 10 000 EXC, это ещё {num(count * 1000)} EXC.
          {fixedRate && ' Курс обмена: 1 000 EXC = 10 ₽.'}
        </p>
      </section>

      <section className="fr-card">
        <div className="fr-head">
          <h2>Твои друзья</h2>
          {info && <span>Заработано с друзей: <b>{num(info.earnedExc)} EXC</b></span>}
        </div>
        {info && info.nextFriendMilestone !== null && (
          <div className="fr-goal">
            <div><span>Приглашено {info.invitedFriends}</span><span>следующий значок: {info.nextFriendMilestone}</span></div>
            <div className="hm-xp"><i style={{ width: `${Math.max(2, info.friendProgressPercent)}%` }} /></div>
          </div>
        )}
        {friends === null ? <p className="fr-note">Загрузка...</p> : friends.length === 0 ? (
          <p className="fr-empty">Пока никого. Отправь ссылку тому, с кем играешь.</p>
        ) : (
          <ul className="fr-list">
            {friends.map((f, i) => {
              const done = Math.min(NEED_QUESTS, f.completedQuests);
              return (
                <li key={`${f.nickname}-${i}`}>
                  <b>{f.nickname}</b>
                  <span className={done >= NEED_QUESTS ? 'ok' : ''}>{done >= NEED_QUESTS ? `Квестов: ${f.completedQuests}` : `${done} из ${NEED_QUESTS} квестов`}</span>
                  <div className="hm-xp"><i style={{ width: `${Math.max(3, Math.round((done * 100) / NEED_QUESTS))}%` }} /></div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
