'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

/** Подписка на канал клуба прямо в квесте: открыть канал, нажать «Я подписался», квест берётся сразу. */
export default function ChannelGate({ onDone }: { onDone: () => void }) {
  const [prompt, setPrompt] = useState<{ url: string; manualApproval?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { api.clubChannelPrompt().then(setPrompt).catch(() => setError('Не удалось загрузить ссылку на канал. Обнови страницу.')); }, []);

  async function check() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.clubChannelCheck();
      if (res.success) onDone(); else setError(res.message);
    } catch {
      setError('Нет ответа от сервера. Проверь интернет и попробуй ещё раз.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="qs-hint">
      <b>Подпишись на канал клуба</b>
      <span>Подписываясь, ты принимаешь правила клуба.{prompt?.manualApproval ? ' Заявку на вступление проверит админ, обычно недолго.' : ''}</span>
      {prompt?.url
        ? <a className="hm-btn hm-btn-ghost" href={prompt.url} target="_blank" rel="noopener noreferrer">Открыть канал</a>
        : <button className="hm-btn hm-btn-ghost" disabled>Открыть канал</button>}
      <button className="hm-btn hm-btn-main" disabled={busy} onClick={check}>{busy ? 'Проверяем...' : 'Я подписался'}</button>
      {error && <div className="qs-message">{error}</div>}
    </div>
  );
}
