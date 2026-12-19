import * as THREE from 'three';
import { MiyoMood } from '../types/music';
import { isEn } from '../i18n';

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

  constructor(maxAnisotropy = 4) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1536;
    this.canvas.height = 600;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context for MiyoSpeechBubbleTexture');
    }
    this.ctx = ctx;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.anisotropy = Math.min(16, maxAnisotropy);
  }

  public setText(text: string, mood: MiyoMood): void {
    const ctx = this.ctx;
    const w = 768;
    const h = 300;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const borderColor =
      mood === 'happy' ? '#34D399' : mood === 'hint' ? '#FB7185' : '#F59E0B';
    const en = isEn();
    const badgeText =
      mood === 'happy'
        ? en
          ? 'MİYO · GREAT!'
          : 'MİYO · HARİKA'
        : mood === 'hint'
          ? en
            ? 'MİYO · HINT'
            : 'MİYO · İPUCU'
          : en
            ? 'MİYO GUIDE'
            : 'MİYO REHBER';

    // Rounded speech bubble card with pointer tail at bottom-center
    const padX = 28;
    const padY = 18;
    const bw = w - padX * 2;
    const bh = h - 72;
    const r = 34;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 6;

    ctx.beginPath();
    ctx.moveTo(padX + r, padY);
    ctx.lineTo(padX + bw - r, padY);
    ctx.quadraticCurveTo(padX + bw, padY, padX + bw, padY + r);
    ctx.lineTo(padX + bw, padY + bh - r);
    ctx.quadraticCurveTo(padX + bw, padY + bh, padX + bw - r, padY + bh);
    // Tail pointing down toward Miyo
    ctx.lineTo(w * 0.5 + 26, padY + bh);
    ctx.lineTo(w * 0.5, padY + bh + 38);
    ctx.lineTo(w * 0.5 - 26, padY + bh);
    ctx.lineTo(padX + r, padY + bh);
    ctx.quadraticCurveTo(padX, padY + bh, padX, padY + bh - r);
    ctx.lineTo(padX, padY + r);
    ctx.quadraticCurveTo(padX, padY, padX + r, padY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Header label
    ctx.fillStyle = borderColor;
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(badgeText, padX + 32, padY + 24);

    // Word-wrapped Turkish message
    ctx.fillStyle = '#F8F6F1';
    ctx.font = '600 30px system-ui, -apple-system, sans-serif';
    const maxLineW = bw - 64;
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
      ctx.fillText(line, padX + 32, padY + 62 + idx * 38);
    });

    ctx.restore();
    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    this.texture.dispose();
  }
}

/**
 * Helper to create crisp label textures for 3D note discs and spatial easel buttons.
 */
export function createBadgeCanvasTexture(
  label: string,
  bgColor: string,
  textColor: string,
  borderColor: string,
  width = 256,
  height = 112,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const dpr = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(dpr, dpr);
    ctx.fillStyle = bgColor;
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 6;

    const r = Math.min(28, height * 0.35);
    ctx.beginPath();
    ctx.roundRect(6, 6, width - 12, height - 12, r);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = `700 ${Math.round(height * 0.42)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, width * 0.5, height * 0.52);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(16, maxAnisotropy);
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
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const W = 512;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  if (ctx) {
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
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(16, maxAnisotropy);
  return tex;
}

/**
 * Crisp 3D accidental emblem (♯, ♭, ♮) displayed directly beside a 3D staff notehead.
 */
export function createAccidentalCanvasTexture(
  acc: 'sharp' | 'flat' | 'natural',
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(2, 2);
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
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(16, maxAnisotropy);
  return tex;
}

/**
 * Draws a rich conservatory 3D keycap / spatial button face (used for A/B/C/D options,
 * interval/chord/cadence choices, and the 10-exercise 3D VR menu tiles).
 */
export function createChoicePadTexture(
  title: string,
  subtitle: string | undefined,
  badge: string | undefined,
  state: 'idle' | 'active' | 'correct' | 'wrong' | 'locked',
  maxAnisotropy = 4,
  width = 320,
  height = 124
): THREE.CanvasTexture {
  const dpr = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(dpr, dpr);
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    if (state === 'correct') {
      bgGrad.addColorStop(0, 'rgba(6, 95, 70, 0.94)');
      bgGrad.addColorStop(1, 'rgba(4, 65, 50, 0.96)');
    } else if (state === 'wrong') {
      bgGrad.addColorStop(0, 'rgba(136, 19, 55, 0.94)');
      bgGrad.addColorStop(1, 'rgba(92, 13, 40, 0.96)');
    } else if (state === 'active') {
      bgGrad.addColorStop(0, 'rgba(146, 64, 14, 0.94)');
      bgGrad.addColorStop(1, 'rgba(92, 39, 10, 0.96)');
    } else if (state === 'locked') {
      bgGrad.addColorStop(0, 'rgba(15, 23, 42, 0.88)');
      bgGrad.addColorStop(1, 'rgba(9, 14, 28, 0.94)');
    } else {
      bgGrad.addColorStop(0, 'rgba(24, 40, 72, 0.92)');
      bgGrad.addColorStop(1, 'rgba(12, 22, 42, 0.96)');
    }
    const border =
      state === 'correct'
        ? '#34D399'
        : state === 'wrong'
          ? '#FB7185'
          : state === 'active'
            ? '#FBBF24'
            : state === 'locked'
              ? 'rgba(100, 116, 139, 0.35)'
              : 'rgba(148, 197, 255, 0.45)';

    ctx.fillStyle = bgGrad;
    ctx.strokeStyle = border;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(6, 6, width - 12, height - 12, 24);
    ctx.fill();
    ctx.stroke();

    // Frosted-glass upper specular highlight sweep
    const sheenGrad = ctx.createLinearGradient(0, 8, 0, height * 0.48);
    sheenGrad.addColorStop(0, state === 'locked' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.16)');
    sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = sheenGrad;
    ctx.beginPath();
    ctx.roundRect(10, 10, width - 20, height * 0.42, 20);
    ctx.fill();

    let textStartX = 24;
    if (badge) {
      const badgeSize = Math.min(54, height - 38);
      const bx = 22;
      const by = (height - badgeSize) * 0.5;
      ctx.fillStyle =
        state === 'active'
          ? '#F59E0B'
          : state === 'locked'
            ? 'rgba(71, 85, 105, 0.35)'
            : 'rgba(245, 158, 11, 0.2)';
      ctx.strokeStyle =
        state === 'active'
          ? '#FEF3C7'
          : state === 'locked'
            ? 'rgba(100, 116, 139, 0.5)'
            : '#F59E0B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(bx, by, badgeSize, badgeSize, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle =
        state === 'active' ? '#0F172A' : state === 'locked' ? '#94A3B8' : '#FCD34D';
      ctx.font = `800 ${Math.round(badgeSize * 0.52)}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, bx + badgeSize * 0.5, by + badgeSize * 0.54);
      textStartX = bx + badgeSize + 18;
    }

    const availableW = width - textStartX - 18;
    ctx.textAlign = badge ? 'left' : 'center';
    const cx = badge ? textStartX : width * 0.5;

    ctx.fillStyle = state === 'locked' ? '#64748B' : '#F8F6F1';
    const titleSize = title.length > 14 ? 26 : title.length > 10 ? 30 : 35;
    ctx.font = `700 ${titleSize}px system-ui, -apple-system, sans-serif`;
    ctx.textBaseline = 'middle';
    const titleY = subtitle ? height * 0.39 : height * 0.52;
    ctx.fillText(title, cx, titleY, availableW);

    if (subtitle) {
      ctx.fillStyle =
        state === 'active' ? '#FEF3C7' : state === 'locked' ? '#475569' : '#94A3B8';
      ctx.font = '600 20px system-ui, -apple-system, sans-serif';
      ctx.fillText(subtitle, cx, height * 0.72, availableW);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(16, maxAnisotropy);
  return tex;
}

/**
 * Renders the floating 3D header banner mounted atop the staff easel inside VR.
 */
export function createEaselHeaderTexture(
  title: string,
  subtitle: string,
  solvedCount: number,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(2, 2);
    const hdrGrad = ctx.createLinearGradient(0, 0, 768, 128);
    hdrGrad.addColorStop(0, 'rgba(18, 32, 60, 0.94)');
    hdrGrad.addColorStop(1, 'rgba(10, 18, 36, 0.96)');
    ctx.fillStyle = hdrGrad;
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(6, 6, 756, 116, 26);
    ctx.fill();
    ctx.stroke();

    const hdrSheen = ctx.createLinearGradient(0, 8, 0, 56);
    hdrSheen.addColorStop(0, 'rgba(255, 255, 255, 0.13)');
    hdrSheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = hdrSheen;
    ctx.beginPath();
    ctx.roundRect(10, 10, 748, 48, 22);
    ctx.fill();

    ctx.fillStyle = '#FCD34D';
    ctx.font = '700 32px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, 30, 22, 540);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 23px system-ui, -apple-system, sans-serif';
    ctx.fillText(subtitle, 30, 68, 560);

    ctx.fillStyle = '#34D399';
    ctx.font = '700 28px monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`★ ${solvedCount}`, 736, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(16, maxAnisotropy);
  return tex;
}

