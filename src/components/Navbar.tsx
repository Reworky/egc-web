'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect, useSyncExternalStore } from 'react';
import { useAuth } from '@/lib/useAuth';
import { PartnersNav, isPartnersPath } from '@/components/PartnersChrome';
import Balances from '@/components/Balances';

// Гостю: презентация клуба. Игроку: рабочие разделы кабинета.
const guestLinks: NavLink[] = [
  { href: '/',         label: 'Главная'     },
  { href: '/cashout',  label: 'Вывод'       },
];
// Игроку: как в привычных сервисах заработка - Заработать, Мои задания, Вывод, Награды (выпадающий список). Главная - по логотипу, профиль - по нику.
type NavLink = { href: string; label: string; tab?: string };
const memberLinks: NavLink[] = [
  { href: '/quests',            label: 'Квесты',      tab: 'catalog' },
  { href: '/quests?tab=mine',   label: 'Мои квесты',  tab: 'mine' },
  { href: '/cashout',           label: 'Вывод'        },
  { href: '/rewards',           label: 'Награды'      },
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
  // Адресная строка (?tab=...) нужна, чтобы в шапке светился «Мои квесты», а не «Квесты»
  const search = useSyncExternalStore(
    cb => { window.addEventListener('egc:quests-tab', cb); window.addEventListener('popstate', cb); return () => { window.removeEventListener('egc:quests-tab', cb); window.removeEventListener('popstate', cb); }; },
    () => window.location.search,
    () => '',
  );
  const isOn = (l: NavLink) => pathname === l.href.split('?')[0] && (!l.tab || (new URLSearchParams(search).get('tab') ?? 'catalog') === l.tab);
  const [menuOpen, setMenuOpen] = useState(false);
  // Уже на «Квестах»: вкладку переключаем без перехода, страница слушает это событие
  const goTab = (e: React.MouseEvent, l: NavLink) => {
    if (l.tab && pathname === '/quests') {
      e.preventDefault();
      window.history.replaceState(null, '', l.href);
      window.dispatchEvent(new CustomEvent('egc:quests-tab', { detail: l.tab }));
    }
  };
  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menuOpen]);

  useEffect(() => {
    document.body.classList.toggle('egc-bottom-nav', !!user);
    return () => document.body.classList.remove('egc-bottom-nav');
  }, [user]);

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
          <div className="hidden md:flex gap-1 flex-1 justify-center items-center">
            {links.map(l => (
              <Link
                key={l.href}
                href={l.href}
                onClick={e => goTab(e, l)}
                className="px-3 py-1.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap"
                style={isOn(l) ? activeStyle : idleStyle}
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
                <div className="relative" onClick={e => e.stopPropagation()}>
                  <button onClick={() => setMenuOpen(v => !v)} aria-expanded={menuOpen}
                    className="flex items-center gap-2 px-2 py-1 rounded-xl" style={{ border: '1px solid var(--border)', background: 'rgba(255,255,255,0.04)' }}>
                    <span className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                      style={{ background: 'linear-gradient(135deg, var(--accent), var(--pink))' }}>
                      {user.nickname.charAt(0).toUpperCase()}
                    </span>
                    <span className="text-sm font-medium" style={{ color: 'white' }}>{user.nickname}</span>
                    <span style={{ fontSize: 10, color: 'var(--muted)' }}>{menuOpen ? '▲' : '▼'}</span>
                  </button>
                  {menuOpen && (
                    <div className="absolute right-0 mt-1 rounded-xl p-1 flex flex-col min-w-[160px]"
                      style={{ background: 'rgba(28,29,48,0.99)', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 12px 30px rgba(0,0,0,0.45)' }}>
                      <Link href="/profile" onClick={() => setMenuOpen(false)} className="px-3 py-2 rounded-lg text-sm font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>Профиль</Link>
                      <button onClick={() => { setMenuOpen(false); logout(); }} className="px-3 py-2 rounded-lg text-sm font-medium text-left" style={{ color: 'var(--muted)' }}>Выйти</button>
                    </div>
                  )}
                </div>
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
              <>
              <Balances variant="pills" coins={user.coins} rubleUnits={(user.sponsorBalanceEnabled || (user.sponsorCoins ?? 0) > 0) && user.sponsorCoins !== undefined ? user.sponsorCoins : null} />
              <Link href="/profile"
                className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                style={{ background: 'linear-gradient(135deg, var(--accent), var(--pink))' }}
              >
                {user.nickname.charAt(0).toUpperCase()}
              </Link>
              </>
            ) : (
              <Link href="/profile" className="btn-primary px-3 py-1 text-xs inline-block">
                Войти
              </Link>
            )}

            {/* Бургер-кнопка (игроку не нужна: у него нижняя панель) */}
            {!user && <button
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
            </button>}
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
            {[...links, ...(user ? [{ href: '/profile', label: 'Профиль' }] : [])].map(l => (
              <Link
                key={l.href}
                href={l.href}
                onClick={e => { goTab(e, l as NavLink); setOpen(false); }}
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
    
      {/* Нижняя панель игрока на телефоне: те же четыре раздела */}
      {user && (
        <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex"
          style={{ background: 'rgba(20,21,35,0.99)', borderTop: '1px solid rgba(255,255,255,0.08)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
          {links.map(l => {
            const on = isOn(l);
            return (
              <Link key={l.href} href={l.href} onClick={e => goTab(e, l)}
                className="flex-1 py-3 text-center text-xs font-medium"
                style={{ color: on ? '#ddd6fe' : 'var(--muted)', borderTop: on ? '2px solid #a78bfa' : '2px solid transparent' }}>
                {l.label}
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
