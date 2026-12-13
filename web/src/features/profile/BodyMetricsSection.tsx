import React, { useMemo, useState } from 'react';
import { Scales, Check } from '@phosphor-icons/react';
import { UserProfile, BodyMetricLog } from '../../types';
import { calculateBodyFatPct } from '../../engine/mastermindEngine';
import { getLocalDateStr } from '../../hooks/useBugarData';
import { TrendChart, TrendPoint } from '../../components/ui/TrendChart';
import { ProgressRow } from '../../components/ui/ProgressRow';

interface BodyMetricsSectionProps {
  profile: UserProfile;
  bodyMetrics: BodyMetricLog[];
  onSaveBodyMetric: (metric: BodyMetricLog) => void;
}

function getBmiCategory(bmi: number) {
  if (bmi < 18.5) return { label: 'Berat Kurang', cls: 'bg-warning-soft text-warning' };
  if (bmi < 25) return { label: 'Berat Ideal', cls: 'bg-success-soft text-success' };
  if (bmi < 30) return { label: 'Berlebih', cls: 'bg-warning-soft text-warning' };
  return { label: 'Obesitas', cls: 'bg-danger-soft text-danger' };
}

export const BodyMetricsSection: React.FC<BodyMetricsSectionProps> = ({
  profile,
  bodyMetrics,
  onSaveBodyMetric,
}) => {
  const [weightInput, setWeightInput] = useState(String(profile.weight_kg));
  const [neckInput, setNeckInput] = useState('');
  const [waistInput, setWaistInput] = useState('');
  const [hipInput, setHipInput] = useState('');
  const [savedMsg, setSavedMsg] = useState(false);

  const weightVal = parseFloat(weightInput) || profile.weight_kg;
  const heightM = profile.height_cm / 100;
  const bmi = heightM > 0 ? weightVal / (heightM * heightM) : 0;
  const bmiInfo = getBmiCategory(bmi);

  const neckNum = parseFloat(neckInput);
  const waistNum = parseFloat(waistInput);
  const hipNum = parseFloat(hipInput);
  const hasTapeMeasurements = neckNum > 0 && waistNum > 0;
  const bodyFat = hasTapeMeasurements
    ? calculateBodyFatPct(
        profile.gender,
        profile.height_cm,
        neckNum,
        waistNum,
        hipNum > 0 ? hipNum : undefined
      )
    : null;

  const weightPoints: TrendPoint[] = useMemo(() => {
    return bodyMetrics.map((m) => {
      const [y, mo, d] = m.date.split('-').map(Number);
      const dt = new Date(y, (mo || 1) - 1, d || 1);
      return {
        date: m.date,
        label: dt.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
        value: m.weight_kg,
      };
    });
  }, [bodyMetrics]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(weightInput);
    if (Number.isNaN(w) || w <= 0) return;

    onSaveBodyMetric({
      id: `metric-${Date.now()}`,
      user_id: profile.id,
      date: getLocalDateStr(),
      weight_kg: w,
      neck_cm: neckNum > 0 ? neckNum : undefined,
      waist_cm: waistNum > 0 ? waistNum : undefined,
      hip_cm: hipNum > 0 ? hipNum : undefined,
      bmi: Math.round(bmi * 10) / 10,
      body_fat_pct: bodyFat ?? undefined,
      updated_at: Date.now(),
    });
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2500);
  };

  return (
    <div className="space-y-4">
      <section className="card-surface rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-primary-soft text-brand-on-soft flex items-center justify-center shrink-0">
              <Scales size={20} weight="bold" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-ink">Berat & Kondisi Tubuh</h3>
              <p className="text-xs text-ink-2">Tinggi badan tercatat {profile.height_cm} cm</p>
            </div>
          </div>

          <span className={`text-xs font-bold px-3 py-1 rounded-full ${bmiInfo.cls}`}>
            {bmiInfo.label}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="p-3 rounded-xl bg-surface-2">
            <p className="text-xs text-ink-2">Berat</p>
            <p className="text-lg font-extrabold text-ink tabular-nums mt-0.5">
              {weightVal.toFixed(1)} kg
            </p>
          </div>
          <div className="p-3 rounded-xl bg-surface-2">
            <p className="text-xs text-ink-2">Indeks BMI</p>
            <p className="text-lg font-extrabold text-ink tabular-nums mt-0.5">
              {bmi > 0 ? bmi.toFixed(1) : '-'}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-surface-2">
            <p className="text-xs text-ink-2">Lemak Tubuh</p>
            <p className="text-lg font-extrabold text-ink tabular-nums mt-0.5">
              {bodyFat !== null ? `${bodyFat.toFixed(1)}%` : 'Isi lingkar'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 pt-2 border-t border-line">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label htmlFor="bm-weight" className="block text-xs font-bold text-ink mb-1">
                Berat Badan (kg) *
              </label>
              <input
                id="bm-weight"
                type="number"
                step="0.1"
                min="25"
                max="300"
                required
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border border-line text-base sm:text-sm font-bold text-ink tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="bm-neck" className="block text-xs font-bold text-ink-2 mb-1">
                Leher (cm)
              </label>
              <input
                id="bm-neck"
                type="number"
                step="0.5"
                min="0"
                placeholder="Opsional"
                value={neckInput}
                onChange={(e) => setNeckInput(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border border-line text-base sm:text-sm font-bold text-ink tabular-nums placeholder:font-normal placeholder:text-ink-3"
              />
            </div>
            <div>
              <label htmlFor="bm-waist" className="block text-xs font-bold text-ink-2 mb-1">
                Pinggang (cm)
              </label>
              <input
                id="bm-waist"
                type="number"
                step="0.5"
                min="0"
                placeholder="Opsional"
                value={waistInput}
                onChange={(e) => setWaistInput(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border border-line text-base sm:text-sm font-bold text-ink tabular-nums placeholder:font-normal placeholder:text-ink-3"
              />
            </div>
            <div>
              <label htmlFor="bm-hip" className="block text-xs font-bold text-ink-2 mb-1">
                Pinggul (cm)
              </label>
              <input
                id="bm-hip"
                type="number"
                step="0.5"
                min="0"
                placeholder="Opsional"
                value={hipInput}
                onChange={(e) => setHipInput(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border border-line text-base sm:text-sm font-bold text-ink tabular-nums placeholder:font-normal placeholder:text-ink-3"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <Check size={16} weight="bold" aria-hidden="true" />
            <span>{savedMsg ? 'Pengukuran Tersimpan' : 'Catat Pengukuran Hari Ini'}</span>
          </button>
        </form>
      </section>

      <TrendChart
        title="Perkembangan berat badan"
        unit="kg"
        primaryLabel="Berat badan"
        points={weightPoints}
        emptyMessage="Belum ada riwayat timbangan. Catat berat badan hari ini untuk mulai melihat grafik perkembangan."
      />

      {bodyMetrics.length > 0 && (
        <section className="card-surface rounded-2xl p-4 sm:p-5">
          <h3 className="text-base font-extrabold text-ink mb-2">Riwayat Pengukuran</h3>
          <div className="divide-y divide-line">
            {[...bodyMetrics].reverse().slice(0, 8).map((m) => (
              <ProgressRow
                key={m.id}
                title={`${m.weight_kg.toFixed(1)} kg`}
                subtitle={`${m.date} · BMI ${m.bmi}${m.body_fat_pct ? ` · Lemak ${m.body_fat_pct}%` : ''}`}
                rightPrimary={`${m.weight_kg.toFixed(1)} kg`}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
