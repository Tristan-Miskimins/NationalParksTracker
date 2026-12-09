import { useRef } from 'react';

const STAR = 'M12 2.6l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.3l-5.9 3.2 1.3-6.5-4.9-4.6 6.6-.8z';

interface Props {
  value: number | null | undefined;
  onChange?: (v: number) => void;
  size?: number;
  className?: string;
}

/** 1–5 stars with half-star precision. Tap or drag across to set. */
export default function StarRating({ value, onChange, size = 22, className }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const v = value || 0;
  const fromX = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    const raw = Math.ceil(((clientX - r.left) / r.width) * 10) / 2;
    return Math.min(5, Math.max(0.5, raw));
  };
  const interactive = !!onChange;
  return (
    <div
      ref={ref}
      className={`stars ${interactive ? 'stars-input' : ''} ${className || ''}`}
      role={interactive ? 'slider' : 'img'}
      aria-label={`${v} out of 5 stars`}
      aria-valuemin={0.5}
      aria-valuemax={5}
      aria-valuenow={v}
      tabIndex={interactive ? 0 : -1}
      onKeyDown={(e) => {
        if (!onChange) return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') onChange(Math.min(5, v + 0.5));
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') onChange(Math.max(0.5, v - 0.5));
      }}
      onPointerDown={(e) => {
        if (!onChange) return;
        (e.target as Element).setPointerCapture?.(e.pointerId);
        onChange(fromX(e.clientX));
      }}
      onPointerMove={(e) => { if (onChange && e.buttons) onChange(fromX(e.clientX)); }}
      style={{ touchAction: interactive ? 'none' : undefined }}
    >
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, v - i));
        return (
          <svg key={i} width={size} height={size} viewBox="0 0 24 24">
            <defs>
              <clipPath id={`c${i}-${fill}`}><rect width={24 * fill} height="24" /></clipPath>
            </defs>
            <path d={STAR} className="star-bg" />
            {fill > 0 && <path d={STAR} className="star-fg" clipPath={`url(#c${i}-${fill})`} />}
          </svg>
        );
      })}
    </div>
  );
}

export function fmtScore(n: number | null | undefined) {
  return n == null ? '–' : (Math.round(n * 10) / 10).toFixed(1);
}
