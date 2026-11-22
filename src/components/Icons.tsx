/** Небольшой набор линейных иконок вместо эмодзи: один стиль, цвет берут из текста. */
const PATHS: Record<string, React.ReactNode> = {
  check: <><circle cx="12" cy="12" r="9" /><path d="m8.5 12.5 2.5 2.5 4.5-5" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5V12l3 2" /></>,
  cross: <><circle cx="12" cy="12" r="9" /><path d="m9 9 6 6M15 9l-6 6" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
};

export function Icon({ name, size = 18 }: { name: keyof typeof PATHS; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}>
      {PATHS[name]}
    </svg>
  );
}

/** Оценка звёздами (SVG): закрашенные и контурные. */
export function StarRating({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="rv-stars" role="img" aria-label={`Оценка ${value} из 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"
          fill={i < value ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"
          style={{ opacity: i < value ? 1 : 0.35 }}>
          <path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.2 6L12 16.9 6.5 19.8l1.2-6L3.2 9.6l6.1-.8L12 3.2z" />
        </svg>
      ))}
    </span>
  );
}
