'use client';

import { useEffect, useState } from 'react';
import { api, ReferralFriend, ReferralInfo } from '@/lib/api';
import PageHead from '@/components/PageHead';
import { DataTable, RelDate } from '@/components/ProfileTabs';

/** Вкладка «Друзья»: ссылка-приглашение, прогресс и список приглашённых. */
export default function Friends() {
  const [info, setInfo] = useState<ReferralInfo | null>(null);
  const [friends, setFriends] = useState<ReferralFriend[] | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api.referral().then(setInfo).catch(() => {});
    api.referralFriends().then(setFriends).catch(() => setFriends([]));
  }, []);

  function copy() {
    if (!info) return;
    navigator.clipboard?.writeText(info.referralLink).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-6">
      <PageHead
        kicker="Друзья"
        title="Приглашай друзей"
        text="Друг заходит по твоей ссылке, выполняет квесты, а ты получаешь EXC с его заработка."
        chips={info && <>
          <span className="pg-chip"><b>{info.invitedFriends}</b> приглашено</span>
          <span className="pg-chip gold">Заработано с друзей: <b>{info.earnedExc.toLocaleString('ru-RU')} EXC</b></span>
        </>}
      />
      {info && (
        <div className="hm-panel space-y-3">
          <p className="text-sm" style={{ color: 'var(--muted)' }}>Твоя ссылка</p>
          <div className="flex gap-2 flex-wrap items-center">
            <code className="px-3 py-2 rounded-lg text-sm break-all" style={{ background: 'var(--bg3)', color: '#fff' }}>{info.referralLink}</code>
            <button onClick={copy} className="hm-btn hm-btn-main">{copied ? 'Скопировано' : 'Скопировать'}</button>
          </div>
          {info.nextFriendMilestone !== null && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs" style={{ color: 'var(--muted)' }}>
                <span>До следующей отметки</span><span>{info.invitedFriends} / {info.nextFriendMilestone}</span>
              </div>
              <div className="hm-xp"><i style={{ width: `${Math.max(2, info.friendProgressPercent)}%` }} /></div>
            </div>
          )}
        </div>
      )}
      <DataTable<ReferralFriend>
        cols={[
          { title: 'Друг', width: 'minmax(0,2.2fr)' },
          { title: 'Квестов выполнено', width: 'minmax(0,1.6fr)' },
          { title: 'Вступил', width: 'minmax(0,1.2fr)' },
        ]}
        rows={friends}
        empty="Ты пока никого не приглашал"
        render={f => [
          <p key="n" className="font-medium text-white">{f.nickname}</p>,
          <span key="q">{f.completedQuests}</span>,
          <RelDate key="d" value={f.joinedAt} />,
        ]}
      />
    </div>
  );
}
