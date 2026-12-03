import type { MetadataRoute } from 'next';

const SITE = 'https://egc-club.online';

/** Публичные страницы: главная, вывод, сотрудничество и документы. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages: { path: string; priority: number; freq: 'daily' | 'weekly' | 'monthly' }[] = [
    { path: '', priority: 1, freq: 'daily' },
    { path: '/cashout', priority: 0.8, freq: 'weekly' },
    { path: '/partners', priority: 0.7, freq: 'weekly' },
    { path: '/partners/proof', priority: 0.6, freq: 'weekly' },
    { path: '/partners/streamers', priority: 0.6, freq: 'weekly' },
    { path: '/en/partners/proof', priority: 0.5, freq: 'weekly' },
    { path: '/contacts', priority: 0.4, freq: 'monthly' },
    { path: '/rules', priority: 0.4, freq: 'monthly' },
    { path: '/terms', priority: 0.3, freq: 'monthly' },
    { path: '/privacy', priority: 0.3, freq: 'monthly' },
  ];
  return pages.map(p => ({ url: `${SITE}${p.path}`, changeFrequency: p.freq, priority: p.priority }));
}
