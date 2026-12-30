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

export const older = <T extends { minutesAgo: number }>(items: T[], ageMin: number): T[] =>
  items.map(i => (i.minutesAgo < 0 ? i : { ...i, minutesAgo: i.minutesAgo + ageMin }));
