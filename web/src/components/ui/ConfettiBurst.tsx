import React from 'react';

interface ConfettiPiece {
  tx: string;
  ty: string;
  rot: string;
  color: string;
  size: number;
  delay: string;
}

const PIECES: ConfettiPiece[] = [
  { tx: '-88px', ty: '-74px', rot: '-210deg', color: 'var(--primary)', size: 8, delay: '0ms' },
  { tx: '-56px', ty: '-98px', rot: '160deg', color: 'var(--secondary)', size: 7, delay: '30ms' },
  { tx: '-24px', ty: '-108px', rot: '-140deg', color: 'var(--tertiary)', size: 9, delay: '50ms' },
  { tx: '18px', ty: '-112px', rot: '220deg', color: 'var(--warning)', size: 8, delay: '20ms' },
  { tx: '58px', ty: '-94px', rot: '-190deg', color: 'var(--primary)', size: 7, delay: '45ms' },
  { tx: '92px', ty: '-70px', rot: '240deg', color: 'var(--success)', size: 8, delay: '15ms' },
  { tx: '-105px', ty: '-28px', rot: '180deg', color: 'var(--tertiary)', size: 6, delay: '60ms' },
  { tx: '104px', ty: '-32px', rot: '-175deg', color: 'var(--secondary)', size: 7, delay: '55ms' },
  { tx: '-72px', ty: '24px', rot: '150deg', color: 'var(--warning)', size: 6, delay: '40ms' },
  { tx: '76px', ty: '22px', rot: '-160deg', color: 'var(--primary)', size: 7, delay: '35ms' },
  { tx: '-38px', ty: '-66px', rot: '130deg', color: 'var(--success)', size: 6, delay: '70ms' },
  { tx: '42px', ty: '-64px', rot: '-130deg', color: 'var(--tertiary)', size: 6, delay: '65ms' },
];

export const ConfettiBurst: React.FC = () => {
  return (
    <div
      className="pointer-events-none relative w-full h-4 flex items-center justify-center overflow-visible"
      aria-hidden="true"
    >
      {PIECES.map((p, idx) => (
        <span
          key={idx}
          className="absolute rounded-sm animate-confetti-piece"
          style={
            {
              width: `${p.size}px`,
              height: `${p.size}px`,
              backgroundColor: p.color,
              animationDelay: p.delay,
              '--tx': p.tx,
              '--ty': p.ty,
              '--rot': p.rot,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};
