import * as THREE from 'three';

export interface MRQualityProfile {
  isSoftwareGl: boolean;
  maxTextureSize: number;
  maxAnisotropy: number;
  supports4K: boolean;
  supports8K: boolean;
  /** Supersampling scale for 2D UI/button/pad canvases (2.5x on GPU, 2x on software GL) */
  uiDpr: number;
  /** Panoramic whiteboard header width (2048 on GPU, 1024 on software GL) */
  headerWidth: number;
  /** Giant whiteboard rhythm & bar notation width (2048 on GPU, 1024 on software GL) */
  rhythmBoardWidth: number;
  /** Giant whiteboard clef texture height (1024 on GPU, 512 on software GL) */
  clefHeight: number;
  /** Miyo 3D speech bubble width (1536 on GPU, 1024 on software GL) */
  speechBubbleWidth: number;
  /** Conservatory desk & studio floor architectural texture size (1024 on GPU, 512 on software GL) */
  surfaceMapSize: number;
  /** Brushed metal PBR roughness map size (512 tiled 4x = 2K effective grain on GPU) */
  brushedPbrSize: number;
  /** Micro-frosted ceramic/glass roughness map size (512 tiled 8x = 4K effective grain on GPU) */
  frostedPbrSize: number;
  /** Shadow map resolution (1024 on GPU for locked 72-90 FPS stereo VR) */
  shadowMapSize: number;
}

let activeProfile: MRQualityProfile = {
  isSoftwareGl: false,
  maxTextureSize: 4096,
  maxAnisotropy: 8,
  supports4K: true,
  supports8K: false,
  uiDpr: 2.5,
  headerWidth: 2048,
  rhythmBoardWidth: 2048,
  clefHeight: 1024,
  speechBubbleWidth: 1536,
  surfaceMapSize: 1024,
  brushedPbrSize: 512,
  frostedPbrSize: 512,
  shadowMapSize: 1024,
};

/**
 * Configures the global VR/MR texture & rendering quality profile from the active WebGL2 GPU.
 * Uses Quest 3 / 3S Nyquist-matched high-DPI resolutions so text and notation remain razor-sharp
 * inside the stereo optics while keeping total texture VRAM lightweight (~55 MB) for locked 72–90 FPS.
 */
export function configureMRQuality(params: {
  isSoftwareGl: boolean;
  maxTextureSize: number;
  maxAnisotropy: number;
}): MRQualityProfile {
  const { isSoftwareGl, maxTextureSize, maxAnisotropy } = params;
  const supports4K = !isSoftwareGl && maxTextureSize >= 4096;
  const supports8K = !isSoftwareGl && maxTextureSize >= 8192;

  activeProfile = {
    isSoftwareGl,
    maxTextureSize,
    maxAnisotropy: Math.min(8, Math.max(1, maxAnisotropy)),
    supports4K,
    supports8K,
    uiDpr: supports4K ? 2.5 : 2,
    headerWidth: supports4K ? 2048 : 1024,
    rhythmBoardWidth: supports4K ? 2048 : 1024,
    clefHeight: supports4K ? 1024 : 512,
    speechBubbleWidth: supports4K ? 1536 : 1024,
    surfaceMapSize: supports4K ? 1024 : 512,
    brushedPbrSize: supports4K ? 512 : 256,
    frostedPbrSize: supports4K ? 512 : 256,
    shadowMapSize: 1024,
  };

  return activeProfile;
}

export function getMRQualityProfile(): MRQualityProfile {
  return activeProfile;
}

/**
 * Applies crisp VR stereo texture filtering (sRGB color space, trilinear mipmaps, 8x max anisotropy)
 * for static or rarely-updated textures.
 */
export function applyUltraSharpColorTextureSettings(
  tex: THREE.Texture,
  maxAnisotropy?: number
): THREE.Texture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, maxAnisotropy ?? activeProfile.maxAnisotropy);
  return tex;
}

/**
 * Applies fast, zero-stall texture filtering for frequently updated 2D canvases
 * (live rhythm playhead, speech bubble, drum count-in pad) by skipping costly per-update mipmap rebuilds.
 */
export function applyDynamicColorTextureSettings(
  tex: THREE.Texture,
  maxAnisotropy?: number
): THREE.Texture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(4, maxAnisotropy ?? activeProfile.maxAnisotropy);
  return tex;
}

/**
 * Applies crisp linear-space PBR data texture filtering (roughness/normal/metalness maps).
 */
export function applyUltraSharpDataTextureSettings(
  tex: THREE.Texture,
  maxAnisotropy?: number
): THREE.Texture {
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, maxAnisotropy ?? activeProfile.maxAnisotropy);
  return tex;
}
