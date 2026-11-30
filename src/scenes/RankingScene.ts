import * as Phaser from 'phaser';
import { sound } from '../audio/sound';
import { AUTH_ENABLED, isLoggedIn, leaderboard, myId, weekKey, type Board } from '../game/auth';
import { dayKey } from '../game/daily';
import { heroById } from '../game/heroes';
import { button, COLORS, cornerSoundToggles, forestBackdrop, label, panel } from '../ui/ui';

const BOARDS: { id: Board; name: string; desc: string }[] = [
  { id: 'daily', name: '📅 Desafio do dia', desc: 'Todos nas mesmas condições · zera à meia-noite' },
  { id: 'weekly', name: '🗓️ Semanal', desc: 'Melhor partida normal da semana · zera toda segunda' },
  { id: 'alltime', name: '👑 Recorde', desc: 'Melhor partida normal de todos os tempos' },
];

/** Rankings: desafio diário, semanal e recorde, global ou só amigos. */
export class RankingScene extends Phaser.Scene {
  private board: Board = 'daily';
  private friends = false;

  constructor() {
    super('Ranking');
  }

  init(data?: { board?: Board }) {
    if (data?.board) this.board = data.board;
  }

  async create() {
    const W = this.scale.width;
    forestBackdrop(this);
    sound.music.play('menu');
    cornerSoundToggles(this);
    button(this, 110, 46, 160, 48, '← Voltar', () => this.scene.start('Menu'), { color: COLORS.gray, size: 20 });
    label(this, W / 2, 46, '🏆 Rankings', 38, COLORS.goldText, '700').setOrigin(0.5);

    BOARDS.forEach((b, i) => {
      button(this, W / 2 + (i - 1) * 250, 118, 236, 50, b.name, () => { this.board = b.id; this.scene.restart(); }, {
        color: this.board === b.id ? 0xd4a017 : COLORS.gray, size: 18,
      });
    });
    const info = BOARDS.find((b) => b.id === this.board)!;
    label(this, W / 2, 166, info.desc, 15, COLORS.sub, '400').setOrigin(0.5);

    const tog = (x: number, on: boolean, text: string) => button(this, x, 210, 170, 40, text, () => {
      if (this.friends !== on) { this.friends = on; this.scene.restart(); }
    }, { color: this.friends === on ? COLORS.blue : COLORS.gray, size: 16 });
    tog(W / 2 - 90, false, '🌎 Global');
    const fb = tog(W / 2 + 90, true, '👥 Amigos');
    if (!isLoggedIn()) fb.setEnabled(false);

    panel(this, W / 2, 465, 760, 450, { radius: 26 });
    if (!AUTH_ENABLED) {
      label(this, W / 2, 440, 'Rankings online ainda não configurados no servidor.', 20, COLORS.text, '600').setOrigin(0.5);
      label(this, W / 2, 476, 'Suas pontuações ficam guardadas no aparelho por enquanto.', 16, COLORS.sub, '400').setOrigin(0.5);
      return;
    }

    const period = this.board === 'daily' ? dayKey() : this.board === 'weekly' ? weekKey() : 'all';
    const loading = label(this, W / 2, 465, 'Carregando...', 18, COLORS.sub, '400').setOrigin(0.5);
    const rows = await leaderboard(this.board, period, this.friends);
    loading.destroy();
    if (!rows) { label(this, W / 2, 465, 'Não deu para carregar agora. Tente de novo.', 18, COLORS.sub, '400').setOrigin(0.5); return; }
    if (!rows.length) { label(this, W / 2, 465, 'Ninguém pontuou ainda. Seja o primeiro!', 20, COLORS.text, '600').setOrigin(0.5); return; }

    const me = myId();
    const show = rows.slice(0, 10);
    const mine = rows.find((r) => r.user_id === me);
    if (mine && !show.includes(mine)) show.push(mine);
    show.forEach((r, i) => {
      const y = 268 + i * 40;
      const isMe = r.user_id === me;
      if (isMe) this.add.rectangle(W / 2, y, 720, 36, COLORS.gold, 0.15).setRounded(12);
      const medal = ['🥇', '🥈', '🥉'][Number(r.pos) - 1] ?? `${r.pos}º`;
      label(this, W / 2 - 340, y, medal, 19, COLORS.text, '700').setOrigin(0, 0.5);
      const h = heroById(r.avatar);
      this.add.circle(W / 2 - 270, y, 15, h.color, 0.3).setStrokeStyle(2, h.color);
      label(this, W / 2 - 245, y, isMe ? `${r.username} (você)` : r.username, 18, isMe ? COLORS.goldText : COLORS.text, '600').setOrigin(0, 0.5);
      label(this, W / 2 + 120, y, heroById(r.hero).name, 15, COLORS.sub, '500').setOrigin(0, 0.5);
      label(this, W / 2 + 345, y, Number(r.score).toLocaleString('pt-BR'), 19, COLORS.goldText, '700').setOrigin(1, 0.5);
    });
  }
}
