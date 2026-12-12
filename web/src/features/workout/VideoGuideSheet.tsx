import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SpeakerHigh,
  SpeakerSlash,
  CheckCircle,
  Warning,
  Info,
} from '@phosphor-icons/react';
import { ExerciseGuide } from '../../data/exerciseGuides';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { MuscleHeatmap } from '../../components/MuscleHeatmap';
import { audioSynth } from '../../services/audioSynth';

interface VideoGuideSheetProps {
  guide: ExerciseGuide | null;
  onClose: () => void;
}

export const VideoGuideSheet: React.FC<VideoGuideSheetProps> = ({ guide, onClose }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<0.5 | 1 | 1.5>(1);
  const [soundOn, setSoundOn] = useState(false);
  const [detailTab, setDetailTab] = useState<'steps' | 'mistakes' | 'muscles'>('steps');

  useEffect(() => {
    if (!guide) return;
    setIsPlaying(true);
    setSpeed(1);
    setDetailTab('steps');
  }, [guide]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.playbackRate = speed;
    if (isPlaying) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }, [speed, isPlaying, guide]);

  // Optional tempo metronome
  useEffect(() => {
    if (!guide || !soundOn || !isPlaying) return;
    const ms = Math.round(1500 / speed);
    const id = setInterval(() => {
      audioSynth.playCountdownTick();
    }, ms);
    return () => clearInterval(id);
  }, [guide, soundOn, isPlaying, speed]);

  if (!guide) return null;

  return (
    <BottomSheet
      isOpen={Boolean(guide)}
      onClose={onClose}
      title={guide.name}
      subtitle={`${guide.category} · Tingkat ${guide.difficulty} · Tempo ${guide.tempo}`}
      maxWidthClass="sm:max-w-xl"
    >
      <div className="space-y-4">
        {/* Local MP4 Video Player */}
        <div className="rounded-2xl overflow-hidden bg-surface-2 border border-line">
          <video
            ref={videoRef}
            src={guide.videoUrl}
            poster={guide.posterUrl}
            width={640}
            height={360}
            autoPlay
            loop
            muted
            playsInline
            className="w-full aspect-video object-cover bg-black"
          />

          <div className="p-3 flex flex-wrap items-center justify-between gap-2 bg-surface">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? 'Jeda video panduan' : 'Putar video panduan'}
                className="min-h-[44px] px-3.5 rounded-xl bg-brand text-white font-bold text-xs inline-flex items-center gap-1.5"
              >
                {isPlaying ? <Pause size={15} weight="fill" aria-hidden="true" /> : <Play size={15} weight="fill" aria-hidden="true" />}
                <span>{isPlaying ? 'Jeda' : 'Putar'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSoundOn((s) => !s)}
                aria-label={soundOn ? 'Matikan suara ketukan tempo' : 'Nyalakan suara ketukan tempo'}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${
                  soundOn
                    ? 'bg-primary-soft border-brand text-brand-on-soft'
                    : 'bg-surface-2 border-line text-ink-2'
                }`}
              >
                {soundOn ? <SpeakerHigh size={15} weight="bold" aria-hidden="true" /> : <SpeakerSlash size={15} aria-hidden="true" />}
                <span>Tempo</span>
              </button>
            </div>

            <div className="inline-flex rounded-xl bg-surface-2 p-1 gap-1" role="group" aria-label="Kecepatan putar video">
              {([0.5, 1, 1.5] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setSpeed(spd)}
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
              <h4 className="text-xs font-extrabold uppercase tracking-wide text-brand-text mb-2">
                Urutan Gerakan
              </h4>
              <ol className="space-y-2">
                {guide.executionSteps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-ink">
                    <CheckCircle size={18} weight="fill" className="text-brand-text shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{step}</span>
                  </li>
                ))}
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
