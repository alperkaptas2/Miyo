import * as THREE from 'three';
import {
  applyUltraSharpColorTextureSettings,
  getMRQualityProfile,
} from './mrQualityConfig';

interface DustMote {
  baseX: number;
  baseY: number;
  baseZ: number;
  speed: number;
  phase: number;
  radius: number;
  scale: number;
}

const _moteObj = new THREE.Object3D();

/**
 * Minimalist Architectural Conservatory Gallery for VR Mode:
 *  - Matte obsidian-slate acoustic backdrop with slender smoked-charcoal resonator fins
 *  - Hairline satin-champagne architectural horizon rail (no chunky pillars or lanterns)
 *  - Sleek overhead linear studio softbox diffusers with ultra-subtle volumetric wash
 *  - Softly glowing studio floor reflection pool & slow-drifting warm bokeh motes
 *
 * Seamlessly hidden during real Quest 3S Passthrough MR.
 */
export class MRConservatoryStage {
  public readonly root = new THREE.Group();

  private readonly dustInstanced: THREE.InstancedMesh;
  private readonly dustMotes: DustMote[] = [];
  private readonly coneMats: THREE.ShaderMaterial[] = [];

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  constructor(maxAnisotropy = 16) {
    const q = getMRQualityProfile();
    const slatMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x161b26,
        roughness: 0.58,
        metalness: 0.16,
      })
    );

    const satinChampagneMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xd8c39e,
        metalness: 0.9,
        roughness: 0.24,
        anisotropy: 0.8,
        clearcoat: 0.3,
      })
    );

    // 4K radial architectural studio floor texture (soft overhead spotlight pool + subtle stone sheen)
    const floorSize = q.surfaceMapSize; // 4096×4096 on GPU, 512 on software GL
    const floorCanvas = document.createElement('canvas');
    floorCanvas.width = floorSize;
    floorCanvas.height = floorSize;
    const fctx = floorCanvas.getContext('2d');
    if (fctx) {
      const half = floorSize * 0.5;
      const grad = fctx.createRadialGradient(half, half, floorSize * 0.04, half, half, half * 0.98);
      grad.addColorStop(0, '#161d2c');
      grad.addColorStop(0.55, '#0d121d');
      grad.addColorStop(1, '#070a12');
      fctx.fillStyle = grad;
      fctx.fillRect(0, 0, floorSize, floorSize);

      // Subtle architectural concentric acoustic floor rings
      fctx.strokeStyle = 'rgba(226, 192, 125, 0.028)';
      fctx.lineWidth = Math.max(1, floorSize / 1024);
      for (const rFrac of [0.22, 0.38, 0.54, 0.72]) {
        fctx.beginPath();
        fctx.arc(half, half, half * rFrac, 0, Math.PI * 2);
        fctx.stroke();
      }
    }
    const floorTex = new THREE.CanvasTexture(floorCanvas);
    applyUltraSharpColorTextureSettings(floorTex, maxAnisotropy);
    this.textures.push(floorTex);

    const floorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.36,
        metalness: 0.22,
      })
    );

    // 1. Sleek Matte-Slate Studio Floor beneath the desk (y = -0.78m)
    const floor = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(4.8, 96)),
      floorMat
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.78, 0);
    this.root.add(floor);

    // 2. Curved Matte Acoustic Gallery Wall Backdrop (radius 2.45m behind the desk)
    const wallArc = new THREE.Mesh(
      this.trackGeo(
        new THREE.CylinderGeometry(2.45, 2.45, 2.75, 96, 1, true, Math.PI * 0.66, Math.PI * 0.68)
      ),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0b0f19,
          roughness: 0.82,
          metalness: 0.08,
          side: THREE.BackSide,
        })
      )
    );
    wallArc.position.set(0, 0.56, 0.15);
    this.root.add(wallArc);

    // Slender Architectural Acoustic Resonator Fins (InstancedMesh — sleek high-density modern studio)
    const slatCount = 41;
    const slatGeo = this.trackGeo(new THREE.BoxGeometry(0.024, 2.45, 0.032));
    const slatsMesh = new THREE.InstancedMesh(slatGeo, slatMat, slatCount);
    slatsMesh.frustumCulled = false;

    const dummy = new THREE.Object3D();
    const arcStart = Math.PI * 0.70;
    const arcEnd = Math.PI * 1.30;
    const slatRadius = 2.40;

    for (let i = 0; i < slatCount; i++) {
      const u = i / (slatCount - 1);
      const angle = arcStart + u * (arcEnd - arcStart);
      dummy.position.set(
        Math.sin(angle) * slatRadius,
        0.54,
        0.15 + Math.cos(angle) * slatRadius
      );
      dummy.rotation.set(0, angle, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      slatsMesh.setMatrixAt(i, dummy.matrix);
    }
    slatsMesh.instanceMatrix.needsUpdate = true;
    this.root.add(slatsMesh);

    // Hairline Satin-Champagne Architectural Horizon Rails (ultra-thin 5mm profile)
    for (const ry of [-0.08, 1.48]) {
      const rib = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(2.37, 0.005, 14, 128, Math.PI * 0.62)),
        satinChampagneMat
      );
      rib.rotation.x = Math.PI / 2;
      rib.rotation.z = Math.PI * 0.69;
      rib.position.set(0, ry, 0.15);
      this.root.add(rib);
    }

    // Recessed Vertical Architectural Light Slits on left & right gallery flanks
    const lightSlitMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.48,
      })
    );
    for (const side of [-1, 1]) {
      const slitHousing = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.014, 1.52, 0.016)),
        satinChampagneMat
      );
      slitHousing.position.set(side * 1.66, 0.68, -1.52);
      slitHousing.rotation.y = side * -0.52;
      this.root.add(slitHousing);

      const slitDiffuser = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(0.009, 1.48)),
        lightSlitMat
      );
      slitDiffuser.position.set(side * 1.652, 0.68, -1.512);
      slitDiffuser.rotation.y = side * -0.52;
      this.root.add(slitDiffuser);
    }

    // 3. Sleek Overhead Linear Architectural Studio Softbox + Subtle Soft Light Wash
    const barHousing = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.18, 0.02, 0.064)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0b0f19, roughness: 0.35, metalness: 0.85 }))
    );
    barHousing.position.set(0, 1.72, -0.35);
    this.root.add(barHousing);

    const barDiffuser = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.14, 0.048)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.92 }))
    );
    barDiffuser.rotation.x = Math.PI / 2;
    barDiffuser.position.set(0, 1.709, -0.35);
    this.root.add(barDiffuser);

    // Subtle soft atmospheric light cone beneath overhead gallery light bar
    const coneMat = this.trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(0xcbd5e1) },
          uTime: { value: 0 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            vUv = uv;
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uTime;
          varying vec2 vUv;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            float verticalFade = smoothstep(0.0, 0.55, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
            float edgeSoft = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 2.1);
            float shimmer = 0.95 + 0.05 * sin(uTime * 1.1 + vUv.y * 4.0);
            float alpha = verticalFade * edgeSoft * 0.042 * shimmer;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    this.coneMats.push(coneMat);

    const cone = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.18, 1.05, 1.72, 48, 1, true)),
      coneMat
    );
    cone.position.set(0, 0.84, -0.35);
    cone.renderOrder = 2;
    this.root.add(cone);

    // 4. Delicate Slow-Drifting Warm Pearl Bokeh Dust Motes (InstancedMesh — 36 refined specks)
    const moteCount = 36;
    const moteGeo = this.trackGeo(new THREE.SphereGeometry(0.0028, 6, 6));
    const moteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.dustInstanced = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
    this.dustInstanced.frustumCulled = false;

    for (let i = 0; i < moteCount; i++) {
      const seed = (i + 1) * 1.6180339;
      this.dustMotes.push({
        baseX: ((Math.sin(seed * 17.3) * 0.5 + 0.5) * 2 - 1) * 1.35,
        baseY: 0.14 + ((Math.sin(seed * 31.7) * 0.5 + 0.5) * 1.25),
        baseZ: -1.15 + ((Math.sin(seed * 11.1) * 0.5 + 0.5) * 1.45),
        speed: 0.18 + (i % 5) * 0.06,
        phase: seed * 6.28,
        radius: 0.02 + (i % 4) * 0.012,
        scale: 0.55 + (i % 6) * 0.14,
      });
    }
    this.root.add(this.dustInstanced);
  }

  public setVisible(visible: boolean): void {
    this.root.visible = visible;
  }

  public update(elapsedSec: number): void {
    if (!this.root.visible) return;

    for (const cm of this.coneMats) {
      cm.uniforms.uTime.value = elapsedSec;
    }

    for (let i = 0; i < this.dustMotes.length; i++) {
      const m = this.dustMotes[i];
      const t = elapsedSec * m.speed + m.phase;
      _moteObj.position.set(
        m.baseX + Math.sin(t) * m.radius,
        m.baseY + Math.cos(t * 0.72) * (m.radius * 1.4),
        m.baseZ + Math.cos(t * 0.88) * m.radius
      );
      const twinkle = m.scale * (0.65 + 0.35 * Math.sin(elapsedSec * 1.8 + m.phase));
      _moteObj.scale.setScalar(twinkle);
      _moteObj.updateMatrix();
      this.dustInstanced.setMatrixAt(i, _moteObj.matrix);
    }
    this.dustInstanced.instanceMatrix.needsUpdate = true;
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
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
