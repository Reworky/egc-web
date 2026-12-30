/** Эмодзи и значки-пиктограммы: на сайте их нет по задумке оформления. Стрелки ← → и типографские знаки (₽, ©, ×, —) остаются. */
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FA}\u{2934}\u{2935}\u{FE0F}\u{20E3}\u{200D}]/gu;

/** Убирает эмодзи из строки и подчищает пробелы, которые после них остались. Цифра в «1️⃣» сохраняется. */
export function stripEmoji(text: string): string {
  if (!text) return text;
  return text
    .split('\n')
    .map(line => line.replace(EMOJI, '').replace(/[ \t]{2,}/g, ' ').replace(/^[ \t]+|[ \t]+$/g, ''))
    .join('\n');
}

/** Поля, где живёт чужой текст (ники игроков): их не трогаем, это не оформление сайта. */
// cardSteps: значок в начале строки - это состояние шага, карточка квеста рисует его сама (без эмодзи на экране)
const KEEP_KEYS = new Set(['nickname', 'name', 'cardSteps']);

/** Чистит все строки ответа сервера (описания квестов, сообщения, ленты, отзывы) от эмодзи. Один вызов в слое запросов вместо правок в каждом компоненте. */
export function cleanDeep<T>(value: T, key?: string): T {
  if (typeof value === 'string') {
    return (key && KEEP_KEYS.has(key) ? value : stripEmoji(value)) as T;
  }
  if (Array.isArray(value)) return value.map(v => cleanDeep(v, key)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = cleanDeep(v, k);
    return out as T;
  }
  return value;
}
