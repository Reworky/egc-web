import type { ReactNode } from 'react';

/** Текст квеста с кликабельными ссылками (в инструкциях спонсорских квестов ссылки идут прямо в тексте). Переносы строк сохраняются стилем. */
export default function QuestText({ text }: { text: string | null | undefined }): ReactNode {
  if (!text) return null;
  const parts = text.split(/(https?:\/\/[^\s<>"']+)/);
  return (
    <>
      {parts.map((part, i) =>
        /^https?:\/\//.test(part)
          ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="qs-link">{part.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a>
          : part,
      )}
    </>
  );
}
