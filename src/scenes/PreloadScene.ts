import Phaser from 'phaser';
import { ASSETS } from '../assets/manifest';

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene');
  }

  preload(): void {
    this.load.image('meadow_sky', ASSETS.sky);
    this.load.image('meadow_backdrop', ASSETS.backdrop);
    this.load.image('cottage_interior', ASSETS.cottageInterior);
    this.load.image('starlight_sunset', ASSETS.starlightSunset);
    this.load.image('starlight_night', ASSETS.starlightNight);
    this.load.image('secret_garden_sunset', ASSETS.secretGardenSunset);
    this.load.image('secret_garden_lavender', ASSETS.secretGardenLavender);
    this.load.image('secret_garden_night', ASSETS.secretGardenNight);
  }

  create(): void {
    this.scene.start('RoseMeadowScene');
  }
}
