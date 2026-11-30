import * as Phaser from 'phaser';
import { sound } from '../audio/sound';
import { checkout, PAYMENTS_MODE, type PayMethod } from '../game/payments';
import { addSkin, equipSkin, getSave, spendGold, spendSeeds } from '../game/save';
import { CURRENCY_ICON, RARITY_COLOR, SKINS, type SkinDef } from '../game/skins';
import { heroById } from '../game/heroes';
import { brl, buyWithSeeds, deliver, GOLD_TRADES, LEGENDS, NOADS, owned, priceLabel, SEED, SEED_PACKS, STARTER, type Product } from '../game/store';
import { button, COLORS, cornerSoundToggles, forestBackdrop, label, panel, Z, type Button } from '../ui/ui';

type Obj = Phaser.GameObjects.GameObject;

export class StoreScene extends Phaser.Scene {
  private dynamic: Obj[] = [];
  private buttons: Button[] = [];
  private modal: Obj[] = [];
  private seedText!: Phaser.GameObjects.Text;
  private goldText!: Phaser.GameObjects.Text;
  private sparkle!: Phaser.GameObjects.Particles.ParticleEmitter;
  private boitataImg!: Phaser.GameObjects.Image;
  private t = 0;
  private tab: 'coins' | 'skins' = 'coins';
  private tabButtons: Button[] = [];
  private portraits: Phaser.GameObjects.Image[] = [];

  constructor() {
    super('Store');
  }

  create() {
    const { width: W } = this.scale;
    this.dynamic = [];
    this.buttons = [];
    this.modal = [];
    forestBackdrop(this);
    sound.music.play('menu');
    cornerSoundToggles(this);

    button(this, 110, 46, 160, 48, '← Menu', () => this.scene.start('Menu'), { color: COLORS.gray, size: 20 });
    this.tabButtons = [];
    panel(this, W - 330, 46, 190, 50, { radius: 25 });
    this.seedText = label(this, W - 330, 46, '', 24, '#ffe9b0').setOrigin(0.5);
    panel(this, W - 120, 46, 190, 50, { radius: 25 });
    this.goldText = label(this, W - 120, 46, '', 24, COLORS.goldText).setOrigin(0.5);

    this.sparkle = this.add.particles(0, 0, 'spark', {
      speed: { min: 80, max: 280 }, lifespan: 700, scale: { start: 1.4, end: 0 }, alpha: { start: 1, end: 0 },
      blendMode: 'ADD', emitting: false,
    }).setDepth(Z.overlay + 50);


    this.refresh();
  }

  update(_t: number, dt: number) {
    this.t += dt / 1000;
    if (this.boitataImg?.active) this.boitataImg.setY(228 + Math.sin(this.t * 3) * 5);
    this.portraits.forEach((p, i) => { if (p.active) p.setY((p.getData('y0') as number) - Math.abs(Math.sin(this.t * 4 + i)) * 8); });
  }

  private refresh() {
    this.dynamic.forEach((o) => o.destroy());
    this.buttons.forEach((b) => b.destroy());
    this.dynamic = [];
    this.buttons = [];
    const s = getSave();
    this.seedText.setText(`${SEED} ${s.seeds}`);
    this.goldText.setText(`🪙 ${s.gold}`);

    this.portraits = [];
    this.tabButtons.forEach((b) => b.destroy());
    const W = this.scale.width;
    this.tabButtons = [
      button(this, W / 2 - 160, 46, 200, 48, '💰 Moedas', () => { this.tab = 'coins'; this.refresh(); }, { color: this.tab === 'coins' ? COLORS.green : COLORS.gray, size: 20 }),
      button(this, W / 2 + 60, 46, 200, 48, '🎨 Skins', () => { this.tab = 'skins'; this.refresh(); }, { color: this.tab === 'skins' ? COLORS.purple : COLORS.gray, size: 20 }),
    ];
    if (this.tab === 'skins') { this.skinsTab(); return; }

    this.add2(label(this, 460, 120, `${SEED} Diamantes`, 22, COLORS.text, '700').setOrigin(0, 0.5));
    this.add2(label(this, 460, 364, '🪙 Trocar diamantes por moedas', 22, COLORS.text, '700').setOrigin(0, 0.5));
    this.add2(label(this, 460, 530, '🧙 Lendas e extras', 22, COLORS.text, '700').setOrigin(0, 0.5));
    this.starterCard();
    SEED_PACKS.forEach((p, i) => this.card(p, 553 + i * 198, 240, 185, 200));
    GOLD_TRADES.forEach((p, i) => this.card(p, 585 + i * 264, 448, 250, 120));
    LEGENDS.forEach((p, i) => this.card(p, 650 + i * 400, 608, 380, 110));
    this.card(NOADS, 1050, 608, 380, 110);
  }

  private add2<T extends Obj>(o: T) {
    this.dynamic.push(o);
    return o;
  }

  // ------------------------------------------------------------ aba Skins

  private skinsTab() {
    const list = SKINS.filter((s) => s.currency !== 'free');
    list.forEach((s, i) => this.skinCard(s, 140 + (i % 5) * 250, 200 + Math.floor(i / 5) * 172));
    this.add2(label(this, this.scale.width / 2, 100, '🪙 skins simples com moedas  ·  💎 skins com efeitos  ·  🎫 exclusivas do Passe da Mata', 15, COLORS.sub, '400').setOrigin(0.5));
  }

  private skinCard(s: SkinDef, x: number, y: number) {
    const save = getSave();
    const has = save.skins.includes(s.id);
    const using = save.equipped[s.hero] === s.id;
    const rc = RARITY_COLOR[s.rarity];
    const w = 236, h = 162;
    this.add2(panel(this, x, y, w, h, { radius: 20, stroke: rc }));
    const px = x - 62, py = y + 20;
    if (s.fx.aura !== undefined) {
      this.add2(this.add.image(px, py - 26, 'aura').setTint(s.fx.aura).setBlendMode(Phaser.BlendModes.ADD).setScale(0.75));
    } else {
      this.add2(this.add.circle(px, py - 26, 42, rc, 0.15));
    }
    if (s.fx.trailKey) {
      this.add2(this.add.particles(px, py - 10, s.fx.trailKey, {
        frequency: 160, lifespan: 800, speedX: { min: -25, max: 25 }, speedY: { min: -35, max: -10 },
        scale: { start: 0.55, end: 0 }, alpha: { start: 0.9, end: 0 }, tint: s.fx.trailTint ?? 0xffffff,
        blendMode: s.fx.trailKey === 'confetti' || s.fx.trailKey === 'leaf' ? 'NORMAL' : 'ADD',
      }));
    }
    const img = this.add2(this.add.image(px, py + 14, s.tex).setOrigin(0.5, 0.95).setScale(s.hero === 'boitata' ? 1.2 : 1));
    img.setData('y0', py + 14);
    this.portraits.push(img);

    const tx = x - 14;
    this.add2(this.add.rectangle(tx + 46, y - 60, 92, 22, rc).setRounded(11));
    this.add2(label(this, tx + 46, y - 60, s.rarity.toUpperCase(), 12, '#ffffff', '700').setOrigin(0.5));
    this.add2(label(this, tx, y - 30, s.name, 16, COLORS.text, '700').setOrigin(0, 0.5).setWordWrapWidth(120));
    this.add2(label(this, tx, y + 4, heroById(s.hero).name, 13, COLORS.sub, '500').setOrigin(0, 0.5));

    let text: string;
    let enabled: boolean;
    if (has) {
      text = using ? '✓ Em uso' : 'Equipar';
      enabled = !using;
    } else if (s.currency === 'pass') {
      text = '🎫 Passe';
      enabled = true;
    } else {
      text = `${CURRENCY_ICON[s.currency]} ${s.price}`;
      enabled = s.currency === 'gold' ? save.gold >= s.price : save.seeds >= s.price;
    }
    const b = button(this, tx + 52, y + 48, 108, 38, text, () => {
      if (has) { equipSkin(s.hero, s.id); this.refresh(); return; }
      if (s.currency === 'pass') { this.scene.start('Pass'); return; }
      const paid = s.currency === 'gold' ? spendGold(s.price) : spendSeeds(s.price);
      if (!paid) return;
      addSkin(s.id);
      equipSkin(s.hero, s.id);
      this.refresh();
      this.celebrate(x, y, `${s.name} é sua!`);
    }, { color: has ? COLORS.blue : s.currency === 'gold' ? 0xb07a2a : s.currency === 'pass' ? COLORS.purple : 0x2a8fd6, size: 15 });
    b.setEnabled(enabled);
    this.buttons.push(b);
  }

  private starterCard() {
    const p = STARTER;
    const x = 230, y = 390;
    const done = owned(p);
    this.add2(panel(this, x, y, 380, 500, { radius: 28, stroke: COLORS.gold, color: 0x1f2a1a }));
    this.add2(this.add.rectangle(x, y - 250, 170, 30, COLORS.red).setRounded(15));
    this.add2(label(this, x, y - 250, p.badge ?? '', 15, '#ffffff', '700').setOrigin(0.5));
    this.add2(this.add.circle(x, 222, 72, 0xffa020, 0.18).setStrokeStyle(3, 0xffa020, 0.6));
    for (let i = 5; i >= 1; i--) {
      this.add2(this.add.image(x - 14 - i * 11, 240, 'fireseg').setScale(1.2 - i * 0.1).setBlendMode(Phaser.BlendModes.ADD));
    }
    this.boitataImg = this.add2(this.add.image(x + 10, 228, 'boitata').setScale(1.6));
    this.add2(label(this, x, 318, p.name, 34, COLORS.goldText, '700').setOrigin(0.5));
    const items = ['🔥 Boitatá desbloqueada', `${SEED} 100 diamantes`, '🪙 500 moedas'];
    items.forEach((t, i) => this.add2(label(this, x - 130, 368 + i * 36, t, 20, COLORS.text, '500').setOrigin(0, 0.5)));
    this.add2(label(this, x, 488, 'Vale mais de 3x o preço dos diamantes avulsos', 14, COLORS.sub, '400').setOrigin(0.5));
    const b = button(this, x, 560, 300, 60, done ? '✓ Já é seu' : brl(p.price), () => this.openCheckout(p), { color: COLORS.green, size: 26 });
    b.setEnabled(!done);
    this.buttons.push(b);
  }

  private card(p: Product, x: number, y: number, w: number, h: number) {
    const s = getSave();
    const done = owned(p);
    const tall = h >= 180;
    this.add2(panel(this, x, y, w, h, { radius: 20, stroke: p.badge ? COLORS.gold : COLORS.stroke }));
    if (p.badge) {
      this.add2(this.add.rectangle(x, y - h / 2, 130, 26, p.badge === 'POPULAR' ? COLORS.blue : COLORS.purple).setRounded(13));
      this.add2(label(this, x, y - h / 2, p.badge, 13, '#ffffff', '700').setOrigin(0.5));
    }
    if (tall) {
      this.add2(label(this, x, y - 52, p.icon, 46).setOrigin(0.5));
      this.add2(label(this, x, y + 2, p.name, 20, COLORS.text, '700').setOrigin(0.5));
      this.add2(label(this, x, y + 28, p.desc, 14, COLORS.sub, '400').setOrigin(0.5));
    } else {
      this.add2(label(this, x - w / 2 + 22, y - 18, `${p.icon} ${p.name}`, 20, COLORS.text, '700').setOrigin(0, 0.5));
      this.add2(label(this, x - w / 2 + 22, y + 10, p.desc, 14, COLORS.sub, '400').setOrigin(0, 0.5));
    }

    const bw = tall ? w - 30 : 110;
    const bx = tall ? x : x + w / 2 - bw / 2 - 14;
    const by = tall ? y + 70 : y + (h > 110 ? 30 : 0);
    const affordable = p.currency === 'brl' || s.seeds >= p.price;
    const text = done ? '✓ Seu' : priceLabel(p);
    const b = button(this, bx, by, bw, 40, text, () => {
      if (p.currency === 'brl') this.openCheckout(p);
      else this.tradeSeeds(p, x, y);
    }, { color: p.currency === 'brl' ? COLORS.green : 0xb07a2a, size: 18 });
    b.setEnabled(!done && affordable);
    this.buttons.push(b);
  }


  private celebrate(x: number, y: number, msg: string) {
    sound.buy();
    this.sparkle.explode(36, x, y);
    this.cameras.main.flash(150, 255, 230, 140);
    const t = label(this, this.scale.width / 2, 120, msg, 30, COLORS.goldText, '700').setOrigin(0.5).setDepth(Z.overlay + 60);
    this.tweens.add({ targets: t, y: 90, alpha: 0, delay: 900, duration: 700, onComplete: () => t.destroy() });
  }

  private tradeSeeds(p: Product, x: number, y: number) {
    if (!buyWithSeeds(p)) return;
    this.refresh();
    this.celebrate(x, y, `+ ${p.name}!`);
  }

  // ------------------------------------------------------------ checkout (dinheiro real)

  private closeModal() {
    this.modal.forEach((o) => o.destroy());
    this.modal = [];
  }

  private openCheckout(p: Product) {
    this.closeModal();
    const { width: W, height: H } = this.scale;
    const D = Z.overlay;
    const m = <T extends Obj & Phaser.GameObjects.Components.Depth>(o: T, d = 1) => { this.modal.push(o); o.setDepth(D + d); return o; };
    let method: PayMethod = 'pix';

    const shade = m(this.add.rectangle(0, 0, W, H, 0x02080a, 0.78).setOrigin(0), 0);
    shade.setInteractive(); // bloqueia cliques no fundo
    m(panel(this, W / 2, H / 2, 600, 440, { radius: 28, stroke: COLORS.gold }));
    m(label(this, W / 2, H / 2 - 178, 'Finalizar compra', 32, COLORS.text, '700').setOrigin(0.5), 2);
    m(label(this, W / 2, H / 2 - 128, `${p.icon} ${p.name}`, 24, COLORS.goldText, '600').setOrigin(0.5), 2);
    m(label(this, W / 2, H / 2 - 96, p.desc, 16, COLORS.sub, '400').setOrigin(0.5), 2);
    m(label(this, W / 2, H / 2 - 52, brl(p.price), 40, '#ffffff', '700').setOrigin(0.5), 2);

    // escolha do método
    const pick = (id: PayMethod, x: number, text: string) => {
      const r = m(this.add.rectangle(x, H / 2 + 14, 200, 52, COLORS.panelHi).setRounded(16), 2);
      const t = m(label(this, x, H / 2 + 14, text, 20, COLORS.text, '600').setOrigin(0.5), 3);
      r.setInteractive({ useHandCursor: true }).on('pointerup', () => { method = id; sound.select(); paint(); });
      return { r, t, id };
    };
    const opts = [pick('pix', W / 2 - 110, '⚡ Pix'), pick('card', W / 2 + 110, '💳 Cartão')];
    const paint = () => opts.forEach((o) => o.r.setStrokeStyle(o.id === method ? 4 : 2, o.id === method ? COLORS.gold : COLORS.stroke));
    paint();

    if (PAYMENTS_MODE === 'test') {
      m(label(this, W / 2, H / 2 + 70, 'MODO DE TESTE: nenhum valor é cobrado.', 15, '#ffb36b', '700').setOrigin(0.5), 2);
      m(label(this, W / 2, H / 2 + 92, 'Pix e cartão reais entram quando ligarmos o Mercado Pago.', 14, COLORS.sub, '400').setOrigin(0.5), 2);
    }

    const pay = button(this, W / 2 - 80, H / 2 + 160, 300, 56, PAYMENTS_MODE === 'test' ? 'Simular pagamento' : `Pagar ${brl(p.price)}`, async () => {
      pay.setEnabled(false);
      pay.setText('Processando...');
      let ok = false;
      try { ok = await checkout(p, method); } catch { ok = false; }
      this.closeModal();
      if (!ok) return;
      deliver(p);
      this.refresh();
      this.celebrate(W / 2, H / 2, 'Compra concluída!');
    }, { color: COLORS.green, size: 22, depth: D + 4 });
    const cancel = button(this, W / 2 + 160, H / 2 + 160, 150, 56, 'Cancelar', () => this.closeModal(), { color: COLORS.gray, size: 20, depth: D + 4 });
    this.modal.push(...pay.objects, ...cancel.objects);
  }
}
