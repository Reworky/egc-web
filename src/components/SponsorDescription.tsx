import QuestText from '@/components/QuestText';

const SPONSOR_HEADINGS = ['Что ты получаешь:', 'Награда за квест:', 'Как это работает:'];

/** Блоки текста через пустую строку (как splitQuestBlocks в боте): если текст начинается с номера шага (1), блок начинается только с номера. */
export function splitQuestBlocks(text: string | null | undefined): { head: string; body: string }[] {
  if (!text || !text.trim()) return [];
  const numbered = /^\d[ .)]/.test(text.trim());
  const parts = text.split(numbered ? /\n\s*\n(?=\d[ .)])/ : /\n\s*\n/);
  return parts.map(b => b.trim()).filter(Boolean).map(b => {
    const i = b.indexOf('\n');
    return i < 0 ? { head: b, body: '' } : { head: b.slice(0, i), body: b.slice(i + 1) };
  });
}

/** Раскрывающаяся цитата, как в карточке бота: свёрнута до заголовка, нажатие раскрывает. */
function Quote({ title, children, open }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details className="qs-quote" open={open}>
      <summary>{title}</summary>
      <div>{children}</div>
    </details>
  );
}

type Node = { t: 'p'; text: string } | { t: 'q'; title: string; text: string };

/** Описание спонсорского квеста: блоки «Что ты получаешь» / «Награда за квест» / «Как это работает» раскрываются, как в боте.
 *  У партнёрской миссии (mission) пустой хвостовой заголовок «Как это работает:» убираем: вместо него заголовки шагов и условия цитатами. */
const REWARD_HEADINGS = ['Что ты получаешь:', 'Награда за квест:'];

export default function SponsorDescription({ text, mission, instruction, requirements, part = 'all' }: {
  part?: 'all' | 'rewards' | 'details';
  text: string | null | undefined;
  mission: boolean;
  instruction: string | null | undefined;
  requirements: string | null | undefined;
}) {
  const lines = (text || '').split('\n');
  const nodes: Node[] = [];
  let plain: string[] = [];
  const flush = () => { if (plain.join('').trim()) nodes.push({ t: 'p', text: plain.join('\n').trim() }); plain = []; };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (SPONSOR_HEADINGS.includes(line)) {
      flush();
      const body: string[] = [];
      let j = i + 1;
      while (j < lines.length && lines[j].trim() !== '') { body.push(lines[j]); j++; }
      if (!(mission && body.length === 0 && line === 'Как это работает:')) nodes.push({ t: 'q', title: line, text: body.join('\n') });
      i = j - 1;
    } else {
      plain.push(lines[i]);
    }
  }
  flush();
  const steps = mission ? splitQuestBlocks(instruction) : [];
  const conds = mission ? splitQuestBlocks(requirements) : [];

  // В окне квеста блоки про награду уходят во вкладку «Награды» (раскрытыми), всё остальное остаётся в «Деталях»
  if (part === 'rewards') {
    const rw = nodes.filter(n => n.t === 'q' && REWARD_HEADINGS.includes(n.title) && n.text);
    if (rw.length === 0) return null;
    return (
      <div className="qs-sponsor">
        {rw.map((n, i) => n.t === 'q' && <Quote key={i} title={n.title} open><QuestText text={n.text} /></Quote>)}
      </div>
    );
  }
  const shown = part === 'details' ? nodes.filter(n => !(n.t === 'q' && REWARD_HEADINGS.includes(n.title))) : nodes;

  return (
    <div className="qs-sponsor">
      {shown.map((n, i) => n.t === 'p'
        ? <p key={i} className="qs-text"><QuestText text={n.text} /></p>
        : n.text ? <Quote key={i} title={n.title}><QuestText text={n.text} /></Quote> : null)}
      {steps.length > 0 && <Quote title="Как это работает:">{steps.map(b => b.head).join('\n')}</Quote>}
      {conds.map((c, i) => <Quote key={`c${i}`} title={c.head}><QuestText text={c.body} /></Quote>)}
    </div>
  );
}
