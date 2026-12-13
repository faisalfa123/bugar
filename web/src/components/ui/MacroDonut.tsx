import React, { useEffect, useState } from 'react';
import { useCountUp } from '../../hooks/useCountUp';

interface MacroDonutProps {
  calories: number;
  targetCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export const MacroDonut: React.FC<MacroDonutProps> = ({
  calories,
  targetCalories,
  proteinG,
  carbsG,
  fatG,
}) => {
  const [fillFactor, setFillFactor] = useState(0);

  useEffect(() => {
    setFillFactor(0);
    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setFillFactor(1);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [calories, proteinG, carbsG, fatG]);

  const animCalories = useCountUp(calories, 560);
  const animProtein = useCountUp(proteinG, 520);
  const animCarbs = useCountUp(carbsG, 520);
  const animFat = useCountUp(fatG, 520);

  const protCal = proteinG * 4;
  const carbCal = carbsG * 4;
  const fatCal = fatG * 9;
  const totalMacroCal = protCal + carbCal + fatCal;

  const r = 44;
  const circ = 2 * Math.PI * r;

  const protLen = totalMacroCal > 0 ? (protCal / totalMacroCal) * circ * fillFactor : 0;
  const carbLen = totalMacroCal > 0 ? (carbCal / totalMacroCal) * circ * fillFactor : 0;
  const fatLen = totalMacroCal > 0 ? (fatCal / totalMacroCal) * circ * fillFactor : 0;

  return (
    <div className="card-surface rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-5 animate-pop-in">
      <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90" role="img" aria-label="Proporsi makronutrisi hari ini">
          <circle
            cx="56"
            cy="56"
            r={r}
            fill="none"
            stroke="var(--surface-3)"
            strokeWidth="12"
          />
          {totalMacroCal > 0 && (
            <>
              <circle
                cx="56"
                cy="56"
                r={r}
                fill="none"
                stroke="var(--secondary)"
                strokeWidth="12"
                strokeDasharray={`${protLen} ${circ}`}
                strokeDashoffset={0}
                style={{
                  transition: 'stroke-dasharray 680ms cubic-bezier(0.22, 1, 0.36, 1), stroke-dashoffset 680ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
              <circle
                cx="56"
                cy="56"
                r={r}
                fill="none"
                stroke="var(--tertiary)"
                strokeWidth="12"
                strokeDasharray={`${carbLen} ${circ}`}
                strokeDashoffset={-protLen}
                style={{
                  transition: 'stroke-dasharray 680ms cubic-bezier(0.22, 1, 0.36, 1), stroke-dashoffset 680ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
              <circle
                cx="56"
                cy="56"
                r={r}
                fill="none"
                stroke="var(--primary-graphic)"
                strokeWidth="12"
                strokeDasharray={`${fatLen} ${circ}`}
                strokeDashoffset={-(protLen + carbLen)}
                style={{
                  transition: 'stroke-dasharray 680ms cubic-bezier(0.22, 1, 0.36, 1), stroke-dashoffset 680ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
            </>
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
          <span className="text-lg font-extrabold text-ink tabular-nums leading-none">
            {Math.round(animCalories).toLocaleString('id-ID')}
          </span>
          <span className="text-[11px] font-medium text-ink-2 mt-1">
            dari {Math.round(targetCalories).toLocaleString('id-ID')} kkal
          </span>
        </div>
      </div>

      <div className="flex-1 w-full grid grid-cols-3 gap-2.5">
        <div className="p-3 rounded-xl bg-surface-2 stagger-item" style={{ '--stagger-i': 0 } as React.CSSProperties}>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-secondary shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-ink-2">Protein</span>
          </div>
          <p className="text-base font-extrabold text-ink tabular-nums mt-1">
            {Math.round(animProtein)} g
          </p>
          <p className="text-[11px] text-ink-2 tabular-nums">
            {totalMacroCal > 0 ? Math.round((protCal / totalMacroCal) * 100) : 0}%
          </p>
        </div>

        <div className="p-3 rounded-xl bg-surface-2 stagger-item" style={{ '--stagger-i': 1 } as React.CSSProperties}>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-tertiary shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-ink-2">Karbo</span>
          </div>
          <p className="text-base font-extrabold text-ink tabular-nums mt-1">
            {Math.round(animCarbs)} g
          </p>
          <p className="text-[11px] text-ink-2 tabular-nums">
            {totalMacroCal > 0 ? Math.round((carbCal / totalMacroCal) * 100) : 0}%
          </p>
        </div>

        <div className="p-3 rounded-xl bg-surface-2 stagger-item" style={{ '--stagger-i': 2 } as React.CSSProperties}>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-brand-graphic shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-ink-2">Lemak</span>
          </div>
          <p className="text-base font-extrabold text-ink tabular-nums mt-1">
            {Math.round(animFat)} g
          </p>
          <p className="text-[11px] text-ink-2 tabular-nums">
            {totalMacroCal > 0 ? Math.round((fatCal / totalMacroCal) * 100) : 0}%
          </p>
        </div>
      </div>
    </div>
  );
};
