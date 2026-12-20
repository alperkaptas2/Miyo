import React, { useEffect, useId, useRef, useState } from 'react';
import { pianoSynth } from '../audio/PianoSynthEngine';
import { MiyoMood } from '../types/music';
import { TrebleClefStaffGlyph } from './TrebleClefIcon';
import { useLanguage } from '../i18n';

interface MiyoCatMascotProps {
  mood: MiyoMood;
  speech?: string;
  size?: 'sm' | 'md' | 'lg';
  layout?: 'horizontal' | 'vertical';
  accentLabel?: string;
  compact?: boolean;
  className?: string;
}

const SIZE_CLASS_MAP = {
  sm: 'w-[clamp(48px,8.5vh,84px)] h-[clamp(48px,8.5vh,84px)]',
  md: 'w-[clamp(72px,13vh,128px)] h-[clamp(72px,13vh,128px)]',
  lg: 'w-[clamp(92px,16vh,156px)] h-[clamp(92px,16vh,156px)]',
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * MiyoCatMascot
 * Studio-crafted, adorable articulated Scottish Fold cat character driven by a
 * smooth 60fps hierarchical animation engine (spring-smoothed eye tracking,
 * organic blinking, live cubic-bezier tail swish, folded-ear twitches,
 * pendulum gold treble-clef medallion, talking lip/paw choreography,
 * happy squash-and-stretch purr bounce, and interactive click-to-pet reaction).
 */
export const MiyoCatMascot: React.FC<MiyoCatMascotProps> = ({
  mood,
  speech,
  size = 'md',
  layout = 'horizontal',
  accentLabel,
  compact = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const lang = useLanguage();
  const en = lang === 'en';
  const sizeClasses = compact
    ? 'w-[clamp(42px,7vh,66px)] h-[clamp(42px,7vh,66px)]'
    : SIZE_CLASS_MAP[size];

  const [isPetted, setIsPetted] = useState(false);
  const petTimerRef = useRef<number | null>(null);
  const effectiveMood: MiyoMood = isPetted ? 'happy' : mood;
  const moodRef = useRef<MiyoMood>(effectiveMood);
  moodRef.current = effectiveMood;

  // Trigger instant elastic squish when petted
  const petPulseRef = useRef(0);

  // Refs for zero-re-render 60fps skeletal animation
  const stageRef = useRef<HTMLButtonElement | null>(null);
  const shadowRef = useRef<SVGEllipseElement | null>(null);
  const tailPathRef = useRef<SVGPathElement | null>(null);
  const tailHighlightRef = useRef<SVGPathElement | null>(null);
  const characterRootRef = useRef<SVGGElement | null>(null);
  const bodyRef = useRef<SVGGElement | null>(null);
  const headRef = useRef<SVGGElement | null>(null);
  const leftEarRef = useRef<SVGGElement | null>(null);
  const rightEarRef = useRef<SVGGElement | null>(null);
  const pupilsRef = useRef<SVGGElement | null>(null);
  const eyesOpenRef = useRef<SVGGElement | null>(null);
  const eyesHappyRef = useRef<SVGGElement | null>(null);
  const mouthClosedRef = useRef<SVGGElement | null>(null);
  const mouthOpenRef = useRef<SVGGElement | null>(null);
  const blushRef = useRef<SVGGElement | null>(null);
  const whiskersLRef = useRef<SVGGElement | null>(null);
  const whiskersRRef = useRef<SVGGElement | null>(null);
  const leftPawRef = useRef<SVGGElement | null>(null);
  const rightPawRef = useRef<SVGGElement | null>(null);
  const pendantRef = useRef<SVGGElement | null>(null);
  const auraRef = useRef<SVGCircleElement | null>(null);

  // Mouse pointer tracking normalized relative to Miyo's face
  const pointerTargetRef = useRef({ x: 0, y: 0, active: false });

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.44;
      const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / 260));
      const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / 220));
      pointerTargetRef.current = { x: dx, y: dy, active: true };
    };

    const onPointerLeave = () => {
      pointerTargetRef.current.active = false;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (petTimerRef.current !== null) {
        window.clearTimeout(petTimerRef.current);
      }
    };
  }, []);

  // Main 60fps skeletal animation loop
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    // Smoothly interpolated skeletal state
    const st = {
      rootY: 0,
      rootScaleX: 1,
      rootScaleY: 1,
      bodyScaleY: 1,
      headRot: 0,
      headY: 0,
      headX: 0,
      earLRot: 0,
      earRRot: 0,
      eyeX: 0,
      eyeY: 0,
      mouthOpen: 0,
      pawLY: 0,
      pawLRot: 0,
      pawRY: 0,
      pawRRot: 0,
      pendantRot: 0,
      blushOpacity: 0.42,
      happyBlend: 0,
      tailPhase: 0,
    };

    // Occasional cute ear twitch scheduler
    let nextTwitchAt = 3.2 + Math.random() * 3.0;
    let twitchStart = -10;
    let twitchRight = true;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      elapsed += dt;

      const curMood = moodRef.current;
      const isHappy = curMood === 'happy';
      const isTalking = curMood === 'talking';
      const isHint = curMood === 'hint';

      // Decay click-to-pet elastic bounce pulse
      if (petPulseRef.current > 0.001) {
        petPulseRef.current = Math.max(0, petPulseRef.current - dt * 3.4);
      }
      const petElastic =
        petPulseRef.current > 0
          ? Math.sin(petPulseRef.current * Math.PI * 2.5) * petPulseRef.current
          : 0;

      // Tail animation speed varies smoothly by mood
      const tailSpeed = isHappy ? 6.8 : isTalking ? 3.8 : isHint ? 1.8 : 2.3;
      st.tailPhase += dt * tailSpeed;

      // 1. Target poses per mood
      const breathe = Math.sin(elapsed * 2.35);
      let targetRootY = 0;
      let targetRootSX = 1;
      let targetRootSY = 1;
      let targetBodySY = 1;
      let targetHeadRot = Math.sin(elapsed * 1.15) * 2.4;
      let targetHeadY = 0;
      let targetHeadX = 0;
      let targetEarL = Math.sin(elapsed * 2.35 - 0.5) * 2.2;
      let targetEarR = -Math.sin(elapsed * 2.35 - 0.5) * 2.2;
      let targetMouth = 0;
      let targetPawLY = 0;
      let targetPawLRot = 0;
      let targetPawRY = 0;
      let targetPawRRot = 0;
      let targetBlush = 0.42;
      let targetHappy = 0;

      if (isTalking) {
        // Lively expressive speaking cadence with multi-harmonic syllable rhythm
        const talkWave =
          0.5 +
          0.32 * Math.sin(elapsed * 13.5) +
          0.18 * Math.sin(elapsed * 21.3 + 0.8);
        targetMouth = Math.max(0.08, Math.min(1, talkWave));
        targetHeadRot = Math.sin(elapsed * 4.4) * 5.2 + Math.cos(elapsed * 2.2) * 1.8;
        targetHeadY = -2.2 - Math.abs(Math.sin(elapsed * 6.8)) * 3.4;
        // Cute maestro conducting paw gesture
        targetPawRY = -14 + Math.sin(elapsed * 6.4) * 5.5;
        targetPawRRot = -18 + Math.sin(elapsed * 6.4 - 0.4) * 12;
        targetPawLY = -2.5 + Math.cos(elapsed * 4.2) * 1.8;
        targetEarL = -3 + Math.sin(elapsed * 6.4) * 4.5;
        targetEarR = 3 - Math.sin(elapsed * 6.4) * 4.5;
        targetBlush = 0.56;
      } else if (isHappy) {
        // Joyful squash-and-stretch purr hop!
        const hopPhase = Math.sin(elapsed * 7.2);
        const hopLift = Math.max(0, hopPhase);
        targetRootY = -hopLift * 10.5;
        targetRootSX = 1 + (hopPhase < 0 ? -hopPhase * 0.055 : -hopLift * 0.032);
        targetRootSY = 1 + (hopPhase < 0 ? hopPhase * 0.05 : hopLift * 0.045);
        targetHeadRot = Math.sin(elapsed * 3.6) * 6.8;
        targetHeadY = -hopLift * 2.2;
        targetEarL = -7 + Math.sin(elapsed * 7.2) * 7;
        targetEarR = 7 - Math.sin(elapsed * 7.2) * 7;
        // Both paws bob cheerfully
        targetPawLY = -8 - Math.max(0, Math.sin(elapsed * 7.2 + 0.3)) * 5;
        targetPawLRot = 14 + Math.sin(elapsed * 7.2) * 9;
        targetPawRY = -8 - Math.max(0, Math.sin(elapsed * 7.2 + 0.3)) * 5;
        targetPawRRot = -14 - Math.sin(elapsed * 7.2) * 9;
        targetMouth = 0.48 + Math.sin(elapsed * 7.2) * 0.14;
        targetBlush = 0.78;
        targetHappy = 1;
      } else if (isHint) {
        // Adorable curious listening head tilt
        targetHeadRot = -10.5 + Math.sin(elapsed * 2.1) * 2.5;
        targetHeadX = -3.5;
        targetHeadY = -1.5 + breathe * -1.4;
        targetEarL = -6 + Math.sin(elapsed * 2.1) * 2.5;
        targetEarR = 9 + Math.sin(elapsed * 2.8) * 3.5; // Right ear perks inquisitively!
        targetPawRY = -5.5 + Math.sin(elapsed * 2.2) * 2;
        targetPawRRot = -10;
        targetBlush = 0.48;
      }

      // Add organic idle ear twitch
      if (elapsed >= nextTwitchAt) {
        twitchStart = elapsed;
        twitchRight = Math.random() > 0.45;
        nextTwitchAt = elapsed + 3.4 + Math.random() * 3.8;
      }
      const twitchAge = elapsed - twitchStart;
      if (twitchAge >= 0 && twitchAge < 0.38) {
        const twitchVal = Math.sin((twitchAge / 0.38) * Math.PI * 2) * 10;
        if (twitchRight) {
          targetEarR += twitchVal;
        } else {
          targetEarL -= twitchVal;
        }
      }

      // Apply click-to-pet elastic squash
      targetRootSX += petElastic * 0.11;
      targetRootSY -= petElastic * 0.1;

      // Smooth spring lerp for buttery transitions between moods
      const k = 1 - Math.exp(-dt * 11);
      const kFast = 1 - Math.exp(-dt * 18);

      st.rootY = lerp(st.rootY, targetRootY, k);
      st.rootScaleX = lerp(st.rootScaleX, targetRootSX, k);
      st.rootScaleY = lerp(st.rootScaleY, targetRootSY, k);
      st.bodyScaleY = lerp(st.bodyScaleY, targetBodySY, k);
      st.headRot = lerp(st.headRot, targetHeadRot, k);
      st.headY = lerp(st.headY, targetHeadY, k);
      st.headX = lerp(st.headX, targetHeadX, k);
      st.earLRot = lerp(st.earLRot, targetEarL, k);
      st.earRRot = lerp(st.earRRot, targetEarR, k);
      st.mouthOpen = lerp(st.mouthOpen, targetMouth, kFast);
      st.pawLY = lerp(st.pawLY, targetPawLY, k);
      st.pawLRot = lerp(st.pawLRot, targetPawLRot, k);
      st.pawRY = lerp(st.pawRY, targetPawRY, k);
      st.pawRRot = lerp(st.pawRRot, targetPawRRot, k);
      st.blushOpacity = lerp(st.blushOpacity, targetBlush, k);
      st.happyBlend = lerp(st.happyBlend, targetHappy, k);

      // Pendulum gold treble clef medallion follows head/hop acceleration gracefully
      const targetPendant =
        -st.headRot * 0.65 + Math.sin(elapsed * (isHappy ? 7.2 : 2.35) - 0.8) * (isHappy ? 9 : 2.6);
      st.pendantRot = lerp(st.pendantRot, targetPendant, 1 - Math.exp(-dt * 8.5));

      // Eye pupil tracking (mouse pointer or curious gentle glance on touch devices)
      let targetEyeX = Math.sin(elapsed * 0.85) * 1.4;
      let targetEyeY = Math.cos(elapsed * 0.65) * 0.7;
      if (isHint) {
        targetEyeX = 2.8 + Math.sin(elapsed * 1.5) * 0.8;
        targetEyeY = -1.8;
      } else if (pointerTargetRef.current.active) {
        targetEyeX = pointerTargetRef.current.x * 4.2;
        targetEyeY = pointerTargetRef.current.y * 2.8;
      }
      st.eyeX = lerp(st.eyeX, targetEyeX, 1 - Math.exp(-dt * 9));
      st.eyeY = lerp(st.eyeY, targetEyeY, 1 - Math.exp(-dt * 9));

      // 2. Apply transforms to SVG skeleton
      if (characterRootRef.current) {
        characterRootRef.current.setAttribute(
          'transform',
          `translate(120 ${204 + st.rootY}) scale(${st.rootScaleX.toFixed(4)} ${st.rootScaleY.toFixed(4)}) translate(-120 -204)`
        );
      }

      if (shadowRef.current) {
        const liftFactor = Math.max(0, -st.rootY / 14);
        shadowRef.current.setAttribute('rx', (52 * (1 - liftFactor * 0.18)).toFixed(2));
        shadowRef.current.setAttribute('opacity', (0.48 * (1 - liftFactor * 0.25)).toFixed(2));
      }

      if (bodyRef.current) {
        bodyRef.current.setAttribute(
          'transform',
          `translate(120 202) scale(1 ${st.bodyScaleY.toFixed(4)}) translate(-120 -202)`
        );
      }

      if (headRef.current) {
        headRef.current.setAttribute(
          'transform',
          `translate(${(120 + st.headX).toFixed(2)} ${(122 + st.headY).toFixed(2)}) rotate(${st.headRot.toFixed(2)}) translate(-120 -122)`
        );
      }

      if (leftEarRef.current) {
        leftEarRef.current.setAttribute(
          'transform',
          `rotate(${st.earLRot.toFixed(2)} 76 74)`
        );
      }

      if (rightEarRef.current) {
        rightEarRef.current.setAttribute(
          'transform',
          `rotate(${st.earRRot.toFixed(2)} 164 74)`
        );
      }

      if (pupilsRef.current) {
        pupilsRef.current.setAttribute(
          'transform',
          `translate(${st.eyeX.toFixed(2)} ${st.eyeY.toFixed(2)})`
        );
      }

      // Crossfade between big luminous open eyes and happy curved `^ ^` eyes
      if (eyesOpenRef.current && eyesHappyRef.current) {
        eyesOpenRef.current.setAttribute('opacity', (1 - st.happyBlend).toFixed(3));
        eyesHappyRef.current.setAttribute('opacity', st.happyBlend.toFixed(3));
      }

      // Articulated mouth (closed cute :3 smile vs animated open meow/happy smile)
      if (mouthOpenRef.current && mouthClosedRef.current) {
        const showOpen = st.mouthOpen > 0.06;
        mouthOpenRef.current.setAttribute('opacity', showOpen ? '1' : '0');
        mouthOpenRef.current.setAttribute(
          'transform',
          `translate(120 122) scale(${(0.86 + st.mouthOpen * 0.22).toFixed(3)} ${Math.max(0.15, st.mouthOpen).toFixed(3)}) translate(-120 -122)`
        );
        mouthClosedRef.current.setAttribute(
          'opacity',
          (1 - Math.min(1, st.mouthOpen * 1.4)).toFixed(3)
        );
      }

      if (blushRef.current) {
        blushRef.current.setAttribute('opacity', st.blushOpacity.toFixed(3));
      }

      // Subtle whisker bounce synced with breathing & mouth motion
      const whiskerBounce = Math.sin(elapsed * 2.35) * 2.5 + st.mouthOpen * 4.5;
      if (whiskersLRef.current) {
        whiskersLRef.current.setAttribute(
          'transform',
          `rotate(${(-whiskerBounce).toFixed(2)} 76 116)`
        );
      }
      if (whiskersRRef.current) {
        whiskersRRef.current.setAttribute(
          'transform',
          `rotate(${whiskerBounce.toFixed(2)} 164 116)`
        );
      }

      if (leftPawRef.current) {
        leftPawRef.current.setAttribute(
          'transform',
          `translate(0 ${st.pawLY.toFixed(2)}) rotate(${st.pawLRot.toFixed(2)} 96 190)`
        );
      }

      if (rightPawRef.current) {
        rightPawRef.current.setAttribute(
          'transform',
          `translate(0 ${st.pawRY.toFixed(2)}) rotate(${st.pawRRot.toFixed(2)} 144 190)`
        );
      }

      if (pendantRef.current) {
        pendantRef.current.setAttribute(
          'transform',
          `rotate(${st.pendantRot.toFixed(2)} 120 146)`
        );
      }

      // Live smooth cubic-bezier tail swish
      const sway1 = Math.sin(st.tailPhase) * (isHappy ? 14 : 9);
      const sway2 = Math.cos(st.tailPhase - 0.65) * (isHappy ? 18 : 11);
      const liftY = isHappy ? -10 : 0;
      const tailD = `M 150 184 C 182 ${(182 + sway1 * 0.35).toFixed(1)}, ${(194 + sway1 * 0.6).toFixed(1)} ${(156 + sway2 * 0.45 + liftY).toFixed(1)}, ${(184 + sway2).toFixed(1)} ${(132 + sway1 * 0.55 + liftY).toFixed(1)}`;
      if (tailPathRef.current) tailPathRef.current.setAttribute('d', tailD);
      if (tailHighlightRef.current) tailHighlightRef.current.setAttribute('d', tailD);

      if (auraRef.current) {
        const auraOp = isHappy
          ? 0.24 + Math.sin(elapsed * 5.2) * 0.06
          : isTalking
            ? 0.14 + Math.sin(elapsed * 3.2) * 0.03
            : 0.09 + breathe * 0.02;
        auraRef.current.setAttribute('opacity', auraOp.toFixed(3));
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handlePetMiyo = () => {
    pianoSynth.playMiyoPurr();
    petPulseRef.current = 1;
    setIsPetted(true);
    if (petTimerRef.current !== null) {
      window.clearTimeout(petTimerRef.current);
    }
    petTimerRef.current = window.setTimeout(() => {
      setIsPetted(false);
    }, 1850);
  };

  const isTalking = effectiveMood === 'talking';
  const isHappy = effectiveMood === 'happy';
  const isHint = effectiveMood === 'hint';

  const isRowOnly = layout !== 'vertical' && size === 'sm';
  const bubbleFlexClasses = isRowOnly
    ? 'flex-1 min-w-0'
    : layout === 'vertical'
      ? 'w-full mland:w-auto mland:flex-1 min-w-0'
      : 'w-full sm:w-auto sm:flex-1 mland:w-auto mland:flex-1 min-w-0';

  return (
    <div
      className={`shrink-0 flex ${
        layout === 'vertical'
          ? 'flex-col mland:flex-row items-center text-center mland:text-left gap-3 sm:gap-4'
          : size === 'sm'
            ? 'flex-row items-center gap-3 sm:gap-4 mland:gap-2.5'
            : 'flex-col sm:flex-row mland:flex-row items-center sm:items-start gap-3.5 sm:gap-5'
      } ${className}`}
    >
      {/* Animated Cute Scottish Fold Miyo Stage */}
      <div
        className={`relative shrink-0 flex items-center justify-center select-none ${sizeClasses}`}
      >
        {/* Expanding Golden Purr Rings when Happy / Petted */}
        {isHappy && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-2 rounded-full border border-[#E2C07D]/55 animate-miyo-purr"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-2 rounded-full border border-[#E2C07D]/32 animate-miyo-purr"
              style={{ animationDelay: '0.7s' }}
            />
          </>
        )}

        <button
          ref={stageRef}
          type="button"
          data-sound-custom="true"
          onClick={handlePetMiyo}
          aria-label={en ? 'Pet Miyo and hear her purr' : "Miyo'yu sev ve mırlamasını dinle"}
          title={en ? 'Pet Miyo' : "Miyo'yu sev"}
          className="relative w-full h-full rounded-full focus-visible:outline-2 focus-visible:outline-[#E2C07D] focus-visible:outline-offset-2 transition-transform active:scale-95"
        >
          <svg
            viewBox="0 0 240 240"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full overflow-visible"
          >
            <defs>
              {/* Soft Plush Silver-Blue Scottish Fold Fur Gradients */}
              <radialGradient id={`${uid}-fur-head`} cx="44%" cy="32%" r="68%">
                <stop offset="0%" stopColor="#C4D1E2" />
                <stop offset="52%" stopColor="#94A5BC" />
                <stop offset="100%" stopColor="#6D7F96" />
              </radialGradient>

              <linearGradient id={`${uid}-fur-body`} x1="50%" y1="0%" x2="50%" y2="100%">
                <stop offset="0%" stopColor="#9BAAC0" />
                <stop offset="65%" stopColor="#7C8EA6" />
                <stop offset="100%" stopColor="#5F7087" />
              </linearGradient>

              <linearGradient id={`${uid}-fur-ear`} x1="40%" y1="0%" x2="60%" y2="100%">
                <stop offset="0%" stopColor="#A6B6CC" />
                <stop offset="100%" stopColor="#6C7D94" />
              </linearGradient>

              <linearGradient id={`${uid}-fur-tail`} x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#6E8097" />
                <stop offset="60%" stopColor="#98A9BF" />
                <stop offset="100%" stopColor="#B8C6D8" />
              </linearGradient>

              <radialGradient id={`${uid}-cream`} cx="50%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#F2F5FA" />
                <stop offset="100%" stopColor="#CBD5E3" />
              </radialGradient>

              {/* Luminous Honey-Amber Iris */}
              <radialGradient id={`${uid}-iris`} cx="50%" cy="62%" r="58%">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="48%" stopColor="#F59E0B" />
                <stop offset="86%" stopColor="#C26408" />
                <stop offset="100%" stopColor="#7C2D12" />
              </radialGradient>

              {/* 24k Brushed Gold Medallion */}
              <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FEF3C7" />
                <stop offset="42%" stopColor="#FBBF24" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>

              {/* Nocturnal Conservatory Halo */}
              <radialGradient id={`${uid}-aura`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#E2C07D" stopOpacity="0.85" />
                <stop offset="62%" stopColor="#E2C07D" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#0A0F1A" stopOpacity="0" />
              </radialGradient>

              {/* Soft Eye Clip Masks for Crisp Organic Blinking */}
              <clipPath id={`${uid}-eye-l`}>
                <circle cx="95" cy="102" r="15.2" />
              </clipPath>
              <clipPath id={`${uid}-eye-r`}>
                <circle cx="145" cy="102" r="15.2" />
              </clipPath>
            </defs>

            {/* Ambient Warm Conservatory Backlight */}
            <circle
              ref={auraRef}
              cx="120"
              cy="124"
              r="104"
              fill={`url(#${uid}-aura)`}
              opacity="0.1"
            />

            {/* Subtle Medallion Backdrop Disc */}
            <circle
              cx="120"
              cy="124"
              r="94"
              fill="#0E1422"
              fillOpacity="0.78"
              stroke="#E2C07D"
              strokeOpacity={isHappy ? '0.48' : '0.22'}
              strokeWidth="1.5"
            />

            {/* Grounded Contact Shadow */}
            <ellipse
              ref={shadowRef}
              cx="120"
              cy="206"
              rx="52"
              ry="10"
              fill="#05080F"
              opacity="0.48"
            />

            {/* Root Articulated Character Container */}
            <g ref={characterRootRef}>
              <g className="animate-miyo-svg-breathe">
                {/* 1. Live Swishing Plush Tail */}
              <path
                ref={tailPathRef}
                d="M 150 184 C 182 182, 194 156, 184 132"
                stroke={`url(#${uid}-fur-tail)`}
                strokeWidth="17"
                strokeLinecap="round"
                fill="none"
              />
              <path
                ref={tailHighlightRef}
                d="M 150 184 C 182 182, 194 156, 184 132"
                stroke="#DCE5F0"
                strokeOpacity="0.34"
                strokeWidth="5"
                strokeLinecap="round"
                fill="none"
              />

              {/* 2. Seated Plush Torso */}
              <g ref={bodyRef}>
                <path
                  d="M 85 138 C 72 154, 67 178, 76 196 C 83 205, 102 206, 120 206 C 138 206, 157 205, 164 196 C 173 178, 168 154, 155 138 Z"
                  fill={`url(#${uid}-fur-body)`}
                />

                {/* Soft Cream-Silver Fluffy Chest Patch */}
                <path
                  d="M 100 148 C 94 164, 98 186, 120 190 C 142 186, 146 164, 140 148 C 133 153, 126 151, 120 155 C 114 151, 107 153, 100 148 Z"
                  fill={`url(#${uid}-cream)`}
                  opacity="0.9"
                />

                {/* Cozy Seated Haunch Shading */}
                <path
                  d="M 79 172 C 74 184, 78 195, 89 199"
                  stroke="#536379"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  opacity="0.45"
                />
                <path
                  d="M 161 172 C 166 184, 162 195, 151 199"
                  stroke="#536379"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  opacity="0.45"
                />
              </g>

              {/* 3. Midnight-Velvet Collar & Pendulum 24k Gold Treble Clef Medallion */}
              <g>
                <path
                  d="M 84 137 Q 120 154 156 137"
                  stroke="#0E1422"
                  strokeWidth="9.5"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M 86 137 Q 120 153 154 137"
                  stroke="#E2C07D"
                  strokeOpacity="0.45"
                  strokeWidth="1.3"
                  strokeDasharray="3 3"
                  strokeLinecap="round"
                  fill="none"
                />

                {/* Swinging Gold Pendant */}
                <g ref={pendantRef}>
                  {/* Tiny Bail Ring */}
                  <circle
                    cx="120"
                    cy="147.5"
                    r="3.2"
                    stroke={`url(#${uid}-gold)`}
                    strokeWidth="2"
                    fill="none"
                  />
                  {/* Outer 24k Gold Medallion Bezel */}
                  <circle
                    cx="120"
                    cy="161"
                    r="12.5"
                    fill={`url(#${uid}-gold)`}
                  />
                  {/* Inner Nocturnal Enamel Disc */}
                  <circle cx="120" cy="161" r="9.8" fill="#0B101C" />
                  {/* Crisp Inline SVG Champagne Treble Clef */}
                  <g transform="translate(115.36, 151.72) scale(0.145)">
                    <TrebleClefStaffGlyph color="#F2DCAC" />
                  </g>
                  {/* Specular Gold Glint */}
                  <circle cx="114.5" cy="153.5" r="1.6" fill="#FFFBEB" opacity="0.85" />
                </g>
              </g>

              {/* 4. Plump Front Paws (Articulated for Conducting & Happy Clapping) */}
              <g ref={leftPawRef}>
                <ellipse
                  cx="96"
                  cy="195"
                  rx="14.5"
                  ry="11.5"
                  fill={`url(#${uid}-cream)`}
                  stroke="#70829A"
                  strokeWidth="1.2"
                />
                <path
                  d="M 91 199 L 91 205 M 96 200 L 96 206 M 101 199 L 101 205"
                  stroke="#8D9FB5"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </g>

              <g ref={rightPawRef}>
                <ellipse
                  cx="144"
                  cy="195"
                  rx="14.5"
                  ry="11.5"
                  fill={`url(#${uid}-cream)`}
                  stroke="#70829A"
                  strokeWidth="1.2"
                />
                {/* Cute subtle pink paw bean peeks when raised */}
                {(isTalking || isHappy) && (
                  <ellipse
                    cx="144"
                    cy="195"
                    rx="5"
                    ry="3.6"
                    fill="#F3A6B3"
                    opacity="0.55"
                  />
                )}
                <path
                  d="M 139 199 L 139 205 M 144 200 L 144 206 M 149 199 L 149 205"
                  stroke="#8D9FB5"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </g>

              {/* 5. Articulated Head Hierarchy */}
              <g ref={headRef}>
                {/* Left Folded Scottish Fold Ear */}
                <g ref={leftEarRef}>
                  {/* Ear Fold Shadow */}
                  <path
                    d="M 85 60 C 67 56, 54 69, 54 88 C 65 89, 78 81, 88 70 Z"
                    fill="#5B6C82"
                    opacity="0.55"
                    transform="translate(1, 3.5)"
                  />
                  {/* Folded Plush Ear Cap */}
                  <path
                    d="M 88 58 C 68 53, 53 67, 54 87 C 66 87, 79 78, 90 66 Z"
                    fill={`url(#${uid}-fur-ear)`}
                  />
                  {/* Soft Ear Fold Highlight */}
                  <path
                    d="M 83 61 C 69 59, 60 68, 59 79"
                    stroke="#D1DCE9"
                    strokeOpacity="0.45"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>

                {/* Right Folded Scottish Fold Ear */}
                <g ref={rightEarRef}>
                  <path
                    d="M 155 60 C 173 56, 186 69, 186 88 C 175 89, 162 81, 152 70 Z"
                    fill="#5B6C82"
                    opacity="0.55"
                    transform="translate(-1, 3.5)"
                  />
                  <path
                    d="M 152 58 C 172 53, 187 67, 186 87 C 174 87, 161 78, 150 66 Z"
                    fill={`url(#${uid}-fur-ear)`}
                  />
                  <path
                    d="M 157 61 C 171 59, 180 68, 181 79"
                    stroke="#D1DCE9"
                    strokeOpacity="0.45"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>

                {/* Soft Plush Round Head Silhouette with Cute Cheek Tufts */}
                <path
                  d="M 62 103
                     C 60 66, 86 52, 120 52
                     C 154 52, 180 66, 178 103
                     L 183 108 L 177 113 L 181 119
                     C 174 134, 151 144, 120 144
                     C 89 144, 66 134, 59 119
                     L 63 113 L 57 108 Z"
                  fill={`url(#${uid}-fur-head)`}
                />

                {/* Subtle Soft Forehead Velvet Stripes */}
                <g stroke="#5F7189" strokeWidth="3.2" strokeLinecap="round" opacity="0.34">
                  <path d="M 120 56 L 120 69" />
                  <path d="M 109 58 Q 112 65 113 70" />
                  <path d="M 131 58 Q 128 65 127 70" />
                </g>

                {/* Rosy Cheek Blush */}
                <g ref={blushRef} opacity="0.42">
                  <ellipse cx="77" cy="117" rx="10.5" ry="6" fill="#F49BA8" />
                  <ellipse cx="163" cy="117" rx="10.5" ry="6" fill="#F49BA8" />
                </g>

                {/* Cute Plump Muzzle Cushions */}
                <ellipse cx="110" cy="122" rx="13.5" ry="10.5" fill={`url(#${uid}-cream)`} opacity="0.88" />
                <ellipse cx="130" cy="122" rx="13.5" ry="10.5" fill={`url(#${uid}-cream)`} opacity="0.88" />

                {/* OPEN EXPRESSIVE LUMINOUS AMBER EYES */}
                <g ref={eyesOpenRef}>
                  {/* Left Eye */}
                  <circle cx="95" cy="102" r="16.4" fill="#1E273A" />
                  <g clipPath={`url(#${uid}-eye-l)`}>
                    <circle cx="95" cy="102" r="15.2" fill={`url(#${uid}-iris)`} />
                    {/* Subtle Upper Eyelash Shadow */}
                    <ellipse cx="95" cy="89" rx="16" ry="7" fill="#522607" opacity="0.36" />
                  </g>

                  {/* Right Eye */}
                  <circle cx="145" cy="102" r="16.4" fill="#1E273A" />
                  <g clipPath={`url(#${uid}-eye-r)`}>
                    <circle cx="145" cy="102" r="15.2" fill={`url(#${uid}-iris)`} />
                    <ellipse cx="145" cy="89" rx="16" ry="7" fill="#522607" opacity="0.36" />
                  </g>

                  {/* Tracking Pupils + Dual Specular Catchlights */}
                  <g ref={pupilsRef}>
                    {/* Left Pupil */}
                    <g clipPath={`url(#${uid}-eye-l)`}>
                      <circle cx="95" cy="102" r="8.4" fill="#101624" />
                      <circle cx="90.5" cy="96.5" r="4.3" fill="#FFFFFF" />
                      <circle cx="100" cy="107" r="1.9" fill="#FEF3C7" opacity="0.92" />
                    </g>
                    {/* Right Pupil */}
                    <g clipPath={`url(#${uid}-eye-r)`}>
                      <circle cx="145" cy="102" r="8.4" fill="#101624" />
                      <circle cx="140.5" cy="96.5" r="4.3" fill="#FFFFFF" />
                      <circle cx="150" cy="107" r="1.9" fill="#FEF3C7" opacity="0.92" />
                    </g>
                  </g>

                  {/* CSS @keyframes Periodic Idle Blinking Eyelids */}
                  <g clipPath={`url(#${uid}-eye-l)`}>
                    <rect
                      x="76"
                      y="85"
                      width="38"
                      height="36"
                      fill="#8B9CB4"
                      className="animate-miyo-svg-blink"
                    />
                  </g>
                  <g clipPath={`url(#${uid}-eye-r)`}>
                    <rect
                      x="126"
                      y="85"
                      width="38"
                      height="36"
                      fill="#8B9CB4"
                      className="animate-miyo-svg-blink"
                    />
                  </g>
                </g>

                {/* HAPPY CURVED SMILING EYES (^  ^) */}
                <g ref={eyesHappyRef} opacity="0">
                  <path
                    d="M 81 105 Q 95 89 109 105"
                    stroke="#1E273A"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M 131 105 Q 145 89 159 105"
                    stroke="#1E273A"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                    fill="none"
                  />
                  {/* Cute tiny joy crinkles */}
                  <path
                    d="M 78 103 L 82 100 M 162 103 L 158 100"
                    stroke="#1E273A"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </g>

                {/* Delicate Coral-Pink Button Nose */}
                <path
                  d="M 115.2 114.2 C 115.2 112.4, 124.8 112.4, 124.8 114.2 C 124.8 116.8, 121.6 119.5, 120 119.5 C 118.4 119.5, 115.2 116.8, 115.2 114.2 Z"
                  fill="#EB8C9C"
                />
                <ellipse cx="118.5" cy="114.6" rx="1.6" ry="0.9" fill="#FFF1F3" opacity="0.85" />

                {/* Closed Cute Cat :3 Smile */}
                <g ref={mouthClosedRef}>
                  <path
                    d="M 120 119.2 L 120 122.4 M 120 122.4 Q 114.5 127.8 109.5 123.5 M 120 122.4 Q 125.5 127.8 130.5 123.5"
                    stroke="#2B364B"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </g>

                {/* Articulated Open-Meow / Happy Mouth */}
                <g ref={mouthOpenRef} opacity="0">
                  <path
                    d="M 111.5 122.5 Q 120 120.5 128.5 122.5 C 128 132.5, 124.5 136, 120 136 C 115.5 136, 112 132.5, 111.5 122.5 Z"
                    fill="#7A3147"
                  />
                  <ellipse cx="120" cy="132" rx="5.2" ry="3.2" fill="#F48CA2" />
                  <path
                    d="M 120 119.2 L 120 122.2 M 110.5 123 Q 115.5 124.2 120 122.2 Q 124.5 124.2 129.5 123"
                    stroke="#2B364B"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>

                {/* Animated Fine Whiskers */}
                <g
                  ref={whiskersLRef}
                  stroke="#E2E8F0"
                  strokeOpacity="0.68"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                >
                  <path d="M 76 113 Q 58 110 43 112" />
                  <path d="M 76 118 Q 57 119 42 123" />
                  <path d="M 78 123 Q 61 127 49 133" />
                </g>

                <g
                  ref={whiskersRRef}
                  stroke="#E2E8F0"
                  strokeOpacity="0.68"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                >
                  <path d="M 164 113 Q 182 110 197 112" />
                  <path d="M 164 118 Q 183 119 198 123" />
                  <path d="M 162 123 Q 179 127 191 133" />
                </g>
              </g>
              </g>
            </g>
          </svg>
        </button>

        {/* Floating Golden Musical Notes & Sparkles for Happy / Talking / Hint */}
        {isHappy && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible">
            <span
              className="absolute top-1 left-2 text-lg text-[#F2DCAC] drop-shadow-[0_2px_6px_rgba(226,192,125,0.6)] animate-miyo-note"
              style={{ animationDelay: '0ms' }}
            >
              ♪
            </span>
            <span
              className="absolute top-0 right-3 text-xl text-[#E2C07D] drop-shadow-[0_2px_6px_rgba(226,192,125,0.6)] animate-miyo-note"
              style={{ animationDelay: '520ms' }}
            >
              ♫
            </span>
            <span
              className="absolute top-10 -right-1 text-sm text-[#FAF0D7] drop-shadow-[0_2px_6px_rgba(226,192,125,0.6)] animate-miyo-note"
              style={{ animationDelay: '1040ms' }}
            >
              ✦
            </span>
          </div>
        )}

        {isTalking && !isHappy && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible">
            <span
              className="absolute top-2 right-2 text-base text-[#F2DCAC] animate-miyo-note"
              style={{ animationDelay: '100ms' }}
            >
              ♪
            </span>
            <span
              className="absolute top-8 right-0 text-sm text-[#E2C07D] animate-miyo-note"
              style={{ animationDelay: '950ms' }}
            >
              ♫
            </span>
          </div>
        )}

        {isHint && !isHappy && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible">
            <span
              className="absolute top-2 right-3 text-base text-[#E2C07D] animate-miyo-note"
              style={{ animationDelay: '150ms' }}
            >
              ♪
            </span>
          </div>
        )}
      </div>

      {/* Refined Conservatory Speech Bubble */}
      {speech && (
        <div
          className={`relative ${bubbleFlexClasses} rounded-xl sm:rounded-2xl card-recessed transition-colors duration-200 ${
            compact
              ? 'px-2.5 py-1.5 sm:px-3 sm:py-2'
              : 'px-3.5 py-2.5 sm:px-4 sm:py-3'
          } ${
            isHappy
              ? '!border-[#10B981]/40'
              : isHint
                ? '!border-[#E2C07D]/45'
                : ''
          }`}
        >
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[#94A3B8] mb-1">
            <span className="font-semibold text-[#E2C07D] shrink-0">Miyo</span>
            <span aria-hidden="true" className="text-[#475569]">
              ·
            </span>
            <span className="truncate">
              {isPetted
                ? en
                  ? 'Purring...'
                  : 'Mırlıyor...'
                : accentLabel ??
                  (isHappy
                    ? en
                      ? 'Celebrating'
                      : 'Kutluyor'
                    : isHint
                      ? en
                        ? 'Ear Tip'
                        : 'Kulak İpucu'
                      : isTalking
                        ? en
                          ? 'Level Guide'
                          : 'Bölüm Rehberi'
                        : en
                          ? 'Conservatory Guide'
                          : 'Konservatuvar Rehberi')}
            </span>
          </div>
          <p
            className={`text-[#F8F6F1]/95 ${
              compact
                ? 'text-xs sm:text-[13px] leading-snug'
                : 'text-xs sm:text-sm leading-relaxed'
            }`}
          >
            {speech}
          </p>
        </div>
      )}
    </div>
  );
};
