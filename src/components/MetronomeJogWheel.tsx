import React, { useCallback, useId, useMemo, useRef, useState } from 'react';

interface MetronomeJogWheelProps {
  bpm: number;
  minBpm?: number;
  maxBpm?: number;
  isPlaying: boolean;
  beatPulseKey: number;
  isStrongBeat: boolean;
  onChangeBpm: (nextBpm: number, fromDial?: boolean) => void;
}

const DEGREES_PER_BPM = 10; // Smooth weighty tactile detent (36 BPM per full revolution)
const TICK_COUNT = 60;

/**
 * MetronomeJogWheel
 * Soundbrenner-inspired precision rotary jog wheel rendered in MİYO's Nocturnal Conservatory
 * navy & champagne-gold palette. Supports mouse drag, touch drag, scroll wheel, and keyboard arrows.
 */
export const MetronomeJogWheel: React.FC<MetronomeJogWheelProps> = ({
  bpm,
  minBpm = 20,
  maxBpm = 300,
  isPlaying,
  beatPulseKey,
  isStrongBeat,
  onChangeBpm,
}) => {
  const uid = useId().replace(/:/g, '');
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Cumulative visual dial angle (rotates smoothly with BPM changes & dragging)
  const [dialAngle, setDialAngle] = useState<number>(() => ((bpm - 60) * DEGREES_PER_BPM) % 360);

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    lastAngleRad: number;
    accumulatedDeg: number;
    currentBpm: number;
  }>({
    active: false,
    pointerId: null,
    lastAngleRad: 0,
    accumulatedDeg: 0,
    currentBpm: bpm,
  });

  // Keep latest BPM synchronized when changed externally (e.g. Tap Tempo or Presets)
  dragStateRef.current.currentBpm = bpm;

  const getPointerAngleRad = (clientX: number, clientY: number): number => {
    const el = wheelRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return Math.atan2(clientY - cy, clientX - cx);
  };

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      const startRad = getPointerAngleRad(e.clientX, e.clientY);
      dragStateRef.current = {
        active: true,
        pointerId: e.pointerId,
        lastAngleRad: startRad,
        accumulatedDeg: 0,
        currentBpm: bpm,
      };
      setIsDragging(true);
    },
    [bpm]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const ds = dragStateRef.current;
      if (!ds.active || ds.pointerId !== e.pointerId) return;

      const nextRad = getPointerAngleRad(e.clientX, e.clientY);
      let deltaRad = nextRad - ds.lastAngleRad;

      // Normalize wrap-around across -PI / +PI boundary
      if (deltaRad > Math.PI) deltaRad -= 2 * Math.PI;
      if (deltaRad < -Math.PI) deltaRad += 2 * Math.PI;

      ds.lastAngleRad = nextRad;
      const deltaDeg = (deltaRad * 180) / Math.PI;

      // Ignore tiny accidental micro-jitter
      if (Math.abs(deltaDeg) < 0.12) return;

      // Visually rotate wheel directly with finger/mouse
      setDialAngle((prev) => prev + deltaDeg);

      ds.accumulatedDeg += deltaDeg;
      const steps =
        ds.accumulatedDeg >= 0
          ? Math.floor(ds.accumulatedDeg / DEGREES_PER_BPM)
          : Math.ceil(ds.accumulatedDeg / DEGREES_PER_BPM);

      if (steps !== 0) {
        ds.accumulatedDeg -= steps * DEGREES_PER_BPM;
        const clamped = Math.max(minBpm, Math.min(maxBpm, ds.currentBpm + steps));
        if (clamped !== ds.currentBpm) {
          ds.currentBpm = clamped;
          onChangeBpm(clamped, true);
        }
      }
    },
    [maxBpm, minBpm, onChangeBpm]
  );

  const finishDrag = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    if (!ds.active || ds.pointerId !== e.pointerId) return;
    ds.active = false;
    ds.pointerId = null;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }
  }, []);

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      e.preventDefault();
      const dir = e.deltaY < 0 ? 1 : -1;
      const next = Math.max(minBpm, Math.min(maxBpm, bpm + dir));
      if (next !== bpm) {
        setDialAngle((prev) => prev + dir * DEGREES_PER_BPM);
        onChangeBpm(next, true);
      }
    },
    [bpm, maxBpm, minBpm, onChangeBpm]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const step = e.shiftKey ? 5 : 1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        const next = Math.min(maxBpm, bpm + step);
        if (next !== bpm) {
          setDialAngle((prev) => prev + step * DEGREES_PER_BPM);
          onChangeBpm(next, true);
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        const next = Math.max(minBpm, bpm - step);
        if (next !== bpm) {
          setDialAngle((prev) => prev - step * DEGREES_PER_BPM);
          onChangeBpm(next, true);
        }
      }
    },
    [bpm, maxBpm, minBpm, onChangeBpm]
  );

  // Pre-compute knurled perimeter tick marks
  const ticks = useMemo(() => {
    return Array.from({ length: TICK_COUNT }, (_, i) => {
      const angleDeg = (i * 360) / TICK_COUNT;
      const angleRad = ((angleDeg - 90) * Math.PI) / 180;
      const isMajor = i % 5 === 0;
      const rOuter = 122;
      const rInner = isMajor ? 111.5 : 115.5;
      return {
        x1: 140 + rInner * Math.cos(angleRad),
        y1: 140 + rInner * Math.sin(angleRad),
        x2: 140 + rOuter * Math.cos(angleRad),
        y2: 140 + rOuter * Math.sin(angleRad),
        isMajor,
      };
    });
  }, []);

  // Normalized BPM ratio for subtle outer golden progress arc
  const bpmRatio = Math.max(0, Math.min(1, (bpm - minBpm) / (maxBpm - minBpm)));
  const ringRadius = 104;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - bpmRatio);

  return (
    <div className="relative flex flex-col items-center justify-center select-none shrink-0">
      {/* Subtle Top Curved Bidirectional Arc Arrow (Soundbrenner signature cue) */}
      <svg
        viewBox="0 0 220 34"
        className="w-[clamp(112px,22vh,184px)] landscape:w-[clamp(104px,34vh,188px)] h-[clamp(16px,2.8vh,26px)] -mb-2 pointer-events-none"
        aria-hidden="true"
      >
        <path
          d="M 40 26 A 104 104 0 0 1 180 26"
          fill="none"
          stroke={isDragging ? '#E2C07D' : 'rgba(248, 246, 241, 0.34)'}
          strokeWidth="1.45"
          strokeLinecap="round"
          className="transition-colors duration-200"
        />
        {/* Left Arrowhead */}
        <path
          d="M 46 19.5 L 38.5 26.2 L 47.8 29.2"
          fill="none"
          stroke={isDragging ? '#E2C07D' : 'rgba(248, 246, 241, 0.42)'}
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="transition-colors duration-200"
        />
        {/* Right Arrowhead */}
        <path
          d="M 174 19.5 L 181.5 26.2 L 172.2 29.2"
          fill="none"
          stroke={isDragging ? '#E2C07D' : 'rgba(248, 246, 241, 0.42)'}
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="transition-colors duration-200"
        />
      </svg>

      {/* Main Rotary Jog Wheel */}
      <div
        ref={wheelRef}
        role="slider"
        tabIndex={0}
        aria-label="Tempo döner kadranı. Saat yönünde artırın, tersine azaltın."
        aria-valuemin={minBpm}
        aria-valuemax={maxBpm}
        aria-valuenow={bpm}
        aria-valuetext={`${bpm} BPM`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        className={`relative w-[clamp(140px,26vh,232px)] h-[clamp(140px,26vh,232px)] landscape:w-[clamp(132px,44vh,236px)] landscape:h-[clamp(132px,44vh,236px)] max-h-[32vh] landscape:max-h-[54vh] aspect-square rounded-full touch-none focus-visible:outline-2 focus-visible:outline-[#E2C07D] focus-visible:outline-offset-4 ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {/* Subtle Beat-Synchronized Ambient Halo behind the Wheel */}
        <div
          key={beatPulseKey}
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-2 rounded-full transition-opacity duration-200 ${
            isPlaying
              ? isStrongBeat
                ? 'opacity-90 bg-[radial-gradient(circle,rgba(226,192,125,0.26)_0%,rgba(226,192,125,0.06)_56%,transparent_74%)]'
                : 'opacity-55 bg-[radial-gradient(circle,rgba(226,192,125,0.14)_0%,transparent_70%)]'
              : isDragging
                ? 'opacity-70 bg-[radial-gradient(circle,rgba(226,192,125,0.16)_0%,transparent_72%)]'
                : 'opacity-0'
          }`}
        />

        <svg viewBox="0 0 280 280" className="w-full h-full overflow-visible drop-shadow-[0_20px_34px_rgba(2,4,10,0.82)]">
          <defs>
            {/* Outer brushed obsidian-graphite bezel */}
            <radialGradient id={`${uid}-bezel`} cx="35%" cy="25%" r="78%">
              <stop offset="0%" stopColor="#242B3B" />
              <stop offset="55%" stopColor="#131824" />
              <stop offset="100%" stopColor="#070A12" />
            </radialGradient>

            {/* Recessed tactile jog surface with brushed concentric metallic feel */}
            <radialGradient id={`${uid}-face`} cx="42%" cy="32%" r="72%">
              <stop offset="0%" stopColor="#1A2130" />
              <stop offset="58%" stopColor="#101521" />
              <stop offset="100%" stopColor="#070A11" />
            </radialGradient>

            {/* Subtle satin champagne titanium specular rim */}
            <linearGradient id={`${uid}-goldRim`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="rgba(242, 220, 172, 0.44)" />
              <stop offset="45%" stopColor="rgba(226, 192, 125, 0.14)" />
              <stop offset="100%" stopColor="rgba(255, 255, 255, 0.08)" />
            </linearGradient>

            {/* Glow filter for the active indicator dot */}
            <filter id={`${uid}-dotGlow`} x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Outer Bezel Base */}
          <circle
            cx="140"
            cy="140"
            r="128"
            fill={`url(#${uid}-bezel)`}
            stroke={isDragging ? 'rgba(226, 192, 125, 0.55)' : 'rgba(255, 255, 255, 0.12)'}
            strokeWidth="1.5"
          />

          {/* Subtle Inner Tempo Range Arc (tracks 20-300 BPM softly in satin champagne) */}
          <circle
            cx="140"
            cy="140"
            r={ringRadius}
            fill="none"
            stroke="rgba(255, 255, 255, 0.06)"
            strokeWidth="2.5"
          />
          <circle
            cx="140"
            cy="140"
            r={ringRadius}
            fill="none"
            stroke="#E2C07D"
            strokeOpacity={isDragging || isPlaying ? 0.88 : 0.48}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeDasharray={ringCircumference}
            strokeDashoffset={ringDashOffset}
            transform="rotate(-90 140 140)"
          />

          {/* Rotating Knurled Ticks + Brushed Dial Face + Champagne Indicator Dot */}
          <g transform={`rotate(${dialAngle} 140 140)`}>
            {/* Knurled Perimeter Tick Marks */}
            {ticks.map((t, idx) => (
              <line
                key={idx}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                stroke={
                  t.isMajor
                    ? isDragging
                      ? 'rgba(242, 220, 172, 0.72)'
                      : 'rgba(248, 246, 241, 0.34)'
                    : 'rgba(148, 163, 184, 0.22)'
                }
                strokeWidth={t.isMajor ? 1.7 : 1.05}
                strokeLinecap="round"
              />
            ))}

            {/* Inner Recessed Tactile Platter */}
            <circle
              cx="140"
              cy="140"
              r="98"
              fill={`url(#${uid}-face)`}
              stroke={`url(#${uid}-goldRim)`}
              strokeWidth="1.25"
            />

            {/* Fine Concentric Brushed-Metal Grooves (Soundbrenner machined texture) */}
            {[86, 74, 62, 50, 38, 26].map((r) => (
              <circle
                key={r}
                cx="140"
                cy="140"
                r={r}
                fill="none"
                stroke="rgba(248, 246, 241, 0.045)"
                strokeWidth="0.9"
              />
            ))}

            {/* Center Cap */}
            <circle
              cx="140"
              cy="140"
              r="18"
              fill="rgba(7, 11, 19, 0.75)"
              stroke="rgba(255, 255, 255, 0.09)"
              strokeWidth="1"
            />
            <circle
              cx="140"
              cy="140"
              r="4.5"
              fill={isPlaying ? '#E2C07D' : 'rgba(248, 246, 241, 0.22)'}
            />

            {/* Tactile Finger Dimple & Satin Champagne Indicator Dot */}
            <circle
              cx="140"
              cy="61"
              r="15"
              fill="rgba(6, 9, 16, 0.72)"
              stroke={isDragging ? 'rgba(226, 192, 125, 0.6)' : 'rgba(255, 255, 255, 0.12)'}
              strokeWidth="1.1"
            />
            <circle
              cx="140"
              cy="61"
              r="5.5"
              fill="#E2C07D"
              filter={`url(#${uid}-dotGlow)`}
            />
            <circle cx="138.4" cy="59.3" r="1.6" fill="#FAF0D7" opacity="0.9" />
          </g>
        </svg>
      </div>
    </div>
  );
};
