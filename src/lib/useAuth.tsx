'use client';

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError, UserProfile, warmUp, isWebToken } from './api';

interface AuthState {
  user: UserProfile | null;
  loading: boolean;
  login: (tgData: Record<string, unknown>) => Promise<void>;
  /** Вход по токену, полученному через бота (без виджета Telegram и кодов подтверждения). */
  loginWithToken: (token: string) => Promise<void>;
  logout: () => void;
  /** Тихо перечитать профиль: после покупки, вывода или отмены заявки балансы в шапке и на странице обновляются сразу. */
  refresh: () => void;
  error: string | null;
}

const AuthContext = createContext<AuthState | null>(null);

/** Одно состояние входа на весь сайт: меню, главная и закрытые разделы видят одного и того же игрока. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    // Ссылка из бота ?login=КОД (17.12.2026): код уже подтверждён за игрока, получаем токен сразу и стираем код из адреса
    const params = new URLSearchParams(window.location.search);
    const magic = params.get('login');
    if (magic) {
      params.delete('login');
      const clean = window.location.pathname + (params.size ? `?${params}` : '') + window.location.hash;
      window.history.replaceState(null, '', clean);
    }
    const magicLogin: Promise<void> = magic
      ? api.webLoginPoll(magic).then(r => { if (r.status === 'ok' && r.token) localStorage.setItem('egc_token', r.token); }).catch(() => {})
      : Promise.resolve();

    // Токен стираем только когда сервер сказал, что вход недействителен (401/403) или профиля нет (404).
    // Раньше его стирала любая ошибка: во время перезапуска бота (502) все игроки «разлогинивались».
    // При временном сбое пробуем ещё раз через пару секунд и токен сохраняем.
    const load = (retry: boolean): Promise<UserProfile | null> =>
      api.profile().catch((e: unknown) => {
        if (e instanceof ApiError && [401, 403, 404].includes(e.status)) {
          localStorage.removeItem('egc_token');
          return null;
        }
        if (retry) return new Promise<UserProfile | null>(r => setTimeout(r, 2500)).then(() => load(false));
        return null;
      });

    magicLogin.then(() => {
      let token = localStorage.getItem('egc_token');
      if (token && !isWebToken(token)) { localStorage.removeItem('egc_token'); token = null; } // старый токен без права тратить рубли: войти заново через бота
      return token ? load(true) : null;
    }).then(p => {
      if (!alive) return;
      setUser(p);
      setLoading(false);
      if (p) warmUp();
    });

    // Токен истёк посреди сессии (401 на любом запросе игрока): показываем вход
    const onUnauthorized = () => setUser(null);
    window.addEventListener('egc:unauthorized', onUnauthorized);
    return () => { alive = false; window.removeEventListener('egc:unauthorized', onUnauthorized); };
  }, []);

  const login = useCallback(async (tgData: Record<string, unknown>) => {
    try {
      setError(null);
      const res = await api.authTelegram(tgData);
      if (!res.token) { setError('Не удалось войти. Попробуй ещё раз.'); return; }
      localStorage.setItem('egc_token', res.token);
      try {
        setUser(await api.profile());
        warmUp();
      } catch (e) {
        localStorage.removeItem('egc_token');
        throw e;
      }
    } catch (e: unknown) {
      if (e instanceof ApiError && e.status === 404) {
        setError('Профиль ещё не создан: открой бота, пройди регистрацию и войди снова.');
      } else if (e instanceof ApiError && e.status >= 500) {
        setError('Сервер временно недоступен (идёт обновление). Попробуй через минуту.');
      } else {
        setError('Не удалось войти. Попробуй ещё раз.');
      }
    }
  }, []);

  const loginWithToken = useCallback(async (token: string) => {
    try {
      setError(null);
      localStorage.setItem('egc_token', token);
      setUser(await api.profile());
      warmUp();
    } catch (e: unknown) {
      localStorage.removeItem('egc_token');
      setError(e instanceof ApiError && e.status >= 500
        ? 'Сервер временно недоступен (идёт обновление). Попробуй через минуту.'
        : 'Не удалось войти. Попробуй ещё раз.');
    }
  }, []);

  const refresh = useCallback(() => {
    if (!localStorage.getItem('egc_token')) return;
    api.profile().then(p => setUser(p)).catch(() => { /* временный сбой: останутся прежние цифры, следующее действие обновит */ });
  }, []);

  const router = useRouter();
  const logout = useCallback(() => {
    localStorage.removeItem('egc_token');
    setUser(null);
    // После выхода - на главную, а не на гостевую версию закрытого раздела
    router.replace('/');
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithToken, logout, refresh, error }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth нужно вызывать внутри AuthProvider');
  return ctx;
}
