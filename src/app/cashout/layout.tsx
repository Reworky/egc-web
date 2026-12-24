import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Вывод — EXPERIENCE GAMING CLUB',
  description: 'Выполняй квесты в играх, обменивай EXC на рубли и выводи их на карту. Вывод открывается в боте.',
};

export default function CashoutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
