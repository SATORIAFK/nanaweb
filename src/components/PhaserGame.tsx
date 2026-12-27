import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { LittleCottageScene } from '../scenes/LittleCottageScene';
import { PreloadScene } from '../scenes/PreloadScene';
import { RoseMeadowScene } from '../scenes/RoseMeadowScene';
import { SecretGardenScene } from '../scenes/SecretGardenScene';
import { StarlightHillScene } from '../scenes/StarlightHillScene';
import { gameBus } from '../systems/gameBus';

import { setCrashContext } from '../systems/crashReporter';

export function PhaserGame() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const travelTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const container = hostRef.current;
    if (!container || gameRef.current) return;

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent: container,
      width: container.clientWidth || window.innerWidth,
      height: container.clientHeight || window.innerHeight,
      backgroundColor: '#0f1c36',
      antialias: true,
      render: {
        powerPreference: 'high-performance',
      },
      fps: {
        target: 60,
        smoothStep: true,
      },
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [
        PreloadScene,
        RoseMeadowScene,
        LittleCottageScene,
        StarlightHillScene,
        SecretGardenScene,
      ],
      audio: {
        noAudio: true, // Audio is handled gently by src/systems/audio.ts
      },
    };

    const game = new Phaser.Game(config);
    gameRef.current = game;

    const offTravel = gameBus.on('scene:travel', (payload) => {
      if (travelTimerRef.current !== null) {
        window.clearTimeout(travelTimerRef.current);
        travelTimerRef.current = null;
      }

      const sceneMap = {
        rose_meadow: 'RoseMeadowScene',
        little_cottage: 'LittleCottageScene',
        starlight_hill: 'StarlightHillScene',
        secret_garden: 'SecretGardenScene',
      } as const;
      const targetKey = sceneMap[payload.to];
      const otherKeys = (Object.values(sceneMap) as string[]).filter((k) => k !== targetKey);

      setCrashContext(targetKey, `Queued travel to ${targetKey}`);

      // Defer transition out of any active Scene.update / pointerdown / gameBus callback
      travelTimerRef.current = window.setTimeout(() => {
        travelTimerRef.current = null;
        const activeGame = gameRef.current;
        if (!activeGame || !activeGame.scene) return;

        setCrashContext(targetKey, `Transitioning -> ${targetKey}`);

        for (const otherKey of otherKeys) {
          if (activeGame.scene.isActive(otherKey) || activeGame.scene.isPaused(otherKey)) {
            activeGame.scene.stop(otherKey);
          }
        }
        const targetScene = activeGame.scene.getScene(targetKey);
        if (activeGame.scene.isActive(targetKey) && targetScene) {
          targetScene.scene.restart(payload);
        } else {
          activeGame.scene.start(targetKey, payload);
        }
      }, 0);
    });

    return () => {
      offTravel();
      if (travelTimerRef.current !== null) {
        window.clearTimeout(travelTimerRef.current);
        travelTimerRef.current = null;
      }
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className="phaser-host fixed inset-0 z-0 w-full h-full overflow-hidden"
      aria-label="Nana's Little Universe game world"
    />
  );
}
