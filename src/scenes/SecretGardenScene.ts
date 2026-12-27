import Phaser from 'phaser';
import { Lanlan } from '../characters/Lanlan';
import { Nana } from '../characters/Nana';
import { INTERACTION_PROMPTS, LANLAN_DIALOGUE } from '../data/dialogue';
import { SECRET_GARDEN_TEXT } from '../data/secretGarden';
import { recordLastAction, setCrashContext } from '../systems/crashReporter';
import { gameBus, InteractableKind, TravelPayload } from '../systems/gameBus';
import { registerStorybookParticleTextures } from '../systems/particles';

const FLOOR_RATIO = 0.8;
const BOX_U = 0.505;
const EXIT_U = 0.055;
const LAVENDER_TEX_KEY = 'secret_garden_lavender_feathered';
const NIGHT_TEX_KEY = 'secret_garden_night_feathered';

type FinalePhase = 'idle' | 'opening_box' | 'letter_open' | 'settled';

export class SecretGardenScene extends Phaser.Scene {
  private nana: Nana | null = null;
  private lanlan: Lanlan | null = null;

  private sunsetBg: Phaser.GameObjects.Image | null = null;
  private lavenderSky: Phaser.GameObjects.Image | null = null;
  private nightSky: Phaser.GameObjects.Image | null = null;
  private twilightVeil: Phaser.GameObjects.Graphics | null = null;
  private fallbackBg: Phaser.GameObjects.Graphics | null = null;
  private crystalGlows: Phaser.GameObjects.Arc[] = [];
  private exitGlow: Phaser.GameObjects.Graphics | null = null;

  private boxContainer: Phaser.GameObjects.Container | null = null;
  private boxLid: Phaser.GameObjects.Graphics | null = null;
  private boxGlow: Phaser.GameObjects.Arc | null = null;
  private boxZone: Phaser.GameObjects.Zone | null = null;
  private exitZone: Phaser.GameObjects.Zone | null = null;

  private bluePetalEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private pinkPetalEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private moteEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private magicBurstEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private tapRipple: Phaser.GameObjects.Graphics | null = null;

  private roomWidth = 1440;
  private roomHeight = 720;
  private groundY = 615;
  private imgW = 1440;
  private imgH = 720;

  private initialNormX = 0.16;
  private lanlanGreeted = true;
  private lanlanNamed = true;
  private blueRoseDiscovered = true;
  private finaleCompleted = false;
  private finalePhase: FinalePhase = 'idle';
  private finaleTimer = 0;
  private skyProgress = 0; // 0 = golden sunset, 0.5 = lavender twilight, 1.0 = deep blue night
  private skyTarget = 0;
  private lidOpenAmount = 0;
  private ambientTime = 0;

  private keys?: {
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    e: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
  };
  private queuedKeyDir: -1 | 0 | 1 = 0;
  private queuedKeyTimer = 0;
  private walkTargetX: number | null = null;
  private pendingInteract: InteractableKind = null;
  private activePromptKind: InteractableKind = null;
  private lastPromptLabel = '';
  private tapRippleAge = 1;
  private tapRippleX = 0;
  private rippleCleared = true;

  private dialogueOpen = false;
  private readingLetter = false;
  private finaleLetterOpen = false;
  private paused = false;
  private reducedMotion = false;
  private interactCooldown = 0;
  private fpsEmitTimer = 0;
  private isShuttingDown = false;
  private unsubscribers: Array<() => void> = [];
  private groundPointerHandler?: (
    pointer: Phaser.Input.Pointer,
    currentlyOver: Phaser.GameObjects.GameObject[]
  ) => void;

  constructor() {
    super('SecretGardenScene');
  }

  init(data?: TravelPayload): void {
    this.initialNormX =
      typeof data?.secretGardenNanaX === 'number'
        ? Phaser.Math.Clamp(data.secretGardenNanaX, 0.02, 0.98)
        : 0.16;
    this.lanlanGreeted = data?.lanlanGreeted ?? true;
    this.lanlanNamed = data?.lanlanNamed ?? true;
    this.blueRoseDiscovered = data?.blueRoseDiscovered ?? true;
    this.finaleCompleted = data?.finaleCompleted ?? false;
    this.reducedMotion = data?.reducedMotion ?? false;
    this.paused = data?.paused ?? false;

    this.finalePhase = this.finaleCompleted ? 'settled' : 'idle';
    this.finaleTimer = 0;
    this.skyProgress = this.finaleCompleted ? 1 : 0;
    this.skyTarget = this.finaleCompleted ? 1 : 0;
    this.lidOpenAmount = this.finaleCompleted ? 1 : 0;
    this.ambientTime = 0;

    this.dialogueOpen = false;
    this.readingLetter = false;
    this.finaleLetterOpen = false;
    this.walkTargetX = null;
    this.pendingInteract = null;
    this.queuedKeyDir = 0;
    this.queuedKeyTimer = 0;
    this.interactCooldown = 0;
    this.activePromptKind = null;
    this.lastPromptLabel = '';
    this.tapRippleAge = 1;
    this.rippleCleared = true;
    this.isShuttingDown = false;

    this.nana = null;
    this.lanlan = null;
    this.sunsetBg = null;
    this.lavenderSky = null;
    this.nightSky = null;
    this.twilightVeil = null;
    this.fallbackBg = null;
    this.crystalGlows = [];
    this.exitGlow = null;
    this.boxContainer = null;
    this.boxLid = null;
    this.boxGlow = null;
    this.boxZone = null;
    this.exitZone = null;
    this.bluePetalEmitter = null;
    this.pinkPetalEmitter = null;
    this.moteEmitter = null;
    this.magicBurstEmitter = null;
    this.tapRipple = null;

    setCrashContext('SecretGardenScene', 'init');
  }

  create(): void {
    setCrashContext('SecretGardenScene', 'create');
    registerStorybookParticleTextures(this);

    const viewW = this.scale.width;
    const viewH = this.scale.height;
    this.computeLayout(viewW, viewH);
    this.cameras.main.setBackgroundColor('#142442');

    // 1. Golden sunset watercolor Secret Garden base
    const hasSunset = this.textures.exists('secret_garden_sunset');
    const sunsetSrc = hasSunset
      ? this.textures.get('secret_garden_sunset').getSourceImage()
      : null;
    if (hasSunset && sunsetSrc && sunsetSrc.width > 0 && sunsetSrc.height > 0) {
      this.sunsetBg = this.add.image(
        this.imgW * 0.5,
        this.imgH * 0.5,
        'secret_garden_sunset'
      );
      this.sunsetBg.setDisplaySize(this.imgW, this.imgH);
      this.sunsetBg.setDepth(0);
    } else {
      this.fallbackBg = this.add.graphics();
      this.fallbackBg.setDepth(0);
      this.drawFallbackBg();
    }

    // 2. Feathered lavender twilight & deep blue starry night sky layers
    this.buildFeatheredSkyTexture('secret_garden_lavender', LAVENDER_TEX_KEY);
    if (this.textures.exists(LAVENDER_TEX_KEY)) {
      this.lavenderSky = this.add.image(
        this.imgW * 0.5,
        this.imgH * 0.3,
        LAVENDER_TEX_KEY
      );
      this.lavenderSky.setDisplaySize(this.imgW, Math.round(this.imgH * 0.64));
      this.lavenderSky.setDepth(1);
    }

    this.buildFeatheredSkyTexture('secret_garden_night', NIGHT_TEX_KEY);
    if (this.textures.exists(NIGHT_TEX_KEY)) {
      this.nightSky = this.add.image(
        this.imgW * 0.5,
        this.imgH * 0.3,
        NIGHT_TEX_KEY
      );
      this.nightSky.setDisplaySize(this.imgW, Math.round(this.imgH * 0.66));
      this.nightSky.setDepth(2);
    }

    // 3. Soft twilight/night color wash over the garden floor & canopy
    this.twilightVeil = this.add.graphics();
    this.twilightVeil.setDepth(3);
    this.redrawTwilightVeil();
    this.applySkyVisuals();

    // 4. Subtle glowing crystal accents nestled beneath the giant Blue Rose Tree
    const crystalDefs = [
      { u: 0.27, v: 0.72, r: 22, c: 0xb7dfff },
      { u: 0.585, v: 0.76, r: 26, c: 0xcbe4ff },
      { u: 0.62, v: 0.62, r: 19, c: 0xd9c7f8 },
      { u: 0.73, v: 0.72, r: 20, c: 0xd6c4f8 },
    ];
    this.crystalGlows = crystalDefs.map((d) => {
      const glow = this.add.circle(this.imgW * d.u, this.imgH * d.v, d.r, d.c, 0.22);
      glow.setDepth(4);
      glow.setData('u', d.u);
      glow.setData('v', d.v);
      return glow;
    });

    // 5. Left-edge return arch rim glow
    this.exitGlow = this.add.graphics();
    this.exitGlow.setDepth(4);

    // 6. Midnight-blue keepsake box with blue floral scrollwork & silver crescent
    this.createKeepsakeBox();
    this.createExitZone();
    this.positionSceneElements();

    // 7. Gentle blue & pink petals + light ambient motes + box magic burst
    this.bluePetalEmitter = this.add.particles(0, 0, 'petal_blue', {
      x: { min: 20, max: Math.max(200, this.imgW - 20) },
      y: -16,
      lifespan: { min: 5600, max: 8200 },
      speedX: { min: -16, max: 14 },
      speedY: { min: 24, max: 44 },
      scale: { min: 0.42, max: 0.72 },
      rotate: { start: 0, end: 180 },
      alpha: {
        onEmit: () => 0,
        onUpdate: (_p, _k, t) => Math.sin(t * Math.PI) * 0.72,
      },
      frequency: 1150,
      maxParticles: 8,
    });
    this.bluePetalEmitter.setDepth(7);

    this.pinkPetalEmitter = this.add.particles(0, 0, 'petal_blush', {
      x: { min: 20, max: Math.max(200, this.imgW - 20) },
      y: -16,
      lifespan: { min: 5800, max: 8400 },
      speedX: { min: -12, max: 18 },
      speedY: { min: 22, max: 40 },
      scale: { min: 0.38, max: 0.66 },
      rotate: { start: 0, end: -160 },
      alpha: {
        onEmit: () => 0,
        onUpdate: (_p, _k, t) => Math.sin(t * Math.PI) * 0.68,
      },
      frequency: 1450,
      maxParticles: 6,
    });
    this.pinkPetalEmitter.setDepth(7);

    this.moteEmitter = this.add.particles(0, 0, 'mote_glow', {
      x: { min: 30, max: Math.max(200, this.imgW - 30) },
      y: { min: Math.round(this.imgH * 0.25), max: Math.max(120, this.groundY - 12) },
      lifespan: { min: 3000, max: 4800 },
      speedX: { min: -6, max: 6 },
      speedY: { min: -8, max: -2 },
      scale: { start: 0.16, end: 0.3 },
      alpha: {
        onEmit: () => 0,
        onUpdate: (_p, _k, t) => Math.sin(t * Math.PI) * 0.55,
      },
      tint: 0xdff0ff,
      frequency: 1050,
      maxParticles: 8,
      blendMode: Phaser.BlendModes.ADD,
    });
    this.moteEmitter.setDepth(6);

    this.magicBurstEmitter = this.add.particles(0, 0, 'sparkle_four', {
      lifespan: { min: 850, max: 1400 },
      speed: { min: 28, max: 96 },
      scale: { start: 0.58, end: 0.06 },
      alpha: { start: 0.95, end: 0 },
      maxParticles: 16,
      emitting: false,
      blendMode: Phaser.BlendModes.ADD,
    });
    this.magicBurstEmitter.setDepth(14);

    if (this.reducedMotion || this.paused) {
      this.bluePetalEmitter.stop();
      this.pinkPetalEmitter.stop();
      this.moteEmitter.stop();
    }

    // 8. Characters (scene-scoped texture keys, edge-to-edge bounds)
    const startX = this.roomXFromNorm(this.initialNormX);
    this.nana = new Nana(
      this,
      startX,
      this.groundY,
      this.minWalkX(),
      this.maxWalkX(),
      () => gameBus.emit('audio:sfx', { kind: 'step' })
    );
    this.nana.setFacing(1);

    this.lanlan = new Lanlan(
      this,
      Phaser.Math.Clamp(startX + 86, this.minWalkX(), this.maxWalkX()),
      this.groundY,
      this.minWalkX(),
      this.maxWalkX(),
      {
        onDirectClick: () => {
          if (
            this.isShuttingDown ||
            this.paused ||
            this.dialogueOpen ||
            this.readingLetter ||
            this.finaleLetterOpen ||
            this.finalePhase === 'opening_box'
          ) {
            return;
          }
          this.walkAndInteract('lanlan_pet');
        },
      }
    );
    this.lanlan.restoreState({
      hasGreeted: true,
      isNamed: this.lanlanNamed,
      nanaX: this.nana.x,
    });

    // 9. Immediate tap-to-walk ripple
    this.tapRipple = this.add.graphics();
    this.tapRipple.setDepth(10);

    this.groundPointerHandler = (
      pointer: Phaser.Input.Pointer,
      currentlyOver: Phaser.GameObjects.GameObject[]
    ) => {
      if (
        this.isShuttingDown ||
        this.paused ||
        this.dialogueOpen ||
        this.readingLetter ||
        this.finaleLetterOpen ||
        this.finalePhase === 'opening_box'
      ) {
        return;
      }
      if (currentlyOver && currentlyOver.length > 0) return;
      const domTarget = pointer.event?.target as HTMLElement | null;
      if (domTarget && domTarget !== this.game.canvas) return;
      recordLastAction('garden:tap-ground');
      const targetX = Phaser.Math.Clamp(pointer.worldX, this.minWalkX(), this.maxWalkX());
      this.startTapWalk(targetX, null);
    };
    this.input.on('pointerdown', this.groundPointerHandler);

    // 10. Camera clamped to garden width
    this.cameras.main.setBounds(0, 0, this.roomWidth, viewH);
    this.cameras.main.setZoom(1);
    this.cameras.main.scrollX = Phaser.Math.Clamp(
      this.nana.x - viewW * 0.5,
      0,
      Math.max(0, this.roomWidth - viewW)
    );

    // 11. Keyboard shortcuts (exact same controls)
    const kb = this.input.keyboard;
    if (kb) {
      this.keys = {
        left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
        right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
        a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        e: kb.addKey(Phaser.Input.Keyboard.KeyCodes.E),
        space: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
      };
      const queueLeft = () => {
        if (this.isInputBlocked()) return;
        this.queuedKeyDir = -1;
        this.queuedKeyTimer = 0.16;
        this.walkTargetX = null;
        this.pendingInteract = null;
        this.standUpIfSitting();
        gameBus.emit('walk-hint:dismiss');
      };
      const queueRight = () => {
        if (this.isInputBlocked()) return;
        this.queuedKeyDir = 1;
        this.queuedKeyTimer = 0.16;
        this.walkTargetX = null;
        this.pendingInteract = null;
        this.standUpIfSitting();
        gameBus.emit('walk-hint:dismiss');
      };
      this.keys.left.on('down', queueLeft);
      this.keys.a.on('down', queueLeft);
      this.keys.right.on('down', queueRight);
      this.keys.d.on('down', queueRight);
      this.keys.e.on('down', () => this.handleInteractPress());
      this.keys.space.on('down', () => this.handleInteractPress());
    }

    this.bindBusEvents();
    this.scale.on('resize', this.handleResize, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanupScene, this);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.cleanupScene, this);

    gameBus.emit('scene:ready', { location: 'secret_garden' });
    gameBus.emit('narration:flash', {
      text: SECRET_GARDEN_TEXT.arrivalNarration,
      durationMs: 5600,
    });
  }

  private drawFallbackBg(): void {
    if (!this.fallbackBg) return;
    this.fallbackBg.clear();
    this.fallbackBg.fillGradientStyle(0x283e63, 0x3b4d74, 0xf2c598, 0x86a8cc, 1);
    this.fallbackBg.fillRect(0, 0, this.roomWidth, this.roomHeight);
    this.fallbackBg.fillStyle(0x3a5248, 1);
    this.fallbackBg.fillRect(0, this.groundY - 22, this.roomWidth, this.roomHeight - this.groundY + 22);
  }

  private buildFeatheredSkyTexture(srcKey: string, destKey: string): void {
    if (this.textures.exists(destKey)) return;
    if (!this.textures.exists(srcKey)) return;
    const src = this.textures.get(srcKey).getSourceImage() as
      | HTMLImageElement
      | HTMLCanvasElement
      | null;
    if (!src || !src.width || !src.height) return;

    const w = 960;
    const h = 420;
    const tex = this.textures.createCanvas(destKey, w, h);
    if (!tex || !tex.context) return;
    const ctx = tex.context;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(src, 0, 0, w, h);

    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createLinearGradient(0, 0, 0, h);
    mask.addColorStop(0, 'rgba(255,255,255,0.92)');
    mask.addColorStop(0.55, 'rgba(255,255,255,0.78)');
    mask.addColorStop(0.84, 'rgba(255,255,255,0.28)');
    mask.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
    tex.refresh();
  }

  private redrawTwilightVeil(): void {
    if (!this.twilightVeil) return;
    this.twilightVeil.clear();
    this.twilightVeil.fillStyle(0x111f42, 1);
    this.twilightVeil.fillRect(0, 0, this.roomWidth, this.roomHeight);
  }

  private applySkyVisuals(): void {
    const p = Phaser.Math.Clamp(this.skyProgress, 0, 1);
    // 0 -> 0.5 fades golden sunset into lavender twilight
    // 0.5 -> 1.0 fades lavender twilight into deep blue starry night
    const lavenderAlpha =
      p <= 0.5 ? (p / 0.5) * 0.85 : 0.85 * (1 - (p - 0.5) / 0.5);
    const nightAlpha = p <= 0.35 ? 0 : Math.min(0.9, (p - 0.35) / 0.65);

    this.lavenderSky?.setAlpha(lavenderAlpha);
    this.nightSky?.setAlpha(nightAlpha);
    this.twilightVeil?.setAlpha(p * 0.34);
  }

  private createKeepsakeBox(): void {
    this.boxContainer = this.add.container(0, 0);
    this.boxContainer.setDepth(8);

    this.boxGlow = this.add.circle(0, -18, 42, 0xa8d4ff, 0.24);

    // Midnight-blue keepsake box body with blue floral flourishes & silver crescent clasp
    const body = this.add.graphics();
    // Soft ground shadow
    body.fillStyle(0x0b162d, 0.42);
    body.fillEllipse(0, 6, 66, 12);

    // Main box base
    body.fillStyle(0x162a50, 1);
    body.lineStyle(1.6, 0xaed4f8, 0.9);
    body.fillRoundedRect(-28, -28, 56, 32, 5);
    body.strokeRoundedRect(-28, -28, 56, 32, 5);

    // Subtle lower gold/silver trim ribbon
    body.lineStyle(1.2, 0xdcecff, 0.65);
    body.strokeRoundedRect(-24, -24, 48, 24, 3);

    // Delicate pale-blue floral details on front face
    body.fillStyle(0x8ec2f2, 0.9);
    body.fillCircle(-15, -12, 4.2);
    body.fillCircle(15, -12, 4.2);
    body.fillStyle(0xeaf5ff, 0.92);
    body.fillCircle(-15, -12, 1.8);
    body.fillCircle(15, -12, 1.8);
    body.fillStyle(0x7caee0, 0.8);
    body.fillEllipse(-10, -7, 5, 2.5);
    body.fillEllipse(10, -7, 5, 2.5);

    // Silver crescent moon emblem on the front clasp
    body.fillStyle(0xf0f7ff, 0.98);
    body.fillCircle(0, -13, 6.2);
    body.fillStyle(0x162a50, 1);
    body.fillCircle(2.4, -14.2, 4.8);

    // Separate animated lid
    this.boxLid = this.add.graphics();
    this.redrawBoxLid();

    this.boxContainer.add([this.boxGlow, body, this.boxLid]);

    this.boxZone = this.add.zone(0, 0, 98, 90).setInteractive({ useHandCursor: true });
    this.boxZone.setDepth(15);
    this.boxZone.on(
      'pointerdown',
      (_p: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
        event?.stopPropagation();
        if (this.isInputBlocked()) return;
        this.walkAndInteract('garden_keepsake_box');
      }
    );
  }

  private redrawBoxLid(): void {
    if (!this.boxLid?.active) return;
    const g = this.boxLid;
    g.clear();
    const open = this.lidOpenAmount;
    const liftY = open * -12;
    const tiltScale = 1 - open * 0.55;

    // Warm starlight spilling from inside as the lid opens
    if (open > 0.05) {
      g.fillStyle(0xeef6ff, open * 0.5);
      g.fillEllipse(0, -28, 44, 10 + open * 16);
    }

    g.fillStyle(0x213d70, 1);
    g.lineStyle(1.6, 0xcbe4ff, 0.92);
    g.fillRoundedRect(-30, -37 + liftY, 60, Math.max(5, 11 * tiltScale), 4);
    g.strokeRoundedRect(-30, -37 + liftY, 60, Math.max(5, 11 * tiltScale), 4);
  }

  private createExitZone(): void {
    this.exitZone = this.add.zone(0, 0, 96, 150).setInteractive({ useHandCursor: true });
    this.exitZone.setDepth(11);
    this.exitZone.on(
      'pointerdown',
      (_p: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
        event?.stopPropagation();
        if (this.isInputBlocked()) return;
        this.walkAndInteract('garden_exit');
      }
    );
  }

  private positionSceneElements(): void {
    const bx = this.imgW * BOX_U;
    this.boxContainer?.setPosition(bx, this.groundY - 4);
    this.boxZone?.setPosition(bx, this.groundY - 26);

    const ex = this.imgW * EXIT_U;
    this.exitZone?.setPosition(ex, this.groundY - 68);
    if (this.exitGlow?.active) {
      this.exitGlow.clear();
    }

    this.crystalGlows.forEach((g) => {
      const u = Number(g.getData('u') ?? 0.5);
      const v = Number(g.getData('v') ?? 0.7);
      g.setPosition(this.imgW * u, this.imgH * v);
    });
  }

  private isInputBlocked(): boolean {
    return (
      this.isShuttingDown ||
      this.paused ||
      this.dialogueOpen ||
      this.readingLetter ||
      this.finaleLetterOpen ||
      this.finalePhase === 'opening_box'
    );
  }

  private cleanupScene(): void {
    if (this.isShuttingDown) return;
    this.isShuttingDown = true;

    this.unsubscribers.forEach((off) => off());
    this.unsubscribers = [];

    this.scale.off('resize', this.handleResize, this);
    if (this.groundPointerHandler) {
      this.input.off('pointerdown', this.groundPointerHandler);
      this.groundPointerHandler = undefined;
    }

    this.boxZone?.removeAllListeners();
    if (this.boxZone?.active) this.boxZone.destroy();
    this.boxZone = null;

    this.exitZone?.removeAllListeners();
    if (this.exitZone?.active) this.exitZone.destroy();
    this.exitZone = null;

    if (this.keys) {
      Object.values(this.keys).forEach((k) => k.removeAllListeners());
      this.keys = undefined;
    }
    this.input.keyboard?.removeAllListeners();
    this.input.keyboard?.removeAllKeys(true);

    this.tweens?.killAll();
    this.time?.removeAllEvents();

    [
      this.bluePetalEmitter,
      this.pinkPetalEmitter,
      this.moteEmitter,
      this.magicBurstEmitter,
    ].forEach((em) => {
      if (em?.active) {
        em.stop(true);
        em.destroy();
      }
    });
    this.bluePetalEmitter = null;
    this.pinkPetalEmitter = null;
    this.moteEmitter = null;
    this.magicBurstEmitter = null;

    this.nana?.destroy();
    this.nana = null;
    this.lanlan?.destroy();
    this.lanlan = null;

    this.sunsetBg = null;
    this.lavenderSky = null;
    this.nightSky = null;
    this.twilightVeil = null;
    this.fallbackBg = null;
    this.crystalGlows = [];
    this.exitGlow = null;
    this.boxContainer = null;
    this.boxLid = null;
    this.boxGlow = null;
    this.tapRipple = null;
  }

  private computeLayout(viewW: number, viewH: number): void {
    const aspect = 16 / 9;
    this.roomHeight = viewH;
    this.imgH = viewH;
    this.imgW = Math.max(viewW, Math.round(viewH * aspect));
    this.roomWidth = this.imgW;
    this.groundY = Math.round(viewH * FLOOR_RATIO);
  }

  private edgePad(): number {
    return Math.min(32, Math.round(this.imgW * 0.025));
  }

  private minWalkX(): number {
    return this.edgePad();
  }

  private maxWalkX(): number {
    return Math.max(this.edgePad(), this.imgW - this.edgePad());
  }

  private roomXFromNorm(u: number): number {
    return Phaser.Math.Clamp(this.imgW * u, this.minWalkX(), this.maxWalkX());
  }

  private normXFromWorld(x: number): number {
    return Phaser.Math.Clamp(x / Math.max(1, this.imgW), 0.02, 0.98);
  }

  private bindBusEvents(): void {
    this.unsubscribers.push(
      gameBus.on('scene:pause', ({ paused }) => {
        if (this.isShuttingDown) return;
        this.paused = paused;
        if (paused) {
          this.queuedKeyDir = 0;
          this.queuedKeyTimer = 0;
          this.walkTargetX = null;
          this.pendingInteract = null;
          if (this.bluePetalEmitter?.active) this.bluePetalEmitter.pause();
          if (this.pinkPetalEmitter?.active) this.pinkPetalEmitter.pause();
          if (this.moteEmitter?.active) this.moteEmitter.pause();
        } else {
          this.interactCooldown = 0;
          this.queuedKeyDir = 0;
          this.queuedKeyTimer = 0;
          if (!this.reducedMotion) {
            if (this.bluePetalEmitter?.active) {
              this.bluePetalEmitter.resume();
              this.bluePetalEmitter.start();
            }
            if (this.pinkPetalEmitter?.active) {
              this.pinkPetalEmitter.resume();
              this.pinkPetalEmitter.start();
            }
            if (this.moteEmitter?.active) {
              this.moteEmitter.resume();
              this.moteEmitter.start();
            }
          }
        }
      }),
      gameBus.on('scene:reduced-motion', ({ enabled }) => {
        if (this.isShuttingDown) return;
        this.reducedMotion = enabled;
        if (enabled) {
          this.skyProgress = this.skyTarget;
          this.applySkyVisuals();
          this.bluePetalEmitter?.stop();
          this.pinkPetalEmitter?.stop();
          this.moteEmitter?.stop();
        } else if (!this.paused) {
          this.bluePetalEmitter?.start();
          this.pinkPetalEmitter?.start();
          this.moteEmitter?.start();
        }
      }),
      gameBus.on('scene:request-save', ({ reason }) => {
        if (this.isShuttingDown) return;
        this.emitSaveSnapshot(reason);
      }),
      gameBus.on('input:interact', () => {
        if (this.isShuttingDown) return;
        this.handleInteractPress();
      }),
      gameBus.on('nana:read-letter', ({ active }) => {
        if (this.isShuttingDown || !this.nana) return;
        this.readingLetter = active;
        if (active) this.nana.setState('read_letter');
        else if (this.nana.state === 'read_letter') this.nana.setState('idle');
      }),
      gameBus.on('dialogue:closed', () => {
        if (this.isShuttingDown || !this.nana) return;
        this.dialogueOpen = false;
        this.interactCooldown = 0.08;
        this.walkTargetX = null;
        this.pendingInteract = null;
        if (!this.readingLetter && !this.finaleLetterOpen && this.nana.state !== 'sit') {
          this.nana.setState('idle');
        }
      }),
      gameBus.on('garden:finale-letter-closed', () => {
        if (this.isShuttingDown || !this.nana || !this.lanlan) return;
        this.finaleLetterOpen = false;
        this.finalePhase = 'settled';
        this.finaleCompleted = true;
        this.skyTarget = 1;
        this.lidOpenAmount = 1;
        this.redrawBoxLid();
        if (this.reducedMotion) {
          this.skyProgress = 1;
          this.applySkyVisuals();
        }

        // Nana rests gently beside the tree while Lanlan sits/naps right beside her
        this.nana.setState('sit');
        this.nana.setFacing(1);
        this.lanlan.x = Phaser.Math.Clamp(this.nana.x + 76, this.minWalkX(), this.maxWalkX());
        this.lanlan.behavior = 'napping';
        this.lanlan.facing = -1;
        this.emitSaveSnapshot('auto');
        gameBus.emit('narration:flash', {
          text: SECRET_GARDEN_TEXT.finaleEndNarration,
          durationMs: 6800,
        });
      })
    );
  }

  private emitSaveSnapshot(reason: 'auto' | 'manual' | 'return_welcome' | 'travel'): void {
    if (this.isShuttingDown || !this.nana) return;
    gameBus.emit('save:snapshot', {
      location: 'secret_garden',
      secretGardenNanaX: this.normXFromWorld(this.nana.x),
      lanlanGreeted: this.lanlanGreeted,
      lanlanNamed: this.lanlanNamed,
      blueRoseDiscovered: this.blueRoseDiscovered,
      finaleCompleted: this.finaleCompleted,
      reason,
    });
  }

  private standUpIfSitting(): void {
    if (this.nana && this.nana.state === 'sit') {
      this.nana.setState('idle');
      gameBus.emit('state:nana-sitting', false);
    }
  }

  private drawTapRippleNow(): void {
    if (!this.tapRipple) return;
    this.tapRipple.clear();
    const p = Math.min(1, this.tapRippleAge / 0.8);
    const alpha = (1 - p) * 0.68;
    this.tapRipple.lineStyle(2, 0xd8ecff, alpha);
    this.tapRipple.strokeEllipse(this.tapRippleX, this.groundY + 4, 18 + p * 46, 6 + p * 14);
    this.tapRipple.fillStyle(0xeef6ff, alpha * 0.52);
    this.tapRipple.fillCircle(this.tapRippleX, this.groundY + 4, Math.max(1, 3.6 * (1 - p)));
    this.rippleCleared = false;
  }

  private startTapWalk(targetX: number, pending: InteractableKind): void {
    this.standUpIfSitting();
    this.queuedKeyDir = 0;
    this.queuedKeyTimer = 0;
    this.walkTargetX = Phaser.Math.Clamp(targetX, this.minWalkX(), this.maxWalkX());
    this.pendingInteract = pending;
    this.tapRippleX = this.walkTargetX;
    this.tapRippleAge = 0;
    this.drawTapRippleNow();
    gameBus.emit('walk-hint:dismiss');
  }

  private targetXForKind(kind: InteractableKind): number {
    if (kind === 'lanlan_pet') return this.lanlan?.x ?? this.nana?.x ?? 0;
    if (kind === 'garden_exit') return this.roomXFromNorm(EXIT_U);
    if (kind === 'garden_keepsake_box') return this.roomXFromNorm(BOX_U - 0.085);
    return this.nana?.x ?? 0;
  }

  private walkAndInteract(kind: InteractableKind): void {
    if (this.isShuttingDown || !kind || !this.nana) return;
    recordLastAction(`garden:walkAndInteract:${kind}`);
    const targetObjX = this.targetXForKind(kind);
    const reach = kind === 'garden_keepsake_box' ? 120 : 100;
    if (Math.abs(this.nana.x - targetObjX) <= reach) {
      if (this.interactCooldown > 0) return;
      this.executeInteraction(kind);
    } else {
      this.startTapWalk(targetObjX, kind);
    }
  }

  private executeInteraction(kind: InteractableKind): void {
    this.walkTargetX = null;
    this.pendingInteract = null;
    if (this.isShuttingDown || !kind || !this.nana) return;
    recordLastAction(`garden:interact:${kind}`);

    if (kind === 'garden_keepsake_box') {
      this.startFinaleSequence();
    } else if (kind === 'garden_exit') {
      this.emitSaveSnapshot('travel');
      this.isShuttingDown = true;
      gameBus.emit('audio:sfx', { kind: 'doorway' });
      gameBus.emit('garden:exit-request');
    } else if (kind === 'lanlan_pet') {
      this.lanlan?.triggerHappyPet();
      const lines = LANLAN_DIALOGUE.petReactions;
      const chosen = lines[Math.floor(Math.random() * lines.length)];
      this.dialogueOpen = true;
      gameBus.emit('audio:sfx', { kind: 'fox' });
      gameBus.emit('prompt:change', null);
      gameBus.emit('dialogue:open', { lines: [chosen], tag: 'lanlan_pet' });
    }
  }

  private startFinaleSequence(): void {
    if (!this.nana || !this.lanlan) return;
    recordLastAction('garden:start-finale');
    this.finalePhase = 'opening_box';
    this.finaleTimer = 0;
    this.lidOpenAmount = 0;
    this.redrawBoxLid();
    // Replay gracefully from golden sunset -> lavender twilight -> deep blue night
    this.skyProgress = this.reducedMotion ? 1 : 0;
    this.skyTarget = 1;
    this.applySkyVisuals();

    this.nana.setFacing(1);
    this.nana.setState('idle');
    this.lanlan.x = Phaser.Math.Clamp(this.imgW * (BOX_U + 0.055), this.minWalkX(), this.maxWalkX());
    this.lanlan.facing = -1;
    this.lanlan.triggerHappyPet();

    gameBus.emit('prompt:change', null);
    gameBus.emit('audio:sfx', { kind: 'fox' });
    gameBus.emit('narration:flash', {
      text: SECRET_GARDEN_TEXT.lanlanMagicLine,
      durationMs: 2400,
    });

    if (this.magicBurstEmitter?.active && !this.reducedMotion) {
      const bx = this.imgW * BOX_U;
      for (let i = 0; i < 12; i++) {
        this.magicBurstEmitter.emitParticleAt(
          bx + Phaser.Math.Between(-24, 24),
          this.groundY - Phaser.Math.Between(22, 58)
        );
      }
    }
  }

  private handleInteractPress(): void {
    if (this.isInputBlocked() || this.interactCooldown > 0) return;
    if (this.activePromptKind) {
      this.executeInteraction(this.activePromptKind);
    }
  }

  private getCurrentMoveInput(): -1 | 0 | 1 {
    if (this.keys) {
      const left = this.keys.left.isDown || this.keys.a.isDown;
      const right = this.keys.right.isDown || this.keys.d.isDown;
      if (left && !right) {
        this.walkTargetX = null;
        this.pendingInteract = null;
        return -1;
      }
      if (right && !left) {
        this.walkTargetX = null;
        this.pendingInteract = null;
        return 1;
      }
    }
    if (this.queuedKeyTimer > 0 && this.queuedKeyDir !== 0) {
      return this.queuedKeyDir;
    }
    if (this.walkTargetX !== null && this.nana) {
      const clampedTarget = Phaser.Math.Clamp(this.walkTargetX, this.minWalkX(), this.maxWalkX());
      const diff = clampedTarget - this.nana.x;
      const atEdge =
        (diff > 0 && this.nana.x >= this.maxWalkX() - 2) ||
        (diff < 0 && this.nana.x <= this.minWalkX() + 2);
      if (Math.abs(diff) <= 10 || atEdge) {
        this.walkTargetX = null;
        if (this.pendingInteract) {
          const next = this.pendingInteract;
          this.pendingInteract = null;
          this.executeInteraction(next);
        }
        return 0;
      }
      return diff > 0 ? 1 : -1;
    }
    return 0;
  }

  private evaluateNearbyPrompt(): void {
    if (this.isInputBlocked() || !this.nana) {
      if (this.activePromptKind !== null) {
        this.activePromptKind = null;
        this.lastPromptLabel = '';
        gameBus.emit('prompt:change', null);
      }
      return;
    }

    let nextKind: InteractableKind = null;
    let label = '';

    const dBox = Math.abs(this.nana.x - this.roomXFromNorm(BOX_U));
    const dExit = Math.abs(this.nana.x - this.roomXFromNorm(EXIT_U));
    if (dBox < 126) {
      nextKind = 'garden_keepsake_box';
      label = this.finaleCompleted
        ? SECRET_GARDEN_TEXT.prompts.replayBox
        : SECRET_GARDEN_TEXT.prompts.openBox;
    } else if (dExit < 94) {
      nextKind = 'garden_exit';
      label = SECRET_GARDEN_TEXT.prompts.exitGarden;
    } else if (this.lanlan && Math.abs(this.nana.x - this.lanlan.x) < 96) {
      nextKind = 'lanlan_pet';
      label = INTERACTION_PROMPTS.petLanlanNamed;
    }

    if (nextKind !== this.activePromptKind || label !== this.lastPromptLabel) {
      this.activePromptKind = nextKind;
      this.lastPromptLabel = label;
      if (nextKind) {
        gameBus.emit('prompt:change', {
          kind: nextKind,
          label,
          keyHint: 'E / Space',
        });
      } else {
        gameBus.emit('prompt:change', null);
      }
    }
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    if (this.isShuttingDown || !this.nana || !this.lanlan) return;
    const newW = Math.max(320, gameSize.width);
    const newH = Math.max(320, gameSize.height);
    const oldNorm = this.normXFromWorld(this.nana.x);
    const oldLanlanNorm = this.normXFromWorld(this.lanlan.x);
    const oldWalkNorm =
      this.walkTargetX !== null ? this.normXFromWorld(this.walkTargetX) : null;

    this.computeLayout(newW, newH);
    if (this.sunsetBg?.active) {
      this.sunsetBg.setPosition(this.imgW * 0.5, this.imgH * 0.5);
      this.sunsetBg.setDisplaySize(this.imgW, this.imgH);
    }
    if (this.lavenderSky?.active) {
      this.lavenderSky.setPosition(this.imgW * 0.5, this.imgH * 0.3);
      this.lavenderSky.setDisplaySize(this.imgW, Math.round(this.imgH * 0.64));
    }
    if (this.nightSky?.active) {
      this.nightSky.setPosition(this.imgW * 0.5, this.imgH * 0.3);
      this.nightSky.setDisplaySize(this.imgW, Math.round(this.imgH * 0.66));
    }
    if (this.twilightVeil?.active) this.redrawTwilightVeil();
    if (this.fallbackBg?.active) this.drawFallbackBg();
    this.positionSceneElements();

    this.nana.setBounds(this.minWalkX(), this.maxWalkX());
    this.lanlan.setBounds(this.minWalkX(), this.maxWalkX());
    this.nana.x = this.roomXFromNorm(oldNorm);
    this.nana.y = this.groundY;
    this.lanlan.x = this.roomXFromNorm(oldLanlanNorm);
    this.lanlan.y = this.groundY;
    if (oldWalkNorm !== null) {
      this.walkTargetX = this.roomXFromNorm(oldWalkNorm);
    }

    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.roomWidth, newH);
    const maxScrollX = Math.max(0, this.roomWidth - cam.width);
    cam.scrollX = Phaser.Math.Clamp(this.nana.x - cam.width * 0.5, 0, maxScrollX);
  }

  update(_time: number, delta: number): void {
    if (this.isShuttingDown || !this.nana || !this.lanlan) return;
    const rawDt = delta / 1000;
    const dt = Math.min(rawDt, 0.05);
    this.interactCooldown = Math.max(0, this.interactCooldown - dt);
    if (this.queuedKeyTimer > 0) {
      this.queuedKeyTimer = Math.max(0, this.queuedKeyTimer - dt);
      if (this.queuedKeyTimer === 0) this.queuedKeyDir = 0;
    }

    const fps = Math.round(this.game.loop.actualFps || 0);
    this.fpsEmitTimer += rawDt;
    if (this.fpsEmitTimer >= 0.4) {
      this.fpsEmitTimer = 0;
      gameBus.emit('perf:fps', { fps, lowPerf: false });
    }
    if (this.paused) return;

    this.ambientTime += dt;

    // Gentle crystal & keepsake box shimmer
    if (!this.reducedMotion) {
      this.crystalGlows.forEach((g, idx) => {
        const wave = 0.72 + Math.sin(this.ambientTime * 1.9 + idx * 1.6) * 0.25;
        g.setScale(0.92 + wave * 0.16);
        g.setAlpha(0.16 + this.skyProgress * 0.18 + wave * 0.08);
      });
      if (this.boxGlow?.active) {
        const pulse = 0.9 + Math.sin(this.ambientTime * 2.4) * 0.12;
        this.boxGlow.setScale(pulse);
        this.boxGlow.setAlpha(0.2 + this.lidOpenAmount * 0.26);
      }
    }

    // Advance sky transition smoothly (golden sunset -> lavender twilight -> deep blue night)
    if (Math.abs(this.skyProgress - this.skyTarget) > 0.002) {
      if (this.reducedMotion) {
        this.skyProgress = this.skyTarget;
      } else {
        this.skyProgress = Math.min(this.skyTarget, this.skyProgress + dt * 0.115);
      }
      this.applySkyVisuals();
    }

    // Advance Lanlan opening the midnight-blue keepsake box
    if (this.finalePhase === 'opening_box') {
      this.finaleTimer += dt;
      const openDelay = this.reducedMotion ? 0.1 : 0.75;
      const openDuration = this.reducedMotion ? 0.05 : 1.05;
      if (this.finaleTimer >= openDelay) {
        const prev = this.lidOpenAmount;
        this.lidOpenAmount = Math.min(1, (this.finaleTimer - openDelay) / openDuration);
        this.redrawBoxLid();
        if (prev < 0.2 && this.lidOpenAmount >= 0.2) {
          gameBus.emit('audio:sfx', { kind: 'rose' });
          if (this.magicBurstEmitter?.active && !this.reducedMotion) {
            const bx = this.imgW * BOX_U;
            for (let i = 0; i < 10; i++) {
              this.magicBurstEmitter.emitParticleAt(
                bx + Phaser.Math.Between(-26, 26),
                this.groundY - Phaser.Math.Between(28, 72)
              );
            }
          }
        }
      }
      if (this.finaleTimer >= (this.reducedMotion ? 0.25 : 2.1)) {
        this.finalePhase = 'letter_open';
        this.finaleLetterOpen = true;
        this.nana.setState('read_letter');
        gameBus.emit('garden:open-finale-letter');
      }
    }

    const locked = this.isInputBlocked();
    const moveInput = locked ? 0 : this.getCurrentMoveInput();
    if (this.isShuttingDown || !this.nana || !this.lanlan) return;
    if (!locked && moveInput !== 0 && this.nana.state === 'sit') {
      this.standUpIfSitting();
    }

    this.nana.update(dt, moveInput, locked);
    this.lanlan.update(
      dt,
      this.nana.x,
      this.nana.state === 'walk',
      this.nana.state === 'sit' || this.finalePhase === 'settled'
    );

    if (this.tapRipple?.active) {
      if (this.tapRippleAge < 0.8) {
        this.tapRippleAge += dt;
        this.drawTapRippleNow();
      } else if (!this.rippleCleared) {
        this.tapRipple.clear();
        this.rippleCleared = true;
      }
    }

    const cam = this.cameras.main;
    const maxScrollX = Math.max(0, this.roomWidth - cam.width);
    const targetScrollX = Phaser.Math.Clamp(this.nana.x - cam.width * 0.5, 0, maxScrollX);
    const lerp = this.reducedMotion ? 1 : Math.min(1, dt * 4.8);
    cam.scrollX = Phaser.Math.Linear(cam.scrollX, targetScrollX, lerp);

    this.evaluateNearbyPrompt();
  }
}
