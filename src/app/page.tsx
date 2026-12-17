import Link from 'next/link';
import { api, Quest, RewardItem, Cs2Case } from '@/lib/api';
import { CHANNEL_URL } from '@/lib/contacts';
import LeaderboardTabs from '@/components/LeaderboardTabs';
import HomeSwitch from '@/components/HomeSwitch';
import GameBanner from '@/components/GameBanner';
import ShopShowcase from '@/components/ShopShowcase';
import TrustStats from '@/components/TrustStats';
import HeroArt from '@/components/HeroArt';
import TgLink from '@/components/TgLink';

export const revalidate = 60;

// Метки источника трафика: бот (handleStart) считает клики и регистрации по src_<код>, коды заводятся в «Трафик»
const FAQ = [
  { q: 'Это правда бесплатно?', a: 'Да. Вступить и играть в клубе бесплатно, регистрация проходит через Telegram. За регистрацию бот сразу начисляет 200 EXC стартового капитала.' },
  { q: 'Что такое EXC?', a: 'Внутренняя валюта клуба. EXC начисляются за выполненные квесты сразу после засчёта. Обмен и траты EXC в магазине открываются после квестов от партнёров, условия описаны в правилах клуба.' },
  { q: 'Нужен ли пароль от игрового аккаунта?', a: 'Нет. Достаточно игрового тега или скриншота. Никому не передавай вход в аккаунт: ни клубу, ни «помощникам».' },
  { q: 'Безопасны ли мои данные?', a: 'Мы работаем только с твоим Telegram-аккаунтом и игровым тегом. Пароли, коды подтверждения и вход в игровой аккаунт нам не нужны, и мы их никогда не просим.' },
  { q: 'Есть ли реферальная программа?', a: 'Да. Приглашай друзей по своей ссылке из раздела «Рефералы» в боте. Когда друг выполнит 3 квеста и проведёт 3 дня в клубе, ты получишь 2 500 EXC, а друг 3 000 EXC. Дальше ты получаешь 10% от EXC с его квестов, пока он активен (12% с EGC Pass).' },
  { q: 'Что такое мини-апп?', a: 'Это клуб внутри Telegram: квесты и отчёты, профиль и рейтинг, магазин и рефералы в одном окне. Открывается кнопкой в боте после регистрации.' },
  { q: 'Как связаться с поддержкой?', a: 'Напиши в раздел поддержки в боте: ответим там же. Если вопрос про сотрудничество, смотри страницу «Сотрудничество».' },
  { q: 'Квест не засчитался, что делать?', a: 'Подожди немного: автоматическая проверка идёт с небольшой задержкой, обычно несколько минут, а отчёты по скриншотам модератор смотрит до 24 часов. Если баланс не обновился дольше, напиши в поддержку в боте («Помощь» → «Поддержка») и укажи название квеста и время отправки.' },
  { q: 'Почему аккаунт могут заблокировать?', a: 'Чаще всего за мультиаккаунты: один человек — один аккаунт в клубе, один игровой аккаунт — одна привязка. Такие аккаунты блокируются, а EXC на них конфискуются. Если считаешь, что блокировка ошибочна, напиши в поддержку в боте.' },
  { q: 'Как проверяются квесты?', a: 'Часть квестов проверяется автоматически по игровому тегу, остальные подтверждаются скриншотом, который смотрит модератор.' },
];

const STEPS = ['Берёшь квест', 'Выполняешь в игре', 'Получаешь EXC', 'Тратишь в магазине клуба или обмениваешь'];

type GameShowcase = { name: string };

/** Витрина игр для гостя: по каждой игре число квестов, вилка наград и пример. Спонсорские, партнёрские, закрытые, «только для совета» и UGC не берём. */
function showcaseGames(quests: Quest[], games: string[]): GameShowcase[] {
  const byGame = new Map<string, Quest[]>();
  for (const q of quests) {
    if (q.councilOnly || q.sponsored || q.externalAutoApprove || q.campaignClosed || !q.gameName || q.gameName.toUpperCase() === 'UGC') continue;
    byGame.set(q.gameName, [...(byGame.get(q.gameName) ?? []), q]);
  }
  return games
    .filter(g => byGame.has(g))
    .map(g => ({ name: g }));
}

export default async function Home() {
  const [stats, leaderboard, quests, games, shopItems, cs2Cases] = await Promise.all([
    api.stats().catch(() => null),
    api.leaderboard('overall').catch(() => ({ entries: [], me: null })),
    api.quests().catch(() => [] as Quest[]),
    api.games().catch(() => [] as string[]),
    api.shopItems().catch(() => [] as RewardItem[]),
    api.cs2Cases().catch(() => [] as Cs2Case[]),
  ]);
  const showcase = showcaseGames(quests, games);

  const guest = (
    <div className="home-guest max-w-6xl mx-auto px-4 py-10">

      {/* ── Первый экран ── */}
      <section className="hm-hero">
        <div className="hm-hero-glow" />
        <div className="hm-hero-grid relative">
          <div className="space-y-5">
            <span className="hm-eyebrow"><i />Experience Gaming Club · квесты, рейтинг, награды</span>
            <h1 className="font-gaming">
              Играй в <em>свои игры</em>.<br />Мы <em>наградим</em> тебя за это.
            </h1>
            <p className="text-lg sm:text-xl max-w-xl mx-auto" style={{ color: 'var(--muted)' }}>
              Выполняй квесты и получай <strong className="gradient-text-gold">EXC</strong> — внутреннюю валюту клуба. Трать её в магазине наград. Бесплатно
            </p>
            <div className="hm-cta-row">
              <TgLink src="site_hero" className="hm-btn hm-btn-main">Открыть в Telegram</TgLink>
              <Link href="/profile" className="hm-btn hm-btn-ghost">Войти на сайт</Link>
            </div>
          </div>
          <HeroArt />
        </div>
      </section>

      {/* ── Три цифры доверия ── */}
      {stats && <TrustStats players={stats.totalPlayers} games={showcase.length} quests={quests.length} shop={shopItems.length + cs2Cases.length} />}


      {/* ── Как это работает ── */}
      <section className="hm-section reveal">
        <div className="hm-head">
          <div>
            <div className="hm-kicker">Четыре шага</div>
            <h2 className="section-title">Как это работает</h2>
          </div>
        </div>
        <div className="hm-steps four">
          {STEPS.map((title, i) => (
            <div key={title} className="hm-step how-step">
              <span className="hm-step-num">0{i + 1}</span>
              <h3>{title}</h3>
            </div>
          ))}
        </div>
      </section>


      {/* ── Игры и квесты ── */}
      {showcase.length > 0 && (
        <section className="hm-section reveal">
          <div className="hm-head">
            <div>
              <div className="hm-kicker">Во что играем</div>
              <h2 className="section-title">Игры и квесты</h2>
            </div>
          </div>
          <div className="gm-grid">
            {showcase.map(g => (
              <div key={g.name} className="gm-card">
                <GameBanner name={g.name} />
                <div className="gm-info">
                  <b>{g.name}</b>
                </div>
              </div>
            ))}
            <div className="gm-card">
              <Link href="/quests?tab=sponsored" className="gm-banner gm-more">
                <b>30+</b>
                <span>игр</span>
              </Link>
              <div className="gm-info">
                <b>и более 30 других игр</b>
              </div>
            </div>
          </div>
          <div className="hm-section-cta">
            <Link href="/quests" className="hm-btn hm-btn-ghost">Смотреть все квесты</Link>
          </div>
        </section>
      )}


      {/* ── Магазин и награды ── */}
      {(shopItems.length > 0 || cs2Cases.length > 0) && (
        <section className="hm-section reveal">
          <div className="hm-head">
            <div>
              <div className="hm-kicker">Трать внутри клуба</div>
              <h2 className="section-title">Магазин и награды</h2>
            </div>
          </div>
          <ShopShowcase items={shopItems} cases={cs2Cases} />
        </section>
      )}


      {/* ── Сообщество ── */}
      <section className="hm-section reveal">
        <div className="hm-partner hm-community">
          <div>
            <h2 className="section-title">Мы в Telegram</h2>
            <p>Новости и анонсы квестов в канале клуба.</p>
          </div>
          <div className="hm-partner-btns">
            <a href={CHANNEL_URL} target="_blank" rel="noopener noreferrer" className="hm-btn hm-btn-main">Канал клуба</a>
          </div>
        </div>
      </section>


      {/* ── Партнёрам ── */}
      <section className="hm-section reveal">
        <div className="hm-partner">
          <div>
            <div className="hm-kicker">Для игровых студий</div>
            <h2 className="section-title">Живые игроки и проверенный результат</h2>
            <p>Размещаем квесты на установку и достижение уровней в вашей игре. Каждое выполнение проверяется, а цифры проверки открыты: смотрите сами.</p>
          </div>
          <div className="hm-partner-btns">
            <Link href="/partners" className="hm-btn hm-btn-main">Стать партнёром</Link>
            <Link href="/partners/proof" className="hm-btn hm-btn-ghost">Как мы проверяем</Link>
          </div>
        </div>
      </section>


      {/* ── Рейтинг ── */}
      <section className="hm-section reveal">
        <div className="hm-head">
          <div>
            <div className="hm-kicker">Лучшие из лучших</div>
            <h2 className="section-title">Рейтинг игроков</h2>
          </div>
        </div>
        <LeaderboardTabs initial={leaderboard.entries} limit={10} />
      </section>

      {/* ── Вопросы ── */}
      <section className="hm-section reveal">
        <div className="hm-head">
          <div>
            <div className="hm-kicker">Коротко о главном</div>
            <h2 className="section-title">Частые вопросы</h2>
          </div>
        </div>
        <div className="hm-faq">
          {FAQ.map(f => (
            <details key={f.q} className="hm-faq-item">
              <summary>{f.q}</summary>
              <p style={{ whiteSpace: 'pre-line' }}>{f.a}</p>
            </details>
          ))}
        </div>
      </section>


      {/* ── Финальный призыв ── */}
      <section className="hm-final reveal">
        <h2 className="font-heading">Готов начать?</h2>
        <p>Открой бота, пройди регистрацию и забери первый квест: награда видна до старта. Если ты уже в клубе, войди на сайт через Telegram.</p>
        <div className="hm-cta-row">
          <TgLink src="site_final" className="hm-btn hm-btn-main">Открыть в Telegram</TgLink>
          <Link href="/profile" className="hm-btn hm-btn-ghost">Войти на сайт</Link>
        </div>
      </section>


      <p className="hm-disclaimer">
        Награды зависят от выполнения квестов и проверки результата и не гарантируются. Размер наград и условия могут меняться.
      </p>

    </div>
  );

  return <HomeSwitch guest={guest} />;
}
