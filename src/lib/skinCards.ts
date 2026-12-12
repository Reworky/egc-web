/** Квесты банков, где награда клуба - скин. Данные как в мини-аппе: price - «выбери скин до N ₽», условия из PartnerMissions (менять вместе с ними). */
export interface SkinCard { bank: string; mark: string; price: number; wear: string; terms: string[] }

export const SKIN_CARDS: Record<string, SkinCard> = {
  otp: { bank: 'ОТП Банк', mark: 'ОТП', price: 400, wear: 'FT', terms: ['Карта бесплатная', '18+ · РФ', 'Покупка от 100 ₽'] },
  tblack: { bank: 'Т-Банк Black', mark: 'Т', price: 250, wear: 'MW', terms: ['18+ · РФ', 'Покупка от 500 ₽'] },
  vtb: { bank: 'ВТБ Киберкарта', mark: 'ВТБ', price: 500, wear: 'FN', terms: ['Карта бесплатная', '18+ · РФ', 'Траты от 1 000 ₽'] },
  alfa: { bank: 'Альфа-Банк', mark: 'А', price: 300, wear: 'FT', terms: ['Карта бесплатная', '18+ · РФ', 'Одна покупка'] },
  fora: { bank: 'Фора-Банк', mark: 'Ф', price: 400, wear: 'FT', terms: ['18+ · РФ', 'Покупка от 500 ₽'] },
  psb: { bank: 'ПСБ', mark: 'ПСБ', price: 500, wear: 'MW', terms: ['Карта бесплатная', '18+ · РФ', 'Покупка от 1 000 ₽'] },
  ubrr: { bank: 'УБРиР', mark: 'УБ', price: 500, wear: 'FT', terms: ['Карта бесплатная', 'РФ', 'Покупка от 1 000 ₽'] },
  sovcom: { bank: 'Совкомбанк', mark: 'СК', price: 1500, wear: 'FT', terms: ['20–75 лет · РФ', 'Выдача карты'] },
  otpcredit: { bank: 'ОТП кредитка', mark: 'ОТП', price: 1500, wear: 'FT', terms: ['21+ · РФ', 'Покупка от 1 000 ₽'] },
  vtbcredit: { bank: 'ВТБ кредитка', mark: 'ВТБ', price: 1200, wear: 'FT', terms: ['Доход от 5 000 ₽', 'Траты от 2 000 ₽'] },
  tbankcredit: { bank: 'Т-Банк кредитка', mark: 'Т', price: 1000, wear: 'FT', terms: ['18–70 лет · РФ', 'Операция по карте'] },
  mtsmoney: { bank: 'МТС Деньги', mark: 'МТС', price: 400, wear: 'FT', terms: ['Карта бесплатная', '18+ · РФ', 'Покупка от 500 ₽'] },
  renessans: { bank: 'Ренессанс Банк', mark: 'РБ', price: 400, wear: 'FT', terms: ['Карта бесплатная', '18+ · РФ', 'Покупки от 1 000 ₽'] },
  tbankblack: { bank: 'Т-Банк Black', mark: 'Т', price: 400, wear: 'FN', terms: ['Заявка из РФ', 'Первая операция по карте'] },
};

/** Название скина из подарка квеста: «скин AK-47 | X в Steam» -> «AK-47 | X (FT)». */
export const skinNameOf = (bonusItem: string, card: SkinCard) => `${bonusItem.replace(/^.*?скин /, '').replace(/ в Steam$/, '')} (${card.wear})`;
