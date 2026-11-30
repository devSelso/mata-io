import * as Phaser from 'phaser';
import { needsAccount } from '../ui/gate';
import { sound } from '../audio/sound';
import {
  claim, daysLeft, freeReward, pass, PASS_PRODUCT, passTier, premiumReward, rewardIcon, rewardText, SEASON, TIERS, XP_PER_TIER, type Reward,
} from '../game/pass';
import { brl } from '../game/store';
import { SKINS } from '../game/skins';
import { openCheckout } from '../ui/checkout';
import { button, COLORS, cornerSoundToggles, forestBackdrop, label, panel } from '../ui/ui';

const COL_W = 136;
const TRACK_X = 250; // onde começa a trilha (à direita das etiquetas)
const ROW_FREE = 352;
const ROW_PREM = 515;

export class PassScene extends Phaser.Scene {
  private track!: Phaser.GameObjects.Container;
  private scrollX = 0;
  private maxScroll = 0;
  private dragStart: { x: number; scroll: number } | null = null;
  private dragged = false;
  private sparkle!: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor() {
    super('Pass');
  }

  create() {
    if (needsAccount()) { this.scene.start('Login', { mode: 'signup' }); return; }
    const { width: W } = this.scale;
    const p = pass();
    const tier = passTier();
    forestBackdrop(this);
    sound.music.play('menu');

    // ------------- cabeçalho
    button(this, 110, 46, 160, 48, '← Menu', () => this.scene.start('Menu'), { color: COLORS.gray, size: 20 });
    label(this, W / 2, 40, '🎫 Passe de Batalha', 36, COLORS.goldText, '700').setOrigin(0.5);
    label(this, W / 2, 76, `${SEASON.name} · termina em ${daysLeft()} dias`, 16, COLORS.sub, '400').setOrigin(0.5);

    panel(this, 420, 150, 760, 70, { radius: 22 });
    this.add.circle(80, 150, 30, COLORS.gold).setStrokeStyle(3, 0xffffff);
    label(this, 80, 150, String(tier), 26, '#1b1420', '700').setOrigin(0.5);
    label(this, 124, 132, tier >= TIERS ? 'Passe completo!' : `Nível ${tier} → ${tier + 1}`, 18, COLORS.text, '700').setOrigin(0, 0.5);
    const into = tier >= TIERS ? XP_PER_TIER : p.xp - tier * XP_PER_TIER;
    this.add.rectangle(124, 162, 560, 16, 0x0b1a14).setOrigin(0, 0.5).setRounded(8);
    if (into > 10) this.add.rectangle(124, 162, 560 * (into / XP_PER_TIER), 16, COLORS.blue).setOrigin(0, 0.5).setRounded(8);
    label(this, 700, 162, `${into} / ${XP_PER_TIER} XP`, 14, COLORS.sub, '500').setOrigin(0, 0.5);

    if (p.premium) {
      panel(this, 1040, 150, 380, 70, { radius: 22, stroke: COLORS.gold, color: 0x2a2010 });
      label(this, 1040, 150, '✓ Passe da Mata ativo', 22, COLORS.goldText, '700').setOrigin(0.5);
    } else {
      button(this, 1040, 150, 380, 64, `Comprar Passe da Mata · ${brl(PASS_PRODUCT.price)}`, () => {
        openCheckout(this, PASS_PRODUCT, () => { sound.buy(); this.cameras.main.flash(250, 255, 220, 120); this.scene.restart(); });
      }, { color: COLORS.purple, size: 20 });
    }
    label(this, W / 2, 212, 'Ganhe XP jogando partidas e completando missões. Arraste para ver todos os níveis.', 15, COLORS.sub, '400').setOrigin(0.5);

    // ------------- trilha (rolável)
    this.track = this.add.container(0, 0);
    this.sparkle = this.add.particles(0, 0, 'spark', {
      speed: { min: 80, max: 240 }, lifespan: 600, scale: { start: 1.2, end: 0 }, alpha: { start: 1, end: 0 }, blendMode: 'ADD', emitting: false,
    }).setDepth(60);
    for (let t = 1; t <= TIERS; t++) this.column(t, tier);
    this.maxScroll = Math.max(0, TRACK_X + TIERS * COL_W + 40 - W);
    this.scrollX = Phaser.Math.Clamp((Math.max(1, tier) - 3) * COL_W, 0, this.maxScroll);
    this.applyScroll();

    // etiquetas fixas à esquerda (por cima da trilha)
    this.add.rectangle(0, 236, TRACK_X - 10, 360, 0x0b1a14, 0.96).setOrigin(0).setDepth(20);
    label(this, 120, ROW_FREE, 'Grátis', 22, COLORS.text, '700').setOrigin(0.5).setDepth(21);
    label(this, 120, ROW_FREE + 30, 'para todos', 14, COLORS.sub, '400').setOrigin(0.5).setDepth(21);
    label(this, 120, ROW_PREM, '🎫 Passe', 22, COLORS.goldText, '700').setOrigin(0.5).setDepth(21);
    label(this, 120, ROW_PREM + 30, p.premium ? 'ativo' : 'da Mata', 14, COLORS.sub, '400').setOrigin(0.5).setDepth(21);

    // arrastar / rodinha do mouse
    this.input.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      if (ptr.y > 236 && ptr.y < 600) { this.dragStart = { x: ptr.x, scroll: this.scrollX }; this.dragged = false; }
    });
    this.input.on('pointermove', (ptr: Phaser.Input.Pointer) => {
      if (!this.dragStart || !ptr.isDown) return;
      const dx = ptr.x - this.dragStart.x;
      if (Math.abs(dx) > 8) this.dragged = true;
      this.scrollX = Phaser.Math.Clamp(this.dragStart.scroll - dx, 0, this.maxScroll);
      this.applyScroll();
    });
    this.input.on('pointerup', () => { this.dragStart = null; });
    this.input.on('wheel', (_p: unknown, _o: unknown, dx: number, dy: number) => {
      this.scrollX = Phaser.Math.Clamp(this.scrollX + (Math.abs(dx) > Math.abs(dy) ? dx : dy), 0, this.maxScroll);
      this.applyScroll();
    });

    cornerSoundToggles(this);
  }

  private applyScroll() {
    this.track.x = -this.scrollX;
  }

  private column(t: number, tier: number) {
    const p = pass();
    const x = TRACK_X + (t - 1) * COL_W + COL_W / 2;
    const reached = t <= tier;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => { this.track.add(o); return o; };

    // número do nível
    add(this.add.circle(x, 256, 18, reached ? COLORS.gold : 0x24392f).setStrokeStyle(2, reached ? 0xffffff : COLORS.stroke));
    add(label(this, x, 256, String(t), 16, reached ? '#1b1420' : COLORS.sub, '700').setOrigin(0.5));
    if (t < TIERS) add(this.add.rectangle(x + 18, 256, COL_W - 36, 4, t < tier ? COLORS.gold : 0x24392f).setOrigin(0, 0.5));

    this.cell(x, ROW_FREE, freeReward(t), reached, p.free.includes(t), true, () => claim('free', t), add);
    this.cell(x, ROW_PREM, premiumReward(t), reached, p.prem.includes(t), p.premium, () => claim('prem', t), add);
  }

  private cell(
    x: number, y: number, r: Reward, reached: boolean, claimed: boolean, open: boolean,
    doClaim: () => boolean, add: <T extends Phaser.GameObjects.GameObject>(o: T) => T,
  ) {
    const ready = reached && open && !claimed;
    const isSkin = r.kind === 'skin';
    const box = add(this.add.rectangle(x, y, COL_W - 14, 142, ready ? COLORS.panelHi : COLORS.panel, claimed ? 0.5 : 0.94)
      .setRounded(18).setStrokeStyle(ready ? 4 : 2, ready ? COLORS.gold : isSkin ? COLORS.purple : COLORS.stroke));
    if (isSkin) {
      const skin = SKINS.find((s) => s.id === r.skin);
      if (skin) add(this.add.image(x, y + 14, skin.tex).setOrigin(0.5, 0.95).setScale(0.85).setAlpha(claimed ? 0.5 : 1));
      add(label(this, x, y + 42, rewardText(r), 13, COLORS.text, '700').setOrigin(0.5).setAlign('center').setWordWrapWidth(COL_W - 24));
    } else {
      add(label(this, x, y - 18, rewardIcon(r), 40).setOrigin(0.5).setAlpha(claimed ? 0.5 : 1));
      add(label(this, x, y + 30, rewardText(r), 20, r.kind === 'diamond' ? '#9fe4ff' : COLORS.goldText, '700').setOrigin(0.5));
    }
    if (claimed) add(label(this, x + 40, y - 54, '✓', 22, '#4be06a', '700').setOrigin(0.5));
    else if (!open) add(label(this, x + 40, y - 54, '🔒', 18).setOrigin(0.5));
    if (ready) {
      add(label(this, x, y + 62, 'PEGAR', 13, COLORS.goldText, '700').setOrigin(0.5));
      box.setInteractive({ useHandCursor: true }).on('pointerup', () => {
        if (this.dragged) return;
        if (doClaim()) {
          sound.collect();
          this.sparkle.explode(24, x - this.scrollX, y);
          this.time.delayedCall(350, () => this.scene.restart());
        }
      });
    }
  }
}
