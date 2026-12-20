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
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  maxScale: number;
}

const FIREWORK_PALETTE = [
  0xfbbf24, // Conservatory Gold
  0x34d399, // Emerald
  0x38bdf8, // Sky Sapphire
  0xf472b6, // Rose Pink
  0xa78bfa, // Amethyst
  0xfb923c, // Warm Tangerine
];

const CONFETTI_COLORS = [0xf59e0b, 0x34d399, 0x38bdf8, 0xf43f5e, 0xc084fc, 0xfef08a];

const POPUP_PHRASES_TR = [
  'MİYAV! ★',
  'HARİKA! ♪',
  'MÜKEMMEL!',
  'BRAVO! ♫',
  'SÜPERSİN!',
];

const POPUP_PHRASES_EN = [
  'MEOW! ★',
  'GREAT! ♪',
  'PERFECT!',
  'BRAVO! ♫',
  'AWESOME!',
];

const _tmpVec = new THREE.Vector3();

/**
 * MRCelebrationFX
 * Renders rich 3D fireworks (rising rockets + multi-color chrysanthemum star-shells),
 * 3D extruded golden stars, tumbling confetti ribbons, expanding golden halo shockwaves,
 * and bouncy 3D pop-up exclamation banners ("MİYAV! ★", "HARİKA! ♪") on correct answers.
 */
export class MRCelebrationFX {
  private readonly parent: THREE.Object3D;
  private readonly maxAniso: number;

  private readonly rockets: FireworkRocket[] = [];
  private readonly bursts: FireworkBurst[] = [];
  private readonly popUps: PopUpItem[] = [];
  private readonly rings: ShockwaveRing[] = [];

  // Shared procedural geometries & materials for zero-jank bursts
  private readonly starGeo: THREE.ExtrudeGeometry;
  private readonly confettiGeo: THREE.PlaneGeometry;
  private readonly ringGeo: THREE.RingGeometry;
  private readonly rocketHeadGeo: THREE.SphereGeometry;
  private readonly sparkleTex: THREE.CanvasTexture;
  private readonly starMaterials: THREE.MeshPhysicalMaterial[] = [];
  private readonly confettiMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly bannerTexturesTr: THREE.CanvasTexture[] = [];
  private readonly bannerTexturesEn: THREE.CanvasTexture[] = [];

  constructor(parent: THREE.Object3D, maxAnisotropy = 4) {
    this.parent = parent;
    this.maxAniso = maxAnisotropy;

    this.starGeo = this.createBeveledStarGeometry(0.022, 0.0095, 0.007);
    this.confettiGeo = new THREE.PlaneGeometry(0.018, 0.009);
    this.ringGeo = new THREE.RingGeometry(0.03, 0.042, 40);
    this.rocketHeadGeo = new THREE.SphereGeometry(0.0085, 10, 8);
    this.sparkleTex = this.createRadialSparkleTexture();

    for (const hex of FIREWORK_PALETTE) {
      this.starMaterials.push(
        new THREE.MeshPhysicalMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 0.45,
          metalness: 0.85,
          roughness: 0.18,
          clearcoat: 0.6,
        })
      );
    }

    for (const hex of CONFETTI_COLORS) {
      this.confettiMaterials.push(
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 0.28,
          metalness: 0.45,
          roughness: 0.3,
          side: THREE.DoubleSide,
        })
      );
    }

    for (const phrase of POPUP_PHRASES_TR) {
      this.bannerTexturesTr.push(this.createBannerTexture(phrase));
    }
    for (const phrase of POPUP_PHRASES_EN) {
      this.bannerTexturesEn.push(this.createBannerTexture(phrase));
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
      bevelThickness: 0.0022,
      bevelSize: 0.0018,
      bevelSegments: 2,
    });
    geo.center();
    return geo;
  }

  private createRadialSparkleTexture(): THREE.CanvasTexture {
    const q = getMRQualityProfile();
    const size = q.supports4K ? 256 : 64;
    const half = size * 0.5;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(half, half, size * 0.03, half, half, half * 0.94);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.32, 'rgba(255, 248, 220, 0.92)');
      grad.addColorStop(0.68, 'rgba(251, 191, 36, 0.35)');
      grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    applyUltraSharpColorTextureSettings(tex, this.maxAniso);
    return tex;
  }

  private createBannerTexture(phrase: string): THREE.CanvasTexture {
    const q = getMRQualityProfile();
    const scale = q.supports4K ? 2 : 1; // 1024×320 on GPU (instant popup), 512×160 on software GL
    const canvas = document.createElement('canvas');
    canvas.width = 512 * scale;
    canvas.height = 160 * scale;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(scale, scale);
      ctx.clearRect(0, 0, 512, 160);
      const grad = ctx.createLinearGradient(0, 0, 512, 160);
      grad.addColorStop(0, '#78350F');
      grad.addColorStop(0.5, '#D97706');
      grad.addColorStop(1, '#F59E0B');

      ctx.fillStyle = grad;
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.roundRect(14, 18, 484, 124, 42);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = '800 56px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(phrase, 256, 84);
    }
    const tex = new THREE.CanvasTexture(canvas);
    applyUltraSharpColorTextureSettings(tex, this.maxAniso);
    return tex;
  }

  /**
   * Launches a full 3D celebratory spectacle in stageRoot local space:
   * - 3 staggered 3D firework rockets exploding into colorful spherical star-shells
   * - Bouncy 3D pop-up celebration badge ("MİYAV! ★" / "HARİKA! ♪")
   * - 3D beveled metallic golden stars & musical note pop-ups
   * - Tumbling metallic confetti ribbons
   * - Expanding golden energy shockwave rings
   */
  public triggerFullCelebration(originLocal: THREE.Vector3, streakCount = 1): void {
    // 1. Launch 3–4 staggered 3D Firework Rockets above the staff & Miyo
    const rocketSpecs = [
      { dx: -0.22, dz: -0.1, targetY: 0.56, color: FIREWORK_PALETTE[0] },
      { dx: 0.24, dz: -0.12, targetY: 0.62, color: FIREWORK_PALETTE[1] },
      { dx: 0.02, dz: -0.16, targetY: 0.68, color: FIREWORK_PALETTE[2] },
    ];
    if (streakCount >= 3) {
      rocketSpecs.push({ dx: -0.09, dz: -0.08, targetY: 0.59, color: FIREWORK_PALETTE[3] });
    }

    rocketSpecs.forEach((spec, idx) => {
      const startPos = new THREE.Vector3(
        originLocal.x + spec.dx,
        Math.max(0.06, originLocal.y - 0.08),
        originLocal.z + spec.dz
      );
      this.spawnRocket(startPos, spec.targetY + (Math.random() - 0.5) * 0.06, spec.color, idx * 0.08);
    });

    // 2. Bouncy 3D Pop-Up Celebration Banner right above the staff
    const pool = isEn() ? this.bannerTexturesEn : this.bannerTexturesTr;
    const tex = pool[Math.floor(Math.random() * pool.length)];
    const bannerMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const bannerMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.088), bannerMat);
    bannerMesh.position.set(originLocal.x, originLocal.y + 0.16, originLocal.z + 0.06);
    bannerMesh.renderOrder = 25;
    this.parent.add(bannerMesh);
    this.popUps.push({
      object: bannerMesh,
      vel: new THREE.Vector3(0, 0.08, 0.01),
      rotVel: new THREE.Vector3(0, 0, 0),
      baseScale: 1,
      age: 0,
      maxAge: 1.75,
      gravity: 0.03,
      billboard: true,
    });

    // 3. 3D Extruded Beveled Golden Stars popping upward with spring spin
    const starCount = 10;
    for (let i = 0; i < starCount; i++) {
      const mat = this.starMaterials[i % this.starMaterials.length];
      const star = new THREE.Mesh(this.starGeo, mat);
      const angle = (i / starCount) * Math.PI * 2 + Math.random() * 0.3;
      const spread = 0.08 + Math.random() * 0.14;
      star.position.set(
        originLocal.x + Math.cos(angle) * 0.06,
        originLocal.y + 0.04,
        originLocal.z + Math.sin(angle) * 0.05
      );
      this.parent.add(star);
      this.popUps.push({
        object: star,
        vel: new THREE.Vector3(
          Math.cos(angle) * spread * 2.1,
          0.34 + Math.random() * 0.24,
          Math.sin(angle) * spread * 1.6
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 8,
          (Math.random() - 0.5) * 6
        ),
        baseScale: 0.8 + Math.random() * 0.55,
        age: 0,
        maxAge: 1.55 + Math.random() * 0.4,
        gravity: 0.55,
        billboard: false,
      });
    }

    // 4. Tumbling 3D Metallic Confetti Ribbons
    const confettiCount = 26;
    for (let i = 0; i < confettiCount; i++) {
      const mat = this.confettiMaterials[i % this.confettiMaterials.length];
      const ribbon = new THREE.Mesh(this.confettiGeo, mat);
      const angle = Math.random() * Math.PI * 2;
      const rSpeed = 0.14 + Math.random() * 0.26;
      ribbon.position.set(
        originLocal.x + (Math.random() - 0.5) * 0.24,
        originLocal.y + 0.12 + Math.random() * 0.12,
        originLocal.z + (Math.random() - 0.5) * 0.14
      );
      this.parent.add(ribbon);
      this.popUps.push({
        object: ribbon,
        vel: new THREE.Vector3(
          Math.cos(angle) * rSpeed,
          0.26 + Math.random() * 0.26,
          Math.sin(angle) * rSpeed
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14
        ),
        baseScale: 0.9 + Math.random() * 0.5,
        age: 0,
        maxAge: 1.85 + Math.random() * 0.45,
        gravity: 0.42,
        billboard: false,
      });
    }

    // 5. Dual Expanding 3D Golden Shockwave Rings
    this.spawnShockwave(originLocal, 0xfbbf24, 5.5, 0.72);
    this.spawnShockwave(
      new THREE.Vector3(originLocal.x, originLocal.y + 0.04, originLocal.z),
      0x34d399,
      4.2,
      0.85
    );
  }

  /**
   * Compact spark pop for placing a note or poking a key.
   */
  public triggerMiniSpark(originLocal: THREE.Vector3, colorHex: number): void {
    this.spawnFireworkShell(originLocal, colorHex, 24, 0.22, 0.55);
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
      startPos.clone().add(new THREE.Vector3(0, -0.04, 0)),
    ]);
    const trailMat = new THREE.LineBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.85,
    });
    const trailLine = new THREE.Line(trailGeo, trailMat);
    this.parent.add(trailLine);

    this.rockets.push({
      headMesh,
      trailLine,
      pos: startPos.clone(),
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.1, 1.25 + Math.random() * 0.25, (Math.random() - 0.5) * 0.06),
      targetY,
      colorHex,
      exploded: false,
      age: -delayBias,
    });
  }

  private spawnFireworkShell(
    centerLocal: THREE.Vector3,
    primaryHex: number,
    particleCount = 72,
    speedScale = 0.48,
    maxAge = 1.35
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

      // Golden-angle Fibonacci sphere distribution for authentic firework chrysanthemum shell
      const u = (i + 0.5) / particleCount;
      const phi = Math.acos(1 - 2 * u);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i + Math.random() * 0.2;
      const isInnerRing = i % 3 === 0;
      const speed = (isInnerRing ? 0.55 : 0.92 + Math.random() * 0.3) * speedScale;

      velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      velocities[i * 3 + 1] = Math.cos(phi) * speed + 0.06;
      velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;

      tmpColor.copy(isInnerRing ? cSecondary : cPrimary).lerp(cWarm, Math.random() * 0.25);
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.024,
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
      drag: 1.9,
      gravity: 0.36,
    });
  }

  private spawnShockwave(
    centerLocal: THREE.Vector3,
    colorHex: number,
    maxScale: number,
    maxAge: number
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.copy(centerLocal);
    mesh.rotation.x = -Math.PI / 2;
    this.parent.add(mesh);

    this.rings.push({
      mesh,
      mat,
      age: 0,
      maxAge,
      maxScale,
    });
  }

  public update(dt: number, cameraWorldPos: THREE.Vector3): void {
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
      r.vel.y -= 0.45 * dt;
      r.headMesh.position.copy(r.pos);

      const posAttr = r.trailLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      posAttr.setXYZ(0, r.pos.x, r.pos.y, r.pos.z);
      posAttr.setXYZ(1, r.pos.x - r.vel.x * 0.06, r.pos.y - r.vel.y * 0.06, r.pos.z - r.vel.z * 0.06);
      posAttr.needsUpdate = true;

      if (r.pos.y >= r.targetY || r.age > 0.55) {
        this.spawnFireworkShell(r.pos, r.colorHex, 76, 0.46, 1.35);
        this.spawnShockwave(r.pos, r.colorHex, 3.2, 0.5);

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
      // Twinkling fade-out
      const twinkle = 0.85 + 0.15 * Math.sin(b.age * 38 + i);
      mat.opacity = Math.max(0, (1 - t * t) * twinkle);
      mat.size = 0.026 * (1 - t * 0.45);
    }

    // 3. Update 3D pop-up stars, banners & confetti
    for (let i = this.popUps.length - 1; i >= 0; i--) {
      const item = this.popUps[i];
      item.age += dt;
      const t = item.age / item.maxAge;
      if (t >= 1) {
        this.parent.remove(item.object);
        if (item.billboard && item.object instanceof THREE.Mesh) {
          item.object.geometry.dispose();
          (item.object.material as THREE.Material).dispose();
        }
        this.popUps.splice(i, 1);
        continue;
      }

      item.vel.y -= item.gravity * dt;
      item.object.position.addScaledVector(item.vel, dt);

      // Elastic pop-in curve during first 0.22s, graceful shrink-out during last 25%
      let scaleFactor = 1;
      if (item.age < 0.22) {
        const u = item.age / 0.22;
        scaleFactor = 1 + Math.sin(u * Math.PI) * 0.35;
        scaleFactor *= Math.min(1, u * 1.45);
      } else if (t > 0.72) {
        scaleFactor = Math.max(0.01, (1 - t) / 0.28);
      }
      item.object.scale.setScalar(item.baseScale * scaleFactor);

      if (item.billboard) {
        _tmpVec.copy(cameraWorldPos);
        item.object.lookAt(_tmpVec);
        if (item.object instanceof THREE.Mesh) {
          const mat = item.object.material as THREE.MeshBasicMaterial;
          mat.opacity = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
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
      const easeOut = 1 - Math.pow(1 - t, 3);
      ring.mesh.scale.setScalar(0.5 + easeOut * ring.maxScale);
      ring.mat.opacity = Math.max(0, (1 - t) * 0.85);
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
      if (p.billboard && p.object instanceof THREE.Mesh) {
        p.object.geometry.dispose();
        (p.object.material as THREE.Material).dispose();
      }
    });
    this.popUps.length = 0;

    this.rings.forEach((r) => {
      this.parent.remove(r.mesh);
      r.mat.dispose();
    });
    this.rings.length = 0;

    this.starGeo.dispose();
    this.confettiGeo.dispose();
    this.ringGeo.dispose();
    this.rocketHeadGeo.dispose();
    this.sparkleTex.dispose();
    this.starMaterials.forEach((m) => m.dispose());
    this.confettiMaterials.forEach((m) => m.dispose());
    this.bannerTexturesTr.forEach((t) => t.dispose());
    this.bannerTexturesEn.forEach((t) => t.dispose());
  }
}
