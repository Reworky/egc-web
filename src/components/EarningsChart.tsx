'use client';

import { useEffect, useMemo, useState } from 'react';
import { api, Submission } from '@/lib/api';

const RANGES = [7, 30, 90] as const;
const MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

/** Дата из истории «дд.мм.гггг чч:мм» → начало того дня; null, если формат другой. */
function dayOf(value: string | null | undefined): number | null {
  const m = value?.match(/^(\d{2})\.(\d{2})\.(\d{4})/);
  return m ? new Date(+m[3], +m[2] - 1, +m[1]).getTime() : null;
}

/** Линия по точкам со сглаженными изгибами (середины отрезков как узлы). */
function smooth(pts: [number, number][]): string {
  if (pts.length < 2) return '';
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    d += ` Q ${pts[i][0]} ${pts[i][1]} ${mx} ${my}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L ${last[0]} ${last[1]}`;
}

/** «Заработок по дням»: EXC, начисленные за выполненные квесты (подтверждённые заявки из истории игрока). Данные те же, что во вкладке «Заработок». */
export default function EarningsChart() {
  const [subs, setSubs] = useState<Submission[] | null>(null);
  const [range, setRange] = useState<(typeof RANGES)[number]>(30);
  useEffect(() => { api.submissions().then(setSubs).catch(() => setSubs([])); }, []);

  const { values, days, total } = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const start = today.getTime() - (range - 1) * 86400000;
    const byDay = new Map<number, number>();
    for (const s of subs ?? []) {
      if (s.status !== 'APPROVED') continue;
      const t = dayOf(s.updatedAt || s.createdAt);
      if (t === null || t < start) continue;
      const exc = Math.max(0, s.rewardCoins - (s.rubUnits ?? 0));
      byDay.set(t, (byDay.get(t) ?? 0) + exc);
    }
    const days = Array.from({ length: range }, (_, i) => start + i * 86400000);
    const values = days.map(d => byDay.get(d) ?? 0);
    return { values, days, total: values.reduce((a, b) => a + b, 0) };
  }, [subs, range]);

  const W = 600, H = 150, PAD = 6;
  const max = Math.max(...values, 1);
  const pts: [number, number][] = values.map((v, i) => [
    PAD + (i * (W - PAD * 2)) / Math.max(values.length - 1, 1),
    H - PAD - (v / max) * (H - PAD * 2),
  ]);
  const label = (t: number) => { const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };

  return (
    <div className="hm-panel pf-chart">
      <div className="pf-chart-head">
        <div>
          <div className="pf-lbl">Заработок за квесты по дням</div>
          <div className="pf-num">{subs === null ? '—' : `${total.toLocaleString('ru')} EXC`}</div>
        </div>
        <div className="pf-range" role="tablist" aria-label="Период">
          {RANGES.map(r => (
            <button key={r} type="button" className={r === range ? 'on' : ''} onClick={() => setRange(r)}>{r}д</button>
          ))}
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="pf-chart-svg" role="img" aria-label="График заработка EXC по дням">
        {[0.25, 0.5, 0.75].map(f => <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} className="pf-grid" vectorEffect="non-scaling-stroke" />)}
        <path d={smooth(pts)} className="pf-line-path" fill="none" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="pf-chart-x">
        <span>{label(days[0])}</span><span>{label(days[Math.floor(days.length / 2)])}</span><span>{label(days[days.length - 1])}</span>
      </div>
    </div>
  );
}
