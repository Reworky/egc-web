import type { Metadata } from 'next';
import './quests.css';

export const metadata: Metadata = {
  title: 'Квесты — EXPERIENCE GAMING CLUB',
  description: 'Квесты в играх: бери задание, выполняй и получай EXC. Награда видна до старта.',
  robots: { index: false, follow: false },
};

export default function QuestsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
