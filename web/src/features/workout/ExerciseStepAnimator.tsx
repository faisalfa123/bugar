import React, { useEffect, useRef, useState } from 'react';
import { ExerciseAnimationType, ExerciseGuide } from '../../data/exerciseGuides';

interface ExerciseStepAnimatorProps {
  guide: ExerciseGuide;
  isPlaying: boolean;
  speed: 0.5 | 1 | 1.5;
  activeStepIdx: number;
  seekCounter: number;
  onActiveStepChange: (idx: number) => void;
  onSelectStep: (idx: number) => void;
}

interface Vec2 {
  x: number;
  y: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

const COLOR_BODY = 'var(--ink)';
const COLOR_BACK = 'var(--ink-3)';
const COLOR_BRAND = 'var(--primary-graphic)';
const COLOR_ACCENT = 'var(--secondary)';
const COLOR_SURFACE = 'var(--surface)';

function Limb({
  a,
  b,
  width = 12,
  color = COLOR_BODY,
  opacity = 1,
}: {
  a: Vec2;
  b: Vec2;
  width?: number;
  color?: string;
  opacity?: number;
}) {
  return (
    <line
      x1={a.x}
      y1={a.y}
      x2={b.x}
      y2={b.y}
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={opacity}
    />
  );
}

function JointDot({ p, r = 4, color = COLOR_SURFACE }: { p: Vec2; r?: number; color?: string }) {
  return <circle cx={p.x} cy={p.y} r={r} fill={color} stroke={COLOR_BRAND} strokeWidth={1.8} />;
}

function Head({ c, r = 13, dir = 1 }: { c: Vec2; r?: number; dir?: number }) {
  return (
    <g>
      <circle cx={c.x} cy={c.y} r={r} fill={COLOR_BODY} />
      {/* Subtle gaze dot so orientation is unambiguous */}
      <circle cx={c.x + dir * (r * 0.42)} cy={c.y - 1.5} r={2.2} fill={COLOR_SURFACE} />
    </g>
  );
}

function Floor({ y = 216 }: { y?: number }) {
  return (
    <g>
      <line x1={38} y1={y} x2={442} y2={y} stroke="var(--line-strong)" strokeWidth={2.5} strokeLinecap="round" />
      <rect x={92} y={y - 5} width={296} height={7} rx={3.5} fill={COLOR_BRAND} opacity={0.18} />
    </g>
  );
}

function MotionArrow({
  x1,
  y1,
  x2,
  y2,
  color = COLOR_BRAND,
  dashed = false,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color?: string;
  dashed?: boolean;
}) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const angle = Math.atan2(dy, dx);
  const head = 8;
  const ax = x2 - head * Math.cos(angle - Math.PI / 6);
  const ay = y2 - head * Math.sin(angle - Math.PI / 6);
  const bx = x2 - head * Math.cos(angle + Math.PI / 6);
  const by = y2 - head * Math.sin(angle + Math.PI / 6);
  return (
    <g stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <line x1={x1} y1={y1} x2={x2} y2={y2} strokeDasharray={dashed ? '5 4' : undefined} />
      <polyline points={`${ax},${ay} ${x2},${y2} ${bx},${by}`} />
    </g>
  );
}

function renderPushup(step: number, p: number) {
  // depth 0 = high plank, 1 = bottom (3-5 cm from mat)
  let depth = 0;
  if (step === 0) depth = easeInOut(p) * 0.8;
  else if (step === 1) depth = lerp(0.55, 0.72, Math.sin(p * Math.PI));
  else if (step === 2) depth = 0.96 + Math.sin(p * Math.PI * 2) * 0.03;
  else depth = lerp(0.95, 0.0, easeInOut(p));

  const foot: Vec2 = { x: 112, y: 204 };
  const hand: Vec2 = { x: 320, y: 206 };
  const shoulder: Vec2 = { x: lerp(304, 314, depth), y: lerp(112, 174, depth) };
  const hip: Vec2 = { x: lerp(212, 214, depth), y: lerp(156, 188, depth) };
  const elbow: Vec2 = {
    x: lerp(312, 286, depth),
    y: lerp(158, 162, depth),
  };
  const head: Vec2 = { x: shoulder.x + 26, y: shoulder.y - 10 };

  return (
    <g>
      <Floor y={214} />
      {/* Straight spine alignment guide */}
      <line
        x1={foot.x - 6}
        y1={foot.y - 12}
        x2={head.x + 4}
        y2={head.y - 6}
        stroke={COLOR_ACCENT}
        strokeWidth={1.8}
        strokeDasharray="6 5"
        opacity={0.75}
      />
      {/* Far arm & leg */}
      <Limb a={{ x: shoulder.x - 6, y: shoulder.y + 4 }} b={{ x: elbow.x - 8, y: elbow.y + 2 }} width={10} color={COLOR_BACK} opacity={0.55} />
      <Limb a={{ x: elbow.x - 8, y: elbow.y + 2 }} b={{ x: hand.x - 6, y: hand.y }} width={9} color={COLOR_BACK} opacity={0.55} />
      <Limb a={{ x: hip.x - 4, y: hip.y + 2 }} b={{ x: foot.x - 4, y: foot.y - 2 }} width={12} color={COLOR_BACK} opacity={0.55} />
      {/* Main body */}
      <Limb a={foot} b={hip} width={14} color={COLOR_BODY} />
      <Limb a={hip} b={shoulder} width={16} color={COLOR_BODY} />
      <Limb a={shoulder} b={elbow} width={11} color={COLOR_BODY} />
      <Limb a={elbow} b={hand} width={10} color={COLOR_BODY} />
      <Head c={head} r={12.5} dir={1} />
      {/* Hands & feet anchors */}
      <line x1={hand.x - 2} y1={hand.y + 2} x2={hand.x + 14} y2={hand.y + 2} stroke={COLOR_BODY} strokeWidth={7} strokeLinecap="round" />
      <line x1={foot.x - 4} y1={foot.y - 10} x2={foot.x + 2} y2={foot.y + 5} stroke={COLOR_BODY} strokeWidth={8} strokeLinecap="round" />
      {/* Step-specific cues */}
      {step === 0 && <MotionArrow x1={356} y1={108} x2={356} y2={166} />}
      {step === 1 && (
        <g>
          <path d={`M ${elbow.x - 20} ${elbow.y - 10} A 22 22 0 0 0 ${elbow.x + 14} ${elbow.y + 18}`} fill="none" stroke={COLOR_BRAND} strokeWidth={2.5} />
          <JointDot p={elbow} r={5} />
          <text x={elbow.x - 46} y={elbow.y - 14} fill={COLOR_BRAND} fontSize={12} fontWeight={800}>45°</text>
        </g>
      )}
      {step === 2 && (
        <g>
          <rect x={286} y={196} width={52} height={14} rx={7} fill={COLOR_BRAND} opacity={0.2 + Math.sin(p * Math.PI * 2) * 0.12} />
          <text x={242} y={142} fill={COLOR_BRAND} fontSize={12} fontWeight={800} textAnchor="middle">Tahan 3–5 cm</text>
          <MotionArrow x1={296} y1={182} x2={296} y2={208} color={COLOR_ACCENT} dashed />
        </g>
      )}
      {step === 3 && <MotionArrow x1={356} y1={168} x2={356} y2={106} />}
    </g>
  );
}

function renderPullup(step: number, p: number) {
  let pull = 0; // 0 = dead hang, 1 = chin over bar
  if (step === 0) pull = easeInOut(p) * 0.16;
  else if (step === 1) pull = lerp(0.12, 0.92, easeInOut(p));
  else if (step === 2) pull = 1.0 - Math.sin(p * Math.PI * 2) * 0.02;
  else pull = lerp(0.95, 0.02, easeInOut(p));

  const barY = 58;
  const shoulderY = lerp(118, 72, pull);
  const hipY = shoulderY + 58;
  const kneeY = hipY + 40;
  const ankleY = kneeY + 34;

  const lHand: Vec2 = { x: 202, y: barY };
  const rHand: Vec2 = { x: 278, y: barY };
  const lShoulder: Vec2 = { x: 218, y: shoulderY };
  const rShoulder: Vec2 = { x: 262, y: shoulderY };
  const lElbow: Vec2 = { x: lerp(206, 188, pull), y: lerp(88, 100, pull) };
  const rElbow: Vec2 = { x: lerp(274, 292, pull), y: lerp(88, 100, pull) };
  const head: Vec2 = { x: 240, y: shoulderY - 22 };

  return (
    <g>
      {/* Pull-up bar frame */}
      <line x1={120} y1={barY} x2={360} y2={barY} stroke="var(--ink-2)" strokeWidth={7} strokeLinecap="round" />
      <line x1={140} y1={barY} x2={140} y2={228} stroke="var(--line-strong)" strokeWidth={4} />
      <line x1={340} y1={barY} x2={340} y2={228} stroke="var(--line-strong)" strokeWidth={4} />
      {/* Torso */}
      <rect x={218} y={shoulderY} width={44} height={58} rx={18} fill={COLOR_BODY} />
      {/* Arms */}
      <Limb a={lShoulder} b={lElbow} width={11} color={COLOR_BODY} />
      <Limb a={lElbow} b={lHand} width={10} color={COLOR_BODY} />
      <Limb a={rShoulder} b={rElbow} width={11} color={COLOR_BODY} />
      <Limb a={rElbow} b={rHand} width={10} color={COLOR_BODY} />
      {/* Legs slightly crossed hollow body */}
      <Limb a={{ x: 229, y: hipY - 4 }} b={{ x: 230, y: kneeY }} width={13} color={COLOR_BODY} />
      <Limb a={{ x: 230, y: kneeY }} b={{ x: 244, y: ankleY }} width={11} color={COLOR_BODY} />
      <Limb a={{ x: 251, y: hipY - 4 }} b={{ x: 250, y: kneeY }} width={13} color={COLOR_BACK} opacity={0.75} />
      <Limb a={{ x: 250, y: kneeY }} b={{ x: 236, y: ankleY }} width={11} color={COLOR_BACK} opacity={0.75} />
      <Head c={head} r={13} dir={0} />
      {/* Grip rings */}
      <circle cx={lHand.x} cy={lHand.y} r={5} fill={COLOR_BRAND} />
      <circle cx={rHand.x} cy={rHand.y} r={5} fill={COLOR_BRAND} />
      {/* Step cues */}
      {step === 0 && (
        <g>
          <MotionArrow x1={192} y1={shoulderY - 12} x2={192} y2={shoulderY + 18} color={COLOR_ACCENT} />
          <MotionArrow x1={288} y1={shoulderY - 12} x2={288} y2={shoulderY + 18} color={COLOR_ACCENT} />
          <text x={240} y={226} fill={COLOR_ACCENT} fontSize={12} fontWeight={800} textAnchor="middle">Skapula turun & terkunci</text>
        </g>
      )}
      {step === 1 && (
        <g>
          <MotionArrow x1={170} y1={138} x2={170} y2={82} />
          <MotionArrow x1={310} y1={138} x2={310} y2={82} />
        </g>
      )}
      {step === 2 && (
        <g>
          <circle cx={240} cy={barY - 10} r={18 + Math.sin(p * Math.PI * 2) * 3} fill="none" stroke={COLOR_BRAND} strokeWidth={2.5} strokeDasharray="5 4" />
          <text x={240} y={32} fill={COLOR_BRAND} fontSize={12} fontWeight={800} textAnchor="middle">Dagu melewati palang</text>
        </g>
      )}
      {step === 3 && (
        <g>
          <MotionArrow x1={170} y1={82} x2={170} y2={140} color={COLOR_ACCENT} />
          <MotionArrow x1={310} y1={82} x2={310} y2={140} color={COLOR_ACCENT} />
        </g>
      )}
    </g>
  );
}

function renderSquat(step: number, p: number) {
  let depth = 0; // 0 = standing, 1 = parallel
  if (step === 0) depth = easeInOut(p) * 0.35;
  else if (step === 1) depth = lerp(0.3, 1.0, easeInOut(p));
  else if (step === 2) depth = 1.0 - Math.sin(p * Math.PI * 2) * 0.03;
  else depth = lerp(1.0, 0.0, easeInOut(p));

  const foot: Vec2 = { x: 242, y: 208 };
  const ankle: Vec2 = { x: 242, y: 198 };
  const knee: Vec2 = { x: lerp(244, 272, depth), y: lerp(152, 160, depth) };
  const hip: Vec2 = { x: lerp(236, 198, depth), y: lerp(110, 158, depth) };
  const shoulder: Vec2 = { x: lerp(240, 232, depth), y: lerp(64, 108, depth) };
  const head: Vec2 = { x: shoulder.x + lerp(4, 10, depth), y: shoulder.y - 20 };
  const hand: Vec2 = { x: lerp(258, 300, depth), y: lerp(108, 104, depth) };

  return (
    <g>
      <Floor y={214} />
      {/* Parallel reference line */}
      <line x1={170} y1={159} x2={298} y2={159} stroke={COLOR_ACCENT} strokeWidth={1.6} strokeDasharray="5 4" opacity={step >= 1 ? 0.8 : 0.25} />
      {/* Back leg */}
      <Limb a={{ x: hip.x - 5, y: hip.y }} b={{ x: knee.x - 6, y: knee.y }} width={13} color={COLOR_BACK} opacity={0.5} />
      <Limb a={{ x: knee.x - 6, y: knee.y }} b={{ x: ankle.x - 6, y: ankle.y }} width={12} color={COLOR_BACK} opacity={0.5} />
      {/* Main body */}
      <Limb a={ankle} b={knee} width={13} color={COLOR_BODY} />
      <Limb a={knee} b={hip} width={15} color={COLOR_BODY} />
      <Limb a={hip} b={shoulder} width={17} color={COLOR_BODY} />
      <Limb a={shoulder} b={hand} width={10} color={COLOR_BODY} />
      <Head c={head} r={13} dir={1} />
      {/* Foot */}
      <line x1={foot.x - 8} y1={foot.y} x2={foot.x + 20} y2={foot.y} stroke={COLOR_BODY} strokeWidth={8} strokeLinecap="round" />
      {/* Cues */}
      {step === 0 && <MotionArrow x1={212} y1={116} x2={166} y2={132} />}
      {step === 1 && <MotionArrow x1={164} y1={104} x2={164} y2={160} />}
      {step === 2 && (
        <g>
          <JointDot p={hip} r={5} />
          <JointDot p={knee} r={5} />
          <text x={236} y={178} fill={COLOR_BRAND} fontSize={12} fontWeight={800} textAnchor="middle">Paha sejajar lantai</text>
        </g>
      )}
      {step === 3 && <MotionArrow x1={322} y1={164} x2={322} y2={92} />}
    </g>
  );
}

function renderPlank(step: number, p: number) {
  const pulse = Math.sin(p * Math.PI * 2);
  const foot: Vec2 = { x: 108, y: 198 };
  const hip: Vec2 = { x: 218, y: 158 + (step === 3 ? pulse * 1.6 : 0) };
  const shoulder: Vec2 = { x: 316, y: 146 + (step === 2 ? -4 + pulse * 1.5 : 0) };
  const elbow: Vec2 = { x: 316, y: 202 };
  const fist: Vec2 = { x: 356, y: 202 };
  const head: Vec2 = { x: shoulder.x + 26, y: shoulder.y - 6 };

  return (
    <g>
      <Floor y={210} />
      <line x1={foot.x - 4} y1={foot.y - 10} x2={head.x + 4} y2={head.y - 6} stroke={COLOR_ACCENT} strokeWidth={2} strokeDasharray="6 5" opacity={0.8} />
      {/* Far leg */}
      <Limb a={{ x: hip.x - 4, y: hip.y + 4 }} b={{ x: foot.x - 4, y: foot.y - 4 }} width={12} color={COLOR_BACK} opacity={0.5} />
      {/* Body */}
      <Limb a={foot} b={hip} width={14} color={COLOR_BODY} />
      <Limb a={hip} b={shoulder} width={17} color={COLOR_BODY} />
      <Limb a={shoulder} b={elbow} width={11} color={COLOR_BODY} />
      <Limb a={elbow} b={fist} width={11} color={COLOR_BODY} />
      <Head c={head} r={12.5} dir={1} />
      <line x1={foot.x - 4} y1={foot.y - 10} x2={foot.x + 4} y2={foot.y + 5} stroke={COLOR_BODY} strokeWidth={8} strokeLinecap="round" />

      {step === 0 && (
        <g>
          <circle cx={264} cy={156} r={19 + pulse * 3} fill={COLOR_BRAND} opacity={0.22} />
          <text x={264} y={120} fill={COLOR_BRAND} fontSize={12} fontWeight={800} textAnchor="middle">Kunci otot perut</text>
        </g>
      )}
      {step === 1 && (
        <g>
          <circle cx={hip.x} cy={hip.y} r={18 + pulse * 3} fill={COLOR_ACCENT} opacity={0.24} />
          <JointDot p={hip} r={5} />
          <text x={hip.x} y={120} fill={COLOR_ACCENT} fontSize={12} fontWeight={800} textAnchor="middle">Glutes kencang & netral</text>
        </g>
      )}
      {step === 2 && (
        <g>
          <MotionArrow x1={shoulder.x} y1={186} x2={shoulder.x} y2={156} />
          <text x={shoulder.x} y={114} fill={COLOR_BRAND} fontSize={12} fontWeight={800} textAnchor="middle">Dorong siku aktif</text>
        </g>
      )}
      {step === 3 && (
        <g>
          <ellipse cx={278} cy={152} rx={22 + pulse * 5} ry={12 + pulse * 3} fill="none" stroke={COLOR_ACCENT} strokeWidth={2.2} opacity={0.75} />
          <text x={240} y={108} fill={COLOR_ACCENT} fontSize={12} fontWeight={800} textAnchor="middle">Napas teratur & stabil</text>
        </g>
      )}
    </g>
  );
}

function renderLunge(step: number, p: number) {
  let lunge = 0; // 0 = standing, 1 = deep 90/90 lunge
  if (step === 0) lunge = easeInOut(p) * 0.55;
  else if (step === 1) lunge = lerp(0.55, 1.0, easeInOut(p));
  else if (step === 2) lunge = 1.0 - Math.sin(p * Math.PI * 2) * 0.025;
  else lunge = lerp(1.0, 0.0, easeInOut(p));

  const hip: Vec2 = { x: lerp(236, 232, lunge), y: lerp(112, 148, lunge) };
  const shoulder: Vec2 = { x: hip.x + 2, y: hip.y - 48 };
  const head: Vec2 = { x: shoulder.x + 2, y: shoulder.y - 20 };

  // Front leg (right)
  const fKnee: Vec2 = { x: lerp(238, 294, lunge), y: lerp(158, 152, lunge) };
  const fAnkle: Vec2 = { x: lerp(238, 294, lunge), y: 204 };

  // Back leg (left)
  const bKnee: Vec2 = { x: lerp(232, 206, lunge), y: lerp(158, 198, lunge) };
  const bAnkle: Vec2 = { x: lerp(232, 156, lunge), y: lerp(204, 198, lunge) };

  return (
    <g>
      <Floor y={214} />
      {/* Torso vertical guide */}
      <line x1={hip.x} y1={56} x2={hip.x} y2={208} stroke={COLOR_ACCENT} strokeWidth={1.6} strokeDasharray="5 4" opacity={step >= 1 ? 0.78 : 0.25} />
      {/* Back leg */}
      <Limb a={hip} b={bKnee} width={13} color={COLOR_BACK} opacity={0.6} />
      <Limb a={bKnee} b={bAnkle} width={11} color={COLOR_BACK} opacity={0.6} />
      <line x1={bAnkle.x - 4} y1={bAnkle.y + 8} x2={bAnkle.x + 6} y2={bAnkle.y - 4} stroke={COLOR_BACK} strokeWidth={7} strokeLinecap="round" opacity={0.6} />
      {/* Front leg */}
      <Limb a={hip} b={fKnee} width={14} color={COLOR_BODY} />
      <Limb a={fKnee} b={fAnkle} width={12} color={COLOR_BODY} />
      <line x1={fAnkle.x - 6} y1={fAnkle.y + 3} x2={fAnkle.x + 18} y2={fAnkle.y + 3} stroke={COLOR_BODY} strokeWidth={8} strokeLinecap="round" />
      {/* Torso & arms on hip */}
      <Limb a={hip} b={shoulder} width={16} color={COLOR_BODY} />
      <Limb a={shoulder} b={{ x: hip.x - 10, y: shoulder.y + 24 }} width={9} color={COLOR_BODY} />
      <Limb a={{ x: hip.x - 10, y: shoulder.y + 24 }} b={{ x: hip.x + 4, y: hip.y - 4 }} width={8} color={COLOR_BODY} />
      <Head c={head} r={13} dir={1} />

      {step === 0 && <MotionArrow x1={252} y1={194} x2={308} y2={194} />}
      {step === 1 && (
        <g>
          <path d={`M ${fKnee.x - 16} ${fKnee.y} L ${fKnee.x - 16} ${fKnee.y + 14} L ${fKnee.x} ${fKnee.y + 14}`} fill="none" stroke={COLOR_BRAND} strokeWidth={2.2} />
          <JointDot p={fKnee} r={4.5} />
          <text x={320} y={150} fill={COLOR_BRAND} fontSize={12} fontWeight={800}>90°</text>
        </g>
      )}
      {step === 2 && (
        <text x={232} y={48} fill={COLOR_ACCENT} fontSize={12} fontWeight={800} textAnchor="middle">Torso tegak lurus</text>
      )}
      {step === 3 && <MotionArrow x1={314} y1={174} x2={256} y2={122} />}
    </g>
  );
}

function renderBicepCurl(step: number, p: number) {
  let curl = 0; // 0 = arm down, 1 = fully curled
  if (step === 0) curl = easeInOut(p);
  else if (step === 1) curl = 0.96 + Math.sin(p * Math.PI * 2) * 0.03;
  else curl = lerp(1.0, 0.0, easeInOut(p));

  const shoulder: Vec2 = { x: 234, y: 84 };
  const hip: Vec2 = { x: 232, y: 144 };
  const elbow: Vec2 = { x: 234, y: 132 };
  const angle = lerp(Math.PI * 0.48, -Math.PI * 0.36, curl);
  const forearmLen = 46;
  const wrist: Vec2 = {
    x: elbow.x + Math.cos(angle) * forearmLen,
    y: elbow.y + Math.sin(angle) * forearmLen,
  };
  const head: Vec2 = { x: 238, y: 56 };

  return (
    <g>
      <Floor y={214} />
      {/* Static legs */}
      <Limb a={{ x: hip.x - 4, y: hip.y }} b={{ x: 226, y: 206 }} width={13} color={COLOR_BACK} opacity={0.55} />
      <Limb a={{ x: hip.x + 2, y: hip.y }} b={{ x: 238, y: 206 }} width={14} color={COLOR_BODY} />
      <line x1={232} y1={208} x2={258} y2={208} stroke={COLOR_BODY} strokeWidth={8} strokeLinecap="round" />
      {/* Torso */}
      <Limb a={hip} b={shoulder} width={18} color={COLOR_BODY} />
      <Head c={head} r={13} dir={1} />
      {/* Pinned upper arm */}
      <Limb a={shoulder} b={elbow} width={12} color={COLOR_BODY} />
      {/* Moving forearm */}
      <Limb a={elbow} b={wrist} width={11} color={COLOR_BODY} />
      {/* Dumbbell */}
      <g transform={`translate(${wrist.x}, ${wrist.y}) rotate(${(angle * 180) / Math.PI})`}>
        <rect x={-10} y={-9} width={20} height={5} rx={2.5} fill={COLOR_BRAND} />
        <rect x={-10} y={4} width={20} height={5} rx={2.5} fill={COLOR_BRAND} />
        <line x1={0} y1={-6} x2={0} y2={6} stroke={COLOR_BODY} strokeWidth={4} />
      </g>
      {/* Elbow lock marker */}
      <JointDot p={elbow} r={4.5} />
      {/* Curved motion path */}
      <path d="M 278 156 A 48 48 0 0 0 264 96" fill="none" stroke={COLOR_ACCENT} strokeWidth={2} strokeDasharray="5 4" opacity={0.7} />
      {step === 0 && <MotionArrow x1={296} y1={146} x2={288} y2={104} />}
      {step === 1 && (
        <g>
          <circle cx={240} cy={104} r={14 + Math.sin(p * Math.PI * 2) * 3} fill={COLOR_BRAND} opacity={0.28} />
          <text x={312} y={88} fill={COLOR_BRAND} fontSize={12} fontWeight={800}>Peras 1 dtk</text>
        </g>
      )}
      {step === 2 && <MotionArrow x1={292} y1={104} x2={296} y2={152} color={COLOR_ACCENT} />}
    </g>
  );
}

function renderRunning(step: number, p: number) {
  const freq = step === 1 ? 2 : 1;
  const phase = p * Math.PI * 2 * freq;
  const bounce = Math.abs(Math.sin(phase)) * 7;

  const hip: Vec2 = { x: 236, y: 122 - bounce };
  const shoulder: Vec2 = { x: 252, y: 74 - bounce };
  const head: Vec2 = { x: shoulder.x + 8, y: shoulder.y - 20 };

  const legSwing = Math.sin(phase);
  const fKnee: Vec2 = { x: hip.x + legSwing * 28 + 8, y: hip.y + 38 - Math.max(0, legSwing) * 14 };
  const fFoot: Vec2 = { x: fKnee.x + legSwing * 14 - 8, y: Math.min(206, fKnee.y + 42 - Math.max(0, -legSwing) * 12) };

  const bSwing = -legSwing;
  const bKnee: Vec2 = { x: hip.x + bSwing * 28 + 6, y: hip.y + 38 - Math.max(0, bSwing) * 14 };
  const bFoot: Vec2 = { x: bKnee.x + bSwing * 14 - 8, y: Math.min(206, bKnee.y + 42 - Math.max(0, -bSwing) * 12) };

  const armSwing = -legSwing * 18;
  const fElbow: Vec2 = { x: shoulder.x + armSwing - 4, y: shoulder.y + 24 };
  const fHand: Vec2 = { x: fElbow.x + 22, y: fElbow.y - 6 };

  return (
    <g>
      <Floor y={214} />
      {/* Subtle speed lines */}
      <line x1={74} y1={108} x2={122} y2={108} stroke="var(--line-strong)" strokeWidth={2.5} strokeLinecap="round" opacity={step === 1 ? 0.9 : 0.4} />
      <line x1={62} y1={134} x2={108} y2={134} stroke="var(--line-strong)" strokeWidth={2.5} strokeLinecap="round" opacity={step === 1 ? 0.9 : 0.4} />
      {/* Back leg */}
      <Limb a={hip} b={bKnee} width={13} color={COLOR_BACK} opacity={0.55} />
      <Limb a={bKnee} b={bFoot} width={11} color={COLOR_BACK} opacity={0.55} />
      {/* Front leg */}
      <Limb a={hip} b={fKnee} width={14} color={COLOR_BODY} />
      <Limb a={fKnee} b={fFoot} width={11} color={COLOR_BODY} />
      {/* Torso */}
      <Limb a={hip} b={shoulder} width={16} color={COLOR_BODY} />
      {/* Bent 90° arm */}
      <Limb a={shoulder} b={fElbow} width={10} color={COLOR_BODY} />
      <Limb a={fElbow} b={fHand} width={9} color={COLOR_BODY} />
      <Head c={head} r={12.5} dir={1} />

      {step === 0 && (
        <g>
          <line x1={236} y1={110} x2={236} y2={212} stroke={COLOR_ACCENT} strokeWidth={1.6} strokeDasharray="4 4" />
          <circle cx={236} cy={208} r={10} fill="none" stroke={COLOR_BRAND} strokeWidth={2.4} />
          <text x={240} y={40} fill={COLOR_BRAND} fontSize={12} fontWeight={800} textAnchor="middle">Mendarat midfoot tepat di bawah panggul</text>
        </g>
      )}
      {step === 1 && (
        <text x={240} y={40} fill={COLOR_ACCENT} fontSize={12} fontWeight={800} textAnchor="middle">Irama cepat & ringan · 170–180 SPM</text>
      )}
      {step === 2 && (
        <g>
          <JointDot p={fElbow} r={5} />
          <MotionArrow x1={shoulder.x - 24} y1={fElbow.y + 18} x2={shoulder.x + 28} y2={fElbow.y + 18} />
          <text x={320} y={66} fill={COLOR_BRAND} fontSize={12} fontWeight={800}>Siku 90°</text>
        </g>
      )}
      {step === 3 && (
        <g>
          <JointDot p={fKnee} r={5} />
          <MotionArrow x1={266} y1={164} x2={316} y2={132} />
        </g>
      )}
    </g>
  );
}

function renderDynamicWarmup(step: number, p: number) {
  const wave = Math.sin(p * Math.PI * 2);
  const cx = 240;

  if (step === 0) {
    // Marching active in place with knee lift & arm swing
    const lLift = Math.max(0, wave) * 34;
    const rLift = Math.max(0, -wave) * 34;
    return (
      <g>
        <Floor y={214} />
        <line x1={cx} y1={82} x2={cx} y2={138} stroke={COLOR_BODY} strokeWidth={18} strokeLinecap="round" />
        <Head c={{ x: cx, y: 58 }} r={13} dir={0} />
        {/* Arms */}
        <Limb a={{ x: cx - 12, y: 88 }} b={{ x: cx - 28, y: 122 + wave * 18 }} width={10} />
        <Limb a={{ x: cx + 12, y: 88 }} b={{ x: cx + 28, y: 122 - wave * 18 }} width={10} />
        {/* Legs */}
        <Limb a={{ x: cx - 9, y: 138 }} b={{ x: cx - 18, y: 170 - lLift * 0.55 }} width={13} />
        <Limb a={{ x: cx - 18, y: 170 - lLift * 0.55 }} b={{ x: cx - 16, y: 206 - lLift }} width={11} />
        <Limb a={{ x: cx + 9, y: 138 }} b={{ x: cx + 18, y: 170 - rLift * 0.55 }} width={13} />
        <Limb a={{ x: cx + 18, y: 170 - rLift * 0.55 }} b={{ x: cx + 16, y: 206 - rLift }} width={11} />
        <MotionArrow x1={164} y1={182} x2={164} y2={140} />
        <MotionArrow x1={316} y1={140} x2={316} y2={182} color={COLOR_ACCENT} />
        <text x={cx} y={32} fill={COLOR_BRAND} fontSize={12} fontWeight={800} textAnchor="middle">Marching aktif · naikkan suhu tubuh</text>
      </g>
    );
  }

  if (step === 1) {
    // Wide arm circles with circular path arrows
    const ang = p * Math.PI * 2;
    const armR = 46;
    const lHand: Vec2 = { x: cx - 16 - Math.cos(ang) * armR * 0.85, y: 92 + Math.sin(ang) * armR };
    const rHand: Vec2 = { x: cx + 16 + Math.cos(ang) * armR * 0.85, y: 92 + Math.sin(ang) * armR };
    return (
      <g>
        <Floor y={214} />
        <circle cx={cx - 48} cy={92} r={34} fill="none" stroke={COLOR_BRAND} strokeWidth={2} strokeDasharray="6 4" opacity={0.6} />
        <circle cx={cx + 48} cy={92} r={34} fill="none" stroke={COLOR_BRAND} strokeWidth={2} strokeDasharray="6 4" opacity={0.6} />
        <Limb a={{ x: cx, y: 80 }} b={{ x: cx, y: 140 }} width={18} />
        <Limb a={{ x: cx - 10, y: 140 }} b={{ x: cx - 16, y: 208 }} width={13} />
        <Limb a={{ x: cx + 10, y: 140 }} b={{ x: cx + 16, y: 208 }} width={13} />
        <Limb a={{ x: cx - 14, y: 90 }} b={lHand} width={10} color={COLOR_BODY} />
        <Limb a={{ x: cx + 14, y: 90 }} b={rHand} width={10} color={COLOR_BODY} />
        <JointDot p={lHand} r={4.5} />
        <JointDot p={rHand} r={4.5} />
        <Head c={{ x: cx, y: 58 }} r={13} dir={0} />
        <text x={cx} y={32} fill={COLOR_BRAND} fontSize={12} fontWeight={800} textAnchor="middle">Arm circles lebar · lumasi sendi bahu</text>
      </g>
    );
  }

  if (step === 2) {
    // Torso twist left-right with curved rotation arrow
    const twist = wave * 28;
    return (
      <g>
        <Floor y={214} />
        <path d="M 176 92 A 68 20 0 0 1 304 92" fill="none" stroke={COLOR_ACCENT} strokeWidth={2.4} strokeDasharray="5 4" />
        <MotionArrow x1={296} y1={90} x2={308} y2={98} color={COLOR_ACCENT} />
        <MotionArrow x1={184} y1={90} x2={172} y2={98} color={COLOR_ACCENT} />
        {/* Legs planted wide */}
        <Limb a={{ x: cx - 12, y: 140 }} b={{ x: cx - 28, y: 208 }} width={13} />
        <Limb a={{ x: cx + 12, y: 140 }} b={{ x: cx + 28, y: 208 }} width={13} />
        {/* Torso */}
        <Limb a={{ x: cx, y: 140 }} b={{ x: cx, y: 84 }} width={18} />
        {/* Twisting shoulders & arms */}
        <Limb a={{ x: cx - 34 + twist * 0.4, y: 94 }} b={{ x: cx + 34 + twist * 0.4, y: 94 }} width={10} />
        <JointDot p={{ x: cx - 34 + twist * 0.4, y: 94 }} r={4} />
        <JointDot p={{ x: cx + 34 + twist * 0.4, y: 94 }} r={4} />
        <Head c={{ x: cx + twist * 0.14, y: 58 }} r={13} dir={wave >= 0 ? 1 : -1} />
        <text x={cx} y={32} fill={COLOR_ACCENT} fontSize={12} fontWeight={800} textAnchor="middle">Rotasi torso & pinggul halus</text>
      </g>
    );
  }

  // Step 3: Dynamic half-squat & rise mobility
  return renderSquat(wave >= 0 ? 0 : 3, p);
}

function renderAerobics(step: number, p: number) {
  const wave = Math.sin(p * Math.PI * 2);
  const cx = 240;

  if (step === 0) {
    // Step-touch side to side
    const shift = wave * 34;
    return (
      <g>
        <Floor y={214} />
        <MotionArrow x1={154} y1={196} x2={200} y2={196} color={COLOR_BRAND} dashed />
        <MotionArrow x1={326} y1={196} x2={280} y2={196} color={COLOR_BRAND} dashed />
        <Limb a={{ x: cx + shift, y: 82 }} b={{ x: cx + shift, y: 138 }} width={18} />
        <Head c={{ x: cx + shift, y: 58 }} r={13} dir={0} />
        <Limb a={{ x: cx + shift - 10, y: 88 }} b={{ x: cx + shift - 38, y: 112 - Math.abs(wave) * 18 }} width={10} />
        <Limb a={{ x: cx + shift + 10, y: 88 }} b={{ x: cx + shift + 38, y: 112 - Math.abs(wave) * 18 }} width={10} />
        <Limb a={{ x: cx + shift - 8, y: 138 }} b={{ x: cx + shift - 24, y: 208 }} width={13} />
        <Limb a={{ x: cx + shift + 8, y: 138 }} b={{ x: cx + shift + 24, y: 208 }} width={13} />
        <text x={cx} y={32} fill={COLOR_BRAND} fontSize={12} fontWeight={800} textAnchor="middle">Step-touch kiri & kanan ritmis</text>
      </g>
    );
  }

  if (step === 1) {
    // Step jack (no jump)
    const open = (wave + 1) * 0.5; // 0..1
    const armY = lerp(136, 46, open);
    const armX = lerp(24, 48, open);
    const sideLegX = lerp(12, 46, open);
    return (
      <g>
        <Floor y={214} />
        <Limb a={{ x: cx, y: 82 }} b={{ x: cx, y: 138 }} width={18} />
        <Head c={{ x: cx, y: 58 }} r={13} dir={0} />
        <Limb a={{ x: cx - 10, y: 88 }} b={{ x: cx - armX, y: armY }} width={10} />
        <Limb a={{ x: cx + 10, y: 88 }} b={{ x: cx + armX, y: armY }} width={10} />
        {/* Planted leg */}
        <Limb a={{ x: cx - 8, y: 138 }} b={{ x: cx - 12, y: 208 }} width={13} />
        {/* Tapping side leg */}
        <Limb a={{ x: cx + 8, y: 138 }} b={{ x: cx + sideLegX, y: 208 }} width={13} color={COLOR_BRAND} />
        <MotionArrow x1={cx + 56} y1={116} x2={cx + 56} y2={62} />
        <text x={cx} y={26} fill={COLOR_BRAND} fontSize={12} fontWeight={800} textAnchor="middle">Step jack tanpa melompat</text>
      </g>
    );
  }

  if (step === 2) {
    return renderDynamicWarmup(0, p);
  }

  // Step 3: Rhythmic shallow squat + breathing cue
  const depth = (Math.sin(p * Math.PI * 2) + 1) * 0.25;
  return (
    <g>
      <circle cx={cx} cy={120} r={62 + depth * 28} fill={COLOR_ACCENT} opacity={0.1} />
      {renderSquat(depth > 0.25 ? 2 : 3, p)}
    </g>
  );
}

function renderCycling(step: number, p: number) {
  const cadence = step === 2 ? 2 : 1;
  const ang = p * Math.PI * 2 * cadence;

  const rearWheel: Vec2 = { x: 158, y: 176 };
  const frontWheel: Vec2 = { x: 320, y: 176 };
  const bb: Vec2 = { x: 226, y: 174 };
  const seat: Vec2 = { x: 198, y: 112 };
  const bar: Vec2 = { x: 294, y: 106 };

  const pedalR = 24;
  const pedal: Vec2 = { x: bb.x + Math.cos(ang) * pedalR, y: bb.y + Math.sin(ang) * pedalR };
  const oppPedal: Vec2 = { x: bb.x - Math.cos(ang) * pedalR, y: bb.y - Math.sin(ang) * pedalR };

  const hip: Vec2 = { x: 198, y: 104 };
  const shoulder: Vec2 = { x: 256, y: 74 };
  const elbow: Vec2 = { x: 274, y: 94 };
  const head: Vec2 = { x: 274, y: 54 };

  const knee: Vec2 = {
    x: (hip.x + pedal.x) / 2 + 24,
    y: (hip.y + pedal.y) / 2 - 12,
  };
  const backKnee: Vec2 = {
    x: (hip.x + oppPedal.x) / 2 + 22,
    y: (hip.y + oppPedal.y) / 2 - 12,
  };

  return (
    <g>
      <Floor y={216} />
      {/* Wheels */}
      <circle cx={rearWheel.x} cy={rearWheel.y} r={38} fill="none" stroke="var(--ink-2)" strokeWidth={4} />
      <circle cx={frontWheel.x} cy={frontWheel.y} r={38} fill="none" stroke="var(--ink-2)" strokeWidth={4} />
      {/* Frame */}
      <polyline
        points={`${rearWheel.x},${rearWheel.y} ${bb.x},${bb.y} ${seat.x},${seat.y} ${rearWheel.x},${rearWheel.y}`}
        fill="none"
        stroke="var(--line-strong)"
        strokeWidth={4}
        strokeLinejoin="round"
      />
      <line x1={bb.x} y1={bb.y} x2={bar.x} y2={116} stroke="var(--line-strong)" strokeWidth={4} />
      <line x1={frontWheel.x} y1={frontWheel.y} x2={bar.x} y2={bar.y} stroke="var(--line-strong)" strokeWidth={4} />
      <line x1={seat.x - 10} y1={seat.y} x2={seat.x + 12} y2={seat.y} stroke={COLOR_BODY} strokeWidth={5} strokeLinecap="round" />

      {/* Pedal path guide */}
      <circle cx={bb.x} cy={bb.y} r={pedalR} fill="none" stroke={step <= 2 ? COLOR_BRAND : 'var(--line-strong)'} strokeWidth={step === 2 ? 2.8 : 1.8} strokeDasharray="4 4" />
      {step === 0 && (
        <path d={`M ${bb.x + 12} ${bb.y - 21} A 24 24 0 0 1 ${bb.x + 12} ${bb.y + 21}`} fill="none" stroke={COLOR_BRAND} strokeWidth={4} />
      )}
      {step === 1 && (
        <path d={`M ${bb.x + 12} ${bb.y + 21} A 24 24 0 1 1 ${bb.x - 12} ${bb.y - 21}`} fill="none" stroke={COLOR_ACCENT} strokeWidth={4} />
      )}

      {/* Back leg */}
      <Limb a={hip} b={backKnee} width={11} color={COLOR_BACK} opacity={0.48} />
      <Limb a={backKnee} b={oppPedal} width={10} color={COLOR_BACK} opacity={0.48} />
      {/* Front leg */}
      <Limb a={hip} b={knee} width={13} color={COLOR_BODY} />
      <Limb a={knee} b={pedal} width={11} color={COLOR_BODY} />
      <circle cx={pedal.x} cy={pedal.y} r={4.5} fill={COLOR_BRAND} />
      {/* Torso & relaxed arms */}
      <Limb a={hip} b={shoulder} width={15} color={COLOR_BODY} />
      <Limb a={shoulder} b={elbow} width={10} color={COLOR_BODY} />
      <Limb a={elbow} b={bar} width={9} color={COLOR_BODY} />
      <Head c={head} r={12} dir={1} />

      {step === 0 && <text x={240} y={32} fill={COLOR_BRAND} fontSize={12} fontWeight={800} textAnchor="middle">Dorong ke bawah (jam 1–5)</text>}
      {step === 1 && <text x={240} y={32} fill={COLOR_ACCENT} fontSize={12} fontWeight={800} textAnchor="middle">Kikis ke belakang & angkat (jam 5–11)</text>}
      {step === 2 && <text x={240} y={32} fill={COLOR_BRAND} fontSize={12} fontWeight={800} textAnchor="middle">Putaran mulus · 85–95 RPM</text>}
      {step === 3 && (
        <g>
          <JointDot p={elbow} r={5} />
          <text x={326} y={76} fill={COLOR_ACCENT} fontSize={12} fontWeight={800}>Bahu & siku rileks</text>
        </g>
      )}
    </g>
  );
}

function renderSwimming(step: number, p: number) {
  const wave = Math.sin(p * Math.PI * 2);
  const strokeAng = p * Math.PI * 2;
  const shoulder: Vec2 = { x: 266, y: 122 + (step === 2 ? wave * 5 : 0) };
  const hip: Vec2 = { x: 184, y: 128 - (step === 2 ? wave * 4 : 0) };
  const footA: Vec2 = { x: 102, y: 126 + Math.sin(strokeAng * 2) * 14 };
  const footB: Vec2 = { x: 102, y: 132 - Math.sin(strokeAng * 2) * 14 };

  // Arm cycle
  let elbow: Vec2 = { x: 312, y: 126 };
  let hand: Vec2 = { x: 364, y: 122 };
  if (step === 1) {
    // High-elbow catch sweeping underwater
    elbow = { x: 294 - Math.cos(strokeAng) * 16, y: 152 };
    hand = { x: 274 - Math.sin(p * Math.PI) * 72, y: 174 };
  } else if (step === 0) {
    hand = { x: 356 + wave * 14, y: 118 };
    elbow = { x: 314 + wave * 6, y: 118 };
  } else {
    elbow = { x: shoulder.x + Math.cos(strokeAng) * 32, y: shoulder.y + Math.sin(strokeAng) * 28 };
    hand = { x: elbow.x + Math.cos(strokeAng + 0.35) * 32, y: elbow.y + Math.sin(strokeAng + 0.35) * 24 };
  }

  const head: Vec2 = { x: 296, y: step === 3 ? 106 - Math.max(0, wave) * 6 : 118 };

  return (
    <g>
      {/* Water surface & soft tint */}
      <rect x={28} y={118} width={424} height={110} rx={16} fill={COLOR_ACCENT} opacity={0.11} />
      <path
        d={`M 32 118 Q 92 ${112 + wave * 4} 152 118 T 272 118 T 392 118 T 448 118`}
        fill="none"
        stroke={COLOR_ACCENT}
        strokeWidth={2.5}
        opacity={0.7}
      />
      {/* Streamline horizontal reference */}
      <line x1={82} y1={126} x2={382} y2={126} stroke={COLOR_ACCENT} strokeWidth={1.5} strokeDasharray="5 5" opacity={0.5} />
      {/* Flutter kick legs */}
      <Limb a={hip} b={footB} width={11} color={COLOR_BACK} opacity={0.55} />
      <Limb a={hip} b={footA} width={12} color={COLOR_BODY} />
      {/* Torso */}
      <Limb a={hip} b={shoulder} width={16} color={COLOR_BODY} />
      {/* Stroke arm */}
      <Limb a={shoulder} b={elbow} width={10} color={COLOR_BODY} />
      <Limb a={elbow} b={hand} width={9} color={COLOR_BODY} />
      <Head c={head} r={12.5} dir={step === 3 ? 0 : 1} />

      {step === 0 && <MotionArrow x1={322} y1={102} x2={394} y2={102} />}
      {step === 1 && (
        <g>
          <JointDot p={elbow} r={5} />
          <MotionArrow x1={326} y1={174} x2={220} y2={174} />
          <text x={240} y={42} fill={COLOR_BRAND} fontSize={12} fontWeight={800} textAnchor="middle">High-elbow catch tarik air ke belakang</text>
        </g>
      )}
      {step === 2 && (
        <g>
          <path d="M 176 92 A 24 24 0 0 1 196 92" fill="none" stroke={COLOR_BRAND} strokeWidth={2.5} />
          <text x={240} y={42} fill={COLOR_BRAND} fontSize={12} fontWeight={800} textAnchor="middle">Body roll 45° dari panggul</text>
        </g>
      )}
      {step === 3 && (
        <g>
          <circle cx={314} cy={92} r={4} fill={COLOR_ACCENT} opacity={0.75} />
          <circle cx={324} cy={82} r={5.5} fill={COLOR_ACCENT} opacity={0.5} />
          <text x={240} y={42} fill={COLOR_ACCENT} fontSize={12} fontWeight={800} textAnchor="middle">Toleh napas cepat · hembuskan di air</text>
        </g>
      )}
    </g>
  );
}

function renderScene(type: ExerciseAnimationType, step: number, p: number) {
  switch (type) {
    case 'pushup':
      return renderPushup(step, p);
    case 'pullup':
      return renderPullup(step, p);
    case 'squat':
      return renderSquat(step, p);
    case 'plank':
      return renderPlank(step, p);
    case 'lunge':
      return renderLunge(step, p);
    case 'bicep_curl':
      return renderBicepCurl(step, p);
    case 'running':
      return renderRunning(step, p);
    case 'dynamic_warmup':
      return renderDynamicWarmup(step, p);
    case 'aerobics':
      return renderAerobics(step, p);
    case 'cycling':
      return renderCycling(step, p);
    case 'swimming':
      return renderSwimming(step, p);
    default:
      return renderDynamicWarmup(step, p);
  }
}

export const ExerciseStepAnimator: React.FC<ExerciseStepAnimatorProps> = ({
  guide,
  isPlaying,
  speed,
  activeStepIdx,
  seekCounter,
  onActiveStepChange,
  onSelectStep,
}) => {
  const stepSpecs =
    guide.stepSpecs.length === guide.executionSteps.length
      ? guide.stepSpecs
      : guide.executionSteps.map(() => ({
          shortLabel: 'Gerakan',
          durationMs: 2200,
          breath: 'Napas teratur' as const,
        }));

  const safeIdx = Math.min(Math.max(0, activeStepIdx), stepSpecs.length - 1);
  const [stepProgress, setStepProgress] = useState(0);

  const progressRef = useRef(0);
  const stepRef = useRef(safeIdx);
  const lastFrameRef = useRef<number | null>(null);
  const onStepChangeRef = useRef(onActiveStepChange);
  onStepChangeRef.current = onActiveStepChange;

  // Jump cleanly to start of selected step whenever guide or seek changes
  useEffect(() => {
    stepRef.current = safeIdx;
    progressRef.current = 0;
    lastFrameRef.current = null;
    setStepProgress(0);
  }, [guide.id, seekCounter, safeIdx]);

  useEffect(() => {
    if (!isPlaying) {
      lastFrameRef.current = null;
      return;
    }

    let rafId = 0;
    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const dt = Math.min(100, now - lastFrameRef.current) * speed;
      lastFrameRef.current = now;

      const curStep = stepRef.current;
      const dur = stepSpecs[curStep]?.durationMs || 2200;
      let nextProg = progressRef.current + dt / dur;

      if (nextProg >= 1) {
        const nextIdx = (curStep + 1) % stepSpecs.length;
        stepRef.current = nextIdx;
        progressRef.current = 0;
        setStepProgress(0);
        onStepChangeRef.current(nextIdx);
      } else {
        progressRef.current = nextProg;
        setStepProgress(nextProg);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speed, stepSpecs]);

  const currentSpec = stepSpecs[safeIdx];

  return (
    <div className="relative bg-surface-2 select-none">
      {/* Top status badges */}
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none z-10">
        <span className="px-2.5 py-1 rounded-full bg-surface/90 border border-line text-[11px] font-extrabold text-ink shadow-sm">
          Langkah {safeIdx + 1}/{stepSpecs.length} · {currentSpec?.shortLabel}
        </span>
        <span className="px-2.5 py-1 rounded-full bg-secondary-soft border border-secondary/30 text-[11px] font-bold text-secondary">
          {currentSpec?.breath}
        </span>
      </div>

      {/* Articulated SVG stage */}
      <svg
        viewBox="0 0 480 270"
        className="w-full aspect-video block bg-surface-2"
        role="img"
        aria-label={`Peragaan ${guide.name}: langkah ${safeIdx + 1}, ${currentSpec?.shortLabel}`}
      >
        <defs>
          <pattern id={`grid-${guide.id}`} width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="var(--line)" strokeWidth="0.8" opacity="0.55" />
          </pattern>
        </defs>
        <rect width="480" height="270" fill={`url(#grid-${guide.id})`} />
        {renderScene(guide.animationType, safeIdx, stepProgress)}
      </svg>

      {/* Clickable step timeline bar */}
      <div className="px-3 pb-2.5 pt-1 bg-surface-2 flex items-center gap-1.5" role="group" aria-label="Pilih tahap gerakan">
        {stepSpecs.map((spec, i) => {
          const isCurrent = i === safeIdx;
          const isPassed = i < safeIdx;
          const fillPct = isCurrent ? Math.round(stepProgress * 100) : isPassed ? 100 : 0;
          return (
            <button
              key={i}
              type="button"
              onClick={() => onSelectStep(i)}
              aria-label={`Lihat langkah ${i + 1}: ${spec.shortLabel}`}
              title={`${i + 1}. ${spec.shortLabel}`}
              className="flex-1 h-2.5 rounded-full bg-surface-3 overflow-hidden relative focus:outline-none focus:ring-2 focus:ring-brand"
            >
              <span
                className="block h-full rounded-full bg-brand transition-[width] duration-75"
                style={{ width: `${fillPct}%` }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};
