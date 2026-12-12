'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/useAuth';
import { PartnersNav, isPartnersPath } from '@/components/PartnersChrome';
import Balances from '@/components/Balances';

// Гостю: презентация клуба. Игроку: рабочие разделы кабинета.
const guestLinks = [
  { href: '/',         label: 'Главная'     },
  { href: '/cashout',  label: 'Вывод'       },
];
const memberLinks = [
  { href: '/',         label: 'Главная'     },
  { href: '/quests',   label: 'Квесты'      },
  { href: '/shop',     label: 'Магазин'     },
  { href: '/cashout',  label: 'Вывод'       },
  { href: '/profile',  label: 'Профиль'     },
];

export default function Navbar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  // Меню открыто «для страницы»: при переходе на другой адрес оно закрывается само, без setState в эффекте
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;
  const setOpen = (v: boolean | ((cur: boolean) => boolean)) =>
    setOpenPath(prev => {
      const next = typeof v === 'function' ? v(prev === pathname) : v;
      return next ? pathname : null;
    });
  const links = user ? memberLinks : guestLinks;

  // Блокируем скролл body когда меню открыто
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  const activeStyle = {
    background: 'rgba(139,92,246,0.18)',
    border: '1px solid transparent',
    color: '#ddd6fe',
  };
  const idleStyle = { color: 'var(--muted)', border: '1px solid transparent' };

  // Раздел для партнёров - отдельный лендинг со своей шапкой, меню игроков там не показываем
  if (isPartnersPath(pathname)) return <PartnersNav />;

  return (
    <>
      <nav
        className="site-nav"
        style={{
          // Закреплена всегда: раньше класс page-content (position: relative) перебивал sticky, и шапка уезжала вверх при прокрутке.
          position: 'sticky',
          top: 0,
          zIndex: 50,
          // Без backdrop-filter: размытие под липкой шапкой пересчитывалось на каждом кадре прокрутки (подлагивания), а фон и так почти непрозрачный
          background: 'rgba(20,21,35,0.98)',
          borderBottom: '1px solid rgba(255,255,255,0.07)',
        }}
      >
        <div
          className="max-w-6xl mx-auto h-14 flex items-center justify-between gap-4"
          style={{ paddingLeft: 'max(16px, env(safe-area-inset-left))', paddingRight: 'max(16px, env(safe-area-inset-right))' }}
        >

          {/* Логотип */}
          <Link href="/" className="shrink-0 flex items-center gap-2">
            <img
              src="/logo.png"
              alt="EGC"
              width={36}
              height={36}
              style={{ width: 36, height: 36, objectFit: 'contain', flexShrink: 0 }}
            />
          </Link>

          {/* Десктоп-навигация */}
          <div className="hidden md:flex gap-1 flex-1 justify-center">
            {links.map(l => (
              <Link
                key={l.href}
                href={l.href}
                className="px-3 py-1.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap"
                style={pathname === l.href ? activeStyle : idleStyle}
              >
                {l.label}
              </Link>
            ))}
          </div>

          {/* Auth (десктоп) */}
          <div className="hidden md:flex shrink-0 items-center gap-3">
            {user ? (
              <>
                <span className="hidden lg:inline-flex">
                  <Balances variant="pills" coins={user.coins} rubleUnits={(user.sponsorBalanceEnabled || (user.sponsorCoins ?? 0) > 0) && user.sponsorCoins !== undefined ? user.sponsorCoins : null} />
                </span>
                <div className="flex items-center gap-2">
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                    style={{ background: 'linear-gradient(135deg, var(--accent), var(--pink))' }}
                  >
                    {user.nickname.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-sm font-medium" style={{ color: 'white' }}>{user.nickname}</span>
                </div>
                <button
                  onClick={logout}
                  className="text-xs px-3 py-1.5 rounded-lg transition-colors"
                  style={{ color: 'var(--muted)', border: '1px solid var(--border)' }}
                >
                  Выйти
                </button>
              </>
            ) : (
              <Link href="/profile" className="btn-primary px-4 py-1.5 text-sm inline-block">
                Войти
              </Link>
            )}
          </div>

          {/* Мобильный правый блок: Auth + бургер */}
          <div className="flex md:hidden items-center gap-2">
            {user ? (
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                style={{ background: 'linear-gradient(135deg, var(--accent), var(--pink))' }}
              >
                {user.nickname.charAt(0).toUpperCase()}
              </div>
            ) : (
              <Link href="/profile" className="btn-primary px-3 py-1 text-xs inline-block">
                Войти
              </Link>
            )}

            {/* Бургер-кнопка */}
            <button
              onClick={() => setOpen(v => !v)}
              aria-label="Меню"
              className="flex flex-col justify-center items-center rounded-lg gap-1.5"
              style={{
                width: 36, height: 36, flexShrink: 0,
                border: '1px solid rgba(255,255,255,0.1)',
                background: 'rgba(255,255,255,0.05)',
              }}
            >
              <span
                style={{
                  display: 'block', width: 18, height: 2,
                  background: '#c084fc',
                  borderRadius: 2,
                  transition: 'transform 0.2s, opacity 0.2s',
                  transform: open ? 'translateY(5px) rotate(45deg)' : 'none',
                }}
              />
              <span
                style={{
                  display: 'block', width: 18, height: 2,
                  background: '#c084fc',
                  borderRadius: 2,
                  transition: 'opacity 0.2s',
                  opacity: open ? 0 : 1,
                }}
              />
              <span
                style={{
                  display: 'block', width: 18, height: 2,
                  background: '#c084fc',
                  borderRadius: 2,
                  transition: 'transform 0.2s, opacity 0.2s',
                  transform: open ? 'translateY(-5px) rotate(-45deg)' : 'none',
                }}
              />
            </button>
          </div>

        </div>
      </nav>

      {/* Мобильное меню-оверлей */}
      {open && (
        <div
          className="md:hidden fixed inset-0 z-40 flex flex-col"
          style={{
            top: 56,
            background: 'rgba(20,21,35,0.98)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            borderTop: '1px solid rgba(124,58,237,0.15)',
          }}
        >
          <div className="flex flex-col p-4 gap-1 overflow-y-auto">
            {/* Блок пользователя вверху меню */}
            {user && (
              <div
                className="flex items-center gap-3 px-4 py-3 mb-2 rounded-xl"
                style={{ background: 'rgba(124,58,237,0.12)', border: '1px solid rgba(124,58,237,0.2)' }}
              >
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
                  style={{ background: 'linear-gradient(135deg, var(--accent), var(--pink))' }}
                >
                  {user.nickname.charAt(0).toUpperCase()}
                </div>
                <span className="font-semibold" style={{ color: 'white' }}>{user.nickname}</span>
              </div>
            )}
            {links.map(l => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="px-4 py-3 rounded-xl text-base font-medium transition-all"
                style={pathname === l.href ? {
                  ...activeStyle,
                  fontSize: 16,
                } : {
                  color: 'rgba(255,255,255,0.7)',
                  border: '1px solid transparent',
                }}
              >
                {l.label}
              </Link>
            ))}

            {user && (
              <button
                onClick={() => { setOpen(false); logout(); }}
                className="mt-4 px-4 py-3 rounded-xl text-base font-medium text-left transition-all"
                style={{ color: 'var(--muted)', border: '1px solid var(--border)' }}
              >
                Выйти
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
