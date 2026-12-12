import React from 'react';

interface BugarLogoProps {
  compact?: boolean;
}

export const BugarLogo: React.FC<BugarLogoProps> = ({ compact = false }) => {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className="w-8 h-8 rounded-lg bg-brand flex items-center justify-center shrink-0"
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
          <path
            d="M3 13h3.8l2.1-5.5 3.1 9.5 2.6-6 1.7 2H21"
            stroke="#FFFFFF"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!compact && (
        <span className="text-lg font-extrabold tracking-tight text-ink">
          BUGAR
        </span>
      )}
    </div>
  );
};
