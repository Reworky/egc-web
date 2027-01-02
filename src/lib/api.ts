import { cleanDeep } from './clean';

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';

/** Токен выдан сайту (claim src=web). Токены, выданные до 17.12.2026, рубли тратить не дают: такие стираем, игрок войдёт заново через бота. */
export function isWebToken(token: string): boolean {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)).src === 'web';
  } catch {
    return false;
  }
}

function authHeader(): HeadersInit {
  if (typeof window === 'undefined') return {};
  const token = localStorage.getItem('egc_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Ошибка API с кодом ответа: по нему отличаем «вход недействителен» (401) от временного сбоя сервера (502, сеть). */
export class ApiError extends Error {
  status: number;
  constructor(status: number) {
    super(`API error ${status}`);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** 401 на запросе игрока: токен просрочен или отозван. Стираем его и сообщаем сайту (useAuth покажет вход), а не оставляем «Загрузка...» навсегда. */
function fail(status: number, authorized: boolean): never {
  if (authorized && typeof window !== 'undefined') {
    if (status === 401) signOut();
    else if (status === 403) checkSession();
  }
  throw new ApiError(status);
}

function signOut() {
  try { localStorage.removeItem('egc_token'); } catch { /* приватный режим */ }
  window.dispatchEvent(new Event('egc:unauthorized'));
}

/** Бот отвечает на просроченный вход кодом 403, а не 401. Тот же код возможен и по другой причине, поэтому сначала переспрашиваем профиль. */
let checkingSession = false;
async function checkSession() {
  if (checkingSession) return;
  checkingSession = true;
  try {
    const res = await fetch(`${BASE}/api/profile`, { headers: authHeader() });
    if (res.status === 401 || res.status === 403) signOut();
  } catch { /* нет сети: вход не трогаем */ } finally { checkingSession = false; }
}

/** Последние ответы для игрока в памяти вкладки: при переходе между разделами страница рисуется сразу из них, а свежие данные догружаются следом. */
const lastGood = new Map<string, unknown>();
export const peekGet = <T,>(path: string): T | null => (lastGood.get(path) as T | undefined) ?? null;
if (typeof window !== 'undefined') window.addEventListener('egc:unauthorized', () => lastGood.clear());

async function get<T>(path: string, auth = false): Promise<T> {
  const isServer = typeof window === 'undefined';
  const res = await fetch(`${BASE}${path}`, {
    headers: auth ? authHeader() : {},
    ...(isServer ? { next: { revalidate: 60 } } : {}),
  });
  if (!res.ok) fail(res.status, auth);
  const data = cleanDeep(await res.json()) as T;
  if (auth && !isServer) lastGood.set(path, data);
  return data;
}

/** После входа тихо подгружаем данные главных разделов (квесты, мои, спонсоры, магазин, кошелёк): переход между разделами рисуется сразу из памяти. */
let warmed = false;
export function warmUp() {
  if (typeof window === 'undefined' || warmed) return;
  warmed = true;
  const run = () => {
    const calls: Array<() => Promise<unknown>> = [
      () => api.questsFor(), () => api.gamesFor(), () => api.myQuests(),
      () => api.sponsoredOverview(), () => api.sponsoredQuests(),
      () => api.shopItemsFor(), () => api.wallet(), () => api.farm(),
    ];
    // по одному, чтобы не занимать канал, пока человек смотрит текущую страницу
    calls.reduce((p, c) => p.then(() => c().catch(() => {})), Promise.resolve<unknown>(undefined));
  };
  const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  if (idle) idle(run, { timeout: 4000 }); else setTimeout(run, 1500);
}

/** Обложки 16:9 (1280×720), лежащие в самом сайте (public/games): ровно встают в карточки и не зависят от фото, загруженного в бота. */
const LOCAL_GAME_COVERS: Record<string, string> = {
  'Brawl Stars': '/games/brawl-stars.jpg',
  'Clash of Clans': '/games/clash-of-clans.jpg',
  'Clash Royale': '/games/clash-royale.jpg',
  'CS2': '/games/cs2.jpg',
  'PUBG Mobile': '/games/pubg-mobile.jpg',
  'PUBG PC': '/games/pubg-pc.jpg',
  'Пополнение Steam': '/games/steam.jpg',
};

/** Обложка игры (баннер): своя из public/games, если есть, иначе фото, загруженное админом через бота (бэкенд отдаёт без авторизации; 404, если у игры её нет). */
export const gamePhotoUrl = (name: string) =>
  LOCAL_GAME_COVERS[name] ?? `${BASE}/api/quests/games/${encodeURIComponent(name)}/photo`;

async function post<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...authHeader() },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  // 400 у покупки тоже несёт понятное сообщение в теле, поэтому тело читаем при любом статусе.
  const text = await res.text();
  try {
    return cleanDeep(JSON.parse(text) as T);
  } catch {
    fail(res.status, true);
  }
}

async function postForm<T>(path: string, form: FormData): Promise<T> {
  // Content-Type не ставим: браузер сам допишет boundary для multipart
  const res = await fetch(`${BASE}${path}`, { method: 'POST', headers: { ...authHeader() }, body: form });
  const text = await res.text();
  try {
    return cleanDeep(JSON.parse(text) as T);
  } catch {
    fail(res.status, true);
  }
}

export interface GameLinkResult { success: boolean; message?: string | null; name?: string | null; detail?: string | null; value?: string | null }

/** Последние открытые или «подсмотренные» квесты: страница квеста показывается сразу, свежие данные догружаются следом. */
const detailCache = new Map<string, QuestDetail>();
export const cachedQuestDetail = (id: number | string) => detailCache.get(String(id)) ?? null;
const prefetching = new Set<string>();
/** Загрузить квест заранее (наведение, касание): к клику данные уже на месте. */
export function prefetchQuestDetail(id: number | string) {
  const key = String(id);
  if (detailCache.has(key) || prefetching.has(key)) return;
  prefetching.add(key);
  api.questDetail(id).catch(() => {}).finally(() => prefetching.delete(key));
}

export const api = {
  stats: () => get<ClubStats>('/api/stats'),
  leaderboard: (type: 'overall' | 'weekly' = 'overall') =>
    get<LeaderboardResponse>(`/api/leaderboard?type=${type}`),
  quests: (params?: { game?: string; category?: string }) => {
    const q = new URLSearchParams();
    if (params?.game) q.set('game', params.game);
    if (params?.category) q.set('category', params.category);
    return get<Quest[]>(`/api/quests${q.size ? '?' + q : ''}`);
  },
  games: () => get<string[]>('/api/quests/games'),
  shopItems: () => get<RewardItem[]>('/api/shop/items'),
  shopItemsFor: () => get<RewardItem[]>('/api/shop/items', true),
  purchaseItem: (itemId: number, userData: string | null, sponsor = false) =>
    post<ActionResponse>(`/api/shop/items/${itemId}/purchase`, { userData, sponsor }),
  donateCatalog: () => get<DonateCatalog>('/api/donate/catalog', true),
  donateHybrid: (gameKey: string, packageKey: string) =>
    post<DonatePurchaseResult>('/api/donate/purchase', { gameKey, packageKey, method: 'HYBRID_RUB' }),
  cs2Cases: () => get<Cs2Case[]>('/api/shop/cs2-cases'),
  cs2Skins: () => get<Cs2Skins>('/api/shop/cs2-skins', true),
  profile: () => get<UserProfile>('/api/profile', true),
  submissions: () => get<Submission[]>('/api/profile/submissions', true),
  rewards: () => get<RewardRequest[]>('/api/profile/rewards', true),
  cancelReward: (id: number) => post<ActionResponse>(`/api/profile/rewards/${id}/cancel`),
  referral: () => get<ReferralInfo>('/api/profile/referrals', true),
  referralFriends: () => get<ReferralFriend[]>('/api/profile/referrals/list', true),
  avatarBlob: async (): Promise<Blob | null> => {
    const r = await fetch(`${BASE}/api/profile/avatar`, { headers: authHeader() });
    return r.ok ? r.blob() : null;
  },
  wallet: () => get<Wallet>('/api/wallet', true),
  farm: () => get<FarmWallet>('/api/wallet/farm', true),
  farmConvert: (currency: Currency, amount: number, quotedUnits: number) =>
    post<ActionResponse>('/api/wallet/farm/convert', { currency, amount, quotedUnits }),
  farmSwitch: (currency: Currency) => post<ActionResponse>('/api/wallet/farm/switch', { currency }),
  farmGram: (amount: string, walletAddress: string) => post<ActionResponse>('/api/wallet/farm/withdraw/gram', { amount, walletAddress }),
  farmStars: (itemId: number, username: string) => post<ActionResponse>('/api/wallet/farm/withdraw/stars', { itemId, username }),
  tonQuote: (amount: number, sponsor = false) => get<TonQuote>(`/api/wallet/ton-quote?amount=${amount}&sponsor=${sponsor}`, true),
  withdrawals: () => get<Withdrawal[]>('/api/wallet/withdrawals', true),
  starsItems: () => get<StarsItem[]>('/api/shop/withdraw/stars', true),
  convertExc: (amount: number) => post<ActionResponse>('/api/wallet/convert', { amount }),
  withdrawRub: (amount: number, requisites: string, sponsor = false) =>
    post<ActionResponse>('/api/wallet/withdraw/rub', { amount, requisites, sponsor }),
  withdrawTon: (amount: number, walletAddress: string, sponsor = false) =>
    post<ActionResponse>('/api/wallet/withdraw/ton', { amount, walletAddress, sponsor }),
  withdrawStars: (itemId: number, username: string, sponsor = false) =>
    post<ActionResponse>(`/api/shop/items/${itemId}/purchase`, { userData: username, sponsor }),
  // ── Квесты (те же эндпоинты, что у мини-аппа: правила и проверки на сервере общие)
  questsFor: (game?: string) => get<Quest[]>(`/api/quests${game ? `?game=${encodeURIComponent(game)}` : ''}`, true),
  gamesFor: () => get<string[]>('/api/quests/games', true),
  questDetail: (id: number | string) =>
    get<QuestDetail>(`/api/quests/${id}`, true).then(d => { detailCache.set(String(id), d); return d; }),
  gameLinkLookup: (game: string, value: string) => post<GameLinkResult>('/api/game-link/lookup', { game, value }),
  gameLinkConfirm: (game: string, value: string) => post<GameLinkResult>('/api/game-link/confirm', { game, value }),
  takeQuest: (id: number, partner?: number) => post<QuestActionResponse>(`/api/quests/${id}/take${partner ? `?partner=${partner}` : ''}`),
  questPartners: (id: number) => get<{ telegramId: number; nickname: string }[]>(`/api/quests/${id}/partners`, true),
  clubChannelPrompt: () => get<{ url: string; manualApproval?: boolean }>('/api/activation', true),
  clubChannelCheck: () => post<{ success: boolean; message: string }>('/api/activation/check', {}),
  questChannelCheck: (id: number) => post<QuestActionResponse>(`/api/quests/${id}/channel-check`),
  myQuests: () => get<MyQuest[]>('/api/quests/mine', true),
  cancelMyQuest: (submissionId: number) => post<QuestActionResponse>(`/api/quests/mine/${submissionId}/cancel`),
  recentQuests: () => get<RecentQuest[]>('/api/quests/recent-completed'),
  sponsoredOverview: () => get<SponsorOverview>('/api/quests/sponsored/overview', true),
  chooseCountry: (country: string) => post<{ success: boolean; message: string }>('/api/quests/geo', { country }),
  sponsoredQuests: () => get<Quest[]>('/api/quests/sponsored', true),
  questSlots: () => get<QuestSlots>('/api/quests/slots', true),
  questBoost: () => get<QuestBoost>('/api/quests/boost', true),
  submitQuestReport: (id: number, r: { photo?: File | null; externalLink?: string; comment?: string }) => {
    const form = new FormData();
    if (r.photo) form.append('photo', r.photo);
    if (r.externalLink?.trim()) form.append('externalLink', r.externalLink.trim());
    if (r.comment?.trim()) form.append('comment', r.comment.trim());
    return postForm<QuestActionResponse>(`/api/quests/${id}/report`, form);
  },
  wheelStatus: () => get<WheelStatus>('/api/wheel', true),
  wheelSpin: async (): Promise<SpinResponse> => {
    const r = await fetch(`${BASE}/api/wheel/spin`, {
      method: 'POST',
      headers: { ...authHeader() },
    });
    if (!r.ok) fail(r.status, true);
    return cleanDeep(await r.json());
  },
  /** Вход через бота без кодов подтверждения: одноразовый код → ссылка в бота → опрос, пока человек не подтвердит вход там. */
  webLoginStart: () => post<{ code: string }>('/api/auth/web-login/start'),
  webLoginPoll: (code: string) => get<{ status: 'pending' | 'ok' | 'expired'; token?: string; registered?: boolean }>(`/api/auth/web-login/${encodeURIComponent(code)}`),
  authTelegram: async (data: Record<string, unknown>): Promise<{ token: string; registered: boolean }> => {
    const r = await fetch(`${BASE}/api/auth/telegram`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const text = await r.text();
    try {
      return JSON.parse(text);
    } catch {
      // Раньше игроку показывался сырой HTML nginx («502 Bad Gateway»): это ответ не сервиса, а прокси, значит бот перезапускается
      throw new ApiError(r.status);
    }
  },
};

export interface ClubStats {
  /** Магазин закрыт (схема «фарм + карта»); со старым сервером поля нет. */
  shopClosed?: boolean;
  totalPlayers: number;
  totalQuestsCompleted: number;
  totalExcIssued: number;
  topGame: string;
  healthRatioPercent: number;
  payoutPoolRub: number;
  // «Сколько зарабатывают в клубе»: нет поля (старый сервер) или 0 - карточку не показываем
  earnRegularMedianExc?: number;
  earnRegularTopExc?: number;
  sponsorPrizeRub?: number;
}

export interface LeaderboardEntry {
  rank: number;
  telegramId: number;
  nickname: string;
  levelName: string;
  profileTitle: string | null;
  xp: number;
  completedQuests: number;
  leagueName?: string | null;
  leagueExcPrize?: number;
}

export interface LeaderboardResponse {
  entries: LeaderboardEntry[];
  me: LeaderboardEntry | null;
}

export interface Quest {
  id: number;
  title: string;
  description: string;
  gameName: string;
  category: string;
  platform: string;
  durationDays: number;
  rewardXp: number;
  rewardCoins: number;
  councilOnly: boolean;
  // поля, которые бэкенд тоже отдаёт в /api/quests (нужны главной странице)
  sponsored?: boolean;
  highlightNew?: boolean;
  ticketReward?: number;
  brawlAutoVerify?: boolean;
  campaignClosed?: boolean;
  externalAutoApprove?: boolean;
  /** Награда идёт на спонсорский баланс EXCASH (банковская миссия или партнёрский квест). */
  sponsorReward?: boolean;
  ugcExcash?: boolean;
  /** Недельный лимит исчерпан: награда EXC вдвое меньше номинала. */
  rewardDiminished?: boolean;
  weeklyLimit?: number;
  bankRewardRub?: number;
  bonusItem?: string | null;
  partnerKey?: string | null;
  channelCheck?: boolean;
  seatsLeft?: number | null;
  seatsTotal?: number | null;
  /** null - игрок квест ещё не брал. */
  submissionStatus?: string | null;
  /** Раздел спонсорского квеста: debit, games, credit, mobile, gigs. */
  sponsorCategory?: string | null;
  /** Подпись награды у игровых партнёров («до 54 ₽»). */
  gameOfferReward?: string | null;
  /** Прибавка к лимиту вывода («+36 ₽»); со старым сервером поля нет. */
  limitReward?: string | null;
}

export interface Cs2Case {
  key: string;
  name: string;
  priceExc: number;
  withKey: boolean;
  skins: string[];
  itemId: number | null;
}

export interface Cs2Skin { key: string; name: string; wear: string; type: string; priceExc: number; itemId: number | null }
export interface Cs2Skins { types: Record<string, string>; skins: Cs2Skin[]; lastTradeUrl: string | null }

export interface RewardItem {
  id: number;
  title: string;
  description: string;
  category: string;
  priceCoins: number;
  effectivePrice: number;
  locked?: boolean;
  /** Цена в рублях (единицы 100 = 1 ₽); 0 или нет - платить рублями нельзя. */
  sponsorPrice?: number;
  /** Товар магазина в рублях (17.12.2026): основная цена - sponsorPrice, оплата только с рублёвого баланса. */
  rubleShop?: boolean;
  /** Что игрок должен указать для выдачи («Тег игрока», «Логин Steam»). */
  userDataPrompt?: string | null;
  statusNote?: string | null;
}

export interface UserProfile {
  /** Рублёвый баланс и заработок рублями (единицы 100 = 1 ₽); у старой версии бота полей нет. */
  sponsorBalanceEnabled?: boolean;
  sponsorCoins?: number;
  totalEarnedSponsor?: number;
  earnedLast30DaysSponsor?: number;
  telegramId: number;
  nickname: string;
  country: string;
  platformsCsv: string;
  interestsCsv: string;
  profileTitle: string | null;
  xp: number;
  coins: number;
  level: number;
  levelName: string;
  completedQuests: number;
  streakDays: number;
  monthlyWithdrawalLimit: number;
  remainingWithdrawalLimit: number;
  hasAvatar?: boolean;
  avatarFrameColor?: string | null;
  invitedFriends?: number;
  /** ISO yyyy-MM-dd; null у старых записей и пока бэкенд не обновлён. */
  joinedAt?: string | null;
  totalEarnedExc?: number;
  earnedLast30DaysExc?: number;
}

export interface ReferralInfo {
  referralLink: string;
  shareUrl: string;
  invitedFriends: number;
  earnedExc: number;
  nextMilestone: number;
  progressPercent: number;
  nextFriendMilestone: number | null;
  friendProgressPercent: number;
  boostActive?: boolean;
  boostMultiplier?: number | null;
}

export interface ReferralFriend {
  nickname: string;
  joinedAt: string | null;
  completedQuests: number;
}

export interface Submission {
  /** Какая часть rewardCoins - рубли (единицы 100 = 1 ₽). */
  rubUnits?: number;
  id: number;
  questTitle: string;
  gameName: string;
  category: string;
  status: string;
  rewardXp: number;
  rewardCoins: number;
  moderatorComment: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WheelStatus {
  tickets: number;
  spinsToday: number;
  maxSpinsPerDay: number;
}

export interface SpinResponse {
  success: boolean;
  message: string;
  type: string | null;
  excAmount: number;
  label: string | null;
  newTickets: number;
  spinsToday: number;
}

export interface RewardRequest {
  /** Оплачено рублями: priceCoins тогда в единицах 100 = 1 ₽. */
  fromSponsor?: boolean;
  id: number;
  rewardTitle: string;
  category: string;
  priceCoins: number;
  status: string;
  adminComment: string | null;
  createdAt: string;
}

export interface Wallet {
  coins: number;
  /** Рублёвый баланс в единицах: 100 = 1 ₽. */
  sponsorCoins?: number;
  sponsorBalanceEnabled?: boolean;
  /** true - вывод EXC заменён обменом на рубли (сервер от 13.12.2026); со старым сервером поля нет. */
  excConvert?: boolean;
  /** true - схема «фарм + карта»: вывод только в боте и мини-аппе (сервер от 20.12.2026). */
  cardLock?: boolean;
  withdrawBudgetRub?: number;
  cards?: { key: string; label: string; status: string; rub: number; since: string }[];
  /** Курс вывода игрока (с уровнями); null/нет - курс = healthRatioPercent. */
  withdrawalRatioPercent?: number | null;
  partnerCompare?: boolean;
  /** Версия серверного API рублёвого баланса: без неё флаг sponsor будет проигнорирован и спишутся EXC. */
  sponsorApi?: number;
  /** Рубли, которые ждут подтверждения банка (в рублях * 100). */
  sponsorPendingExcash?: number;
  withdrawalCodesNeed?: number;
  withdrawalCodesHave?: number;
  healthRatioPercent: number;
  monthlyWithdrawalLimit: number;
  remainingWithdrawalLimit: number;
  phoneConfirmed: boolean;
  /** Сколько квестов и дней осталось до открытия вывода; 0/0 - условия выполнены. */
  withdrawalQuestsLeft: number;
  withdrawalDaysLeft: number;
  withdrawalHoursLeft: number;
}

export type Currency = 'rub' | 'gram' | 'stars';
/** Вывод по схеме «лимит вывода» (/api/wallet/farm). Рубли - в единицах 100 = 1 ₽, GRAM - 10 000 = 1. */
export interface FarmWallet {
  enabled: boolean;
  exc: number;
  rubUnits: number;
  gramUnits: number;
  stars: number;
  held: Currency[];
  budgetUnits: number;
  gramRate: number | null;
  switchWaitDays: number;
  minExc: number;
  excPerStar: number;
  minWithdrawUnits: number;
  canRubUnits: number;
  canGramUnits: number;
  canStars: number;
  /** Почему вывод закрыт (возраст аккаунта, заморозка); null - открыт. */
  block: string | null;
  starsPackages: { id: number; stars: number }[];
  switchPreview: Partial<Record<Currency, number>>;
}

export interface TonQuote {
  rubles: number;
  tonAmount: string;
  tonRate: string;
  usingFallback: boolean;
}

/** Пакет доната со скидкой за рубли (17.12.2026): остаток оплачивается звёздами в Telegram, рубли списываются после оплаты. */
export interface DonatePackage {
  key: string;
  label: string;
  pass: boolean;
  starsPrice: number;
  /** Звёзды при скидке за рубли; 0 - скидки нет. */
  excStars: number;
  /** Рублёвая часть скидки (единицы 100 = 1 ₽); 0 - скидки нет. */
  sponsorPart: number;
  /** id позиции магазина для покупки пакета целиком за рубли. */
  excItemId: number;
}
export interface DonateGame { gameKey: string; name: string; tagLinked: boolean; tag?: string | null; packages: DonatePackage[] }
export interface DonateCatalog { games: DonateGame[]; sponsorCoins?: number }
export interface DonatePurchaseResult { success: boolean; message?: string | null; invoiceUrl?: string | null }

export interface ActionResponse {
  success: boolean;
  message: string;
}

export interface Withdrawal {
  id: number;
  displayId: number;
  amountExc: number;
  /** Заявка с рублёвого баланса: amountExc тогда в единицах 100 = 1 ₽. */
  fromSponsor?: boolean;
  status: string;
  adminComment: string | null;
  createdAt: string | null;
  method: string;
  details: string | null;
}

export interface StarsItem {
  id: number;
  title: string;
  effectivePrice: number;
  /** Цена с рублёвого баланса (единицы 100 = 1 ₽); 0 - оплата рублями недоступна. */
  sponsorPrice?: number;
  locked?: boolean;
}

export interface QuestActionResponse {
  success: boolean;
  /** OK или код причины отказа: SLOTS_FULL, NEEDS_BRAWL_TAG, NEEDS_CHANNEL_SUBSCRIPTION и т.д. */
  status: string;
  minutesLeft?: number;
  message: string;
}

export interface QuestDetail {
  /** Шаги карточки со значками и строки «кому доступно» - те же, что в боте (игровые партнёры и банковские карты). */
  cardSteps?: string[] | null;
  cardAbout?: string[] | null;
  /** «Как выполнить»: описание к каждому шагу. Есть только у игр с подробной карточкой. */
  cardHowTo?: string[] | null;
  limitReward?: string | null;
  id: number;
  title: string;
  description: string | null;
  instruction: string | null;
  requirements: string | null;
  gameName: string;
  category: string | null;
  platform: string | null;
  durationDays: number;
  rewardXp: number;
  rewardCoins: number;
  sponsorReward: boolean;
  rewardDiminished: boolean;
  weeklyLimit: number;
  weeklyCompleted: number;
  egcPassBonusCoins: number;
  egcPassBonusXp: number;
  egcPassBoostExhausted: boolean;
  ticketReward: number;
  councilOnly: boolean;
  repeatableNoCooldownEligible: boolean;
  externalAutoApprove: boolean;
  oneTimePerAccount: boolean;
  brawlAutoVerify: boolean;
  autoVerifyProgress: number | null;
  autoVerifyTarget: number | null;
  submissionStatus: string | null;
  /** Номер заявки для «Отменить»; старый сервер его не присылает. */
  submissionId?: number | null;
  moderatorComment: string | null;
  expiresAt: string | null;
  sponsored: boolean;
  bankRewardRub: number;
  bonusItem: string | null;
  partnerKey: string | null;
  missionQuest: boolean;
  partnerManagerFlow: boolean;
  partnerApplyUrl: string | null;
  partnerApplyHint: string | null;
  partnerManagerUrl: string | null;
  channelCheck: boolean;
  seatsLeft: number | null;
  seatsTotal: number | null;
  campaignClosed: boolean;
  channelUrl: string | null;
}

export interface MyQuest {
  submissionId: number;
  questId: number;
  title: string;
  gameName: string;
  category: string | null;
  externalAutoApprove: boolean;
  sponsoredKind: boolean;
  bankRewardRub: number;
  brawlAutoVerify: boolean;
  autoVerifyProgress: number | null;
  autoVerifyTarget: number | null;
  status: string;
  updatedAt: string | null;
  expiresAt: string | null;
  moderatorComment: string | null;
  rewardXp: number;
  rewardCoins: number;
  sponsorReward: boolean;
  ugcExcash?: boolean;
}

export interface QuestSlots {
  used: number;
  max: number;
  fromPass: boolean;
  permanent: boolean;
  extraUntil: string | null;
}

export interface QuestBoost {
  active: boolean;
  multiplier: number | null;
  percent: number | null;
  maxQuests: number | null;
  endsAt: string | null;
}

export interface SponsorCategory {
  key: string;
  label: string;
  title: string;
  count: number;
  prizeRub: number;
  premium: boolean;
  /** Сколько квестов раздела игрок уже выполнил (есть не у всех версий бэкенда). */
  done?: number | null;
}

export interface SponsorPick {
  key: string;
  title: string;
  description: string;
  buttonLabel: string;
  url: string;
  adLabel: string | null;
}

export interface RecentQuest {
  game: string;
  title: string;
  coins: number;
  minutesAgo: number;
  name: string;
}

export interface SponsorOverview {
  needsCountry?: boolean;
  prizeRub: number;
  categories: SponsorCategory[];
  picks: SponsorPick[];
}
