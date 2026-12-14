import type { Medication, PillColor, PillShape } from '../types';

export const PILL_SHAPES: { value: Exclude<PillShape, ''>; label: string }[] = [
  { value: '원형', label: '둥근 알약' },
  { value: '타원형', label: '타원형 알약' },
  { value: '캡슐', label: '캡슐' },
  { value: '반알', label: '반 알 (조각)' },
  { value: '가루약', label: '가루약 (포)' },
  { value: '물약', label: '물약·시럽' },
  { value: '연고·안약', label: '연고·안약' },
];

export const PILL_COLORS: {
  value: Exclude<PillColor, ''>;
  fill: string;
  border: string;
  ink: string;
}[] = [
  { value: '하양', fill: '#FFFFFF', border: '#B8B0A6', ink: '#3B352F' },
  { value: '노랑', fill: '#FDE68A', border: '#D9A026', ink: '#6B4605' },
  { value: '주황', fill: '#FDBA74', border: '#D97222', ink: '#6B2F06' },
  { value: '분홍', fill: '#FBCFE8', border: '#DB6CA6', ink: '#7A1C4E' },
  { value: '빨강', fill: '#FCA5A5', border: '#CF4545', ink: '#781818' },
  { value: '초록', fill: '#A7F3D0', border: '#2E9E6B', ink: '#125236' },
  { value: '파랑', fill: '#BAE6FD', border: '#388CC4', ink: '#10496E' },
  { value: '갈색', fill: '#D6B69C', border: '#8F6342', ink: '#4A2E1B' },
  { value: '투명', fill: '#F1F5F9', border: '#94A3B8', ink: '#334155' },
];

export function getPillColorStyle(color?: PillColor) {
  return (
    PILL_COLORS.find((c) => c.value === color) || PILL_COLORS[0]
  );
}

export function formatPillDescription(med: Pick<Medication, 'pill_color' | 'pill_shape' | 'pill_imprint'>): string {
  const parts: string[] = [];
  if (med.pill_color) parts.push(`${med.pill_color}색`);
  if (med.pill_shape) {
    const label = PILL_SHAPES.find((s) => s.value === med.pill_shape)?.label || med.pill_shape;
    parts.push(label);
  }
  if (med.pill_imprint) parts.push(`표시: "${med.pill_imprint}"`);
  return parts.join(' · ');
}

interface PillVisualBadgeProps {
  shape?: PillShape;
  color?: PillColor;
  imprint?: string;
  size?: 'sm' | 'md';
}

/**
 * 인간 의약품 식별정보처럼 색깔·모양·적힌 글자(각인)를 직관적인 그림으로 보여줍니다.
 */
export function PillVisualBadge({
  shape = '원형',
  color = '하양',
  imprint = '',
  size = 'md',
}: PillVisualBadgeProps) {
  const c = getPillColorStyle(color);
  const shortImprint = imprint.trim().slice(0, 6);
  const boxCls =
    size === 'sm'
      ? 'w-12 h-10 text-[9px]'
      : 'w-16 h-12 text-[10px]';

  if (shape === '가루약') {
    return (
      <div
        className={`${boxCls} rounded-xl border-2 flex flex-col items-center justify-center font-extrabold shrink-0 select-none px-1`}
        style={{
          backgroundColor: c.fill,
          borderColor: c.border,
          color: c.ink,
          borderStyle: 'dashed',
        }}
        title={imprint || '가루약'}
      >
        <span className="leading-none">가루포</span>
        {shortImprint && (
          <span className="mt-0.5 truncate max-w-full opacity-90">{shortImprint}</span>
        )}
      </div>
    );
  }

  if (shape === '물약') {
    return (
      <div
        className={`${boxCls} rounded-xl border-2 flex flex-col items-center justify-center font-extrabold shrink-0 select-none`}
        style={{ backgroundColor: c.fill, borderColor: c.border, color: c.ink }}
      >
        <span className="text-sm leading-none">🧴</span>
        <span className="leading-tight mt-0.5 truncate max-w-full px-1">
          {shortImprint || '물약'}
        </span>
      </div>
    );
  }

  if (shape === '연고·안약') {
    return (
      <div
        className={`${boxCls} rounded-xl border-2 flex flex-col items-center justify-center font-extrabold shrink-0 select-none`}
        style={{ backgroundColor: c.fill, borderColor: c.border, color: c.ink }}
      >
        <span className="text-sm leading-none">💧</span>
        <span className="leading-tight mt-0.5 truncate max-w-full px-1">
          {shortImprint || '연고'}
        </span>
      </div>
    );
  }

  if (shape === '캡슐') {
    return (
      <div
        className={`${boxCls} flex items-center justify-center shrink-0 select-none`}
      >
        <div
          className="w-full h-7 rounded-full border-2 overflow-hidden flex items-center relative shadow-xs"
          style={{ borderColor: c.border }}
        >
          <div className="w-1/2 h-full" style={{ backgroundColor: c.fill }} />
          <div className="w-1/2 h-full bg-white" />
          <span
            className="absolute inset-0 flex items-center justify-center font-black tracking-tight px-1 truncate"
            style={{ color: c.ink }}
          >
            {shortImprint || '캡슐'}
          </span>
        </div>
      </div>
    );
  }

  if (shape === '타원형') {
    return (
      <div className={`${boxCls} flex items-center justify-center shrink-0 select-none`}>
        <div
          className="w-full h-7 rounded-full border-2 flex items-center justify-center font-black px-1.5 truncate shadow-xs"
          style={{ backgroundColor: c.fill, borderColor: c.border, color: c.ink }}
        >
          {shortImprint || '—'}
        </div>
      </div>
    );
  }

  if (shape === '반알') {
    return (
      <div className={`${boxCls} flex items-center justify-center shrink-0 select-none`}>
        <div
          className="w-11 h-6 rounded-t-full border-2 flex items-center justify-center font-black px-1 truncate shadow-xs"
          style={{ backgroundColor: c.fill, borderColor: c.border, color: c.ink }}
        >
          {shortImprint || '반알'}
        </div>
      </div>
    );
  }

  // Default: 원형 알약
  const circleDim = size === 'sm' ? 'w-9 h-9' : 'w-11 h-11';
  return (
    <div className={`${boxCls} flex items-center justify-center shrink-0 select-none`}>
      <div
        className={`${circleDim} rounded-full border-2 flex items-center justify-center font-black px-1 truncate shadow-xs`}
        style={{ backgroundColor: c.fill, borderColor: c.border, color: c.ink }}
      >
        {shortImprint || '—'}
      </div>
    </div>
  );
}
