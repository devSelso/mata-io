import * as Phaser from 'phaser';
import { buildArt } from '../art/art';
import { buildArt2, buildPodiumArt } from '../art/art2';
import { buildSkinArt } from '../art/art3';
import { buildSkinArt2, buildSkinArt3 } from '../art/art4';
import { hasChosen, initAuth, inPasswordRecovery, isLoggedIn } from '../game/auth';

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
      initAuth().catch(() => undefined),
    ]).catch(() => undefined).then(() => {
      buildArt(this);
      buildArt2(this);
      buildPodiumArt(this);
      buildSkinArt(this);
      buildSkinArt2(this);
      buildSkinArt3(this);
      // primeira vez no aparelho: pergunta se quer entrar com conta ou jogar como convidado
      if (inPasswordRecovery()) this.scene.start('Login', { mode: 'newpass' });
      else this.scene.start(isLoggedIn() || hasChosen() ? 'Menu' : 'Login');
    });
  }
}
