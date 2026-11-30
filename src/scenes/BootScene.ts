import * as Phaser from 'phaser';
import { buildArt } from '../art/art';
import { buildArt2 } from '../art/art2';
import { buildSkinArt } from '../art/art3';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    // Espera a fonte carregar antes de criar textos
    Promise.all([
      document.fonts.load('600 20px Fredoka'),
      document.fonts.load('700 20px Fredoka'),
      document.fonts.load('400 20px Fredoka'),
    ]).catch(() => undefined).then(() => {
      buildArt(this);
      buildArt2(this);
      buildSkinArt(this);
      this.scene.start('Menu');
    });
  }
}
