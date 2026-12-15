import * as THREE from 'three';
import { MiyoMood } from '../types/music';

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
    this.canvas.width = 512;
    this.canvas.height = 600;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context for MiyoAvatarTexture');
    }
    this.ctx = ctx;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = Math.min(8, maxAnisotropy);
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
    const w = this.canvas.width;
    const h = this.canvas.height;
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

    ctx.fillStyle = '#1E1B4B';
    ctx.font = 'bold 31px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('𝄞', 0, 24);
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
    this.canvas.width = 768;
    this.canvas.height = 300;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context for MiyoSpeechBubbleTexture');
    }
    this.ctx = ctx;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = Math.min(8, maxAnisotropy);
  }

  public setText(text: string, mood: MiyoMood): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    const borderColor =
      mood === 'happy' ? '#34D399' : mood === 'hint' ? '#FB7185' : '#F59E0B';
    const badgeText =
      mood === 'happy' ? 'MİYO · HARİKA' : mood === 'hint' ? 'MİYO · İPUCU' : 'MİYO REHBER';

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
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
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
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Crisp Treble (Sol) or vector-drawn Bass (Fa) clef texture for the 3D Staff Easel.
 * Bass clef is drawn with pure vector curves so it never depends on Unicode music font glyphs.
 */
export function createClefCanvasTexture(
  clef: 'treble' | 'bass',
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 192, 384);
    if (clef === 'treble') {
      ctx.fillStyle = '#FCD34D';
      ctx.font = 'bold 256px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('𝄞', 96, 198);
    } else {
      // Mathematical vector Bass Clef (Fa Anahtarı) centered around the F-line
      ctx.save();
      ctx.translate(22, 92);
      ctx.scale(2.2, 2.2);

      // Anchor dot on Line 4 (Fa3)
      ctx.fillStyle = '#FCD34D';
      ctx.beginPath();
      ctx.arc(22, 28, 7.2, 0, Math.PI * 2);
      ctx.fill();

      // Sweeping golden C-hook curve
      ctx.strokeStyle = '#FCD34D';
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(22, 28);
      ctx.bezierCurveTo(18, 12, 38, 6, 48, 18);
      ctx.bezierCurveTo(59, 32, 50, 56, 20, 74);
      ctx.stroke();

      // Twin dots framing Line 4
      ctx.fillStyle = '#FCD34D';
      ctx.beginPath();
      ctx.arc(63, 21, 4.4, 0, Math.PI * 2);
      ctx.arc(63, 36, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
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
  canvas.width = 128;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 160);
    ctx.fillStyle = '#FEF08A';
    ctx.font = '700 108px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const symbol = acc === 'sharp' ? '♯' : acc === 'flat' ? '♭' : '♮';
    ctx.fillText(symbol, 64, 84);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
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
  state: 'idle' | 'active' | 'correct' | 'wrong',
  maxAnisotropy = 4,
  width = 320,
  height = 124
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const bg =
      state === 'correct'
        ? '#065F46'
        : state === 'wrong'
          ? '#881337'
          : state === 'active'
            ? '#78350F'
            : '#132038';
    const border =
      state === 'correct'
        ? '#34D399'
        : state === 'wrong'
          ? '#FB7185'
          : state === 'active'
            ? '#FBBF24'
            : '#3B5278';

    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(6, 6, width - 12, height - 12, 24);
    ctx.fill();
    ctx.stroke();

    let textStartX = 24;
    if (badge) {
      const badgeSize = Math.min(54, height - 38);
      const bx = 22;
      const by = (height - badgeSize) * 0.5;
      ctx.fillStyle = state === 'active' ? '#F59E0B' : 'rgba(245, 158, 11, 0.2)';
      ctx.strokeStyle = state === 'active' ? '#FEF3C7' : '#F59E0B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(bx, by, badgeSize, badgeSize, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = state === 'active' ? '#0F172A' : '#FCD34D';
      ctx.font = `800 ${Math.round(badgeSize * 0.52)}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, bx + badgeSize * 0.5, by + badgeSize * 0.54);
      textStartX = bx + badgeSize + 18;
    }

    const availableW = width - textStartX - 18;
    ctx.textAlign = badge ? 'left' : 'center';
    const cx = badge ? textStartX : width * 0.5;

    ctx.fillStyle = '#F8F6F1';
    const titleSize = title.length > 14 ? 26 : title.length > 10 ? 30 : 35;
    ctx.font = `700 ${titleSize}px system-ui, -apple-system, sans-serif`;
    ctx.textBaseline = 'middle';
    const titleY = subtitle ? height * 0.39 : height * 0.52;
    ctx.fillText(title, cx, titleY, availableW);

    if (subtitle) {
      ctx.fillStyle = state === 'active' ? '#FEF3C7' : '#94A3B8';
      ctx.font = '600 20px system-ui, -apple-system, sans-serif';
      ctx.fillText(subtitle, cx, height * 0.72, availableW);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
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
  canvas.width = 768;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(13, 22, 40, 0.94)';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(6, 6, 756, 116, 26);
    ctx.fill();
    ctx.stroke();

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
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

