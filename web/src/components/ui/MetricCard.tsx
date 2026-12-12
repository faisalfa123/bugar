import React from 'react';

interface MetricCardProps {
  label: string;
  value: string;
  unit?: string;
  deltaText?: string;
  deltaTone?: 'positive' | 'negative' | 'neutral';
  sparkline?: number[];
  progressPct: number;
  targetText: string;
  accentTone?: 'primary' | 'secondary' | 'tertiary';
  action?: React.ReactNode;
  onClick?: () => void;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  unit,
  deltaText,
  deltaTone = 'neutral',
  sparkline,
  progressPct,
  targetText,
  accentTone = 'primary',
  action,
  onClick,
}) => {
  const strokeColor =
    accentTone === 'secondary'
      ? 'var(--secondary)'
      : accentTone === 'tertiary'
      ? 'var(--tertiary)'
      : 'var(--primary-graphic)';

  const deltaClass =
    deltaTone === 'positive'
      ? 'bg-success-soft text-success'
      : deltaTone === 'negative'
      ? 'bg-danger-soft text-danger'
      : 'bg-surface-2 text-ink-2';

  const clampedPct = Math.max(0, Math.min(100, Math.round(progressPct)));

  const renderSparkline = () => {
    const pts = sparkline && sparkline.length >= 2 ? sparkline : [0, 0];
    const max = Math.max(...pts, 1);
    const min = Math.min(...pts, 0);
    const span = Math.max(max - min, 1);
    const w = 140;
    const h = 36;
    const coords = pts.map((v, i) => {
      const x = (i / (pts.length - 1)) * (w - 8) + 4;
      const y = h - 6 - ((v - min) / span) * (h - 12);
      return [x, y] as const;
    });
    const lineD = coords
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(' ');
    const areaD = `${lineD} L ${coords[coords.length - 1][0].toFixed(1)} ${h} L ${coords[0][0].toFixed(1)} ${h} Z`;
    const last = coords[coords.length - 1];
    const hasData = pts.some((v) => v > 0);
    const gradId = `spark-${label.replace(/[^a-zA-Z0-9]/g, '')}-${accentTone}`;

    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-9 overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity={hasData ? '0.24' : '0.06'} />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaD} fill={`url(#${gradId})`} />
        <path
          d={lineD}
          fill="none"
          stroke={hasData ? strokeColor : 'var(--line-strong)'}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {hasData && (
          <circle
            cx={last[0]}
            cy={last[1]}
            r="3.2"
            fill={strokeColor}
            stroke="var(--surface)"
            strokeWidth="1.5"
          />
        )}
      </svg>
    );
  };

  const content = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold text-ink-2 leading-snug">{label}</span>
        {action}
      </div>

      <div className="mt-1.5 flex items-baseline gap-1 flex-wrap">
        <span className="text-xl sm:text-2xl font-extrabold text-ink tabular-nums tracking-tight">
          {value}
        </span>
        {unit && <span className="text-xs font-medium text-ink-2">{unit}</span>}
      </div>

      {deltaText && (
        <div className="mt-1.5">
          <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full ${deltaClass}`}>
            {deltaText}
          </span>
        </div>
      )}

      <div className="mt-2.5">{renderSparkline()}</div>

      <div className="mt-1.5">
        <div className="w-full h-1.5 rounded-full bg-surface-3 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${clampedPct}%`, backgroundColor: strokeColor }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-1 text-xs">
          <span className="text-ink-2 truncate">{targetText}</span>
          <span className="font-bold text-ink tabular-nums shrink-0">{clampedPct}%</span>
        </div>
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="card-surface rounded-2xl p-4 text-left w-full flex flex-col justify-between hover:border-line-strong transition-colors"
      >
        {content}
      </button>
    );
  }

  return (
    <div className="card-surface rounded-2xl p-4 flex flex-col justify-between">
      {content}
    </div>
  );
};
