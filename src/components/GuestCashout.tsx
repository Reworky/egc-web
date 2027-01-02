'use client';

import Link from 'next/link';
import { BOT_URL } from '@/lib/contacts';
import '@/app/cashout/cashout.css';

// Метка источника трафика: бот считает клики и регистрации по src_<код> (код заводится в «Трафик»)
const botLink = (src: string) => `${BOT_URL}?start=src_${src}`;

const STEPS = [
  { title: 'Копи EXC', text: 'Бери квесты и играй. Обмен от 1 000 EXC.' },
  { title: 'Увеличь лимит', text: 'Выполни задание из раздела «Увеличить лимит» в боте. Прибавка видна на карточке до того, как ты его возьмёшь.' },
  { title: 'Выведи награду', text: 'Нужен 1 день с регистрации. Заявка подаётся в боте.' },
];

/** Страница «Вывод» для гостя: как обменять и вывести награды. После входа вместо неё открывается кошелёк. */
export default function GuestCashout() {
  return (
    <div>
      {/* ── Первый экран ── */}
      <section className="gc-hero">
        <div className="gc-mosaic" aria-hidden="true" />
        <div className="gc-hero-inner">
          <h1 className="font-gaming">Как обменять и вывести <em>награды</em></h1>
          <p>
            Выполняй квесты и получай <b>EXC</b>. Обменивай их на рубли, GRAM или Telegram Stars и выводи.
          </p>
          <div className="hm-cta-row">
            <a href={botLink('site_cashout')} target="_blank" rel="noopener noreferrer" className="hm-btn hm-btn-main">Открыть в Telegram</a>
            <Link href="/profile" className="hm-btn hm-btn-ghost">Войти на сайт</Link>
          </div>
        </div>
      </section>

      <div className="home-guest max-w-6xl mx-auto px-4 pb-10">
        {/* ── Куда выводить ── */}
        <section className="hm-section reveal">
          <div className="hm-head">
            <div>
              <div className="hm-kicker">Куда выводить</div>
              <h2 className="section-title">Карта, GRAM или Stars</h2>
            </div>
          </div>
          <p className="gc-note"><b>Рубли на карту банка.</b> 1 000 EXC = 10 ₽, вывод от 50 ₽.</p>
          <p className="gc-note"><b>GRAM на кошелёк.</b> Курс по рынку, виден в боте перед обменом. Вывод на сумму от 50 ₽.</p>
          <p className="gc-note"><b>Telegram Stars.</b> 175 EXC = 1 Star, пакетами от 50 до 500.</p>
          <p className="gc-note">Валюту выбираешь при первом обмене, сменить можно раз в 30 дней. Вывести можно в пределах твоего лимита.</p>
        </section>

        {/* ── Как вывести ── */}
        <section className="hm-section reveal">
          <div className="hm-head">
            <div>
              <div className="hm-kicker">Три шага</div>
              <h2 className="section-title">Как вывести</h2>
            </div>
          </div>
          <div className="hm-steps">
            {STEPS.map((s, i) => (
              <div key={s.title} className="hm-step">
                <span className="hm-step-num">0{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── Финальный призыв ── */}
        <section className="hm-final reveal">
          <h2 className="font-heading">Готов начать?</h2>
          <p>Открой бота, пройди регистрацию и забери первый квест: награда видна до старта. Если ты уже в клубе, войди на сайт через Telegram.</p>
          <div className="hm-cta-row">
            <a href={botLink('site_cashout_final')} target="_blank" rel="noopener noreferrer" className="hm-btn hm-btn-main">Открыть в Telegram</a>
            <Link href="/profile" className="hm-btn hm-btn-ghost">Войти на сайт</Link>
          </div>
        </section>

        <p className="hm-disclaimer">
          Награды и выплаты зависят от выполнения квестов и проверки результата, они не гарантируются.
        </p>
      </div>
    </div>
  );
}
