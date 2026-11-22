'use client';

import { useEffect, useRef } from 'react';

interface TelegramUser {
  id: number;
  first_name: string;
  username?: string;
  photo_url?: string;
  auth_date: number;
  hash: string;
}

declare global {
  interface Window {
    onTelegramAuth?: (user: TelegramUser) => void;
  }
}

export default function TelegramLoginButton({
  botUsername,
  onAuth,
}: {
  botUsername: string;
  onAuth: (user: Record<string, unknown>) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const onAuthRef = useRef(onAuth);
  useEffect(() => { onAuthRef.current = onAuth; }, [onAuth]);

  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    // Telegram Login Widget ожидает глобальный колбэк
    window.onTelegramAuth = (user: TelegramUser) => onAuthRef.current(user as unknown as Record<string, unknown>);

    const script = document.createElement('script');
    script.src = 'https://telegram.org/js/telegram-widget.js?22';
    script.setAttribute('data-telegram-login', botUsername);
    script.setAttribute('data-size', 'large');
    script.setAttribute('data-onauth', 'onTelegramAuth(user)');
    script.setAttribute('data-request-access', 'write');
    script.async = true;
    box.appendChild(script);

    return () => { delete window.onTelegramAuth; box.replaceChildren(); };
  }, [botUsername]);

  return <div ref={ref} />;
}
