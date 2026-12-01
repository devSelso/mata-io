import * as Phaser from 'phaser';
import { hop } from '../art/anim';
import { sound } from '../audio/sound';
import { AUTH_ENABLED, chooseGuest, isLoggedIn, resetPassword, signIn, signUp, USERNAME_RULE } from '../game/auth';
import { HEROES } from '../game/heroes';
import { button, COLORS, cornerSoundToggles, forestBackdrop, label, panel, textInput, type Button } from '../ui/ui';

type Mode = 'login' | 'signup';

/** Entrar / criar conta (e-mail e senha) ou jogar como convidado. */
export class LoginScene extends Phaser.Scene {
  private mode: Mode = 'login';
  private heroes: { img: Phaser.GameObjects.Image; y: number; anim: string }[] = [];
  private t = 0;

  constructor() {
    super('Login');
  }

  init(data?: { mode?: Mode }) {
    if (data?.mode) this.mode = data.mode;
  }

  create() {
    if (isLoggedIn()) { this.scene.start('Profile'); return; }
    forestBackdrop(this);
    sound.music.play('menu');
    cornerSoundToggles(this);

    // ---------------- lado esquerdo: as lendas
    label(this, 310, 120, 'LENDAS', 76, COLORS.goldText, '700').setOrigin(0.5).setShadow(0, 6, 'rgba(0,0,0,0.6)', 0, false, true);
    label(this, 310, 190, 'DA MATA', 56, COLORS.goldText, '700').setOrigin(0.5).setShadow(0, 6, 'rgba(0,0,0,0.6)', 0, false, true);
    label(this, 310, 250, 'Crie sua conta e jogue no celular e no PC', 18, COLORS.sub, '400').setOrigin(0.5);
    this.add.ellipse(310, 520, 520, 90, 0x000000, 0.25);
    this.add.circle(310, 430, 200, 0xffd23f, 0.06);
    this.heroes = [];
    HEROES.forEach((h, i) => {
      const x = 130 + i * 120, y = 520 - (i % 2) * 16;
      const img = this.add.image(x, y, h.tex).setOrigin(0.5, h.anim === 'snake' ? 0.5 : 0.95).setScale(h.anim === 'snake' ? 1.9 : 1.6);
      this.heroes.push({ img, y: h.anim === 'snake' ? y - 30 : y, anim: h.anim });
    });

    // ---------------- lado direito: formulário
    const cx = 930;
    const isLogin = this.mode === 'login';
    const top = isLogin ? 100 : 88, bottom = isLogin ? 640 : 664;
    panel(this, cx, (top + bottom) / 2, 560, bottom - top, { radius: 30, stroke: COLORS.gold });
    const tab = (x: number, m: Mode, text: string) =>
      button(this, x, top + 46, 230, 54, text, () => { if (this.mode !== m) { this.mode = m; this.scene.restart(); } }, {
        color: this.mode === m ? COLORS.green : COLORS.gray, size: 21,
      });
    tab(cx - 120, 'login', 'Entrar');
    tab(cx + 120, 'signup', 'Criar conta');

    const status = label(this, cx, 0, '', 16, COLORS.goldText, '500').setOrigin(0.5).setAlign('center').setWordWrapWidth(480);
    const busy = (b: Button, on: boolean, text: string) => { b.setEnabled(!on); b.setText(on ? 'Aguarde...' : text); };
    const fieldLabel = (y: number, s: string) => label(this, cx - 220, y, s, 15, COLORS.sub, '600').setOrigin(0, 0.5);

    if (this.mode === 'login') {
      fieldLabel(204, 'E-mail');
      const email = textInput(this, cx, 238, 440, { type: 'email', placeholder: 'seu@email.com', autocomplete: 'email' });
      fieldLabel(288, 'Senha');
      const pass = textInput(this, cx, 322, 440, { type: 'password', placeholder: '••••••', autocomplete: 'current-password' });
      const submit = async () => {
        if (!email.value.includes('@') || pass.value.length < 6) { status.setText('Preencha e-mail e senha (mínimo 6 caracteres).'); return; }
        busy(go, true, '▶  Entrar');
        const err = await signIn(email.value.trim(), pass.value);
        busy(go, false, '▶  Entrar');
        if (err) { status.setText(err); return; }
        sound.collect();
        this.scene.start('Menu');
      };
      const go: Button = button(this, cx, 404, 440, 60, '▶  Entrar', () => void submit(), { size: 24 });
      pass.addEventListener('keydown', (e) => { if (e.key === 'Enter') void submit(); });
      const forgot = label(this, cx, 462, 'Esqueci minha senha', 16, COLORS.sub, '500').setOrigin(0.5).setInteractive({ useHandCursor: true });
      forgot.on('pointerup', async () => {
        if (!email.value.includes('@')) { status.setText('Digite seu e-mail acima e toque de novo.'); return; }
        const err = await resetPassword(email.value.trim());
        status.setText(err ?? 'Enviamos um link para criar uma senha nova.');
      });
      status.setY(500);
      if (!AUTH_ENABLED) { go.setEnabled(false); email.disabled = true; pass.disabled = true; }
    } else {
      fieldLabel(198, 'Apelido (é como seus amigos te acham)');
      const nick = textInput(this, cx, 232, 440, { placeholder: 'ex.: saci_veloz', maxLength: 16 });
      fieldLabel(278, 'E-mail');
      const email = textInput(this, cx, 312, 440, { type: 'email', placeholder: 'seu@email.com', autocomplete: 'email' });
      fieldLabel(358, 'Senha (mínimo 6 caracteres)');
      const pass = textInput(this, cx, 392, 440, { type: 'password', placeholder: '••••••', autocomplete: 'new-password' });
      const hint = label(this, cx, 436, '3 a 16 letras, números ou _', 14, COLORS.sub, '400').setOrigin(0.5);
      nick.addEventListener('input', () => {
        const ok = USERNAME_RULE.test(nick.value);
        hint.setText(nick.value && !ok ? 'Use só letras, números ou _ (3 a 16)' : '3 a 16 letras, números ou _').setColor(nick.value && !ok ? '#ff7a8a' : COLORS.sub);
      });
      const go: Button = button(this, cx, 492, 440, 60, '✨  Criar minha conta', async () => {
        if (!USERNAME_RULE.test(nick.value)) { status.setText('Apelido inválido.'); return; }
        if (!email.value.includes('@')) { status.setText('Digite um e-mail válido.'); return; }
        if (pass.value.length < 6) { status.setText('A senha precisa ter pelo menos 6 caracteres.'); return; }
        busy(go, true, '✨  Criar minha conta');
        const r = await signUp(email.value.trim(), pass.value, nick.value.trim());
        busy(go, false, '✨  Criar minha conta');
        if (r.error) { status.setText(r.error); return; }
        sound.collect();
        if (r.needsConfirm) { status.setText('Conta criada! Abra o link que enviamos para o seu e-mail e depois entre.'); return; }
        this.scene.start('Profile');
      }, { size: 24 });
      status.setY(538);
      if (!AUTH_ENABLED) { go.setEnabled(false); nick.disabled = true; email.disabled = true; pass.disabled = true; }
    }

    if (!AUTH_ENABLED) status.setText('Contas online ainda não configuradas no servidor. Por enquanto, jogue como convidado.');

    const orY = bottom - 92;
    this.add.rectangle(cx - 130, orY, 200, 2, COLORS.stroke).setOrigin(0.5);
    this.add.rectangle(cx + 130, orY, 200, 2, COLORS.stroke).setOrigin(0.5);
    label(this, cx, orY, 'ou', 15, COLORS.sub, '500').setOrigin(0.5);
    button(this, cx, bottom - 46, 440, 50, '🎮 Jogar como convidado', () => { chooseGuest(); this.scene.start('Menu'); }, { color: COLORS.gray, size: 19 });
    label(this, cx, bottom + 22, 'Convidado: progresso fica só neste aparelho', 14, COLORS.sub, '400').setOrigin(0.5);
  }

  update(_t: number, dt: number) {
    this.t += dt / 1000;
    this.heroes.forEach((h, i) => {
      const ph = this.t * 4 + i * 1.3;
      if (h.anim === 'hop') { const p = hop(ph, 14); h.img.setY(h.y - p.lift); }
      else if (h.anim === 'float') h.img.setY(h.y - 8 - Math.sin(ph * 0.6) * 6);
      else h.img.setY(h.y - Math.abs(Math.sin(ph)) * 6);
    });
  }
}
