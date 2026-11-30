import * as Phaser from 'phaser';
import { loadGold } from '../game/save';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    const { width, height } = this.scale;
    this.add.tileSprite(0, 0, width, height, 'grass').setOrigin(0).setAlpha(0.6);

    this.add.text(width / 2, height * 0.3, 'LENDAS DA MATA', {
      fontFamily: 'monospace', fontSize: '64px', color: '#ffe14a', stroke: '#1d2e1a', strokeThickness: 10,
    }).setOrigin(0.5);

    this.add.text(width / 2, height * 0.3 + 70, 'protótipo · Saci', {
      fontFamily: 'monospace', fontSize: '22px', color: '#cfe8c4',
    }).setOrigin(0.5);

    const saci = this.add.image(width / 2, height * 0.55, 'saci').setScale(4);
    this.tweens.add({ targets: saci, angle: { from: -8, to: 8 }, yoyo: true, repeat: -1, duration: 500 });

    const play = this.add.text(width / 2, height * 0.74, 'ENTER ou clique para jogar', {
      fontFamily: 'monospace', fontSize: '28px', color: '#ffffff',
    }).setOrigin(0.5);
    this.tweens.add({ targets: play, alpha: 0.3, yoyo: true, repeat: -1, duration: 700 });

    this.add.text(width / 2, height * 0.84, 'WASD / setas: mover · o Saci ataca sozinho · sobreviva 10 min', {
      fontFamily: 'monospace', fontSize: '18px', color: '#a8c79c',
    }).setOrigin(0.5);

    this.add.text(width / 2, height * 0.9, `Ouro guardado: ${loadGold()}`, {
      fontFamily: 'monospace', fontSize: '18px', color: '#ffc933',
    }).setOrigin(0.5);

    const start = () => this.scene.start('Game');
    this.input.keyboard?.once('keydown-ENTER', start);
    this.input.keyboard?.once('keydown-SPACE', start);
    this.input.once('pointerdown', start);
  }
}
