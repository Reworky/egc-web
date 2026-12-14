'use client';

import { useEffect, type MouseEvent, type ReactNode } from 'react';

const BOT_URL = 'https://t.me/invitetogamebot';
const KEY = 'egc_ad_campaign';

declare global {
  interface Window { ym?: (id: number, action: string, goal?: string) => void }
}

/** Метка для бота из рекламной кампании: yd_<utm_campaign> (латиница, цифры, _ и -, до 40 знаков). Бот принимает любой код после src_ и записывает игроку источник. */
function campaignCode(): string | null {
  try {
    const q = new URLSearchParams(window.location.search);
    const raw = q.get('utm_campaign');
    if (raw) {
      const code = raw.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40);
      if (code) { sessionStorage.setItem(KEY, code); return code; }
    }
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** Кнопка в бота: по умолчанию с меткой места на сайте (src), а если человек пришёл с рекламы (utm_campaign), то с меткой кампании. Клик уходит целью tg_click в Метрику. */
export default function TgLink({ src, className, children }: { src: string; className?: string; children: ReactNode }) {
  // На входе запоминаем кампанию (если есть utm_campaign), чтобы метка пережила переходы по сайту
  useEffect(() => { campaignCode(); }, []);
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    const code = campaignCode();
    if (code) e.currentTarget.href = `${BOT_URL}?start=src_yd_${code}`;
    const id = Number(process.env.NEXT_PUBLIC_YM_ID || '115069063');
    if (id && typeof window.ym === 'function') window.ym(id, 'reachGoal', 'tg_click');
  };
  return (
    <a href={`${BOT_URL}?start=src_${src}`} target="_blank" rel="noopener noreferrer" className={className} onClick={onClick}>
      {children}
    </a>
  );
}
