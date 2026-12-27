import Phaser from 'phaser';

/**
 * Creates soft procedural watercolor textures for petals, sparkles, and ambient motes.
 */
export function registerStorybookParticleTextures(scene: Phaser.Scene): void {
  const createPetalTexture = (key: string, core: string, rim: string) => {
    if (scene.textures.exists(key)) return;
    const canvas = scene.textures.createCanvas(key, 24, 18);
    if (!canvas) return;
    const ctx = canvas.context;
    ctx.clearRect(0, 0, 24, 18);

    const grad = ctx.createRadialGradient(10, 8, 1, 12, 9, 10);
    grad.addColorStop(0, core);
    grad.addColorStop(0.75, rim);
    grad.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(4, 10);
    ctx.bezierCurveTo(6, 2, 18, 1, 20, 8);
    ctx.bezierCurveTo(21, 14, 10, 17, 4, 10);
    ctx.closePath();
    ctx.fill();
    canvas.refresh();
  };

  createPetalTexture('petal_blue', 'rgba(218, 236, 255, 0.96)', 'rgba(136, 180, 232, 0.8)');
  createPetalTexture('petal_lavender', 'rgba(232, 224, 252, 0.94)', 'rgba(182, 168, 224, 0.78)');
  createPetalTexture('petal_blush', 'rgba(252, 234, 240, 0.92)', 'rgba(234, 192, 208, 0.72)');
  createPetalTexture('petal_ivory', 'rgba(255, 251, 242, 0.94)', 'rgba(226, 220, 206, 0.72)');

  if (!scene.textures.exists('mote_glow')) {
    const canvas = scene.textures.createCanvas('mote_glow', 24, 24);
    if (canvas) {
      const ctx = canvas.context;
      const g = ctx.createRadialGradient(12, 12, 0, 12, 12, 12);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(206,230,255,0.7)');
      g.addColorStop(1, 'rgba(170,210,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 24, 24);
      canvas.refresh();
    }
  }

  if (!scene.textures.exists('sparkle_four')) {
    const canvas = scene.textures.createCanvas('sparkle_four', 26, 26);
    if (canvas) {
      const ctx = canvas.context;
      ctx.clearRect(0, 0, 26, 26);
      ctx.translate(13, 13);
      ctx.fillStyle = 'rgba(238, 247, 255, 0.95)';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? 11 : 2.6;
        const a = (i * Math.PI) / 4;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      canvas.refresh();
    }
  }
}

export function spawnMeadowPetals(
  scene: Phaser.Scene,
  worldWidth: number,
  worldHeight: number
): Phaser.GameObjects.Particles.ParticleEmitter[] {
  const keys = ['petal_blue', 'petal_lavender', 'petal_blush', 'petal_ivory'];
  return keys.map((key, idx) => {
    const emitter = scene.add.particles(0, 0, key, {
      x: { min: 0, max: worldWidth },
      y: { min: -30, max: worldHeight * 0.45 },
      lifespan: { min: 6500, max: 9500 },
      speedX: { min: -28, max: -8 },
      speedY: { min: 16, max: 36 },
      rotate: { min: -120, max: 180 },
      scale: { start: 0.45 + idx * 0.05, end: 0.3 },
      alpha: {
        onEmit: () => 0.1,
        onUpdate: (_p, _k, t) => Math.sin(t * Math.PI) * (idx === 0 ? 0.82 : 0.68),
      },
      quantity: 1,
      frequency: 880 + idx * 240,
      maxParticles: 9,
      blendMode: Phaser.BlendModes.NORMAL,
    });
    emitter.setDepth(idx % 2 === 0 ? 18 : 6);
    return emitter;
  });
}

export function spawnAmbientStarlight(
  scene: Phaser.Scene,
  worldWidth: number,
  groundY: number
): Phaser.GameObjects.Particles.ParticleEmitter {
  const emitter = scene.add.particles(0, 0, 'mote_glow', {
    x: { min: 60, max: worldWidth - 60 },
    y: { min: groundY - 260, max: groundY + 10 },
    lifespan: { min: 2800, max: 4800 },
    speedX: { min: -8, max: 8 },
    speedY: { min: -14, max: -4 },
    scale: { start: 0.25, end: 0.55 },
    alpha: {
      onEmit: () => 0,
      onUpdate: (_p, _k, t) => Math.sin(t * Math.PI) * 0.52,
    },
    quantity: 1,
    frequency: 440,
    maxParticles: 12,
    blendMode: Phaser.BlendModes.ADD,
  });
  emitter.setDepth(14);
  return emitter;
}

export function applyParticleLowPerf(
  petals: Phaser.GameObjects.Particles.ParticleEmitter[],
  starlight: Phaser.GameObjects.Particles.ParticleEmitter | null,
  blueRoseSparkles: Phaser.GameObjects.Particles.ParticleEmitter | null
): void {
  petals.forEach((emitter, idx) => {
    if (!emitter?.active) return;
    if (idx >= 2) {
      emitter.stop();
    } else {
      emitter.frequency = 1700 + idx * 450;
    }
  });
  if (starlight?.active) {
    starlight.frequency = 950;
  }
  if (blueRoseSparkles?.active) {
    blueRoseSparkles.frequency = 920;
  }
}

export function setParticlesPaused(
  petals: Phaser.GameObjects.Particles.ParticleEmitter[],
  starlight: Phaser.GameObjects.Particles.ParticleEmitter | null,
  blueRoseSparkles: Phaser.GameObjects.Particles.ParticleEmitter | null,
  paused: boolean,
  reducedMotion: boolean,
  lowPerf: boolean
): void {
  petals.forEach((emitter, idx) => {
    if (!emitter?.active) return;
    if (paused) {
      emitter.pause();
    } else {
      emitter.resume();
      if (reducedMotion || (lowPerf && idx >= 2)) {
        emitter.stop();
      } else {
        emitter.frequency = lowPerf ? 1700 + idx * 450 : 880 + idx * 240;
        emitter.start();
      }
    }
  });
  if (starlight?.active) {
    if (paused) {
      starlight.pause();
    } else {
      starlight.resume();
      if (reducedMotion) {
        starlight.stop();
      } else {
        starlight.frequency = lowPerf ? 950 : 440;
        starlight.start();
      }
    }
  }
  if (blueRoseSparkles?.active) {
    if (paused) {
      blueRoseSparkles.pause();
    } else {
      blueRoseSparkles.resume();
      if (reducedMotion) {
        blueRoseSparkles.stop();
      } else {
        blueRoseSparkles.frequency = lowPerf ? 920 : 520;
        blueRoseSparkles.start();
      }
    }
  }
}
