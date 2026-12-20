import * as THREE from 'three';
import { isEn } from '../i18n';
import {
  applyUltraSharpColorTextureSettings,
  getMRQualityProfile,
} from './mrQualityConfig';

interface FireworkRocket {
  headMesh: THREE.Mesh;
  trailLine: THREE.Line;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  targetY: number;
  colorHex: number;
  exploded: boolean;
  age: number;
}

interface FireworkBurst {
  points: THREE.Points;
  velocities: Float32Array;
  age: number;
  maxAge: number;
  drag: number;
  gravity: number;
  baseSize: number;
}

interface PopUpItem {
  object: THREE.Object3D;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  baseScale: number;
  age: number;
  maxAge: number;
  gravity: number;
  billboard: boolean;
  flutterPhase: number;
  wobbleAmp?: number;
  baseX?: number;
  disposeMaterial?: boolean;
  disposeGeometry?: boolean;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  maxScale: number;
  faceCamera: boolean;
  delay?: number;
}

interface DelayedGuideBurst {
  pos: THREE.Vector3;
  delay: number;
}

const FIREWORK_PALETTE = [
  0xfbbf24, // Conservatory Gold
  0x34d399, // Emerald
  0x38bdf8, // Sky Sapphire
  0xf472b6, // Rose Pink
  0xa78bfa, // Amethyst
  0xfb923c, // Warm Tangerine
  0xfef08a, // Champagne Spark
];

const CONFETTI_COLORS = [
  0xf59e0b,
  0x34d399,
  0x38bdf8,
  0xf43f5e,
  0xc084fc,
  0xfef08a,
  0xfb7185,
];

const POPUP_PHRASES_TR = [
  'MİYAV! ★★★',
  'HARİKA! ♪♫',
  'MÜKEMMEL! ★',
  'BRAVO! ♫★',
  'EFSANE! ★★★',
];

const POPUP_PHRASES_EN = [
  'MEOW! ★★★',
  'AMAZING! ♪♫',
  'PERFECT! ★',
  'BRAVO! ♫★',
  'LEGENDARY! ★',
];

const WRONG_PHRASES_TR = [
  'NEREDEYSE! ♪',
  'TEKRAR DİNLE ♪',
  'YAKLAŞTIN! ♫',
];

const WRONG_PHRASES_EN = [
  'ALMOST! ♪',
  'LISTEN AGAIN ♪',
  'SO CLOSE! ♫',
];

const _tmpVec = new THREE.Vector3();

/**
 * MRCelebrationFX
 * Renders an extravagant, eye-close 3D celebratory spectacle in VR/MR on correct answers,
 * plus a conservatory warm rose-amber gentle wave, falling pale coral notes, softly wobbling
 * glass prompt, and delayed golden guiding spotlight over the right answer on mistakes.
 */
export class MRCelebrationFX {
  private readonly parent: THREE.Object3D;
  private readonly maxAniso: number;

  private readonly rockets: FireworkRocket[] = [];
  private readonly bursts: FireworkBurst[] = [];
  private readonly popUps: PopUpItem[] = [];
  private readonly rings: ShockwaveRing[] = [];
  private readonly delayedGuides: DelayedGuideBurst[] = [];

  // Shared procedural geometries & materials for silky 72–90 FPS grand finales
  private readonly starGeo: THREE.ExtrudeGeometry;
  private readonly noteGeo: THREE.ExtrudeGeometry;
  private readonly confettiGeo: THREE.PlaneGeometry;
  private readonly bannerGeo: THREE.PlaneGeometry;
  private readonly streakGeo: THREE.PlaneGeometry;
  private readonly ringGeo: THREE.RingGeometry;
  private readonly rocketHeadGeo: THREE.SphereGeometry;
  private readonly sparkleTex: THREE.CanvasTexture;
  private readonly starMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly wrongNoteMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly confettiMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly bannerTexturesTr: THREE.CanvasTexture[] = [];
  private readonly bannerTexturesEn: THREE.CanvasTexture[] = [];
  private readonly wrongBannerTexturesTr: THREE.CanvasTexture[] = [];
  private readonly wrongBannerTexturesEn: THREE.CanvasTexture[] = [];

  constructor(parent: THREE.Object3D, maxAnisotropy = 8) {
    this.parent = parent;
    this.maxAniso = maxAnisotropy;

    this.starGeo = this.createBeveledStarGeometry(0.034, 0.015, 0.01);
    this.noteGeo = this.createBeveledEighthNoteGeometry();
    this.confettiGeo = new THREE.PlaneGeometry(0.028, 0.013);
    this.bannerGeo = new THREE.PlaneGeometry(0.46, 0.145);
    this.streakGeo = new THREE.PlaneGeometry(0.22, 0.064);
    this.ringGeo = new THREE.RingGeometry(0.042, 0.06, 36);
    this.rocketHeadGeo = new THREE.SphereGeometry(0.011, 8, 6);
    this.sparkleTex = this.createRadialSparkleTexture();

    for (const hex of FIREWORK_PALETTE) {
      this.starMaterials.push(
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 0.65,
          metalness: 0.82,
          roughness: 0.2,
        })
      );
    }

    for (const hex of CONFETTI_COLORS) {
      this.confettiMaterials.push(
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 0.42,
          metalness: 0.5,
          roughness: 0.28,
          side: THREE.DoubleSide,
        })
      );
    }

    for (const hex of [0xfda4af, 0xfb7185, 0xfbbf24]) {
      this.wrongNoteMaterials.push(
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 0.35,
          metalness: 0.4,
          roughness: 0.35,
          transparent: true,
          opacity: 0.88,
        })
      );
    }

    for (const phrase of POPUP_PHRASES_TR) {
      this.bannerTexturesTr.push(this.createBannerTexture(phrase, 'celebration'));
    }
    for (const phrase of POPUP_PHRASES_EN) {
      this.bannerTexturesEn.push(this.createBannerTexture(phrase, 'celebration'));
    }
    for (const phrase of WRONG_PHRASES_TR) {
      this.wrongBannerTexturesTr.push(this.createBannerTexture(phrase, 'wrong'));
    }
    for (const phrase of WRONG_PHRASES_EN) {
      this.wrongBannerTexturesEn.push(this.createBannerTexture(phrase, 'wrong'));
    }
  }

  private createBeveledStarGeometry(outerR: number, innerR: number, depth: number): THREE.ExtrudeGeometry {
    const shape = new THREE.Shape();
    const spikes = 5;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.0028,
      bevelSize: 0.0024,
      bevelSegments: 2,
    });
    geo.center();
    return geo;
  }

  private createBeveledEighthNoteGeometry(): THREE.ExtrudeGeometry {
    // Sleek 3D extruded musical eighth note (♪) silhouette
    const unified = new THREE.Shape();
    unified.moveTo(-0.017, -0.016);
    unified.quadraticCurveTo(-0.017, -0.027, -0.004, -0.027);
    unified.quadraticCurveTo(0.008, -0.027, 0.008, -0.015);
    unified.lineTo(0.008, 0.014);
    unified.quadraticCurveTo(0.021, 0.010, 0.025, -0.001);
    unified.quadraticCurveTo(0.028, 0.017, 0.008, 0.028);
    unified.lineTo(0.002, 0.028);
    unified.lineTo(0.002, -0.009);
    unified.quadraticCurveTo(-0.003, -0.006, -0.009, -0.007);
    unified.quadraticCurveTo(-0.017, -0.009, -0.017, -0.016);
    unified.closePath();

    const geo = new THREE.ExtrudeGeometry(unified, {
      depth: 0.0075,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.0016,
      bevelSegments: 2,
      curveSegments: 8,
    });
    geo.center();
    return geo;
  }

  private createRadialSparkleTexture(): THREE.CanvasTexture {
    const q = getMRQualityProfile();
    const size = q.supports4K ? 128 : 64;
    const half = size * 0.5;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(half, half, size * 0.02, half, half, half * 0.94);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.28, 'rgba(255, 250, 224, 0.96)');
      grad.addColorStop(0.62, 'rgba(251, 191, 36, 0.45)');
      grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    applyUltraSharpColorTextureSettings(tex, this.maxAniso);
    return tex;
  }

  private createBannerTexture(
    phrase: string,
    variant: 'celebration' | 'streak' | 'wrong' = 'celebration'
  ): THREE.CanvasTexture {
    const q = getMRQualityProfile();
    const scale = q.supports4K ? 2 : 1;
    const isStreakPill = variant === 'streak';
    const w = isStreakPill ? 320 : 512;
    const h = isStreakPill ? 96 : 160;
    const canvas = document.createElement('canvas');
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(scale, scale);
      ctx.clearRect(0, 0, w, h);

      if (variant === 'streak') {
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#065F46');
        grad.addColorStop(0.5, '#10B981');
        grad.addColorStop(1, '#34D399');
        ctx.fillStyle = grad;
        ctx.strokeStyle = '#ECFDF5';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.roundRect(10, 12, w - 20, h - 24, 34);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#041B15';
        ctx.font = '800 36px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(phrase, w * 0.5, h * 0.52);
      } else if (variant === 'wrong') {
        // Warm conservatory smoked rose-amber glass pill (gentle, dignified, encouraging)
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, 'rgba(62, 20, 36, 0.92)');
        grad.addColorStop(0.55, 'rgba(92, 28, 46, 0.92)');
        grad.addColorStop(1, 'rgba(72, 34, 24, 0.92)');

        ctx.fillStyle = grad;
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.roundRect(14, 18, w - 28, h - 36, 42);
        ctx.fill();
        ctx.stroke();

        const sheen = ctx.createLinearGradient(0, 20, 0, h * 0.48);
        sheen.addColorStop(0, 'rgba(255, 228, 230, 0.18)');
        sheen.addColorStop(1, 'rgba(255, 228, 230, 0.0)');
        ctx.fillStyle = sheen;
        ctx.beginPath();
        ctx.roundRect(22, 24, w - 44, h * 0.34, 34);
        ctx.fill();

        ctx.fillStyle = '#FFE4E6';
        ctx.font = '800 46px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(phrase, w * 0.5, h * 0.52);
      } else {
        // Outer luminous champagne glow frame + vivid gold medal banner
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#B45309');
        grad.addColorStop(0.35, '#F59E0B');
        grad.addColorStop(0.68, '#FDE047');
        grad.addColorStop(1, '#F59E0B');

        ctx.fillStyle = grad;
        ctx.strokeStyle = '#FFFBEB';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.roundRect(14, 16, w - 28, h - 32, 46);
        ctx.fill();
        ctx.stroke();

        // Top glossy highlight strip
        const sheen = ctx.createLinearGradient(0, 18, 0, h * 0.52);
        sheen.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
        sheen.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
        ctx.fillStyle = sheen;
        ctx.beginPath();
        ctx.roundRect(22, 22, w - 44, h * 0.36, 36);
        ctx.fill();

        ctx.fillStyle = '#0B1120';
        ctx.font = '900 56px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(phrase, w * 0.5, h * 0.53);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    applyUltraSharpColorTextureSettings(tex, this.maxAniso);
    return tex;
  }

  /**
   * Launches an extravagant, eye-close 3D celebratory spectacle centered right in front of the user:
   * - 2 immediate close-up foreground firework bursts + 6–8 staggered rising firework rockets
   * - Large glowing spring-popping 3D celebration banner + streak pill
   * - 18 big beveled 3D metallic stars & 8 spinning 3D golden eighth-notes
   * - 54 fluttering metallic confetti ribbons filling the stereo field
   * - Triple camera-facing expanding luminous shockwave rings
   */
  public triggerFullCelebration(originLocal: THREE.Vector3, streakCount = 1): void {
    // 1. IMMEDIATE twin close-up star-shell bursts flanking the viewer's gaze (instant gratification!)
    const leftBurstPos = new THREE.Vector3(originLocal.x - 0.24, originLocal.y + 0.08, originLocal.z - 0.04);
    const rightBurstPos = new THREE.Vector3(originLocal.x + 0.24, originLocal.y + 0.1, originLocal.z - 0.04);
    this.spawnFireworkShell(leftBurstPos, FIREWORK_PALETTE[0], 88, 0.62, 1.55, 0.036);
    this.spawnFireworkShell(rightBurstPos, FIREWORK_PALETTE[1], 88, 0.62, 1.55, 0.036);

    // 2. Launch 6 staggered grand-finale 3D Firework Rockets right around the foreground arc (+2 on streak!)
    const rocketSpecs = [
      { dx: -0.34, dz: -0.08, targetY: originLocal.y + 0.26, color: FIREWORK_PALETTE[0], delay: 0.02 },
      { dx: 0.34, dz: -0.08, targetY: originLocal.y + 0.29, color: FIREWORK_PALETTE[1], delay: 0.07 },
      { dx: 0.0, dz: -0.14, targetY: originLocal.y + 0.36, color: FIREWORK_PALETTE[2], delay: 0.14 },
      { dx: -0.2, dz: -0.12, targetY: originLocal.y + 0.32, color: FIREWORK_PALETTE[3], delay: 0.24 },
      { dx: 0.22, dz: -0.12, targetY: originLocal.y + 0.34, color: FIREWORK_PALETTE[4], delay: 0.31 },
      { dx: 0.02, dz: -0.06, targetY: originLocal.y + 0.22, color: FIREWORK_PALETTE[6], delay: 0.42 },
    ];
    if (streakCount >= 2) {
      rocketSpecs.push(
        { dx: -0.44, dz: -0.14, targetY: originLocal.y + 0.38, color: FIREWORK_PALETTE[5], delay: 0.48 },
        { dx: 0.44, dz: -0.14, targetY: originLocal.y + 0.38, color: FIREWORK_PALETTE[0], delay: 0.54 }
      );
    }

    rocketSpecs.forEach((spec) => {
      const startPos = new THREE.Vector3(
        originLocal.x + spec.dx * 0.72,
        Math.max(0.02, originLocal.y - 0.22),
        originLocal.z + spec.dz
      );
      this.spawnRocket(
        startPos,
        spec.targetY + (Math.random() - 0.5) * 0.06,
        spec.color,
        spec.delay
      );
    });

    // 3. Large Bouncy 3D Pop-Up Celebration Banner RIGHT IN FRONT OF THE USER'S EYES
    const pool = isEn() ? this.bannerTexturesEn : this.bannerTexturesTr;
    const tex = pool[Math.floor(Math.random() * pool.length)];
    const bannerMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const bannerMesh = new THREE.Mesh(this.bannerGeo, bannerMat);
    bannerMesh.position.set(originLocal.x, originLocal.y + 0.06, originLocal.z + 0.06);
    bannerMesh.renderOrder = 30;
    this.parent.add(bannerMesh);
    this.popUps.push({
      object: bannerMesh,
      vel: new THREE.Vector3(0, 0.075, 0.015),
      rotVel: new THREE.Vector3(0, 0, 0),
      baseScale: 1.05,
      age: 0,
      maxAge: 2.15,
      gravity: 0.022,
      billboard: true,
      flutterPhase: 0,
      disposeMaterial: true,
      disposeGeometry: false,
    });

    // Bonus Floating Streak Badge directly beneath the main banner on streak >= 2
    if (streakCount >= 2) {
      const streakLabel = isEn() ? `STREAK ×${streakCount} ★` : `SERİ ×${streakCount} ★`;
      const streakTex = this.createBannerTexture(streakLabel, 'streak');
      const streakMat = new THREE.MeshBasicMaterial({
        map: streakTex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const streakMesh = new THREE.Mesh(this.streakGeo, streakMat);
      streakMesh.position.set(originLocal.x, originLocal.y - 0.055, originLocal.z + 0.08);
      streakMesh.renderOrder = 31;
      this.parent.add(streakMesh);
      this.popUps.push({
        object: streakMesh,
        vel: new THREE.Vector3(0, 0.055, 0.02),
        rotVel: new THREE.Vector3(0, 0, 0),
        baseScale: 1.0,
        age: 0,
        maxAge: 2.05,
        gravity: 0.02,
        billboard: true,
        flutterPhase: 0,
        disposeMaterial: true,
        disposeGeometry: false,
      });
    }

    // 4. 18 Big 3D Extruded Beveled Metallic Stars exploding outward in a wide stereo arc
    const starCount = 18;
    for (let i = 0; i < starCount; i++) {
      const mat = this.starMaterials[i % this.starMaterials.length];
      const star = new THREE.Mesh(this.starGeo, mat);
      const angle = (i / starCount) * Math.PI * 2 + Math.random() * 0.25;
      const spread = 0.14 + Math.random() * 0.24;
      star.position.set(
        originLocal.x + Math.cos(angle) * 0.08,
        originLocal.y + (Math.random() - 0.3) * 0.08,
        originLocal.z + Math.sin(angle) * 0.06
      );
      this.parent.add(star);
      this.popUps.push({
        object: star,
        vel: new THREE.Vector3(
          Math.cos(angle) * spread * 2.2,
          0.36 + Math.random() * 0.32,
          Math.sin(angle) * spread * 1.45 + 0.05
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 8,
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 8
        ),
        baseScale: 0.9 + Math.random() * 0.7,
        age: 0,
        maxAge: 1.9 + Math.random() * 0.5,
        gravity: 0.48,
        billboard: false,
        flutterPhase: 0,
      });
    }

    // 5. 8 Spinning 3D Golden Musical Eighth-Notes (♪) soaring upward around the banner
    const noteCount = 8;
    for (let i = 0; i < noteCount; i++) {
      const mat = this.starMaterials[(i * 2) % this.starMaterials.length];
      const noteMesh = new THREE.Mesh(this.noteGeo, mat);
      const frac = (i / (noteCount - 1)) * 2 - 1; // -1 .. +1 horizontal fan
      noteMesh.position.set(
        originLocal.x + frac * 0.14,
        originLocal.y - 0.04,
        originLocal.z + 0.04 + (Math.random() - 0.5) * 0.08
      );
      this.parent.add(noteMesh);
      this.popUps.push({
        object: noteMesh,
        vel: new THREE.Vector3(
          frac * (0.28 + Math.random() * 0.16),
          0.42 + Math.random() * 0.24,
          0.04 + (Math.random() - 0.5) * 0.16
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 3.5,
          (Math.random() < 0.5 ? -1 : 1) * (4.5 + Math.random() * 3.5),
          (Math.random() - 0.5) * 2.5
        ),
        baseScale: 1.05 + Math.random() * 0.45,
        age: 0,
        maxAge: 2.1 + Math.random() * 0.35,
        gravity: 0.4,
        billboard: false,
        flutterPhase: 0,
      });
    }

    // 6. Extravagant Confetti Cannon: 54 Tumbling Metallic Ribbons showering right around the user
    const confettiCount = 54;
    for (let i = 0; i < confettiCount; i++) {
      const mat = this.confettiMaterials[i % this.confettiMaterials.length];
      const ribbon = new THREE.Mesh(this.confettiGeo, mat);
      const angle = Math.random() * Math.PI * 2;
      const rSpeed = 0.2 + Math.random() * 0.42;
      ribbon.position.set(
        originLocal.x + (Math.random() - 0.5) * 0.36,
        originLocal.y + (Math.random() - 0.2) * 0.18,
        originLocal.z + (Math.random() - 0.35) * 0.2
      );
      this.parent.add(ribbon);
      this.popUps.push({
        object: ribbon,
        vel: new THREE.Vector3(
          Math.cos(angle) * rSpeed,
          0.32 + Math.random() * 0.42,
          Math.sin(angle) * rSpeed * 0.85 + 0.06
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 16
        ),
        baseScale: 0.95 + Math.random() * 0.65,
        age: 0,
        maxAge: 2.25 + Math.random() * 0.65,
        gravity: 0.3,
        billboard: false,
        flutterPhase: Math.random() * Math.PI * 2,
      });
    }

    // 7. Triple Concentric Camera-Facing Luminous Shockwave Rings expanding right before the user's eyes
    this.spawnShockwave(originLocal, 0xfbbf24, 9.2, 0.78, true);
    this.spawnShockwave(
      new THREE.Vector3(originLocal.x, originLocal.y + 0.02, originLocal.z + 0.03),
      0x34d399,
      7.4,
      0.92,
      true
    );
    this.spawnShockwave(
      new THREE.Vector3(originLocal.x, originLocal.y - 0.01, originLocal.z - 0.02),
      0x38bdf8,
      11.0,
      1.05,
      true
    );
  }

  /**
   * Conservatory Wrong-Answer Feedback (Option 1 + Option 3):
   * - Soft warm rose-amber expanding wave right in front of the eyes (zero harsh flash / zero camera shake)
   * - Gently wobbling smoked rose-amber glass badge ("NEREDEYSE! ♪" / "ALMOST! ♪")
   * - Pale coral 3D musical eighth-notes & warm dust sparks drifting softly downward
   * - Delayed warm golden guiding spotlight halo & shimmer right over the correct target!
   */
  public triggerWrongAnswerFeedback(
    eyeOriginLocal: THREE.Vector3,
    correctTargetLocal?: THREE.Vector3
  ): void {
    // 1. Soft dual rose-amber expanding wave rings facing the user
    this.spawnShockwave(eyeOriginLocal, 0xfb7185, 6.2, 0.72, true);
    this.spawnShockwave(
      new THREE.Vector3(eyeOriginLocal.x, eyeOriginLocal.y - 0.02, eyeOriginLocal.z - 0.02),
      0xf59e0b,
      4.6,
      0.86,
      true
    );

    // 2. Gently wobbling rose-amber glass prompt right in front of the user's gaze
    const pool = isEn() ? this.wrongBannerTexturesEn : this.wrongBannerTexturesTr;
    const tex = pool[Math.floor(Math.random() * pool.length)];
    const bannerMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const bannerMesh = new THREE.Mesh(this.bannerGeo, bannerMat);
    bannerMesh.position.set(eyeOriginLocal.x, eyeOriginLocal.y + 0.05, eyeOriginLocal.z + 0.05);
    bannerMesh.renderOrder = 30;
    this.parent.add(bannerMesh);
    this.popUps.push({
      object: bannerMesh,
      vel: new THREE.Vector3(0, -0.018, 0),
      rotVel: new THREE.Vector3(0, 0, 0),
      baseScale: 0.88,
      age: 0,
      maxAge: 1.65,
      gravity: 0.008,
      billboard: true,
      flutterPhase: 0,
      wobbleAmp: 0.024,
      baseX: eyeOriginLocal.x,
      disposeMaterial: true,
      disposeGeometry: false,
    });

    // 3. 7 pale coral 3D musical eighth-notes drifting wistfully downward
    const noteCount = 7;
    for (let i = 0; i < noteCount; i++) {
      const mat = this.wrongNoteMaterials[i % this.wrongNoteMaterials.length];
      const noteMesh = new THREE.Mesh(this.noteGeo, mat);
      const frac = (i / (noteCount - 1)) * 2 - 1;
      noteMesh.position.set(
        eyeOriginLocal.x + frac * 0.24 + (Math.random() - 0.5) * 0.05,
        eyeOriginLocal.y + 0.1 + Math.random() * 0.08,
        eyeOriginLocal.z + (Math.random() - 0.5) * 0.1
      );
      this.parent.add(noteMesh);
      this.popUps.push({
        object: noteMesh,
        vel: new THREE.Vector3(
          frac * 0.06,
          -0.06 - Math.random() * 0.08,
          (Math.random() - 0.5) * 0.04
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 1.4,
          (Math.random() - 0.5) * 2.2,
          (Math.random() - 0.5) * 2.4
        ),
        baseScale: 0.82 + Math.random() * 0.26,
        age: 0,
        maxAge: 1.45 + Math.random() * 0.35,
        gravity: 0.18,
        billboard: false,
        flutterPhase: Math.random() * Math.PI * 2,
      });
    }

    // 4. Soft falling warm rose-amber dust mist
    this.spawnFireworkShell(eyeOriginLocal, 0xfb7185, 40, 0.24, 1.15, 0.024);

    // 5. Option 3 — Delayed Golden Guiding Spotlight over the exact correct target!
    if (correctTargetLocal) {
      this.delayedGuides.push({
        pos: correctTargetLocal.clone(),
        delay: 0.28,
      });
    }
  }

  /**
   * Compact spark pop for placing a note or poking a key.
   */
  public triggerMiniSpark(originLocal: THREE.Vector3, colorHex: number): void {
    this.spawnFireworkShell(originLocal, colorHex, 24, 0.22, 0.55, 0.024);
  }

  private spawnRocket(
    startPos: THREE.Vector3,
    targetY: number,
    colorHex: number,
    delayBias: number
  ): void {
    const headMat = new THREE.MeshBasicMaterial({ color: colorHex });
    const headMesh = new THREE.Mesh(this.rocketHeadGeo, headMat);
    headMesh.position.copy(startPos);
    this.parent.add(headMesh);

    const trailGeo = new THREE.BufferGeometry().setFromPoints([
      startPos.clone(),
      startPos.clone().add(new THREE.Vector3(0, -0.055, 0)),
    ]);
    const trailMat = new THREE.LineBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.92,
    });
    const trailLine = new THREE.Line(trailGeo, trailMat);
    this.parent.add(trailLine);

    this.rockets.push({
      headMesh,
      trailLine,
      pos: startPos.clone(),
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 0.18,
        1.35 + Math.random() * 0.3,
        (Math.random() - 0.5) * 0.08
      ),
      targetY,
      colorHex,
      exploded: false,
      age: -delayBias,
    });
  }

  private spawnFireworkShell(
    centerLocal: THREE.Vector3,
    primaryHex: number,
    particleCount = 96,
    speedScale = 0.62,
    maxAge = 1.55,
    baseSize = 0.036
  ): void {
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const velocities = new Float32Array(particleCount * 3);

    const cPrimary = new THREE.Color(primaryHex);
    const cSecondary = new THREE.Color(
      FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)]
    );
    const cWarm = new THREE.Color(0xfffbeb);
    const tmpColor = new THREE.Color();

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = centerLocal.x;
      positions[i * 3 + 1] = centerLocal.y;
      positions[i * 3 + 2] = centerLocal.z;

      // Golden-angle Fibonacci double-shell chrysanthemum distribution
      const u = (i + 0.5) / particleCount;
      const phi = Math.acos(1 - 2 * u);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i + Math.random() * 0.22;
      const isInnerRing = i % 3 === 0;
      const speed = (isInnerRing ? 0.52 : 0.96 + Math.random() * 0.34) * speedScale;

      velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      velocities[i * 3 + 1] = Math.cos(phi) * speed + 0.08;
      velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;

      tmpColor.copy(isInnerRing ? cSecondary : cPrimary).lerp(cWarm, Math.random() * 0.32);
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: baseSize,
      map: this.sparkleTex,
      vertexColors: true,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    this.parent.add(points);

    this.bursts.push({
      points,
      velocities,
      age: 0,
      maxAge,
      drag: 1.75,
      gravity: 0.32,
      baseSize,
    });
  }

  private spawnShockwave(
    centerLocal: THREE.Vector3,
    colorHex: number,
    maxScale: number,
    maxAge: number,
    faceCamera = false
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.copy(centerLocal);
    if (!faceCamera) {
      mesh.rotation.x = -Math.PI / 2;
    }
    mesh.renderOrder = 26;
    this.parent.add(mesh);

    this.rings.push({
      mesh,
      mat,
      age: 0,
      maxAge,
      maxScale,
      faceCamera,
    });
  }

  public update(dt: number, cameraWorldPos: THREE.Vector3): void {
    // 0. Trigger delayed golden guiding correction spotlights (Option 3)
    for (let i = this.delayedGuides.length - 1; i >= 0; i--) {
      const g = this.delayedGuides[i];
      g.delay -= dt;
      if (g.delay <= 0) {
        this.spawnShockwave(g.pos, 0xfde047, 5.4, 0.95, false);
        this.spawnShockwave(
          new THREE.Vector3(g.pos.x, g.pos.y + 0.025, g.pos.z),
          0x34d399,
          4.2,
          1.05,
          false
        );
        this.spawnFireworkShell(
          new THREE.Vector3(g.pos.x, g.pos.y + 0.035, g.pos.z),
          0xfde047,
          46,
          0.3,
          1.1,
          0.026
        );
        this.delayedGuides.splice(i, 1);
      }
    }

    // 1. Update rising firework rockets
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.age += dt;
      if (r.age < 0) {
        r.headMesh.visible = false;
        r.trailLine.visible = false;
        continue;
      }
      r.headMesh.visible = true;
      r.trailLine.visible = true;

      r.pos.addScaledVector(r.vel, dt);
      r.vel.y -= 0.42 * dt;
      r.headMesh.position.copy(r.pos);

      const posAttr = r.trailLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      posAttr.setXYZ(0, r.pos.x, r.pos.y, r.pos.z);
      posAttr.setXYZ(1, r.pos.x - r.vel.x * 0.075, r.pos.y - r.vel.y * 0.075, r.pos.z - r.vel.z * 0.075);
      posAttr.needsUpdate = true;

      if (r.pos.y >= r.targetY || r.age > 0.46) {
        this.spawnFireworkShell(r.pos, r.colorHex, 96, 0.64, 1.55, 0.036);
        this.spawnShockwave(r.pos, r.colorHex, 5.2, 0.56, true);

        this.parent.remove(r.headMesh);
        this.parent.remove(r.trailLine);
        (r.headMesh.material as THREE.Material).dispose();
        r.trailLine.geometry.dispose();
        (r.trailLine.material as THREE.Material).dispose();
        this.rockets.splice(i, 1);
      }
    }

    // 2. Update firework particle star-shells
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += dt;
      const t = b.age / b.maxAge;
      if (t >= 1) {
        this.parent.remove(b.points);
        b.points.geometry.dispose();
        (b.points.material as THREE.Material).dispose();
        this.bursts.splice(i, 1);
        continue;
      }

      const posAttr = b.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const damp = Math.exp(-b.drag * dt);
      for (let p = 0; p < posAttr.count; p++) {
        b.velocities[p * 3] *= damp;
        b.velocities[p * 3 + 1] = b.velocities[p * 3 + 1] * damp - b.gravity * dt;
        b.velocities[p * 3 + 2] *= damp;

        posAttr.setXYZ(
          p,
          posAttr.getX(p) + b.velocities[p * 3] * dt,
          posAttr.getY(p) + b.velocities[p * 3 + 1] * dt,
          posAttr.getZ(p) + b.velocities[p * 3 + 2] * dt
        );
      }
      posAttr.needsUpdate = true;

      const mat = b.points.material as THREE.PointsMaterial;
      const twinkle = 0.82 + 0.18 * Math.sin(b.age * 42 + i);
      mat.opacity = Math.max(0, (1 - t * t) * twinkle);
      mat.size = b.baseSize * (1.08 - t * 0.45);
    }

    // 3. Update 3D pop-up stars, notes, banners & fluttering confetti
    for (let i = this.popUps.length - 1; i >= 0; i--) {
      const item = this.popUps[i];
      item.age += dt;
      const t = item.age / item.maxAge;
      if (t >= 1) {
        this.parent.remove(item.object);
        if (item.object instanceof THREE.Mesh) {
          if (item.disposeGeometry) {
            item.object.geometry.dispose();
          }
          if (item.disposeMaterial) {
            const mat = item.object.material as THREE.MeshBasicMaterial;
            if (
              mat.map &&
              !this.bannerTexturesTr.includes(mat.map as THREE.CanvasTexture) &&
              !this.bannerTexturesEn.includes(mat.map as THREE.CanvasTexture) &&
              !this.wrongBannerTexturesTr.includes(mat.map as THREE.CanvasTexture) &&
              !this.wrongBannerTexturesEn.includes(mat.map as THREE.CanvasTexture)
            ) {
              mat.map.dispose();
            }
            mat.dispose();
          }
        }
        this.popUps.splice(i, 1);
        continue;
      }

      item.vel.y -= item.gravity * dt;
      if (item.flutterPhase > 0) {
        // Gentle air-resistance horizontal flutter for confetti & falling notes
        item.vel.x *= Math.exp(-1.1 * dt);
        item.vel.z *= Math.exp(-1.1 * dt);
        item.object.position.x += Math.sin(item.age * 7.5 + item.flutterPhase) * 0.12 * dt;
      }
      item.object.position.addScaledVector(item.vel, dt);

      // Gentle damped horizontal "almost!" wobble on wrong-answer banner (never moves camera)
      if (item.wobbleAmp && item.baseX !== undefined && item.age < 0.65) {
        const decay = Math.exp(-4.6 * item.age);
        item.object.position.x = item.baseX + Math.sin(item.age * 28) * item.wobbleAmp * decay;
      }

      // Punchy elastic pop-in curve during first 0.24s, graceful shrink-out during last 24%
      let scaleFactor = 1;
      if (item.age < 0.24) {
        const u = item.age / 0.24;
        scaleFactor = (1 + Math.sin(u * Math.PI) * 0.46) * Math.min(1, u * 1.6);
      } else if (t > 0.76) {
        scaleFactor = Math.max(0.01, (1 - t) / 0.24);
      }
      item.object.scale.setScalar(item.baseScale * scaleFactor);

      if (item.billboard) {
        _tmpVec.copy(cameraWorldPos);
        item.object.lookAt(_tmpVec);
        if (item.object instanceof THREE.Mesh) {
          const mat = item.object.material as THREE.MeshBasicMaterial;
          mat.opacity = t > 0.76 ? Math.max(0, (1 - t) / 0.24) : 1;
        }
      } else {
        item.object.rotation.x += item.rotVel.x * dt;
        item.object.rotation.y += item.rotVel.y * dt;
        item.object.rotation.z += item.rotVel.z * dt;
      }
    }

    // 4. Update expanding shockwave halo rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const ring = this.rings[i];
      ring.age += dt;
      const t = ring.age / ring.maxAge;
      if (t >= 1) {
        this.parent.remove(ring.mesh);
        ring.mat.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      if (ring.faceCamera) {
        _tmpVec.copy(cameraWorldPos);
        ring.mesh.lookAt(_tmpVec);
      }
      const easeOut = 1 - Math.pow(1 - t, 3);
      ring.mesh.scale.setScalar(0.55 + easeOut * ring.maxScale);
      ring.mat.opacity = Math.max(0, (1 - t) * 0.92);
    }
  }

  public dispose(): void {
    this.rockets.forEach((r) => {
      this.parent.remove(r.headMesh);
      this.parent.remove(r.trailLine);
      (r.headMesh.material as THREE.Material).dispose();
      r.trailLine.geometry.dispose();
      (r.trailLine.material as THREE.Material).dispose();
    });
    this.rockets.length = 0;

    this.bursts.forEach((b) => {
      this.parent.remove(b.points);
      b.points.geometry.dispose();
      (b.points.material as THREE.Material).dispose();
    });
    this.bursts.length = 0;

    this.popUps.forEach((p) => {
      this.parent.remove(p.object);
      if (p.object instanceof THREE.Mesh) {
        if (p.disposeGeometry) p.object.geometry.dispose();
        if (p.disposeMaterial) {
          const mat = p.object.material as THREE.MeshBasicMaterial;
          if (
            mat.map &&
            !this.bannerTexturesTr.includes(mat.map as THREE.CanvasTexture) &&
            !this.bannerTexturesEn.includes(mat.map as THREE.CanvasTexture) &&
            !this.wrongBannerTexturesTr.includes(mat.map as THREE.CanvasTexture) &&
            !this.wrongBannerTexturesEn.includes(mat.map as THREE.CanvasTexture)
          ) {
            mat.map.dispose();
          }
          mat.dispose();
        }
      }
    });
    this.popUps.length = 0;

    this.rings.forEach((r) => {
      this.parent.remove(r.mesh);
      r.mat.dispose();
    });
    this.rings.length = 0;
    this.delayedGuides.length = 0;

    this.starGeo.dispose();
    this.noteGeo.dispose();
    this.confettiGeo.dispose();
    this.bannerGeo.dispose();
    this.streakGeo.dispose();
    this.ringGeo.dispose();
    this.rocketHeadGeo.dispose();
    this.sparkleTex.dispose();
    this.starMaterials.forEach((m) => m.dispose());
    this.wrongNoteMaterials.forEach((m) => m.dispose());
    this.confettiMaterials.forEach((m) => m.dispose());
    this.bannerTexturesTr.forEach((t) => t.dispose());
    this.bannerTexturesEn.forEach((t) => t.dispose());
    this.wrongBannerTexturesTr.forEach((t) => t.dispose());
    this.wrongBannerTexturesEn.forEach((t) => t.dispose());
  }
}
