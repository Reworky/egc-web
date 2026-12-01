/** Единицы рублёвого баланса (100 = 1 ₽) в текст. */
export const money = (units: number) => `${(units / 100).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽`;
