import * as THREE from 'three';
import {
  applyUltraSharpDataTextureSettings,
  getMRQualityProfile,
} from './mrQualityConfig';

/**
 * Industrial-Design Spatial Glass Geometry, Procedural PBR Micro-Maps & Custom Shaders
 * for MİYO's PianoVision / VisionOS-grade WebXR Mixed Reality Studio.
 *
 * 100% procedural, zero external textures, zero per-frame allocations.
 */

/**
 * Creates a rounded-rectangle 2D THREE.Shape centered at (0, 0).
 */
export function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const r = Math.min(radius, hw * 0.92, hh * 0.92);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

/**
 * Creates a smoothly beveled rounded-corner 3D plate (ExtrudeGeometry) centered at (0, 0, 0).
 *
 * @param width  X dimension
 * @param height Secondary span (Y when orientation='xy', Z when orientation='xz')
 * @param thickness Slab thickness
 * @param radius Corner radius
 * @param bevel Bevel thickness/size (clamped cleanly to thickness)
 * @param orientation 'xy' for vertical boards/menus, 'xz' for flat tabletop plates/keys
 */
export function createRoundedPlateGeo(
  width: number,
  height: number,
  thickness: number,
  radius: number,
  bevel = 0.0022,
  orientation: 'xy' | 'xz' = 'xz'
): THREE.BufferGeometry {
  const safeBevel = Math.min(bevel, thickness * 0.34, radius * 0.45);
  const coreDepth = Math.max(0.0005, thickness - safeBevel * 2);
  const innerW = Math.max(0.002, width - safeBevel * 2);
  const innerH = Math.max(0.002, height - safeBevel * 2);
  const innerR = Math.max(0.001, radius - safeBevel);

  const shape = createRoundedRectShape(innerW, innerH, innerR);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: coreDepth,
    bevelEnabled: safeBevel > 0.0001,
    bevelThickness: safeBevel,
    bevelSize: safeBevel,
    bevelSegments: 5,
    curveSegments: 18,
  });

  // Center around Z = 0 first
  geo.translate(0, 0, -coreDepth * 0.5);

  if (orientation === 'xz') {
    geo.rotateX(-Math.PI / 2);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a continuous hairline rounded-rectangle tube rim hugging the perimeter
 * of a spatial glass plate (VisionOS / PianoVision luminous edge trim).
 */
export function createRoundedRimGeo(
  width: number,
  height: number,
  radius: number,
  tubeRadius = 0.0014,
  orientation: 'xy' | 'xz' = 'xz'
): THREE.BufferGeometry {
  const shape = createRoundedRectShape(width, height, radius);
  const pts2D = shape.getPoints(20);
  const pts3D: THREE.Vector3[] = [];
  for (let i = 0; i < pts2D.length - 1; i++) {
    const p = pts2D[i];
    if (orientation === 'xz') {
      pts3D.push(new THREE.Vector3(p.x, 0, -p.y));
    } else {
      pts3D.push(new THREE.Vector3(p.x, p.y, 0));
    }
  }
  const curve = new THREE.CatmullRomCurve3(pts3D, true, 'centripetal', 0.2);
  const tube = new THREE.TubeGeometry(curve, 128, tubeRadius, 14, true);
  tube.computeVertexNormals();
  return tube;
}

/**
 * Creates a sculpted Steinway-style piano key geometry whose local origin (0, 0, 0)
 * sits squarely at its REAR HINGE so `keyPivot.rotation.x > 0` depresses the front
 * of the key naturally like a real acoustic piano action.
 */
export function createHingedPianoKeyGeo(
  width: number,
  height: number,
  length: number,
  isBlack: boolean
): THREE.BufferGeometry {
  const bevel = isBlack ? 0.0024 : 0.0018;
  const radius = isBlack ? 0.0038 : 0.0032;
  const geo = createRoundedPlateGeo(width, length, height, radius, bevel, 'xz');

  // Shift forward so z = 0 is the back hinge and z = +length is the front key lip
  geo.translate(0, 0, length * 0.5);

  // Subtle tapered black-key top contour (classic Steinway ebony profile)
  if (isBlack) {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (y > 0) {
        const zNorm = THREE.MathUtils.clamp(z / length, 0, 1);
        // Slightly narrow top width & gently slope front edge downward
        pos.setX(i, x * 0.84);
        if (zNorm > 0.78) {
          const frontSlope = (zNorm - 0.78) / 0.22;
          pos.setY(i, y * (1 - frontSlope * 0.28));
        }
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  return geo;
}

/**
 * Generates a linear-space procedural brushed anodized metal roughness map
 * (fine horizontal hairline streaks for satin titanium / champagne-gold hardware).
 */
export function createBrushedMetalRoughnessMap(maxAniso = 16): THREE.CanvasTexture {
  const q = getMRQualityProfile();
  const size = q.brushedPbrSize; // 2048×2048 tiled 4×4 = 8K effective brushed grain on GPU
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#484848'; // base linear roughness ~0.28
    ctx.fillRect(0, 0, size, size);
    let seed = 4127;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let y = 0; y < size; y++) {
      const shade = Math.round(52 + rand() * 38);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, size, 1);
    }
    const streakCount = Math.round(size * 0.72);
    for (let i = 0; i < streakCount; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = (0.12 + rand() * 0.42) * size;
      const shade = Math.round(36 + rand() * 58);
      ctx.fillStyle = `rgba(${shade},${shade},${shade},0.35)`;
      ctx.fillRect(x, y, w, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  applyUltraSharpDataTextureSettings(tex, maxAniso);
  return tex;
}

/**
 * Generates a linear-space subtle micro-sandblasted roughness map for frosted spatial glass
 * and matte ceramic surfaces (1024×1024 tiled 8×8 = 8K effective micro-grain in VR stereo).
 */
export function createMicroFrostedRoughnessMap(maxAniso = 16): THREE.CanvasTexture {
  const q = getMRQualityProfile();
  const size = q.frostedPbrSize; // 1024×1024 on GPU, 256 on software GL
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    let seed = 9311;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < img.data.length; i += 4) {
      // Very fine matte grain centered around roughness ~0.22–0.32
      const v = Math.round(54 + rand() * 24);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  applyUltraSharpDataTextureSettings(tex, maxAniso);
  return tex;
}

/**
 * Creates a soft ambient backlight glow plane (no heavy post-processing needed in WebXR)
 * mounted subtly behind the giant floating/wall gallery music board.
 */
export function createSoftBacklightGlowMaterial(
  colorHex = 0xe2e8f0,
  intensity = 0.22
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        vec2 p = abs(vUv - 0.5) * 2.0;
        // Smooth rounded rectangular halo falloff
        vec2 d = max(p - vec2(0.72, 0.66), 0.0);
        float dist = length(d);
        float glow = smoothstep(0.34, 0.0, dist);
        float alpha = glow * glow * uIntensity;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * PianoVision / Meta Interaction SDK-style Fingertip Proximity Glow Shader.
 * Renders a crisp shrinking light ring + soft radial glow pool directly onto the
 * nearest interactive button or piano key as the user's fingertip approaches contact.
 */
export interface ProximityAuraHandle {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  setProximity: (closeness: number, colorHex?: number) => void;
  dispose: () => void;
}

export function createProximityAura(): ProximityAuraHandle {
  const geo = new THREE.PlaneGeometry(0.088, 0.088);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0x7dd3fc) },
      uCloseness: { value: 0.0 }, // 0 = far (6.5cm), 1 = touching (0cm)
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uCloseness;
      varying vec2 vUv;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        if (r > 1.0) discard;

        // Ring radius shrinks smoothly from 0.82 -> 0.24 as finger approaches surface
        float ringR = mix(0.82, 0.24, uCloseness);
        float ringWidth = mix(0.075, 0.045, uCloseness);
        float ring = exp(-pow((r - ringR) / ringWidth, 2.0));

        // Soft luminous radial pool directly under fingertip
        float core = exp(-r * r * mix(4.0, 9.5, uCloseness)) * 0.58;

        // Bright pinpoint center right as fingertip makes contact
        float contactDot = smoothstep(0.24, 0.0, r) * smoothstep(0.55, 1.0, uCloseness) * 0.7;

        float intensity = (ring * 0.9 + core + contactDot) * smoothstep(0.0, 0.22, uCloseness);
        vec3 col = mix(uColor, vec3(1.0, 0.99, 0.96), clamp(contactDot + ring * 0.35, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(intensity, 0.0, 0.95));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.visible = false;
  mesh.renderOrder = 24;

  return {
    mesh,
    material,
    setProximity: (closeness: number, colorHex?: number) => {
      const c = THREE.MathUtils.clamp(closeness, 0, 1);
      material.uniforms.uCloseness.value = c;
      if (colorHex !== undefined) {
        (material.uniforms.uColor.value as THREE.Color).setHex(colorHex);
      }
      mesh.visible = c > 0.02;
    },
    dispose: () => {
      geo.dispose();
      material.dispose();
    },
  };
}
