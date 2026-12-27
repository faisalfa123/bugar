import React, { useEffect, useState } from 'react';
import {
  Play,
  Pause,
  Metronome,
  CheckCircle,
  Warning,
  Info,
} from '@phosphor-icons/react';
import { ExerciseGuide } from '../../data/exerciseGuides';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { MuscleHeatmap } from '../../components/MuscleHeatmap';
import { ExerciseStepAnimator } from './ExerciseStepAnimator';
import { audioSynth } from '../../services/audioSynth';

interface VideoGuideSheetProps {
  guide: ExerciseGuide | null;
  onClose: () => void;
}

export const VideoGuideSheet: React.FC<VideoGuideSheetProps> = ({ guide, onClose }) => {
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<0.5 | 1 | 1.5>(1);
  const [soundOn, setSoundOn] = useState(false);
  const [detailTab, setDetailTab] = useState<'steps' | 'mistakes' | 'muscles'>('steps');
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [seekCounter, setSeekCounter] = useState(0);

  useEffect(() => {
    if (!guide) return;
    setIsPlaying(true);
    setSpeed(1);
    setDetailTab('steps');
    setActiveStepIdx(0);
    setSeekCounter((c) => c + 1);
  }, [guide]);

  // Optional audio metronome synchronized with playback speed
  useEffect(() => {
    if (!guide || !soundOn || !isPlaying) return;
    const ms = Math.round(1500 / speed);
    const id = setInterval(() => {
      audioSynth.playCountdownTick();
    }, ms);
    return () => clearInterval(id);
  }, [guide, soundOn, isPlaying, speed]);

  if (!guide) return null;

  const handleSelectStep = (idx: number) => {
    setActiveStepIdx(idx);
    setSeekCounter((c) => c + 1);
  };

  return (
    <BottomSheet
      isOpen={Boolean(guide)}
      onClose={onClose}
      title={guide.name}
      subtitle={`${guide.category} · Tingkat ${guide.difficulty} · Tempo ${guide.tempo}`}
      maxWidthClass="sm:max-w-xl"
    >
      <div className="space-y-4">
        {/* Interactive Step-Synced SVG Exercise Guide */}
        <div className="rounded-2xl overflow-hidden bg-surface-2 border border-line">
          <ExerciseStepAnimator
            guide={guide}
            isPlaying={isPlaying}
            speed={speed}
            activeStepIdx={activeStepIdx}
            seekCounter={seekCounter}
            onActiveStepChange={setActiveStepIdx}
            onSelectStep={handleSelectStep}
          />

          <div className="p-3 flex flex-wrap items-center justify-between gap-2 bg-surface border-t border-line">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? 'Jeda peragaan gerakan' : 'Putar peragaan gerakan'}
                className="min-h-[44px] px-3.5 rounded-xl bg-brand text-white font-bold text-xs inline-flex items-center gap-1.5"
              >
                {isPlaying ? (
                  <Pause size={15} weight="fill" aria-hidden="true" />
                ) : (
                  <Play size={15} weight="fill" aria-hidden="true" />
                )}
                <span>{isPlaying ? 'Jeda' : 'Putar'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSoundOn((s) => !s)}
                aria-pressed={soundOn}
                aria-label={soundOn ? 'Matikan suara metronom' : 'Nyalakan suara metronom'}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                  soundOn
                    ? 'bg-primary-soft border-brand text-brand-on-soft'
                    : 'bg-surface-2 border-line text-ink-2 hover:text-ink'
                }`}
              >
                <Metronome size={16} weight={soundOn ? 'fill' : 'regular'} aria-hidden="true" />
                <span>Metronom</span>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    soundOn ? 'bg-brand animate-pulse' : 'bg-ink-3'
                  }`}
                  aria-hidden="true"
                />
              </button>
            </div>

            <div className="inline-flex rounded-xl bg-surface-2 p-1 gap-1" role="group" aria-label="Kecepatan animasi gerakan">
              {([0.5, 1, 1.5] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setSpeed(spd)}
                  aria-pressed={speed === spd}
                  className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold tabular-nums ${
                    speed === spd ? 'bg-ink text-surface' : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="text-sm text-ink-2 leading-relaxed">{guide.description}</p>

        {/* Sub-tabs for instructions vs muscles */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-surface-2" role="tablist">
          {[
            { id: 'steps', label: 'Cara Gerak' },
            { id: 'mistakes', label: 'Hindari' },
            { id: 'muscles', label: 'Otot Aktif' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={detailTab === tab.id}
              onClick={() => setDetailTab(tab.id as 'steps' | 'mistakes' | 'muscles')}
              className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                detailTab === tab.id
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {detailTab === 'steps' && (
          <div className="space-y-4">
            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-wide text-ink-2 mb-2">
                Posisi Awal
              </h4>
              <ol className="space-y-2">
                {guide.setupSteps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-ink">
                    <span className="w-6 h-6 rounded-full bg-surface-2 text-ink font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-extrabold uppercase tracking-wide text-brand-text">
                  Urutan Gerakan
                </h4>
                <span className="text-[11px] text-ink-2 font-medium">
                  Ketuk langkah untuk melihat peragaan
                </span>
              </div>
              <ol className="space-y-2">
                {guide.executionSteps.map((step, i) => {
                  const isActive = i === activeStepIdx;
                  return (
                    <li key={i}>
                      <button
                        type="button"
                        onClick={() => handleSelectStep(i)}
                        aria-current={isActive ? 'step' : undefined}
                        className={`w-full min-h-[44px] p-2.5 rounded-xl border text-left flex items-start gap-2.5 text-sm transition-colors ${
                          isActive
                            ? 'bg-primary-soft border-brand ring-1 ring-brand text-ink font-semibold'
                            : 'bg-surface border-line text-ink hover:bg-surface-2'
                        }`}
                      >
                        <CheckCircle
                          size={18}
                          weight={isActive ? 'fill' : 'regular'}
                          className={`shrink-0 mt-0.5 ${
                            isActive ? 'text-brand' : 'text-ink-3'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="flex-1 leading-snug">{step}</span>
                        {isActive && (
                          <span className="px-2 py-0.5 rounded-full bg-brand text-white text-[10px] font-extrabold uppercase tracking-wide shrink-0">
                            Aktif
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        )}

        {detailTab === 'mistakes' && (
          <div className="space-y-4">
            <div className="space-y-2">
              {guide.commonMistakes.map((m, i) => (
                <div key={i} className="p-3 rounded-xl bg-danger-soft text-ink text-sm flex items-start gap-2.5">
                  <Warning size={18} weight="fill" className="text-danger shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{m}</span>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wide text-secondary">
                Tips Tambahan
              </h4>
              {guide.proTips.map((tip, i) => (
                <div key={i} className="p-3 rounded-xl bg-secondary-soft text-ink text-sm flex items-start gap-2.5">
                  <Info size={18} weight="fill" className="text-secondary shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{tip}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {detailTab === 'muscles' && (
          <div className="py-2 card-soft rounded-2xl p-4">
            <MuscleHeatmap
              primaryMuscles={guide.primaryMuscles}
              secondaryMuscles={guide.secondaryMuscles}
            />
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
