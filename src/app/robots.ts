import type { MetadataRoute } from 'next';

/** Личные разделы (квесты, магазин, профиль, колесо) и API поисковикам не нужны: они требуют входа. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/quests', '/shop', '/profile', '/wheel', '/api/'] }],
    sitemap: 'https://egc-club.online/sitemap.xml',
  };
}
