import type { Metadata } from 'next';
import Link from 'next/link';
import { BOT_URL, PARTNER_TG, PARTNER_TG_NAME } from '@/lib/contacts';
import '../pt.css';
import './streamers.css';

export const metadata: Metadata = {
  title: 'Стримерам и блогерам — EXPERIENCE GAMING CLUB',
  description: 'Зарабатывай 50 ₽ за каждого зрителя, который пришёл по твоей ссылке и играет. Личная ссылка и QR для эфира, вывод на карту по СБП, без договоров.',
};

/** Суммы стрим-пакета (бот: StreamerPartnerService, UserService). Меняются в админке бота (streamer.viewerGift, streamer.rubPerActive) - тогда поправить и здесь. */
const VIEWER_GIFT = '2 000';
const RUB_PER_ACTIVE = 50;

const rub = (n: number) => `${n.toLocaleString('ru-RU')} ₽`;

/** Примеры заработка: активных зрителей → рублей. */
const EARN_EXAMPLES = [10, 50, 200].map(n => ({ viewers: n, rub: rub(n * RUB_PER_ACTIVE) }));

/** Простые контурные иконки (24x24), цвет берут из текста. */
const ICONS = {
  gift: (<><rect x="3" y="8" width="18" height="13" rx="1.5" /><path d="M3 12h18M12 8v13" /><path d="M12 8c-1.5-3-5-4-5-1.5S10 8 12 8Zm0 0c1.5-3 5-4 5-1.5S14 8 12 8Z" /></>),
  game: (<><rect x="2.5" y="7" width="19" height="11" rx="5.5" /><path d="M7.5 10.5v4M5.5 12.5h4" /><circle cx="15.5" cy="11.5" r="1" /><circle cx="17.5" cy="13.5" r="1" /></>),
  cash: (<><rect x="2.5" y="6" width="19" height="12" rx="1.5" /><circle cx="12" cy="12" r="2.8" /><path d="M6 9.5v5M18 9.5v5" /></>),
  stream: (<><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M8 20h8M12 16v4" /><path d="m10.5 8 4 2-4 2V8Z" /></>),
  video: (<><rect x="3" y="6" width="13" height="12" rx="1.5" /><path d="m16 10 5-3v10l-5-3" /></>),
  channel: (<><path d="M4 11v2a1 1 0 0 0 1 1h2l5 4V6L7 10H5a1 1 0 0 0-1 1Z" /><path d="M16 9a4 4 0 0 1 0 6" /><path d="M18.5 6.5a8 8 0 0 1 0 11" /></>),
  shield: (<><path d="M12 3 4 6v5c0 5 3.4 8.4 8 10 4.6-1.6 8-5 8-10V6l-8-3Z" /><path d="m9 12 2 2 4-4" /></>),
  user: (<><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>),
  talk: (<><path d="M4 5h16v11H9l-5 4V5Z" /><path d="M8 9.5h8M8 12.5h5" /></>),
} as const;

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <span className="pt-ic" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{ICONS[name]}</svg>
    </span>
  );
}

const STEPS = [
  { num: '01', title: 'Пишешь нам', desc: `В Telegram ${PARTNER_TG_NAME}: ссылка на канал или стрим и ник для ссылки латиницей.` },
  { num: '02', title: 'Получаешь ссылку и QR', desc: 'В боте у тебя появляется кнопка «Партнёр»: личная ссылка, QR-код для экрана и статистика.' },
  { num: '03', title: 'Рассказываешь зрителям', desc: 'QR на экран стрима, ссылка в описание или в закреп. Формат и частоту выбираешь сам.' },
  { num: '04', title: 'Зарабатываешь рубли', desc: `${rub(RUB_PER_ACTIVE)} за каждого, кто выполнил 3 квеста и провёл в клубе 3 дня. Вывод на карту по СБП.` },
];

const VIEWER_CARDS: { icon: keyof typeof ICONS; title: string; desc: string }[] = [
  { icon: 'gift', title: 'Подарок от тебя', desc: `Сразу при входе зритель видит «Подарок от <твой ник>»: ${VIEWER_GIFT} EXC после подписки на канал клуба и ещё 3 000 EXC после 3 квестов.` },
  { icon: 'game', title: 'Квесты в его играх', desc: 'Brawl Stars, Clash Royale, CS2, Dota 2 и другие. Играет как обычно, прогресс засчитывается автоматически.' },
  { icon: 'cash', title: 'Реальный вывод', desc: 'Заработанные EXC выводятся: вывод открывается после 3 квестов и 3 дней в клубе.' },
];

const FORMATS: { icon: keyof typeof ICONS; title: string; desc: string }[] = [
  { icon: 'stream', title: 'Стрим', desc: 'QR-код на экране и пара слов в эфире. Зритель наводит камеру и сразу попадает в бот.' },
  { icon: 'video', title: 'Видео и шортсы', desc: 'Ссылка в описании или закреплённом комментарии.' },
  { icon: 'channel', title: 'Канал или паблик', desc: 'Пост со ссылкой в Telegram, VK или Discord.' },
];

const RULES: { icon: keyof typeof ICONS; title: string; desc: string }[] = [
  { icon: 'shield', title: 'Только живые зрители', desc: 'Мультиаккаунты и накрутки блокируются, начисления за них аннулируются.' },
  { icon: 'user', title: 'Себя не пригласить', desc: 'Свой второй аккаунт и самореферал не засчитываются.' },
  { icon: 'talk', title: 'Честная подача', desc: 'Не обещай зрителям гарантированный доход: заработок зависит от выполненных квестов.' },
];

const FAQ = [
  { q: 'Нужен договор или минимальный онлайн?', a: 'Нет. Подходят стримеры и авторы любого размера, без договоров, фиксов и обязательств по количеству эфиров.' },
  { q: 'Кто такой «активный» зритель?', a: `Тот, кто выполнил 3 квеста и провёл в клубе 3 дня. За каждого такого зрителя ты зарабатываешь ${rub(RUB_PER_ACTIVE)}.` },
  { q: 'Сколько можно заработать?', a: `${rub(RUB_PER_ACTIVE)} за каждого активного зрителя, без потолка: 20 активных = ${rub(20 * RUB_PER_ACTIVE)}, 100 активных = ${rub(100 * RUB_PER_ACTIVE)}. Сверху 10% от EXC, которые твои зрители заработают в клубе.` },
  { q: 'Как вывести заработанное?', a: 'Рубли приходят на рублёвый баланс в боте, как только зритель станет активным. Вывод на карту по СБП в разделе «Кошелёк».' },
  { q: 'Получит ли подарок тот, кто уже в клубе?', a: 'Нет, подарок только для новых игроков. Переход уже зарегистрированного игрока засчитается в переходы, но не в приглашённые.' },
  { q: 'Можно поменять ник в ссылке?', a: `Да, напиши ${PARTNER_TG_NAME}. Старая ссылка после смены перестанет давать подарок.` },
];

/** Готовый текст первого сообщения менеджеру: кнопки открывают чат с ним в поле ввода (t.me/<ник>?text=…), чтобы стример не приходил в пустой чат. */
const FIRST_MESSAGE = [
  'Привет! Хочу стать партнёром EGC.',
  '',
  'Канал или стрим:',
  'Средний онлайн или охват:',
  'Ник для ссылки (латиницей):',
  '',
  `/start в боте @${BOT_URL.split('/').pop()} — сделано`,
].join('\n');
const APPLY_URL = `${PARTNER_TG}?text=${encodeURIComponent(FIRST_MESSAGE)}`;

/** Страница для стримеров и блогеров («стрим-пакет», этап 1): тема «Игровой неон» (theme.css) и стили pt.css. */
export default function StreamersPage() {
  return (
    <div className="pt-page max-w-6xl mx-auto px-4 py-10">

      {/* ── Первый экран ── */}
      <section className="pt-hero">
        <div>
          <span className="hm-eyebrow"><i />Стримерам и блогерам</span>
          <h1 className="font-gaming">
            Зарабатывай {rub(RUB_PER_ACTIVE)} <em>за каждого зрителя, который играет</em>
          </h1>
          <p className="pt-hero-text">
            Личная ссылка и QR для эфира. Зрители получают подарок от тебя, а ты зарабатываешь рубли за каждого, кто пришёл и остался играть.
          </p>
          <div className="hm-cta-row">
            <a href={APPLY_URL} target="_blank" rel="noopener noreferrer" className="hm-btn hm-btn-main">Стать партнёром</a>
            <a href="#how" className="hm-btn hm-btn-ghost">Как это работает</a>
          </div>
          <ul className="pt-bullets">
            <li>Рубли на карту по СБП</li>
            <li>Без договоров и фиксов</li>
            <li>Любая площадка</li>
          </ul>
        </div>

        <aside className="pt-live" aria-label="Условия">
          <div className="pt-live-head"><b>Ты зарабатываешь</b></div>
          <div className="pt-live-row"><span>за каждого активного зрителя</span><b className="green">{RUB_PER_ACTIVE}<i>₽</i></b></div>
          <div className="pt-live-row"><span>от EXC, которые он заработает в клубе</span><b className="green">+10<i>%</i></b></div>
          <div className="pt-live-head st-second"><b>Зритель получает</b></div>
          <div className="pt-live-row"><span>подарок от тебя после подписки на канал клуба</span><b className="gold">{VIEWER_GIFT}<i>EXC</i></b></div>
          <div className="pt-live-row"><span>после 3 квестов и 3 дней в клубе</span><b className="gold">3&nbsp;000<i>EXC</i></b></div>
        </aside>
      </section>

      {/* ── Как это работает ── */}
      <section id="how" className="pt-section reveal" style={{ marginTop: 28 }}>
        <div className="hm-head">
          <div>
            <div className="hm-kicker">Четыре шага</div>
            <h2 className="section-title">Как это работает</h2>
          </div>
        </div>
        <div className="pt-steps">
          {STEPS.map(step => (
            <div key={step.num} className="pt-step">
              <div className="pt-step-num">{step.num}</div>
              <h3>{step.title}</h3>
              <p>{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Сколько можно заработать ── */}
      <section className="pt-section reveal">
        <div className="hm-head">
          <div>
            <div className="hm-kicker">В рублях</div>
            <h2 className="section-title">Сколько ты заработаешь</h2>
            <p className="pt-sub">{rub(RUB_PER_ACTIVE)} за каждого зрителя, который выполнил 3 квеста и провёл в клубе 3 дня. Без потолка и без сроков.</p>
          </div>
        </div>
        <div className="st-earn">
          {EARN_EXAMPLES.map(e => (
            <div key={e.viewers} className="st-earn-card">
              <span>{e.viewers} активных зрителей</span>
              <b>{e.rub}</b>
            </div>
          ))}
        </div>
        <p className="pt-note">Плюс 10% от EXC, которые твои зрители заработают в клубе, пока играют.</p>
      </section>

      {/* ── Что получает зритель ── */}
      <section className="pt-section reveal">
        <div className="hm-head">
          <div>
            <div className="hm-kicker">Твоим зрителям</div>
            <h2 className="section-title">Что получает зритель</h2>
            <p className="pt-sub">Ссылку не стыдно дать: зритель приходит не «по рекламе», а за подарком от тебя.</p>
          </div>
        </div>
        <div className="pt-grid c3">
          {VIEWER_CARDS.map(c => (
            <div key={c.title} className="pt-card">
              <Icon name={c.icon} />
              <h3>{c.title}</h3>
              <p>{c.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Кабинет в боте ── */}
      <section className="pt-section reveal">
        <div className="st-cabinet">
          <div>
            <div className="hm-kicker">Твой кабинет</div>
            <h2 className="section-title">Всё видно в боте</h2>
            <p className="pt-sub">
              После подключения в главном меню бота появляется кнопка «Партнёр». Там ссылка, QR-код для экрана стрима, статистика и твой заработок в рублях с кнопкой вывода.
            </p>
          </div>
          <div className="st-phone" aria-label="Пример экрана «Партнёр» в боте">
            <div className="st-msg">
              <b>Партнёр EGC · NickName</b>
              <p>Твоя ссылка для стрима:<br /><code>t.me/…?start=s_nickname</code></p>
              <p><b>Сегодня:</b> пришли 11<br /><b>Всего:</b> 142 переходов · 37 пришли · 9 активных</p>
              <p>Заработано: <b>{rub(450)}</b></p>
            </div>
            <div className="st-btn">QR для стрима</div>
            <div className="st-btn">Вывести рубли</div>
          </div>
        </div>
      </section>

      {/* ── Форматы ── */}
      <section className="pt-section reveal">
        <div className="hm-head">
          <div>
            <div className="hm-kicker">Где рассказать</div>
            <h2 className="section-title">Любая площадка, любой формат</h2>
          </div>
        </div>
        <div className="pt-grid c3">
          {FORMATS.map(c => (
            <div key={c.title} className="pt-card">
              <Icon name={c.icon} />
              <h3>{c.title}</h3>
              <p>{c.desc}</p>
            </div>
          ))}
        </div>
        <p className="pt-note">Twitch, YouTube, VK Видео, TikTok, Telegram: ссылка одна, работает везде.</p>
      </section>

      {/* ── Правила ── */}
      <section className="pt-section reveal">
        <div className="hm-head">
          <div>
            <div className="hm-kicker">Три правила</div>
            <h2 className="section-title">Чтобы всё засчиталось</h2>
          </div>
        </div>
        <div className="pt-grid c3">
          {RULES.map(c => (
            <div key={c.title} className="pt-card">
              <Icon name={c.icon} />
              <h3>{c.title}</h3>
              <p>{c.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Вопросы ── */}
      <section className="pt-section reveal">
        <div className="hm-head">
          <div>
            <div className="hm-kicker">Коротко о главном</div>
            <h2 className="section-title">Вопросы стримеров</h2>
          </div>
        </div>
        <div className="pt-faq">
          {FAQ.map(f => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ── Финальный призыв ── */}
      <section className="pt-cta reveal">
        <div>
          <h2 className="font-heading">Готов зарабатывать на своих зрителях?</h2>
          <p>Напиши нам: подключим за день, и в боте появится твоя ссылка, QR и статистика заработка.</p>
          <div className="hm-cta-row">
            <a href={APPLY_URL} target="_blank" rel="noopener noreferrer" className="hm-btn hm-btn-main">Telegram {PARTNER_TG_NAME}</a>
            <Link href="/" className="hm-btn hm-btn-ghost">Посмотреть клуб</Link>
          </div>
        </div>
        <div className="pt-brief">
          <b>Что написать в первом сообщении</b>
          <p className="st-brief-text">Кнопка откроет чат с готовым шаблоном: останется вписать канал, онлайн и ник.</p>
        </div>
      </section>
    </div>
  );
}
