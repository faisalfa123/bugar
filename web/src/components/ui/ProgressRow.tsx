import React, { useEffect, useState } from 'react';

interface ProgressRowProps {
  icon?: React.ReactNode;
  title: string;
  subtitle: string;
  rightPrimary: string;
  rightSecondary?: string;
  progressPct?: number;
  trailingAction?: React.ReactNode;
  onClick?: () => void;
}

export const ProgressRow: React.FC<ProgressRowProps> = ({
  icon,
  title,
  subtitle,
  rightPrimary,
  rightSecondary,
  progressPct,
  trailingAction,
  onClick,
}) => {
  const [animatedWidth, setAnimatedWidth] = useState(0);

  useEffect(() => {
    if (progressPct === undefined) return;
    setAnimatedWidth(0);
    const target = Math.max(0, Math.min(100, progressPct));
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setAnimatedWidth(target);
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [progressPct]);

  const inner = (
    <div className="w-full">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {icon && (
            <div className="w-10 h-10 rounded-full bg-surface-2 text-ink flex items-center justify-center shrink-0">
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink truncate">{title}</p>
            <p className="text-xs text-ink-2 truncate">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="text-right">
            <p className="text-sm font-extrabold text-ink tabular-nums">{rightPrimary}</p>
            {rightSecondary && (
              <p className="text-xs text-ink-2 tabular-nums">{rightSecondary}</p>
            )}
          </div>
          {trailingAction}
        </div>
      </div>

      {progressPct !== undefined && (
        <div className="mt-2.5 w-full h-1.5 rounded-full bg-surface-3 overflow-hidden">
          <div
            className="h-full rounded-full bg-brand-graphic"
            style={{
              width: `${animatedWidth}%`,
              transition: 'width 620ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />
        </div>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full text-left py-3 px-1 rounded-xl hover:bg-surface-2/70 btn-press min-h-[44px]"
      >
        {inner}
      </button>
    );
  }

  return <div className="py-3">{inner}</div>;
};
