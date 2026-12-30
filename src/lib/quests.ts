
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

/** Привязка игрового аккаунта прямо в квесте: какую форму показать по коду причины отказа. */
export interface GameLinkStep { text: string; url?: string; label?: string }
export interface GameLink { game: string; title: string; why: string; steps: GameLinkStep[]; field: string; placeholder: string; hintImage?: string }
const byTag = (game: string, name: string, hintImage?: string): GameLink => ({
  game, title: `Укажи тег ${name}`, field: 'Тег игрока', placeholder: '#ABC123', hintImage,
  why: 'По тегу мы читаем твою игровую статистику и сами засчитываем квест.',
  steps: [
    { text: `Открой ${name} и нажми на свой профиль.` },
    { text: 'Скопируй тег под ником: он начинается с #.' },
  ],
});
export const GAME_LINK: Record<string, GameLink> = {
  NEEDS_BRAWL_TAG: byTag('brawl', 'Brawl Stars', '/quests/brawl_tag_hint.webp'),
  NEEDS_CLASH_TAG: byTag('coc', 'Clash of Clans'),
  NEEDS_CLASH_ROYALE_TAG: byTag('cr', 'Clash Royale'),
  NEEDS_DOTA_LINK: {
    game: 'dota', title: 'Привяжи аккаунт Dota 2', field: 'Friend ID или ссылка на профиль Steam', placeholder: 'Например, 123456789',
    why: 'По нему мы читаем статистику матчей и сами засчитываем квест. Статистика должна быть открыта.',
    steps: [
      { text: 'В Dota 2 открой «Настройки», затем «Социальное» и включи «Expose Public Match Data».' },
      { text: 'Скопируй свой Friend ID из профиля в игре или ссылку на профиль Steam.' },
    ],
  },
  NEEDS_CS2_LINK: {
    game: 'cs2', title: 'Привяжи профиль Steam', field: 'Ссылка на твой профиль Steam', placeholder: 'https://steamcommunity.com/id/…',
    why: 'По профилю мы читаем статистику CS2 и сами засчитываем квест. Статистика должна быть открыта.',
    steps: [
      { text: 'В настройках приватности поставь «Мой профиль» и «Доступ к игровой информации»: «Открытый».', url: 'https://steamcommunity.com/my/edit/settings', label: 'Открыть настройки Steam' },
      { text: 'Открой свой профиль и скопируй ссылку из адресной строки.', url: 'https://steamcommunity.com/my/profile', label: 'Открыть мой профиль' },
    ],
  },
  NEEDS_PUBG_LINK: {
    game: 'pubg', title: 'Укажи ник в PUBG', field: 'Ник в PUBG (Steam)', placeholder: 'Ник точно как в игре',
    why: 'По нику мы читаем статистику матчей и сами засчитываем квест.',
    steps: [{ text: 'Открой PUBG и скопируй свой ник. Важны большие и маленькие буквы.' }],
  },
};

/** Ступени прогресса автоквестов: последний шаг начинается, когда осталось max(1, цель/10) (как QuestProgressNotifier в боте). */
export function lastStepAt(target: number): number {
  return target - Math.max(1, Math.floor(target / 10));
}

export function stepHint(progress: number, target: number): string {
  const left = target - progress;
  if (progress >= lastStepAt(target)) return `Последний шаг: осталось ${left}`;
  if (progress * 2 >= target) return `Половина пути пройдена: осталось ${left}`;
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
  return `Награда EXC снижена вдвое: за последние 7 дней ты уже выполнил ${already} такого типа (полная награда за первые ${limit}). Вернётся к полной, когда самые старые из них выйдут из 7-дневного окна.`;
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

const URL_RE = /https?:\/\/[^\s<>\"')]+|\b(?:[a-z0-9-]+\.)+(?:online|ru|com|net|org|io|me|club|app|site|link|su|gg|pro|xyz|top|co|tv|cc|ly|games|game|store|shop|world|fun|click|website|space|live|tech|info|biz|ink|one)\b(?:[\/?#][^\s<>\"')]*)?/gi;

/** Первая ссылка из текста (для кнопки «Перейти к выполнению»). */
export function firstUrl(text: string | null | undefined): string | null {
  const m = (text ?? '').match(URL_RE);
  if (!m) return null;
  const u = m[0].replace(/[.,;:!?]+$/, '');
  return /^https?:/i.test(u) ? u : `https://${u}`;
}

/** Текст без ссылок: у спонсорского квеста ссылка открывается только после того, как квест взят. */
export function stripUrls(text: string | null | undefined): string {
  return (text ?? '').replace(URL_RE, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Поиск по квестам: без регистра и «ё», все слова запроса должны найтись в названии, игре, платформе или описании. */
export function matchesQuery(q: { title?: string | null; gameName?: string | null; platform?: string | null; description?: string | null }, query: string): boolean {
  const norm = (t: string) => t.toLowerCase().replace(/ё/g, 'е');
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = norm(`${q.title ?? ''} ${q.gameName ?? ''} ${q.platform ?? ''} ${q.description ?? ''}`);
  return words.every(w => hay.includes(w));
}

/** Квест на увеличение лимита (банк, партнёрская игра или сервис): живёт в «Выводе», а не в «Моих квестах». */
export const isLimitQuest = (m: { sponsoredKind: boolean; bankRewardRub: number }) => m.sponsoredKind || m.bankRewardRub > 0;
