import * as THREE from 'three';
import {
  RhythmNoteValue,
  RhythmPatternData,
  TimeSignatureQuestionData,
} from '../types/music';
import { isEn } from '../i18n';

function isHollow(val: RhythmNoteValue): boolean {
  return val === 'whole' || val === 'half' || val === 'dotted_half';
}

function isDotted(val: RhythmNoteValue): boolean {
  return val === 'dotted_half' || val === 'dotted_quarter' || val === 'dotted_eighth';
}

function beamCountFor(val: RhythmNoteValue): 0 | 1 | 2 {
  if (val === 'sixteenth') return 2;
  if (val === 'eighth' || val === 'dotted_eighth') return 1;
  return 0;
}

/**
 * MRHologramRhythmPanel
 * Renders razor-sharp holographic conservatory rhythm & time-signature notation
 * directly onto the 3D VR easel board during Level 02 (Ritim & Ölçü):
 *  - Whole, half, quarter, beamed 8th/16th notes, dotted notes, and bracketed triplets
 *  - Live glowing playhead scanline & notehead illumination synced with audio playback
 *  - Post-answer glowing emerald beat breakdown & revealed time signature
 */
export class MRHologramRhythmPanel {
  public readonly mesh: THREE.Mesh;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly geo: THREE.PlaneGeometry;

  private activeMeasure: TimeSignatureQuestionData | null = null;
  private activeRhythm: RhythmPatternData | null = null;
  private activeNoteIndex = -1;
  private revealed = false;

  constructor(maxAnisotropy = 4) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1280;
    this.canvas.height = 560;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context for MRHologramRhythmPanel');
    }
    this.ctx = ctx;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.anisotropy = Math.min(16, maxAnisotropy);

    this.geo = new THREE.PlaneGeometry(0.486, 0.224);
    this.mat = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      depthWrite: false,
    });

    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.position.set(0, 0.0, 0.012);
    this.mesh.visible = false;
    this.mesh.renderOrder = 4;
  }

  public showTimeSignature(data: TimeSignatureQuestionData, revealed = false): void {
    this.activeMeasure = data;
    this.activeRhythm = null;
    this.activeNoteIndex = -1;
    this.revealed = revealed;
    this.mesh.visible = true;
    this.redraw();
  }

  public showRhythmPattern(pattern: RhythmPatternData, revealed = false): void {
    this.activeMeasure = null;
    this.activeRhythm = pattern;
    this.activeNoteIndex = -1;
    this.revealed = revealed;
    this.mesh.visible = true;
    this.redraw();
  }

  public setActiveNoteIndex(idx: number): void {
    if (this.activeNoteIndex === idx) return;
    this.activeNoteIndex = idx;
    if (this.mesh.visible) this.redraw();
  }

  public setRevealed(revealed: boolean): void {
    if (this.revealed === revealed) return;
    this.revealed = revealed;
    if (this.mesh.visible) this.redraw();
  }

  public refreshLanguage(): void {
    if (this.mesh.visible) this.redraw();
  }

  public hide(): void {
    this.mesh.visible = false;
    this.activeMeasure = null;
    this.activeRhythm = null;
    this.activeNoteIndex = -1;
  }

  private redraw(): void {
    const ctx = this.ctx;
    const W = 1280;
    const H = 560;
    ctx.clearRect(0, 0, W, H);

    // Translucent holographic midnight-sapphire glass backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, 'rgba(12, 24, 48, 0.94)');
    bgGrad.addColorStop(0.5, 'rgba(15, 29, 56, 0.92)');
    bgGrad.addColorStop(1, 'rgba(10, 20, 42, 0.95)');
    ctx.fillStyle = bgGrad;
    ctx.strokeStyle = this.revealed ? 'rgba(52, 211, 153, 0.72)' : 'rgba(56, 189, 248, 0.52)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(10, 10, W - 20, H - 20, 28);
    ctx.fill();
    ctx.stroke();

    // Subtle holographic scanline sheen
    ctx.fillStyle = 'rgba(56, 189, 248, 0.045)';
    for (let sy = 28; sy < H - 28; sy += 16) {
      ctx.fillRect(16, sy, W - 32, 2);
    }

    if (this.activeMeasure) {
      this.drawTimeSignatureMeasure(ctx, W, H, this.activeMeasure);
    } else if (this.activeRhythm) {
      this.drawRhythmPatternBoard(ctx, W, H, this.activeRhythm);
    }

    this.texture.needsUpdate = true;
  }

  private drawTimeSignatureMeasure(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    data: TimeSignatureQuestionData
  ): void {
    const staffY = 335;
    const leftX = 76;
    const rightX = W - 72;

    // Header badge inside hologram
    ctx.fillStyle = '#38BDF8';
    ctx.font = '700 28px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      isEn()
        ? `HOLOGRAPHIC METER ANALYSIS · ${data.difficultyLabel.toUpperCase()}`
        : `HOLOGRAFİK ÖLÇÜ ANALİZİ · ${data.difficultyLabel.toUpperCase()}`,
      48,
      34
    );

    if (this.revealed) {
      ctx.fillStyle = '#34D399';
      ctx.textAlign = 'right';
      ctx.fillText(`✓ ${data.timeSignature} (${data.mathProof})`, W - 48, 34);
    }

    // Five-line conservatory musical staff
    const lineSpacing = 26;
    const midLineY = staffY; // Line 3 (middle line)
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.42)';
    ctx.lineWidth = 2.6;
    for (let i = -2; i <= 2; i++) {
      const ly = midLineY + i * lineSpacing;
      ctx.beginPath();
      ctx.moveTo(leftX, ly);
      ctx.lineTo(rightX, ly);
      ctx.stroke();
    }
    // Left single barline spanning all 5 staff lines
    ctx.fillStyle = '#FCD34D';
    ctx.fillRect(leftX, midLineY - 2 * lineSpacing, 4, 4 * lineSpacing);

    // Left neutral percussion clef (twin vertical bars centered on 5-line staff)
    ctx.fillStyle = '#FCD34D';
    ctx.fillRect(leftX + 18, staffY - 28, 11, 56);
    ctx.fillRect(leftX + 36, staffY - 28, 11, 56);

    // Mystery "?" or Revealed Time Signature Box
    const tsX = leftX + 122;
    ctx.save();
    ctx.fillStyle = this.revealed ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.16)';
    ctx.strokeStyle = this.revealed ? '#34D399' : '#FBBF24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(tsX - 42, staffY - 72, 84, 144, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = this.revealed ? '#6EE7B7' : '#FEF08A';
    ctx.font = '800 58px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (this.revealed) {
      const [num, den] = data.timeSignature.split('/');
      ctx.fillText(num, tsX, staffY - 30);
      ctx.fillText(den, tsX, staffY + 32);
    } else {
      ctx.fillText('?', tsX, staffY - 28);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '700 48px Georgia, serif';
      ctx.fillText('4', tsX, staffY + 32);
    }
    ctx.restore();

    // Closing conservatory double barline spanning all 5 staff lines
    ctx.fillStyle = '#FCD34D';
    ctx.fillRect(rightX - 24, midLineY - 2 * lineSpacing, 5, 4 * lineSpacing);
    ctx.fillRect(rightX - 12, midLineY - 2 * lineSpacing, 12, 4 * lineSpacing);

    // Layout groups proportionally across measure width
    const notesStartX = leftX + 225;
    const notesSpan = rightX - 65 - notesStartX;
    const totalBeats = data.beatsPerMeasure;

    let beatCursor = 0;
    let flatIdx = 0;

    for (const group of data.groups) {
      const groupStartBeat = beatCursor;
      const itemXs: number[] = [];
      const itemIndices: number[] = [];
      let subBeat = groupStartBeat;

      for (const item of group.items) {
        const ratio = (subBeat + item.beats * 0.42) / totalBeats;
        itemXs.push(notesStartX + ratio * notesSpan);
        itemIndices.push(flatIdx);
        subBeat += item.beats;
        flatIdx += 1;
      }

      const stemTopY = staffY - 122;
      const beamable =
        group.items.length > 1 &&
        group.items.every((it) => it.value !== 'quarter_rest' && beamCountFor(it.value) > 0);
      const groupActive = itemIndices.includes(this.activeNoteIndex);

      // Draw each notehead, stem, rest, and augmentation dot
      group.items.forEach((item, idx) => {
        const x = itemXs[idx];
        const isCurrent = itemIndices[idx] === this.activeNoteIndex;
        const noteColor = isCurrent ? '#34D399' : '#F8F6F1';

        if (item.value === 'quarter_rest') {
          ctx.save();
          ctx.strokeStyle = '#94A3B8';
          ctx.lineWidth = 5.5;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(x - 10, staffY - 46);
          ctx.lineTo(x + 10, staffY - 20);
          ctx.lineTo(x - 10, staffY + 2);
          ctx.lineTo(x + 12, staffY + 28);
          ctx.quadraticCurveTo(x - 10, staffY + 34, x - 4, staffY + 52);
          ctx.stroke();
          ctx.restore();
          return;
        }

        const hollow = isHollow(item.value);
        const dotted = isDotted(item.value);

        // Vertical holographic playhead beam behind active note
        if (isCurrent) {
          const glowGrad = ctx.createLinearGradient(x, staffY - 175, x, staffY + 85);
          glowGrad.addColorStop(0, 'rgba(52, 211, 153, 0)');
          glowGrad.addColorStop(0.5, 'rgba(52, 211, 153, 0.34)');
          glowGrad.addColorStop(1, 'rgba(52, 211, 153, 0)');
          ctx.fillStyle = glowGrad;
          ctx.fillRect(x - 26, staffY - 175, 52, 260);
        }

        // Notehead
        ctx.save();
        ctx.translate(x, staffY);
        ctx.rotate(-0.28);
        ctx.beginPath();
        ctx.ellipse(0, 0, hollow ? 20 : 18, 13.5, 0, 0, Math.PI * 2);
        if (hollow) {
          ctx.fillStyle = 'rgba(15, 29, 56, 0.95)';
          ctx.fill();
          ctx.strokeStyle = noteColor;
          ctx.lineWidth = 5.5;
          ctx.stroke();
        } else {
          ctx.fillStyle = noteColor;
          ctx.fill();
        }
        ctx.restore();

        // Augmentation dot
        if (dotted) {
          ctx.fillStyle = isCurrent ? '#34D399' : '#FBBF24';
          ctx.beginPath();
          ctx.arc(x + 31, staffY - 12, 6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Stem (all notes except whole)
        if (item.value !== 'whole') {
          const stemX = x + 16;
          ctx.strokeStyle = noteColor;
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(stemX, staffY - 4);
          ctx.lineTo(stemX, stemTopY);
          ctx.stroke();

          // Standalone flags when not beamed
          const flags = !beamable ? beamCountFor(item.value) : 0;
          for (let f = 0; f < flags; f++) {
            const fy = stemTopY + f * 22;
            ctx.beginPath();
            ctx.moveTo(stemX, fy);
            ctx.bezierCurveTo(stemX + 32, fy + 10, stemX + 36, fy + 38, stemX + 12, fy + 56);
            ctx.stroke();
          }
        }
      });

      // Beaming across group (8th primary beam + 16th secondary beam/beamlet)
      if (beamable) {
        const firstStemX = itemXs[0] + 16;
        const lastStemX = itemXs[itemXs.length - 1] + 16;
        ctx.fillStyle = groupActive ? '#34D399' : '#F8F6F1';
        ctx.fillRect(firstStemX - 2, stemTopY, lastStemX - firstStemX + 4, 12);

        // Secondary 16th beams
        for (let i = 0; i < group.items.length; i++) {
          if (beamCountFor(group.items[i].value) < 2) continue;
          const sx = itemXs[i] + 16;
          const nextIs16 = i + 1 < group.items.length && beamCountFor(group.items[i + 1].value) >= 2;
          const prevIs16 = i - 1 >= 0 && beamCountFor(group.items[i - 1].value) >= 2;
          if (nextIs16) {
            const nx = itemXs[i + 1] + 16;
            ctx.fillRect(sx - 2, stemTopY + 20, nx - sx + 4, 10);
          } else if (!prevIs16) {
            const dir = i === group.items.length - 1 ? -1 : 1;
            const bx = dir > 0 ? sx - 2 : sx - 28;
            ctx.fillRect(bx, stemTopY + 20, 30, 10);
          }
        }
      }

      // Conservatory Triplet Bracket "[ 3 ]" above group
      if (group.triplet && itemXs.length >= 2) {
        const bx1 = itemXs[0] - 8;
        const bx2 = itemXs[itemXs.length - 1] + 24;
        const midX = (bx1 + bx2) * 0.5;
        const by = stemTopY - 34;

        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(bx1, by + 16);
        ctx.lineTo(bx1, by);
        ctx.lineTo(midX - 22, by);
        ctx.moveTo(midX + 22, by);
        ctx.lineTo(bx2, by);
        ctx.lineTo(bx2, by + 16);
        ctx.stroke();

        ctx.fillStyle = '#7DD3FC';
        ctx.font = '800 32px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('3', midX, by + 1);
      }

      // Post-answer beat value breakdown pill beneath each group
      if (this.revealed) {
        const midX = (itemXs[0] + itemXs[itemXs.length - 1]) * 0.5;
        ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.7)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(midX - 52, staffY + 62, 104, 42, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#6EE7B7';
        ctx.font = '700 24px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(group.breakdownLabel, midX, staffY + 84);
      }

      beatCursor += group.totalBeats;
    }

    // Bottom hint line
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(
      this.revealed
        ? data.formulaText
        : isEn()
          ? 'Add up the beats in the bar and tap 2/4 · 3/4 · 4/4 on the 3D pads in front'
          : 'Ölçüdeki vuruşları topla ve öndeki 3B 2/4 · 3/4 · 4/4 tuşlarından birine dokun',
      W * 0.5,
      H - 28
    );
  }

  private drawRhythmPatternBoard(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    pattern: RhythmPatternData
  ): void {
    // Post-answer engraved 5-line musical staff reveal (matching the 2D app!)
    if (this.revealed && pattern.notationGroups && pattern.notationGroups.length > 0) {
      const clampedBeats: 2 | 3 | 4 =
        pattern.beatsPerMeasure === 2 ? 2 : pattern.beatsPerMeasure === 3 ? 3 : 4;
      const revealedMeasure: TimeSignatureQuestionData = {
        id: `vr_reveal_${pattern.id}`,
        timeSignature: pattern.timeSignature,
        beatsPerMeasure: clampedBeats,
        bpm: pattern.bpm,
        difficulty: 'medium',
        difficultyLabel: isEn() ? 'Medium' : 'Orta',
        groups: pattern.notationGroups,
        formulaText: `${pattern.name} · ${pattern.syllableGuide} (${pattern.bpm} BPM)`,
        mathProof: `${pattern.timeSignature} · ${pattern.bpm} BPM`,
        tip: pattern.syllableGuide,
      };
      this.drawTimeSignatureMeasure(ctx, W, H, revealedMeasure);
      return;
    }

    const staffY = 300;
    const leftX = 96;
    const rightX = W - 96;

    ctx.fillStyle = '#2DD4BF';
    ctx.font = '700 28px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      isEn()
        ? `LIVE RHYTHM ECHO · ${pattern.timeSignature} · ${pattern.bpm} BPM`
        : `CANLI TARTIM TEKRARI · ${pattern.timeSignature} · ${pattern.bpm} BPM`,
      48,
      34
    );

    // Beat Timeline Grid
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(leftX, staffY);
    ctx.lineTo(rightX, staffY);
    ctx.stroke();

    const span = rightX - leftX;
    for (let b = 0; b <= pattern.beatsPerMeasure; b++) {
      const bx = leftX + (b / pattern.beatsPerMeasure) * span;
      ctx.strokeStyle = b === 0 || b === pattern.beatsPerMeasure ? '#FCD34D' : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = b === 0 || b === pattern.beatsPerMeasure ? 5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(bx, staffY - 56);
      ctx.lineTo(bx, staffY + 56);
      ctx.stroke();

      if (b < pattern.beatsPerMeasure) {
        ctx.fillStyle = '#94A3B8';
        ctx.font = '700 28px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(`${b + 1}`, bx + (span / pattern.beatsPerMeasure) * 0.5, staffY + 72);
      }
    }

    // Draw glowing pulse nodes for each rhythm hit beat
    pattern.hitBeats.forEach((beat, idx) => {
      const hx = leftX + (beat / pattern.beatsPerMeasure) * span;
      const isCurrent = idx === this.activeNoteIndex;
      const radius = isCurrent ? 28 : 20;

      if (isCurrent) {
        const grad = ctx.createRadialGradient(hx, staffY, 6, hx, staffY, 68);
        grad.addColorStop(0, 'rgba(52, 211, 153, 0.85)');
        grad.addColorStop(1, 'rgba(52, 211, 153, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(hx, staffY, 68, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = isCurrent ? '#34D399' : '#F59E0B';
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(hx, staffY, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Bottom syllable / guide caption
    ctx.fillStyle = this.revealed ? '#6EE7B7' : '#CBD5E1';
    ctx.font = '700 30px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(
      this.revealed
        ? `${pattern.name} · ${pattern.syllableGuide}`
        : isEn()
          ? 'Listen to the rhythm, then tap 🥁 Repeat and strike the 3D drum pad!'
          : 'Tartımı dinle, ardından 🥁 Tekrarla’ya basıp 3B vuruş pedine vur!',
      W * 0.5,
      H - 36
    );
  }

  public dispose(): void {
    this.texture.dispose();
    this.mat.dispose();
    this.geo.dispose();
  }
}
