import Phaser from 'phaser';

export type LanlanBehavior =
  | 'waiting'
  | 'noticing'
  | 'approaching'
  | 'greeting'
  | 'following'
  | 'exploring'
  | 'napping'
  | 'happy_pet';

/**
 * Tiny male sky-blue fox companion: Lanlan 蓝蓝.
 * Rendered on a crisp 2x Retina Phaser CanvasTexture with white paws,
 * white chest ruff, white tail tip, oversized fluffy ears, expressive eyes,
 * blue ribbon with crescent-moon charm, and faint paw sparkles.
 */
export class Lanlan {
  public readonly container: Phaser.GameObjects.Container;
  public readonly nameTagZone: Phaser.GameObjects.Container;
  public x: number;
  public y: number;
  public facing: 1 | -1 = -1;
  public behavior: LanlanBehavior = 'waiting';
  public isNamed = false;
  public hasGreeted = false;

  private readonly texKey: string;
  private canvasTex: Phaser.Textures.CanvasTexture;
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly tagGlow: Phaser.GameObjects.Arc;
  private readonly tagGraphics: Phaser.GameObjects.Graphics;
  private readonly tagLabel: Phaser.GameObjects.Text;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly bodyHit: Phaser.GameObjects.Zone;
  private readonly tagHit: Phaser.GameObjects.Zone;
  private readonly sparkleEmitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private destroyed = false;

  private animTime = 0;
  private redrawAccum = 0;
  private redrawInterval = 1 / 16;
  private dirty = true;
  private qualityScale = 1.5;
  private stateTimer = 0;
  private exploreTargetX = 0;
  private idleSince = 0;
  private sparkleCooldown = 0;
  private petReactionTimer = 0;
  private minX: number;
  private maxX: number;

  private readonly logicalW = 132;
  private readonly logicalH = 116;
  private readonly anchorX = 68;
  private readonly anchorY = 104;

  private onFirstNotice?: () => void;
  private onReachGreeting?: () => void;
  private onDirectClick?: (part: 'tag' | 'body') => void;

  constructor(
    scene: Phaser.Scene,
    startX: number,
    groundY: number,
    minX: number,
    maxX: number,
    callbacks?: {
      onFirstNotice?: () => void;
      onReachGreeting?: () => void;
      onDirectClick?: (part: 'tag' | 'body') => void;
    }
  ) {
    this.x = startX;
    this.y = groundY;
    this.minX = minX;
    this.maxX = maxX;
    this.onFirstNotice = callbacks?.onFirstNotice;
    this.onReachGreeting = callbacks?.onReachGreeting;
    this.onDirectClick = callbacks?.onDirectClick;
    this.qualityScale = window.devicePixelRatio > 1 ? 1.5 : 1;

    this.texKey = `lanlan_rig_${scene.scene.key || 'default'}`;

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

    this.container = scene.add.container(this.x, this.y);
    this.container.setDepth(13);

    this.shadow = scene.add.ellipse(0, 2, 42, 10, 0x11223d, 0.24);
    this.sprite = scene.add.image(0, 0, this.texKey);
    this.sprite.setDisplaySize(this.logicalW, this.logicalH);
    this.sprite.setOrigin(this.anchorX / this.logicalW, this.anchorY / this.logicalH);
    this.container.add([this.shadow, this.sprite]);

    // Clickable body hit area for petting (matches visible fox silhouette)
    this.bodyHit = scene.add
      .zone(0, -26, 68, 60)
      .setInteractive({ useHandCursor: true });
    this.bodyHit.on('pointerdown', (_pointer: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
      event?.stopPropagation();
      if (this.destroyed) return;
      this.onDirectClick?.('body');
    });
    this.container.add(this.bodyHit);

    // Interactive blue name tag dangling gently beside his ribbon
    this.nameTagZone = scene.add.container(18, -36);
    this.tagGlow = scene.add.circle(0, 0, 16, 0x9fd0ff, 0.26);
    this.tagGraphics = scene.add.graphics();
    this.tagLabel = scene.add
      .text(0, 1, '?', {
        fontFamily: '"Cormorant Garamond", serif',
        fontSize: '12px',
        color: '#f2f7ff',
        fontStyle: 'italic',
      })
      .setOrigin(0.5);
    this.tagHit = scene.add
      .zone(0, 0, 42, 42)
      .setInteractive({ useHandCursor: true });
    this.tagHit.on('pointerdown', (_pointer: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
      event?.stopPropagation();
      if (this.destroyed) return;
      this.onDirectClick?.('tag');
    });
    this.nameTagZone.add([this.tagGlow, this.tagGraphics, this.tagLabel, this.tagHit]);
    this.container.add(this.nameTagZone);

    // Soft faint paw sparkles
    this.sparkleEmitter = scene.add.particles(0, 0, 'sparkle_four', {
      lifespan: { min: 650, max: 1150 },
      speedY: { min: -24, max: -8 },
      speedX: { min: -10, max: 10 },
      scale: { start: 0.42, end: 0.05 },
      alpha: { start: 0.78, end: 0 },
      maxParticles: 12,
      emitting: false,
      blendMode: Phaser.BlendModes.ADD,
    });
    this.sparkleEmitter.setDepth(11);

    this.redraw(false);
    this.redrawTagStatic();
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.onFirstNotice = undefined;
    this.onReachGreeting = undefined;
    this.onDirectClick = undefined;
    this.bodyHit?.removeAllListeners();
    this.tagHit?.removeAllListeners();
    if (this.sparkleEmitter && this.sparkleEmitter.active) {
      this.sparkleEmitter.stop(true);
      this.sparkleEmitter.destroy();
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
    this.redrawInterval = scale === 1 ? 1 / 10 : 1 / 16;
    this.dirty = true;
    this.redraw(false);
  }

  revealName(): void {
    if (this.destroyed) return;
    this.isNamed = true;
    this.tagLabel.setText('蓝蓝');
    this.tagLabel.setFontSize('9px');
    this.redrawTagStatic();
    this.triggerHappyBurst();
  }

  triggerHappyPet(): void {
    if (this.destroyed) return;
    this.behavior = 'happy_pet';
    this.petReactionTimer = 2.4;
    this.dirty = true;
    this.triggerHappyBurst();
  }

  triggerHappyBurst(): void {
    if (this.destroyed || !this.sparkleEmitter?.active) return;
    for (let i = 0; i < 6; i++) {
      this.sparkleEmitter.emitParticleAt(
        this.x + Phaser.Math.Between(-24, 24),
        this.y - Phaser.Math.Between(18, 52)
      );
    }
  }

  startFollowing(): void {
    if (this.destroyed) return;
    this.hasGreeted = true;
    this.behavior = 'following';
    this.idleSince = 0;
    this.dirty = true;
  }

  setBounds(minX: number, maxX: number): void {
    this.minX = minX;
    this.maxX = Math.max(minX, maxX);
    this.x = Phaser.Math.Clamp(this.x, this.minX, this.maxX);
    this.exploreTargetX = Phaser.Math.Clamp(this.exploreTargetX, this.minX, this.maxX);
    if (!this.destroyed && this.container?.active) {
      this.container.setPosition(this.x, this.y);
    }
  }

  restoreState(opts: {
    hasGreeted: boolean;
    isNamed: boolean;
    nanaX: number;
    defaultX?: number;
  }): void {
    if (this.destroyed) return;
    this.hasGreeted = opts.hasGreeted;
    this.isNamed = opts.isNamed;
    this.idleSince = 0;
    this.stateTimer = 0;
    this.petReactionTimer = 0;
    this.tagLabel.setText(opts.isNamed ? '蓝蓝' : '?');
    this.tagLabel.setFontSize(opts.isNamed ? '9px' : '12px');
    this.redrawTagStatic();
    if (opts.hasGreeted) {
      this.x = Phaser.Math.Clamp(opts.nanaX + 92, this.minX, this.maxX);
      this.behavior = 'following';
      this.facing = opts.nanaX >= this.x ? 1 : -1;
    } else {
      this.x = opts.defaultX ?? 820;
      this.behavior = 'waiting';
      this.facing = -1;
    }
    this.container.setPosition(this.x, this.y);
    this.dirty = true;
    this.redraw(false);
  }

  update(dt: number, nanaX: number, nanaIsMoving: boolean, nanaIsSitting: boolean): void {
    if (this.destroyed || !this.container?.active || !this.canvasTex?.context) return;
    this.animTime += dt;
    this.redrawAccum += dt;
    this.stateTimer += dt;
    this.sparkleCooldown = Math.max(0, this.sparkleCooldown - dt);

    const prevBehavior = this.behavior;
    const distToNana = nanaX - this.x;
    const absDist = Math.abs(distToNana);
    let moving = false;

    if (this.behavior === 'happy_pet') {
      this.petReactionTimer -= dt;
      this.facing = distToNana >= 0 ? 1 : -1;
      if (this.petReactionTimer <= 0) {
        this.behavior = this.hasGreeted ? 'following' : 'waiting';
      }
    } else if (this.behavior === 'waiting') {
      this.facing = distToNana >= 0 ? 1 : -1;
      if (absDist < 380 && !this.hasGreeted) {
        this.behavior = 'noticing';
        this.stateTimer = 0;
        this.onFirstNotice?.();
      }
    } else if (this.behavior === 'noticing') {
      this.facing = distToNana >= 0 ? 1 : -1;
      if (this.stateTimer >= 0.65) {
        this.behavior = 'approaching';
        this.stateTimer = 0;
      }
    } else if (this.behavior === 'approaching') {
      const targetOffset = distToNana >= 0 ? -96 : 96;
      const targetX = nanaX + targetOffset;
      const diff = targetX - this.x;
      this.facing = diff >= 0 ? 1 : -1;
      if (Math.abs(diff) > 10) {
        const step = Math.sign(diff) * Math.min(Math.abs(diff), 138 * dt);
        this.x = Phaser.Math.Clamp(this.x + step, this.minX, this.maxX);
        moving = true;
      } else {
        this.behavior = 'greeting';
        this.facing = distToNana >= 0 ? 1 : -1;
        this.hasGreeted = true;
        this.onReachGreeting?.();
      }
    } else if (this.behavior === 'greeting') {
      this.facing = distToNana >= 0 ? 1 : -1;
    } else if (this.behavior === 'following') {
      if (nanaIsMoving) {
        this.idleSince = 0;
        const followTarget = nanaX + (nanaX > this.x ? -88 : 88);
        const diff = followTarget - this.x;
        if (Math.abs(diff) > 20) {
          this.facing = diff >= 0 ? 1 : -1;
          const speed = Math.min(176, 90 + Math.abs(diff) * 0.55);
          this.x = Phaser.Math.Clamp(this.x + Math.sign(diff) * speed * dt, this.minX, this.maxX);
          moving = true;
        }
      } else {
        this.idleSince += dt;
        if (absDist > 125) {
          const targetX = nanaX + (distToNana > 0 ? -86 : 86);
          const diff = targetX - this.x;
          this.facing = diff >= 0 ? 1 : -1;
          this.x = Phaser.Math.Clamp(this.x + Math.sign(diff) * 114 * dt, this.minX, this.maxX);
          moving = true;
        } else if (nanaIsSitting && this.idleSince > 2.4) {
          this.behavior = 'napping';
          this.stateTimer = 0;
        } else if (this.idleSince > 7.5) {
          if (Math.random() < 0.55) {
            this.behavior = 'exploring';
            this.exploreTargetX = Phaser.Math.Clamp(
              nanaX + Phaser.Math.Between(-150, 150),
              this.minX,
              this.maxX
            );
            this.stateTimer = 0;
          } else {
            this.behavior = 'napping';
            this.stateTimer = 0;
          }
        }
      }
    } else if (this.behavior === 'exploring') {
      if (nanaIsMoving) {
        this.behavior = 'following';
        this.idleSince = 0;
      } else {
        const diff = this.exploreTargetX - this.x;
        if (Math.abs(diff) > 10) {
          this.facing = diff >= 0 ? 1 : -1;
          this.x = Phaser.Math.Clamp(this.x + Math.sign(diff) * 78 * dt, this.minX, this.maxX);
          moving = true;
        } else if (this.stateTimer > 3.2) {
          this.behavior = 'following';
          this.idleSince = 0;
        }
      }
    } else if (this.behavior === 'napping') {
      if (nanaIsMoving || (!nanaIsSitting && absDist > 165)) {
        this.behavior = 'following';
        this.idleSince = 0;
      }
    }

    if (prevBehavior !== this.behavior) {
      this.dirty = true;
    }

    if (moving && this.sparkleCooldown <= 0 && this.sparkleEmitter?.active) {
      this.sparkleCooldown = 0.28;
      this.sparkleEmitter.emitParticleAt(this.x - this.facing * 12, this.y - 3);
    }

    this.container.setPosition(this.x, this.y);
    const s = 1 / this.qualityScale;
    this.sprite.setScale(this.facing * s, s);

    const tagX = this.facing * 16;
    const tagBob = Math.sin(this.animTime * 2.4) * 2.5;
    this.nameTagZone.setPosition(tagX, (this.behavior === 'napping' ? -24 : -38) + tagBob);

    // Lightweight GPU-only pulse (zero Graphics rebuild per frame)
    const pulse = 0.55 + Math.sin(this.animTime * 2.8) * 0.28;
    this.tagGlow.setScale(this.isNamed ? 0.82 : 0.92 + pulse * 0.14);
    this.tagGlow.setAlpha(this.isNamed ? 0.16 : 0.28 * pulse);

    if (this.dirty || this.redrawAccum >= this.redrawInterval) {
      this.redraw(moving);
    }
  }

  private redraw(moving: boolean): void {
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
    const isNapping = this.behavior === 'napping';
    const isHappy = this.behavior === 'happy_pet';
    const isNoticing = this.behavior === 'noticing';

    const hop = isHappy
      ? Math.abs(Math.sin(t * 9.5)) * -9
      : isNoticing
      ? Math.abs(Math.sin(t * 7.5)) * -6
      : moving
      ? Math.abs(Math.sin(t * 8.5)) * -4.5
      : 0;
    const breath = Math.sin(t * 2.3) * 1.1;
    const tailWag = Math.sin(t * (isHappy ? 9 : moving ? 6.5 : 2.6)) * (isHappy ? 0.34 : 0.16);
    const earTwitch = Math.sin(t * 3.1) > 0.94 ? 0.18 : 0;

    const ink = 'rgba(38, 58, 90, 0.65)';
    const skyFur = '#99caf3';
    const skyShade = '#6ea6dc';
    const whiteFur = '#f5f9ff';
    const earInner = 'rgba(240, 218, 229, 0.9)';
    const ribbonBlue = '#4c83c4';
    const silver = '#e8eff8';

    const bodyY = (isNapping ? -13 : -20) + hop + breath * 0.5;

    // 1. Fluffy oversized sweeping tail with white tip
    ctx.save();
    ctx.translate(-16, bodyY + (isNapping ? 5 : 2));
    ctx.rotate((isNapping ? 0.85 : -0.35) + tailWag);

    ctx.fillStyle = skyFur;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-18, -2, -32, -20, -24, -36);
    ctx.bezierCurveTo(-14, -28, -4, -14, 2, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = whiteFur;
    ctx.beginPath();
    ctx.moveTo(-24, -36);
    ctx.bezierCurveTo(-29, -27, -26, -18, -19, -15);
    ctx.bezierCurveTo(-14, -22, -16, -30, -24, -36);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (isNapping) {
      ctx.fillStyle = skyFur;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, bodyY + 4, 21, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = whiteFur;
      ctx.beginPath();
      ctx.ellipse(10, bodyY + 6, 9, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = skyFur;
      ctx.beginPath();
      ctx.ellipse(12, bodyY - 2, 11, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Oversized relaxed ear
      ctx.beginPath();
      ctx.moveTo(4, bodyY - 8);
      ctx.lineTo(-4, bodyY - 24);
      ctx.lineTo(10, bodyY - 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(16, bodyY - 1, 3.2, 0.2, Math.PI - 0.2);
      ctx.stroke();

      ctx.fillStyle = '#243552';
      ctx.beginPath();
      ctx.arc(22, bodyY + 1, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (!this.destroyed && this.canvasTex?.context) {
        this.canvasTex.refresh();
      }
      return;
    }

    // 2. Little white-socked paws
    const pawStride = moving ? Math.sin(t * 8.5) * 6 : 0;
    ctx.fillStyle = skyShade;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-12 - pawStride * 0.7, bodyY + 8, 8, 12, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(4 + pawStride * 0.7, bodyY + 8, 8, 12, 4);
    ctx.fill();

    ctx.fillStyle = whiteFur;
    ctx.beginPath();
    ctx.ellipse(-8 - pawStride * 0.7, -2 + hop * 0.2, 4.6, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(8 + pawStride * 0.7, -2 + hop * 0.2, 4.6, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3. Soft sky-blue torso
    ctx.fillStyle = skyFur;
    ctx.beginPath();
    ctx.ellipse(-2, bodyY + 2, 17, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fluffy white chest ruff
    ctx.fillStyle = whiteFur;
    ctx.beginPath();
    ctx.moveTo(4, bodyY - 8);
    ctx.bezierCurveTo(18, bodyY - 8, 21, bodyY + 7, 9, bodyY + 13);
    ctx.bezierCurveTo(1, bodyY + 12, -2, bodyY + 2, 4, bodyY - 8);
    ctx.closePath();
    ctx.fill();

    // 4. Slender sky-blue neck ribbon + crescent moon charm
    ctx.fillStyle = ribbonBlue;
    ctx.beginPath();
    ctx.roundRect(1, bodyY - 12, 16, 4.5, 2);
    ctx.fill();

    const charmSwing = Math.sin(t * 4) * 1.4;
    ctx.fillStyle = silver;
    ctx.strokeStyle = 'rgba(122, 160, 208, 0.85)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(13 + charmSwing, bodyY - 4, 4.2, 0.3, Math.PI * 1.75);
    ctx.arc(15 + charmSwing, bodyY - 4.4, 3.0, Math.PI * 1.68, 0.35, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 5. Head & oversized fluffy fox ears
    const headX = 11;
    const headY = bodyY - 21 + (isHappy ? -2 : 0);

    // Back ear
    ctx.save();
    ctx.translate(headX - 5, headY - 8);
    ctx.rotate(-0.22 - earTwitch);
    ctx.fillStyle = skyShade;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-6, 4);
    ctx.bezierCurveTo(-11, -12, -4, -22, 1, -24);
    ctx.bezierCurveTo(6, -15, 7, -4, 6, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = earInner;
    ctx.beginPath();
    ctx.moveTo(-3, 2);
    ctx.quadraticCurveTo(-5, -10, 0.5, -18);
    ctx.quadraticCurveTo(4, -9, 3, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Face puff
    ctx.fillStyle = skyFur;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(headX, headY, 13.5, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // White cheek & muzzle fur
    ctx.fillStyle = whiteFur;
    ctx.beginPath();
    ctx.moveTo(headX - 9, headY + 2);
    ctx.bezierCurveTo(headX - 2, headY + 13, headX + 13, headY + 11, headX + 15, headY + 1);
    ctx.bezierCurveTo(headX + 8, headY - 1, headX + 1, headY + 2, headX - 9, headY + 2);
    ctx.closePath();
    ctx.fill();

    // Front oversized ear
    ctx.save();
    ctx.translate(headX + 2, headY - 9);
    ctx.rotate(0.14 + earTwitch);
    ctx.fillStyle = skyFur;
    ctx.beginPath();
    ctx.moveTo(-7, 4);
    ctx.bezierCurveTo(-11, -13, -3, -24, 3, -26);
    ctx.bezierCurveTo(9, -15, 8, -3, 7, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = earInner;
    ctx.beginPath();
    ctx.moveTo(-3.5, 2);
    ctx.quadraticCurveTo(-5, -11, 2, -19);
    ctx.quadraticCurveTo(5, -9, 3.5, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Expressive eyes
    const blinking = Math.sin(t * 1.1 + 1.4) > 0.97;
    if (isHappy) {
      ctx.strokeStyle = '#1e3254';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(headX + 5.5, headY - 1, 3.8, Math.PI + 0.2, -0.2);
      ctx.stroke();
    } else if (blinking) {
      ctx.strokeStyle = '#1e3254';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(headX + 2, headY - 1);
      ctx.lineTo(headX + 9, headY - 1);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#162b52';
      ctx.beginPath();
      ctx.ellipse(headX + 5.5, headY - 1.5, 2.2, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(headX + 6.4, headY - 2.6, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b9dcfb';
      ctx.beginPath();
      ctx.arc(headX + 4.5, headY - 0.1, 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Little dark nose & gentle grin
    ctx.fillStyle = '#223452';
    ctx.beginPath();
    ctx.ellipse(headX + 13.5, headY + 1.2, 2.0, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(headX + 10.5, headY + 3.5, 2.6, 0.1, Math.PI - 0.3);
    ctx.stroke();

    ctx.restore();
    if (!this.destroyed && this.canvasTex?.context) {
      this.canvasTex.refresh();
    }
  }

  private redrawTagStatic(): void {
    const g = this.tagGraphics;
    g.clear();

    g.fillStyle(0x3a6fa9, 0.92);
    g.lineStyle(1.4, 0xdcecff, 0.92);
    g.fillRoundedRect(-11, -9, 22, 18, 6);
    g.strokeRoundedRect(-11, -9, 22, 18, 6);

    g.lineStyle(1, 0xe8f3ff, 0.8);
    g.strokeCircle(0, -11, 2.6);
  }
}
