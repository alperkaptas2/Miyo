import * as THREE from 'three';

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
 * Conservatory Stage Atmosphere for VR Mode:
 *  - Curved philharmonic acoustic walnut/mahogany alcove with vertical resonator slats
 *  - Brushed-brass architectural ribs & subtle amber sconce lighting
 *  - Overhead stage spotlight housings casting soft volumetric warm light cones
 *  - Floating golden dust motes (`InstancedMesh`) drifting lazily inside the spotlight beams
 *
 * Can be seamlessly toggled between full VR Concert Stage and MR Passthrough mode.
 */
export class MRConservatoryStage {
  public readonly root = new THREE.Group();

  private readonly dustInstanced: THREE.InstancedMesh;
  private readonly dustMotes: DustMote[] = [];
  private readonly coneMats: THREE.ShaderMaterial[] = [];

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor() {
    const mahoganyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x241612,
        roughness: 0.62,
        metalness: 0.08,
      })
    );

    const slatMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x382218,
        roughness: 0.54,
        metalness: 0.1,
      })
    );

    const brassTrimMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xf5b942,
        metalness: 0.92,
        roughness: 0.2,
        anisotropy: 0.75,
        clearcoat: 0.35,
      })
    );

    const floorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x101726,
        roughness: 0.42,
        metalness: 0.18,
      })
    );

    // 1. Dark Polished Stage Floor beneath the Conservatory Table (y = -0.78m)
    const floor = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(4.2, 48)),
      floorMat
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.78, 0);
    this.root.add(floor);

    // 2. Curved Philharmonic Acoustic Wall Backdrop (radius 2.45m behind the desk)
    const wallArc = new THREE.Mesh(
      this.trackGeo(
        new THREE.CylinderGeometry(2.45, 2.45, 2.65, 36, 1, true, Math.PI * 0.68, Math.PI * 0.64)
      ),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x19121a,
          roughness: 0.76,
          metalness: 0.08,
          side: THREE.BackSide,
        })
      )
    );
    wallArc.position.set(0, 0.52, 0.15);
    this.root.add(wallArc);

    // Vertical Wooden Acoustic Resonator Slats (InstancedMesh for ultra-low draw calls!)
    const slatCount = 29;
    const slatGeo = this.trackGeo(new THREE.BoxGeometry(0.052, 2.35, 0.036));
    const slatsMesh = new THREE.InstancedMesh(slatGeo, slatMat, slatCount);
    slatsMesh.frustumCulled = false;

    const dummy = new THREE.Object3D();
    const arcStart = Math.PI * 0.72;
    const arcEnd = Math.PI * 1.28;
    const slatRadius = 2.38;

    for (let i = 0; i < slatCount; i++) {
      const u = i / (slatCount - 1);
      const angle = arcStart + u * (arcEnd - arcStart);
      dummy.position.set(
        Math.sin(angle) * slatRadius,
        0.52,
        0.15 + Math.cos(angle) * slatRadius
      );
      dummy.rotation.set(0, angle, 0);
      dummy.scale.set(1, 0.94 + Math.sin(u * Math.PI) * 0.1, 1);
      dummy.updateMatrix();
      slatsMesh.setMatrixAt(i, dummy.matrix);
    }
    slatsMesh.instanceMatrix.needsUpdate = true;
    this.root.add(slatsMesh);

    // Curved Brass Architectural Rib Moldings (Upper & Lower Gallery Balustrades)
    for (const ry of [-0.14, 1.34]) {
      const rib = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(2.34, 0.014, 10, 48, Math.PI * 0.62)),
        brassTrimMat
      );
      rib.rotation.x = Math.PI / 2;
      rib.rotation.z = Math.PI * 0.69;
      rib.position.set(0, ry, 0.15);
      this.root.add(rib);
    }

    // Warm Amber Acoustic Wall Sconces (left & right architectural pillars)
    const sconceGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.85,
      })
    );
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.068, 0.082, 2.4, 16)),
        mahoganyMat
      );
      pillar.position.set(side * 1.55, 0.45, -1.62);
      this.root.add(pillar);

      const lantern = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.042, 0.036, 0.18, 16)),
        sconceGlowMat
      );
      lantern.position.set(side * 1.46, 0.86, -1.52);
      this.root.add(lantern);

      const capTop = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.016, 16)),
        brassTrimMat
      );
      capTop.position.set(side * 1.46, 0.96, -1.52);
      this.root.add(capTop);
    }

    // 3. Overhead Warm Stage Spotlights + Soft Volumetric Light Cones
    const spotConfigs: Array<{ x: number; z: number; aimX: number; aimZ: number; color: number }> = [
      { x: 0.12, z: -0.04, aimX: 0.1, aimZ: -0.06, color: 0xfde68a }, // Easel Key Spot
      { x: -0.44, z: -0.08, aimX: -0.33, aimZ: -0.05, color: 0xfbbf24 }, // Miyo Warm Spot
    ];

    spotConfigs.forEach((cfg) => {
      const housing = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.036, 0.058, 0.11, 16)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.8 }))
      );
      housing.position.set(cfg.x, 1.58, cfg.z);
      this.root.add(housing);

      const lens = new THREE.Mesh(
        this.trackGeo(new THREE.CircleGeometry(0.048, 18)),
        this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef3c7 }))
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(cfg.x, 1.522, cfg.z);
      this.root.add(lens);

      // Soft Additive Volumetric Light Cone (custom fade ShaderMaterial — zero post-processing overhead!)
      const coneMat = this.trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uColor: { value: new THREE.Color(cfg.color) },
            uTime: { value: 0 },
          },
          vertexShader: `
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
          fragmentShader: `
            uniform vec3 uColor;
            uniform float uTime;
            varying vec2 vUv;
            varying vec3 vNormal;
            varying vec3 vViewDir;
            void main() {
              // vUv.y = 1 at top apex, 0 at wide bottom
              float verticalFade = smoothstep(0.0, 0.55, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
              float edgeSoft = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.65);
              float shimmer = 0.92 + 0.08 * sin(uTime * 1.4 + vUv.y * 5.0);
              float alpha = verticalFade * edgeSoft * 0.085 * shimmer;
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
        this.trackGeo(new THREE.CylinderGeometry(0.055, 0.56, 1.54, 24, 1, true)),
        coneMat
      );
      cone.position.set((cfg.x + cfg.aimX) * 0.5, 0.76, (cfg.z + cfg.aimZ) * 0.5);
      cone.renderOrder = 2;
      this.root.add(cone);
    });

    // 4. Floating Golden Stage Dust Motes (InstancedMesh — 48 sparkling specks)
    const moteCount = 48;
    const moteGeo = this.trackGeo(new THREE.SphereGeometry(0.0042, 6, 6));
    const moteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.dustInstanced = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
    this.dustInstanced.frustumCulled = false;

    for (let i = 0; i < moteCount; i++) {
      const seed = (i + 1) * 1.6180339;
      this.dustMotes.push({
        baseX: ((Math.sin(seed * 17.3) * 0.5 + 0.5) * 2 - 1) * 1.15,
        baseY: 0.08 + ((Math.sin(seed * 31.7) * 0.5 + 0.5) * 1.15),
        baseZ: -0.78 + ((Math.sin(seed * 11.1) * 0.5 + 0.5) * 1.25),
        speed: 0.28 + (i % 5) * 0.09,
        phase: seed * 6.28,
        radius: 0.025 + (i % 4) * 0.015,
        scale: 0.55 + (i % 6) * 0.16,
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
      const twinkle = m.scale * (0.65 + 0.35 * Math.sin(elapsedSec * 2.4 + m.phase));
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
  }
}
