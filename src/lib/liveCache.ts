// Живые ленты показываются сразу из прошлого ответа, свежий подменяет его следом (без паузы и прыжка страницы).
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function saveLive(key: string, data: unknown): void {
  try { localStorage.setItem(`egc_live_${key}`, JSON.stringify({ at: Date.now(), data })); } catch { /* приватный режим или переполнение */ }
}

/** Прошлый ответ и сколько минут ему: «5 мин назад» из кеша должно стать «8 мин назад», а не застыть. */
export function readLive<T>(key: string): { data: T; ageMin: number } | null {
  try {
    const raw = localStorage.getItem(`egc_live_${key}`);
    if (!raw) return null;
    const { at, data } = JSON.parse(raw) as { at: number; data: T };
    return Date.now() - at < MAX_AGE_MS ? { data, ageMin: Math.floor((Date.now() - at) / 60_000) } : null;
  } catch { return null; }
}

/** Личные данные игрока: ключ привязан к его входу, чужому аккаунту в том же браузере не покажутся. */
const mineKey = (key: string) => `${key}_${(localStorage.getItem('egc_token') ?? '').slice(-24)}`;
export const saveMine = (key: string, data: unknown): void => saveLive(mineKey(key), data);
export const readMine = <T,>(key: string): T | null => readLive<T>(mineKey(key))?.data ?? null;

export const older =<T extends { minutesAgo: number }>(items: T[], ageMin: number): T[] =>
  items.map(i => (i.minutesAgo < 0 ? i : { ...i, minutesAgo: i.minutesAgo + ageMin }));
