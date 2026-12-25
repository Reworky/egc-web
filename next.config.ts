import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Только для локальной разработки: на сервере /api проксирует nginx, локально пробрасываем на API из NEXT_PUBLIC_API_URL
  async rewrites() {
    if (process.env.NODE_ENV !== 'development' || !process.env.NEXT_PUBLIC_API_URL) return [];
    return [{ source: '/api/:path*', destination: `${process.env.NEXT_PUBLIC_API_URL}/api/:path*` }];
  },
  // Картинки и шрифты из public/ по умолчанию отдавались с max-age=0: браузер перепроверял каждый файл на каждой странице.
  async headers() {
    const week = 'public, max-age=86400, stale-while-revalidate=604800';
    return [
      // Базовые защитные заголовки для всех страниц (HSTS и сжатие brotli настраиваются в nginx)
      { source: '/:path*', headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ] },
      { source: '/fonts/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      // Только файлы картинок: '/cashout/:path*' захватывал и саму страницу /cashout, и браузер держал старую версию сутки
      { source: '/games/:file(.+\\.(?:png|jpg|jpeg|webp|svg|gif))', headers: [{ key: 'Cache-Control', value: week }] },
      { source: '/cs2/:file(.+\\.(?:png|jpg|jpeg|webp|svg|gif))', headers: [{ key: 'Cache-Control', value: week }] },
      { source: '/shop/:file(.+\\.(?:png|jpg|jpeg|webp|svg|gif))', headers: [{ key: 'Cache-Control', value: week }] },
      { source: '/cashout/:file(.+\\.(?:png|jpg|jpeg|webp|svg|gif))', headers: [{ key: 'Cache-Control', value: week }] },
      { source: '/sponsored/:file(.+\\.(?:png|jpg|jpeg|webp|svg|gif))', headers: [{ key: 'Cache-Control', value: week }] },
      { source: '/ugc/:file(.+\\.(?:png|jpg|jpeg|webp|svg|gif))', headers: [{ key: 'Cache-Control', value: week }] },
      { source: '/logos/:file(.+\\.(?:png|jpg|jpeg|webp|svg|gif))', headers: [{ key: 'Cache-Control', value: week }] },
      { source: '/:file(logo.png|hero-exi.webp|favicon-32.png|apple-icon.png)', headers: [{ key: 'Cache-Control', value: week }] },
    ];
  },
  async redirects() {
    return [
      // Один адрес сайта: www открывается как основной домен (иначе в поиске два дубля каждой страницы)
      { source: '/:path*', has: [{ type: 'host', value: 'www.egc-club.online' }], destination: 'https://egc-club.online/:path*', permanent: true },
      // Страницу «О платформе» убрали: всё нужное теперь на главной.
      { source: '/about', destination: '/', permanent: true },
      // «Рекламодателям» слито со страницей «Сотрудничество» (бывшая «Партнёрам»)
      { source: '/advertisers', destination: '/partners', permanent: true },
      // Магазин и колесо теперь вкладки раздела «Награды»
      { source: '/shop', destination: '/rewards', permanent: false },
      { source: '/wheel', destination: '/rewards?tab=wheel', permanent: false },
    ];
  },
};

export default nextConfig;
