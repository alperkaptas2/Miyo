import * as THREE from 'three';

export interface MRQualityProfile {
  isSoftwareGl: boolean;
  maxTextureSize: number;
  maxAnisotropy: number;
  supports4K: boolean;
  supports8K: boolean;
  /** Supersampling scale for 2D UI/button/pad canvases (4x on GPU, 2x on software GL) */
  uiDpr: number;
  /** Panoramic whiteboard header width (8192 = 8K on 8K-capable GPU, 4096 = 4K, 1536 on software GL) */
  headerWidth: number;
  /** Giant whiteboard rhythm & bar notation width (4096 = 4K UHD on GPU, 1280 on software GL) */
  rhythmBoardWidth: number;
  /** Giant whiteboard clef texture height (4096 = 4K vertical on GPU, 1024 on software GL) */
  clefHeight: number;
  /** Miyo 3D speech bubble width (4096 = 4K on GPU, 1536 on software GL) */
  speechBubbleWidth: number;
  /** Conservatory desk & studio floor architectural texture size (4096 = 4K on GPU, 512 on software GL) */
  surfaceMapSize: number;
  /** Brushed metal PBR roughness map size (2048 tiled 4x = 8K effective detail on GPU) */
  brushedPbrSize: number;
  /** Micro-frosted ceramic/glass roughness map size (1024 tiled 8x = 8K effective grain on GPU) */
  frostedPbrSize: number;
  /** Shadow map resolution (4096 = 4K shadows on GPU, 1024 on software GL) */
  shadowMapSize: number;
}

let activeProfile: MRQualityProfile = {
  isSoftwareGl: false,
  maxTextureSize: 4096,
  maxAnisotropy: 8,
  supports4K: true,
  supports8K: false,
  uiDpr: 4,
  headerWidth: 4096,
  rhythmBoardWidth: 4096,
  clefHeight: 4096,
  speechBubbleWidth: 4096,
  surfaceMapSize: 4096,
  brushedPbrSize: 2048,
  frostedPbrSize: 1024,
  shadowMapSize: 4096,
};

/**
 * Configures the global VR/MR texture & rendering quality profile from the active WebGL2 GPU.
 * Meta Quest 3 / 3S (Adreno 740) and modern desktop GPUs expose MAX_TEXTURE_SIZE >= 8192 (up to 16384),
 * unlocking true 4K/8K procedural textures while keeping software WebGL fast and lightweight.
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
    maxAnisotropy: Math.min(16, Math.max(1, maxAnisotropy)),
    supports4K,
    supports8K,
    uiDpr: supports4K ? 4 : 2,
    headerWidth: supports8K ? 8192 : supports4K ? 4096 : 1536,
    rhythmBoardWidth: supports4K ? 4096 : 1280,
    clefHeight: supports4K ? 4096 : 1024,
    speechBubbleWidth: supports4K ? 4096 : 1536,
    surfaceMapSize: supports4K ? 4096 : 512,
    brushedPbrSize: supports4K ? 2048 : 256,
    frostedPbrSize: supports4K ? 1024 : 256,
    shadowMapSize: supports4K ? 4096 : 1024,
  };

  return activeProfile;
}

export function getMRQualityProfile(): MRQualityProfile {
  return activeProfile;
}

/**
 * Applies crisp VR stereo texture filtering (sRGB color space, trilinear mipmaps, max anisotropy).
 */
export function applyUltraSharpColorTextureSettings(
  tex: THREE.Texture,
  maxAnisotropy?: number
): THREE.Texture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(16, maxAnisotropy ?? activeProfile.maxAnisotropy);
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
  tex.anisotropy = Math.min(16, maxAnisotropy ?? activeProfile.maxAnisotropy);
  return tex;
}
