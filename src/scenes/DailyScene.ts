import * as Phaser from 'phaser';
import { needsAccount } from '../ui/gate';
import { sound } from '../audio/sound';
import {
  CHALLENGE_TIME, daily, LOGIN_REWARDS, MISSION_ICON, missionText, MOD_TEXT, todayChallenge,
} from '../game/daily';
import { heroById } from '../game/heroes';
import { getSave } from '../game/save';
import { AUTH_ENABLED } from '../game/auth';
import { claimLoginReward, claimMissionReward, refreshIfStale } from '../game/economy';
import { BASE_W, button, COLORS, cornerSoundToggles, forestBackdrop, label, panel, toast, type Button } from '../ui/ui';

export class DailyScene extends Phaser.Scene {
  private sparkle!: Phaser.GameObjects.Particles.ParticleEmitter;
  private heroImg: Phaser.GameObjects.Image | null = null;
  private t = 0;

  constructor() {
    super('Daily');
  }

  create() {
    if (needsAccount()) { this.scene.start('Login', { mode: 'signup' }); return; }
    const W = BASE_W;
    const save = getSave();
    const d = daily();
    forestBackdrop(this);
    sound.music.play('menu');
    cornerSoundToggles(this);
    refreshIfStale(this);

    button(this, 110, 46, 160, 48, '← Menu', () => this.scene.start('Menu'), { color: COLORS.gray, size: 20 });
    label(this, W / 2 - 60, 46, '📅 Diário', 40, COLORS.goldText, '700').setOrigin(0.5);
    panel(this, W - 330, 46, 190, 50, { radius: 25 });
    label(this, W - 330, 46, `💎 ${save.seeds}`, 24, '#ffe9b0').setOrigin(0.5);
    panel(this, W - 120, 46, 190, 50, { radius: 25 });
    label(this, W - 120, 46, `🪙 ${save.gold}`, 24, COLORS.goldText).setOrigin(0.5);

    this.sparkle = this.add.particles(0, 0, 'spark', {
      speed: { min: 80, max: 260 }, lifespan: 650, scale: { start: 1.3, end: 0 }, alpha: { start: 1, end: 0 },
      blendMode: 'ADD', emitting: false,
    }).setDepth(100);

    this.loginRow(d.streak, d.loginClaimed);
    this.missions();
    this.challenge();
  }

  update(_t: number, dt: number) {
    this.t += dt / 1000;
    if (this.heroImg) this.heroImg.setY(486 - Math.abs(Math.sin(this.t * 4)) * 10);
  }

  private reward(gold: number, seeds: number) {
    return [gold ? `🪙 ${gold}` : '', seeds ? `💎 ${seeds}` : ''].filter(Boolean).join('  ');
  }

  private celebrate(x: number, y: number) {
    sound.collect();
    this.sparkle.explode(30, x, y);
    this.time.delayedCall(450, () => this.scene.restart());
  }

  // ------------------------------------------------------------ login seguido

  private loginRow(streak: number, claimed: boolean) {
    label(this, 60, 104, `🔥 Login seguido · dia ${streak} de 7`, 22, COLORS.text, '700').setOrigin(0, 0.5);
    label(this, 1220, 104, 'Volte amanhã para não perder a sequência', 15, COLORS.sub, '400').setOrigin(1, 0.5);
    LOGIN_REWARDS.forEach((r, i) => {
      const day = i + 1;
      const x = 154 + i * 162, y = 182;
      const past = day < streak || (day === streak && claimed);
      const today = day === streak;
      const big = day === 7;
      const p = panel(this, x, y, 148, 104, {
        radius: 18, color: today ? COLORS.panelHi : COLORS.panel, stroke: today ? COLORS.gold : big ? COLORS.purple : COLORS.stroke,
        alpha: past && !today ? 0.55 : 0.94,
      });
      if (today) p.setStrokeStyle(4, COLORS.gold);
      label(this, x, y - 30, big ? 'Dia 7 🎁' : `Dia ${day}`, 17, today ? COLORS.goldText : COLORS.sub, '700').setOrigin(0.5);
      label(this, x, y + 2, this.reward(r.gold, r.seeds), 18, COLORS.text, '600').setOrigin(0.5).setAlpha(past && !today ? 0.5 : 1);
      if (past) label(this, x, y + 32, '✓', 22, '#4be06a', '700').setOrigin(0.5);
    });
    if (!claimed) {
      const r = LOGIN_REWARDS[streak - 1];
      button(this, 640, 272, 320, 50, `Pegar prêmio do dia (${this.reward(r.gold, r.seeds)})`, () => {
        void claimLoginReward().then((res) => {
          if (!this.scene.isActive()) return;
          if (res.ok) this.celebrate(154 + (streak - 1) * 162, 182); else toast(this, res.error);
        });
      }, { size: 19 });
    }
  }

  // ------------------------------------------------------------ missões

  private missions() {
    const d = daily();
    label(this, 60, 330, '🎯 Missões de hoje', 22, COLORS.text, '700').setOrigin(0, 0.5);
    d.missions.forEach((m, i) => {
      const x = 370, y = 400 + i * 104, w = 620;
      const done = m.progress >= m.target;
      panel(this, x, y, w, 92, { radius: 18, stroke: m.claimed ? COLORS.stroke : done ? COLORS.gold : COLORS.stroke, alpha: m.claimed ? 0.6 : 0.94 });
      label(this, x - w / 2 + 34, y, MISSION_ICON[m.type], 30).setOrigin(0.5);
      label(this, x - w / 2 + 64, y - 20, missionText(m), 18, COLORS.text, '600').setOrigin(0, 0.5);
      // barra de progresso
      const bx = x - w / 2 + 64, bw = 280;
      this.add.rectangle(bx, y + 14, bw, 14, 0x0b1a14).setOrigin(0, 0.5).setRounded(7);
      const frac = Math.min(1, m.progress / m.target);
      if (frac > 0.05) this.add.rectangle(bx, y + 14, bw * frac, 14, done ? COLORS.green : COLORS.blue).setOrigin(0, 0.5).setRounded(7);
      const prog = m.type === 'survive' ? `${Math.floor(m.progress / 60)}:${String(m.progress % 60).padStart(2, '0')} / ${m.target / 60}:00` : `${m.progress} / ${m.target}`;
      label(this, bx + bw + 12, y + 14, prog, 14, COLORS.sub, '500').setOrigin(0, 0.5);
      label(this, x + w / 2 - 150, y - 20, this.reward(m.gold, m.seeds), 15, COLORS.goldText, '600').setOrigin(0.5);
      const b: Button = button(this, x + w / 2 - 80, y + 14, 140, 40, m.claimed ? '✓ Pego' : 'Pegar', () => {
        b.setEnabled(false);
        void claimMissionReward(i).then((res) => {
          if (!this.scene.isActive()) return;
          if (res.ok) this.celebrate(x + w / 2 - 80, y); else { toast(this, res.error); b.setEnabled(true); }
        });
      }, { size: 17 });
      b.setEnabled(done && !m.claimed);
    });
  }

  // ------------------------------------------------------------ desafio

  private challenge() {
    const c = todayChallenge();
    const d = daily();
    const h = heroById(c.hero);
    const x = 985, y = 500;
    panel(this, x, y, 470, 400, { radius: 26, stroke: COLORS.gold, color: 0x1f2a1a });
    label(this, x, y - 168, '🏆 Desafio do dia', 28, COLORS.goldText, '700').setOrigin(0.5);
    label(this, x, y - 136, `Mesma lenda e mesmas regras para todo mundo · ${CHALLENGE_TIME / 60} min`, 14, COLORS.sub, '400').setOrigin(0.5);
    this.add.circle(x - 140, y - 40, 56, h.color, 0.2).setStrokeStyle(3, h.color, 0.6);
    this.heroImg = this.add.image(x - 140, y - 14, h.tex).setOrigin(0.5, 0.95).setScale(1.3);
    label(this, x - 140, y + 40, h.name, 20, COLORS.text, '700').setOrigin(0.5);
    c.mods.forEach((m, i) => label(this, x - 70, y - 70 + i * 36, MOD_TEXT[m], 16, COLORS.text, '500').setOrigin(0, 0.5));
    label(this, x - 70, y + 10, 'Sem bônus da Árvore-Mãe', 14, COLORS.sub, '400').setOrigin(0, 0.5);
    label(this, x, y + 66, d.challengeBest ? `Seu recorde hoje: 🏅 ${d.challengeBest.toLocaleString('pt-BR')}` : 'Você ainda não jogou hoje', 18, COLORS.text, '600').setOrigin(0.5);
    label(this, x - 200, y + 104, `Tentativas hoje: ${d.challengeTries}`, 15, COLORS.sub, '400').setOrigin(0, 0.5);
    if (AUTH_ENABLED) button(this, x + 120, y + 104, 170, 38, '🏆 Ver ranking', () => this.scene.start('Ranking', { board: 'daily' }), { color: COLORS.blue, size: 15 });
    else label(this, x + 120, y + 104, 'Ranking global: em breve', 14, COLORS.sub, '400').setOrigin(0.5);
    button(this, x, y + 162, 320, 54, '▶  Jogar desafio', () => this.scene.start('Game', { challenge: true }), { size: 24 });
  }

}
