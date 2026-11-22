import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Колесо фортуны — EXPERIENCE GAMING CLUB',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
