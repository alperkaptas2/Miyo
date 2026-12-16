import * as THREE from 'three';
import { MiyoMood } from '../types/music';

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
    // ── Shared Sculpted PBR Materials ──────────────────────────────────────────
    const furMainMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xbac5d8,
        roughness: 0.78,
        metalness: 0.02,
        sheen: 0.85,
        sheenRoughness: 0.65,
        sheenColor: new THREE.Color(0xe6edf9),
      })
    );

    const furDarkMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x8f9db5,
        roughness: 0.82,
        metalness: 0.02,
        sheen: 0.65,
        sheenRoughness: 0.7,
        sheenColor: new THREE.Color(0xd2dced),
      })
    );

    const creamFurMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xf7f3ea,
        roughness: 0.82,
        metalness: 0.01,
        sheen: 0.75,
        sheenRoughness: 0.7,
        sheenColor: new THREE.Color(0xffffff),
      })
    );

    const pinkSoftMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf472b6,
        roughness: 0.45,
        metalness: 0.02,
      })
    );

    const cheekMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfb7185,
        transparent: true,
        opacity: 0.34,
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
        color: 0x881337,
        roughness: 0.65,
        metalness: 0.08,
        sheen: 0.8,
        sheenColor: new THREE.Color(0xfda4af),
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
        emissiveIntensity: 0.25,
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
        color: 0x1e293b,
        roughness: 0.35,
      })
    );

    const whiskerMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.35,
        metalness: 0.05,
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
      new THREE.Vector2(0.048, 0.004),
      new THREE.Vector2(0.062, 0.024),
      new THREE.Vector2(0.064, 0.052),
      new THREE.Vector2(0.056, 0.082),
      new THREE.Vector2(0.042, 0.106),
      new THREE.Vector2(0.032, 0.118),
      new THREE.Vector2(0.002, 0.122),
    ];
    const torsoMesh = new THREE.Mesh(
      this.trackGeo(new THREE.LatheGeometry(torsoPoints, 28)),
      furMainMat
    );
    torsoMesh.scale.set(1.02, 1.0, 0.94);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    this.bodyPivot.add(torsoMesh);

    // Plush cream belly oval
    const bellyMesh = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.045, 22, 16)),
      creamFurMat
    );
    bellyMesh.scale.set(0.84, 1.06, 0.56);
    bellyMesh.position.set(0, 0.055, 0.036);
    this.bodyPivot.add(bellyMesh);

    // Haunches (seated back leg puffs)
    for (const side of [-1, 1]) {
      const haunch = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.034, 18, 14)),
        furDarkMat
      );
      haunch.scale.set(0.88, 0.85, 1.06);
      haunch.position.set(side * 0.042, 0.024, -0.006);
      haunch.castShadow = true;
      this.bodyPivot.add(haunch);
    }

    // ── 3. Articulated Front Paws ──────────────────────────────────────────────
    const buildPaw = (pivot: THREE.Group, x: number) => {
      pivot.position.set(x, 0.045, 0.042);
      const arm = new THREE.Mesh(
        this.trackGeo(new THREE.CapsuleGeometry(0.014, 0.026, 8, 14)),
        furMainMat
      );
      arm.position.set(0, -0.018, 0.004);
      arm.rotation.x = 0.25;
      arm.castShadow = true;
      pivot.add(arm);

      const pawMit = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.0165, 16, 12)),
        creamFurMat
      );
      pawMit.scale.set(1.05, 0.72, 1.24);
      pawMit.position.set(0, -0.036, 0.014);
      pawMit.castShadow = true;
      pivot.add(pawMit);
      this.bodyPivot.add(pivot);
    };
    buildPaw(this.leftPawPivot, -0.03);
    buildPaw(this.rightPawPivot, 0.03);

    // ── 4. Plush Curved Swaying Tail (TubeGeometry) ────────────────────────────
    this.tailPivot.position.set(0.024, 0.022, -0.046);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.048, 0.014, -0.018),
      new THREE.Vector3(0.072, 0.056, -0.004),
      new THREE.Vector3(0.058, 0.104, 0.016),
      new THREE.Vector3(0.036, 0.122, 0.022),
    ]);
    const tailMesh = new THREE.Mesh(
      this.trackGeo(new THREE.TubeGeometry(tailCurve, 22, 0.0125, 12, false)),
      furDarkMat
    );
    tailMesh.castShadow = true;
    this.tailPivot.add(tailMesh);

    const tailTip = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.0135, 14, 10)),
      creamFurMat
    );
    tailTip.position.set(0.036, 0.122, 0.022);
    this.tailPivot.add(tailTip);
    this.bodyPivot.add(this.tailPivot);

    // ── 5. Crimson Velvet Collar + Swinging 24k Gold Sol Anahtarı Medallion ───
    const collar = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.038, 0.0072, 12, 32)),
      collarMat
    );
    collar.rotation.x = Math.PI / 2 + 0.16;
    collar.position.set(0, 0.108, 0.006);
    this.bodyPivot.add(collar);

    const collarTrim = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.041, 0.0022, 8, 32)),
      goldMat
    );
    collarTrim.rotation.x = Math.PI / 2 + 0.16;
    collarTrim.position.set(0, 0.105, 0.006);
    this.bodyPivot.add(collarTrim);

    this.medallionPivot.position.set(0, 0.102, 0.046);
    const medalDisc = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.0045, 24)),
      goldMat
    );
    medalDisc.rotation.x = Math.PI / 2;
    medalDisc.position.y = -0.014;
    this.medallionPivot.add(medalDisc);

    // Crisp Sol Anahtarı emblem etched onto medallion front
    const medalTex = this.createMedallionEmblemTexture(maxAnisotropy);
    const medalFace = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(0.0125, 22)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: medalTex, transparent: true }))
    );
    medalFace.position.set(0, -0.014, 0.0028);
    this.medallionPivot.add(medalFace);
    this.bodyPivot.add(this.medallionPivot);

    // ── 6. Articulated Round Scottish Fold Head ────────────────────────────────
    this.headGroup.position.set(0, 0.156, 0.008);
    this.bodyPivot.add(this.headGroup);

    const headSphere = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.064, 30, 22)),
      furMainMat
    );
    headSphere.scale.set(1.12, 0.96, 1.0);
    headSphere.castShadow = true;
    headSphere.receiveShadow = true;
    this.headGroup.add(headSphere);

    // Subtle tabby forehead stripes
    for (const dx of [-0.013, 0, 0.013]) {
      const stripe = new THREE.Mesh(
        this.trackGeo(new THREE.CapsuleGeometry(0.0026, 0.015, 6, 8)),
        furDarkMat
      );
      stripe.position.set(dx, 0.044, 0.044 - Math.abs(dx) * 0.25);
      stripe.rotation.x = -0.45;
      stripe.rotation.z = -dx * 5;
      this.headGroup.add(stripe);
    }

    // Characteristic Folded Scottish Fold Ears
    const buildFoldedEar = (pivot: THREE.Group, side: -1 | 1) => {
      pivot.position.set(side * 0.052, 0.038, 0.004);

      const earOuter = new THREE.Mesh(
        this.trackGeo(new THREE.ConeGeometry(0.025, 0.036, 16)),
        furDarkMat
      );
      earOuter.scale.set(1.05, 0.85, 0.56);
      earOuter.position.set(side * 0.008, 0.006, 0.006);
      // Fold forward and slightly outward — classic Scottish Fold silhouette!
      earOuter.rotation.z = -side * 1.12;
      earOuter.rotation.x = 0.62;
      earOuter.castShadow = true;
      pivot.add(earOuter);

      const earInner = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.012, 12, 10)),
        pinkSoftMat
      );
      earInner.scale.set(0.95, 0.45, 0.55);
      earInner.position.set(side * 0.006, -0.002, 0.016);
      earInner.rotation.z = -side * 0.4;
      pivot.add(earInner);

      this.headGroup.add(pivot);
    };
    buildFoldedEar(this.leftEarPivot, -1);
    buildFoldedEar(this.rightEarPivot, 1);

    // Twin Soft Cream Muzzle Puffs + Chin
    for (const side of [-1, 1]) {
      const puff = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.016, 16, 12)),
        creamFurMat
      );
      puff.scale.set(1.05, 0.85, 0.78);
      puff.position.set(side * 0.012, -0.015, 0.056);
      this.headGroup.add(puff);

      // Soft rosy cheek blush
      const blush = new THREE.Mesh(
        this.trackGeo(new THREE.CircleGeometry(0.0115, 16)),
        cheekMat
      );
      blush.scale.set(1.25, 0.72, 1);
      blush.position.set(side * 0.044, -0.01, 0.051);
      blush.rotation.y = side * 0.58;
      this.headGroup.add(blush);
    }

    // Coral-Pink Nose
    const nose = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.0068, 0.008, 3)),
      pinkSoftMat
    );
    nose.rotation.x = Math.PI / 2;
    nose.rotation.z = Math.PI;
    nose.position.set(0, -0.008, 0.067);
    this.headGroup.add(nose);

    // Articulated Mouth (scales open while talking/meowing)
    this.mouthMesh = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.007, 12, 10)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.4 }))
    );
    this.mouthMesh.scale.set(1.1, 0.22, 0.6);
    this.mouthMesh.position.set(0, -0.023, 0.06);
    this.headGroup.add(this.mouthMesh);

    // Delicate 3D Whiskers (3 per side)
    const whiskerGeo = this.trackGeo(new THREE.CylinderGeometry(0.0007, 0.0004, 0.042, 6));
    for (const side of [-1, 1]) {
      [-0.008, -0.015, -0.022].forEach((wy, idx) => {
        const w = new THREE.Mesh(whiskerGeo, whiskerMat);
        w.position.set(side * 0.036, wy, 0.052);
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
        this.trackGeo(new THREE.SphereGeometry(0.0145, 20, 16)),
        irisMat
      );
      eyeMesh.scale.set(1.0, 1.0, 0.62);
      eyeMesh.position.set(ex, ey, ez);
      eyeMesh.rotation.y = side * 0.2;
      this.openEyesGroup.add(eyeMesh);

      // Dark ring outline
      const rim = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.0145, 0.0014, 8, 24)),
        darkInkMat
      );
      rim.position.set(ex, ey, ez + 0.004);
      rim.rotation.y = side * 0.2;
      this.openEyesGroup.add(rim);

      // Vertical cat pupil
      const pupil = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.0072, 14, 12)),
        pupilMat
      );
      pupil.scale.set(0.82, 1.15, 0.45);
      pupil.position.set(ex, ey, ez + 0.0082);
      this.openEyesGroup.add(pupil);
      this.pupilMeshes.push(pupil);

      // Twin crisp white catchlights
      const catch1 = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.0032, 10, 8)),
        catchlightMat
      );
      catch1.position.set(ex - 0.0042, ey + 0.0048, ez + 0.0102);
      this.openEyesGroup.add(catch1);

      const catch2 = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.0016, 8, 8)),
        catchlightMat
      );
      catch2.position.set(ex + 0.004, ey - 0.0042, ez + 0.0098);
      this.openEyesGroup.add(catch2);

      // Upper blink eyelid hood (scales vertically during blink)
      const lid = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.0158, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)),
        furMainMat
      );
      lid.scale.set(1.02, 0.01, 0.68);
      lid.position.set(ex, ey + 0.013, ez + 0.001);
      lid.rotation.y = side * 0.2;
      this.openEyesGroup.add(lid);
      this.eyelidMeshes.push(lid);

      // Joyful Happy Curved Eye Arc (^ ^) shown on correct answers & petting
      const arc = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.012, 0.0024, 10, 20, Math.PI * 0.82)),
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
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 128, 128);
      ctx.translate(64, 64);
      ctx.scale(0.82, 0.82);
      ctx.translate(-32, -64);
      ctx.strokeStyle = '#1E1B4B';
      ctx.fillStyle = '#1E1B4B';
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
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, maxAniso);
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
