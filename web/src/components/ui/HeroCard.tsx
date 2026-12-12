import React from 'react';

interface HeroCardProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  badgeText?: string;
  metrics: { label: string; value: string }[];
  actionLabel?: string;
  onAction?: () => void;
}

export const HeroCard: React.FC<HeroCardProps> = ({
  eyebrow,
  title,
  subtitle,
  badgeText,
  metrics,
  actionLabel,
  onAction,
}) => {
  return (
    <section
      className="rounded-2xl p-5 text-white relative overflow-hidden"
      style={{
        background: 'linear-gradient(135deg, #D93B16 0%, #B92D0D 100%)',
      }}
      aria-label={title}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-white/90">{eyebrow}</span>
        {badgeText && (
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-black/25 text-white">
            {badgeText}
          </span>
        )}
      </div>

      <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white mt-2">
        {title}
      </h2>
      {subtitle && (
        <p className="text-sm text-white/90 mt-0.5">{subtitle}</p>
      )}

      <div className="mt-4 p-3.5 rounded-xl bg-black/20 grid grid-cols-3 gap-2">
        {metrics.map((m, idx) => (
          <div key={idx} className="min-w-0">
            <p className="text-base sm:text-lg font-extrabold text-white tabular-nums truncate">
              {m.value}
            </p>
            <p className="text-xs text-white/90 truncate">{m.label}</p>
          </div>
        ))}
      </div>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-white text-[#B92D0D] hover:bg-white/95 active:scale-[0.99] font-bold text-sm transition-colors inline-flex items-center justify-center"
        >
          {actionLabel}
        </button>
      )}
    </section>
  );
};
