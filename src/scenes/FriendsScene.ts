import * as Phaser from 'phaser';
import { sound } from '../audio/sound';
import { acceptFriend, addFriend, isLoggedIn, listFriends, myChallenges, removeFriend, type FriendRow } from '../game/auth';
import { dayKey } from '../game/daily';
import { heroById } from '../game/heroes';
import { button, COLORS, cornerSoundToggles, forestBackdrop, label, panel, textInput } from '../ui/ui';

/** Amigos: adicionar pelo apelido, aceitar pedidos, abrir perfil e ver desafios recebidos. */
export class FriendsScene extends Phaser.Scene {
  constructor() {
    super('Friends');
  }

  async create() {
    const W = this.scale.width;
    forestBackdrop(this);
    sound.music.play('menu');
    cornerSoundToggles(this);
    button(this, 110, 46, 160, 48, '← Perfil', () => this.scene.start('Profile'), { color: COLORS.gray, size: 20 });
    label(this, W / 2, 46, '👥 Amigos', 38, COLORS.goldText, '700').setOrigin(0.5);

    if (!isLoggedIn()) {
      panel(this, W / 2, 360, 560, 260, { radius: 28 });
      label(this, W / 2, 310, 'Entre na sua conta para ter amigos', 24, COLORS.text, '700').setOrigin(0.5);
      label(this, W / 2, 350, 'Adicione pelo apelido, veja o perfil e desafie no desafio diário.', 16, COLORS.sub, '400').setOrigin(0.5);
      button(this, W / 2, 420, 300, 56, '🔑 Entrar ou criar conta', () => this.scene.start('Login'), { size: 20 });
      return;
    }

    // ---------------- adicionar
    panel(this, 400, 150, 700, 96, { radius: 24 });
    label(this, 70, 128, 'Adicionar pelo apelido', 16, COLORS.sub, '600').setOrigin(0, 0.5);
    const nick = textInput(this, 300, 162, 440, { placeholder: 'apelido do amigo', maxLength: 16 });
    const status = label(this, 400, 216, '', 15, COLORS.goldText, '500').setOrigin(0.5);
    const send = async () => {
      const n = nick.value.trim();
      if (!n) return;
      status.setText('Enviando...');
      const err = await addFriend(n);
      status.setText(err ?? `Pedido enviado para ${n}!`);
      if (!err) { nick.value = ''; sound.select(); this.time.delayedCall(700, () => this.scene.restart()); }
    };
    button(this, 640, 162, 160, 50, '➕ Adicionar', () => void send(), { color: COLORS.green, size: 18 });
    nick.addEventListener('keydown', (e) => { if (e.key === 'Enter') void send(); });

    // ---------------- lista
    panel(this, 400, 460, 700, 440, { radius: 24 });
    const loading = label(this, 400, 460, 'Carregando...', 18, COLORS.sub, '400').setOrigin(0.5);
    const rows = await listFriends();
    loading.destroy();
    const order: Record<FriendRow['status'], number> = { incoming: 0, accepted: 1, outgoing: 2 };
    rows.sort((a, b) => order[a.status] - order[b.status] || a.username.localeCompare(b.username));
    label(this, 70, 262, `Seus amigos (${rows.filter((r) => r.status === 'accepted').length})`, 18, COLORS.text, '700').setOrigin(0, 0.5);
    if (!rows.length) label(this, 400, 460, 'Ainda sem amigos. Mande o seu apelido para a galera!', 17, COLORS.sub, '400').setOrigin(0.5);
    rows.slice(0, 7).forEach((r, i) => this.row(r, 290 + i * 54));
    if (rows.length > 7) label(this, 400, 670, `+ ${rows.length - 7} amigos`, 14, COLORS.sub, '400').setOrigin(0.5);

    // ---------------- desafios recebidos hoje
    panel(this, 1010, 400, 440, 560, { radius: 24, stroke: COLORS.red });
    label(this, 1010, 150, '⚔️ Desafios de hoje', 22, COLORS.text, '700').setOrigin(0.5);
    label(this, 1010, 180, 'Amigos que te desafiaram no desafio diário', 14, COLORS.sub, '400').setOrigin(0.5);
    const ch = await myChallenges(dayKey());
    if (!ch.length) label(this, 1010, 400, 'Nenhum desafio ainda.', 17, COLORS.sub, '400').setOrigin(0.5);
    ch.slice(0, 7).forEach((c, i) => {
      const y = 230 + i * 62;
      label(this, 810, y, c.from, 18, COLORS.text, '700').setOrigin(0, 0.5);
      label(this, 810, y + 22, `fez 🏅 ${c.score.toLocaleString('pt-BR')}`, 14, COLORS.goldText, '500').setOrigin(0, 0.5);
      button(this, 1150, y + 8, 140, 40, 'Bater!', () => this.scene.start('Game', { challenge: true }), { color: COLORS.red, size: 16 });
    });
  }

  private row(r: FriendRow, y: number) {
    const h = heroById(r.avatar);
    this.add.circle(90, y, 24, h.color, 0.25).setStrokeStyle(2, h.color);
    this.add.image(90, h.anim === 'snake' ? y : y + 24, h.tex).setOrigin(0.5, h.anim === 'snake' ? 0.5 : 0.95).setScale(h.anim === 'snake' ? 0.75 : 0.62);
    label(this, 124, y, r.username, 19, COLORS.text, '600').setOrigin(0, 0.5);
    if (r.status === 'incoming') {
      label(this, 124 + 170, y, 'quer ser seu amigo', 14, COLORS.goldText, '500').setOrigin(0, 0.5);
      button(this, 600, y, 110, 40, 'Aceitar', async () => { await acceptFriend(r.id); sound.collect(); this.scene.restart(); }, { color: COLORS.green, size: 16 });
      button(this, 700, y, 70, 40, '✕', async () => { await removeFriend(r.id); this.scene.restart(); }, { color: COLORS.gray, size: 16 });
    } else if (r.status === 'outgoing') {
      label(this, 640, y, 'pedido enviado', 14, COLORS.sub, '500').setOrigin(0.5);
    } else {
      button(this, 640, y, 160, 40, 'Ver perfil', () => this.scene.start('Profile', { userId: r.id }), { color: COLORS.blue, size: 16 });
    }
  }
}
