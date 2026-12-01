import * as Phaser from 'phaser';
import { buyTreeUpgrade, collectTree, refreshIfStale } from '../game/economy';
import { getSave, idleFull, idlePending, treeLevel } from '../game/save';
import { currentIdleRate, TREE, treeCost, type TreeUpgrade } from '../game/tree';
import { BASE_H, BASE_W, button, COLORS, forestBackdrop, label, panel, cornerSoundToggles, type Button, toast } from '../ui/ui';
import { sound } from '../audio/sound';

const COLS = 3;
const CARD_W = 205;
const CARD_H = 165;
const GRID_X = 600;
const GRID_Y = 110;

export class TreeScene extends Phaser.Scene {
  private cards: Phaser.GameObjects.GameObject[] = [];
  private buttons: Button[] = [];
  private goldText!: Phaser.GameObjects.Text;
  private idleText!: Phaser.GameObjects.Text;
  private collectBtn!: Button;
  private sparkle!: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor() {
    super('Tree');
  }

  create() {
    const W = BASE_W, H = BASE_H;
    this.cards = [];
    this.buttons = [];
    forestBackdrop(this);
    sound.music.play('menu');

    // topo
    button(this, 110, 46, 160, 48, '← Menu', () => this.scene.start('Menu'), { color: COLORS.gray, size: 20 });
    cornerSoundToggles(this);
    label(this, W / 2 - 40, 46, 'Árvore-Mãe', 44, COLORS.goldText, '700').setOrigin(0.5);
    panel(this, W - 120, 46, 190, 50, { radius: 25 });
    this.goldText = label(this, W - 120, 46, '', 24, COLORS.goldText).setOrigin(0.5);

    // árvore
    const tree = this.add.image(300, 380, 'tree').setScale(1.05);
    this.tweens.add({ targets: tree, scaleY: 1.07, scaleX: 1.035, yoyo: true, repeat: -1, duration: 1800, ease: 'sine.inOut' });
    label(this, 300, 120, 'Fortaleça as lendas entre as partidas', 18, COLORS.sub, '400').setOrigin(0.5);

    // produção idle
    panel(this, 345, 650, 420, 96, { radius: 20 });
    label(this, 150, 626, '🌱 Produção (até 8 h)', 20, COLORS.text).setOrigin(0, 0.5);
    this.idleText = label(this, 150, 664, '', 17, COLORS.sub, '400').setOrigin(0, 0.5);
    this.collectBtn = button(this, 480, 650, 120, 48, 'Coletar', () => this.collect(), { color: 0xb07a2a, size: 20 });

    this.sparkle = this.add.particles(0, 0, 'spark', {
      speed: { min: 80, max: 260 }, lifespan: 600, scale: { start: 1.4, end: 0 }, alpha: { start: 1, end: 0 },
      blendMode: 'ADD', emitting: false,
    }).setDepth(50);

    button(this, GRID_X + CARD_W * 2.5 + 24, H - 40, CARD_W, 52, '▶  JOGAR', () => this.scene.start('Select'), { size: 24 });

    this.refresh();
    this.time.addEvent({ delay: 1000, loop: true, callback: () => this.refreshIdle() });
    refreshIfStale(this);
  }

  private refresh() {
    this.cards.forEach((o) => o.destroy());
    this.buttons.forEach((b) => b.destroy());
    this.cards = [];
    this.buttons = [];
    this.goldText.setText(`🪙 ${getSave().gold}`);
    TREE.forEach((u, i) => this.card(u, GRID_X + (i % COLS) * (CARD_W + 12) + CARD_W / 2, GRID_Y + Math.floor(i / COLS) * (CARD_H + 14) + CARD_H / 2));
    this.refreshIdle();
  }

  private card(u: TreeUpgrade, x: number, y: number) {
    const lv = treeLevel(u.id);
    const maxed = lv >= u.max;
    const cost = treeCost(u, lv);
    const gold = getSave().gold;
    const left = x - CARD_W / 2 + 16;

    this.cards.push(
      panel(this, x, y, CARD_W, CARD_H, { color: maxed ? 0x1f3a22 : COLORS.panel, stroke: maxed ? COLORS.gold : COLORS.stroke }),
      label(this, left, y - 52, u.icon, 30).setOrigin(0, 0.5),
      label(this, x + CARD_W / 2 - 14, y - 58, `${lv}/${u.max}`, 15, maxed ? COLORS.goldText : COLORS.sub).setOrigin(1, 0.5),
      label(this, left, y - 18, u.name, 19, COLORS.text).setOrigin(0, 0.5),
      label(this, left, y + 12, maxed ? u.effect(lv) : lv === 0 ? u.effect(1) : `${u.effect(lv)} → ${u.effect(lv + 1)}`, 13, COLORS.sub, '400')
        .setOrigin(0, 0.5).setWordWrapWidth(CARD_W - 28),
    );

    const b = button(this, x, y + 56, CARD_W - 32, 38, maxed ? 'MÁXIMO' : `🪙 ${cost}`, () => this.buy(u, x, y), {
      color: COLORS.green, size: 18,
    });
    b.setEnabled(!maxed && gold >= cost);
    this.buttons.push(b);
  }

  private busy = false;

  private async buy(u: TreeUpgrade, x: number, y: number) {
    const lv = treeLevel(u.id);
    if (this.busy || lv >= u.max || getSave().gold < treeCost(u, lv)) return;
    this.busy = true;
    const r = await buyTreeUpgrade(u.id, treeCost(u, lv), u.max);
    this.busy = false;
    if (!this.scene.isActive()) return;
    if (!r.ok) { toast(this, r.error); this.refresh(); return; }
    sound.buy();
    this.sparkle.explode(26, x, y);
    this.cameras.main.flash(120, 255, 230, 140);
    this.refresh();
    this.tweens.add({ targets: this.goldText, scale: { from: 1.25, to: 1 }, duration: 250 });
  }

  private async collect() {
    if (this.busy) return;
    this.busy = true;
    const n = await collectTree(currentIdleRate());
    this.busy = false;
    if (n <= 0 || !this.scene.isActive()) return;
    sound.collect();
    this.sparkle.explode(40, 300, 250);
    const t = label(this, 300, 200, `+${n} 🪙`, 40, COLORS.goldText, '700').setOrigin(0.5);
    this.tweens.add({ targets: t, y: 140, alpha: 0, duration: 1100, onComplete: () => t.destroy() });
    this.refresh();
  }

  private refreshIdle() {
    const rate = currentIdleRate();
    const pending = idlePending(rate);
    this.idleText.setText(`${rate.toLocaleString('pt-BR')} 🪙/min · acumulado ${pending}${idleFull() ? ' (cheio!)' : ''}`);
    this.collectBtn.setEnabled(pending > 0);
  }
}
