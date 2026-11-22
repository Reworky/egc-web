import { BOT_URL } from '@/lib/contacts';

export const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'В процессе',
  PENDING: 'На проверке',
  APPROVED: 'Выполнен',
  REJECTED: 'Отклонён',
  NEEDS_INFO: 'Нужны уточнения',
};

export const STATUS_COLORS: Record<string, string> = {
  DRAFT: '#66bb6a',
  PENDING: '#ffa726',
  APPROVED: '#66bb6a',
  REJECTED: '#ef5350',
  NEEDS_INFO: '#ef5350',
};

export const CATEGORY_ORDER = ['Лёгкие', 'Средние', 'Сложные'];
export const CATEGORY_COLORS: Record<string, string> = { 'Лёгкие': '#66bb6a', 'Средние': '#ffa726', 'Сложные': '#ef5350' };
export const CATEGORY_TICKETS: Record<string, number> = { 'Лёгкие': 1, 'Средние': 2, 'Сложные': 3 };

/** Заявку можно отменить, пока она не выполнена (как в боте и мини-аппе). */
export const CANCELABLE_STATUSES = ['DRAFT', 'PENDING', 'NEEDS_INFO', 'REJECTED'];

/** Шаги, которые нельзя пройти на сайте: игрок уходит в бота по ссылке с параметром (так же сделано в мини-аппе). */
export const BOT_STEP_LINKS: Record<string, { startParam: string; label: string }> = {
  NEEDS_BRAWL_TAG: { startParam: 'brawltag', label: '🏷️ Открыть бота и привязать тег' },
  NEEDS_CLASH_TAG: { startParam: 'clashtag', label: '🏷️ Открыть бота и привязать тег' },
  NEEDS_CLASH_ROYALE_TAG: { startParam: 'crtag', label: '🏷️ Открыть бота и привязать тег' },
  NEEDS_DOTA_LINK: { startParam: 'dotalink', label: '🏷️ Открыть бота и привязать тег' },
  NEEDS_CS2_LINK: { startParam: 'cs2link', label: '🏷️ Открыть бота и привязать тег' },
  NEEDS_PUBG_LINK: { startParam: 'pubglink', label: '🏷️ Открыть бота и привязать тег' },
  NEEDS_CHANNEL_SUBSCRIPTION: { startParam: 'subscribe', label: '📢 Открыть бота и подписаться' },
};

export const botStartUrl = (startParam: string) => `${BOT_URL}?start=${startParam}`;

/** Ступени прогресса автоквестов: последний шаг начинается, когда осталось max(1, цель/10) (как QuestProgressNotifier в боте). */
export function lastStepAt(target: number): number {
  return target - Math.max(1, Math.floor(target / 10));
}

export function stepHint(progress: number, target: number): string {
  const left = target - progress;
  if (progress >= lastStepAt(target)) return `🔥 Последний шаг: осталось ${left}`;
  if (progress * 2 >= target) return `✅ Половина пути пройдена: осталось ${left}`;
  return `Осталось ${left}`;
}

export function pluralQuests(n: number): string {
  if (n % 100 >= 11 && n % 100 <= 14) return 'квестов';
  const last = n % 10;
  if (last === 1) return 'квест';
  if (last >= 2 && last <= 4) return 'квеста';
  return 'квестов';
}

/** Правило недельного лимита: почему награда EXC на карточке вдвое меньше номинала. */
export function weeklyLimitText(limit: number, done?: number): string {
  const already = done != null ? `${done} ${pluralQuests(done)}` : `${limit}+ ${pluralQuests(limit)}`;
  return `⚠️ Награда EXC снижена вдвое: за последние 7 дней ты уже выполнил ${already} такого типа (полная награда за первые ${limit}). Вернётся к полной, когда самые старые из них выйдут из 7-дневного окна.`;
}

/** Убирает из инструкции квеста с автопроверкой фразы про автоматический учёт: вместо них одна общая строка. */
export function simplifyAutoInstruction(text: string | null | undefined): string {
  if (!text) return '';
  return (text.trim().match(/[^.!?]+[.!?]*\s*/g) || [])
    .map(x => x.trim())
    .filter(Boolean)
    .filter(sentence => {
      const low = sentence.toLowerCase();
      const autoPhrase = (low.includes('автоматическ') && (low.includes('прогресс') || low.includes('проверя')))
        || low.includes('ничего сообщать') || low.includes('ничего отправлять') || low.includes('отчёт отправлять не нужно');
      return !autoPhrase;
    })
    .join(' ');
}

/** ISO-время сервера (yyyy-MM-ddTHH:mm...) -> «дд.мм чч:мм». */
export function formatQuestTime(iso?: string | null): string {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  return m ? `${m[3]}.${m[2]} ${m[4]}:${m[5]}` : '';
}
