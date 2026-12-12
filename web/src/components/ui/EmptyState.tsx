import React from 'react';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}) => {
  return (
    <div className="card-surface rounded-2xl px-6 py-10 text-center max-w-md mx-auto">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-primary-soft text-brand-on-soft flex items-center justify-center">
        {icon}
      </div>
      <h3 className="text-lg font-extrabold text-ink mt-4">{title}</h3>
      <p className="text-sm text-ink-2 mt-1.5 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm transition-colors inline-flex items-center justify-center"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
