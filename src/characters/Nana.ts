import Phaser from 'phaser';

export type NanaAnimState = 'idle' | 'walk' | 'sit' | 'touch_flower' | 'read_letter';

/**
 * Side-view articulated watercolor/donghua-inspired playable rig for Nana,
 * rendered on a crisp 2x Retina Phaser CanvasTexture for smooth curves,
 * translucent layered Hanfu sleeves, and soft ink outlines.
 *
 * NOTE: Visual proportions & ornaments are PLACEHOLDER designs matching the
 * written brief (pale-blue Hanfu, dark silky hair, pearl/silver hairpins,
 * forehead huadian ornament, long translucent sleeves, drifting ribbons),
 * ready to refine directly from the user's attached reference photos.
 */
export class Nana {
  public readonly container: Phaser.GameObjects.Container;
  public x: number;
  public y: number;
  public facing: 1 | -1 = 1;
  public state: NanaAnimState = 'idle';

  private readonly scene: Phaser.Scene;
  private readonly texKey: string;
  private canvasTex: Phaser.Textures.CanvasTexture;
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private destroyed = false;
  private hairGrad!: CanvasGradient;
  private skirtGrad!: CanvasGradient;
  private animTime = 0;
  private redrawAccum = 0;
  private redrawInterval = 1 / 18;
  private dirty = true;
  private qualityScale = 1.5;
  private velocityX = 0;
  private stepTimer = 0;
  private readonly walkSpeed = 156; // 50% faster gentle walk
  private minX: number;
  private maxX: number;
  private onStep?: () => void;

  // Logical canvas size
  private readonly logicalW = 148;
  private readonly logicalH = 164;
  private readonly anchorX = 74;
  private readonly anchorY = 152;

  constructor(
    scene: Phaser.Scene,
    startX: number,
    groundY: number,
    minX: number,
    maxX: number,
    onStep?: () => void
  ) {
    this.scene = scene;
    this.x = startX;
    this.y = groundY;
    this.minX = minX;
    this.maxX = maxX;
    this.onStep = onStep;
    this.qualityScale = window.devicePixelRatio > 1 ? 1.5 : 1;

    this.texKey = `nana_rig_${scene.scene.key || 'default'}`;

    const texW = Math.round(this.logicalW * this.qualityScale);
    const texH = Math.round(this.logicalH * this.qualityScale);
    const existing = scene.textures.exists(this.texKey)
      ? scene.textures.get(this.texKey)
      : null;
    if (
      existing instanceof Phaser.Textures.CanvasTexture &&
      existing.context &&
      existing.canvas
    ) {
      this.canvasTex = existing;
      if (existing.width !== texW || existing.height !== texH) {
        existing.setSize(texW, texH);
      }
    } else {
      if (existing) {
        scene.textures.remove(this.texKey);
      }
      this.canvasTex = scene.textures.createCanvas(this.texKey, texW, texH)!;
    }
    this.initCachedGradients();

    this.container = scene.add.container(this.x, this.y);
    this.container.setDepth(12);

    this.shadow = scene.add.ellipse(0, 2, 54, 12, 0x11223d, 0.28);
    this.sprite = scene.add.image(0, 0, this.texKey);
    this.sprite.setDisplaySize(this.logicalW, this.logicalH);
    this.sprite.setOrigin(this.anchorX / this.logicalW, this.anchorY / this.logicalH);

    this.container.add([this.shadow, this.sprite]);
    this.redraw();
  }

  private initCachedGradients(): void {
    const ctx = this.canvasTex.context;
    const hairGrad = ctx.createLinearGradient(-20, -124, 0, -32);
    hairGrad.addColorStop(0, '#21293c');
    hairGrad.addColorStop(0.7, '#27314a');
    hairGrad.addColorStop(1, '#313f5e');
    this.hairGrad = hairGrad;

    const skirtGrad = ctx.createLinearGradient(0, -66, 0, -2);
    skirtGrad.addColorStop(0, '#eef5fd');
    skirtGrad.addColorStop(0.55, '#dcebfb');
    skirtGrad.addColorStop(1, '#b8d4f0');
    this.skirtGrad = skirtGrad;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.onStep = undefined;
    if (this.sprite && this.sprite.active) {
      this.sprite.destroy();
    }
    if (this.shadow && this.shadow.active) {
      this.shadow.destroy();
    }
    if (this.container && this.container.active) {
      this.container.destroy(true);
    }
  }

  setQualityScale(scale: 1 | 1.5 | 2): void {
    if (this.destroyed || !this.canvasTex?.context || this.qualityScale === scale) return;
    this.qualityScale = scale;
    const w = Math.round(this.logicalW * scale);
    const h = Math.round(this.logicalH * scale);
    this.canvasTex.setSize(w, h);
    this.sprite.setDisplaySize(this.logicalW, this.logicalH);
    this.sprite.setOrigin(this.anchorX / this.logicalW, this.anchorY / this.logicalH);
    this.initCachedGradients();
    this.redrawInterval = scale === 1 ? 1 / 12 : 1 / 18;
    this.dirty = true;
    this.redraw();
  }

  setState(next: NanaAnimState): void {
    if (this.destroyed || this.state === next) return;
    this.state = next;
    if (next !== 'walk') {
      this.velocityX = 0;
    }
    this.dirty = true;
    this.redraw();
  }

  setFacing(dir: 1 | -1): void {
    this.facing = dir;
  }

  setBounds(minX: number, maxX: number): void {
    this.minX = minX;
    this.maxX = Math.max(minX, maxX);
    this.x = Phaser.Math.Clamp(this.x, this.minX, this.maxX);
    if (!this.destroyed && this.container?.active) {
      this.container.setPosition(this.x, this.y);
    }
  }

  update(dt: number, moveInput: -1 | 0 | 1, locked: boolean): void {
    if (this.destroyed || !this.container?.active || !this.canvasTex?.context) return;
    this.animTime += dt;
    this.redrawAccum += dt;

    const canWalk =
      !locked && (this.state === 'idle' || this.state === 'walk');

    if (canWalk && moveInput !== 0) {
      // Immediate first-frame response on tap or key press (no sluggish ramp deadzone)
      const minStart = this.walkSpeed * 0.6;
      if (this.velocityX * moveInput < minStart) {
        this.velocityX = moveInput * minStart;
      }
      const targetVel = moveInput * this.walkSpeed;
      this.velocityX += (targetVel - this.velocityX) * Math.min(1, dt * 14);
      this.x = Phaser.Math.Clamp(this.x + this.velocityX * dt, this.minX, this.maxX);
      this.facing = moveInput;
      if (this.state !== 'walk') {
        this.state = 'walk';
        this.dirty = true;
      }

      this.stepTimer += dt;
      if (this.stepTimer >= 0.37) {
        this.stepTimer = 0;
        this.onStep?.();
      }
    } else {
      if (!canWalk) {
        this.velocityX = 0;
      } else if (this.velocityX !== 0) {
        this.velocityX *= Math.max(0, 1 - dt * 16);
        if (Math.abs(this.velocityX) <= 4) {
          this.velocityX = 0;
        } else {
          this.x = Phaser.Math.Clamp(this.x + this.velocityX * dt, this.minX, this.maxX);
        }
      }
      if (canWalk && this.velocityX === 0 && this.state === 'walk') {
        this.state = 'idle';
        this.stepTimer = 0.2;
        this.dirty = true;
      }
    }

    this.container.setPosition(this.x, this.y);
    this.container.setScale(this.facing, 1);

    const shadowScale =
      this.state === 'sit' ? 1.12 : this.state === 'touch_flower' ? 1.08 : 1;
    this.shadow.setScale(shadowScale, 1);

    if (this.dirty || this.redrawAccum >= this.redrawInterval) {
      this.redraw();
    }
    void this.scene;
  }

  private redraw(): void {
    if (this.destroyed || !this.canvasTex?.context || !this.canvasTex?.canvas) return;
    this.dirty = false;
    this.redrawAccum = 0;
    const s = this.qualityScale;
    const ctx = this.canvasTex.context;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvasTex.width, this.canvasTex.height);
    ctx.scale(s, s);
    ctx.translate(this.anchorX, this.anchorY);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const t = this.animTime;
    const isWalking = this.state === 'walk';
    const isSitting = this.state === 'sit';
    const isTouching = this.state === 'touch_flower';
    const isReading = this.state === 'read_letter';

    const breath = Math.sin(t * 1.9) * 1.6;
    const walkPhase = isWalking ? t * 6.4 : 0;
    const stride = isWalking ? Math.sin(walkPhase) : 0;
    const bob = isWalking ? Math.abs(Math.sin(walkPhase)) * -3.0 : 0;
    const ribbonWave = Math.sin(t * (isWalking ? 5.6 : 2.1)) * (isWalking ? 9 : 5);
    const sleeveWave = Math.sin(t * (isWalking ? 3.8 : 1.7) + 0.6) * (isWalking ? 6 : 3);

    const hipY = isSitting ? -34 : isTouching ? -46 : -54 + bob;
    const torsoTilt = isTouching ? 0.26 : isReading ? 0.08 : isWalking ? 0.04 : 0;
    const headBobY = breath * 0.5;

    const ink = 'rgba(38, 56, 85, 0.72)';
    const hairDark = '#21293c';
    const hairShine = 'rgba(84, 104, 146, 0.58)';
    const skin = '#faebe3';
    const blush = 'rgba(240, 180, 198, 0.52)';
    const hanfuLight = '#dcebfb';
    const hanfuMid = 'rgba(176, 208, 240, 0.72)';
    const hanfuDeep = '#84b0df';
    const lavenderTrim = '#cfc9e8';
    const silver = '#eaf2fb';
    const cream = '#fbf4e4';

    // 1. Long trailing pale-blue hair ribbons
    ctx.fillStyle = 'rgba(168, 205, 240, 0.88)';
    ctx.strokeStyle = 'rgba(98, 133, 181, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-10, hipY - 58 + headBobY);
    ctx.bezierCurveTo(
      -28 - ribbonWave * 0.4,
      hipY - 30,
      -44 - ribbonWave,
      hipY - 4,
      -48 - ribbonWave * 1.15,
      hipY + 26
    );
    ctx.lineTo(-42 - ribbonWave * 1.1, hipY + 28);
    ctx.bezierCurveTo(
      -34 - ribbonWave,
      hipY - 2,
      -20 - ribbonWave * 0.3,
      hipY - 28,
      -6,
      hipY - 54 + headBobY
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Flowing translucent silk pibo shawl ribbon
    ctx.fillStyle = 'rgba(207, 228, 250, 0.72)';
    ctx.beginPath();
    ctx.moveTo(-6, hipY - 34 + breath * 0.4);
    ctx.bezierCurveTo(
      -32 - ribbonWave * 0.6,
      hipY - 24,
      -40 - ribbonWave * 0.9,
      hipY + 2,
      -24 - ribbonWave * 0.5,
      hipY + 28
    );
    ctx.lineTo(-18 - ribbonWave * 0.45, hipY + 26);
    ctx.bezierCurveTo(
      -30 - ribbonWave * 0.8,
      hipY + 2,
      -22 - ribbonWave * 0.5,
      hipY - 20,
      -2,
      hipY - 28 + breath * 0.4
    );
    ctx.closePath();
    ctx.fill();

    // 2. Back silky long hair drape (uses cached gradient)
    ctx.fillStyle = this.hairGrad;
    ctx.beginPath();
    ctx.moveTo(-6, hipY - 68 + headBobY);
    ctx.bezierCurveTo(-18, hipY - 46, -24 - ribbonWave * 0.35, hipY - 12, -16 - ribbonWave * 0.5, hipY + 22);
    ctx.lineTo(-4 - ribbonWave * 0.35, hipY + 20);
    ctx.bezierCurveTo(-2, hipY - 14, 2, hipY - 46, 2, hipY - 66 + headBobY);
    ctx.closePath();
    ctx.fill();

    // 3. Layered pale-blue Hanfu skirt (ruqun, uses cached gradient)
    const skirtGrad = this.skirtGrad;
    ctx.fillStyle = skirtGrad;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.25;

    if (isSitting) {
      ctx.beginPath();
      ctx.moveTo(-12, hipY - 10);
      ctx.bezierCurveTo(18, hipY - 8, 28, hipY + 4, 24, -4);
      ctx.bezierCurveTo(8, 2, -18, 2, -26, -6);
      ctx.bezierCurveTo(-26, hipY - 2, -20, hipY - 10, -12, hipY - 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = hanfuMid;
      ctx.beginPath();
      ctx.moveTo(-4, hipY - 6);
      ctx.bezierCurveTo(12, hipY, 16, -2, 8, -2);
      ctx.lineTo(-8, -2);
      ctx.closePath();
      ctx.fill();
    } else if (isTouching) {
      ctx.beginPath();
      ctx.moveTo(-14, hipY - 6);
      ctx.lineTo(14, hipY - 6);
      ctx.bezierCurveTo(22, -22, 16, -4, 6, -2);
      ctx.bezierCurveTo(-8, 2, -26, 2, -32, -8);
      ctx.bezierCurveTo(-28, -26, -22, hipY - 12, -14, hipY - 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = hanfuMid;
      ctx.beginPath();
      ctx.moveTo(-8, hipY - 6);
      ctx.bezierCurveTo(-4, -22, -14, -4, -22, -4);
      ctx.lineTo(-4, -2);
      ctx.closePath();
      ctx.fill();
    } else {
      const swayBack = -22 - stride * 7 - Math.abs(ribbonWave) * 0.25;
      const swayFront = 20 + stride * 7;

      // Tiny embroidered shoes peeking softly while walking
      if (isWalking) {
        ctx.fillStyle = hanfuDeep;
        ctx.beginPath();
        ctx.ellipse(stride * 9, -2, 6, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(-stride * 9, -2, 6, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = skirtGrad;
      ctx.beginPath();
      ctx.moveTo(-10, hipY - 12);
      ctx.lineTo(10, hipY - 12);
      ctx.bezierCurveTo(15, hipY + 18, swayFront, -12, swayFront - 2, -3);
      ctx.bezierCurveTo(6, 1, -8, 1, swayBack + 2, -3);
      ctx.bezierCurveTo(swayBack, -14, -16, hipY + 18, -10, hipY - 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(176, 208, 240, 0.56)';
      ctx.beginPath();
      ctx.moveTo(-3, hipY - 10);
      ctx.bezierCurveTo(-1, hipY + 16, -8 - stride * 4, -8, -10 - stride * 4, -3);
      ctx.lineTo(3 + stride * 4, -3);
      ctx.bezierCurveTo(4 + stride * 3, -10, 4, hipY + 16, 4, hipY - 10);
      ctx.closePath();
      ctx.fill();

      // Lavender border trim
      ctx.strokeStyle = lavenderTrim;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(swayBack + 4, -5);
      ctx.quadraticCurveTo(0, -1, swayFront - 4, -5);
      ctx.stroke();
    }

    // 4. Upper Hanfu bodice
    const shoulderX = torsoTilt * 24;
    const shoulderY = hipY - 38 + breath * 0.6;

    ctx.fillStyle = '#ebf3fd';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(shoulderX - 10, shoulderY);
    ctx.lineTo(shoulderX + 10, shoulderY);
    ctx.lineTo(10, hipY - 10);
    ctx.lineTo(-10, hipY - 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pale-blue cross collar edge
    ctx.strokeStyle = hanfuDeep;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(shoulderX + 3, shoulderY);
    ctx.lineTo(shoulderX + 9, shoulderY + 15);
    ctx.stroke();

    // Waist sky-blue sash & trailing front ribbon
    ctx.fillStyle = hanfuDeep;
    ctx.beginPath();
    ctx.roundRect(-11, hipY - 14, 22, 7, 3);
    ctx.fill();

    ctx.fillStyle = 'rgba(159, 196, 234, 0.92)';
    ctx.beginPath();
    ctx.moveTo(4, hipY - 9);
    ctx.quadraticCurveTo(10 + stride * 3, hipY + 10, 7 + ribbonWave * 0.35, hipY + 26);
    ctx.lineTo(3 + ribbonWave * 0.3, hipY + 26);
    ctx.quadraticCurveTo(5 + stride * 2, hipY + 10, 1, hipY - 9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = silver;
    ctx.beginPath();
    ctx.arc(4, hipY - 10, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 5. Head & delicate donghua side-three-quarter face
    const headX = shoulderX + 2;
    const headY = shoulderY - 16 + headBobY;

    ctx.fillStyle = skin;
    ctx.fillRect(headX - 4, shoulderY - 5, 8, 8);

    ctx.fillStyle = skin;
    ctx.strokeStyle = 'rgba(38, 56, 85, 0.56)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(headX + 2, headY, 12.5, 14, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Soft blush
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.ellipse(headX + 6, headY + 4, 4.2, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Gentle blinking eye
    const blink =
      Math.sin(t * 0.92) > 0.975 || (isSitting && Math.sin(t * 0.5) > 0.6);
    ctx.strokeStyle = 'rgba(34, 48, 72, 0.92)';
    ctx.lineWidth = 1.5;
    if (blink) {
      ctx.beginPath();
      ctx.moveTo(headX + 4, headY + 0.5);
      ctx.quadraticCurveTo(headX + 7.5, headY + 2.2, headX + 10.5, headY + 0.5);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#233149';
      ctx.beginPath();
      ctx.ellipse(headX + 7.8, headY, 1.9, 2.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(headX + 8.3, headY - 1, 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(headX + 4.8, headY - 1.5);
      ctx.quadraticCurveTo(headX + 7.8, headY - 3.6, headX + 10.8, headY - 1.8);
      ctx.stroke();
    }

    // Soft gentle smile
    ctx.strokeStyle = 'rgba(201, 123, 132, 0.85)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(headX + 8.2, headY + 6.8, 2.4, 0.15, Math.PI - 0.55);
    ctx.stroke();

    // Signature forehead huadian ornament
    ctx.fillStyle = '#7caee6';
    ctx.beginPath();
    ctx.arc(headX + 10.2, headY - 6.2, 1.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = silver;
    ctx.beginPath();
    ctx.arc(headX + 10.2, headY - 7.9, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Silky hair crown, sweeping side bangs & bun
    ctx.fillStyle = hairDark;
    ctx.beginPath();
    ctx.arc(headX - 1, headY - 4, 14, Math.PI * 0.65, Math.PI * 1.98);
    ctx.quadraticCurveTo(headX + 10, headY - 4, headX + 5, headY - 8);
    ctx.quadraticCurveTo(headX + 1, headY - 1, headX - 6, headY + 12);
    ctx.lineTo(headX - 10, headY + 2);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(headX - 10, headY - 11, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hairShine;
    ctx.beginPath();
    ctx.ellipse(headX - 10, headY - 13, 4.4, 1.8, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Delicate silver & pale-blue pearl hairpin with dangling tassel
    ctx.strokeStyle = silver;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(headX - 18, headY - 18);
    ctx.lineTo(headX - 4, headY - 9);
    ctx.stroke();

    ctx.fillStyle = hanfuLight;
    ctx.beginPath();
    ctx.arc(headX - 11, headY - 14, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = silver;
    ctx.beginPath();
    ctx.arc(headX - 18, headY - 18, 2.0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = silver;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(headX - 12, headY - 11);
    ctx.lineTo(headX - 13 - ribbonWave * 0.12, headY - 1);
    ctx.stroke();
    ctx.fillStyle = '#eaf3fd';
    ctx.beginPath();
    ctx.arc(headX - 13 - ribbonWave * 0.12, headY, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // 6. Front translucent long Hanfu sleeve + pose prop
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.2;
    if (isTouching) {
      ctx.fillStyle = 'rgba(216, 234, 251, 0.92)';
      ctx.beginPath();
      ctx.moveTo(shoulderX + 2, shoulderY + 4);
      ctx.lineTo(shoulderX + 29, shoulderY + 34);
      ctx.quadraticCurveTo(shoulderX + 18, shoulderY + 54, shoulderX + 6, shoulderY + 38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(shoulderX + 31, shoulderY + 36, 3.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (isReading) {
      ctx.fillStyle = 'rgba(216, 234, 251, 0.94)';
      ctx.beginPath();
      ctx.moveTo(shoulderX + 2, shoulderY + 4);
      ctx.lineTo(shoulderX + 22, shoulderY + 12);
      ctx.quadraticCurveTo(shoulderX + 16, shoulderY + 36, shoulderX + 1, shoulderY + 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Warm cream folded letter held gently
      ctx.fillStyle = cream;
      ctx.strokeStyle = 'rgba(155, 134, 104, 0.85)';
      ctx.beginPath();
      ctx.roundRect(shoulderX + 17, shoulderY + 3, 15, 19, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(122, 169, 222, 0.9)';
      ctx.beginPath();
      ctx.arc(shoulderX + 24.5, shoulderY + 12, 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(shoulderX + 20, shoulderY + 14, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (isSitting) {
      ctx.fillStyle = 'rgba(216, 234, 251, 0.92)';
      ctx.beginPath();
      ctx.moveTo(shoulderX + 1, shoulderY + 4);
      ctx.lineTo(shoulderX + 18, shoulderY + 24);
      ctx.quadraticCurveTo(shoulderX + 6, shoulderY + 40, -6, shoulderY + 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(shoulderX + 18, shoulderY + 25, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const swing = stride * 7;
      ctx.fillStyle = 'rgba(216, 234, 251, 0.9)';
      ctx.beginPath();
      ctx.moveTo(shoulderX, shoulderY + 4);
      ctx.lineTo(shoulderX + 14 + swing, shoulderY + 26);
      ctx.bezierCurveTo(
        shoulderX + 8 + swing - sleeveWave * 0.4,
        shoulderY + 52,
        shoulderX - 12 + swing * 0.4,
        shoulderY + 48,
        shoulderX - 8,
        shoulderY + 20
      );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = lavenderTrim;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(shoulderX + 12 + swing, shoulderY + 26);
      ctx.quadraticCurveTo(shoulderX + 2 + swing * 0.5, shoulderY + 46, shoulderX - 6, shoulderY + 34);
      ctx.stroke();

      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(shoulderX + 13 + swing, shoulderY + 26, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    if (!this.destroyed && this.canvasTex?.context) {
      this.canvasTex.refresh();
    }
  }
}
