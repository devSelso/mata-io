import * as Phaser from 'phaser';
import { sound } from '../audio/sound';
import { checkout, PAYMENTS_MODE, type PayMethod } from '../game/payments';
import { deliverPurchase } from '../game/economy';
import { brl, type Product } from '../game/store';
import { button, COLORS, label, panel, Z, toast } from './ui';

/** Janela de compra com dinheiro real (Pix ou cartão). Chama onPaid só depois do pagamento aprovado. */
export function openCheckout(scene: Phaser.Scene, p: Product, onPaid: () => void) {
  const { width: W, height: H } = scene.scale;
  const D = Z.overlay;
  const objs: Phaser.GameObjects.GameObject[] = [];
  const m = <T extends Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Depth & Phaser.GameObjects.Components.ScrollFactor>(o: T, d = 1) => {
    objs.push(o);
    return o.setDepth(D + d).setScrollFactor(0);
  };
  const close = () => objs.forEach((o) => o.destroy());
  let method: PayMethod = 'pix';

  m(scene.add.rectangle(0, 0, W, H, 0x02080a, 0.78).setOrigin(0), 0).setInteractive();
  m(panel(scene, W / 2, H / 2, 600, 440, { radius: 28, stroke: COLORS.gold }));
  m(label(scene, W / 2, H / 2 - 178, 'Finalizar compra', 32, COLORS.text, '700').setOrigin(0.5), 2);
  m(label(scene, W / 2, H / 2 - 128, `${p.icon} ${p.name}`, 24, COLORS.goldText, '600').setOrigin(0.5), 2);
  m(label(scene, W / 2, H / 2 - 96, p.desc, 16, COLORS.sub, '400').setOrigin(0.5), 2);
  m(label(scene, W / 2, H / 2 - 52, brl(p.price), 40, '#ffffff', '700').setOrigin(0.5), 2);

  const pick = (id: PayMethod, x: number, text: string) => {
    const r = m(scene.add.rectangle(x, H / 2 + 14, 200, 52, COLORS.panelHi).setRounded(16), 2);
    m(label(scene, x, H / 2 + 14, text, 20, COLORS.text, '600').setOrigin(0.5), 3);
    r.setInteractive({ useHandCursor: true }).on('pointerup', () => { method = id; sound.select(); paint(); });
    return { r, id };
  };
  const opts = [pick('pix', W / 2 - 110, '⚡ Pix'), pick('card', W / 2 + 110, '💳 Cartão')];
  const paint = () => opts.forEach((o) => o.r.setStrokeStyle(o.id === method ? 4 : 2, o.id === method ? COLORS.gold : COLORS.stroke));
  paint();

  if (PAYMENTS_MODE === 'test') {
    m(label(scene, W / 2, H / 2 + 70, 'MODO DE TESTE: nenhum valor é cobrado.', 15, '#ffb36b', '700').setOrigin(0.5), 2);
    m(label(scene, W / 2, H / 2 + 92, 'Pix e cartão reais entram quando ligarmos o Mercado Pago.', 14, COLORS.sub, '400').setOrigin(0.5), 2);
  }

  const bo = { fixed: true, depth: D + 4 };
  const pay = button(scene, W / 2 - 80, H / 2 + 160, 300, 56, PAYMENTS_MODE === 'test' ? 'Simular pagamento' : `Pagar ${brl(p.price)}`, async () => {
    pay.setEnabled(false);
    pay.setText('Processando...');
    let ok = false;
    try { ok = await checkout(p, method); } catch { ok = false; }
    const r = ok ? await deliverPurchase(p) : null;
    close();
    if (!r) return;
    if (!r.ok) { toast(scene, r.error); return; }
    onPaid();
  }, { ...bo, color: COLORS.green, size: 22 });
  const cancel = button(scene, W / 2 + 160, H / 2 + 160, 150, 56, 'Cancelar', close, { ...bo, color: COLORS.gray, size: 20 });
  objs.push(...pay.objects, ...cancel.objects);
}
