import type { MouseEvent } from 'react';

/** Клик по карточке квеста на странице «Квесты» открывает окно поверх списка. Новая вкладка, Ctrl/Cmd-клик и другие страницы работают как обычная ссылка. */
export function openQuestFromClick(e: MouseEvent, id: number | string) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (window.location.pathname !== '/quests') return;
  e.preventDefault();
  window.dispatchEvent(new CustomEvent('egc:open-quest', { detail: String(id) }));
}
