import * as Phaser from 'phaser';
import { needsAccount } from '../ui/gate';
import { sound } from '../audio/sound';
import { checkout, PAYMENTS_MODE, type PayMethod } from '../game/payments';
import { buySkin, deliverPurchase, refreshIfStale, tradeDiamonds } from '../game/economy';
import { equipSkin, getSave } from '../game/save';
import { CURRENCY_ICON, goldSkinPrice, ownedGoldSkins, RARITY_COLOR, SKINS, type SkinDef } from '../game/skins';
import { HEROES } from '../game/heroes';
import { brl, GOLD_TRADES, LEGENDS, NOADS, owned, priceLabel, SEED, SEED_PACKS, STARTER, type Product } from '../game/store';
import { BASE_H, BASE_W, button, COLORS, cornerSoundToggles, forestBackdrop, label, panel, Z, type Button, toast } from '../ui/ui';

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
  private skinHero: string | null = null; // null = mostrando as 4 lendas

  constructor() {
    super('Store');
  }

  create() {
    if (needsAccount()) { this.scene.start('Login', { mode: 'signup' }); return; }
    const W = BASE_W;
    this.dynamic = [];
    this.buttons = [];
    this.modal = [];
    forestBackdrop(this);
    sound.music.play('menu');
    cornerSoundToggles(this);
    refreshIfStale(this);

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
    const W = BASE_W;
    this.tabButtons = [
      button(this, W / 2 - 160, 46, 200, 48, '💰 Moedas', () => { this.tab = 'coins'; this.refresh(); }, { color: this.tab === 'coins' ? COLORS.green : COLORS.gray, size: 20 }),
      button(this, W / 2 + 60, 46, 200, 48, '🎨 Skins', () => { this.tab = 'skins'; this.skinHero = null; this.refresh(); }, { color: this.tab === 'skins' ? COLORS.purple : COLORS.gray, size: 20 }),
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
    const W = BASE_W;
    const save = getSave();

    // passo 1: só as 4 lendas, grandes
    if (!this.skinHero) {
      this.add2(label(this, W / 2, 120, 'Escolha a lenda para ver as skins', 26, COLORS.text, '700').setOrigin(0.5));
      HEROES.forEach((h, i) => {
        const x = W / 2 + (i - 1.5) * 290, y = 400;
        const skins = SKINS.filter((s) => s.hero === h.id && s.currency !== 'free');
        const owned = skins.filter((s) => save.skins.includes(s.id)).length;
        const card = this.add2(panel(this, x, y, 260, 400, { radius: 28, stroke: h.color }));
        this.add2(this.add.circle(x, y - 60, 100, h.color, 0.18).setStrokeStyle(3, h.color, 0.6));
        const snake = h.anim === 'snake';
        const img = this.add2(this.add.image(x, snake ? y - 60 : y + 8, h.tex).setOrigin(0.5, snake ? 0.5 : 0.95).setScale(snake ? 2.6 : 2));
        img.setData('y0', img.y);
        this.portraits.push(img);
        this.add2(label(this, x, y + 90, h.name, 32, COLORS.text, '700').setOrigin(0.5));
        this.add2(label(this, x, y + 128, `${skins.length} skins · ${owned} suas`, 17, COLORS.sub, '500').setOrigin(0.5));
        this.add2(label(this, x, y + 166, 'Ver skins ›', 18, COLORS.goldText, '700').setOrigin(0.5));
        card.setInteractive({ useHandCursor: true })
          .on('pointerover', () => card.setStrokeStyle(4, COLORS.gold))
          .on('pointerout', () => card.setStrokeStyle(2, h.color))
          .on('pointerup', () => { this.skinHero = h.id; sound.select(); this.refresh(); });
      });
      return;
    }

    // passo 2: as skins da lenda escolhida
    const hero = HEROES.find((h) => h.id === this.skinHero)!;
    this.buttons.push(button(this, 130, 116, 180, 46, '‹ Lendas', () => { this.skinHero = null; this.refresh(); }, { color: COLORS.gray, size: 18 }));
    this.add2(label(this, W / 2, 116, `Skins de ${hero.name}`, 28, COLORS.text, '700').setOrigin(0.5));
    const list = SKINS.filter((s) => s.hero === this.skinHero && s.currency !== 'free');
    list.forEach((s, i) => this.skinCard(s, 230 + (i % 3) * 410, 290 + Math.floor(i / 3) * 236));
    this.add2(label(this, W / 2, 158, '🪙 skins simples (cada uma fica mais cara)  ·  💎 skins com efeitos  ·  🎫 exclusivas do Passe', 15, COLORS.sub, '400').setOrigin(0.5));
  }

  private skinCard(s: SkinDef, x: number, y: number) {
    const save = getSave();
    const has = save.skins.includes(s.id);
    const using = save.equipped[s.hero] === s.id;
    const rc = RARITY_COLOR[s.rarity];
    const price = s.currency === 'gold' ? goldSkinPrice(ownedGoldSkins(save.skins)) : s.price;
    const w = 390, h = 216;
    this.add2(panel(this, x, y, w, h, { radius: 24, stroke: rc }));
    const px = x - 112, py = y + 10;
    if (s.fx.aura !== undefined) {
      this.add2(this.add.image(px, py - 30, 'aura').setTint(s.fx.aura).setBlendMode(Phaser.BlendModes.ADD).setScale(1));
    } else {
      this.add2(this.add.circle(px, py - 30, 58, rc, 0.15));
    }
    if (s.fx.trailKey) {
      this.add2(this.add.particles(px, py - 6, s.fx.trailKey, {
        frequency: 140, lifespan: 900, speedX: { min: -30, max: 30 }, speedY: { min: -40, max: -10 },
        scale: { start: 0.7, end: 0 }, alpha: { start: 0.9, end: 0 }, tint: s.fx.trailTint ?? 0xffffff,
        blendMode: s.fx.trailKey === 'confetti' || s.fx.trailKey === 'leaf' ? 'NORMAL' : 'ADD',
      }));
    }
    const img = this.add2(this.add.image(px, py + 30, s.tex).setOrigin(0.5, 0.95).setScale(s.hero === 'boitata' ? 1.7 : 1.4));
    img.setData('y0', py + 30);
    this.portraits.push(img);

    const tx = x - 30;
    this.add2(this.add.rectangle(tx + 50, y - 78, 100, 26, rc).setRounded(13));
    this.add2(label(this, tx + 50, y - 78, s.rarity.toUpperCase(), 13, '#ffffff', '700').setOrigin(0.5));
    this.add2(label(this, tx, y - 42, s.name, s.name.length > 16 ? 17 : 21, COLORS.text, '700').setOrigin(0, 0.5).setWordWrapWidth(200));
    this.add2(label(this, tx, y - 4, s.desc, 14, COLORS.sub, '400').setOrigin(0, 0.5).setWordWrapWidth(200));

    let text: string;
    let enabled: boolean;
    if (has) {
      text = using ? '✓ Em uso' : 'Equipar';
      enabled = !using;
    } else if (s.currency === 'pass') {
      text = '🎫 Ver Passe';
      enabled = true;
    } else {
      text = `${CURRENCY_ICON[s.currency]} ${price.toLocaleString('pt-BR')}`;
      enabled = s.currency === 'gold' ? save.gold >= price : save.seeds >= price;
    }
    const b: Button = button(this, tx + 95, y + 66, 190, 44, text, () => {
      if (has) { equipSkin(s.hero, s.id); this.refresh(); return; }
      if (s.currency === 'pass') { this.scene.start('Pass'); return; }
      b.setEnabled(false);
      void buySkin(s.id, s.currency === 'gold' ? 'gold' : 'diamond', price).then((r) => {
        if (!this.scene.isActive()) return;
        if (!r.ok) { toast(this, r.error); this.refresh(); return; }
        equipSkin(s.hero, s.id);
        this.refresh();
        this.celebrate(x, y, `${s.name} é sua!`);
      });
    }, { color: has ? COLORS.blue : s.currency === 'gold' ? 0xb07a2a : s.currency === 'pass' ? COLORS.purple : 0x2a8fd6, size: 18 });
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
      this.add2(label(this, x - w / 2 + 22, y + 10, p.desc, 14, COLORS.sub, '400').setOrigin(0, 0.5).setWordWrapWidth(w - 170));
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
    const t = label(this, BASE_W / 2, 120, msg, 30, COLORS.goldText, '700').setOrigin(0.5).setDepth(Z.overlay + 60);
    this.tweens.add({ targets: t, y: 90, alpha: 0, delay: 900, duration: 700, onComplete: () => t.destroy() });
  }

  private async tradeSeeds(p: Product, x: number, y: number) {
    const r = await tradeDiamonds(p);
    if (!this.scene.isActive()) return;
    if (!r.ok) { toast(this, r.error); return; }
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
    const W = BASE_W, H = BASE_H;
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
      const r = ok ? await deliverPurchase(p) : null;
      this.closeModal();
      if (!r) return;
      if (!r.ok) { toast(this, r.error); return; }
      this.refresh();
      this.celebrate(W / 2, H / 2, 'Compra concluída!');
    }, { color: COLORS.green, size: 22, depth: D + 4 });
    const cancel = button(this, W / 2 + 160, H / 2 + 160, 150, 56, 'Cancelar', () => this.closeModal(), { color: COLORS.gray, size: 20, depth: D + 4 });
    this.modal.push(...pay.objects, ...cancel.objects);
  }
}
