import type { Metadata } from 'next';
import Script from 'next/script';
import './fonts.css';
import './globals.css';
import './home.css';
import './theme.css';
import './theme-premium.css';
import Navbar from '@/components/Navbar';
import ScrollRevealInit from '@/components/ScrollRevealInit';
import RouteGuard from '@/components/RouteGuard';
import SiteFooter from '@/components/SiteFooter';
import { AuthProvider } from '@/lib/useAuth';
import YandexMetrika from '@/components/YandexMetrika';

const SITE_URL = 'https://egc-club.online';
const SITE_TITLE = 'EXPERIENCE GAMING CLUB';
const SITE_DESC = 'Игровой клуб в Telegram: квесты по любимым играм, рейтинг игроков и магазин наград. Бесплатно';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: '%s' },
  description: SITE_DESC,
  icons: {
    apple: '/apple-icon.png',
  },
  // Как ссылка выглядит в Telegram, соцсетях и поиске
  openGraph: {
    type: 'website',
    siteName: SITE_TITLE,
    locale: 'ru_RU',
    url: SITE_URL,
    title: SITE_TITLE,
    description: SITE_DESC,
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'Экси, маскот клуба EGC' }],
  },
  twitter: { card: 'summary_large_image', title: SITE_TITLE, description: SITE_DESC, images: ['/og.png'] },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className="h-full">
      <head>
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png?v=3" />
        <link rel="shortcut icon" href="/favicon-32.png?v=3" />
        {/* Основные шрифты лежат на сайте (fonts.css); заранее просим только те наборы, что нужны на каждой странице */}
        <link rel="preload" href="/fonts/exo-2-500-900-cyrillic.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/exo-2-500-900-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/russo-one-400-cyrillic.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <Script src="https://www.googletagmanager.com/gtag/js?id=G-W5XKYX6MDJ" strategy="afterInteractive" />
        <Script id="ga4" strategy="afterInteractive">{`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', 'G-W5XKYX6MDJ');
        `}</Script>
        <Script id="yandex-rtb-init" strategy="afterInteractive">{`
          window.yaContextCb = window.yaContextCb || [];
        `}</Script>
        {/* Реклама грузится после основной страницы, чтобы не отнимать у неё процессор на старте */}
        <Script src="https://yandex.ru/ads/system/context.js" strategy="lazyOnload" async />
      </head>
      <body className="min-h-full flex flex-col">
        <YandexMetrika />
        <AuthProvider>
          <Navbar />
          <ScrollRevealInit />
          <main className="flex-1 page-content"><RouteGuard>{children}</RouteGuard></main>
        </AuthProvider>
        <SiteFooter />
      </body>
    </html>
  );
}
