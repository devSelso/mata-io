import * as Phaser from 'phaser';
import { needsAccount } from '../ui/gate';
import { sound } from '../audio/sound';
import { AUTH_ENABLED, isLoggedIn, leaderboard, myId, profile, weekKey, type Board, type RankRow } from '../game/auth';
import { dayKey } from '../game/daily';
import { heroById } from '../game/heroes';
import { button, COLORS, cornerSoundToggles, forestBackdrop, label, panel } from '../ui/ui';

const BOARDS: { id: Board; name: string; desc: string; cta: string }[] = [
  { id: 'daily', name: '📅 Desafio do dia', desc: 'Todos com a mesma lenda e as mesmas regras. Zera à meia-noite.', cta: 'Jogar o desafio' },
  { id: 'weekly', name: '🗓️ Semanal', desc: 'Sua melhor partida normal da semana. Zera toda segunda.', cta: 'Jogar agora' },
  { id: 'alltime', name: '👑 Recorde', desc: 'A melhor partida normal de todos os tempos.', cta: 'Jogar agora' },
];

// pódio: posição → onde fica o toco
const PODIUM = [
  { pos: 1, x: 290, key: 'stump1', h: 190, medal: '🥇', color: 0xffc93c },
  { pos: 2, x: 140, key: 'stump2', h: 140, medal: '🥈', color: 0xcfd8e0 },
  { pos: 3, x: 440, key: 'stump3', h: 105, medal: '🥉', color: 0xd98b4a },
];
const GROUND = 640;

/** Rankings: pódio dos 3 primeiros numa clareira + lista do 4º em diante + sua posição. */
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
    if (needsAccount()) { this.scene.start('Login', { mode: 'signup' }); return; }
    forestBackdrop(this);
    sound.music.play('menu');

    // ---------------- topo: voltar, tipo de ranking, global/amigos
    button(this, 100, 46, 150, 48, '← Voltar', () => this.scene.start('Menu'), { color: COLORS.gray, size: 19 });
    BOARDS.forEach((b, i) => {
      button(this, 400 + i * 218, 46, 206, 48, b.name, () => { this.board = b.id; this.scene.restart(); }, {
        color: this.board === b.id ? 0xd4a017 : COLORS.gray, size: 17,
      });
    });
    const tog = (x: number, on: boolean, text: string) => button(this, x, 46, 112, 44, text, () => {
      if (this.friends !== on) { this.friends = on; this.scene.restart(); }
    }, { color: this.friends === on ? COLORS.blue : COLORS.gray, size: 16 });
    tog(1080, false, '🌎 Todos');
    tog(1196, true, '👥 Amigos').setEnabled(isLoggedIn());
    const info = BOARDS.find((b) => b.id === this.board)!;
    label(this, 40, 100, info.desc, 16, COLORS.sub, '400').setOrigin(0, 0.5);

    // ---------------- clareira do pódio (fica sempre, mesmo vazia)
    this.add.ellipse(290, GROUND - 6, 560, 120, 0x000000, 0.28);
    this.add.circle(290, 380, 260, 0xfff2b0, 0.05);
    this.add.circle(290, 400, 180, 0xfff2b0, 0.05);
    PODIUM.forEach((p) => {
      this.add.image(p.x, GROUND, p.key).setOrigin(0.5, 1);
      label(this, p.x, GROUND - p.h / 2 + 6, String(p.pos), 40, 'rgba(40,20,8,0.55)', '700').setOrigin(0.5).setShadow(0, 0, '', 0);
    });

    // ---------------- lista
    panel(this, 920, 372, 640, 470, { radius: 24 });
    const head = (x: number, s: string, align = 0) => label(this, x, 162, s, 15, COLORS.sub, '600').setOrigin(align, 0.5);
    head(628, 'Posição');
    head(700, 'Jogador');
    head(1000, 'Lenda');
    head(1214, 'Pontos', 1);
    this.add.rectangle(920, 182, 600, 2, COLORS.stroke, 0.6);

    // ---------------- sua posição (rodapé)
    const meY = 664;
    panel(this, 920, meY, 640, 66, { radius: 20, stroke: COLORS.gold, color: 0x1f2a1a });

    if (!AUTH_ENABLED) {
      label(this, 920, 372, 'Rankings online ainda não configurados.', 20, COLORS.text, '600').setOrigin(0.5);
      return;
    }

    const period = this.board === 'daily' ? dayKey() : this.board === 'weekly' ? weekKey() : 'all';
    const loading = label(this, 920, 372, 'Carregando o ranking...', 18, COLORS.sub, '400').setOrigin(0.5);
    const rows = await leaderboard(this.board, period, this.friends);
    if (!this.scene.isActive()) return;
    loading.destroy();
    if (!rows) {
      label(this, 920, 372, 'Sem conexão com o ranking agora. Confira a internet e abra de novo.', 18, COLORS.sub, '400').setOrigin(0.5).setAlign('center').setWordWrapWidth(520);
      return;
    }

    const me = myId();
    rows.forEach((r) => { r.pos = Number(r.pos); r.score = Number(r.score); });
    this.podium(rows.slice(0, 3), me);
    this.list(rows.slice(0, 10), me, rows.length);
    this.mine(rows.find((r) => r.user_id === me) ?? null, meY, info.cta);
    cornerSoundToggles(this);
  }

  private podium(top: RankRow[], me: string | null) {
    PODIUM.forEach((p) => {
      const r = top.find((t) => t.pos === p.pos);
      const topY = GROUND - p.h + 4; // topo do toco
      if (!r) {
        label(this, p.x, topY - 46, 'lugar vago', 19, 'rgba(169,196,181,0.85)', '600').setOrigin(0.5);
        return;
      }
      const h = heroById(r.hero);
      const snake = h.anim === 'snake';
      const img = this.add.image(p.x, snake ? topY - 30 : topY + 10, h.tex).setOrigin(0.5, snake ? 0.5 : 0.95).setScale(snake ? 1.9 : 1.55);
      this.tweens.add({ targets: img, y: img.y - 6, yoyo: true, repeat: -1, duration: 900 + p.pos * 120, ease: 'sine.inOut' });
      const nameY = topY - (snake ? 92 : 150);
      const isMe = r.user_id === me;
      label(this, p.x, nameY, `${p.medal} ${r.username}${isMe ? ' (você)' : ''}`, p.pos === 1 ? 22 : 18, isMe ? COLORS.goldText : COLORS.text, '700').setOrigin(0.5);
      label(this, p.x, nameY + 26, r.score.toLocaleString('pt-BR'), p.pos === 1 ? 26 : 20, `#${p.color.toString(16).padStart(6, '0')}`, '700').setOrigin(0.5);
    });
  }

  /** Top 10: quem pontuou aparece; o resto vira "lugar vago" (a tabela nunca fica sem forma). */
  private list(rows: RankRow[], me: string | null, total: number) {
    for (let pos = 1; pos <= 10; pos++) {
      const i = pos - 1;
      const y = 210 + i * 41;
      const r = rows.find((x) => x.pos === pos);
      const isMe = r?.user_id === me;
      if (isMe) this.add.rectangle(920, y, 610, 37, COLORS.gold, 0.14).setRounded(12);
      else if (i % 2 === 0) this.add.rectangle(920, y, 610, 37, 0xffffff, r ? 0.03 : 0.015).setRounded(12);
      label(this, 650, y, pos <= 3 && r ? ['🥇', '🥈', '🥉'][pos - 1] : `${pos}º`, 18, r ? COLORS.sub : 'rgba(169,196,181,0.35)', '700').setOrigin(0.5);
      if (!r) {
        this.add.circle(712, y, 15, 0xffffff, 0.04).setStrokeStyle(2, 0xffffff, 0.12);
        label(this, 736, y, 'lugar vago', 16, 'rgba(169,196,181,0.35)', '400').setOrigin(0, 0.5);
        label(this, 1214, y, '—', 18, 'rgba(169,196,181,0.3)', '600').setOrigin(1, 0.5);
        continue;
      }
      const h = heroById(r.avatar);
      this.add.circle(712, y, 15, h.color, 0.3).setStrokeStyle(2, h.color);
      label(this, 736, y, isMe ? `${r.username} (você)` : r.username, 18, isMe ? COLORS.goldText : COLORS.text, '600').setOrigin(0, 0.5);
      label(this, 1000, y, heroById(r.hero).name, 16, COLORS.sub, '500').setOrigin(0, 0.5);
      label(this, 1214, y, r.score.toLocaleString('pt-BR'), 19, COLORS.goldText, '700').setOrigin(1, 0.5);
    }
    if (total === 0) {
      const msg = this.friends ? 'Nenhum amigo pontuou aqui ainda. Desafie alguém pelo perfil dele.' : 'Ninguém pontuou ainda: o pódio inteiro está livre.';
      label(this, 290, 300, msg, 17, COLORS.text, '600').setOrigin(0.5).setAlign('center').setWordWrapWidth(420);
    }
  }

  private mine(r: RankRow | null, y: number, cta: string) {
    const p = profile();
    const avatar = heroById(p?.avatar ?? 'saci');
    this.add.circle(632, y, 22, avatar.color, 0.3).setStrokeStyle(2, avatar.color);
    this.add.image(632, avatar.anim === 'snake' ? y : y + 18, avatar.tex).setOrigin(0.5, avatar.anim === 'snake' ? 0.5 : 0.95).setScale(avatar.anim === 'snake' ? 0.6 : 0.45);
    if (r) {
      label(this, 666, y - 10, `Você está em ${r.pos}º lugar`, 19, COLORS.text, '700').setOrigin(0, 0.5);
      label(this, 666, y + 14, `com ${heroById(r.hero).name}`, 14, COLORS.sub, '400').setOrigin(0, 0.5);
      label(this, 1214, y, r.score.toLocaleString('pt-BR'), 24, COLORS.goldText, '700').setOrigin(1, 0.5);
    } else {
      label(this, 666, y, 'Você ainda não está neste ranking.', 18, COLORS.text, '600').setOrigin(0, 0.5);
      const start = () => (this.board === 'daily' ? this.scene.start('Game', { challenge: true }) : this.scene.start('Select'));
      button(this, 1130, y, 190, 44, `▶ ${cta}`, start, { size: 17 });
    }
  }
}
