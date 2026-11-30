import * as Phaser from 'phaser';
import { sound } from '../audio/sound';
import {
  AUTH_ENABLED, challengeFriend, getProfile, isLoggedIn, myId, profile, removeFriend, setAvatar, signOut, type Profile,
} from '../game/auth';
import { daily, dayKey } from '../game/daily';
import { HEROES, heroById } from '../game/heroes';
import { accountLevel, getSave, selectHero } from '../game/save';
import { SKINS, RARITY_COLOR } from '../game/skins';
import { button, COLORS, cornerSoundToggles, forestBackdrop, label, panel } from '../ui/ui';
import { openGated } from '../ui/gate';

interface View { name: string; avatar: string; playSeconds: number; stats: { runs: number; wins: number; kills: number; bestTime: number; bestScore: number }; skins: string[] }

/** Perfil: o seu (dados locais + conta) ou de um amigo (vem do servidor). */
export class ProfileScene extends Phaser.Scene {
  private userId: string | null = null;

  constructor() {
    super('Profile');
  }

  init(data?: { userId?: string }) {
    this.userId = data?.userId && data.userId !== myId() ? data.userId : null;
  }

  async create() {
    forestBackdrop(this);
    sound.music.play('menu');
    cornerSoundToggles(this);
    button(this, 110, 46, 160, 48, '← Voltar', () => this.scene.start(this.userId ? 'Friends' : 'Menu'), { color: COLORS.gray, size: 20 });

    if (this.userId) {
      const loading = label(this, 640, 360, 'Carregando perfil...', 22, COLORS.sub, '500').setOrigin(0.5);
      const p = await getProfile(this.userId);
      loading.destroy();
      if (!p) { label(this, 640, 360, 'Não deu para abrir esse perfil.', 22, COLORS.sub, '500').setOrigin(0.5); return; }
      this.draw(this.fromProfile(p), false);
      return;
    }

    const s = getSave();
    const st = s.stats ?? { runs: 0, wins: 0, kills: 0, bestTime: 0, bestScore: 0, playSeconds: 0 };
    const p = profile();
    this.draw({
      name: p?.username ?? 'Convidado',
      avatar: p?.avatar ?? s.hero,
      playSeconds: st.playSeconds,
      stats: st,
      skins: s.skins,
    }, true);
  }

  private fromProfile(p: Profile): View {
    return {
      name: p.username, avatar: p.avatar, playSeconds: p.play_seconds, skins: p.skins ?? [],
      stats: { runs: p.stats?.runs ?? 0, wins: p.stats?.wins ?? 0, kills: p.stats?.kills ?? 0, bestTime: p.stats?.bestTime ?? 0, bestScore: p.stats?.bestScore ?? 0 },
    };
  }

  private draw(v: View, mine: boolean) {
    const W = this.scale.width;
    const hero = heroById(v.avatar);
    label(this, W / 2, 46, mine ? 'Meu perfil' : `Perfil de ${v.name}`, 36, COLORS.goldText, '700').setOrigin(0.5);

    // ---------------- cartão do jogador
    panel(this, 250, 330, 400, 420, { radius: 28, stroke: hero.color });
    this.add.circle(250, 220, 92, hero.color, 0.2).setStrokeStyle(4, hero.color);
    const img = this.add.image(250, hero.anim === 'snake' ? 220 : 280, hero.tex).setOrigin(0.5, hero.anim === 'snake' ? 0.5 : 0.95).setScale(hero.anim === 'snake' ? 2.2 : 1.9);
    this.tweens.add({ targets: img, y: img.y - 8, yoyo: true, repeat: -1, duration: 700, ease: 'sine.inOut' });
    label(this, 250, 342, v.name, 30, COLORS.text, '700').setOrigin(0.5);
    const lv = accountLevel(v.playSeconds);
    this.add.circle(160, 392, 24, COLORS.gold).setStrokeStyle(3, 0xffffff);
    label(this, 160, 392, String(lv.level), 20, '#1b1420', '700').setOrigin(0.5);
    label(this, 194, 380, 'Nível da conta', 15, COLORS.sub, '500').setOrigin(0, 0.5);
    this.add.rectangle(194, 404, 180, 12, 0x0b1a14).setOrigin(0, 0.5).setRounded(6);
    if (lv.into > 0) this.add.rectangle(194, 404, Math.max(12, 180 * (lv.into / lv.need)), 12, COLORS.gold).setOrigin(0, 0.5).setRounded(6);

    if (mine) {
      const owned = HEROES.filter((h) => getSave().heroes.includes(h.id));
      button(this, 250, 470, 240, 44, '🎭 Trocar avatar', async () => {
        const next = owned[(owned.findIndex((h) => h.id === v.avatar) + 1) % owned.length];
        if (isLoggedIn()) await setAvatar(next.id);
        else selectHero(next.id);
        sound.select();
        this.scene.restart();
      }, { color: COLORS.purple, size: 18 });
    }

    // ---------------- estatísticas
    const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
    const hours = (sec: number) => (sec >= 3600 ? `${(sec / 3600).toFixed(1).replace('.', ',')} h` : `${Math.floor(sec / 60)} min`);
    const stats: [string, string, string][] = [
      ['🎮', String(v.stats.runs), 'partidas'],
      ['🏆', String(v.stats.wins), 'vitórias contra a Cuca'],
      ['💀', v.stats.kills.toLocaleString('pt-BR'), 'abates'],
      ['⏱️', fmt(v.stats.bestTime), 'melhor tempo'],
      ['🏅', v.stats.bestScore.toLocaleString('pt-BR'), 'melhor pontuação'],
      ['⌛', hours(v.playSeconds), 'tempo jogado'],
    ];
    panel(this, 850, 236, 720, 232, { radius: 24 });
    stats.forEach(([icon, value, name], i) => {
      const x = 610 + (i % 3) * 240, y = 180 + Math.floor(i / 3) * 112;
      label(this, x - 80, y, icon, 30).setOrigin(0.5);
      label(this, x - 50, y - 12, value, 26, COLORS.text, '700').setOrigin(0, 0.5);
      label(this, x - 50, y + 18, name, 14, COLORS.sub, '400').setOrigin(0, 0.5);
    });

    // ---------------- coleção de skins
    const mySkins = SKINS.filter((s) => s.currency !== 'free' && v.skins.includes(s.id));
    const total = SKINS.filter((s) => s.currency !== 'free').length;
    panel(this, 850, 490, 720, 240, { radius: 24 });
    label(this, 510, 392, `🎨 Coleção de skins · ${mySkins.length} de ${total}`, 20, COLORS.text, '700').setOrigin(0, 0.5);
    if (!mySkins.length) label(this, 850, 500, mine ? 'Nenhuma skin ainda. Veja a loja e o passe!' : 'Nenhuma skin ainda.', 17, COLORS.sub, '400').setOrigin(0.5);
    mySkins.slice(0, 14).forEach((s, i) => {
      const x = 540 + (i % 7) * 98, y = 470 + Math.floor(i / 7) * 92;
      this.add.circle(x, y - 6, 36, RARITY_COLOR[s.rarity], 0.25).setStrokeStyle(2, RARITY_COLOR[s.rarity]);
      this.add.image(x, s.hero === 'boitata' ? y - 6 : y + 22, s.tex).setOrigin(0.5, s.hero === 'boitata' ? 0.5 : 0.95).setScale(s.hero === 'boitata' ? 0.9 : 0.62);
    });

    // ---------------- ações
    if (mine) {
      if (isLoggedIn()) {
        button(this, 600, 660, 200, 50, '👥 Amigos', () => this.scene.start('Friends'), { color: COLORS.blue, size: 19 });
        button(this, 820, 660, 200, 50, '🏆 Rankings', () => openGated(this, 'Ranking'), { color: 0xd4a017, size: 19 });
        button(this, 1030, 660, 180, 50, 'Sair', async () => { await signOut(); this.scene.start('Login'); }, { color: COLORS.gray, size: 18 });
      } else {
        button(this, 700, 660, 340, 54, AUTH_ENABLED ? '🔑 Entrar ou criar conta' : '🔑 Contas em breve', () => this.scene.start('Login'), { color: COLORS.green, size: 20 })
          .setEnabled(AUTH_ENABLED);
        button(this, 1000, 660, 220, 54, '🏆 Rankings', () => openGated(this, 'Ranking'), { color: 0xd4a017, size: 19 });
      }
    } else if (this.userId) {
      const id = this.userId;
      const best = daily().challengeBest;
      const ch = button(this, 700, 660, 340, 54, best ? `⚔️ Desafiar (${best.toLocaleString('pt-BR')} hoje)` : '⚔️ Jogue o desafio para desafiar', async () => {
        const err = await challengeFriend(id, dayKey(), best);
        ch.setText(err ?? '✓ Desafio enviado!');
        ch.setEnabled(false);
      }, { color: COLORS.red, size: 19 });
      ch.setEnabled(best > 0);
      button(this, 1010, 660, 220, 54, 'Remover amigo', async () => { await removeFriend(id); this.scene.start('Friends'); }, { color: COLORS.gray, size: 17 });
    }
  }
}
