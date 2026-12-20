import * as THREE from 'three';
import { MiyoMood } from '../types/music';
import { isEn } from '../i18n';
import {
  applyDynamicColorTextureSettings,
  applyUltraSharpColorTextureSettings,
  getMRQualityProfile,
} from './mrQualityConfig';

/**
 * Draws our cute Scottish Fold Miyo mascot onto a high-DPI transparent 2D canvas
 * so it can stand as a crisp, animated, museum-grade cutout figurine on the 3D table
 * (no ugly primitive 3D cat geometry).
 */
export class MiyoAvatarTexture {
  public readonly canvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;
  private mood: MiyoMood = 'idle';
  private lastDrawTime = -1;
  private blinkPhase = 0;
  private nextBlinkAt = 2.4;

  constructor(maxAnisotropy = 4) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 768;
    this.canvas.height = 900;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context for MiyoAvatarTexture');
    }
    this.ctx = ctx;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.anisotropy = Math.min(16, maxAnisotropy);
    this.draw(0);
  }

  public setMood(mood: MiyoMood): void {
    if (this.mood !== mood) {
      this.mood = mood;
      this.lastDrawTime = -1;
    }
  }

  /**
   * Redraws Miyo at ~24fps to keep animations lively (blinking, breathing, tail swish,
   * swinging treble clef medallion, talking mouth) while keeping WebXR frame budgets light.
   */
  public update(elapsedSec: number): void {
    if (this.lastDrawTime >= 0 && elapsedSec - this.lastDrawTime < 0.042) {
      return;
    }
    this.lastDrawTime = elapsedSec;
    this.draw(elapsedSec);
    this.texture.needsUpdate = true;
  }

  private draw(t: number): void {
    const ctx = this.ctx;
    const w = 512;
    const h = 600;
    ctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Organic blink timing
    if (t >= this.nextBlinkAt) {
      this.blinkPhase = 1;
      this.nextBlinkAt = t + 2.8 + (Math.sin(t * 1.7) * 0.5 + 0.5) * 2.2;
    } else if (this.blinkPhase > 0) {
      this.blinkPhase = Math.max(0, this.blinkPhase - 0.18);
    }

    const breathe = Math.sin(t * 2.6) * 4;
    const happyHop = this.mood === 'happy' ? Math.abs(Math.sin(t * 6.5)) * 18 : 0;
    const headTilt =
      this.mood === 'hint'
        ? -0.16 + Math.sin(t * 2.1) * 0.03
        : this.mood === 'talking'
          ? Math.sin(t * 4.4) * 0.05
          : Math.sin(t * 1.4) * 0.025;
    const tailWag = Math.sin(t * (this.mood === 'happy' ? 5.8 : 2.3)) * 22;
    const clefSwing = Math.sin(t * 3.1) * 0.16;

    ctx.save();
    ctx.translate(w * 0.5, h * 0.9 - happyHop);

    // Soft ambient shadow beneath paws
    ctx.fillStyle = 'rgba(8, 12, 24, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 125, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Swishing Tail (behind body)
    ctx.save();
    ctx.strokeStyle = '#9EA8BC';
    ctx.lineWidth = 30;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(78, -55);
    ctx.bezierCurveTo(155, -70, 178 + tailWag, -155, 138 + tailWag * 1.15, -210);
    ctx.stroke();
    // Tail tip highlight
    ctx.strokeStyle = '#C9D2E3';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(96, -72);
    ctx.bezierCurveTo(150, -90, 168 + tailWag, -155, 138 + tailWag * 1.15, -206);
    ctx.stroke();
    ctx.restore();

    // Body (plush Scottish Fold seated silhouette)
    const bodyGrad = ctx.createLinearGradient(0, -240, 0, 10);
    bodyGrad.addColorStop(0, '#D4DCEB');
    bodyGrad.addColorStop(0.55, '#B4BFCF');
    bodyGrad.addColorStop(1, '#8D99AE');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, -108 + breathe * 0.3, 108, 114, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Warm cream belly patch
    ctx.fillStyle = '#F5F1E8';
    ctx.beginPath();
    ctx.ellipse(0, -86 + breathe * 0.3, 64, 78, 0, 0, Math.PI * 2);
    ctx.fill();

    // Front Paws
    const pawWave = this.mood === 'happy' ? Math.sin(t * 9) * 14 : this.mood === 'talking' ? Math.sin(t * 5.2) * 8 : 0;
    this.drawPaw(ctx, -50, -14 - pawWave * 0.4);
    this.drawPaw(ctx, 50, -14 - pawWave);

    // Velvet Crimson/Navy Collar + Swinging 24k Gold Treble Clef Medallion
    ctx.save();
    ctx.translate(0, -198 + breathe * 0.5);
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -58, 92, 0.32 * Math.PI, 0.68 * Math.PI);
    ctx.stroke();

    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, -58, 92, 0.36 * Math.PI, 0.64 * Math.PI);
    ctx.stroke();

    // Swinging gold medallion
    ctx.save();
    ctx.translate(0, 32);
    ctx.rotate(clefSwing);
    const medGrad = ctx.createRadialGradient(-5, -5, 2, 0, 0, 26);
    medGrad.addColorStop(0, '#FEF08A');
    medGrad.addColorStop(0.55, '#F59E0B');
    medGrad.addColorStop(1, '#B45309');
    ctx.fillStyle = medGrad;
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 22, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Clean vector Treble Clef (Sol Anahtarı) inside 3D medallion
    ctx.save();
    ctx.translate(0, 22);
    ctx.scale(0.32, 0.32);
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
    ctx.restore();
    ctx.restore();
    ctx.restore();

    // Articulated Head
    ctx.save();
    ctx.translate(0, -304 + breathe);
    ctx.rotate(headTilt);

    // Folded Scottish Fold Ears
    const earTwitch = Math.sin(t * 3.8) > 0.92 ? 0.14 : 0;
    this.drawFoldedEar(ctx, -95, -62, -1, earTwitch);
    this.drawFoldedEar(ctx, 95, -62, 1, this.mood === 'hint' ? -0.18 : 0);

    // Round Scottish Fold Head
    const headGrad = ctx.createRadialGradient(-26, -34, 18, 0, 0, 145);
    headGrad.addColorStop(0, '#E9EEF7');
    headGrad.addColorStop(0.62, '#C2CCDC');
    headGrad.addColorStop(1, '#94A3B8');
    ctx.fillStyle = headGrad;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 128, 112, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle tabby forehead stripes
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.38)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (const dx of [-22, 0, 22]) {
      ctx.beginPath();
      ctx.moveTo(dx, -92);
      ctx.lineTo(dx * 0.7, -64);
      ctx.stroke();
    }

    // Soft Cream Muzzle
    ctx.fillStyle = '#FAF7F0';
    ctx.beginPath();
    ctx.ellipse(-20, 32, 30, 22, 0, 0, Math.PI * 2);
    ctx.ellipse(20, 32, 30, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rosy Cheeks
    ctx.fillStyle = 'rgba(251, 113, 133, 0.28)';
    ctx.beginPath();
    ctx.ellipse(-74, 24, 20, 11, 0, 0, Math.PI * 2);
    ctx.ellipse(74, 24, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive Amber Eyes
    const eyesClosed = this.blinkPhase > 0.45;
    if (this.mood === 'happy') {
      this.drawHappyEye(ctx, -48, -6);
      this.drawHappyEye(ctx, 48, -6);
    } else if (eyesClosed) {
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      for (const ex of [-48, 48]) {
        ctx.beginPath();
        ctx.arc(ex, -2, 22, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    } else {
      const lookX = Math.sin(t * 1.1) * 4;
      this.drawAmberEye(ctx, -48, -6, lookX);
      this.drawAmberEye(ctx, 48, -6, lookX);
    }

    // Cute Pink Nose
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.moveTo(-10, 18);
    ctx.lineTo(10, 18);
    ctx.lineTo(0, 30);
    ctx.closePath();
    ctx.fill();

    // Mouth (articulated when talking)
    const mouthOpen = this.mood === 'talking' ? Math.max(0, Math.sin(t * 15) * 10 + 4) : 0;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    if (mouthOpen > 4) {
      ctx.fillStyle = '#BE123C';
      ctx.beginPath();
      ctx.ellipse(0, 42, 13, mouthOpen, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, 30);
      ctx.quadraticCurveTo(-12, 46, -24, 38);
      ctx.moveTo(0, 30);
      ctx.quadraticCurveTo(12, 46, 24, 38);
      ctx.stroke();
    }

    // Whiskers
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      for (const wy of [22, 34, 46]) {
        ctx.beginPath();
        ctx.moveTo(side * 48, wy);
        ctx.lineTo(side * 124, wy + (wy - 34) * 0.45);
        ctx.stroke();
      }
    }

    // Floating musical notes when happy or talking
    if (this.mood === 'happy' || this.mood === 'talking') {
      const noteY = -124 - ((t * 36) % 44);
      const alpha = 1 - (((t * 36) % 44) / 44);
      ctx.fillStyle = `rgba(251, 191, 36, ${alpha.toFixed(2)})`;
      ctx.font = 'bold 34px Georgia, serif';
      ctx.fillText('♪', 96, noteY);
      ctx.fillText('♫', -112, noteY + 18);
    }

    ctx.restore(); // head
    ctx.restore(); // root
  }

  private drawFoldedEar(ctx: CanvasRenderingContext2D, x: number, y: number, dir: -1 | 1, rot: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = '#A7B4C9';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(dir * 38, -46, dir * 18, -56);
    ctx.quadraticCurveTo(dir * -26, -62, dir * -44, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner soft pink shadow
    ctx.fillStyle = 'rgba(244, 114, 182, 0.35)';
    ctx.beginPath();
    ctx.ellipse(dir * -8, -24, 16, 10, dir * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawAmberEye(ctx: CanvasRenderingContext2D, x: number, y: number, lookX: number): void {
    // Big glossy amber iris
    const irisGrad = ctx.createRadialGradient(x, y + 6, 4, x, y, 28);
    irisGrad.addColorStop(0, '#FEF08A');
    irisGrad.addColorStop(0.55, '#F59E0B');
    irisGrad.addColorStop(1, '#92400E');
    ctx.fillStyle = irisGrad;
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pupil
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.ellipse(x + lookX, y, 11, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Twin specular catchlights
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x - 8 + lookX * 0.4, y - 9, 7, 0, Math.PI * 2);
    ctx.arc(x + 8 + lookX * 0.4, y + 8, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawHappyEye(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y + 8, 22, 1.15 * Math.PI, 1.85 * Math.PI);
    ctx.stroke();
  }

  private drawPaw(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.fillStyle = '#ECEFF5';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(x, y, 32, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle toe lines
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 4);
    ctx.lineTo(x - 10, y + 18);
    ctx.moveTo(x + 10, y + 4);
    ctx.lineTo(x + 10, y + 18);
    ctx.stroke();
  }

  public dispose(): void {
    this.texture.dispose();
  }
}

/**
 * Renders a crisp Turkish speech bubble emerging directly above Miyo in 3D space.
 */
export class MiyoSpeechBubbleTexture {
  public readonly canvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly scaleX: number;
  private readonly scaleY: number;

  constructor(maxAnisotropy = 16) {
    const q = getMRQualityProfile();
    const targetW = q.speechBubbleWidth; // 4096 (4K) on GPU, 1536 on software GL
    const targetH = Math.round(targetW * (300 / 768));
    this.canvas = document.createElement('canvas');
    this.canvas.width = targetW;
    this.canvas.height = targetH;
    this.scaleX = targetW / 768;
    this.scaleY = targetH / 300;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context for MiyoSpeechBubbleTexture');
    }
    this.ctx = ctx;
    this.texture = new THREE.CanvasTexture(this.canvas);
    applyDynamicColorTextureSettings(this.texture, maxAnisotropy);
  }

  public setText(text: string, mood: MiyoMood): void {
    const ctx = this.ctx;
    const w = 768;
    const h = 300;
    ctx.setTransform(this.scaleX, 0, 0, this.scaleY, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const accentColor =
      mood === 'happy' ? '#34D399' : mood === 'hint' ? '#FB7185' : '#E2C07D';
    const en = isEn();
    const badgeText =
      mood === 'happy'
        ? en
          ? 'MİYO · EXCELLENT'
          : 'MİYO · HARİKA'
        : mood === 'hint'
          ? en
            ? 'MİYO · HINT'
            : 'MİYO · İPUCU'
          : en
            ? 'MİYO · STUDIO'
            : 'MİYO · REHBER';

    // Sleek VisionOS / PianoVision translucent smoked-glass spatial caption card
    const padX = 28;
    const padY = 18;
    const bw = w - padX * 2;
    const bh = h - 70;
    const r = 36;

    ctx.save();
    const glassGrad = ctx.createLinearGradient(0, padY, 0, padY + bh);
    glassGrad.addColorStop(0, 'rgba(18, 24, 38, 0.88)');
    glassGrad.addColorStop(1, 'rgba(9, 13, 22, 0.92)');
    ctx.fillStyle = glassGrad;

    ctx.beginPath();
    ctx.roundRect(padX, padY, bw, bh, r);
    ctx.fill();

    // Subtle upper frosted-glass light sheen
    const sheen = ctx.createLinearGradient(0, padY, 0, padY + bh * 0.45);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.11)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.roundRect(padX + 2, padY + 2, bw - 4, bh * 0.42, r - 2);
    ctx.fill();

    // Hairline luminous pearlescent rim (1.8px crisp glass bezel)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(padX, padY, bw, bh, r);
    ctx.stroke();

    // Subtle mood accent indicator pill (left of header)
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.roundRect(padX + 32, padY + 28, 10, 10, 5);
    ctx.fill();

    // Minimalist tracked uppercase header label
    ctx.fillStyle = accentColor;
    ctx.font = '700 20px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(badgeText, padX + 52, padY + 23);

    // Crisp pearl-white message typography
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '500 29px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
    const maxLineW = bw - 68;
    const words = text.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxLineW && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);

    const maxLines = lines.slice(0, 4);
    maxLines.forEach((line, idx) => {
      ctx.fillText(line, padX + 34, padY + 62 + idx * 38);
    });

    ctx.restore();
    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    this.texture.dispose();
  }
}

/**
 * Helper to create PianoVision / VisionOS-style monochrome smoked spatial glass
 * keycap and pill textures with ultra-thin specular hairline rims.
 */
export function createBadgeCanvasTexture(
  label: string,
  bgColor: string,
  textColor: string,
  borderColor: string,
  width = 256,
  height = 112,
  maxAnisotropy = 16
): THREE.CanvasTexture {
  const q = getMRQualityProfile();
  const maxAllowedDpr = Math.min(q.uiDpr, Math.floor(q.maxTextureSize / Math.max(width, height)));
  const dpr = Math.max(2, maxAllowedDpr);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const pad = 5;
    const rw = width - pad * 2;
    const rh = height - pad * 2;
    const r = Math.min(26, rh * 0.42);

    // Smoked glass vertical gradient
    const bgGrad = ctx.createLinearGradient(0, pad, 0, pad + rh);
    bgGrad.addColorStop(0, bgColor);
    bgGrad.addColorStop(1, 'rgba(8, 12, 22, 0.92)');
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.roundRect(pad, pad, rw, rh, r);
    ctx.fill();

    // Subtle upper glass specular reflection sweep
    const sheen = ctx.createLinearGradient(0, pad, 0, pad + rh * 0.48);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.roundRect(pad + 1.5, pad + 1.5, rw - 3, rh * 0.44, Math.max(8, r - 2));
    ctx.fill();

    // Razor-thin hairline specular glass rim
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(pad, pad, rw, rh, r);
    ctx.stroke();

    // Clean pearl-white spatial typography
    ctx.fillStyle = textColor;
    ctx.font = `600 ${Math.round(height * 0.37)}px system-ui, -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, width * 0.5, height * 0.52, rw - 18);
  }
  const tex = new THREE.CanvasTexture(canvas);
  applyUltraSharpColorTextureSettings(tex, maxAnisotropy);
  return tex;
}

/**
 * High-DPI (512x1024) pure-vector Treble (Sol) & Bass (Fa) clef textures mapped directly
 * to exact staff-step coordinates so there is ZERO font clipping on Meta Quest / Android:
 *
 * Plane height = 16 diatonic steps centered on Line 3 (step = 4, canvas Y = 512):
 *   stepToY(step) = 512 - (step - 4) * 64
 *   - Line 5 (step 8) = 256px
 *   - Space 4 (step 7) = 320px  <-- Bass Clef upper dot!
 *   - Line 4 (step 6) = 384px   <-- Bass Clef head dot (Fa3)!
 *   - Space 3 (step 5) = 448px  <-- Bass Clef lower dot!
 *   - Line 3 (step 4) = 512px   <-- Staff center
 *   - Line 2 (step 2) = 640px   <-- Treble Clef spiral center (Sol4)!
 *   - Line 1 (step 0) = 768px
 */
export function createClefCanvasTexture(
  clef: 'treble' | 'alto' | 'tenor' | 'bass',
  maxAnisotropy = 16
): THREE.CanvasTexture {
  const q = getMRQualityProfile();
  const targetH = q.clefHeight; // 4096 (4K vertical) on GPU, 1024 on software GL
  const targetW = Math.round(targetH * 0.5);
  const renderScale = targetH / 1024;

  const W = 512;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const inkGrad = ctx.createLinearGradient(0, 80, 0, 940);
    inkGrad.addColorStop(0, '#0F172A');
    inkGrad.addColorStop(0.5, '#1E293B');
    inkGrad.addColorStop(1, '#090F1D');

    ctx.strokeStyle = inkGrad;
    ctx.fillStyle = inkGrad;

    if (clef === 'treble') {
      // Exact calligraphic Sol Anahtarı vector from TrebleClefStaffGlyph (64×128 space):
      // Staff lines in 64×128 space sit 14 units apart (Line 5=34, Line 4=48, Line 3=62, Line 2=76, Line 1=90).
      // Staff lines in 512×1024 texture sit 128px apart (Line 5=256, Line 3=512, Line 2=640, Line 1=768).
      // Exact scale = 128 / 14 = 9.142857 -> maps Line 2 (76) -> y = 640 (Sol4) with ZERO clipping!
      const s = 128 / 14;
      const ox = W * 0.5 - 32.5 * s;
      const oy = 512 - 62 * s;

      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(s, s);

      // Subtle engraved ink depth shadow on the ceramic whiteboard
      ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
      ctx.shadowBlur = 4;

      // Primary continuous calligraphic G-clef spine, upper teardrop & Sol spiral
      ctx.lineWidth = 4.3;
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

      // Calligraphic weight swell on the sweeping outer belly
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(41, 13.5);
      ctx.bezierCurveTo(44, 19.5, 41, 29.5, 32.5, 39.5);
      ctx.bezierCurveTo(22, 52, 13.5, 64, 14, 77.5);
      ctx.bezierCurveTo(14.5, 89.5, 24.5, 95, 35.5, 93.5);
      ctx.stroke();

      // Classic round finial ball at bottom tail
      ctx.beginPath();
      ctx.arc(23.5, 111.5, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    } else if (clef === 'alto' || clef === 'tenor') {
      // Exact calligraphic C-Clef (Do Anahtarı) mapped directly to the 5-line grid:
      //   Alto:  centered on Line 3 (y=80 -> 512px)
      //   Tenor: centered on Line 4 (y=68 -> 384px, shifted up 12 staff units)
      const s = 128 / 12;
      const ox = W * 0.5 - 45 * s;
      const oy = (clef === 'tenor' ? 384 : 512) - 80 * s;

      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(s, s);

      ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
      ctx.shadowBlur = 4;

      // Thick outer pillar & thin inner bar
      ctx.fillRect(26, 56, 5.2, 48);
      ctx.fillRect(33.8, 56, 2.0, 48);

      // Central C4 indent notch
      ctx.beginPath();
      ctx.moveTo(35.8, 78.6);
      ctx.lineTo(42.4, 76.2);
      ctx.lineTo(42.4, 83.8);
      ctx.lineTo(35.8, 81.4);
      ctx.closePath();
      ctx.fill();

      // Upper scroll
      ctx.beginPath();
      ctx.moveTo(39.2, 77.6);
      ctx.bezierCurveTo(42.6, 74.6, 44.2, 69.8, 45.2, 64.2);
      ctx.bezierCurveTo(46.2, 58.6, 51.4, 55.6, 56.6, 56.8);
      ctx.bezierCurveTo(61.8, 58.0, 64.6, 62.8, 63.4, 68.4);
      ctx.bezierCurveTo(62.2, 73.8, 57.6, 77.4, 51.6, 77.2);
      ctx.bezierCurveTo(48.0, 77.1, 45.2, 75.5, 44.6, 73.2);
      ctx.bezierCurveTo(46.8, 74.2, 49.4, 74.5, 51.8, 73.6);
      ctx.bezierCurveTo(55.4, 72.2, 57.4, 68.6, 57.2, 64.6);
      ctx.bezierCurveTo(57.0, 60.8, 54.4, 58.8, 51.2, 59.6);
      ctx.bezierCurveTo(48.2, 60.4, 46.6, 63.8, 46.2, 68.4);
      ctx.bezierCurveTo(45.8, 72.8, 44.0, 76.4, 40.4, 79.4);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.arc(49.4, 65.6, 2.7, 0, Math.PI * 2);
      ctx.fill();

      // Lower scroll
      ctx.beginPath();
      ctx.moveTo(39.2, 82.4);
      ctx.bezierCurveTo(42.6, 85.4, 44.2, 90.2, 45.2, 95.8);
      ctx.bezierCurveTo(46.2, 101.4, 51.4, 104.4, 56.6, 103.2);
      ctx.bezierCurveTo(61.8, 102.0, 64.6, 97.2, 63.4, 91.6);
      ctx.bezierCurveTo(62.2, 86.2, 57.6, 82.6, 51.6, 82.8);
      ctx.bezierCurveTo(48.0, 82.9, 45.2, 84.5, 44.6, 86.8);
      ctx.bezierCurveTo(46.8, 85.8, 49.4, 85.5, 51.8, 86.4);
      ctx.bezierCurveTo(55.4, 87.8, 57.4, 91.4, 57.2, 95.4);
      ctx.bezierCurveTo(57.0, 99.2, 54.4, 101.2, 51.2, 100.4);
      ctx.bezierCurveTo(48.2, 99.6, 46.6, 96.2, 46.2, 91.6);
      ctx.bezierCurveTo(45.8, 87.2, 44.0, 83.6, 40.4, 80.6);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.arc(49.4, 94.4, 2.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    } else {
      // Exact calligraphic Fa Anahtarı (Bass Clef) mapped cleanly to the 5-line grid:
      //   Line 5 (step 8) = 256px
      //   Space 4 (step 7) = 320px <-- Upper dot
      //   Line 4 (step 6) = 384px  <-- Fa3 anchor dot center
      //   Space 3 (step 5) = 448px <-- Lower dot
      //   Line 3 (step 4) = 512px
      //   Line 2 (step 2) = 640px
      //   Line 1 (step 0) = 768px
      // Using MusicalStaff's exact calibrated 12-unit staff coordinate system scaled by 128/12:
      const s = 128 / 12;
      const ox = W * 0.5 - 48.5 * s;
      const oy = 512 - 80 * s; // Line 3 (y=80 in MusicalStaff) -> y=512

      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(s, s);

      ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
      ctx.shadowBlur = 4;

      // 1. Solid anchor comma-dot centered squarely on Line 4 (y = 68 -> 384px = Fa3)
      ctx.beginPath();
      ctx.arc(36.5, 68, 5.1, 0, Math.PI * 2);
      ctx.fill();

      // 2. Smooth calligraphic tapered F-clef arch (thick at right shoulder, graceful taper to Line 1)
      ctx.beginPath();
      // Outer boundary from anchor head up over Line 5, curving around right shoulder to Line 1 tip
      ctx.moveTo(31.8, 67.6);
      ctx.bezierCurveTo(31.2, 57.5, 41.2, 54.0, 50.2, 56.2);
      ctx.bezierCurveTo(60.8, 58.8, 64.2, 71.5, 58.6, 83.4);
      ctx.bezierCurveTo(53.4, 94.2, 42.0, 101.2, 29.2, 104.8);
      // Fine rounded tip
      ctx.quadraticCurveTo(27.8, 105.0, 28.4, 103.5);
      // Inner boundary tapering back up to anchor head
      ctx.bezierCurveTo(39.4, 98.8, 48.6, 91.2, 52.2, 81.4);
      ctx.bezierCurveTo(56.0, 71.2, 53.6, 61.6, 46.8, 59.6);
      ctx.bezierCurveTo(40.6, 57.8, 35.4, 61.2, 35.8, 67.2);
      ctx.closePath();
      ctx.fill();

      // 3. Twin reference dots strictly straddling Line 4: Space 4 (y=62 -> 320px) & Space 3 (y=74 -> 448px)
      ctx.beginPath();
      ctx.arc(67.2, 62, 2.75, 0, Math.PI * 2);
      ctx.arc(67.2, 74, 2.75, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  applyUltraSharpColorTextureSettings(tex, maxAnisotropy);
  return tex;
}

/**
 * Crisp 4K-scaled 3D accidental emblem (♯, ♭, ♮) displayed directly beside a 3D staff notehead.
 */
export function createAccidentalCanvasTexture(
  acc: 'sharp' | 'flat' | 'natural',
  maxAnisotropy = 16
): THREE.CanvasTexture {
  const q = getMRQualityProfile();
  const scale = q.supports4K ? 4 : 2; // 512×640 on GPU, 256×320 on software GL
  const canvas = document.createElement('canvas');
  canvas.width = 128 * scale;
  canvas.height = 160 * scale;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(scale, scale);
    ctx.clearRect(0, 0, 128, 160);
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = 'rgba(247, 245, 239, 0.9)';
    ctx.lineWidth = 4;
    ctx.font = '700 108px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const symbol = acc === 'sharp' ? '♯' : acc === 'flat' ? '♭' : '♮';
    ctx.strokeText(symbol, 64, 84);
    ctx.fillText(symbol, 64, 84);
  }
  const tex = new THREE.CanvasTexture(canvas);
  applyUltraSharpColorTextureSettings(tex, maxAnisotropy);
  return tex;
}

/**
 * Draws a sleek PianoVision / VisionOS frosted obsidian spatial glass keycap face
 * (used for A/B/C/D options, interval/chord/cadence pads, and 3D level selector tiles).
 */
export function createChoicePadTexture(
  title: string,
  subtitle: string | undefined,
  badge: string | undefined,
  state: 'idle' | 'active' | 'correct' | 'wrong' | 'locked',
  maxAnisotropy = 16,
  width = 320,
  height = 124
): THREE.CanvasTexture {
  const q = getMRQualityProfile();
  const dpr = q.uiDpr; // 4x on GPU (1280×496), 2x on software GL
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (state === 'correct') {
      bgGrad.addColorStop(0, 'rgba(6, 78, 59, 0.90)');
      bgGrad.addColorStop(1, 'rgba(4, 47, 46, 0.94)');
    } else if (state === 'wrong') {
      bgGrad.addColorStop(0, 'rgba(115, 22, 48, 0.90)');
      bgGrad.addColorStop(1, 'rgba(68, 12, 30, 0.94)');
    } else if (state === 'active') {
      bgGrad.addColorStop(0, 'rgba(38, 46, 66, 0.92)');
      bgGrad.addColorStop(1, 'rgba(18, 24, 38, 0.96)');
    } else if (state === 'locked') {
      bgGrad.addColorStop(0, 'rgba(13, 18, 28, 0.80)');
      bgGrad.addColorStop(1, 'rgba(8, 11, 18, 0.88)');
    } else {
      bgGrad.addColorStop(0, 'rgba(20, 26, 40, 0.88)');
      bgGrad.addColorStop(1, 'rgba(10, 14, 24, 0.94)');
    }

    const border =
      state === 'correct'
        ? 'rgba(52, 211, 153, 0.85)'
        : state === 'wrong'
          ? 'rgba(251, 113, 133, 0.85)'
          : state === 'active'
            ? 'rgba(232, 198, 128, 0.82)'
            : state === 'locked'
              ? 'rgba(148, 163, 184, 0.16)'
              : 'rgba(255, 255, 255, 0.22)';

    const pad = 5;
    const rw = width - pad * 2;
    const rh = height - pad * 2;

    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.roundRect(pad, pad, rw, rh, 22);
    ctx.fill();

    // Subtle upper frosted-glass specular sweep
    const sheenGrad = ctx.createLinearGradient(0, pad, 0, height * 0.46);
    sheenGrad.addColorStop(0, state === 'locked' ? 'rgba(255, 255, 255, 0.03)' : 'rgba(255, 255, 255, 0.13)');
    sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = sheenGrad;
    ctx.beginPath();
    ctx.roundRect(pad + 2, pad + 2, rw - 4, rh * 0.42, 19);
    ctx.fill();

    // Hairline glass edge rim
    ctx.strokeStyle = border;
    ctx.lineWidth = state === 'idle' || state === 'locked' ? 2.2 : 3.2;
    ctx.beginPath();
    ctx.roundRect(pad, pad, rw, rh, 22);
    ctx.stroke();

    let textStartX = 24;
    if (badge) {
      const badgeSize = Math.min(50, height - 40);
      const bx = 20;
      const by = (height - badgeSize) * 0.5;
      ctx.fillStyle =
        state === 'active'
          ? 'rgba(232, 198, 128, 0.92)'
          : state === 'correct'
            ? 'rgba(52, 211, 153, 0.24)'
            : state === 'wrong'
              ? 'rgba(251, 113, 133, 0.24)'
              : state === 'locked'
                ? 'rgba(51, 65, 85, 0.25)'
                : 'rgba(255, 255, 255, 0.09)';
      ctx.strokeStyle =
        state === 'active'
          ? 'rgba(254, 243, 199, 0.9)'
          : state === 'correct'
            ? 'rgba(52, 211, 153, 0.7)'
            : state === 'wrong'
              ? 'rgba(251, 113, 133, 0.7)'
              : state === 'locked'
                ? 'rgba(100, 116, 139, 0.3)'
                : 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(bx, by, badgeSize, badgeSize, 13);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle =
        state === 'active'
          ? '#0B1120'
          : state === 'locked'
            ? '#64748B'
            : '#F1F5F9';
      ctx.font = `700 ${Math.round(badgeSize * 0.50)}px system-ui, -apple-system, BlinkMacSystemFont, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, bx + badgeSize * 0.5, by + badgeSize * 0.53);
      textStartX = bx + badgeSize + 16;
    }

    const availableW = width - textStartX - 18;
    ctx.textAlign = badge ? 'left' : 'center';
    const cx = badge ? textStartX : width * 0.5;

    ctx.fillStyle = state === 'locked' ? '#64748B' : '#F8FAFC';
    const titleSize = title.length > 14 ? 25 : title.length > 10 ? 29 : 33;
    ctx.font = `600 ${titleSize}px system-ui, -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.textBaseline = 'middle';
    const titleY = subtitle ? height * 0.39 : height * 0.52;
    ctx.fillText(title, cx, titleY, availableW);

    if (subtitle) {
      ctx.fillStyle =
        state === 'active'
          ? '#E2C07D'
          : state === 'correct'
            ? '#A7F3D0'
            : state === 'wrong'
              ? '#FECDD3'
              : state === 'locked'
                ? '#475569'
                : '#94A3B8';
      ctx.font = '500 19px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(subtitle, cx, height * 0.72, availableW);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  applyUltraSharpColorTextureSettings(tex, maxAnisotropy);
  return tex;
}

/**
 * Renders the sleek minimalist floating smoked-glass capsule crowning the giant whiteboard
 * at true 8K (8192×1192) on 8K-capable GPUs or 4K (4096×596) for razor-sharp distance legibility.
 */
export function createEaselHeaderTexture(
  title: string,
  subtitle: string,
  solvedCount: number,
  maxAnisotropy = 16
): THREE.CanvasTexture {
  const q = getMRQualityProfile();
  const targetW = q.headerWidth; // 8192 (8K) on 8K GPU, 4096 (4K) on 4K GPU, 1536 on software GL
  const targetH = Math.round(targetW * (112 / 768));
  const scaleX = targetW / 768;
  const scaleY = targetH / 112;

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    ctx.clearRect(0, 0, 768, 112);

    const hdrGrad = ctx.createLinearGradient(0, 4, 0, 108);
    hdrGrad.addColorStop(0, 'rgba(18, 24, 38, 0.88)');
    hdrGrad.addColorStop(1, 'rgba(9, 13, 22, 0.93)');
    ctx.fillStyle = hdrGrad;
    ctx.beginPath();
    ctx.roundRect(6, 6, 756, 100, 32);
    ctx.fill();

    // Subtle upper specular glass shimmer
    const hdrSheen = ctx.createLinearGradient(0, 8, 0, 52);
    hdrSheen.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
    hdrSheen.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = hdrSheen;
    ctx.beginPath();
    ctx.roundRect(9, 9, 750, 44, 28);
    ctx.fill();

    // Hairline pearlescent glass rim
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(6, 6, 756, 100, 32);
    ctx.stroke();

    // Minimalist champagne accent bar on left
    ctx.fillStyle = '#E2C07D';
    ctx.beginPath();
    ctx.roundRect(26, 28, 5, 56, 3);
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 30px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, 44, 21, 540);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 21px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(subtitle, 44, 62, 550);

    // Clean score pill on the right
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(634, 26, 108, 60, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#E2C07D';
    ctx.font = '700 26px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`★ ${solvedCount}`, 688, 57);
  }
  const tex = new THREE.CanvasTexture(canvas);
  applyUltraSharpColorTextureSettings(tex, maxAnisotropy);
  return tex;
}

