import * as Phaser from 'phaser';
import { sound } from '../audio/sound';
import { AUTH_ENABLED, isLoggedIn } from '../game/auth';
import { button, COLORS, label, panel, Z } from './ui';

/** Telas que exigem conta. */
export type Gated = 'Daily' | 'Pass' | 'Store' | 'Ranking';

const WHY: Record<Gated, { icon: string; name: string; text: string }> = {
  Daily: { icon: '📅', name: 'o Diário', text: 'Missões, prêmio por login e o desafio do dia ficam salvos na sua conta.' },
  Pass: { icon: '🎫', name: 'o Passe de Batalha', text: 'Seu progresso no passe e as recompensas ficam guardados na sua conta.' },
  Store: { icon: '🛒', name: 'a Loja', text: 'Compras e skins ficam na sua conta, no celular e no PC.' },
  Ranking: { icon: '🏆', name: 'os Rankings', text: 'Para aparecer no ranking e comparar com amigos, você precisa de um apelido.' },
};

/** Precisa de conta e não tem? (sem servidor configurado, nada é bloqueado) */
export function needsAccount() {
  return AUTH_ENABLED && !isLoggedIn();
}

/** Abre a tela se tiver conta; senão mostra o convite para criar conta. */
export function openGated(scene: Phaser.Scene, target: Gated, data?: object) {
  if (!needsAccount()) { scene.scene.start(target, data); return; }
  showAccountPrompt(scene, target);
}

export function showAccountPrompt(scene: Phaser.Scene, target: Gated) {
  const { width: W, height: H } = scene.scale;
  const D = Z.overlay + 100;
  const why = WHY[target];
  const objs: Phaser.GameObjects.GameObject[] = [];
  const add = <T extends Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Depth & Phaser.GameObjects.Components.ScrollFactor>(o: T, d = 1) => {
    objs.push(o);
    return o.setDepth(D + d).setScrollFactor(0);
  };
  const close = () => objs.forEach((o) => o.destroy());
  sound.select();

  add(scene.add.rectangle(0, 0, W, H, 0x02080a, 0.8).setOrigin(0), 0).setInteractive().on('pointerup', close);
  const card = add(panel(scene, W / 2, H / 2, 600, 400, { radius: 30, stroke: COLORS.gold }));
  card.setInteractive(); // clique no cartão não fecha
  add(scene.add.circle(W / 2, H / 2 - 120, 46, COLORS.gold, 0.18).setStrokeStyle(3, COLORS.gold), 2);
  add(label(scene, W / 2, H / 2 - 120, why.icon, 44).setOrigin(0.5), 3);
  add(label(scene, W / 2, H / 2 - 44, `Crie sua conta para abrir ${why.name}`, 26, COLORS.text, '700').setOrigin(0.5), 2);
  add(label(scene, W / 2, H / 2 + 2, why.text, 17, COLORS.sub, '400').setOrigin(0.5).setAlign('center').setWordWrapWidth(500), 2);
  add(label(scene, W / 2, H / 2 + 44, 'É grátis e leva menos de um minuto.', 16, COLORS.goldText, '500').setOrigin(0.5), 2);

  const o = { fixed: true, depth: D + 4 };
  const create = button(scene, W / 2 - 110, H / 2 + 120, 240, 58, '✨ Criar conta', () => scene.scene.start('Login', { mode: 'signup' }), { ...o, size: 21 });
  const login = button(scene, W / 2 + 140, H / 2 + 120, 200, 58, 'Já tenho conta', () => scene.scene.start('Login', { mode: 'login' }), { ...o, color: COLORS.blue, size: 19 });
  const later = label(scene, W / 2, H / 2 + 178, 'Agora não', 16, COLORS.sub, '500').setOrigin(0.5).setInteractive({ useHandCursor: true });
  later.on('pointerup', close);
  add(later, 4);
  objs.push(...create.objects, ...login.objects);
}
