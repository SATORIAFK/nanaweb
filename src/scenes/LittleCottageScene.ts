import Phaser from 'phaser';
import { Lanlan } from '../characters/Lanlan';
import { Nana } from '../characters/Nana';
import {
  COTTAGE_READING_DIALOGUE,
  COTTAGE_TEXT,
  CottageDecorations,
  DecorationSlot,
} from '../data/cottage';
import { INTERACTION_PROMPTS, LANLAN_DIALOGUE } from '../data/dialogue';
import { getLanlanStarlightHint } from '../data/starlight';
import { recordLastAction, setCrashContext } from '../systems/crashReporter';
import { gameBus, InteractableKind, TravelPayload } from '../systems/gameBus';
import { registerStorybookParticleTextures } from '../systems/particles';

const FLOOR_RATIO = 0.81;

interface CottageSpot {
  kind: Exclude<InteractableKind, null>;
  u: number;
  v: number;
  w: number;
  h: number;
  label: string;
}

export class LittleCottageScene extends Phaser.Scene {
  private nana: Nana | null = null;
  private lanlan: Lanlan | null = null;
  private bgImage: Phaser.GameObjects.Image | null = null;
  private fallbackBg: Phaser.GameObjects.Graphics | null = null;
  private dustEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private decorLayer: Phaser.GameObjects.Container | null = null;
  private flowerGraphic: Phaser.GameObjects.Graphics | null = null;
  private shelfGraphic: Phaser.GameObjects.Graphics | null = null;
  private cushionGraphic: Phaser.GameObjects.Graphics | null = null;
  private letterTeaBadge: Phaser.GameObjects.Container | null = null;
  private letterShelfBadge: Phaser.GameObjects.Container | null = null;
  private doorGlow: Phaser.GameObjects.Graphics | null = null;
  private tapRipple: Phaser.GameObjects.Graphics | null = null;
  private isShuttingDown = false;
  private groundPointerHandler?: (
    pointer: Phaser.Input.Pointer,
    currentlyOver: Phaser.GameObjects.GameObject[]
  ) => void;

  private roomWidth = 1440;
  private roomHeight = 720;
  private groundY = 620;
  private imgX = 0;
  private imgY = 0;
  private imgW = 1440;
  private imgH = 720;

  private decorations: CottageDecorations = {
    flowers: 'none',
    shelfObject: 'none',
    cushion: 'none',
  };
  private lanlanGreeted = true;
  private lanlanNamed = true;
  private blueRoseDiscovered = true;
  private cottageReadingDone = false;
  private cottageLettersRead = new Set<'cottage_letter_tea' | 'cottage_letter_shelf'>();
  private initialNormX = 0.84;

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
  private paused = false;
  private reducedMotion = false;
  private interactCooldown = 0;
  private fpsEmitTimer = 0;
  private unsubscribers: Array<() => void> = [];
  private hitZones: Array<{ kind: Exclude<InteractableKind, null>; zone: Phaser.GameObjects.Zone }> = [];

  private readonly spots: CottageSpot[] = [
    { kind: 'cottage_flowers', u: 0.145, v: 0.665, w: 68, h: 86, label: COTTAGE_TEXT.prompts.decorFlowers },
    { kind: 'cottage_reading', u: 0.255, v: 0.715, w: 120, h: 92, label: COTTAGE_TEXT.prompts.readingSpot },
    { kind: 'cottage_shelf', u: 0.505, v: 0.355, w: 78, h: 74, label: COTTAGE_TEXT.prompts.decorShelf },
    { kind: 'cottage_letter_shelf', u: 0.625, v: 0.505, w: 72, h: 66, label: COTTAGE_TEXT.prompts.letterShelf },
    { kind: 'cottage_cushion', u: 0.725, v: 0.655, w: 96, h: 76, label: COTTAGE_TEXT.prompts.decorCushion },
    { kind: 'cottage_letter_tea', u: 0.84, v: 0.715, w: 80, h: 70, label: COTTAGE_TEXT.prompts.letterTea },
    { kind: 'cottage_exit', u: 0.945, v: 0.62, w: 84, h: 190, label: COTTAGE_TEXT.prompts.exitDoor },
  ];

  constructor() {
    super('LittleCottageScene');
  }

  init(data?: TravelPayload): void {
    this.initialNormX =
      typeof data?.cottageNanaX === 'number'
        ? Phaser.Math.Clamp(data.cottageNanaX, 0.02, 0.98)
        : 0.84;
    this.lanlanGreeted = data?.lanlanGreeted ?? true;
    this.lanlanNamed = data?.lanlanNamed ?? true;
    this.blueRoseDiscovered = data?.blueRoseDiscovered ?? true;
    this.cottageReadingDone = data?.cottageReadingDone ?? false;
    this.cottageLettersRead = new Set(data?.cottageLettersRead ?? []);
    this.decorations = data?.cottageDecorations
      ? { ...data.cottageDecorations }
      : { flowers: 'none', shelfObject: 'none', cushion: 'none' };
    this.reducedMotion = data?.reducedMotion ?? false;
    this.paused = data?.paused ?? false;
    this.dialogueOpen = false;
    this.readingLetter = false;
    this.walkTargetX = null;
    this.pendingInteract = null;
    this.queuedKeyDir = 0;
    this.queuedKeyTimer = 0;
    this.interactCooldown = 0;
    this.activePromptKind = null;
    this.lastPromptLabel = '';
    this.hitZones = [];
    this.isShuttingDown = false;
    this.bgImage = null;
    this.fallbackBg = null;
    this.dustEmitter = null;
    this.decorLayer = null;
    this.flowerGraphic = null;
    this.shelfGraphic = null;
    this.cushionGraphic = null;
    this.letterTeaBadge = null;
    this.letterShelfBadge = null;
    this.doorGlow = null;
    this.tapRipple = null;
    this.nana = null;
    this.lanlan = null;
    this.rippleCleared = true;
    this.tapRippleAge = 1;
    setCrashContext('LittleCottageScene', 'init');
  }

  create(): void {
    setCrashContext('LittleCottageScene', 'create');
    registerStorybookParticleTextures(this);

    const viewW = this.scale.width;
    const viewH = this.scale.height;
    this.computeLayout(viewW, viewH);

    // Warm dark wood backdrop fallback behind image
    this.cameras.main.setBackgroundColor('#241c18');

    const hasCottageTex = this.textures.exists('cottage_interior');
    const cottageSource = hasCottageTex ? this.textures.get('cottage_interior').getSourceImage() : null;
    if (hasCottageTex && cottageSource && cottageSource.width > 0 && cottageSource.height > 0) {
      this.bgImage = this.add.image(this.imgX + this.imgW * 0.5, this.imgY + this.imgH * 0.5, 'cottage_interior');
      this.bgImage.setDisplaySize(this.imgW, this.imgH);
      this.bgImage.setDepth(0);
    } else {
      // Soft watercolor fallback interior if image failed to load
      this.fallbackBg = this.add.graphics();
      this.fallbackBg.setDepth(0);
      this.fallbackBg.fillStyle(0x3a2e28, 1);
      this.fallbackBg.fillRect(0, 0, this.roomWidth, this.roomHeight);
      this.fallbackBg.fillStyle(0x524034, 1);
      this.fallbackBg.fillRect(0, this.groundY - 24, this.roomWidth, this.roomHeight - this.groundY + 24);
      recordLastAction('cottage_interior texture missing — using fallback room');
    }

    // Subtle golden afternoon window light shafts
    const glow = this.add.graphics();
    glow.setDepth(1);
    glow.fillStyle(0xfff1c9, 0.08);
    glow.beginPath();
    glow.moveTo(this.imgX + this.imgW * 0.14, this.imgY + this.imgH * 0.15);
    glow.lineTo(this.imgX + this.imgW * 0.28, this.imgY + this.imgH * 0.15);
    glow.lineTo(this.imgX + this.imgW * 0.58, this.groundY + 40);
    glow.lineTo(this.imgX + this.imgW * 0.24, this.groundY + 40);
    glow.closePath();
    glow.fillPath();

    // Door exit soft rim glow
    this.doorGlow = this.add.graphics();
    this.doorGlow.setDepth(3);

    // Decoration layer drawn from saved cottageDecorations
    this.decorLayer = this.add.container(0, 0);
    this.decorLayer.setDepth(5);
    this.flowerGraphic = this.add.graphics();
    this.shelfGraphic = this.add.graphics();
    this.cushionGraphic = this.add.graphics();
    this.decorLayer.add([this.flowerGraphic, this.shelfGraphic, this.cushionGraphic]);

    // Subtle letter icons marking the two readable notes
    this.letterTeaBadge = this.createLetterMarker();
    this.letterShelfBadge = this.createLetterMarker();

    this.createInteractiveZones();
    this.positionRoomElements();
    this.redrawDecorations();

    // Gentle sunlit dust motes
    this.dustEmitter = this.add.particles(0, 0, 'mote_glow', {
      x: { min: this.imgX + this.imgW * 0.1, max: this.imgX + this.imgW * 0.62 },
      y: { min: this.imgY + this.imgH * 0.18, max: this.groundY - 40 },
      lifespan: { min: 3200, max: 5200 },
      speedX: { min: 4, max: 14 },
      speedY: { min: -6, max: 6 },
      scale: { start: 0.18, end: 0.36 },
      alpha: {
        onEmit: () => 0,
        onUpdate: (_p, _k, t) => Math.sin(t * Math.PI) * 0.45,
      },
      tint: 0xffefc9,
      frequency: 560,
      maxParticles: 10,
      blendMode: Phaser.BlendModes.ADD,
    });
    this.dustEmitter.setDepth(6);
    if (this.reducedMotion || this.paused) {
      this.dustEmitter.stop();
    }

    // Characters
    const startX = this.roomXFromNorm(this.initialNormX);
    this.nana = new Nana(
      this,
      startX,
      this.groundY,
      this.minWalkX(),
      this.maxWalkX(),
      () => gameBus.emit('audio:sfx', { kind: 'step' })
    );
    this.nana.setFacing(-1);

    this.lanlan = new Lanlan(
      this,
      Phaser.Math.Clamp(startX - 88, this.minWalkX(), this.maxWalkX()),
      this.groundY,
      this.minWalkX(),
      this.maxWalkX(),
      {
        onDirectClick: () => {
          if (this.paused || this.dialogueOpen || this.readingLetter) return;
          this.walkAndInteract('lanlan_pet');
        },
      }
    );
    this.lanlan.restoreState({
      hasGreeted: true,
      isNamed: this.lanlanNamed,
      nanaX: this.nana.x,
    });

    // Immediate tap-to-walk ripple
    this.tapRipple = this.add.graphics();
    this.tapRipple.setDepth(10);

    // Exact same tap-to-walk input as Rose Meadow
    this.groundPointerHandler = (
      pointer: Phaser.Input.Pointer,
      currentlyOver: Phaser.GameObjects.GameObject[]
    ) => {
      if (this.isShuttingDown || this.paused || this.dialogueOpen || this.readingLetter) return;
      if (currentlyOver && currentlyOver.length > 0) return;
      const domTarget = pointer.event?.target as HTMLElement | null;
      if (domTarget && domTarget !== this.game.canvas) return;
      recordLastAction('cottage:tap-ground');
      const targetX = Phaser.Math.Clamp(pointer.worldX, this.minWalkX(), this.maxWalkX());
      this.startTapWalk(targetX, null);
    };
    this.input.on('pointerdown', this.groundPointerHandler);

    // Camera clamped to cottage bounds
    this.cameras.main.setBounds(0, 0, this.roomWidth, viewH);
    this.cameras.main.setZoom(1);
    this.cameras.main.scrollX = Phaser.Math.Clamp(
      this.nana.x - viewW * 0.5,
      0,
      Math.max(0, this.roomWidth - viewW)
    );

    // Optional keyboard shortcuts with short-tap buffering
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
        if (this.paused || this.dialogueOpen || this.readingLetter) return;
        this.queuedKeyDir = -1;
        this.queuedKeyTimer = 0.16;
        this.walkTargetX = null;
        this.pendingInteract = null;
        this.standUpIfSitting();
        gameBus.emit('walk-hint:dismiss');
      };
      const queueRight = () => {
        if (this.paused || this.dialogueOpen || this.readingLetter) return;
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

    gameBus.emit('scene:ready', { location: 'little_cottage' });
    gameBus.emit('narration:flash', {
      text: COTTAGE_TEXT.arrivalNarration,
      durationMs: 4600,
    });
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
    this.hitZones.forEach(({ zone }) => {
      zone?.removeAllListeners();
    });
    this.hitZones = [];

    if (this.keys) {
      Object.values(this.keys).forEach((k) => k.removeAllListeners());
      this.keys = undefined;
    }
    this.input.keyboard?.removeAllListeners();
    this.input.keyboard?.removeAllKeys(true);

    this.tweens?.killAll();
    this.time?.removeAllEvents();

    if (this.dustEmitter && this.dustEmitter.active) {
      this.dustEmitter.stop(true);
      this.dustEmitter.destroy();
    }
    this.dustEmitter = null;

    this.nana?.destroy();
    this.nana = null;
    this.lanlan?.destroy();
    this.lanlan = null;

    this.bgImage = null;
    this.fallbackBg = null;
    this.decorLayer = null;
    this.flowerGraphic = null;
    this.shelfGraphic = null;
    this.cushionGraphic = null;
    this.letterTeaBadge = null;
    this.letterShelfBadge = null;
    this.doorGlow = null;
    this.tapRipple = null;
  }

  private computeLayout(viewW: number, viewH: number): void {
    const aspect = 16 / 9;
    this.roomHeight = viewH;
    this.imgH = viewH;
    this.imgW = Math.max(viewW, Math.round(viewH * aspect));
    this.roomWidth = this.imgW;
    this.imgX = 0;
    this.imgY = 0;
    this.groundY = Math.round(viewH * FLOOR_RATIO);
  }

  private edgePad(): number {
    return Math.min(32, Math.round(this.imgW * 0.025));
  }

  private minWalkX(): number {
    return this.imgX + this.edgePad();
  }

  private maxWalkX(): number {
    return this.imgX + Math.max(this.edgePad(), this.imgW - this.edgePad());
  }

  private roomXFromNorm(u: number): number {
    return Phaser.Math.Clamp(this.imgX + this.imgW * u, this.minWalkX(), this.maxWalkX());
  }

  private normXFromWorld(x: number): number {
    return Phaser.Math.Clamp((x - this.imgX) / Math.max(1, this.imgW), 0.02, 0.98);
  }

  private createLetterMarker(): Phaser.GameObjects.Container {
    const c = this.add.container(0, 0);
    c.setDepth(8);
    const halo = this.add.circle(0, 0, 15, 0xfdf2d0, 0.35);
    const env = this.add.graphics();
    env.fillStyle(0xfbf3e1, 0.98);
    env.lineStyle(1.4, 0x7a96ba, 0.9);
    env.fillRoundedRect(-10, -7, 20, 14, 3);
    env.strokeRoundedRect(-10, -7, 20, 14, 3);
    env.beginPath();
    env.moveTo(-9, -6);
    env.lineTo(0, 1);
    env.lineTo(9, -6);
    env.strokePath();
    env.fillStyle(0x88b4e3, 0.95);
    env.fillCircle(0, 0.5, 2.2);
    c.add([halo, env]);
    return c;
  }

  private createInteractiveZones(): void {
    this.hitZones = this.spots.map((spot) => {
      const zone = this.add.zone(0, 0, spot.w, spot.h).setInteractive({ useHandCursor: true });
      zone.setDepth(9);
      zone.on(
        'pointerdown',
        (_p: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
          event?.stopPropagation();
          if (this.paused || this.dialogueOpen || this.readingLetter) return;
          this.walkAndInteract(spot.kind);
        }
      );
      return { kind: spot.kind, zone };
    });
  }

  private positionRoomElements(): void {
    const pos = (u: number, v: number) => ({
      x: this.imgX + this.imgW * u,
      y: this.imgY + this.imgH * v,
    });

    this.spots.forEach((spot, idx) => {
      const p = pos(spot.u, spot.v);
      const entry = this.hitZones[idx];
      if (entry) {
        entry.zone.setPosition(p.x, p.y);
      }
      if (spot.kind === 'cottage_letter_tea' && this.letterTeaBadge) {
        this.letterTeaBadge.setPosition(p.x, p.y - 12);
      } else if (spot.kind === 'cottage_letter_shelf' && this.letterShelfBadge) {
        this.letterShelfBadge.setPosition(p.x, p.y);
      } else if (spot.kind === 'cottage_exit' && this.doorGlow) {
        this.doorGlow.clear();
        this.doorGlow.lineStyle(2, 0xd8ecff, 0.45);
        this.doorGlow.strokeRoundedRect(p.x - 36, p.y - 90, 72, 180, 6);
      }
    });
  }

  private redrawDecorations(): void {
    if (!this.flowerGraphic || !this.shelfGraphic || !this.cushionGraphic) return;
    const px = (u: number) => this.imgX + this.imgW * u;
    const py = (v: number) => this.imgY + this.imgH * v;

    // 1. Flowers slot (window sill vase)
    this.flowerGraphic.clear();
    const fx = px(0.145);
    const fy = py(0.685);
    if (this.decorations.flowers !== 'none') {
      // Soft porcelain vase
      this.flowerGraphic.fillStyle(0xeaf2fb, 0.96);
      this.flowerGraphic.lineStyle(1.4, 0x5c799b, 0.72);
      this.flowerGraphic.fillRoundedRect(fx - 10, fy - 24, 20, 26, 8);
      this.flowerGraphic.strokeRoundedRect(fx - 10, fy - 24, 20, 26, 8);
      this.flowerGraphic.fillStyle(0xa8c8eb, 0.75);
      this.flowerGraphic.fillRoundedRect(fx - 7, fy - 28, 14, 6, 3);

      // Stems
      this.flowerGraphic.lineStyle(2, 0x547d6b, 0.9);
      this.flowerGraphic.beginPath();
      this.flowerGraphic.moveTo(fx, fy - 24);
      this.flowerGraphic.lineTo(fx - 9, fy - 48);
      this.flowerGraphic.moveTo(fx, fy - 24);
      this.flowerGraphic.lineTo(fx, fy - 54);
      this.flowerGraphic.moveTo(fx, fy - 24);
      this.flowerGraphic.lineTo(fx + 9, fy - 46);
      this.flowerGraphic.strokePath();

      const bloomColor =
        this.decorations.flowers === 'blue_roses'
          ? 0x7cb5ed
          : this.decorations.flowers === 'white_peonies'
          ? 0xfdf8ee
          : 0xb7a7e2;
      const coreColor =
        this.decorations.flowers === 'blue_roses'
          ? 0xe8f4ff
          : this.decorations.flowers === 'white_peonies'
          ? 0xf2dce4
          : 0xebe6fa;

      const blooms = [
        [fx - 9, fy - 48, 8],
        [fx, fy - 54, 9.5],
        [fx + 9, fy - 46, 8],
      ];
      const fg = this.flowerGraphic;
      blooms.forEach(([bx, by, br]) => {
        fg.fillStyle(bloomColor, 0.98);
        fg.fillCircle(bx, by, br);
        fg.fillStyle(coreColor, 0.92);
        fg.fillCircle(bx - 1, by - 1, br * 0.45);
      });
    } else {
      // Gentle dotted placement shimmer hint
      this.flowerGraphic.lineStyle(1.4, 0xd8ecff, 0.65);
      this.flowerGraphic.strokeCircle(fx, fy - 14, 14);
    }

    // 2. Shelf object slot (middle bookshelf niche)
    this.shelfGraphic.clear();
    const sx = px(0.505);
    const sy = py(0.375);
    if (this.decorations.shelfObject === 'tea_tin') {
      this.shelfGraphic.fillStyle(0x5d8ec2, 0.98);
      this.shelfGraphic.lineStyle(1.4, 0x2f4d73, 0.7);
      this.shelfGraphic.fillRoundedRect(sx - 11, sy - 24, 22, 26, 4);
      this.shelfGraphic.strokeRoundedRect(sx - 11, sy - 24, 22, 26, 4);
      this.shelfGraphic.fillStyle(0xedf4fc, 0.92);
      this.shelfGraphic.fillRoundedRect(sx - 12, sy - 29, 24, 7, 3);
      this.shelfGraphic.fillCircle(sx, sy - 11, 5);
    } else if (this.decorations.shelfObject === 'music_box') {
      this.shelfGraphic.fillStyle(0xe5edf7, 0.98);
      this.shelfGraphic.lineStyle(1.4, 0x627c9e, 0.8);
      this.shelfGraphic.fillRoundedRect(sx - 14, sy - 18, 28, 18, 4);
      this.shelfGraphic.strokeRoundedRect(sx - 14, sy - 18, 28, 18, 4);
      this.shelfGraphic.fillStyle(0x88b4e3, 0.95);
      this.shelfGraphic.fillCircle(sx, sy - 24, 7);
      this.shelfGraphic.fillStyle(0xe5edf7, 0.95);
      this.shelfGraphic.fillCircle(sx + 2.5, sy - 25.5, 5.5);
    } else if (this.decorations.shelfObject === 'snowglobe') {
      this.shelfGraphic.fillStyle(0x8b6f5c, 0.96);
      this.shelfGraphic.fillRoundedRect(sx - 12, sy - 7, 24, 8, 3);
      this.shelfGraphic.fillStyle(0xd8ecff, 0.72);
      this.shelfGraphic.lineStyle(1.4, 0xeef6ff, 0.95);
      this.shelfGraphic.fillCircle(sx, sy - 20, 14);
      this.shelfGraphic.strokeCircle(sx, sy - 20, 14);
      this.shelfGraphic.fillStyle(0x7eb6ed, 0.95);
      this.shelfGraphic.fillCircle(sx, sy - 17, 5);
      this.shelfGraphic.fillStyle(0xffffff, 0.9);
      this.shelfGraphic.fillCircle(sx - 5, sy - 24, 2);
      this.shelfGraphic.fillCircle(sx + 6, sy - 21, 1.5);
    } else {
      this.shelfGraphic.lineStyle(1.4, 0xd8ecff, 0.6);
      this.shelfGraphic.strokeCircle(sx, sy - 12, 13);
    }

    // 3. Cushion slot (cozy armchair seat)
    this.cushionGraphic.clear();
    const cx = px(0.725);
    const cy = py(0.655);
    if (this.decorations.cushion !== 'none') {
      const fill =
        this.decorations.cushion === 'sky_silk'
          ? 0x9bc7eb
          : this.decorations.cushion === 'blush_floral'
          ? 0xebc5d2
          : 0xf4ebd9;
      const trim =
        this.decorations.cushion === 'sky_silk'
          ? 0xe8f4ff
          : this.decorations.cushion === 'blush_floral'
          ? 0xc97e96
          : 0xc2b093;
      this.cushionGraphic.fillStyle(fill, 0.98);
      this.cushionGraphic.lineStyle(1.6, trim, 0.95);
      this.cushionGraphic.fillRoundedRect(cx - 22, cy - 16, 44, 30, 10);
      this.cushionGraphic.strokeRoundedRect(cx - 22, cy - 16, 44, 30, 10);
      this.cushionGraphic.fillStyle(trim, 0.65);
      this.cushionGraphic.fillCircle(cx, cy - 1, 3.2);
    } else {
      this.cushionGraphic.lineStyle(1.4, 0xd8ecff, 0.65);
      this.cushionGraphic.strokeCircle(cx, cy - 2, 14);
    }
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
          if (this.dustEmitter?.active) this.dustEmitter.pause();
        } else {
          this.interactCooldown = 0;
          this.queuedKeyDir = 0;
          this.queuedKeyTimer = 0;
          if (!this.reducedMotion && this.dustEmitter?.active) {
            this.dustEmitter.resume();
            this.dustEmitter.start();
          }
        }
      }),
      gameBus.on('scene:reduced-motion', ({ enabled }) => {
        if (this.isShuttingDown) return;
        this.reducedMotion = enabled;
        if (this.dustEmitter?.active) {
          if (enabled) this.dustEmitter.stop();
          else if (!this.paused) this.dustEmitter.start();
        }
      }),
      gameBus.on('cottage:decor-changed', (nextDecor) => {
        if (this.isShuttingDown) return;
        recordLastAction('cottage:decor-changed');
        this.decorations = { ...nextDecor };
        this.redrawDecorations();
        gameBus.emit('audio:sfx', { kind: 'chime' });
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
        this.interactCooldown = 0.08;
        this.walkTargetX = null;
        this.pendingInteract = null;
        if (tag !== 'cottage_reading' && !this.readingLetter) {
          this.nana.setState('idle');
        }
      })
    );
  }

  private emitSaveSnapshot(reason: 'auto' | 'manual' | 'return_welcome' | 'travel'): void {
    if (this.isShuttingDown || !this.nana) return;
    gameBus.emit('save:snapshot', {
      location: 'little_cottage',
      cottageNanaX: this.normXFromWorld(this.nana.x),
      lanlanGreeted: this.lanlanGreeted,
      lanlanNamed: this.lanlanNamed,
      blueRoseDiscovered: this.blueRoseDiscovered,
      cottageReadingDone: this.cottageReadingDone,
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

  private spotWorldX(kind: InteractableKind): number {
    if (kind === 'lanlan_pet') return this.lanlan?.x ?? this.nana?.x ?? 0;
    const found = this.spots.find((s) => s.kind === kind);
    return found ? this.roomXFromNorm(found.u) : (this.nana?.x ?? 0);
  }

  private walkAndInteract(kind: InteractableKind): void {
    if (this.isShuttingDown || !kind || !this.nana) return;
    recordLastAction(`cottage:walkAndInteract:${kind}`);
    if (kind === 'cottage_reading' && this.nana.state === 'sit') {
      this.standUpIfSitting();
      return;
    }
    const targetObjX = this.spotWorldX(kind);
    const reach = kind === 'cottage_exit' ? 88 : 96;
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
    recordLastAction(`cottage:interact:${kind}`);

    if (kind === 'cottage_letter_tea' || kind === 'cottage_letter_shelf') {
      this.readingLetter = true;
      this.cottageLettersRead.add(kind);
      this.nana.setState('read_letter');
      gameBus.emit('audio:sfx', { kind: 'paper' });
      gameBus.emit('cottage:open-letter', { letterId: kind });
    } else if (kind === 'cottage_reading') {
      this.nana.x = this.roomXFromNorm(0.255);
      this.nana.setFacing(1);
      this.nana.setState('sit');
      gameBus.emit('state:nana-sitting', true);
      gameBus.emit('audio:sfx', { kind: 'sit' });
      if (!this.cottageReadingDone) {
        this.cottageReadingDone = true;
        this.emitSaveSnapshot('auto');
      }
      this.dialogueOpen = true;
      gameBus.emit('prompt:change', null);
      gameBus.emit('dialogue:open', { lines: COTTAGE_READING_DIALOGUE, tag: 'cottage_reading' });
    } else if (kind === 'cottage_flowers' || kind === 'cottage_shelf' || kind === 'cottage_cushion') {
      const slot: DecorationSlot =
        kind === 'cottage_flowers'
          ? 'flowers'
          : kind === 'cottage_shelf'
          ? 'shelfObject'
          : 'cushion';
      gameBus.emit('audio:sfx', { kind: 'chime' });
      gameBus.emit('cottage:open-decor', { slot });
    } else if (kind === 'cottage_exit') {
      this.emitSaveSnapshot('travel');
      this.isShuttingDown = true;
      gameBus.emit('audio:sfx', { kind: 'doorway' });
      gameBus.emit('cottage:exit-request');
    } else if (kind === 'lanlan_pet') {
      this.lanlan?.triggerHappyPet();
      const letters = Array.from(this.cottageLettersRead);
      this.dialogueOpen = true;
      gameBus.emit('audio:sfx', { kind: 'fox' });
      gameBus.emit('prompt:change', null);
      if (letters.length < 2) {
        gameBus.emit('dialogue:open', {
          lines: [
            {
              id: 'lanlan-starlight-hint',
              speaker: 'lanlan',
              name: this.lanlanNamed ? 'Lanlan 蓝蓝' : 'Little Blue Fox',
              text: getLanlanStarlightHint(letters),
            },
          ],
          tag: 'lanlan_pet',
        });
      } else {
        const lines = LANLAN_DIALOGUE.petReactions;
        const chosen = lines[Math.floor(Math.random() * lines.length)];
        gameBus.emit('dialogue:open', { lines: [chosen], tag: 'lanlan_pet' });
      }
    }
  }

  private handleInteractPress(): void {
    if (this.isShuttingDown || !this.nana || this.paused || this.interactCooldown > 0 || this.dialogueOpen || this.readingLetter) return;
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
    if (this.isShuttingDown || !this.nana || this.paused || this.dialogueOpen || this.readingLetter) {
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
      nextKind = 'cottage_reading';
      label = COTTAGE_TEXT.prompts.readingStand;
    } else {
      let bestDist = 86;
      for (const spot of this.spots) {
        const d = Math.abs(this.nana.x - this.roomXFromNorm(spot.u));
        if (d < bestDist) {
          bestDist = d;
          nextKind = spot.kind;
          label = spot.label;
        }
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

  private handleResize(gameSize: Phaser.Structs.Size): void {
    if (this.isShuttingDown || !this.nana || !this.lanlan) return;
    const newW = Math.max(320, gameSize.width);
    const newH = Math.max(320, gameSize.height);
    const oldNorm = this.normXFromWorld(this.nana.x);
    const oldLanlanNorm = this.normXFromWorld(this.lanlan.x);
    const oldWalkNorm =
      this.walkTargetX !== null ? this.normXFromWorld(this.walkTargetX) : null;
    this.computeLayout(newW, newH);
    if (this.bgImage?.active) {
      this.bgImage.setPosition(this.imgX + this.imgW * 0.5, this.imgY + this.imgH * 0.5);
      this.bgImage.setDisplaySize(this.imgW, this.imgH);
    }
    if (this.fallbackBg?.active) {
      this.fallbackBg.clear();
      this.fallbackBg.fillStyle(0x3a2e28, 1);
      this.fallbackBg.fillRect(0, 0, this.roomWidth, this.roomHeight);
      this.fallbackBg.fillStyle(0x524034, 1);
      this.fallbackBg.fillRect(0, this.groundY - 24, this.roomWidth, this.roomHeight - this.groundY + 24);
    }
    this.positionRoomElements();
    this.redrawDecorations();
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

    const locked = this.dialogueOpen || this.readingLetter;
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
