import * as Phaser from 'phaser';
import { sound } from '../audio/sound';
import { AUTH_ENABLED, chooseGuest, displayName, isLoggedIn, signInEmail, signInGoogle, signOut } from '../game/auth';
import { button, COLORS, cornerSoundToggles, forestBackdrop, label, panel } from '../ui/ui';

export class LoginScene extends Phaser.Scene {
  constructor() {
    super('Login');
  }

  create() {
    const { width: W } = this.scale;
    forestBackdrop(this);
    sound.music.play('menu');
    cornerSoundToggles(this);

    label(this, W / 2, 90, 'LENDAS DA MATA', 64, COLORS.goldText, '700').setOrigin(0.5);
    panel(this, W / 2, 400, 620, 500, { radius: 28 });

    if (isLoggedIn()) {
      label(this, W / 2, 210, '👤', 56).setOrigin(0.5);
      label(this, W / 2, 280, `Conectado como ${displayName()}`, 26, COLORS.text, '700').setOrigin(0.5);
      label(this, W / 2, 320, 'Seu progresso fica salvo na nuvem e você aparece no ranking.', 16, COLORS.sub, '400').setOrigin(0.5);
      button(this, W / 2, 420, 320, 60, '▶  Continuar', () => this.scene.start('Menu'), { size: 24 });
      button(this, W / 2, 500, 200, 48, 'Sair da conta', async () => { await signOut(); this.scene.restart(); }, { color: COLORS.gray, size: 18 });
      return;
    }

    label(this, W / 2, 196, 'Entre para salvar seu progresso', 26, COLORS.text, '700').setOrigin(0.5);
    label(this, W / 2, 230, 'Jogue no celular e no PC com a mesma conta e apareça no ranking.', 16, COLORS.sub, '400').setOrigin(0.5);

    const google = button(this, W / 2, 300, 380, 58, '🔵  Entrar com Google', async () => {
      if (!(await signInGoogle())) status.setText('Não deu para abrir o Google. Tente de novo.');
    }, { color: 0x4285f4, size: 22 });

    // e-mail: campo de texto de verdade (teclado do celular funciona)
    const input = this.add.dom(W / 2 - 70, 380).createFromHTML(
      '<input type="email" placeholder="seu@email.com" autocomplete="email" style="width:300px;height:46px;border-radius:14px;border:2px solid #3f7d62;background:#0b1a14;color:#f6f2e6;font:500 19px Fredoka,system-ui;padding:0 14px;outline:none;box-sizing:border-box" />',
    );
    const email = button(this, W / 2 + 175, 380, 150, 50, 'Receber link', async () => {
      const el = input.node as HTMLInputElement;
      const value = el.value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) { status.setText('Digite um e-mail válido.'); return; }
      status.setText('Enviando...');
      const err = await signInEmail(value);
      status.setText(err ?? 'Pronto! Abra o link que chegou no seu e-mail.');
    }, { color: COLORS.blue, size: 18 });

    const status = label(this, W / 2, 432, '', 16, COLORS.goldText, '500').setOrigin(0.5);
    label(this, W / 2, 470, 'ou', 16, COLORS.sub, '400').setOrigin(0.5);
    button(this, W / 2, 530, 380, 56, '🎮  Jogar como convidado', () => { chooseGuest(); this.scene.start('Menu'); }, { color: COLORS.gray, size: 20 });
    label(this, W / 2, 590, 'Como convidado, o progresso fica só neste aparelho.', 14, COLORS.sub, '400').setOrigin(0.5);

    if (!AUTH_ENABLED) {
      google.setEnabled(false);
      email.setEnabled(false);
      (input.node as HTMLInputElement).disabled = true;
      status.setText('Login online ainda não configurado: por enquanto, jogue como convidado.');
    }
  }
}
