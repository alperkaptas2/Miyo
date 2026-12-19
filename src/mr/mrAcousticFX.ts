import * as THREE from 'three';

interface RisingBeam {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  orb: THREE.Mesh;
  orbMat: THREE.MeshBasicMaterial;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  age: number;
  life: number;
}

interface TouchRipple {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  life: number;
  maxScale: number;
}

interface StaffWaveLine {
  line: THREE.Line;
  positions: Float32Array;
  baseY: number;
  mat: THREE.LineBasicMaterial;
  phaseOffset: number;
}

const WAVE_SEGMENTS = 36;
const _tmpDir = new THREE.Vector3();
const _tmpMid = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);

/**
 * MRAcousticFX
 * Adds real-time luminous musical feedback to the 3D VR/MR conservatory stage:
 *  1. Rising golden/cyan light beams & glowing note orbs ascending from piano/workbench to the 3D staff
 *  2. Vibrating acoustic energy waves rippling along the 5 staff wires whenever audio plays
 *  3. Expanding luminous touch ripple rings whenever hands or mouse poke any 3D control or key
 */
export class MRAcousticFX {
  private readonly stageRoot: THREE.Group;
  private readonly staffFrame: THREE.Group;
  private readonly beamsGroup = new THREE.Group();
  private readonly ripplesGroup = new THREE.Group();
  private readonly staffWavesGroup = new THREE.Group();

  private readonly beams: RisingBeam[] = [];
  private readonly ripples: TouchRipple[] = [];
  private readonly staffWaves: StaffWaveLine[] = [];

  private readonly beamGeo: THREE.CylinderGeometry;
  private readonly orbGeo: THREE.SphereGeometry;
  private readonly rippleGeo: THREE.RingGeometry;
  private readonly geometries: THREE.BufferGeometry[] = [];

  private waveEnergy = 0;
  private waveHueHex = 0xfbbf24;

  constructor(
    stageRoot: THREE.Group,
    staffFrame: THREE.Group,
    staffWidth: number,
    staffBottomLineY: number,
    staffStepY: number
  ) {
    this.stageRoot = stageRoot;
    this.staffFrame = staffFrame;

    this.beamGeo = new THREE.CylinderGeometry(0.0022, 0.0095, 1, 10, 1, true);
    this.orbGeo = new THREE.SphereGeometry(0.0085, 12, 10);
    this.rippleGeo = new THREE.RingGeometry(0.012, 0.0185, 28);
    this.geometries.push(this.beamGeo, this.orbGeo, this.rippleGeo);

    this.stageRoot.add(this.beamsGroup);
    this.stageRoot.add(this.ripplesGroup);

    // 5 Luminous Acoustic Waveform Lines aligned directly with the 5 brass staff wires
    const halfW = (staffWidth - 0.03) * 0.5;
    for (let i = 0; i < 5; i++) {
      const baseY = staffBottomLineY + i * 2 * staffStepY;
      const positions = new Float32Array((WAVE_SEGMENTS + 1) * 3);
      for (let s = 0; s <= WAVE_SEGMENTS; s++) {
        const u = s / WAVE_SEGMENTS;
        positions[s * 3] = -halfW + u * halfW * 2;
        positions[s * 3 + 1] = baseY;
        positions[s * 3 + 2] = 0.0105;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      this.geometries.push(geo);

      const mat = new THREE.LineBasicMaterial({
        color: 0xd97706,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });

      const line = new THREE.Line(geo, mat);
      this.staffWavesGroup.add(line);
      this.staffWaves.push({
        line,
        positions,
        baseY,
        mat,
        phaseOffset: i * 1.15,
      });
    }

    this.staffFrame.add(this.staffWavesGroup);
  }

  /**
   * Pulses the 5 staff wires with harmonic standing-wave ripples when any sound plays.
   */
  public triggerStaffWave(intensity = 1.0, colorHex = 0xd97706): void {
    this.waveEnergy = Math.min(1.4, Math.max(this.waveEnergy, intensity));
    this.waveHueHex = colorHex;
    const darkened =
      colorHex === 0xfbbf24 ? 0xd97706 : colorHex === 0x34d399 ? 0x059669 : colorHex === 0x38bdf8 ? 0x0284c7 : colorHex;
    for (const w of this.staffWaves) {
      w.mat.color.setHex(darkened);
    }
  }

  /**
   * Launches a luminous rising golden/cyan light beam + ascending note orb
   * from a local stageRoot origin (e.g. piano key) up toward the 3D staff easel.
   */
  public triggerNoteBeam(
    stageOrigin: THREE.Vector3,
    stageTarget: THREE.Vector3,
    colorHex = 0xfbbf24
  ): void {
    // Cap concurrent beams to keep Quest 3S framerate silky smooth
    if (this.beams.length >= 14) {
      const oldest = this.beams.shift();
      if (oldest) this.removeBeam(oldest);
    }

    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(this.beamGeo, mat);

    _tmpDir.subVectors(stageTarget, stageOrigin);
    const len = Math.max(0.05, _tmpDir.length());
    _tmpMid.addVectors(stageOrigin, stageTarget).multiplyScalar(0.5);
    mesh.position.copy(_tmpMid);
    mesh.scale.set(1, len, 1);
    mesh.quaternion.setFromUnitVectors(_upAxis, _tmpDir.normalize());
    mesh.renderOrder = 6;
    this.beamsGroup.add(mesh);

    const orbMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const orb = new THREE.Mesh(this.orbGeo, orbMat);
    orb.position.copy(stageOrigin);
    orb.renderOrder = 7;
    this.beamsGroup.add(orb);

    this.beams.push({
      mesh,
      mat,
      orb,
      orbMat,
      startPos: stageOrigin.clone(),
      endPos: stageTarget.clone(),
      age: 0,
      life: 0.72,
    });

    this.triggerStaffWave(0.85, colorHex);
  }

  /**
   * Spawns a crisp expanding luminous touch ripple ring on the touched 3D surface.
   */
  public triggerTouchRipple(
    stagePos: THREE.Vector3,
    colorHex = 0xfbbf24,
    verticalFace = false,
    maxScale = 3.2
  ): void {
    if (this.ripples.length >= 14) {
      const oldest = this.ripples.shift();
      if (oldest) this.removeRipple(oldest);
    }

    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const mesh = new THREE.Mesh(this.rippleGeo, mat);
    mesh.position.copy(stagePos);
    if (!verticalFace) {
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y += 0.008;
    } else {
      mesh.position.z += 0.012;
    }
    mesh.scale.setScalar(0.45);
    mesh.renderOrder = 8;
    this.ripplesGroup.add(mesh);

    this.ripples.push({
      mesh,
      mat,
      age: 0,
      life: 0.48,
      maxScale,
    });
  }

  public update(elapsedSec: number, dt: number): void {
    // 1. Update vibrating acoustic waves along the 5 staff wires
    if (this.waveEnergy > 0.005) {
      this.waveEnergy = Math.max(0, this.waveEnergy - dt * 1.18);
      const amp = this.waveEnergy * 0.0068;

      for (let i = 0; i < this.staffWaves.length; i++) {
        const w = this.staffWaves[i];
        const pos = w.positions;
        for (let s = 0; s <= WAVE_SEGMENTS; s++) {
          const u = s / WAVE_SEGMENTS;
          // Standing-wave envelope pinned cleanly to both ends of the staff
          const env = Math.sin(u * Math.PI);
          const wave =
            Math.sin(u * Math.PI * 5 - elapsedSec * 18 + w.phaseOffset) * 0.65 +
            Math.sin(u * Math.PI * 9 + elapsedSec * 24 - w.phaseOffset) * 0.35;
          pos[s * 3 + 1] = w.baseY + env * wave * amp;
        }
        (w.line.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        w.mat.opacity = Math.min(0.88, this.waveEnergy * 0.72);
      }
    } else if (this.staffWaves.length > 0 && this.staffWaves[0].mat.opacity > 0) {
      for (const w of this.staffWaves) {
        w.mat.opacity = 0;
      }
    }

    // 2. Animate rising light beams & ascending glowing note orbs
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.age += dt;
      if (b.age >= b.life) {
        this.removeBeam(b);
        this.beams.splice(i, 1);
        continue;
      }
      const p = b.age / b.life;
      const ease = 1 - Math.pow(1 - p, 2.4);
      b.orb.position.lerpVectors(b.startPos, b.endPos, ease);
      b.orb.scale.setScalar(1.15 - p * 0.65);
      b.orbMat.opacity = (1 - p) * 0.95;

      const beamFade = Math.sin(p * Math.PI);
      b.mat.opacity = beamFade * 0.36;
      b.mesh.scale.x = 0.7 + p * 0.9;
      b.mesh.scale.z = 0.7 + p * 0.9;
    }

    // 3. Animate tactile expanding touch ripple rings
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.age += dt;
      if (r.age >= r.life) {
        this.removeRipple(r);
        this.ripples.splice(i, 1);
        continue;
      }
      const p = r.age / r.life;
      const ease = 1 - Math.pow(1 - p, 2.5);
      r.mesh.scale.setScalar(0.45 + ease * r.maxScale);
      r.mat.opacity = (1 - p) * 0.82;
    }
  }

  private removeBeam(b: RisingBeam): void {
    this.beamsGroup.remove(b.mesh);
    this.beamsGroup.remove(b.orb);
    b.mat.dispose();
    b.orbMat.dispose();
  }

  private removeRipple(r: TouchRipple): void {
    this.ripplesGroup.remove(r.mesh);
    r.mat.dispose();
  }

  public dispose(): void {
    this.beams.forEach((b) => this.removeBeam(b));
    this.beams.length = 0;
    this.ripples.forEach((r) => this.removeRipple(r));
    this.ripples.length = 0;
    this.staffWaves.forEach((w) => w.mat.dispose());
    this.staffWaves.length = 0;
    this.geometries.forEach((g) => g.dispose());
  }
}
