'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';

/** Строка шага от бота: «значок текст: сумма». Номер-эмодзи превращаем в цифру в кружке, у последнего до «Взять» - флаг. */
function parse(line: string, last: boolean) {
  const space = line.indexOf(' ');
  const sum = line.lastIndexOf(':');
  const icon = line.slice(0, space);
  const number = /^\d/.test(icon) ? icon[0] : null;
  return {
    mark: number ? (last ? '🏁' : number) : icon,
    title: line.slice(space + 1, sum > space ? sum : undefined),
    sum: sum > space ? line.slice(sum + 1).trim() : '',
  };
}

/** «0 ₽», «0 GRAM», «0 ⭐» - шаг без награды: сумма может быть в любой валюте игрока. */
const free = (sum: string) => !/[1-9]/.test(sum);

function Timeline({ steps, how }: { steps: string[]; how?: string[] }) {
  // Одна награда за всю игру - выделяем последний шаг как цель; у игр с этапами суммы стоят у каждого оплачиваемого шага
  const single = steps.slice(0, -1).every(line => free(parse(line, false).sum));
  return (
    <ol className="hg-tl">
      {steps.map((line, i) => {
        const last = single && i === steps.length - 1;
        const step = parse(line, last);
        return (
          <li key={line} className={last ? 'goal' : free(step.sum) ? '' : 'paid'}>
            <i>{step.mark}</i>
            <div><span>{step.title}</span>{how?.[i] && <p>{how[i]}</p>}</div>
            <b>{step.sum}</b>
          </li>
        );
      })}
    </ol>
  );
}

/** Шаги и «Как выполнить»: на телефоне раскрывается в карточке, на компьютере открывается окном поверх неё. */
export default function GuideSteps({ steps, how }: { steps: string[]; how: string[] }) {
  const [open, setOpen] = useState<'inline' | 'popup' | null>(null);
  const toggle = () => setOpen(open ? null : window.matchMedia('(min-width: 768px)').matches ? 'popup' : 'inline');
  return (
    <>
      <h2 className="hg-h">Что нужно сделать</h2>
      <Timeline steps={steps} />
      <button type="button" className="hg-how" aria-expanded={!!open} onClick={toggle}>
        Как выполнить <span aria-hidden="true">{open === 'inline' ? '▴' : '▾'}</span>
      </button>
      {open === 'inline' && <Timeline steps={steps} how={how} />}
      {open === 'popup' && createPortal(
        <div className="hg-overlay" onClick={() => setOpen(null)}>
          <div className="hg-window" role="dialog" aria-modal="true" aria-label="Как выполнить" onClick={e => e.stopPropagation()}>
            <div className="hg-head"><h2 className="hg-h">Как выполнить</h2><button type="button" aria-label="Закрыть" onClick={() => setOpen(null)}>✕</button></div>
            <Timeline steps={steps} how={how} />
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
