import Phaser from 'phaser';
import { Lanlan } from '../characters/Lanlan';
import { Nana } from '../characters/Nana';
import { getLanlanCottageHint } from '../data/cottage';
import {
  BENCH_DIALOGUE,
  BLUE_ROSE_DIALOGUE,
  INTERACTION_PROMPTS,
  LANLAN_DIALOGUE,
  SCENE_TEXT,
} from '../data/dialogue';
import { SECRET_GARDEN_TEXT } from '../data/secretGarden';
import { recordLastAction, setCrashContext } from '../systems/crashReporter';
import { gameBus, InteractableKind, TravelPayload } from '../systems/gameBus';
import {
  applyParticleLowPerf,
  registerStorybookParticleTextures,
  setParticlesPaused,
  spawnAmbientStarlight,
  spawnMeadowPetals,
} from '../systems/particles';

const WORLD_WIDTH = 2560;
const BASE_HEIGHT = 720;
const GROUND_RATIO = 0.73;
const EDGE_PAD = 32;

export class RoseMeadowScene extends Phaser.Scene {
  private nana!: Nana;
  private lanlan!: Lanlan;

  private groundY = BASE_HEIGHT * GROUND_RATIO;
  private doorwayX = 240;
  private benchX = 1140;
  private blueRoseX = 1860;

  private blueRoseContainer: Phaser.GameObjects.Container | null = null;
  private blueRoseGlow: Phaser.GameObjects.Ellipse | null = null;
  private blueRoseSparkles: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private petalEmitters: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  private starlightEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private blueRoseDiscovered = false;
  private secretGardenUnlocked = false;
  private secretGardenEntered = false;
  private benchHit: Phaser.GameObjects.Zone | null = null;
  private gardenEntranceHit: Phaser.GameObjects.Zone | null = null;
  private pawprintTrail: Phaser.GameObjects.Graphics | null = null;
  private gardenArchGlow: Phaser.GameObjects.Graphics | null = null;
  private readonly gardenEntranceX = 2320;
  private isShuttingDown = false;
  private groundPointerHandler?: (
    pointer: Phaser.Input.Pointer,
    currentlyOver: Phaser.GameObjects.GameObject[]
  ) => void;

  private keys?: {
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    e: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
  };

  private touchMoveDir: -1 | 0 | 1 = 0;
  private queuedKeyDir: -1 | 0 | 1 = 0;
  private queuedKeyTimer = 0;
  private walkTargetX: number | null = null;
  private pendingInteract: 'lanlan_tag' | 'lanlan_pet' | 'blue_rose' | 'bench' | 'garden_entrance' | null = null;
  private activePromptKind: InteractableKind = null;
  private lastPromptLabel = '';
  private dialogueOpen = false;
  private nameTagOpen = false;
  private readingLetter = false;
  private paused = false;
  private reducedMotion = false;
  private sceneEntered = false;
  private interactCooldown = 0;
  private hintDismissed = false;
  private tapRipple!: Phaser.GameObjects.Graphics;
  private tapRippleAge = 1;
  private tapRippleX = 0;
  private rippleCleared = true;
  private fpsEmitTimer = 0;
  private lowFpsDuration = 0;
  private lowPerfEnabled = false;
  private cameraFocusTarget: { x: number; y: number } | null = null;
  private cameraZoomTarget = 1;
  private unsubscribers: Array<() => void> = [];
  private doorwayGlow!: Phaser.GameObjects.Graphics;
  private decorativeTime = 0;
  private swayingBushes: Array<{ g: Phaser.GameObjects.Graphics; phase: number; x: number; y: number }> = [];

  private bgSkyGroup!: Phaser.GameObjects.Container;
  private bgHillsGroup!: Phaser.GameObjects.Container;
  private foregroundLayer!: Phaser.GameObjects.Container;

  private initData: TravelPayload | null = null;

  constructor() {
    super('RoseMeadowScene');
  }

  init(data?: TravelPayload): void {
    this.initData = data && typeof data.nanaX === 'number' ? data : null;
    this.swayingBushes = [];
    this.petalEmitters = [];
    this.starlightEmitter = null;
    this.blueRoseDiscovered = false;
    this.sceneEntered = false;
    this.paused = false;
    this.hintDismissed = false;
    this.dialogueOpen = false;
    this.nameTagOpen = false;
    this.readingLetter = false;
    this.interactCooldown = 0;
    this.walkTargetX = null;
    this.pendingInteract = null;
    this.queuedKeyDir = 0;
    this.queuedKeyTimer = 0;
    this.activePromptKind = null;
    this.lastPromptLabel = '';
    this.cameraFocusTarget = null;
    this.cameraZoomTarget = 1;
    this.rippleCleared = true;
    this.tapRippleAge = 1;
    this.isShuttingDown = false;
    this.blueRoseContainer = null;
    this.blueRoseGlow = null;
    this.blueRoseSparkles = null;
    this.benchHit = null;
    this.gardenEntranceHit = null;
    this.pawprintTrail = null;
    this.gardenArchGlow = null;
    this.secretGardenUnlocked = Boolean(data?.secretGardenUnlocked);
    this.secretGardenEntered = Boolean(data?.secretGardenEntered);
    setCrashContext('RoseMeadowScene', 'init');
  }

  create(): void {
    setCrashContext('RoseMeadowScene', 'create');
    const viewW = this.scale.width;
    const viewH = this.scale.height;
    this.groundY = Math.round(viewH * GROUND_RATIO);

    registerStorybookParticleTextures(this);

    // 1. Parallax watercolor sky & backdrop
    this.buildParallaxBackground(viewW, viewH);

    // 2. Meadow foreground scenery, path, doorway, bench, lantern, roses
    this.buildMeadowForeground(viewH);

    // 3. Drifting watercolor petals & ambient starlight motes
    this.petalEmitters = spawnMeadowPetals(this, WORLD_WIDTH, viewH);
    this.starlightEmitter = spawnAmbientStarlight(this, WORLD_WIDTH, this.groundY);

    // 4. Characters
    this.nana = new Nana(
      this,
      this.doorwayX + 55,
      this.groundY,
      EDGE_PAD,
      WORLD_WIDTH - EDGE_PAD,
      () => gameBus.emit('audio:sfx', { kind: 'step' })
    );

    this.lanlan = new Lanlan(
      this,
      820,
      this.groundY,
      EDGE_PAD,
      WORLD_WIDTH - EDGE_PAD,
      {
        onFirstNotice: () => {
          gameBus.emit('audio:sfx', { kind: 'fox' });
        },
        onReachGreeting: () => {
          this.openDialogue(LANLAN_DIALOGUE.firstGreeting, 'lanlan_greet');
        },
        onDirectClick: (part) => {
          if (
            !this.sceneEntered ||
            this.paused ||
            this.dialogueOpen ||
            this.nameTagOpen ||
            this.readingLetter
          ) {
            return;
          }
          const resolved: 'lanlan_tag' | 'lanlan_pet' =
            part === 'tag' || !this.lanlan.isNamed ? 'lanlan_tag' : 'lanlan_pet';
          this.walkAndInteract(resolved);
        },
      }
    );

    // Subtle tap-to-walk ground ripple
    this.tapRipple = this.add.graphics();
    this.tapRipple.setDepth(10);

    // Tap or click anywhere on the canvas ground to walk there (release does NOT stop her)
    this.groundPointerHandler = (
      pointer: Phaser.Input.Pointer,
      currentlyOver: Phaser.GameObjects.GameObject[]
    ) => {
      if (
        this.isShuttingDown ||
        !this.sceneEntered ||
        this.paused ||
        this.dialogueOpen ||
        this.nameTagOpen ||
        this.readingLetter
      ) {
        return;
      }
      if (currentlyOver && currentlyOver.length > 0) {
        return;
      }
      // Never move Nana when the tap originated on an HTML UI button/overlay
      const domTarget = pointer.event?.target as HTMLElement | null;
      if (domTarget && domTarget !== this.game.canvas) {
        return;
      }
      recordLastAction('meadow:tap-ground');
      const targetX = Phaser.Math.Clamp(pointer.worldX, EDGE_PAD, WORLD_WIDTH - EDGE_PAD);
      this.startTapWalk(targetX, null);
    };
    this.input.on('pointerdown', this.groundPointerHandler);

    // 5. Camera setup — smoothly follows Nana and clamps cleanly to scene edges
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, viewH);
    this.cameras.main.setScroll(0, 0);
    this.cameras.main.setZoom(1);

    // 6. Keyboard controls (optional shortcuts with short-tap buffering so no press is lost)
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
        if (!this.sceneEntered || this.paused || this.dialogueOpen || this.nameTagOpen || this.readingLetter) return;
        this.queuedKeyDir = -1;
        this.queuedKeyTimer = 0.16;
        this.walkTargetX = null;
        this.pendingInteract = null;
        this.standUpIfSitting();
        this.dismissHintOnce();
      };
      const queueRight = () => {
        if (!this.sceneEntered || this.paused || this.dialogueOpen || this.nameTagOpen || this.readingLetter) return;
        this.queuedKeyDir = 1;
        this.queuedKeyTimer = 0.16;
        this.walkTargetX = null;
        this.pendingInteract = null;
        this.standUpIfSitting();
        this.dismissHintOnce();
      };
      this.keys.left.on('down', queueLeft);
      this.keys.a.on('down', queueLeft);
      this.keys.right.on('down', queueRight);
      this.keys.d.on('down', queueRight);
      this.keys.e.on('down', () => this.handleInteractPress());
      this.keys.space.on('down', () => this.handleInteractPress());
    }

    // 7. React -> Phaser event bridge
    this.bindBusEvents();

    // 8. Responsive resize handling
    this.scale.on('resize', this.handleResize, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanupScene, this);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.cleanupScene, this);

    // Apply travel payload if arriving back from Little Cottage
    if (this.initData) {
      this.sceneEntered = true;
      this.paused = this.initData.paused ?? false;
      this.reducedMotion = this.initData.reducedMotion ?? false;
      this.blueRoseDiscovered = this.initData.blueRoseDiscovered ?? false;
      if (typeof this.initData.nanaX === 'number') {
        this.nana.x = Phaser.Math.Clamp(this.initData.nanaX, EDGE_PAD, WORLD_WIDTH - EDGE_PAD);
      }
      this.lanlan.restoreState({
        hasGreeted: Boolean(this.initData.lanlanGreeted || this.initData.lanlanNamed),
        isNamed: Boolean(this.initData.lanlanNamed),
        nanaX: this.nana.x,
      });
      this.applySecretGardenEntranceState();
      const cam = this.cameras.main;
      const maxScrollX = Math.max(0, WORLD_WIDTH - cam.width);
      cam.scrollX = Phaser.Math.Clamp(this.nana.x + 90 - cam.width * 0.5, 0, maxScrollX);
      if (this.paused || this.reducedMotion) {
        setParticlesPaused(
          this.petalEmitters,
          this.starlightEmitter,
          this.blueRoseSparkles,
          this.paused,
          this.reducedMotion,
          this.lowPerfEnabled
        );
      }
    } else {
      this.applySecretGardenEntranceState();
    }

    gameBus.emit('scene:ready', { location: 'rose_meadow' });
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
    if (this.keys) {
      Object.values(this.keys).forEach((k) => k.removeAllListeners());
      this.keys = undefined;
    }
    this.input.keyboard?.removeAllListeners();
    this.input.keyboard?.removeAllKeys(true);

    this.tweens?.killAll();
    this.time?.removeAllEvents();

    this.petalEmitters.forEach((em) => {
      if (em?.active) {
        em.stop(true);
        em.destroy();
      }
    });
    this.petalEmitters = [];

    if (this.starlightEmitter?.active) {
      this.starlightEmitter.stop(true);
      this.starlightEmitter.destroy();
    }
    this.starlightEmitter = null;

    if (this.blueRoseSparkles?.active) {
      this.blueRoseSparkles.stop(true);
      this.blueRoseSparkles.destroy();
    }
    this.blueRoseSparkles = null;

    this.swayingBushes = [];
    this.blueRoseContainer = null;
    this.blueRoseGlow = null;
    this.benchHit?.removeAllListeners();
    this.benchHit = null;
    this.gardenEntranceHit?.removeAllListeners();
    this.gardenEntranceHit = null;
    this.pawprintTrail = null;
    this.gardenArchGlow = null;

    this.nana?.destroy();
    this.lanlan?.destroy();
  }

  private buildParallaxBackground(viewW: number, viewH: number): void {
    // Deep fallback twilight gradient behind textures
    const baseGrad = this.add.graphics();
    baseGrad.fillGradientStyle(0x0f1f3d, 0x0f1f3d, 0x3b5882, 0x324b73, 1);
    baseGrad.fillRect(0, 0, WORLD_WIDTH, viewH);
    baseGrad.setScrollFactor(0);
    baseGrad.setDepth(0);

    this.bgSkyGroup = this.add.container(0, 0);
    this.bgSkyGroup.setScrollFactor(0.1, 0);
    this.bgSkyGroup.setDepth(1);

    if (this.textures.exists('meadow_sky')) {
      const texObj = this.textures.get('meadow_sky');
      const tex = texObj && texObj.key !== '__MISSING' ? texObj.getSourceImage() : null;
      if (tex && tex.width > 0 && tex.height > 0) {
        const aspect = tex.width / tex.height;
        const targetH = Math.max(viewH * 0.92, 520);
        const tileW = Math.max(targetH * aspect, viewW * 0.95);

        for (let i = 0; i < 3; i++) {
          const img = this.add.image(i * tileW + tileW * 0.5, targetH * 0.48, 'meadow_sky');
          img.setDisplaySize(tileW + 4, targetH);
          if (i % 2 === 1) img.setFlipX(true); // Mirror alternating tiles for seamless edges
          img.setAlpha(0.96);
          this.bgSkyGroup.add(img);
        }
      }
    }

    // Mid-distance watercolor hills + pavilion + weeping willows
    this.bgHillsGroup = this.add.container(0, 0);
    this.bgHillsGroup.setScrollFactor(0.34, 0);
    this.bgHillsGroup.setDepth(2);

    if (this.textures.exists('meadow_backdrop')) {
      const texObj = this.textures.get('meadow_backdrop');
      const tex = texObj && texObj.key !== '__MISSING' ? texObj.getSourceImage() : null;
      if (tex && tex.width > 0 && tex.height > 0) {
        const aspect = tex.width / tex.height;
        const targetH = Math.max(viewH * 0.88, 520);
        const tileW = Math.max(targetH * aspect, 1080);

        for (let i = 0; i < 3; i++) {
          const img = this.add.image(i * tileW + tileW * 0.5, viewH - targetH * 0.46, 'meadow_backdrop');
          img.setDisplaySize(tileW + 6, targetH);
          if (i % 2 === 1) img.setFlipX(true);
          img.setAlpha(0.9);
          this.bgHillsGroup.add(img);
        }
      }
    }

    // Soft atmospheric twilight mist ribbon separating distant backdrop from walkable path
    const mist = this.add.graphics();
    mist.fillGradientStyle(0xbfd6f0, 0xbfd6f0, 0x20375b, 0x20375b, 0.0, 0.0, 0.32, 0.32);
    mist.fillRect(0, viewH * 0.44, WORLD_WIDTH, viewH * 0.36);
    mist.setScrollFactor(0.45, 0);
    mist.setDepth(3);
  }

  private buildMeadowForeground(viewH: number): void {
    this.foregroundLayer = this.add.container(0, 0);
    this.foregroundLayer.setDepth(7);

    // 1. Soft watercolor rolling back-meadow hill behind the path
    const backHill = this.add.graphics();
    backHill.fillStyle(0x314c70, 0.58);
    backHill.beginPath();
    backHill.moveTo(0, viewH);
    for (let x = 0; x <= WORLD_WIDTH; x += 120) {
      const y = this.groundY - 72 + Math.sin(x * 0.0034) * 26 + Math.cos(x * 0.008) * 10;
      backHill.lineTo(x, y);
    }
    backHill.lineTo(WORLD_WIDTH, viewH);
    backHill.closePath();
    backHill.fillPath();
    this.foregroundLayer.add(backHill);

    // 2. Ground turf base with soft twilight watercolor wash
    const ground = this.add.graphics();
    ground.fillGradientStyle(0x4f7191, 0x4b6e8e, 0x162742, 0x13223a, 0.96, 0.96, 1, 1);
    ground.fillRect(0, this.groundY - 14, WORLD_WIDTH, viewH - this.groundY + 60);

    // Soft pale-blue moonlight rim along the meadow edge
    ground.lineStyle(3, 0xc9dff6, 0.42);
    ground.beginPath();
    ground.moveTo(0, this.groundY - 12);
    for (let x = 0; x <= WORLD_WIDTH; x += 80) {
      ground.lineTo(x, this.groundY - 12 + Math.sin(x * 0.011) * 3.5);
    }
    ground.strokePath();
    this.foregroundLayer.add(ground);

    // 3. Soft stepping stone garden path
    const stones = this.add.graphics();
    for (let x = 90; x < WORLD_WIDTH - 90; x += 78) {
      const w = 52 + ((x * 7) % 18);
      const h = 11 + ((x * 3) % 5);
      const offsetY = Math.sin(x * 0.019) * 3;
      stones.fillStyle(0xdde8f2, 0.48);
      stones.fillEllipse(x, this.groundY + 6 + offsetY, w, h);
      stones.lineStyle(1, 0x263a5a, 0.16);
      stones.strokeEllipse(x, this.groundY + 6 + offsetY, w, h);
    }
    this.foregroundLayer.add(stones);

    // 4. Fading glowing silver doorway arch where Nana entered
    this.doorwayGlow = this.add.graphics();
    this.doorwayGlow.setPosition(this.doorwayX, this.groundY);
    this.drawDoorwayArch();
    this.foregroundLayer.add(this.doorwayGlow);

    // 5. Quiet garden bench + drooping willow + warm lantern
    this.drawGardenBench(this.benchX, this.groundY);
    this.drawGardenLantern(620, this.groundY);
    this.drawGardenLantern(1480, this.groundY);
    this.drawGardenLantern(2190, this.groundY);

    // 6. Decorative rose bushes (powder blue, lavender, ivory, soft blush)
    const bushSpots = [
      340, 490, 680, 960, 1280, 1410, 1610, 1740, 2000, 2120, 2320, 2430,
    ];
    bushSpots.forEach((bx, idx) => {
      const g = this.add.graphics();
      g.setPosition(bx, this.groundY - 4);
      const palette = [0x9ec8f0, 0xc9c2ea, 0xeef4fc, 0xecd0dc];
      this.drawRoseBush(g, palette[idx % palette.length], idx);
      this.foregroundLayer.add(g);
      this.swayingBushes.push({ g, phase: idx * 0.9, x: bx, y: this.groundY - 4 });
    });

    // 7. Gentle wooden sign / arch beyond the clearing hinting the Secret Garden
    this.drawDistantRoseArch(this.gardenEntranceX, this.groundY);
    this.buildSecretGardenEntrance();

    // 8. THE ONE special sparkling interactable Blue Rose
    this.buildSpecialBlueRose(this.blueRoseX, this.groundY);

    // 9. Soft foreground grass silhouettes along very bottom edge for storybook depth
    const fgGrass = this.add.graphics();
    fgGrass.setDepth(19);
    fgGrass.fillStyle(0x101d35, 0.72);
    for (let x = 0; x < WORLD_WIDTH; x += 26) {
      const h = 18 + Math.sin(x * 0.08) * 10 + (x % 3) * 6;
      fgGrass.beginPath();
      fgGrass.moveTo(x - 10, viewH + 4);
      fgGrass.lineTo(x - 3, viewH - h * 0.72);
      fgGrass.lineTo(x - 1, viewH - h);
      fgGrass.lineTo(x + 2, viewH - h * 0.55);
      fgGrass.lineTo(x + 6, viewH + 4);
      fgGrass.closePath();
      fgGrass.fillPath();
    }
  }

  private drawDoorwayArch(): void {
    const g = this.doorwayGlow;
    g.clear();
    // Ethereal glowing arch fading into the meadow mist
    g.fillStyle(0xdcf0ff, 0.14);
    g.beginPath();
    g.arc(0, -104, 48, Math.PI, 0, false);
    g.lineTo(48, 0);
    g.lineTo(-48, 0);
    g.closePath();
    g.fillPath();

    g.fillStyle(0xf2f8ff, 0.22);
    g.beginPath();
    g.arc(0, -102, 34, Math.PI, 0, false);
    g.lineTo(34, 0);
    g.lineTo(-34, 0);
    g.closePath();
    g.fillPath();

    // Delicate silver-blue wrought arch frame
    g.lineStyle(2.5, 0xd8ebff, 0.65);
    g.beginPath();
    g.arc(0, -104, 49, Math.PI, 0, false);
    g.moveTo(-49, -104);
    g.lineTo(-49, 2);
    g.moveTo(49, -104);
    g.lineTo(49, 2);
    g.strokePath();

    // Tiny blue roses twining around the doorway arch
    const roseCoords = [
      [-49, -68],
      [-45, -108],
      [-18, -148],
      [20, -146],
      [46, -102],
      [49, -56],
    ];
    roseCoords.forEach(([rx, ry]) => {
      g.fillStyle(0x9bc7f2, 0.9);
      g.fillCircle(rx, ry, 6);
      g.fillStyle(0xe8f3ff, 0.9);
      g.fillCircle(rx - 1, ry - 1, 2.5);
    });
  }

  private drawGardenBench(x: number, y: number): void {
    const g = this.add.graphics();
    g.setPosition(x, y);

    // Subtle soft bench shadow
    g.fillStyle(0x0c1a30, 0.34);
    g.fillEllipse(0, 4, 130, 14);

    // Dark iron scrollwork legs
    g.lineStyle(3.2, 0x263854, 0.9);
    g.beginPath();
    g.moveTo(-44, 2);
    g.lineTo(-40, -34);
    g.lineTo(-46, -64);
    g.moveTo(44, 2);
    g.lineTo(40, -34);
    g.lineTo(46, -64);
    g.strokePath();

    // Warm muted cedar wooden slats
    g.fillStyle(0x917c72, 0.94);
    g.lineStyle(1, 0x4b3e3c, 0.65);
    g.fillRoundedRect(-54, -36, 108, 10, 3);
    g.strokeRoundedRect(-54, -36, 108, 10, 3);
    g.fillRoundedRect(-52, -56, 104, 10, 3);
    g.strokeRoundedRect(-52, -56, 104, 10, 3);
    g.fillRoundedRect(-52, -70, 104, 9, 3);
    g.strokeRoundedRect(-52, -70, 104, 9, 3);

    // A couple of fallen blue petals resting on the bench
    g.fillStyle(0xd8ebff, 0.88);
    g.fillEllipse(-22, -37, 8, 4);
    g.fillEllipse(26, -37, 6, 3);

    const benchHit = this.add.zone(x, y - 34, 124, 76).setInteractive({ useHandCursor: true });
    benchHit.setDepth(8);
    benchHit.on('pointerdown', (_p: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
      event?.stopPropagation();
      if (
        !this.sceneEntered ||
        this.paused ||
        this.dialogueOpen ||
        this.nameTagOpen ||
        this.readingLetter
      ) {
        return;
      }
      this.walkAndInteract('bench');
    });
    this.benchHit = benchHit;

    this.foregroundLayer.add(g);
  }

  private drawGardenLantern(x: number, y: number): void {
    const g = this.add.graphics();
    g.setPosition(x, y);

    // Warm soft cream halo
    g.fillStyle(0xfdf2d4, 0.14);
    g.fillCircle(0, -142, 46);
    g.fillStyle(0xfdf2d4, 0.2);
    g.fillCircle(0, -142, 24);

    // Slender dark-blue post
    g.lineStyle(3.5, 0x2a3e5e, 0.92);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -132);
    g.strokePath();

    // Little curved roof & glowing paper core
    g.fillStyle(0x2a3e5e, 0.95);
    g.beginPath();
    g.moveTo(-14, -150);
    g.lineTo(-6, -155);
    g.lineTo(0, -158);
    g.lineTo(6, -155);
    g.lineTo(14, -150);
    g.closePath();
    g.fillPath();

    g.fillStyle(0xfbf1d6, 0.96);
    g.fillRoundedRect(-8, -149, 16, 17, 3);

    this.foregroundLayer.add(g);
  }

  private drawDistantRoseArch(x: number, y: number): void {
    const g = this.add.graphics();
    g.setPosition(x, y);
    g.lineStyle(3, 0x45628a, 0.55);
    g.beginPath();
    g.arc(0, -96, 56, Math.PI, 0, false);
    g.moveTo(-56, -96);
    g.lineTo(-56, 0);
    g.moveTo(56, -96);
    g.lineTo(56, 0);
    g.strokePath();
    g.fillStyle(0xbfd8f5, 0.42);
    g.fillCircle(-50, -76, 8);
    g.fillCircle(-24, -142, 9);
    g.fillCircle(28, -140, 8);
    g.fillCircle(52, -72, 7);
    this.foregroundLayer.add(g);
  }

  private buildSecretGardenEntrance(): void {
    this.gardenArchGlow = this.add.graphics();
    this.gardenArchGlow.setDepth(8);
    this.pawprintTrail = this.add.graphics();
    this.pawprintTrail.setDepth(9);
    this.redrawSecretGardenTrail();

    const hit = this.add
      .zone(this.gardenEntranceX, this.groundY - 72, 138, 160)
      .setInteractive({ useHandCursor: true });
    hit.setDepth(11);
    hit.on(
      'pointerdown',
      (_p: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
        if (!this.secretGardenUnlocked) return;
        event?.stopPropagation();
        if (
          !this.sceneEntered ||
          this.paused ||
          this.dialogueOpen ||
          this.nameTagOpen ||
          this.readingLetter
        ) {
          return;
        }
        this.walkAndInteract('garden_entrance');
      }
    );
    this.gardenEntranceHit = hit;
  }

  private redrawSecretGardenTrail(): void {
    if (this.pawprintTrail?.active) {
      const g = this.pawprintTrail;
      g.clear();
      // Glowing sky-blue fox pawprints curving from the blue rose toward the rose tree arch
      const steps = [
        [1910, 4],
        [1968, -4],
        [2026, 6],
        [2084, -2],
        [2142, 5],
        [2200, -3],
        [2258, 3],
        [2314, -4],
      ];
      steps.forEach(([px, dy], idx) => {
        const py = this.groundY + 5 + dy;
        const alpha = 0.55 + (idx / steps.length) * 0.35;
        g.fillStyle(0xaed8ff, alpha * 0.28);
        g.fillCircle(px, py, 12);
        g.fillStyle(0xe8f5ff, alpha * 0.92);
        g.fillEllipse(px, py, 7, 5);
        g.fillCircle(px - 4.2, py - 4.5, 2.0);
        g.fillCircle(px + 0.2, py - 6.0, 2.0);
        g.fillCircle(px + 4.4, py - 4.2, 1.9);
      });
    }
    if (this.gardenArchGlow?.active) {
      const a = this.gardenArchGlow;
      a.clear();
      a.fillStyle(0xbfe0ff, 0.2);
      a.beginPath();
      a.arc(this.gardenEntranceX, this.groundY - 96, 56, Math.PI, 0, false);
      a.lineTo(this.gardenEntranceX + 56, this.groundY);
      a.lineTo(this.gardenEntranceX - 56, this.groundY);
      a.closePath();
      a.fillPath();
      a.lineStyle(2.4, 0xdff0ff, 0.72);
      a.beginPath();
      a.arc(this.gardenEntranceX, this.groundY - 96, 56, Math.PI, 0, false);
      a.moveTo(this.gardenEntranceX - 56, this.groundY - 96);
      a.lineTo(this.gardenEntranceX - 56, this.groundY);
      a.moveTo(this.gardenEntranceX + 56, this.groundY - 96);
      a.lineTo(this.gardenEntranceX + 56, this.groundY);
      a.strokePath();
    }
  }

  private applySecretGardenEntranceState(): void {
    const showTrail = this.secretGardenUnlocked;
    this.pawprintTrail?.setVisible(showTrail);
    this.gardenArchGlow?.setVisible(showTrail);
    if (this.gardenEntranceHit?.active && this.gardenEntranceHit.input) {
      this.gardenEntranceHit.input.enabled = showTrail;
    }
    // Before Nana first visits Secret Garden, Lanlan slips behind the rose tree
    // leaving glowing pawprints behind for her to follow.
    if (this.lanlan?.container?.active) {
      const hidingBehindTree = this.secretGardenUnlocked && !this.secretGardenEntered;
      this.lanlan.container.setVisible(!hidingBehindTree);
    }
  }

  private drawRoseBush(g: Phaser.GameObjects.Graphics, petalColor: number, seed: number): void {
    const leafColors = [0x3b5f7a, 0x4d738d, 0x628ba3];
    // Soft painted foliage clusters
    for (let i = 0; i < 6; i++) {
      const lx = -34 + i * 13 + ((seed + i) % 3) * 2;
      const ly = -12 - ((seed * 3 + i * 7) % 20);
      g.fillStyle(leafColors[i % leafColors.length], 0.85);
      g.fillEllipse(lx, ly, 24, 18);
    }

    // Soft small rose blooms
    const blooms = 3 + (seed % 2);
    for (let i = 0; i < blooms; i++) {
      const rx = -22 + i * 20 + (seed % 5) - 2;
      const ry = -16 - ((seed + i * 5) % 14);
      g.fillStyle(petalColor, 0.92);
      g.fillCircle(rx, ry, 7);
      g.fillStyle(0xf8fbff, 0.85);
      g.fillCircle(rx - 1, ry - 1, 3);
    }
  }

  private buildSpecialBlueRose(x: number, y: number): void {
    this.blueRoseContainer = this.add.container(x, y);
    this.blueRoseContainer.setDepth(11);

    // Gentle glowing aura ring on the ground & behind the rose
    this.blueRoseGlow = this.add.ellipse(0, -34, 72, 72, 0xb8dcff, 0.24);
    this.blueRoseContainer.add(this.blueRoseGlow);

    const g = this.add.graphics();
    // Mossy stone cushion beneath the special rose
    g.fillStyle(0x2d4869, 0.6);
    g.fillEllipse(0, 0, 56, 14);

    // Graceful slender stem & leaves
    g.lineStyle(2.6, 0x4f7f8c, 0.95);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-2, -16);
    g.lineTo(-1, -32);
    g.lineTo(2, -46);
    g.strokePath();

    g.fillStyle(0x5d8d9e, 0.95);
    g.fillEllipse(-10, -19, 16, 7);
    g.fillEllipse(10, -25, 16, 7);

    // Layered luminous pale-blue rose petals
    const outer = [
      [-10, -48],
      [10, -48],
      [-7, -58],
      [7, -58],
      [0, -44],
    ];
    outer.forEach(([px, py]) => {
      g.fillStyle(0x7eb6ed, 0.95);
      g.fillCircle(px, py, 9);
    });

    g.fillStyle(0xbfe0ff, 0.98);
    g.fillCircle(0, -52, 10.5);
    g.fillStyle(0xeef6ff, 0.98);
    g.fillCircle(0, -53, 6.2);
    g.fillStyle(0x8ec3f2, 0.9);
    g.beginPath();
    g.arc(0, -53, 3.6, 0.3, Math.PI * 1.7);
    g.strokePath();

    this.blueRoseContainer.add(g);

    // Clickable hit target
    const roseHit = this.add.zone(0, -34, 88, 92).setInteractive({ useHandCursor: true });
    roseHit.on('pointerdown', (_p: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
      event?.stopPropagation();
      if (
        !this.sceneEntered ||
        this.paused ||
        this.dialogueOpen ||
        this.nameTagOpen ||
        this.readingLetter
      ) {
        return;
      }
      this.walkAndInteract('blue_rose');
    });
    this.blueRoseContainer.add(roseHit);

    // Soft rising sparkles around the blue rose
    this.blueRoseSparkles = this.add.particles(x, y - 48, 'sparkle_four', {
      x: { min: -24, max: 24 },
      y: { min: -16, max: 18 },
      lifespan: { min: 1300, max: 2100 },
      speedY: { min: -20, max: -7 },
      speedX: { min: -5, max: 5 },
      scale: { start: 0.5, end: 0.08 },
      alpha: { start: 0.85, end: 0 },
      frequency: 520,
      maxParticles: 10,
      blendMode: Phaser.BlendModes.ADD,
    });
    this.blueRoseSparkles.setDepth(14);
  }

  private bindBusEvents(): void {
    const beginScene = () => {
      if (this.sceneEntered) return;
      this.sceneEntered = true;
      gameBus.emit('narration:flash', {
        text: SCENE_TEXT.arrivalNarration,
        durationMs: 5600,
      });
    };

    if (gameBus.sceneStarted) {
      beginScene();
    }

    this.unsubscribers.push(
      gameBus.on('scene:begin', () => {
        if (this.isShuttingDown) return;
        beginScene();
      }),
      gameBus.on('input:move', ({ direction }) => {
        if (this.isShuttingDown) return;
        this.touchMoveDir = direction;
      }),
      gameBus.on('input:interact', () => {
        if (this.isShuttingDown) return;
        this.handleInteractPress();
      }),
      gameBus.on('input:toggle-sit', () => {
        if (this.isShuttingDown) return;
        this.toggleSitAtBench();
      }),
      gameBus.on('nana:read-letter', ({ active }) => {
        if (this.isShuttingDown) return;
        this.readingLetter = active;
        if (active) {
          this.nana.setState('read_letter');
        } else if (this.nana.state === 'read_letter') {
          this.nana.setState('idle');
        }
      }),
      gameBus.on('scene:pause', ({ paused }) => {
        if (this.isShuttingDown) return;
        this.paused = paused;
        if (paused) {
          this.queuedKeyDir = 0;
          this.queuedKeyTimer = 0;
          this.walkTargetX = null;
          this.pendingInteract = null;
        } else {
          // Immediately ready for movement after closing any menu
          this.interactCooldown = 0;
          this.queuedKeyDir = 0;
          this.queuedKeyTimer = 0;
        }
        setParticlesPaused(
          this.petalEmitters,
          this.starlightEmitter,
          this.blueRoseSparkles,
          paused,
          this.reducedMotion,
          this.lowPerfEnabled
        );
      }),
      gameBus.on('scene:reduced-motion', ({ enabled }) => {
        if (this.isShuttingDown) return;
        this.reducedMotion = enabled;
        if (enabled) {
          this.swayingBushes.forEach((b) => {
            b.g.rotation = 0;
          });
          if (this.blueRoseGlow) {
            this.blueRoseGlow.setScale(1);
            this.blueRoseGlow.setAlpha(0.24);
          }
          if (this.cameras.main.zoom !== this.cameraZoomTarget) {
            this.cameras.main.setZoom(this.cameraZoomTarget);
          }
        }
        setParticlesPaused(
          this.petalEmitters,
          this.starlightEmitter,
          this.blueRoseSparkles,
          this.paused,
          this.reducedMotion,
          this.lowPerfEnabled
        );
      }),
      gameBus.on('meadow:secret-garden-unlocked', ({ unlocked, entered }) => {
        if (this.isShuttingDown) return;
        this.secretGardenUnlocked = unlocked;
        if (typeof entered === 'boolean') {
          this.secretGardenEntered = entered;
        }
        this.applySecretGardenEntranceState();
        if (unlocked && !this.secretGardenEntered) {
          gameBus.emit('narration:flash', {
            text: SECRET_GARDEN_TEXT.meadowEntranceHint,
            durationMs: 4800,
          });
        }
      }),
      gameBus.on('scene:request-save', ({ reason }) => {
        if (this.isShuttingDown) return;
        this.emitSaveSnapshot(reason);
      }),
      gameBus.on('scene:apply-save', ({ nanaX, lanlanGreeted, lanlanNamed, blueRoseDiscovered }) => {
        if (this.isShuttingDown) return;
        this.sceneEntered = true;
        this.paused = false;
        this.dialogueOpen = false;
        this.nameTagOpen = false;
        this.readingLetter = false;
        this.interactCooldown = 0;
        this.walkTargetX = null;
        this.pendingInteract = null;
        this.queuedKeyDir = 0;
        this.queuedKeyTimer = 0;
        this.cameraFocusTarget = null;
        this.cameraZoomTarget = 1;
        this.blueRoseDiscovered = blueRoseDiscovered;
        this.nana.x = Phaser.Math.Clamp(nanaX, EDGE_PAD, WORLD_WIDTH - EDGE_PAD);
        this.nana.setState('idle');
        this.lanlan.restoreState({
          hasGreeted: lanlanGreeted || lanlanNamed,
          isNamed: lanlanNamed,
          nanaX: this.nana.x,
        });
        const cam = this.cameras.main;
        cam.setZoom(1);
        const maxScrollX = Math.max(0, WORLD_WIDTH - cam.width);
        cam.scrollX = Phaser.Math.Clamp(this.nana.x + 90 - cam.width * 0.5, 0, maxScrollX);
        setParticlesPaused(
          this.petalEmitters,
          this.starlightEmitter,
          this.blueRoseSparkles,
          false,
          this.reducedMotion,
          this.lowPerfEnabled
        );
      }),
      gameBus.on('scene:reset-fresh', () => {
        if (this.isShuttingDown) return;
        this.sceneEntered = false;
        this.paused = false;
        this.dialogueOpen = false;
        this.nameTagOpen = false;
        this.readingLetter = false;
        this.interactCooldown = 0;
        this.walkTargetX = null;
        this.pendingInteract = null;
        this.queuedKeyDir = 0;
        this.queuedKeyTimer = 0;
        this.cameraFocusTarget = null;
        this.cameraZoomTarget = 1;
        this.hintDismissed = false;
        this.blueRoseDiscovered = false;
        this.secretGardenUnlocked = false;
        this.secretGardenEntered = false;
        this.applySecretGardenEntranceState();
        this.nana.x = this.doorwayX + 55;
        this.nana.setFacing(1);
        this.nana.setState('idle');
        this.lanlan.restoreState({
          hasGreeted: false,
          isNamed: false,
          nanaX: this.nana.x,
          defaultX: 820,
        });
        const cam = this.cameras.main;
        cam.setZoom(1);
        cam.setScroll(0, 0);
        gameBus.emit('state:nana-sitting', false);
        gameBus.emit('state:lanlan-named', false);
        gameBus.emit('state:rose-discovered', false);
        gameBus.emit('prompt:change', null);
      }),
      gameBus.on('dialogue:closed', ({ tag }) => {
        if (this.isShuttingDown) return;
        this.dialogueOpen = false;
        this.nameTagOpen = false;
        this.interactCooldown = 0.08;
        this.walkTargetX = null;
        this.pendingInteract = null;
        this.cameraFocusTarget = null;
        this.cameraZoomTarget = 1;

        if (
          tag === 'lanlan_greet' ||
          this.lanlan.behavior === 'greeting' ||
          this.lanlan.behavior === 'noticing' ||
          this.lanlan.behavior === 'approaching'
        ) {
          this.lanlan.startFollowing();
        }
        // Return Nana to idle immediately after interactions (except resting on the bench,
        // where any walk input will automatically stand her up)
        if (tag !== 'bench' && !this.readingLetter) {
          this.nana.setState('idle');
        }
        if (tag === 'lanlan_greet' || tag === 'nametag_reveal' || tag === 'blue_rose') {
          this.emitSaveSnapshot('auto');
        }
      })
    );
  }

  private emitSaveSnapshot(reason: 'auto' | 'manual' | 'return_welcome' | 'travel'): void {
    if (this.isShuttingDown) return;
    gameBus.emit('save:snapshot', {
      location: 'rose_meadow',
      nanaX: Math.round(this.nana.x),
      lanlanGreeted: this.lanlan.hasGreeted,
      lanlanNamed: this.lanlan.isNamed,
      blueRoseDiscovered: this.blueRoseDiscovered,
      reason,
    });
  }

  private dismissHintOnce(): void {
    if (this.hintDismissed) return;
    this.hintDismissed = true;
    gameBus.emit('walk-hint:dismiss');
  }

  private standUpIfSitting(): void {
    if (this.nana.state === 'sit') {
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

  private startTapWalk(
    targetX: number,
    pending: 'lanlan_tag' | 'lanlan_pet' | 'blue_rose' | 'bench' | 'garden_entrance' | null
  ): void {
    this.standUpIfSitting();
    this.queuedKeyDir = 0;
    this.queuedKeyTimer = 0;
    this.walkTargetX = Phaser.Math.Clamp(targetX, EDGE_PAD, WORLD_WIDTH - EDGE_PAD);
    this.pendingInteract = pending;
    this.tapRippleX = this.walkTargetX;
    this.tapRippleAge = 0;
    this.drawTapRippleNow();
    this.dismissHintOnce();
  }

  private getTargetStopX(
    kind: 'lanlan_tag' | 'lanlan_pet' | 'blue_rose' | 'bench' | 'garden_entrance'
  ): number {
    if (kind === 'blue_rose') {
      return this.nana.x <= this.blueRoseX ? this.blueRoseX - 58 : this.blueRoseX + 58;
    }
    if (kind === 'bench') {
      return this.benchX;
    }
    if (kind === 'garden_entrance') {
      return this.gardenEntranceX;
    }
    return this.nana.x <= this.lanlan.x ? this.lanlan.x - 74 : this.lanlan.x + 74;
  }

  private getTargetReach(
    kind: 'lanlan_tag' | 'lanlan_pet' | 'blue_rose' | 'bench' | 'garden_entrance'
  ): number {
    if (kind === 'blue_rose') return 84;
    if (kind === 'bench') return 72;
    if (kind === 'garden_entrance') return 110;
    return 108;
  }

  private walkAndInteract(
    kind: 'lanlan_tag' | 'lanlan_pet' | 'blue_rose' | 'bench' | 'garden_entrance'
  ): void {
    if (kind === 'bench' && this.nana.state === 'sit') {
      this.toggleSitAtBench();
      return;
    }
    const targetObjX =
      kind === 'blue_rose'
        ? this.blueRoseX
        : kind === 'bench'
        ? this.benchX
        : kind === 'garden_entrance'
        ? this.gardenEntranceX
        : this.lanlan.x;
    if (Math.abs(this.nana.x - targetObjX) <= this.getTargetReach(kind)) {
      if (this.interactCooldown > 0) return;
      this.walkTargetX = null;
      this.pendingInteract = null;
      this.executeInteraction(kind);
    } else {
      this.startTapWalk(this.getTargetStopX(kind), kind);
    }
  }

  private executeInteraction(
    kind: 'lanlan_tag' | 'lanlan_pet' | 'blue_rose' | 'bench' | 'garden_entrance'
  ): void {
    this.walkTargetX = null;
    this.pendingInteract = null;
    this.dismissHintOnce();
    if (kind === 'lanlan_tag') this.triggerNameTagReveal();
    else if (kind === 'lanlan_pet') this.triggerPetLanlan();
    else if (kind === 'blue_rose') this.triggerBlueRoseInspect();
    else if (kind === 'bench') this.toggleSitAtBench();
    else if (kind === 'garden_entrance') this.triggerEnterSecretGarden();
  }

  private triggerEnterSecretGarden(): void {
    if (!this.secretGardenUnlocked || this.isShuttingDown) return;
    recordLastAction('meadow:enter-secret-garden');
    this.emitSaveSnapshot('travel');
    this.isShuttingDown = true;
    gameBus.emit('audio:sfx', { kind: 'doorway' });
    gameBus.emit('garden:enter-request');
  }

  private getCurrentMoveInput(): -1 | 0 | 1 {
    if (this.touchMoveDir !== 0) {
      this.walkTargetX = null;
      this.pendingInteract = null;
      return this.touchMoveDir;
    }
    if (this.keys) {
      const left = this.keys.left.isDown || this.keys.a.isDown;
      const right = this.keys.right.isDown || this.keys.d.isDown;
      if (left && !right) {
        this.walkTargetX = null;
        this.pendingInteract = null;
        this.dismissHintOnce();
        return -1;
      }
      if (right && !left) {
        this.walkTargetX = null;
        this.pendingInteract = null;
        this.dismissHintOnce();
        return 1;
      }
    }
    if (this.queuedKeyTimer > 0 && this.queuedKeyDir !== 0) {
      return this.queuedKeyDir;
    }
    if (this.walkTargetX !== null) {
      const clampedTarget = Phaser.Math.Clamp(this.walkTargetX, EDGE_PAD, WORLD_WIDTH - EDGE_PAD);
      const diff = clampedTarget - this.nana.x;
      const atEdge =
        (diff > 0 && this.nana.x >= WORLD_WIDTH - EDGE_PAD - 2) ||
        (diff < 0 && this.nana.x <= EDGE_PAD + 2);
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

  private handleInteractPress(): void {
    if (!this.sceneEntered || this.paused) return;
    if (this.interactCooldown > 0) return;
    if (this.dialogueOpen || this.nameTagOpen || this.readingLetter) return;

    // If Nana is currently sitting and presses interact near the bench, gently stand up
    if (this.nana.state === 'sit') {
      this.toggleSitAtBench();
      return;
    }

    switch (this.activePromptKind) {
      case 'lanlan_tag':
        this.triggerNameTagReveal();
        break;
      case 'lanlan_pet':
        this.triggerPetLanlan();
        break;
      case 'blue_rose':
        this.triggerBlueRoseInspect();
        break;
      case 'bench':
        this.toggleSitAtBench();
        break;
      case 'garden_entrance':
        this.triggerEnterSecretGarden();
        break;
      default:
        break;
    }
  }

  private triggerNameTagReveal(): void {
    this.nameTagOpen = true;
    this.nana.setFacing(this.lanlan.x >= this.nana.x ? 1 : -1);
    this.nana.setState('idle');
    this.lanlan.revealName();
    this.cameraFocusTarget = { x: this.lanlan.x, y: this.lanlan.y - 36 };
    this.cameraZoomTarget = 1.55;

    gameBus.emit('audio:sfx', { kind: 'chime' });
    gameBus.emit('state:lanlan-named', true);
    this.emitSaveSnapshot('auto');
    gameBus.emit('nametag:reveal', {
      name: LANLAN_DIALOGUE.nameTagReveal.name,
      line: LANLAN_DIALOGUE.nameTagReveal.text,
      secondary: LANLAN_DIALOGUE.nameTagReveal.secondary,
    });
    gameBus.emit('prompt:change', null);
  }

  private triggerPetLanlan(): void {
    this.lanlan.triggerHappyPet();
    gameBus.emit('audio:sfx', { kind: 'fox' });
    // Before Little Cottage unlocks, Lanlan gives a sweet hint about what is missing
    if (!this.lanlan.isNamed || !this.blueRoseDiscovered) {
      this.openDialogue(
        [
          {
            id: 'lanlan-cottage-hint',
            speaker: 'lanlan',
            name: this.lanlan.isNamed ? 'Lanlan 蓝蓝' : 'Little Blue Fox',
            text: getLanlanCottageHint(this.lanlan.isNamed, this.blueRoseDiscovered),
          },
        ],
        'lanlan_pet'
      );
      return;
    }
    const lines = LANLAN_DIALOGUE.petReactions;
    const chosen = lines[Math.floor(Math.random() * lines.length)];
    this.openDialogue([chosen], 'lanlan_pet');
  }

  private triggerBlueRoseInspect(): void {
    this.nana.setFacing(this.blueRoseX >= this.nana.x ? 1 : -1);
    this.nana.setState('touch_flower');

    // Burst of soft sparkles from the blue rose
    if (this.blueRoseSparkles?.active) {
      for (let i = 0; i < 10; i++) {
        this.blueRoseSparkles.emitParticleAt(
          this.blueRoseX + Phaser.Math.Between(-24, 24),
          this.groundY - Phaser.Math.Between(36, 72)
        );
      }
    }

    gameBus.emit('audio:sfx', { kind: 'rose' });
    const firstTime = !this.blueRoseDiscovered;
    if (firstTime) {
      this.blueRoseDiscovered = true;
      gameBus.emit('state:rose-discovered', true);
      this.emitSaveSnapshot('auto');
    }
    this.openDialogue(
      firstTime ? BLUE_ROSE_DIALOGUE.firstInspect : BLUE_ROSE_DIALOGUE.revisitInspect,
      'blue_rose'
    );
  }

  private toggleSitAtBench(): void {
    if (this.nana.state === 'sit') {
      this.nana.setState('idle');
      gameBus.emit('state:nana-sitting', false);
      gameBus.emit('audio:sfx', { kind: 'step' });
    } else {
      this.nana.x = this.benchX;
      this.nana.setFacing(1);
      this.nana.setState('sit');
      gameBus.emit('state:nana-sitting', true);
      gameBus.emit('audio:sfx', { kind: 'sit' });
      this.openDialogue(BENCH_DIALOGUE, 'bench');
    }
  }

  private openDialogue(
    lines: Array<{
      id: string;
      speaker: 'narrator' | 'nana' | 'lanlan';
      name: string;
      text: string;
      secondary?: string;
    }>,
    tag?: string
  ): void {
    this.dialogueOpen = true;
    gameBus.emit('prompt:change', null);
    gameBus.emit('dialogue:open', { lines, tag });
  }

  private evaluateNearbyPrompt(): void {
    if (!this.sceneEntered || this.dialogueOpen || this.nameTagOpen || this.readingLetter) {
      if (this.activePromptKind !== null) {
        this.activePromptKind = null;
        this.lastPromptLabel = '';
        gameBus.emit('prompt:change', null);
      }
      return;
    }

    const dLanlan = Math.abs(this.nana.x - this.lanlan.x);
    const dRose = Math.abs(this.nana.x - this.blueRoseX);
    const dBench = Math.abs(this.nana.x - this.benchX);
    const dGarden = Math.abs(this.nana.x - this.gardenEntranceX);
    const lanlanVisible = this.lanlan.container.visible;

    let nextKind: InteractableKind = null;
    let label = '';

    if (this.nana.state === 'sit') {
      nextKind = 'bench';
      label = INTERACTION_PROMPTS.benchStand;
    } else if (this.secretGardenUnlocked && dGarden < 116) {
      nextKind = 'garden_entrance';
      label = SECRET_GARDEN_TEXT.prompts.enterGarden;
    } else if (dRose < 84) {
      nextKind = 'blue_rose';
      label = INTERACTION_PROMPTS.blueRose;
    } else if (lanlanVisible && dLanlan < 120 && !this.lanlan.isNamed) {
      nextKind = 'lanlan_tag';
      label = INTERACTION_PROMPTS.nameTag;
    } else if (lanlanVisible && dLanlan < 110 && this.lanlan.isNamed) {
      nextKind = 'lanlan_pet';
      label = INTERACTION_PROMPTS.petLanlanNamed;
    } else if (dBench < 84) {
      nextKind = 'bench';
      label = INTERACTION_PROMPTS.benchSit;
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
    if (this.isShuttingDown) return;
    const newW = Math.max(320, gameSize.width);
    const newH = Math.max(320, gameSize.height);
    this.groundY = Math.round(newH * GROUND_RATIO);
    const cam = this.cameras.main;
    cam.setBounds(0, 0, Math.max(WORLD_WIDTH, newW), newH);
    this.nana.setBounds(EDGE_PAD, WORLD_WIDTH - EDGE_PAD);
    this.lanlan.setBounds(EDGE_PAD, WORLD_WIDTH - EDGE_PAD);
    this.nana.y = this.groundY;
    this.lanlan.y = this.groundY;
    this.blueRoseContainer?.setPosition(this.blueRoseX, this.groundY);
    this.benchHit?.setPosition(this.benchX, this.groundY - 34);
    this.gardenEntranceHit?.setPosition(this.gardenEntranceX, this.groundY - 72);
    this.redrawSecretGardenTrail();
    this.doorwayGlow?.setPosition(this.doorwayX, this.groundY);
    if (this.bgSkyGroup) {
      const targetH = Math.max(newH * 0.92, 520);
      this.bgSkyGroup.each((child: Phaser.GameObjects.GameObject) => {
        if (child instanceof Phaser.GameObjects.Image) {
          child.setY(targetH * 0.48);
        }
      });
    }
    const maxScrollX = Math.max(0, Math.max(WORLD_WIDTH, newW) - cam.width);
    cam.scrollX = Phaser.Math.Clamp(this.nana.x - cam.width * 0.5, 0, maxScrollX);
  }

  update(_time: number, delta: number): void {
    if (this.isShuttingDown) return;
    const rawDt = delta / 1000;
    const dt = Math.min(rawDt, 0.05);
    this.decorativeTime += dt;
    this.interactCooldown = Math.max(0, this.interactCooldown - dt);
    if (this.queuedKeyTimer > 0) {
      this.queuedKeyTimer = Math.max(0, this.queuedKeyTimer - dt);
      if (this.queuedKeyTimer === 0) {
        this.queuedKeyDir = 0;
      }
    }

    // Live FPS measurement & automatic eco mode if sustained below 45 FPS
    const fps = Math.round(this.game.loop.actualFps || 0);
    this.fpsEmitTimer += rawDt;
    if (this.fpsEmitTimer >= 0.4) {
      this.fpsEmitTimer = 0;
      gameBus.emit('perf:fps', { fps, lowPerf: this.lowPerfEnabled });
    }
    if (this.paused) {
      return;
    }
    if (this.sceneEntered && !this.lowPerfEnabled && rawDt < 0.5) {
      if (fps > 0 && fps < 45) {
        this.lowFpsDuration += rawDt;
        if (this.lowFpsDuration >= 1.5) {
          this.enableLowPerfMode();
        }
      } else {
        this.lowFpsDuration = 0;
      }
    }

    const locked =
      !this.sceneEntered || this.dialogueOpen || this.nameTagOpen || this.readingLetter;

    // Keep target updated if Nana is walking toward Lanlan
    if (!locked && (this.pendingInteract === 'lanlan_tag' || this.pendingInteract === 'lanlan_pet')) {
      this.walkTargetX = this.getTargetStopX(this.pendingInteract);
      if (Math.abs(this.nana.x - this.lanlan.x) <= this.getTargetReach(this.pendingInteract)) {
        const next = this.pendingInteract;
        this.executeInteraction(next);
      }
    }

    const moveInput = locked ? 0 : this.getCurrentMoveInput();
    if (!locked && moveInput !== 0 && this.nana.state === 'sit') {
      this.standUpIfSitting();
    }

    this.nana.update(dt, moveInput, locked);
    this.lanlan.update(
      dt,
      this.nana.x,
      this.nana.state === 'walk',
      this.nana.state === 'sit'
    );

    // Gentle fading ground ripple (only clears/draws while active)
    if (this.tapRipple?.active) {
      if (this.tapRippleAge < 0.8) {
        this.tapRippleAge += dt;
        this.drawTapRippleNow();
      } else if (!this.rippleCleared) {
        this.tapRipple.clear();
        this.rippleCleared = true;
      }
    }

    // Subtle alive motion on the special blue rose glow, pawprints & bushes
    if (this.blueRoseGlow && !this.reducedMotion) {
      const wave = Math.sin(this.decorativeTime * 2.1);
      this.blueRoseGlow.setScale(0.92 + wave * 0.14);
      this.blueRoseGlow.setAlpha(0.2 + wave * 0.08);
    }
    if (this.pawprintTrail?.active && this.secretGardenUnlocked && !this.reducedMotion) {
      this.pawprintTrail.setAlpha(0.72 + Math.sin(this.decorativeTime * 2.4) * 0.22);
    }
    if (this.gardenArchGlow?.active && this.secretGardenUnlocked && !this.reducedMotion) {
      this.gardenArchGlow.setAlpha(0.68 + Math.sin(this.decorativeTime * 1.9) * 0.24);
    }
    if (!this.lowPerfEnabled && !this.reducedMotion) {
      for (const bush of this.swayingBushes) {
        bush.g.rotation = Math.sin(this.decorativeTime * 1.1 + bush.phase) * 0.018;
      }
    }

    // Smooth cinematic camera follow clamped cleanly to scene edges
    const cam = this.cameras.main;
    if (this.reducedMotion) {
      if (cam.zoom !== this.cameraZoomTarget) {
        cam.setZoom(this.cameraZoomTarget);
      }
    } else if (Math.abs(cam.zoom - this.cameraZoomTarget) > 0.001) {
      const nextZoom = Phaser.Math.Linear(cam.zoom, this.cameraZoomTarget, Math.min(1, dt * 4.2));
      cam.setZoom(nextZoom);
    } else if (cam.zoom !== this.cameraZoomTarget) {
      cam.setZoom(this.cameraZoomTarget);
    }

    const viewW = cam.width / cam.zoom;
    const viewH = cam.height / cam.zoom;

    const desiredCenterX = this.cameraFocusTarget
      ? this.cameraFocusTarget.x
      : this.nana.x + this.nana.facing * 90;
    const desiredCenterY = this.cameraFocusTarget
      ? this.cameraFocusTarget.y
      : this.scale.height * 0.5;

    const maxScrollX = Math.max(0, WORLD_WIDTH - viewW);
    const maxScrollY = Math.max(0, this.scale.height - viewH);

    // Compute top-left scroll accounting for Phaser zoom centering
    const targetScrollX = Phaser.Math.Clamp(desiredCenterX - cam.width * 0.5, -((cam.width - viewW) * 0.5), maxScrollX - ((cam.width - viewW) * 0.5));
    const targetScrollY = Phaser.Math.Clamp(desiredCenterY - cam.height * 0.5, -((cam.height - viewH) * 0.5), maxScrollY - ((cam.height - viewH) * 0.5));

    const camLerp = this.reducedMotion ? 1 : Math.min(1, dt * 4.6);
    cam.scrollX = Phaser.Math.Linear(cam.scrollX, targetScrollX, camLerp);
    cam.scrollY = Phaser.Math.Linear(cam.scrollY, targetScrollY, camLerp);

    this.evaluateNearbyPrompt();
  }

  private enableLowPerfMode(): void {
    if (this.lowPerfEnabled) return;
    this.lowPerfEnabled = true;
    applyParticleLowPerf(this.petalEmitters, this.starlightEmitter, this.blueRoseSparkles);
    this.nana.setQualityScale(1);
    this.lanlan.setQualityScale(1);
    this.swayingBushes.forEach((b) => {
      b.g.rotation = 0;
    });
  }
}
