import * as THREE from 'three';

/**
 * Procedural Anatomically-Proportioned 3D Human Hand for WebXR (Meta Quest 3S).
 *
 * Replaces floating joint dots with a cohesive, organic human hand built from:
 *  1. Live-deforming sculpted palm & wrist hull (smooth closed BufferGeometry
 *     that flexes naturally when cupping or spreading the hand).
 *  2. Sculpted thenar (thumb-base) muscle & thumb-index web saddle.
 *  3. Contoured tapered LatheGeometry phalanx segments for all 5 fingers
 *     (14 phalanges) with elliptical knuckle blend joints so fingers bend 90°+
 *     with zero gaps.
 *  4. Rounded organic fingertip pads + subtle glossy curved fingernails oriented
 *     via W3C WebXR dorsal (+Y) joint axes.
 *  5. Warm satin-matte PBR human skin material with soft subsurface-style sheen
 *     and zero external asset/404 dependencies.
 *
 * All per-frame math uses pre-allocated scratch vectors/matrices (zero GC).
 */

interface PhalanxDef {
  from: string;
  to: string;
  baseRadiusScale: number;
  tipRadiusScale: number;
  fallbackRadius: number;
  widthRatio: number; // X/Z oval ratio (slightly wider side-to-side than dorsal-palmar)
}

interface FingerNailDef {
  distal: string;
  tip: string;
  widthScale: number;
  lengthRatio: number;
  fallbackRadius: number;
}

const PHALANX_DEFS: PhalanxDef[] = [
  // Thumb (proximal & distal; metacarpal is sculpted by the thenar muscle mesh)
  { from: 'thumb-metacarpal', to: 'thumb-phalanx-proximal', baseRadiusScale: 1.15, tipRadiusScale: 0.98, fallbackRadius: 0.0115, widthRatio: 1.08 },
  { from: 'thumb-phalanx-proximal', to: 'thumb-phalanx-distal', baseRadiusScale: 1.02, tipRadiusScale: 0.94, fallbackRadius: 0.0098, widthRatio: 1.06 },
  { from: 'thumb-phalanx-distal', to: 'thumb-tip', baseRadiusScale: 0.96, tipRadiusScale: 0.80, fallbackRadius: 0.0086, widthRatio: 1.10 },

  // Index
  { from: 'index-finger-phalanx-proximal', to: 'index-finger-phalanx-intermediate', baseRadiusScale: 1.02, tipRadiusScale: 0.90, fallbackRadius: 0.0092, widthRatio: 1.04 },
  { from: 'index-finger-phalanx-intermediate', to: 'index-finger-phalanx-distal', baseRadiusScale: 0.94, tipRadiusScale: 0.86, fallbackRadius: 0.0079, widthRatio: 1.04 },
  { from: 'index-finger-phalanx-distal', to: 'index-finger-tip', baseRadiusScale: 0.90, tipRadiusScale: 0.74, fallbackRadius: 0.0069, widthRatio: 1.08 },

  // Middle
  { from: 'middle-finger-phalanx-proximal', to: 'middle-finger-phalanx-intermediate', baseRadiusScale: 1.04, tipRadiusScale: 0.92, fallbackRadius: 0.0096, widthRatio: 1.04 },
  { from: 'middle-finger-phalanx-intermediate', to: 'middle-finger-phalanx-distal', baseRadiusScale: 0.95, tipRadiusScale: 0.86, fallbackRadius: 0.0082, widthRatio: 1.04 },
  { from: 'middle-finger-phalanx-distal', to: 'middle-finger-tip', baseRadiusScale: 0.90, tipRadiusScale: 0.74, fallbackRadius: 0.0072, widthRatio: 1.08 },

  // Ring
  { from: 'ring-finger-phalanx-proximal', to: 'ring-finger-phalanx-intermediate', baseRadiusScale: 1.02, tipRadiusScale: 0.90, fallbackRadius: 0.0088, widthRatio: 1.04 },
  { from: 'ring-finger-phalanx-intermediate', to: 'ring-finger-phalanx-distal', baseRadiusScale: 0.94, tipRadiusScale: 0.85, fallbackRadius: 0.0076, widthRatio: 1.04 },
  { from: 'ring-finger-phalanx-distal', to: 'ring-finger-tip', baseRadiusScale: 0.90, tipRadiusScale: 0.74, fallbackRadius: 0.0067, widthRatio: 1.08 },

  // Pinky
  { from: 'pinky-finger-phalanx-proximal', to: 'pinky-finger-phalanx-intermediate', baseRadiusScale: 1.02, tipRadiusScale: 0.88, fallbackRadius: 0.0076, widthRatio: 1.04 },
  { from: 'pinky-finger-phalanx-intermediate', to: 'pinky-finger-phalanx-distal', baseRadiusScale: 0.93, tipRadiusScale: 0.84, fallbackRadius: 0.0067, widthRatio: 1.04 },
  { from: 'pinky-finger-phalanx-distal', to: 'pinky-finger-tip', baseRadiusScale: 0.88, tipRadiusScale: 0.72, fallbackRadius: 0.0058, widthRatio: 1.08 },
];

const KNUCKLE_JOINTS: Array<{ name: string; fallbackRadius: number; scale: number }> = [
  { name: 'thumb-metacarpal', fallbackRadius: 0.0125, scale: 1.15 },
  { name: 'thumb-phalanx-proximal', fallbackRadius: 0.0102, scale: 1.04 },
  { name: 'thumb-phalanx-distal', fallbackRadius: 0.0090, scale: 0.98 },
  { name: 'thumb-tip', fallbackRadius: 0.0076, scale: 0.82 },

  { name: 'index-finger-phalanx-proximal', fallbackRadius: 0.0098, scale: 1.06 },
  { name: 'index-finger-phalanx-intermediate', fallbackRadius: 0.0084, scale: 0.98 },
  { name: 'index-finger-phalanx-distal', fallbackRadius: 0.0073, scale: 0.94 },
  { name: 'index-finger-tip', fallbackRadius: 0.0062, scale: 0.78 },

  { name: 'middle-finger-phalanx-proximal', fallbackRadius: 0.0102, scale: 1.06 },
  { name: 'middle-finger-phalanx-intermediate', fallbackRadius: 0.0086, scale: 0.98 },
  { name: 'middle-finger-phalanx-distal', fallbackRadius: 0.0075, scale: 0.94 },
  { name: 'middle-finger-tip', fallbackRadius: 0.0064, scale: 0.78 },

  { name: 'ring-finger-phalanx-proximal', fallbackRadius: 0.0094, scale: 1.06 },
  { name: 'ring-finger-phalanx-intermediate', fallbackRadius: 0.0080, scale: 0.98 },
  { name: 'ring-finger-phalanx-distal', fallbackRadius: 0.0070, scale: 0.94 },
  { name: 'ring-finger-tip', fallbackRadius: 0.0060, scale: 0.78 },

  { name: 'pinky-finger-phalanx-proximal', fallbackRadius: 0.0082, scale: 1.06 },
  { name: 'pinky-finger-phalanx-intermediate', fallbackRadius: 0.0071, scale: 0.98 },
  { name: 'pinky-finger-phalanx-distal', fallbackRadius: 0.0062, scale: 0.94 },
  { name: 'pinky-finger-tip', fallbackRadius: 0.0053, scale: 0.78 },
];

const FINGERNAIL_DEFS: FingerNailDef[] = [
  { distal: 'thumb-phalanx-distal', tip: 'thumb-tip', widthScale: 1.28, lengthRatio: 0.56, fallbackRadius: 0.0084 },
  { distal: 'index-finger-phalanx-distal', tip: 'index-finger-tip', widthScale: 1.22, lengthRatio: 0.54, fallbackRadius: 0.0067 },
  { distal: 'middle-finger-phalanx-distal', tip: 'middle-finger-tip', widthScale: 1.22, lengthRatio: 0.54, fallbackRadius: 0.0070 },
  { distal: 'ring-finger-phalanx-distal', tip: 'ring-finger-tip', widthScale: 1.20, lengthRatio: 0.53, fallbackRadius: 0.0065 },
  { distal: 'pinky-finger-phalanx-distal', tip: 'pinky-finger-tip', widthScale: 1.18, lengthRatio: 0.52, fallbackRadius: 0.0056 },
];

// Palm loft grid dimensions: 5 longitudinal rings x 16 radial perimeter points + 2 caps
const PALM_RINGS = 5;
const PALM_SEGMENTS = 16;

// Reusable scratch math objects (zero per-frame GC allocations)
const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _dorsal = new THREE.Vector3();
const _side = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _quatA = new THREE.Quaternion();
const _mat4A = new THREE.Matrix4();
const _basisMat = new THREE.Matrix4();
const _scaleA = new THREE.Vector3();

// Palm landmarks
const _wristPos = new THREE.Vector3();
const _thumbMeta = new THREE.Vector3();
const _thumbProx = new THREE.Vector3();
const _indexMeta = new THREE.Vector3();
const _middleMeta = new THREE.Vector3();
const _ringMeta = new THREE.Vector3();
const _pinkyMeta = new THREE.Vector3();
const _indexMcp = new THREE.Vector3();
const _middleMcp = new THREE.Vector3();
const _ringMcp = new THREE.Vector3();
const _pinkyMcp = new THREE.Vector3();
const _palmNormal = new THREE.Vector3();
const _palmFwd = new THREE.Vector3();
const _palmRight = new THREE.Vector3();
const _jointUpWorld = new THREE.Vector3();
const _ringPts: THREE.Vector3[] = Array.from({ length: 4 }, () => new THREE.Vector3());
const _ringCenter = new THREE.Vector3();
const _ringRight = new THREE.Vector3();
const _tmpV = new THREE.Vector3();
const _tmpV2 = new THREE.Vector3();
const _webCenter = new THREE.Vector3();

type XRJointLike = THREE.Object3D & { jointRadius?: number };

/**
 * Generates a subtle warm organic skin albedo texture procedurally on an
 * offscreen canvas (subtle pore grain + natural warm rosy-peach depth).
 */
function createProceduralSkinTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Base warm human skin gradient (subtly warmer toward palm/knuckles)
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#e5b293');
    grad.addColorStop(0.5, '#eab99c');
    grad.addColorStop(1, '#e1ab8c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle warm organic micro-variation (deterministic pseudo-random so no flicker)
    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.2 + rand() * 5.5;
      const warm = rand() > 0.45;
      ctx.fillStyle = warm ? 'rgba(222, 148, 122, 0.045)' : 'rgba(255, 224, 202, 0.045)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a unit-length contoured phalanx LatheGeometry aligned along +Y
 * from y = 0 (proximal joint center) to y = 1 (distal joint center),
 * with soft anatomical tapering and subtle mid-bone slimming so fingers look
 * unmistakably organic rather than stiff pipes.
 */
function createContouredPhalanxGeometry(): THREE.LatheGeometry {
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -0.06),
    new THREE.Vector2(0.74, -0.02),
    new THREE.Vector2(0.98, 0.08),
    new THREE.Vector2(1.01, 0.22),
    new THREE.Vector2(0.93, 0.50),
    new THREE.Vector2(0.92, 0.76),
    new THREE.Vector2(0.88, 0.94),
    new THREE.Vector2(0.68, 1.03),
    new THREE.Vector2(0.01, 1.07),
  ];
  const geo = new THREE.LatheGeometry(profile, 14);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a gently curved crescent fingernail plate aligned with:
 *   -Z = distal toward fingertip
 *   +Y = dorsal (outward from nail bed)
 *    X = nail width
 */
function createFingernailGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1, 1, 6, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); // -0.5 .. 0.5
    const y = pos.getY(i); // -0.5 .. 0.5 (becomes Z along finger)

    // Taper width softly toward rounded cuticle & free edge
    const edgePinch = 1 - Math.pow(y * 1.65, 4) * 0.22;
    const curvedX = x * edgePinch;

    // Arch across the finger width (transverse nail curvature) + gentle longitudinal arch
    const archY = 0.20 * (1 - 4 * curvedX * curvedX) + 0.06 * (1 - 4 * y * y);

    // Map plane (x, y) into (X = width, Y = dorsal arch, Z = along finger)
    pos.setXYZ(i, curvedX, archY, -y);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the indexed topology for a smooth, closed 5-ring x 16-segment palm hull.
 * Vertex positions are dynamically updated each XR frame from the live joints.
 */
function createDeformingPalmGeometry(): THREE.BufferGeometry {
  const ringVertCount = PALM_RINGS * PALM_SEGMENTS;
  // +2 center cap vertices: wrist center cap & distal knuckle-bridge cap
  const totalVerts = ringVertCount + 2;
  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  for (let r = 0; r < PALM_RINGS; r++) {
    const v = r / (PALM_RINGS - 1);
    for (let s = 0; s < PALM_SEGMENTS; s++) {
      const idx = r * PALM_SEGMENTS + s;
      uvs[idx * 2] = s / PALM_SEGMENTS;
      uvs[idx * 2 + 1] = v;
    }
  }
  // Cap UVs
  uvs[ringVertCount * 2] = 0.5;
  uvs[ringVertCount * 2 + 1] = 0;
  uvs[(ringVertCount + 1) * 2] = 0.5;
  uvs[(ringVertCount + 1) * 2 + 1] = 1;

  const indices: number[] = [];

  // Quad strips between consecutive rings (outward CCW winding for basis R = N x F)
  for (let r = 0; r < PALM_RINGS - 1; r++) {
    for (let s = 0; s < PALM_SEGMENTS; s++) {
      const nextS = (s + 1) % PALM_SEGMENTS;
      const a = r * PALM_SEGMENTS + s;
      const b = r * PALM_SEGMENTS + nextS;
      const c = (r + 1) * PALM_SEGMENTS + s;
      const d = (r + 1) * PALM_SEGMENTS + nextS;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Wrist end cap (ring 0, normal points -F)
  const wristCapIdx = ringVertCount;
  for (let s = 0; s < PALM_SEGMENTS; s++) {
    const nextS = (s + 1) % PALM_SEGMENTS;
    indices.push(wristCapIdx, nextS, s);
  }

  // Knuckle end cap (last ring, normal points +F)
  const knuckleCapIdx = ringVertCount + 1;
  const lastRingOffset = (PALM_RINGS - 1) * PALM_SEGMENTS;
  for (let s = 0; s < PALM_SEGMENTS; s++) {
    const nextS = (s + 1) % PALM_SEGMENTS;
    indices.push(knuckleCapIdx, lastRingOffset + s, lastRingOffset + nextS);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Shared geometries & materials for both left and right human hands so draw calls
 * and GPU memory remain lean on Quest 3S.
 */
export interface MRHumanHandSharedAssets {
  skinTex: THREE.CanvasTexture;
  skinMat: THREE.MeshPhysicalMaterial;
  nailMat: THREE.MeshPhysicalMaterial;
  phalanxGeo: THREE.LatheGeometry;
  knuckleGeo: THREE.SphereGeometry;
  thenarGeo: THREE.SphereGeometry;
  nailGeo: THREE.BufferGeometry;
  dispose: () => void;
}

export function createHumanHandSharedAssets(): MRHumanHandSharedAssets {
  const skinTex = createProceduralSkinTexture();

  // Warm satin-matte human skin with subtle subsurface-scattering-like sheen
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xf4ccb2),
    map: skinTex,
    roughness: 0.56,
    metalness: 0.0,
    sheen: 0.38,
    sheenRoughness: 0.62,
    sheenColor: new THREE.Color(0xffb89c),
    clearcoat: 0.07,
    clearcoatRoughness: 0.55,
  });

  // Subtle natural glossy fingernails (contrasting roughness vs skin)
  const nailMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xf8dfd3),
    roughness: 0.22,
    metalness: 0.0,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
    side: THREE.DoubleSide,
  });

  const phalanxGeo = createContouredPhalanxGeometry();
  const knuckleGeo = new THREE.SphereGeometry(1, 12, 10);
  const thenarGeo = new THREE.SphereGeometry(1, 14, 12);
  const nailGeo = createFingernailGeometry();

  return {
    skinTex,
    skinMat,
    nailMat,
    phalanxGeo,
    knuckleGeo,
    thenarGeo,
    nailGeo,
    dispose: () => {
      skinTex.dispose();
      skinMat.dispose();
      nailMat.dispose();
      phalanxGeo.dispose();
      knuckleGeo.dispose();
      thenarGeo.dispose();
      nailGeo.dispose();
    },
  };
}

/**
 * One articulated 3D human hand (left or right).
 * Attach `.root` to the scene and call `.updateFromJoints(joints)` every XR frame.
 */
export class MRHumanHandVisual {
  public readonly root: THREE.Group;

  private readonly palmGeo: THREE.BufferGeometry;
  private readonly palmMesh: THREE.Mesh;
  private readonly thenarMesh: THREE.Mesh;
  private readonly webSaddleMesh: THREE.Mesh;
  private readonly phalanxInstanced: THREE.InstancedMesh;
  private readonly knuckleInstanced: THREE.InstancedMesh;
  private readonly nailMeshes: THREE.Mesh[] = [];

  constructor(assets: MRHumanHandSharedAssets) {
    this.root = new THREE.Group();
    this.root.visible = false;

    // 1. Live-deforming sculpted palm hull
    this.palmGeo = createDeformingPalmGeometry();
    this.palmMesh = new THREE.Mesh(this.palmGeo, assets.skinMat);
    this.palmMesh.frustumCulled = false;
    this.root.add(this.palmMesh);

    // 2. Sculpted muscular thenar eminence (thumb base pad) + thumb-index web
    this.thenarMesh = new THREE.Mesh(assets.thenarGeo, assets.skinMat);
    this.thenarMesh.frustumCulled = false;
    this.root.add(this.thenarMesh);

    this.webSaddleMesh = new THREE.Mesh(assets.thenarGeo, assets.skinMat);
    this.webSaddleMesh.frustumCulled = false;
    this.root.add(this.webSaddleMesh);

    // 3. Contoured tapered finger segments (15 phalanx segments per hand)
    this.phalanxInstanced = new THREE.InstancedMesh(
      assets.phalanxGeo,
      assets.skinMat,
      PHALANX_DEFS.length
    );
    this.phalanxInstanced.frustumCulled = false;
    this.root.add(this.phalanxInstanced);

    // 4. Smooth anatomical knuckle/joint blend capsules (20 joints per hand)
    this.knuckleInstanced = new THREE.InstancedMesh(
      assets.knuckleGeo,
      assets.skinMat,
      KNUCKLE_JOINTS.length
    );
    this.knuckleInstanced.frustumCulled = false;
    this.root.add(this.knuckleInstanced);

    // 5. Curved glossy fingernails on all 5 fingertips
    for (let i = 0; i < FINGERNAIL_DEFS.length; i++) {
      const nail = new THREE.Mesh(assets.nailGeo, assets.nailMat);
      nail.frustumCulled = false;
      this.nailMeshes.push(nail);
      this.root.add(nail);
    }
  }

  public setVisible(visible: boolean): void {
    this.root.visible = visible;
  }

  private getJointRadius(joint: XRJointLike | undefined, fallback: number): number {
    const raw = joint?.jointRadius;
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0.002 && raw < 0.045) {
      return THREE.MathUtils.clamp(raw, fallback * 0.72, fallback * 1.38);
    }
    return fallback;
  }

  public updateFromJoints(joints: Record<string, XRJointLike | undefined>): void {
    this.root.visible = true;

    // 1. Update contoured phalanges (all 5 fingers)
    for (let i = 0; i < PHALANX_DEFS.length; i++) {
      const def = PHALANX_DEFS[i];
      const jFrom = joints[def.from];
      const jTo = joints[def.to];

      if (jFrom && jTo && jFrom.visible && jTo.visible) {
        jFrom.getWorldPosition(_pA);
        jTo.getWorldPosition(_pB);
        _dir.subVectors(_pB, _pA);
        const len = _dir.length();

        if (len > 0.003) {
          _dir.multiplyScalar(1 / len);
          const rFrom = this.getJointRadius(jFrom, def.fallbackRadius);
          const rTo = this.getJointRadius(jTo, def.fallbackRadius * 0.88);
          const avgR = (rFrom * def.baseRadiusScale + rTo * def.tipRadiusScale) * 0.5;

          // Build anatomical orientation using joint's dorsal (+Y) so finger cross-section
          // is wider side-to-side than front-to-back like real human fingers
          jFrom.getWorldQuaternion(_quatA);
          _dorsal.set(0, 1, 0).applyQuaternion(_quatA);
          // Orthonormalize: _dir is +Y of lathe, _dorsal is +Z, _side is +X
          _side.crossVectors(_dir, _dorsal);
          if (_side.lengthSq() < 1e-5) {
            _quatA.setFromUnitVectors(_up, _dir);
          } else {
            _side.normalize();
            _dorsal.crossVectors(_side, _dir).normalize();
            _basisMat.makeBasis(_side, _dir, _dorsal);
            _quatA.setFromRotationMatrix(_basisMat);
          }

          _scaleA.set(avgR * def.widthRatio, len, avgR * 0.94);
          _mat4A.compose(_pA, _quatA, _scaleA);
          this.phalanxInstanced.setMatrixAt(i, _mat4A);
          continue;
        }
      }
      _mat4A.makeScale(0, 0, 0);
      this.phalanxInstanced.setMatrixAt(i, _mat4A);
    }
    this.phalanxInstanced.instanceMatrix.needsUpdate = true;

    // 2. Update anatomical knuckle & fingertip blend joints
    for (let i = 0; i < KNUCKLE_JOINTS.length; i++) {
      const def = KNUCKLE_JOINTS[i];
      const joint = joints[def.name];
      if (joint && joint.visible) {
        joint.getWorldPosition(_pA);
        joint.getWorldQuaternion(_quatA);
        const r = this.getJointRadius(joint, def.fallbackRadius) * def.scale;
        const isTip = def.name.endsWith('-tip');
        // Slightly oval cross-section (wider horizontally, softly flattened dorsal-palmar)
        _scaleA.set(r * 1.06, r * (isTip ? 0.86 : 0.94), r * (isTip ? 1.14 : 1.02));
        _mat4A.compose(_pA, _quatA, _scaleA);
        this.knuckleInstanced.setMatrixAt(i, _mat4A);
      } else {
        _mat4A.makeScale(0, 0, 0);
        this.knuckleInstanced.setMatrixAt(i, _mat4A);
      }
    }
    this.knuckleInstanced.instanceMatrix.needsUpdate = true;

    // 3. Update fingernails on the dorsal surface of each distal phalanx
    for (let i = 0; i < FINGERNAIL_DEFS.length; i++) {
      const def = FINGERNAIL_DEFS[i];
      const nail = this.nailMeshes[i];
      const jDistal = joints[def.distal];
      const jTip = joints[def.tip];

      if (jDistal && jTip && jDistal.visible && jTip.visible) {
        jDistal.getWorldPosition(_pA);
        jTip.getWorldPosition(_pB);
        _dir.subVectors(_pB, _pA);
        const len = _dir.length();

        if (len > 0.004) {
          _fwd.copy(_dir).multiplyScalar(1 / len); // points distally toward tip
          jDistal.getWorldQuaternion(_quatA);
          _dorsal.set(0, 1, 0).applyQuaternion(_quatA);
          // Orthonormal basis: X = lateral width, Y = dorsal normal, Z = -forward (so -Z points to tip)
          _side.crossVectors(_dorsal, _fwd);
          if (_side.lengthSq() > 1e-5) {
            _side.normalize();
            _dorsal.crossVectors(_fwd, _side).normalize();
            _tmpV.copy(_fwd).negate();
            _basisMat.makeBasis(_side, _dorsal, _tmpV);

            const rTip = this.getJointRadius(jTip, def.fallbackRadius);
            // Seat nail at ~66% along the distal phalanx, resting gently on the dorsal skin surface
            _mid.copy(_pA).lerp(_pB, 0.68).addScaledVector(_dorsal, rTip * 0.72);
            nail.position.copy(_mid);
            nail.quaternion.setFromRotationMatrix(_basisMat);
            nail.scale.set(rTip * def.widthScale, rTip * 0.48, len * def.lengthRatio);
            nail.visible = true;
            continue;
          }
        }
      }
      nail.visible = false;
    }

    // 4. Update live-deforming sculpted palm hull + thenar thumb muscle + webbing
    this.updateDeformingPalm(joints);
  }

  private updateDeformingPalm(joints: Record<string, XRJointLike | undefined>): void {
    const jWrist = joints['wrist'];
    const jThumbMeta = joints['thumb-metacarpal'];
    const jThumbProx = joints['thumb-phalanx-proximal'];
    const jIndexMeta = joints['index-finger-metacarpal'];
    const jMiddleMeta = joints['middle-finger-metacarpal'];
    const jRingMeta = joints['ring-finger-metacarpal'];
    const jPinkyMeta = joints['pinky-finger-metacarpal'];
    const jIndexMcp = joints['index-finger-phalanx-proximal'];
    const jMiddleMcp = joints['middle-finger-phalanx-proximal'];
    const jRingMcp = joints['ring-finger-phalanx-proximal'];
    const jPinkyMcp = joints['pinky-finger-phalanx-proximal'];

    if (
      !jWrist?.visible ||
      !jIndexMcp?.visible ||
      !jMiddleMcp?.visible ||
      !jRingMcp?.visible ||
      !jPinkyMcp?.visible
    ) {
      this.palmMesh.visible = false;
      this.thenarMesh.visible = false;
      this.webSaddleMesh.visible = false;
      return;
    }

    this.palmMesh.visible = true;

    jWrist.getWorldPosition(_wristPos);
    jIndexMcp.getWorldPosition(_indexMcp);
    jMiddleMcp.getWorldPosition(_middleMcp);
    jRingMcp.getWorldPosition(_ringMcp);
    jPinkyMcp.getWorldPosition(_pinkyMcp);

    if (jIndexMeta?.visible) jIndexMeta.getWorldPosition(_indexMeta);
    else _indexMeta.lerpVectors(_wristPos, _indexMcp, 0.34);

    if (jMiddleMeta?.visible) jMiddleMeta.getWorldPosition(_middleMeta);
    else _middleMeta.lerpVectors(_wristPos, _middleMcp, 0.34);

    if (jRingMeta?.visible) jRingMeta.getWorldPosition(_ringMeta);
    else _ringMeta.lerpVectors(_wristPos, _ringMcp, 0.34);

    if (jPinkyMeta?.visible) jPinkyMeta.getWorldPosition(_pinkyMeta);
    else _pinkyMeta.lerpVectors(_wristPos, _pinkyMcp, 0.34);

    // Compute reliable dorsal normal (+Y out the back of the hand)
    _palmFwd.subVectors(_middleMcp, _wristPos).normalize();
    _palmRight.subVectors(_indexMcp, _pinkyMcp);
    const palmSpan = Math.max(0.055, _palmRight.length());
    _palmRight.normalize();
    _palmNormal.crossVectors(_palmFwd, _palmRight).normalize();

    // Verify dorsal sign against W3C WebXR middle-finger-metacarpal (or wrist) +Y axis
    const orientRef = jMiddleMeta?.visible ? jMiddleMeta : jWrist;
    orientRef.getWorldQuaternion(_quatA);
    _jointUpWorld.set(0, 1, 0).applyQuaternion(_quatA);
    if (_palmNormal.dot(_jointUpWorld) < 0) {
      _palmNormal.negate();
      _palmRight.negate();
    }

    // Re-orthonormalize lateral axis so cross-sections stay smooth and twist-free
    _palmRight.crossVectors(_palmNormal, _palmFwd).normalize();

    // Chirality check: on a right hand index MCP lies along +_palmRight; on a left hand pinky MCP does.
    const indexIsPositiveRight =
      _tmpV.subVectors(_indexMcp, _pinkyMcp).dot(_palmRight) >= 0;

    // Estimate palm thickness from knuckle radii
    const avgKnuckleR =
      (this.getJointRadius(jIndexMcp, 0.0098) +
        this.getJointRadius(jMiddleMcp, 0.0102) +
        this.getJointRadius(jRingMcp, 0.0094) +
        this.getJointRadius(jPinkyMcp, 0.0082)) *
      0.25;

    const posAttr = this.palmGeo.attributes.position as THREE.BufferAttribute;

    // Sculpt 5 anatomical cross-sectional rings from wrist cuff -> knuckle bridge:
    //   r = 0: Soft tapered wrist collar (slightly proximal to wrist)
    //   r = 1: Wrist / carpal base
    //   r = 2: Lower-mid palm (carpals / metacarpal shafts)
    //   r = 3: Upper palm (broad, gently cupped metacarpal arch)
    //   r = 4: Knuckle arch (directly follows index/middle/ring/pinky MCP curve!)
    for (let r = 0; r < PALM_RINGS; r++) {
      let halfWidth = palmSpan * 0.5;
      let dorsalThick = avgKnuckleR * 1.15;
      let palmarThick = avgKnuckleR * 1.35;
      let archCup = 0;

      if (r === 0) {
        // Tapered rounded wrist end (2.4cm behind wrist)
        _ringCenter.copy(_wristPos).addScaledVector(_palmFwd, -0.024);
        halfWidth = palmSpan * 0.36;
        dorsalThick = avgKnuckleR * 1.38;
        palmarThick = avgKnuckleR * 1.48;
      } else if (r === 1) {
        // Wrist joint
        _ringCenter.copy(_wristPos).addScaledVector(_palmFwd, 0.004);
        halfWidth = palmSpan * 0.42;
        dorsalThick = avgKnuckleR * 1.42;
        palmarThick = avgKnuckleR * 1.62;
      } else if (r === 2) {
        // Lower-mid palm (following metacarpals)
        _ringCenter
          .copy(_indexMeta)
          .add(_middleMeta)
          .add(_ringMeta)
          .add(_pinkyMeta)
          .multiplyScalar(0.25)
          .lerp(_middleMcp, 0.28);
        halfWidth = palmSpan * 0.55;
        dorsalThick = avgKnuckleR * 1.24;
        palmarThick = avgKnuckleR * 1.68; // fuller heel/thenar palm pad
        archCup = 0.0028;
      } else if (r === 3) {
        // Upper palm (just behind knuckles)
        _ringPts[0].lerpVectors(_indexMeta, _indexMcp, 0.78);
        _ringPts[1].lerpVectors(_middleMeta, _middleMcp, 0.78);
        _ringPts[2].lerpVectors(_ringMeta, _ringMcp, 0.78);
        _ringPts[3].lerpVectors(_pinkyMeta, _pinkyMcp, 0.78);
        _ringCenter
          .copy(_ringPts[0])
          .add(_ringPts[1])
          .add(_ringPts[2])
          .add(_ringPts[3])
          .multiplyScalar(0.25);
        halfWidth = palmSpan * 0.61;
        dorsalThick = avgKnuckleR * 1.12;
        palmarThick = avgKnuckleR * 1.36;
        archCup = 0.0032;
      } else {
        // Knuckle arch (r === 4) — hugs all 4 MCP joints directly
        _ringPts[0].copy(_indexMcp);
        _ringPts[1].copy(_middleMcp);
        _ringPts[2].copy(_ringMcp);
        _ringPts[3].copy(_pinkyMcp);
        _ringCenter
          .copy(_indexMcp)
          .add(_middleMcp)
          .add(_ringMcp)
          .add(_pinkyMcp)
          .multiplyScalar(0.25);
        halfWidth = palmSpan * 0.59;
        dorsalThick = avgKnuckleR * 0.96;
        palmarThick = avgKnuckleR * 1.08;
      }

      // Compute ring's local lateral vector aligned with +_palmRight (chirality-safe)
      if (r >= 3) {
        if (indexIsPositiveRight) {
          _ringRight.subVectors(_ringPts[0], _ringPts[3]).normalize();
        } else {
          _ringRight.subVectors(_ringPts[3], _ringPts[0]).normalize();
        }
      } else {
        _ringRight.copy(_palmRight);
      }

      for (let s = 0; s < PALM_SEGMENTS; s++) {
        const theta = (s / PALM_SEGMENTS) * Math.PI * 2;
        const cosT = Math.cos(theta); // -1 (-R edge) .. +1 (+R edge)
        const sinT = Math.sin(theta); // +1 (dorsal back) .. -1 (palmar underside)

        // Super-ellipse shaping gives a natural broad flat palm & rounded sides (not a pipe!)
        const absCos = Math.abs(cosT);
        const absSin = Math.abs(sinT);
        const superCos = Math.sign(cosT) * Math.pow(absCos, 0.78);
        const superSin = Math.sign(sinT) * Math.pow(absSin, 0.82);

        const thick = sinT >= 0 ? dorsalThick : palmarThick;
        // Natural cupping: palm center dips slightly inward on palmar face, domes gently on back
        const cupOffset = (1 - cosT * cosT) * archCup;

        if (r >= 3) {
          // Follow the actual 3D arc of the 4 finger MCP knuckles without twisting on left vs right hand!
          const u = indexIsPositiveRight ? (1 - cosT) * 0.5 : (1 + cosT) * 0.5;
          const segF = THREE.MathUtils.clamp(u * 3, 0, 2.999);
          const idx0 = Math.floor(segF);
          const frac = segF - idx0;
          _tmpV.lerpVectors(_ringPts[idx0], _ringPts[idx0 + 1], frac);
          // Expand outer edges slightly past index/pinky bone centers by finger radius
          const edgeExpand = Math.pow(absCos, 2.4) * avgKnuckleR * 1.05 * Math.sign(cosT);
          _tmpV.addScaledVector(_ringRight, edgeExpand);
          _tmpV.addScaledVector(_palmNormal, superSin * thick + cupOffset);
        } else {
          _tmpV
            .copy(_ringCenter)
            .addScaledVector(_ringRight, superCos * halfWidth)
            .addScaledVector(_palmNormal, superSin * thick + cupOffset);
        }

        const vertIdx = r * PALM_SEGMENTS + s;
        posAttr.setXYZ(vertIdx, _tmpV.x, _tmpV.y, _tmpV.z);
      }
    }

    // Wrist center cap & knuckle bridge center cap
    const wristCapIdx = PALM_RINGS * PALM_SEGMENTS;
    _tmpV.copy(_wristPos).addScaledVector(_palmFwd, -0.028);
    posAttr.setXYZ(wristCapIdx, _tmpV.x, _tmpV.y, _tmpV.z);

    const knuckleCapIdx = wristCapIdx + 1;
    _tmpV
      .copy(_indexMcp)
      .add(_middleMcp)
      .add(_ringMcp)
      .add(_pinkyMcp)
      .multiplyScalar(0.25)
      .addScaledVector(_palmFwd, 0.004);
    posAttr.setXYZ(knuckleCapIdx, _tmpV.x, _tmpV.y, _tmpV.z);

    posAttr.needsUpdate = true;
    this.palmGeo.computeVertexNormals();

    // 5. Sculpted Thenar Eminence (fleshy thumb-base muscle merging thumb into palm)
    if (jThumbMeta?.visible && jThumbProx?.visible) {
      jThumbMeta.getWorldPosition(_thumbMeta);
      jThumbProx.getWorldPosition(_thumbProx);

      _tmpV.lerpVectors(_wristPos, _thumbProx, 0.50);
      // Shift slightly toward palm center & palmar underside for natural thumb-pad fullness
      _tmpV.lerp(_indexMeta, 0.24).addScaledVector(_palmNormal, -avgKnuckleR * 0.42);
      _dir.subVectors(_thumbProx, _wristPos);
      const thenarLen = Math.max(0.032, _dir.length());
      _dir.normalize();
      _side.crossVectors(_dir, _palmNormal);
      if (_side.lengthSq() > 1e-5) {
        _side.normalize();
        _dorsal.crossVectors(_side, _dir).normalize();
        _basisMat.makeBasis(_side, _dir, _dorsal);
        this.thenarMesh.quaternion.setFromRotationMatrix(_basisMat);
      }
      this.thenarMesh.position.copy(_tmpV);
      this.thenarMesh.scale.set(avgKnuckleR * 1.95, thenarLen * 0.56, avgKnuckleR * 1.55);
      this.thenarMesh.visible = true;

      // Soft thumb-index webbing saddle (bridges thumb-proximal to index-MCP)
      _webCenter.lerpVectors(_thumbProx, _indexMcp, 0.46);
      _tmpV2.lerpVectors(_thumbMeta, _indexMeta, 0.50);
      _webCenter.lerp(_tmpV2, 0.38);
      _dir.subVectors(_indexMcp, _thumbProx);
      const webLen = _dir.length();
      if (webLen > 0.012 && webLen < 0.14) {
        _dir.normalize();
        _side.crossVectors(_dir, _palmNormal);
        if (_side.lengthSq() > 1e-5) {
          _side.normalize();
          _dorsal.crossVectors(_side, _dir).normalize();
          _basisMat.makeBasis(_side, _dir, _dorsal);
          this.webSaddleMesh.quaternion.setFromRotationMatrix(_basisMat);
        }
        this.webSaddleMesh.position.copy(_webCenter);
        this.webSaddleMesh.scale.set(avgKnuckleR * 1.15, webLen * 0.46, avgKnuckleR * 0.85);
        this.webSaddleMesh.visible = true;
      } else {
        this.webSaddleMesh.visible = false;
      }
    } else {
      this.thenarMesh.visible = false;
      this.webSaddleMesh.visible = false;
    }
  }

  public dispose(): void {
    this.palmGeo.dispose();
  }
}
