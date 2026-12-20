import * as THREE from 'three';
import { MiyoMood } from '../types/music';
import {
  applyUltraSharpColorTextureSettings,
  getMRQualityProfile,
} from './mrQualityConfig';

/**
 * Full 3D Sculpted Animated Scottish Fold Miyo Cat (`THREE.Group`).
 *
 * Composite multi-part procedural model seated on a plush crimson velvet cushion:
 *  - Sculpted pear-shaped fur torso (`LatheGeometry`) with velvet PBR sheen + cream belly tuft
 *  - Articulated round Scottish Fold head with characteristic forward-folded ears
 *  - Glossy clearcoated amber eyes with blinking eyelids & joyful happy-squint arcs
 *  - Articulated talking mouth, coral nose, twin cream muzzle puffs & fine whiskers
 *  - Articulated waving front paws & smoothly swaying curved tail (`TubeGeometry`)
 *  - Crimson velvet collar + swinging 24k brushed-gold Treble Clef medallion
 */
export class MiyoCat3D {
  public readonly root = new THREE.Group();

  private readonly bodyPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftEarPivot = new THREE.Group();
  private readonly rightEarPivot = new THREE.Group();
  private readonly tailPivot = new THREE.Group();
  private readonly leftPawPivot = new THREE.Group();
  private readonly rightPawPivot = new THREE.Group();
  private readonly medallionPivot = new THREE.Group();

  private readonly openEyesGroup = new THREE.Group();
  private readonly happyEyesGroup = new THREE.Group();
  private readonly eyelidMeshes: THREE.Mesh[] = [];
  private readonly pupilMeshes: THREE.Mesh[] = [];
  private readonly mouthMesh: THREE.Mesh;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private mood: MiyoMood = 'idle';
  private purrEnergy = 0;
  private hopPhase = 0;
  private blinkPhase = 0;
  private nextBlinkAt = 2.6;

  constructor(maxAnisotropy = 4) {
    // ── Shared Sculpted Plush Grey Scottish Fold PBR Materials ─────────────────
    // Calibrated for ACESFilmicToneMapping + warm conservatory spotlights so the
    // coat reads unmistakably as rich velvety smoky blue-grey Scottish Fold fur.
    const furMainMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x6c7a8e,
        roughness: 0.88,
        metalness: 0.0,
        sheen: 0.62,
        sheenRoughness: 0.78,
        sheenColor: new THREE.Color(0x9aa8bc),
      })
    );

    const furDarkMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x4b586b,
        roughness: 0.9,
        metalness: 0.0,
        sheen: 0.48,
        sheenRoughness: 0.82,
        sheenColor: new THREE.Color(0x7c8ca3),
      })
    );

    const furSoftSilverMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xa6b2c2,
        roughness: 0.88,
        metalness: 0.0,
        sheen: 0.55,
        sheenRoughness: 0.78,
        sheenColor: new THREE.Color(0xcbd5e3),
      })
    );

    const pinkSoftMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd98092,
        roughness: 0.48,
        metalness: 0.02,
      })
    );

    const cheekMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf49ba8,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );

    const velvetCushionMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x6b1d2e,
        roughness: 0.86,
        metalness: 0.04,
        sheen: 0.95,
        sheenRoughness: 0.55,
        sheenColor: new THREE.Color(0xf472b6),
      })
    );

    const collarMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x131e36,
        roughness: 0.62,
        metalness: 0.08,
        sheen: 0.75,
        sheenColor: new THREE.Color(0x475569),
      })
    );

    const goldMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xf7c352,
        metalness: 0.94,
        roughness: 0.16,
        clearcoat: 0.5,
        anisotropy: 0.75,
      })
    );

    const irisMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xf59e0b,
        emissive: 0x78350f,
        emissiveIntensity: 0.28,
        roughness: 0.08,
        metalness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      })
    );

    const pupilMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b1120,
        roughness: 0.12,
        metalness: 0.05,
      })
    );

    const catchlightMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );

    const darkInkMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e273a,
        roughness: 0.35,
      })
    );

    const whiskerMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd5deea,
        roughness: 0.38,
        metalness: 0.04,
      })
    );

    // ── 1. Velvet Cushion Base (sits flush at y = 0 atop walnut plinth) ────────
    const cushionGeo = this.trackGeo(new THREE.SphereGeometry(0.084, 28, 16));
    const cushion = new THREE.Mesh(cushionGeo, velvetCushionMat);
    cushion.scale.set(1.0, 0.26, 0.95);
    cushion.position.y = 0.017;
    cushion.castShadow = true;
    cushion.receiveShadow = true;
    this.root.add(cushion);

    const cushionPiping = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.081, 0.0032, 10, 42)),
      goldMat
    );
    cushionPiping.rotation.x = Math.PI / 2;
    cushionPiping.position.y = 0.017;
    this.root.add(cushionPiping);

    // Body pivot rests atop the cushion
    this.bodyPivot.position.y = 0.032;
    this.root.add(this.bodyPivot);

    // ── 2. Sculpted Seated Scottish Fold Torso (LatheGeometry) ─────────────────
    const torsoPoints = [
      new THREE.Vector2(0.002, 0.0),
      new THREE.Vector2(0.05, 0.004),
      new THREE.Vector2(0.064, 0.024),
      new THREE.Vector2(0.066, 0.052),
      new THREE.Vector2(0.058, 0.082),
      new THREE.Vector2(0.044, 0.106),
      new THREE.Vector2(0.033, 0.118),
      new THREE.Vector2(0.002, 0.122),
    ];
    const torsoMesh = new THREE.Mesh(
      this.trackGeo(new THREE.LatheGeometry(torsoPoints, 28)),
      furMainMat
    );
    torsoMesh.scale.set(1.03, 1.0, 0.96);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    this.bodyPivot.add(torsoMesh);

    // Soft silver-grey fluffy chest patch (tucked gently so the collar & medallion rest cleanly in front)
    const bellyMesh = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.039, 22, 16)),
      furSoftSilverMat
    );
    bellyMesh.scale.set(0.76, 0.94, 0.44);
    bellyMesh.position.set(0, 0.052, 0.032);
    this.bodyPivot.add(bellyMesh);

    // Seated grey haunches (plush back leg puffs)
    for (const side of [-1, 1]) {
      const haunch = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.035, 18, 14)),
        furDarkMat
      );
      haunch.scale.set(0.88, 0.85, 1.06);
      haunch.position.set(side * 0.043, 0.024, -0.006);
      haunch.castShadow = true;
      this.bodyPivot.add(haunch);
    }

    // ── 3. Articulated Front Paws ──────────────────────────────────────────────
    const buildPaw = (pivot: THREE.Group, x: number) => {
      pivot.position.set(x, 0.045, 0.043);
      const arm = new THREE.Mesh(
        this.trackGeo(new THREE.CapsuleGeometry(0.0145, 0.026, 8, 14)),
        furMainMat
      );
      arm.position.set(0, -0.018, 0.004);
      arm.rotation.x = 0.25;
      arm.castShadow = true;
      pivot.add(arm);

      const pawMit = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.0165, 16, 12)),
        furSoftSilverMat
      );
      pawMit.scale.set(1.06, 0.72, 1.22);
      pawMit.position.set(0, -0.036, 0.014);
      pawMit.castShadow = true;
      pivot.add(pawMit);
      this.bodyPivot.add(pivot);
    };
    buildPaw(this.leftPawPivot, -0.03);
    buildPaw(this.rightPawPivot, 0.03);

    // ── 4. Plush Grey Curved Swaying Tail (TubeGeometry) ───────────────────────
    this.tailPivot.position.set(0.024, 0.022, -0.046);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.048, 0.014, -0.018),
      new THREE.Vector3(0.072, 0.056, -0.004),
      new THREE.Vector3(0.058, 0.104, 0.016),
      new THREE.Vector3(0.036, 0.122, 0.022),
    ]);
    const tailMesh = new THREE.Mesh(
      this.trackGeo(new THREE.TubeGeometry(tailCurve, 22, 0.0138, 12, false)),
      furMainMat
    );
    tailMesh.castShadow = true;
    this.tailPivot.add(tailMesh);

    // Soft charcoal tabby rings along the plush grey tail
    for (const t of [0.35, 0.62, 0.85]) {
      const pt = tailCurve.getPoint(t);
      const tan = tailCurve.getTangent(t);
      const ring = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.0136, 0.0028, 8, 16)),
        furDarkMat
      );
      ring.position.copy(pt);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
      this.tailPivot.add(ring);
    }

    const tailTip = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.0142, 14, 10)),
      furDarkMat
    );
    tailTip.position.set(0.036, 0.122, 0.022);
    this.tailPivot.add(tailTip);
    this.bodyPivot.add(this.tailPivot);

    // ── 5. Midnight Velvet Collar + Prominently Visible 24k Gold Sol Anahtarı Necklace ──
    const collar = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.0465, 0.0082, 14, 36)),
      collarMat
    );
    collar.rotation.x = Math.PI / 2 + 0.24;
    collar.position.set(0, 0.109, 0.008);
    collar.castShadow = true;
    this.bodyPivot.add(collar);

    const collarTrim = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.0505, 0.0028, 10, 36)),
      goldMat
    );
    collarTrim.rotation.x = Math.PI / 2 + 0.24;
    collarTrim.position.set(0, 0.106, 0.009);
    this.bodyPivot.add(collarTrim);

    // Positioned cleanly proud of the chest contour so the pendant is never occluded
    this.medallionPivot.position.set(0, 0.097, 0.058);
    this.medallionPivot.rotation.x = -0.18;

    // Gold hanging bail ring linking collar to pendant
    const bailRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.0052, 0.0018, 8, 18)),
      goldMat
    );
    bailRing.position.set(0, -0.003, 0);
    this.medallionPivot.add(bailRing);

    const medalDisc = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0185, 0.0185, 0.0056, 28)),
      goldMat
    );
    medalDisc.rotation.x = Math.PI / 2;
    medalDisc.position.y = -0.02;
    medalDisc.castShadow = true;
    this.medallionPivot.add(medalDisc);

    // Beveled outer 24k gold bezel ring around the enamel face
    const medalBezel = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.0182, 0.0024, 10, 28)),
      goldMat
    );
    medalBezel.position.set(0, -0.02, 0.0024);
    this.medallionPivot.add(medalBezel);

    // Crisp Sol Anahtarı emblem (midnight enamel + 24k gold clef, matching 2D Miyo)
    const medalTex = this.createMedallionEmblemTexture(maxAnisotropy);
    const medalFace = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(0.0158, 24)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: medalTex, transparent: true }))
    );
    medalFace.position.set(0, -0.02, 0.0035);
    this.medallionPivot.add(medalFace);
    this.bodyPivot.add(this.medallionPivot);

    // ── 6. Articulated Owl-Round Grey Scottish Fold Head ───────────────────────
    // Seated clearly above the collar line so the neck, velvet collar & gold pendant shine
    this.headGroup.position.set(0, 0.168, 0.006);
    this.bodyPivot.add(this.headGroup);

    const headSphere = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.065, 32, 24)),
      furMainMat
    );
    headSphere.scale.set(1.14, 0.95, 1.0);
    headSphere.castShadow = true;
    headSphere.receiveShadow = true;
    this.headGroup.add(headSphere);

    // Plush chubby Scottish Fold cheek puffs for unmistakable round owl-face silhouette
    for (const side of [-1, 1]) {
      const cheekTuft = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.032, 18, 14)),
        furMainMat
      );
      cheekTuft.scale.set(1.12, 0.82, 0.92);
      cheekTuft.position.set(side * 0.046, -0.016, 0.018);
      cheekTuft.castShadow = true;
      this.headGroup.add(cheekTuft);
    }

    // Subtle darker charcoal-grey tabby forehead stripes
    for (const dx of [-0.013, 0, 0.013]) {
      const stripe = new THREE.Mesh(
        this.trackGeo(new THREE.CapsuleGeometry(0.0027, 0.016, 6, 8)),
        furDarkMat
      );
      stripe.position.set(dx, 0.044, 0.045 - Math.abs(dx) * 0.25);
      stripe.rotation.x = -0.45;
      stripe.rotation.z = -dx * 5;
      this.headGroup.add(stripe);
    }

    // Signature Tightly Folded-Down Rounded Scottish Fold Ear Caps
    const buildFoldedEar = (pivot: THREE.Group, side: -1 | 1) => {
      pivot.position.set(side * 0.048, 0.043, 0.004);

      // Soft rounded ear cap hugging the top-side of the head and folding forward-down
      const earCap = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.025, 18, 14)),
        furDarkMat
      );
      earCap.scale.set(1.18, 0.62, 0.72);
      earCap.position.set(side * 0.012, -0.004, 0.006);
      earCap.rotation.z = -side * 0.62;
      earCap.rotation.x = 0.42;
      earCap.rotation.y = side * 0.24;
      earCap.castShadow = true;
      pivot.add(earCap);

      // Tapered folded ear tip resting neatly forward over the temple
      const earTip = new THREE.Mesh(
        this.trackGeo(new THREE.ConeGeometry(0.017, 0.026, 14)),
        furDarkMat
      );
      earTip.scale.set(1.05, 0.85, 0.48);
      earTip.position.set(side * 0.023, -0.015, 0.012);
      earTip.rotation.z = -side * 2.28;
      earTip.rotation.x = 0.38;
      earTip.castShadow = true;
      pivot.add(earTip);

      // Subtle darker crease shadow tucked underneath the folded ear flap
      const earFoldShadow = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.011, 10, 8)),
        darkInkMat
      );
      earFoldShadow.scale.set(1.0, 0.38, 0.45);
      earFoldShadow.position.set(side * 0.015, -0.013, 0.011);
      earFoldShadow.rotation.z = -side * 0.5;
      pivot.add(earFoldShadow);

      this.headGroup.add(pivot);
    };
    buildFoldedEar(this.leftEarPivot, -1);
    buildFoldedEar(this.rightEarPivot, 1);

    // Twin Soft Silver-Grey Muzzle Puffs + Subtle Rosy Cheeks
    for (const side of [-1, 1]) {
      const puff = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.0165, 24, 18)),
        furSoftSilverMat
      );
      puff.scale.set(1.08, 0.86, 0.78);
      puff.position.set(side * 0.0125, -0.015, 0.056);
      this.headGroup.add(puff);

      // Soft rosy cheek blush
      const blush = new THREE.Mesh(
        this.trackGeo(new THREE.CircleGeometry(0.0115, 24)),
        cheekMat
      );
      blush.scale.set(1.25, 0.72, 1);
      blush.position.set(side * 0.045, -0.011, 0.052);
      blush.rotation.y = side * 0.58;
      this.headGroup.add(blush);
    }

    // Delicate Dusty-Pink Button Nose
    const nose = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.0068, 0.008, 3)),
      pinkSoftMat
    );
    nose.rotation.x = Math.PI / 2;
    nose.rotation.z = Math.PI;
    nose.position.set(0, -0.008, 0.068);
    this.headGroup.add(nose);

    // Articulated Mouth (scales open while talking/meowing)
    this.mouthMesh = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.007, 18, 14)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x7a3147, roughness: 0.45 }))
    );
    this.mouthMesh.scale.set(1.1, 0.22, 0.6);
    this.mouthMesh.position.set(0, -0.023, 0.061);
    this.headGroup.add(this.mouthMesh);

    // Delicate 3D Whiskers (3 per side)
    const whiskerGeo = this.trackGeo(new THREE.CylinderGeometry(0.0007, 0.0004, 0.042, 8));
    for (const side of [-1, 1]) {
      [-0.008, -0.015, -0.022].forEach((wy, idx) => {
        const w = new THREE.Mesh(whiskerGeo, whiskerMat);
        w.position.set(side * 0.037, wy, 0.053);
        w.rotation.z = Math.PI / 2 - side * (0.14 - idx * 0.14);
        w.rotation.y = -side * 0.28;
        this.headGroup.add(w);
      });
    }

    // ── 7. Expressive Glossy Amber Eyes + Blink Eyelids + Happy Arcs ───────────
    this.headGroup.add(this.openEyesGroup);
    this.headGroup.add(this.happyEyesGroup);
    this.happyEyesGroup.visible = false;

    for (const side of [-1, 1]) {
      const ex = side * 0.0265;
      const ey = 0.007;
      const ez = 0.055;

      // Glossy amber eyeball
      const eyeMesh = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.0145, 32, 24)),
        irisMat
      );
      eyeMesh.scale.set(1.0, 1.0, 0.62);
      eyeMesh.position.set(ex, ey, ez);
      eyeMesh.rotation.y = side * 0.2;
      this.openEyesGroup.add(eyeMesh);

      // Dark ring outline
      const rim = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.0145, 0.0014, 12, 36)),
        darkInkMat
      );
      rim.position.set(ex, ey, ez + 0.004);
      rim.rotation.y = side * 0.2;
      this.openEyesGroup.add(rim);

      // Vertical cat pupil
      const pupil = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.0072, 20, 16)),
        pupilMat
      );
      pupil.scale.set(0.82, 1.15, 0.45);
      pupil.position.set(ex, ey, ez + 0.0082);
      this.openEyesGroup.add(pupil);
      this.pupilMeshes.push(pupil);

      // Twin crisp white catchlights
      const catch1 = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.0032, 14, 12)),
        catchlightMat
      );
      catch1.position.set(ex - 0.0042, ey + 0.0048, ez + 0.0102);
      this.openEyesGroup.add(catch1);

      const catch2 = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.0016, 12, 10)),
        catchlightMat
      );
      catch2.position.set(ex + 0.004, ey - 0.0042, ez + 0.0098);
      this.openEyesGroup.add(catch2);

      // Upper blink eyelid hood (scales vertically during blink)
      const lid = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.0158, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55)),
        furMainMat
      );
      lid.scale.set(1.02, 0.01, 0.68);
      lid.position.set(ex, ey + 0.013, ez + 0.001);
      lid.rotation.y = side * 0.2;
      this.openEyesGroup.add(lid);
      this.eyelidMeshes.push(lid);

      // Joyful Happy Curved Eye Arc (^ ^) shown on correct answers & petting
      const arc = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.012, 0.0024, 14, 32, Math.PI * 0.82)),
        darkInkMat
      );
      arc.position.set(ex, ey - 0.003, ez + 0.007);
      arc.rotation.z = Math.PI * 0.09;
      arc.rotation.y = side * 0.2;
      this.happyEyesGroup.add(arc);
    }
  }

  public setMood(mood: MiyoMood): void {
    this.mood = mood;
    if (mood === 'happy') {
      this.hopPhase = 1.0;
    }
  }

  public triggerPurrBounce(): void {
    this.purrEnergy = 1.0;
    this.hopPhase = 1.0;
  }

  /**
   * Frame-rate independent smooth organic animation (zero GC allocations).
   */
  public update(elapsedSec: number, dt: number): void {
    this.purrEnergy = Math.max(0, this.purrEnergy - dt * 0.55);
    this.hopPhase = Math.max(0, this.hopPhase - dt * 1.15);

    // Organic blink timer
    if (elapsedSec >= this.nextBlinkAt) {
      this.blinkPhase = 1;
      this.nextBlinkAt = elapsedSec + 2.8 + (Math.sin(elapsedSec * 1.7) * 0.5 + 0.5) * 2.4;
    } else if (this.blinkPhase > 0) {
      this.blinkPhase = Math.max(0, this.blinkPhase - dt * 6.5);
    }

    const isHappy = this.mood === 'happy' || this.purrEnergy > 0.12;
    this.openEyesGroup.visible = !isHappy;
    this.happyEyesGroup.visible = isHappy;

    // Gentle chest breathing + happy bounce + subtle purr vibration
    const breathe = Math.sin(elapsedSec * 2.6) * 0.018;
    const hopY = isHappy ? Math.abs(Math.sin(elapsedSec * 7.2)) * 0.014 * Math.max(0.45, this.hopPhase) : 0;
    const purrVib = this.purrEnergy > 0.02 ? Math.sin(elapsedSec * 52) * 0.0012 * this.purrEnergy : 0;
    this.bodyPivot.position.y = 0.032 + hopY + purrVib;
    this.bodyPivot.scale.set(1 + breathe * 0.55, 1 + breathe, 1 + breathe * 0.55);

    // Expressive Head tilt & nod
    const targetTiltZ =
      this.mood === 'hint'
        ? -0.22 + Math.sin(elapsedSec * 2.2) * 0.04
        : isHappy
          ? Math.sin(elapsedSec * 5.2) * 0.1
          : Math.sin(elapsedSec * 1.4) * 0.035;
    const targetNodX =
      this.mood === 'talking'
        ? Math.sin(elapsedSec * 6.4) * 0.065
        : this.mood === 'hint'
          ? 0.08
          : Math.sin(elapsedSec * 1.8) * 0.025;
    const targetLookY = Math.sin(elapsedSec * 0.95) * 0.08;

    this.headGroup.rotation.z = THREE.MathUtils.damp(this.headGroup.rotation.z, targetTiltZ, 8, dt);
    this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, targetNodX, 8, dt);
    this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, targetLookY, 5, dt);

    // Independent Ear twitches
    const twitchL = Math.sin(elapsedSec * 3.7) > 0.93 ? 0.18 : 0;
    const twitchR = this.mood === 'hint' ? -0.18 : Math.sin(elapsedSec * 2.9 + 1.4) > 0.95 ? -0.15 : 0;
    this.leftEarPivot.rotation.z = THREE.MathUtils.damp(this.leftEarPivot.rotation.z, twitchL, 14, dt);
    this.rightEarPivot.rotation.z = THREE.MathUtils.damp(this.rightEarPivot.rotation.z, twitchR, 14, dt);

    // Blink eyelids + subtle pupil glance
    const lidScaleY = this.blinkPhase > 0 ? Math.sin(this.blinkPhase * Math.PI) * 1.15 : 0.01;
    for (const lid of this.eyelidMeshes) {
      lid.scale.y = Math.max(0.01, lidScaleY);
    }
    const glanceX = Math.sin(elapsedSec * 1.2) * 0.0022;
    this.pupilMeshes.forEach((p, idx) => {
      const baseEx = idx === 0 ? -0.0265 : 0.0265;
      p.position.x = baseEx + glanceX;
    });

    // Articulated mouth while talking
    const mouthOpenY =
      this.mood === 'talking'
        ? 0.25 + Math.abs(Math.sin(elapsedSec * 14)) * 0.85
        : isHappy
          ? 0.42
          : 0.16;
    this.mouthMesh.scale.y = THREE.MathUtils.damp(this.mouthMesh.scale.y, mouthOpenY, 16, dt);

    // Plush Tail sway (faster & perkier when happy!)
    const tailFreq = isHappy ? 6.2 : 2.1;
    const tailAmp = isHappy ? 0.34 : 0.16;
    this.tailPivot.rotation.y = Math.sin(elapsedSec * tailFreq) * tailAmp;
    this.tailPivot.rotation.z = Math.cos(elapsedSec * tailFreq * 0.5) * 0.08;

    // Front right paw celebration wave
    const waveRotX = isHappy
      ? -0.75 + Math.sin(elapsedSec * 10.5) * 0.36
      : this.mood === 'talking'
        ? -0.18 + Math.sin(elapsedSec * 5.0) * 0.12
        : 0;
    this.rightPawPivot.rotation.x = THREE.MathUtils.damp(this.rightPawPivot.rotation.x, waveRotX, 11, dt);
    this.leftPawPivot.rotation.x = THREE.MathUtils.damp(
      this.leftPawPivot.rotation.x,
      isHappy ? -0.22 : 0,
      10,
      dt
    );

    // Swinging gold Sol Anahtarı medallion
    this.medallionPivot.rotation.z = Math.sin(elapsedSec * 3.1) * 0.14;
  }

  private createMedallionEmblemTexture(maxAniso: number): THREE.CanvasTexture {
    const q = getMRQualityProfile();
    const scale = q.supports4K ? 8 : 2; // 1024×1024 on GPU, 256×256 on software GL
    const canvas = document.createElement('canvas');
    canvas.width = 128 * scale;
    canvas.height = 128 * scale;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(scale, scale);
      ctx.clearRect(0, 0, 128, 128);
      // Midnight enamel interior disc matching 2D Miyo's medallion
      ctx.fillStyle = '#101A2F';
      ctx.beginPath();
      ctx.arc(64, 64, 58, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(64, 64);
      ctx.scale(0.76, 0.76);
      ctx.translate(-32, -64);
      ctx.strokeStyle = '#FCD34D';
      ctx.fillStyle = '#FCD34D';
      ctx.lineWidth = 6.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(23.5, 111.5);
      ctx.bezierCurveTo(23.5, 118.5, 34, 120.5, 36.5, 112);
      ctx.bezierCurveTo(38.5, 105, 36.5, 92, 35, 76);
      ctx.bezierCurveTo(33.5, 56, 31, 32, 33, 16);
      ctx.bezierCurveTo(34, 9.5, 38.5, 8.5, 41, 13.5);
      ctx.bezierCurveTo(44, 19.5, 41, 29.5, 32.5, 39.5);
      ctx.bezierCurveTo(22, 52, 13.5, 64, 14, 77.5);
      ctx.bezierCurveTo(14.5, 89.5, 24.5, 95, 35.5, 93.5);
      ctx.bezierCurveTo(46.5, 92, 52.5, 83, 50.5, 73);
      ctx.bezierCurveTo(48.5, 63.5, 39.5, 59.5, 31.5, 63.5);
      ctx.bezierCurveTo(24.5, 67, 23, 76.5, 28.5, 81.5);
      ctx.bezierCurveTo(32, 84.5, 37, 83.5, 38.5, 79.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(23.5, 111.5, 5.2, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    applyUltraSharpColorTextureSettings(tex, maxAniso);
    this.textures.push(tex);
    return tex;
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  public dispose(): void {
    this.textures.forEach((t) => t.dispose());
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
