import React, { useState, useMemo } from 'react';

export interface TrendPoint {
  date: string;
  label: string;
  value: number;
  secondaryValue?: number;
}

interface TrendChartProps {
  title: string;
  unit: string;
  primaryLabel: string;
  secondaryLabel?: string;
  points: TrendPoint[];
  emptyMessage: string;
}

export const TrendChart: React.FC<TrendChartProps> = ({
  title,
  unit,
  primaryLabel,
  secondaryLabel,
  points,
  emptyMessage,
}) => {
  const [range, setRange] = useState<'7d' | '30d' | 'all'>('7d');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const visiblePoints = useMemo(() => {
    if (range === '7d') return points.slice(-7);
    if (range === '30d') return points.slice(-30);
    return points;
  }, [points, range]);

  const hasEnoughData = visiblePoints.some((p) => p.value > 0 || (p.secondaryValue ?? 0) > 0);

  const width = 320;
  const height = 148;
  const padX = 12;
  const padTop = 14;
  const padBottom = 22;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;

  const allVals = visiblePoints.flatMap((p) =>
    secondaryLabel ? [p.value, p.secondaryValue ?? 0] : [p.value]
  );
  const maxVal = Math.max(...allVals, 10);
  const minVal = Math.min(...allVals, 0);
  const span = Math.max(maxVal - minVal, 1);

  const getCoords = (getter: (p: TrendPoint) => number) =>
    visiblePoints.map((p, idx) => {
      const x =
        visiblePoints.length === 1
          ? padX + innerW / 2
          : padX + (idx / (visiblePoints.length - 1)) * innerW;
      const y = padTop + innerH - ((getter(p) - minVal) / span) * innerH;
      return { x, y, point: p, val: getter(p) };
    });

  const primaryCoords = getCoords((p) => p.value);
  const secondaryCoords = secondaryLabel ? getCoords((p) => p.secondaryValue ?? 0) : [];

  const toPath = (coords: { x: number; y: number }[]) =>
    coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');

  const primaryPath = toPath(primaryCoords);
  const primaryArea =
    primaryCoords.length > 0
      ? `${primaryPath} L ${primaryCoords[primaryCoords.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${primaryCoords[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : '';

  const activeIndex =
    selectedIdx !== null && selectedIdx < visiblePoints.length
      ? selectedIdx
      : visiblePoints.length - 1;
  const activePoint = visiblePoints[activeIndex];

  const chartId = `trend-${title.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <section className="card-surface rounded-2xl p-4 sm:p-5" aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-base font-bold text-ink tracking-tight">{title}</h3>
          {hasEnoughData && activePoint && (
            <p className="text-xs text-ink-2 mt-0.5 tabular-nums">
              {activePoint.label}:{' '}
              <strong className="text-ink font-semibold">
                {Math.round(activePoint.value).toLocaleString('id-ID')} {unit}
              </strong>
              {secondaryLabel && activePoint.secondaryValue !== undefined && (
                <span>
                  {' '}
                  • {secondaryLabel}:{' '}
                  <strong className="text-secondary font-semibold">
                    {Math.round(activePoint.secondaryValue).toLocaleString('id-ID')} {unit}
                  </strong>
                </span>
              )}
            </p>
          )}
        </div>

        <div className="inline-flex rounded-xl bg-surface-2 p-1 gap-1" role="group" aria-label="Rentang waktu grafik">
          {[
            { id: '7d', label: '7H' },
            { id: '30d', label: '30H' },
            { id: 'all', label: 'Semua' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setRange(opt.id as '7d' | '30d' | 'all');
                setSelectedIdx(null);
              }}
              className={`min-h-[36px] min-w-[44px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                range === opt.id
                  ? 'bg-primary-soft text-brand-on-soft font-bold'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {!hasEnoughData ? (
        <div className="rounded-xl bg-surface-2 px-4 py-8 text-center">
          <p className="text-sm text-ink-2">{emptyMessage}</p>
        </div>
      ) : (
        <>
          <div className="w-full overflow-hidden">
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-40">
              <defs>
                <linearGradient id={chartId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--primary-graphic)" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="var(--primary-graphic)" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {[0.25, 0.5, 0.75, 1].map((frac) => {
                const y = padTop + innerH * frac;
                return (
                  <line
                    key={frac}
                    x1={padX}
                    x2={width - padX}
                    y1={y}
                    y2={y}
                    stroke="var(--line-2)"
                    strokeWidth="1"
                  />
                );
              })}

              {primaryArea && <path d={primaryArea} fill={`url(#${chartId})`} />}

              {secondaryCoords.length > 1 && (
                <path
                  d={toPath(secondaryCoords)}
                  fill="none"
                  stroke="var(--secondary)"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {primaryCoords.length > 1 && (
                <path
                  d={primaryPath}
                  fill="none"
                  stroke="var(--primary-graphic)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {primaryCoords.map((c, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <g key={c.point.date}>
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={isSelected ? 4.5 : 3}
                      fill={isSelected ? 'var(--primary-graphic)' : 'var(--surface)'}
                      stroke="var(--primary-graphic)"
                      strokeWidth="2"
                    />
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r="14"
                      fill="transparent"
                      className="cursor-pointer"
                      onClick={() => setSelectedIdx(idx)}
                    />
                  </g>
                );
              })}

              {visiblePoints.map((p, idx) => {
                const showTick =
                  visiblePoints.length <= 7 ||
                  idx === 0 ||
                  idx === visiblePoints.length - 1 ||
                  idx === Math.floor(visiblePoints.length / 2);
                if (!showTick) return null;
                const x =
                  visiblePoints.length === 1
                    ? padX + innerW / 2
                    : padX + (idx / (visiblePoints.length - 1)) * innerW;
                return (
                  <text
                    key={p.date}
                    x={x}
                    y={height - 4}
                    textAnchor={idx === 0 ? 'start' : idx === visiblePoints.length - 1 ? 'end' : 'middle'}
                    fontSize="10"
                    fill="var(--ink-2)"
                  >
                    {p.label}
                  </text>
                );
              })}
            </svg>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-ink-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-1 rounded-full bg-brand-graphic inline-block" aria-hidden="true" />
              {primaryLabel}
            </span>
            {secondaryLabel && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-1 rounded-full bg-secondary inline-block" aria-hidden="true" />
                {secondaryLabel}
              </span>
            )}
          </div>
        </>
      )}
    </section>
  );
};
