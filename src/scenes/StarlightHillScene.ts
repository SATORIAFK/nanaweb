import Phaser from 'phaser';
import { Lanlan } from '../characters/Lanlan';
import { Nana } from '../characters/Nana';
import { INTERACTION_PROMPTS, LANLAN_DIALOGUE } from '../data/dialogue';
import {
  STARLIGHT_SIT_DIALOGUE,
  STARLIGHT_TEXT,
  WISH_STAR_LIST,
  WishStarData,
  WishStarId,
} from '../data/starlight';
import { recordLastAction, setCrashContext } from '../systems/crashReporter';
import { gameBus, InteractableKind, TravelPayload } from '../systems/gameBus';
import { registerStorybookParticleTextures } from '../systems/particles';

const FLOOR_RATIO = 0.79;
const BENCH_U = 0.715;
const NIGHT_SKY_TEX_KEY = 'starlight_night_feathered';

interface StarNode {
  data: WishStarData;
  container: Phaser.GameObjects.Container;
  halo: Phaser.GameObjects.Arc;
  core: Phaser.GameObjects.Graphics;
  zone: Phaser.GameObjects.Zone;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  duration: number;
  len: number;
}

export class StarlightHillScene extends Phaser.Scene {
  private nana: Nana | null = null;
  private lanlan: Lanlan | null = null;

  private sunsetBg: Phaser.GameObjects.Image | null = null;
  private nightSky: Phaser.GameObjects.Image | null = null;
  private duskVeil: Phaser.GameObjects.Graphics | null = null;
  private fallbackBg: Phaser.GameObjects.Graphics | null = null;
  private lanternGlow: Phaser.GameObjects.Arc | null = null;
  private shootingStarGraphics: Phaser.GameObjects.Graphics | null = null;
  private fireflyEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private wishBurstEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private tapRipple: Phaser.GameObjects.Graphics | null = null;
  private benchZone: Phaser.GameObjects.Zone | null = null;
  private starNodes: StarNode[] = [];

  private roomWidth = 1440;
  private roomHeight = 720;
  private groundY = 612;
  private imgW = 1440;
  private imgH = 720;

  private initialNormX = 0.18;
  private lanlanGreeted = true;
  private lanlanNamed = true;
  private blueRoseDiscovered = true;
  private starlightSittingDone = false;
  private wishStarsFound = new Set<WishStarId>();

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

  private skyTime = 0;
  private nightAlpha = 0.12;
  private shootingStarTimer = 4.2;
  private activeShootingStar: ShootingStar | null = null;
  private shootingCleared = true;

  private dialogueOpen = false;
  private readingLetter = false;
  private wishCardOpen = false;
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
    super('StarlightHillScene');
  }

  init(data?: TravelPayload): void {
    this.initialNormX =
      typeof data?.starlightNanaX === 'number'
        ? Phaser.Math.Clamp(data.starlightNanaX, 0.02, 0.98)
        : 0.18;
    this.lanlanGreeted = data?.lanlanGreeted ?? true;
    this.lanlanNamed = data?.lanlanNamed ?? true;
    this.blueRoseDiscovered = data?.blueRoseDiscovered ?? true;
    this.starlightSittingDone = data?.starlightSittingDone ?? false;
    this.wishStarsFound = new Set<WishStarId>(data?.wishStarsFound ?? []);
    this.reducedMotion = data?.reducedMotion ?? false;
    this.paused = data?.paused ?? false;

    this.dialogueOpen = false;
    this.readingLetter = false;
    this.wishCardOpen = false;
    this.walkTargetX = null;
    this.pendingInteract = null;
    this.queuedKeyDir = 0;
    this.queuedKeyTimer = 0;
    this.interactCooldown = 0;
    this.activePromptKind = null;
    this.lastPromptLabel = '';
    this.tapRippleAge = 1;
    this.rippleCleared = true;
    this.skyTime = 0;
    this.nightAlpha = this.reducedMotion ? 0.52 : 0.08;
    this.shootingStarTimer = 4.2;
    this.activeShootingStar = null;
    this.shootingCleared = true;

    this.isShuttingDown = false;
    this.nana = null;
    this.lanlan = null;
    this.sunsetBg = null;
    this.nightSky = null;
    this.duskVeil = null;
    this.fallbackBg = null;
    this.lanternGlow = null;
    this.shootingStarGraphics = null;
    this.fireflyEmitter = null;
    this.wishBurstEmitter = null;
    this.tapRipple = null;
    this.benchZone = null;
    this.starNodes = [];

    setCrashContext('StarlightHillScene', 'init');
  }

  create(): void {
    setCrashContext('StarlightHillScene', 'create');
    registerStorybookParticleTextures(this);

    const viewW = this.scale.width;
    const viewH = this.scale.height;
    this.computeLayout(viewW, viewH);

    this.cameras.main.setBackgroundColor('#13223e');

    // 1. Sunset hillside base image (with cozy watercolor fallback)
    const hasSunset = this.textures.exists('starlight_sunset');
    const sunsetSrc = hasSunset ? this.textures.get('starlight_sunset').getSourceImage() : null;
    if (hasSunset && sunsetSrc && sunsetSrc.width > 0 && sunsetSrc.height > 0) {
      this.sunsetBg = this.add.image(this.imgW * 0.5, this.imgH * 0.5, 'starlight_sunset');
      this.sunsetBg.setDisplaySize(this.imgW, this.imgH);
      this.sunsetBg.setDepth(0);
    } else {
      this.fallbackBg = this.add.graphics();
      this.fallbackBg.setDepth(0);
      this.fallbackBg.fillGradientStyle(0x2d4870, 0x2d4870, 0xf2c6b6, 0x9ab7dd, 1);
      this.fallbackBg.fillRect(0, 0, this.roomWidth, this.roomHeight);
      this.fallbackBg.fillStyle(0x3a524b, 1);
      this.fallbackBg.fillRect(0, this.groundY - 18, this.roomWidth, this.roomHeight - this.groundY + 18);
    }

    // 2. Feathered starry night sky overlay (dissolves cleanly into the sunset horizon)
    this.buildFeatheredNightTexture();
    if (this.textures.exists(NIGHT_SKY_TEX_KEY)) {
      this.nightSky = this.add.image(this.imgW * 0.5, this.imgH * 0.34, NIGHT_SKY_TEX_KEY);
      this.nightSky.setDisplaySize(this.imgW, Math.round(this.imgH * 0.7));
      this.nightSky.setAlpha(this.nightAlpha);
      this.nightSky.setDepth(1);
    }

    // 3. Soft midnight veil that gently cools the hillside as night deepens
    this.duskVeil = this.add.graphics();
    this.duskVeil.setDepth(2);
    this.duskVeil.fillStyle(0x0c1936, 1);
    this.duskVeil.fillRect(0, 0, this.roomWidth, this.roomHeight);
    this.duskVeil.setAlpha(this.nightAlpha * 0.24);

    // 4. Warm lantern glow beside the stargazing bench
    this.lanternGlow = this.add.circle(0, 0, 42, 0xffe4ad, 0.22);
    this.lanternGlow.setDepth(3);

    // 5. Occasional gentle shooting star layer (single lightweight Graphics object)
    this.shootingStarGraphics = this.add.graphics();
    this.shootingStarGraphics.setDepth(4);

    // 6. Very light ambient starlight fireflies
    this.fireflyEmitter = this.add.particles(0, 0, 'mote_glow', {
      x: { min: 40, max: Math.max(200, this.imgW - 40) },
      y: { min: Math.round(this.imgH * 0.58), max: Math.max(120, this.groundY - 8) },
      lifespan: { min: 3200, max: 5200 },
      speedX: { min: -7, max: 7 },
      speedY: { min: -8, max: -2 },
      scale: { start: 0.16, end: 0.32 },
      alpha: {
        onEmit: () => 0,
        onUpdate: (_p, _k, t) => Math.sin(t * Math.PI) * 0.55,
      },
      tint: 0xdceeff,
      frequency: 980,
      maxParticles: 8,
      blendMode: Phaser.BlendModes.ADD,
    });
    this.fireflyEmitter.setDepth(6);
    if (this.reducedMotion || this.paused) {
      this.fireflyEmitter.stop();
    }

    // Tiny burst emitter when touching a wish star
    this.wishBurstEmitter = this.add.particles(0, 0, 'sparkle_four', {
      lifespan: { min: 700, max: 1150 },
      speed: { min: 22, max: 64 },
      scale: { start: 0.48, end: 0.06 },
      alpha: { start: 0.9, end: 0 },
      maxParticles: 10,
      emitting: false,
      blendMode: Phaser.BlendModes.ADD,
    });
    this.wishBurstEmitter.setDepth(11);

    // 7. Three tappable wish stars + quiet sitting bench zone
    this.createWishStars();
    this.createBenchZone();
    this.positionSceneElements();

    // 8. Characters (scene-scoped texture keys via Nana/Lanlan)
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
      Phaser.Math.Clamp(startX + 84, this.minWalkX(), this.maxWalkX()),
      this.groundY,
      this.minWalkX(),
      this.maxWalkX(),
      {
        onDirectClick: () => {
          if (this.isShuttingDown || this.paused || this.dialogueOpen || this.readingLetter || this.wishCardOpen) {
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
        this.wishCardOpen
      ) {
        return;
      }
      if (currentlyOver && currentlyOver.length > 0) return;
      const domTarget = pointer.event?.target as HTMLElement | null;
      if (domTarget && domTarget !== this.game.canvas) return;
      recordLastAction('starlight:tap-ground');
      const targetX = Phaser.Math.Clamp(pointer.worldX, this.minWalkX(), this.maxWalkX());
      this.startTapWalk(targetX, null);
    };
    this.input.on('pointerdown', this.groundPointerHandler);

    // 10. Camera clamped to hillside bounds
    this.cameras.main.setBounds(0, 0, this.roomWidth, viewH);
    this.cameras.main.setZoom(1);
    this.cameras.main.scrollX = Phaser.Math.Clamp(
      this.nana.x - viewW * 0.5,
      0,
      Math.max(0, this.roomWidth - viewW)
    );

    // 11. Keyboard shortcuts (identical to Meadow & Cottage)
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
        if (this.isShuttingDown || this.paused || this.dialogueOpen || this.readingLetter || this.wishCardOpen) return;
        this.queuedKeyDir = -1;
        this.queuedKeyTimer = 0.16;
        this.walkTargetX = null;
        this.pendingInteract = null;
        this.standUpIfSitting();
        gameBus.emit('walk-hint:dismiss');
      };
      const queueRight = () => {
        if (this.isShuttingDown || this.paused || this.dialogueOpen || this.readingLetter || this.wishCardOpen) return;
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

    gameBus.emit('scene:ready', { location: 'starlight_hill' });
    gameBus.emit('narration:flash', {
      text: STARLIGHT_TEXT.arrivalNarration,
      durationMs: 5200,
    });
  }

  private buildFeatheredNightTexture(): void {
    if (this.textures.exists(NIGHT_SKY_TEX_KEY)) return;
    if (!this.textures.exists('starlight_night')) return;
    const src = this.textures.get('starlight_night').getSourceImage() as HTMLImageElement | HTMLCanvasElement | null;
    if (!src || !src.width || !src.height) return;

    const w = 960;
    const h = 420;
    const tex = this.textures.createCanvas(NIGHT_SKY_TEX_KEY, w, h);
    if (!tex || !tex.context) return;
    const ctx = tex.context;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(src, 0, 0, w, h);

    // Fade the lower edge softly so midnight sky blends naturally into the dusk horizon
    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createLinearGradient(0, 0, 0, h);
    mask.addColorStop(0, 'rgba(255,255,255,1)');
    mask.addColorStop(0.6, 'rgba(255,255,255,0.92)');
    mask.addColorStop(0.84, 'rgba(255,255,255,0.35)');
    mask.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
    tex.refresh();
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
    this.benchZone?.removeAllListeners();
    this.benchZone = null;

    this.starNodes.forEach((node) => {
      node.zone?.removeAllListeners();
      if (node.zone?.active) {
        node.zone.destroy();
      }
      if (node.container?.active) {
        node.container.destroy(true);
      }
    });
    this.starNodes = [];

    if (this.keys) {
      Object.values(this.keys).forEach((k) => k.removeAllListeners());
      this.keys = undefined;
    }
    this.input.keyboard?.removeAllListeners();
    this.input.keyboard?.removeAllKeys(true);

    this.tweens?.killAll();
    this.time?.removeAllEvents();

    if (this.fireflyEmitter?.active) {
      this.fireflyEmitter.stop(true);
      this.fireflyEmitter.destroy();
    }
    this.fireflyEmitter = null;

    if (this.wishBurstEmitter?.active) {
      this.wishBurstEmitter.stop(true);
      this.wishBurstEmitter.destroy();
    }
    this.wishBurstEmitter = null;

    this.nana?.destroy();
    this.nana = null;
    this.lanlan?.destroy();
    this.lanlan = null;

    this.sunsetBg = null;
    this.nightSky = null;
    this.duskVeil = null;
    this.fallbackBg = null;
    this.lanternGlow = null;
    this.shootingStarGraphics = null;
    this.tapRipple = null;
    this.activeShootingStar = null;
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

  private drawFourPointStar(g: Phaser.GameObjects.Graphics, color: number, radius: number): void {
    g.clear();
    g.fillStyle(color, 0.98);
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? radius : radius * 0.3;
      const a = (i * Math.PI) / 4;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fillPath();
    g.fillStyle(0xffffff, 0.92);
    g.fillCircle(0, 0, radius * 0.24);
  }

  private createWishStars(): void {
    this.starNodes = WISH_STAR_LIST.map((star) => {
      const container = this.add.container(0, 0);
      container.setDepth(9);

      const halo = this.add.circle(0, 0, 22, star.color, 0.26);
      const core = this.add.graphics();
      const found = this.wishStarsFound.has(star.id);
      this.drawFourPointStar(core, star.color, found ? 12.5 : 15);
      container.add([halo, core]);

      // Keep the interactive hit zone at scene level above Lanlan/Nana so
      // camera scroll, resize, or nearby sprites never swallow a star tap.
      const zone = this.add.zone(0, 0, 88, 88).setInteractive({ useHandCursor: true });
      zone.setDepth(15);
      zone.on(
        'pointerdown',
        (_p: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
          event?.stopPropagation();
          if (this.isShuttingDown || this.paused || this.dialogueOpen || this.readingLetter || this.wishCardOpen) {
            return;
          }
          this.walkAndInteract(star.id);
        }
      );

      return { data: star, container, halo, core, zone };
    });
  }

  private createBenchZone(): void {
    this.benchZone = this.add.zone(0, 0, 128, 96).setInteractive({ useHandCursor: true });
    this.benchZone.setDepth(8);
    this.benchZone.on(
      'pointerdown',
      (_p: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
        event?.stopPropagation();
        if (this.isShuttingDown || this.paused || this.dialogueOpen || this.readingLetter || this.wishCardOpen) {
          return;
        }
        this.walkAndInteract('starlight_bench');
      }
    );
  }

  private positionSceneElements(): void {
    const minStarY = Math.min(96, Math.round(this.imgH * 0.34));
    this.starNodes.forEach((node) => {
      const sx = Phaser.Math.Clamp(this.imgW * node.data.u, 48, Math.max(48, this.imgW - 48));
      const sy = Math.max(minStarY, this.imgH * node.data.v);
      node.container.setPosition(sx, sy);
      node.zone.setPosition(sx, sy);
    });
    const bx = this.imgW * BENCH_U;
    this.benchZone?.setPosition(bx, this.groundY - 46);
    this.lanternGlow?.setPosition(this.imgW * 0.645, this.groundY - 42);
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
          if (this.fireflyEmitter?.active) this.fireflyEmitter.pause();
        } else {
          this.interactCooldown = 0;
          this.queuedKeyDir = 0;
          this.queuedKeyTimer = 0;
          if (!this.reducedMotion && this.fireflyEmitter?.active) {
            this.fireflyEmitter.resume();
            this.fireflyEmitter.start();
          }
        }
      }),
      gameBus.on('scene:reduced-motion', ({ enabled }) => {
        if (this.isShuttingDown) return;
        this.reducedMotion = enabled;
        if (enabled) {
          this.nightAlpha = 0.52;
          this.nightSky?.setAlpha(this.nightAlpha);
          this.duskVeil?.setAlpha(this.nightAlpha * 0.24);
          this.activeShootingStar = null;
          this.shootingStarGraphics?.clear();
          this.shootingCleared = true;
          this.fireflyEmitter?.stop();
        } else if (!this.paused && this.fireflyEmitter?.active) {
          this.fireflyEmitter.start();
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
        if (active) {
          this.nana.setState('read_letter');
        } else if (this.nana.state === 'read_letter') {
          this.nana.setState('idle');
        }
      }),
      gameBus.on('dialogue:closed', ({ tag }) => {
        if (this.isShuttingDown || !this.nana) return;
        this.dialogueOpen = false;
        this.wishCardOpen = false;
        this.interactCooldown = 0.08;
        this.walkTargetX = null;
        this.pendingInteract = null;
        if (tag !== 'starlight_bench' && !this.readingLetter) {
          this.nana.setState('idle');
        }
      })
    );
  }

  private emitSaveSnapshot(reason: 'auto' | 'manual' | 'return_welcome' | 'travel'): void {
    if (this.isShuttingDown || !this.nana) return;
    gameBus.emit('save:snapshot', {
      location: 'starlight_hill',
      starlightNanaX: this.normXFromWorld(this.nana.x),
      lanlanGreeted: this.lanlanGreeted,
      lanlanNamed: this.lanlanNamed,
      blueRoseDiscovered: this.blueRoseDiscovered,
      starlightSittingDone: this.starlightSittingDone,
      wishStarsFound: Array.from(this.wishStarsFound),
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
    if (kind === 'starlight_bench') return this.roomXFromNorm(BENCH_U);
    const star = WISH_STAR_LIST.find((s) => s.id === kind);
    return star ? this.roomXFromNorm(star.u) : (this.nana?.x ?? 0);
  }

  private isWishStarKind(kind: InteractableKind): boolean {
    return kind === 'wish_calm' || kind === 'wish_warmth' || kind === 'wish_starlight';
  }

  private walkAndInteract(kind: InteractableKind): void {
    if (this.isShuttingDown || !kind || !this.nana) return;
    recordLastAction(`starlight:walkAndInteract:${kind}`);
    if (kind === 'starlight_bench' && this.nana.state === 'sit') {
      this.standUpIfSitting();
      return;
    }
    if (this.isWishStarKind(kind)) {
      if (this.interactCooldown > 0) return;
      const starX = this.targetXForKind(kind);
      // Wish stars live high in the sky — always allow collecting even if Nana
      // cannot stand directly beneath the star (face toward it and collect).
      this.nana.setFacing(starX >= this.nana.x ? 1 : -1);
      if (Math.abs(this.nana.x - starX) <= 180) {
        this.executeInteraction(kind);
      } else {
        this.startTapWalk(starX, kind);
      }
      return;
    }
    const targetObjX = this.targetXForKind(kind);
    const reach = kind === 'starlight_bench' ? 88 : 112;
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
    recordLastAction(`starlight:interact:${kind}`);

    if (kind === 'wish_calm' || kind === 'wish_warmth' || kind === 'wish_starlight') {
      const firstTime = !this.wishStarsFound.has(kind);
      this.wishStarsFound.add(kind);
      const node = this.starNodes.find((n) => n.data.id === kind);
      if (node && this.wishBurstEmitter?.active) {
        for (let i = 0; i < 6; i++) {
          this.wishBurstEmitter.emitParticleAt(
            node.container.x + Phaser.Math.Between(-16, 16),
            node.container.y + Phaser.Math.Between(-16, 16)
          );
        }
        this.drawFourPointStar(node.core, node.data.color, 12.5);
      }
      this.wishCardOpen = true;
      gameBus.emit('audio:sfx', { kind: 'chime' });
      gameBus.emit('prompt:change', null);
      if (firstTime) {
        this.emitSaveSnapshot('auto');
      }
      gameBus.emit('starlight:open-wish', { starId: kind });
    } else if (kind === 'starlight_bench') {
      this.nana.x = this.roomXFromNorm(BENCH_U);
      this.nana.setFacing(-1);
      this.nana.setState('sit');
      gameBus.emit('state:nana-sitting', true);
      gameBus.emit('audio:sfx', { kind: 'sit' });
      if (!this.starlightSittingDone) {
        this.starlightSittingDone = true;
        this.emitSaveSnapshot('auto');
      }
      this.dialogueOpen = true;
      gameBus.emit('prompt:change', null);
      gameBus.emit('dialogue:open', { lines: STARLIGHT_SIT_DIALOGUE, tag: 'starlight_bench' });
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

  private handleInteractPress(): void {
    if (
      this.isShuttingDown ||
      !this.nana ||
      this.paused ||
      this.interactCooldown > 0 ||
      this.dialogueOpen ||
      this.readingLetter ||
      this.wishCardOpen
    ) {
      return;
    }
    if (this.nana.state === 'sit') {
      this.standUpIfSitting();
      return;
    }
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
      const nearPendingStar =
        this.isWishStarKind(this.pendingInteract) && Math.abs(diff) <= 160;
      if (Math.abs(diff) <= 10 || atEdge || nearPendingStar) {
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
    if (
      this.isShuttingDown ||
      !this.nana ||
      this.paused ||
      this.dialogueOpen ||
      this.readingLetter ||
      this.wishCardOpen
    ) {
      if (this.activePromptKind !== null) {
        this.activePromptKind = null;
        this.lastPromptLabel = '';
        gameBus.emit('prompt:change', null);
      }
      return;
    }

    let nextKind: InteractableKind = null;
    let label = '';

    if (this.nana.state === 'sit') {
      nextKind = 'starlight_bench';
      label = STARLIGHT_TEXT.prompts.sitStand;
    } else {
      let bestDist = 140;
      for (const star of WISH_STAR_LIST) {
        const d = Math.abs(this.nana.x - this.roomXFromNorm(star.u));
        if (d < bestDist) {
          bestDist = d;
          nextKind = star.id;
          label = this.wishStarsFound.has(star.id)
            ? STARLIGHT_TEXT.prompts.revisitWish
            : STARLIGHT_TEXT.prompts.wishStar;
        }
      }
      if (!nextKind && Math.abs(this.nana.x - this.roomXFromNorm(BENCH_U)) < 88) {
        nextKind = 'starlight_bench';
        label = STARLIGHT_TEXT.prompts.sitSpot;
      }
      if (!nextKind && this.lanlan && Math.abs(this.nana.x - this.lanlan.x) < 96) {
        nextKind = 'lanlan_pet';
        label = INTERACTION_PROMPTS.petLanlanNamed;
      }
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

  private updateShootingStar(dt: number): void {
    if (!this.shootingStarGraphics?.active || this.reducedMotion) return;

    if (!this.activeShootingStar) {
      this.shootingStarTimer -= dt;
      if (this.shootingStarTimer <= 0) {
        this.shootingStarTimer = Phaser.Math.FloatBetween(6.5, 11.5);
        // Only spawn once twilight has softly started
        if (this.nightAlpha >= 0.25) {
          this.activeShootingStar = {
            x: Phaser.Math.FloatBetween(this.imgW * 0.28, this.imgW * 0.92),
            y: Phaser.Math.FloatBetween(this.imgH * 0.08, this.imgH * 0.24),
            vx: -Phaser.Math.FloatBetween(260, 360),
            vy: Phaser.Math.FloatBetween(85, 125),
            life: 0,
            duration: Phaser.Math.FloatBetween(0.75, 1.05),
            len: Phaser.Math.FloatBetween(68, 108),
          };
        }
      }
      return;
    }

    const s = this.activeShootingStar;
    s.life += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;

    const p = s.life / s.duration;
    if (p >= 1) {
      this.activeShootingStar = null;
      if (!this.shootingCleared) {
        this.shootingStarGraphics.clear();
        this.shootingCleared = true;
      }
      return;
    }

    const alpha = Math.sin(p * Math.PI) * 0.85;
    const speed = Math.hypot(s.vx, s.vy);
    const tailX = s.x - (s.vx / speed) * s.len;
    const tailY = s.y - (s.vy / speed) * s.len;

    this.shootingStarGraphics.clear();
    this.shootingStarGraphics.lineStyle(2, 0xe8f4ff, alpha);
    this.shootingStarGraphics.beginPath();
    this.shootingStarGraphics.moveTo(tailX, tailY);
    this.shootingStarGraphics.lineTo(s.x, s.y);
    this.shootingStarGraphics.strokePath();
    this.shootingStarGraphics.fillStyle(0xffffff, alpha);
    this.shootingStarGraphics.fillCircle(s.x, s.y, 2.2);
    this.shootingCleared = false;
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
    if (this.nightSky?.active) {
      this.nightSky.setPosition(this.imgW * 0.5, this.imgH * 0.34);
      this.nightSky.setDisplaySize(this.imgW, Math.round(this.imgH * 0.7));
    }
    if (this.duskVeil?.active) {
      this.duskVeil.clear();
      this.duskVeil.fillStyle(0x0c1936, 1);
      this.duskVeil.fillRect(0, 0, this.roomWidth, this.roomHeight);
    }
    if (this.fallbackBg?.active) {
      this.fallbackBg.clear();
      this.fallbackBg.fillGradientStyle(0x2d4870, 0x2d4870, 0xf2c6b6, 0x9ab7dd, 1);
      this.fallbackBg.fillRect(0, 0, this.roomWidth, this.roomHeight);
      this.fallbackBg.fillStyle(0x3a524b, 1);
      this.fallbackBg.fillRect(0, this.groundY - 18, this.roomWidth, this.roomHeight - this.groundY + 18);
    }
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

    // Gentle sunset -> starry night sky shift (calm ~44s half-cycle)
    if (!this.reducedMotion) {
      this.skyTime += dt;
      this.nightAlpha = 0.08 + ((1 - Math.cos(this.skyTime * 0.095)) * 0.5) * 0.84;
      this.nightSky?.setAlpha(this.nightAlpha);
      this.duskVeil?.setAlpha(this.nightAlpha * 0.24);
      if (this.lanternGlow?.active) {
        const pulse = 0.88 + Math.sin(this.skyTime * 2.1) * 0.1;
        this.lanternGlow.setScale(pulse);
        this.lanternGlow.setAlpha(0.18 + this.nightAlpha * 0.2);
      }
      // Subtle twinkle on the three tappable wish stars
      this.starNodes.forEach((node, idx) => {
        const wave = 0.65 + Math.sin(this.skyTime * 2.2 + idx * 1.9) * 0.28;
        const found = this.wishStarsFound.has(node.data.id);
        node.halo.setScale(found ? 0.9 + wave * 0.12 : 0.95 + wave * 0.22);
        node.halo.setAlpha(found ? 0.2 + wave * 0.1 : 0.25 + wave * 0.22);
        node.container.setAlpha(0.55 + this.nightAlpha * 0.45);
      });
    }

    this.updateShootingStar(dt);

    const locked = this.dialogueOpen || this.readingLetter || this.wishCardOpen;
    const moveInput = locked ? 0 : this.getCurrentMoveInput();
    if (this.isShuttingDown || !this.nana || !this.lanlan) return;
    if (!locked && moveInput !== 0 && this.nana.state === 'sit') {
      this.standUpIfSitting();
    }

    this.nana.update(dt, moveInput, locked);
    this.lanlan.update(dt, this.nana.x, this.nana.state === 'walk', this.nana.state === 'sit');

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
