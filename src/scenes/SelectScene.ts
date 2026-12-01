import * as Phaser from 'phaser';
import { hop } from '../art/anim';
import { sound } from '../audio/sound';
import { HEROES, unlockText, type HeroDef } from '../game/heroes';
import { unlockHeroWithGold } from '../game/economy';
import { equipSkin, getSave, selectHero } from '../game/save';
import { skinById, skinsOf } from '../game/skins';
import { BASE_H, BASE_W, button, COLORS, cornerSoundToggles, forestBackdrop, label, panel, toast } from '../ui/ui';

interface Portrait { hero: HeroDef; img: Phaser.GameObjects.Image; segs: Phaser.GameObjects.Image[]; x: number; y: number }

export class SelectScene extends Phaser.Scene {
  private portraits: Portrait[] = [];
  private t = 0;

  constructor() {
    super('Select');
  }

  create() {
    const W = BASE_W, H = BASE_H;
    const save = getSave();
    this.portraits = [];
    forestBackdrop(this);
    sound.music.play('menu');

    button(this, 110, 46, 160, 48, '← Menu', () => this.scene.start('Menu'), { color: COLORS.gray, size: 20 });
    cornerSoundToggles(this);
    label(this, W / 2, 46, 'Escolha sua lenda', 40, COLORS.goldText, '700').setOrigin(0.5);
    panel(this, W - 120, 46, 190, 50, { radius: 25 });
    label(this, W - 120, 46, `🪙 ${save.gold}`, 24, COLORS.goldText).setOrigin(0.5);

    HEROES.forEach((h, i) => {
      const x = 190 + i * 300;
      const y = 375;
      const unlocked = save.heroes.includes(h.id);
      const selected = save.hero === h.id;
      const card = panel(this, x, y, 280, 470, { radius: 26, stroke: selected ? COLORS.gold : COLORS.stroke, color: selected ? COLORS.panelHi : COLORS.panel });
      if (selected) card.setStrokeStyle(4, COLORS.gold);

      // retrato
      this.add.circle(x, y - 150, 74, h.color, unlocked ? 0.22 : 0.08).setStrokeStyle(3, h.color, unlocked ? 0.7 : 0.2);
      const segs: Phaser.GameObjects.Image[] = [];
      if (h.anim === 'snake') {
        for (let s = 5; s >= 1; s--) segs.push(this.add.image(x - 18 - s * 12, y - 130, 'fireseg').setScale(1.3 - s * 0.12).setBlendMode(Phaser.BlendModes.ADD));
      }
      const owned = skinsOf(h.id).filter((sk) => sk.currency === 'free' || save.skins.includes(sk.id));
      const skin = skinById(save.equipped[h.id], h.id);
      const cur = owned.includes(skin) ? skin : owned[0] ?? skin;
      const snake = h.anim === 'snake';
      const img = this.add.image(x, snake ? y - 150 : y - 82, cur?.tex ?? h.tex).setOrigin(0.5, snake ? 0.5 : 0.95).setScale(snake ? 1.9 : 1.45);
      if (!unlocked) { img.setTint(0x101418); segs.forEach((s) => s.setVisible(false)); }
      this.portraits.push({ hero: h, img, segs, x, y: snake ? y - 130 : y - 82 });
      if (!unlocked) label(this, x, y - 150, '🔒', 44).setOrigin(0.5);

      if (unlocked && owned.length > 1) {
        const pill = this.add.rectangle(x, y - 66, 170, 28, 0x9d4edd, 1).setRounded(14).setInteractive({ useHandCursor: true });
        label(this, x, y - 66, `🎨 ${cur.name}  ▸`, 14, '#ffffff', '600').setOrigin(0.5);
        pill.on('pointerup', () => {
          const next = owned[(owned.indexOf(cur) + 1) % owned.length];
          equipSkin(h.id, next.id);
          sound.select();
          this.scene.restart();
        });
      }
      label(this, x, y - 28, h.name, 30, COLORS.text, '700').setOrigin(0.5);
      label(this, x, y + 2, h.title, 15, COLORS.sub, '400').setOrigin(0.5);
      label(this, x, y + 42, h.desc, 16, COLORS.text, '400').setOrigin(0.5).setAlign('center').setWordWrapWidth(240);
      label(this, x, y + 100, `❤️ ${h.hp}    💨 ${h.speed}`, 18, COLORS.text).setOrigin(0.5);
      label(this, x, y + 134, h.kit.map((k) => k.icon).join('   '), 22).setOrigin(0.5);
      label(this, x, y + 158, `começa com ${h.kit[0].name}`, 13, COLORS.goldText, '500').setOrigin(0.5);

      const by = y + 198;
      if (unlocked) {
        const b = button(this, x, by, 220, 48, selected ? '✓ Escolhida' : 'Escolher', () => {
          selectHero(h.id);
          this.scene.restart();
        }, { color: selected ? 0xb07a2a : COLORS.green, size: 20 });
        if (selected) b.setEnabled(true);
        card.setInteractive({ useHandCursor: true }).on('pointerup', () => { if (!selected) { sound.select(); selectHero(h.id); this.scene.restart(); } });
      } else if (h.unlock.type === 'gold') {
        const cost = h.unlock.cost;
        const b = button(this, x, by, 220, 48, `Desbloquear ${unlockText(h.unlock)}`, async () => {
          b.setEnabled(false);
          const r = await unlockHeroWithGold(h.id, cost);
          if (!this.scene.isActive()) return;
          if (!r.ok) { toast(this, r.error); this.scene.restart(); return; }
          selectHero(h.id);
          sound.buy();
          this.cameras.main.flash(200, 255, 200, 120);
          this.scene.restart();
        }, { color: 0xb07a2a, size: 18 });
        b.setEnabled(save.gold >= cost);
      } else {
        const b = button(this, x, by, 220, 48, `🔒 ${unlockText(h.unlock)}`, () => undefined, { size: 16 });
        b.setEnabled(false);
      }
    });

    button(this, W / 2, H - 38, 300, 52, `▶  JOGAR`, () => this.scene.start('Game'), { size: 26 });
    this.input.keyboard?.once('keydown-ENTER', () => this.scene.start('Game'));
  }

  update(_t: number, dt: number) {
    this.t += dt / 1000;
    for (const p of this.portraits) {
      const s = 1.7;
      if (p.hero.anim === 'hop') {
        const h = hop(this.t * 5, 14);
        p.img.setScale(s * h.sx, s * h.sy).setY(p.y - h.lift);
      } else if (p.hero.anim === 'run') {
        p.img.setY(p.y - Math.abs(Math.sin(this.t * 9)) * 6).setAngle(Math.sin(this.t * 9) * 4);
      } else if (p.hero.anim === 'float') {
        p.img.setY(p.y - 8 - Math.sin(this.t * 2.5) * 6).setAngle(Math.sin(this.t * 1.7) * 5);
      } else {
        p.img.setY(p.y - 20 + Math.sin(this.t * 4) * 4);
        p.segs.forEach((g, i) => g.setY(p.y - 20 + Math.sin(this.t * 4 - (5 - i) * 0.7) * 8).setScale((1.3 - (5 - i) * 0.12) * (1 + Math.sin(this.t * 12 + i) * 0.06)));
      }
    }
  }
}
