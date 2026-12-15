'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QuestView from '@/components/QuestView';
import './quest-modal.css';

const readId = () => (typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('quest'));

/** Окно квеста поверх списка. Адрес становится /quests?quest=ID: на него можно дать ссылку, «Назад» и Esc закрывают окно. */
export default function QuestModal({ onClosed }: { onClosed: () => void }) {
  const [id, setId] = useState<string | null>(null);

  useEffect(() => {
    const open = (e: Event) => {
      const next = (e as CustomEvent<string>).detail;
      const url = new URL(window.location.href);
      url.searchParams.set('quest', next);
      window.history.pushState({ egcModal: true }, '', url);
      setId(next);
    };
    const pop = () => setId(readId());
    const first = setTimeout(pop, 0);
    window.addEventListener('egc:open-quest', open);
    window.addEventListener('popstate', pop);
    return () => { clearTimeout(first); window.removeEventListener('egc:open-quest', open); window.removeEventListener('popstate', pop); };
  }, []);

  function close() {
    if (window.history.state?.egcModal) window.history.back();
    else {
      const url = new URL(window.location.href);
      url.searchParams.delete('quest');
      window.history.replaceState(null, '', url);
      setId(null);
    }
    onClosed();
  }

  useEffect(() => {
    if (!id) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', key);
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', key); document.documentElement.style.overflow = ''; document.body.style.overflow = ''; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!id) return null;
  // Через портал в body: блок страницы имеет свой слой, и подвал иначе рисуется поверх окна
  return createPortal(
    <div className="qm-back" onClick={close}>
      <div className="qm-box" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
        <button type="button" className="qm-x" aria-label="Закрыть" onClick={close}>×</button>
        <div className="qm-scroll"><QuestView key={id} id={id} modal onClose={close} /></div>
      </div>
    </div>,
    document.body,
  );
}
