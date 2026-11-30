import * as Phaser from 'phaser';
import { hop } from '../art/anim';
import { getSave, idlePending } from '../game/save';
import { currentIdleRate } from '../game/tree';
import { pendingRewards } from '../game/daily';
import { passPending } from '../game/pass';
import { HEROES, heroById, type HeroDef } from '../game/heroes';
import { skinById } from '../game/skins';
import { displayName } from '../game/auth';
import { button, COLORS, cornerSoundToggles, forestBackdrop, IS_TOUCH, label, panel } from '../ui/ui';
import { sound } from '../audio/sound';
import { needsAccount, openGated } from '../ui/gate';

export class MenuScene extends Phaser.Scene {
  private saci!: Phaser.GameObjects.Image;
  private shadow!: Phaser.GameObjects.Image;
  private smoke!: Phaser.GameObjects.Particles.ParticleEmitter;
  private t = 0;
  private hero: HeroDef = HEROES[0];

  constructor() {
    super('Menu');
  }

  create() {
    const { width: W, height: H } = this.scale;
    forestBackdrop(this);
    sound.music.play('menu');

    // moldura de mata nas bordas
    const decor: [string, number, number, number][] = [
      ['bush2', 260, 690, 1.3], ['fern', 380, 700, 1.4], ['bush', 1190, 650, 1.7],
      ['bush2', 1040, 700, 1.3], ['mushroom', 960, 660, 1.4], ['bush2', 1180, 110, 1.4],
      ['fern', 60, 300, 1.3], ['mushroom', 1230, 380, 1.2],
    ];
    decor.forEach(([k, x, y, s]) => this.add.image(x, y, k).setScale(s).setOrigin(0.5, 0.85));
    label(this, W / 2, 128, 'LENDAS DA MATA', 92, COLORS.goldText, '700').setOrigin(0.5).setShadow(0, 6, 'rgba(0,0,0,0.6)', 0, false, true);
    label(this, W / 2, 200, 'As lendas despertaram para defender a floresta', 24, COLORS.sub, '400').setOrigin(0.5);

    // a lenda escolhida (com a skin equipada) no centro do menu
    const save = getSave();
    this.hero = heroById(save.heroes.includes(save.hero) ? save.hero : 'saci');
    const skin = skinById(save.equipped[this.hero.id], this.hero.id);
    const tex = skin.currency === 'free' || save.skins.includes(skin.id) ? skin.tex : this.hero.tex;
    const snake = this.hero.anim === 'snake';
    this.shadow = this.add.image(W / 2, 452, 'shadow').setScale(2.4);
    this.saci = this.add.image(W / 2, snake ? 400 : 452, tex).setOrigin(0.5, snake ? 0.5 : 0.95).setScale(snake ? 2.8 : 2.4);
    this.smoke = this.add.particles(0, 0, 'puff', {
      frequency: 180, lifespan: 1300, speedY: { min: -50, max: -25 }, speedX: { min: -10, max: 10 },
      scale: { start: 0.25, end: 0.9 }, alpha: { start: 0.45, end: 0 },
    });
    if (this.hero.id !== 'saci') this.smoke.stop();

    button(this, W / 2, 530, 300, 64, '▶  JOGAR', () => this.scene.start('Select'), { size: 28 });
    const pending = idlePending(currentIdleRate());
    const badge = (x: number, n: number) => {
      if (n <= 0) return;
      const b = this.add.circle(x, 588, 15, COLORS.red).setStrokeStyle(2, 0xffffff).setDepth(5);
      label(this, x, 588, String(n), 16, '#ffffff', '700').setOrigin(0.5).setDepth(6);
      this.tweens.add({ targets: b, scale: 1.2, yoyo: true, repeat: -1, duration: 500 });
    };
    const row = [W / 2 - 345, W / 2 - 115, W / 2 + 115, W / 2 + 345];
    button(this, row[0], 612, 210, 54, `🌳 Árvore${pending > 0 ? ` (+${pending})` : ''}`, () => this.scene.start('Tree'), { color: 0xb07a2a, size: 19 });
    const lock = needsAccount() ? ' 🔒' : '';
    button(this, row[1], 612, 210, 54, `📅 Diário${lock}`, () => openGated(this, 'Daily'), { color: COLORS.blue, size: 19 });
    badge(row[1] + 95, pendingRewards());
    button(this, row[2], 612, 210, 54, `🎫 Passe${lock}`, () => openGated(this, 'Pass'), { color: 0xd4a017, size: 19 });
    badge(row[2] + 95, passPending());
    button(this, row[3], 612, 210, 54, `🛒 Loja${lock}`, () => openGated(this, 'Store'), { color: COLORS.purple, size: 19 });

    cornerSoundToggles(this);
    button(this, 130, 46, 220, 48, `👤 ${displayName()}`, () => this.scene.start('Profile'), { color: COLORS.gray, size: 18 });
    button(this, 330, 46, 160, 48, `🏆 Ranking${needsAccount() ? ' 🔒' : ''}`, () => openGated(this, 'Ranking'), { color: 0xd4a017, size: 18 });

    // moedas
    panel(this, W - 330, 46, 190, 50, { radius: 25 });
    label(this, W - 330, 46, `💎 ${getSave().seeds}`, 24, '#ffe9b0').setOrigin(0.5);
    panel(this, W - 120, 46, 190, 50, { radius: 25 });
    label(this, W - 120, 46, `🪙 ${getSave().gold}`, 24, COLORS.goldText).setOrigin(0.5);

    label(this, W / 2, H - 22, IS_TOUCH ? 'Arraste o dedo na tela para mover · sua lenda ataca sozinha' : 'WASD ou setas para mover · sua lenda ataca sozinha · ESC pausa', 16, COLORS.sub, '400').setOrigin(0.5);

    this.input.keyboard?.once('keydown-ENTER', () => this.scene.start('Select'));
    this.input.keyboard?.once('keydown-SPACE', () => this.scene.start('Select'));
  }

  update(_t: number, dt: number) {
    this.t += dt / 1000;
    const anim = this.hero.anim;
    if (anim === 'hop') {
      const p = hop(this.t * 5, 34);
      this.saci.setScale(2.4 * p.sx, 2.4 * p.sy);
      this.saci.y = 452 - p.lift * 1.3;
      this.saci.setAngle(Math.sin(this.t * 2.5) * 6);
      this.shadow.setScale(2.4 * p.shadow);
      this.smoke.setPosition(this.saci.x + 52, this.saci.y - 140);
    } else if (anim === 'run') {
      const b = Math.abs(Math.sin(this.t * 7));
      this.saci.y = 452 - b * 14;
      this.saci.setAngle(Math.sin(this.t * 7) * 4);
      this.shadow.setScale(2.4 * (1 - b * 0.15));
    } else if (anim === 'float') {
      this.saci.y = 430 - Math.sin(this.t * 2.5) * 12;
      this.saci.setAngle(Math.sin(this.t * 1.7) * 5);
      this.shadow.setScale(2.1 + Math.sin(this.t * 2.5) * 0.1);
    } else {
      this.saci.y = 400 + Math.sin(this.t * 3) * 10;
      this.saci.setAngle(Math.sin(this.t * 2) * 6);
    }
  }
}
