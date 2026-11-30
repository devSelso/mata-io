import * as Phaser from 'phaser';
import { hop } from '../art/anim';
import { addGold } from '../game/save';
import { applyTree } from '../game/tree';
import { baseStats, leaf, pulse, rollUpgrades, whirl, type Stats, type Upgrade } from '../game/upgrades';
import { button, COLORS, label, panel, soundToggles, Z, type Button } from '../ui/ui';
import { sound } from '../audio/sound';

interface EnemyKind {
  key: string;
  hp: number;
  speed: number;
  damage: number;
  xp: number;
  radius: number;
  originY: number;
  boss?: boolean;
}

const KINDS = {
  formiga: { key: 'formiga', hp: 6, speed: 100, damage: 4, xp: 1, radius: 11, originY: 0.85 },
  capivara: { key: 'capivara', hp: 24, speed: 66, damage: 10, xp: 3, radius: 16, originY: 0.87 },
  cipo: { key: 'cipo', hp: 48, speed: 112, damage: 14, xp: 5, radius: 16, originY: 0.87 },
  cuca: { key: 'cuca', hp: 4000, speed: 85, damage: 30, xp: 0, radius: 44, originY: 0.92, boss: true },
} satisfies Record<string, EnemyKind>;

const WORLD = 4000;
const BOSS_TIME = 600; // 10 minutos
const MAX_ENEMIES = 380;
const BODY_Y = 30; // altura do "centro" do Saci acima dos pés

class Enemy extends Phaser.Physics.Arcade.Sprite {
  kind: EnemyKind = KINDS.formiga;
  hp = 0;
  seed = 0;
  lastWhirl = -1000;
  flashUntil = 0;
  flashing = false;
}

type Img = Phaser.GameObjects.Image;
type Spr = Phaser.Physics.Arcade.Sprite;
type Emitter = Phaser.GameObjects.Particles.ParticleEmitter;

export class GameScene extends Phaser.Scene {
  private player!: Spr; // sombra com corpo físico (posição = pés)
  private saci!: Img;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private enemies!: Phaser.Physics.Arcade.Group;
  private leaves!: Phaser.Physics.Arcade.Group;
  private gems!: Phaser.GameObjects.Group;
  private coins!: Phaser.GameObjects.Group;
  private orbs: Img[] = [];
  private dmgTexts: Phaser.GameObjects.Text[] = [];
  private dmgIdx = 0;
  private lastDmgText = 0;

  private hitFx!: Emitter;
  private deathFx!: Emitter;
  private dustFx!: Emitter;
  private smoke!: Emitter;

  private stats: Stats = baseStats();
  private hp = 100;
  private xp = 0;
  private xpNext = 5;
  private level = 1;
  private pendingLevels = 0;
  private kills = 0;
  private gold = 0;

  private clock = 0;
  private elapsed = 0;
  private spawnAcc = 0;
  private leafAcc = 0;
  private pulseAcc = 0;
  private whirlAngle = 0;
  private hopPhase = 0;
  private invulnUntil = 0;
  private paused = false;
  private over = false;
  private boss: Enemy | null = null;
  private bossSpawned = false;

  private hud!: Phaser.GameObjects.Graphics;
  private hudHp!: Phaser.GameObjects.Text;
  private hudLevel!: Phaser.GameObjects.Text;
  private hudTime!: Phaser.GameObjects.Text;
  private hudKills!: Phaser.GameObjects.Text;
  private hudGold!: Phaser.GameObjects.Text;
  private hudBoss!: Phaser.GameObjects.Text;

  constructor() {
    super('Game');
  }

  create() {
    this.stats = baseStats();
    applyTree(this.stats);
    this.hp = this.stats.maxHp;
    this.xp = 0; this.xpNext = 5; this.level = 1; this.pendingLevels = 0;
    this.kills = 0; this.gold = 0;
    this.clock = 0; this.elapsed = 0; this.spawnAcc = 0; this.leafAcc = 0; this.pulseAcc = 0;
    this.whirlAngle = 0; this.hopPhase = 0; this.invulnUntil = 0;
    this.paused = false; this.over = false; this.boss = null; this.bossSpawned = false;
    this.orbs = []; this.dmgTexts = []; this.dmgIdx = 0; this.lastDmgText = 0;

    if (new URLSearchParams(location.search).has('debug')) {
      this.elapsed = BOSS_TIME - 30;
      Object.assign(this.stats, { whirlLevel: 5, leafLevel: 5, pulseLevel: 5, damageMult: 4, maxHp: 400 });
      this.hp = this.stats.maxHp;
    }

    this.physics.world.setBounds(0, 0, WORLD, WORLD);
    this.add.tileSprite(0, 0, WORLD, WORLD, 'ground').setOrigin(0).setDepth(-10);
    this.scatterDecor();

    this.player = this.physics.add.sprite(WORLD / 2, WORLD / 2, 'shadow').setDepth(1);
    this.player.setCollideWorldBounds(true);
    (this.player.body as Phaser.Physics.Arcade.Body).setCircle(14, 14, -4);
    this.saci = this.add.image(WORLD / 2, WORLD / 2, 'saci').setOrigin(0.5, 0.95);

    this.cameras.main.setBounds(0, 0, WORLD, WORLD);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.add.image(0, 0, 'vignette').setOrigin(0).setScrollFactor(0).setDepth(Z.vignette);

    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT') as Record<string, Phaser.Input.Keyboard.Key>;

    this.enemies = this.physics.add.group({ classType: Enemy, maxSize: MAX_ENEMIES + 20 });
    this.leaves = this.physics.add.group({ maxSize: 200 });
    this.gems = this.add.group({ maxSize: 800 });
    this.coins = this.add.group({ maxSize: 200 });

    this.physics.add.overlap(this.player, this.enemies, (_p, e) => this.onPlayerHit(e as unknown as Enemy));
    this.physics.add.overlap(this.leaves, this.enemies, (l, e) => this.onLeafHit(l as unknown as Spr, e as unknown as Enemy));

    this.createFx();
    sound.music.play('game');
    sound.music.setIntensity(1);
    const refreshToggles = soundToggles(this, 46, this.scale.height - 40, { fixed: true, depth: Z.hud + 2 });
    this.input.keyboard!.on('keydown-M', () => {
      const on = !(sound.musicOn || sound.sfxOn);
      sound.setMusic(on);
      sound.setSfx(on);
      refreshToggles();
    });
    this.createHud();
  }

  private scatterDecor() {
    const keys = ['bush', 'bush', 'bush2', 'bush2', 'fern', 'fern', 'rock', 'mushroom'];
    for (let i = 0; i < 520; i++) {
      const x = Math.random() * WORLD, y = Math.random() * WORLD;
      if (Math.hypot(x - WORLD / 2, y - WORLD / 2) < 260) continue;
      const k = keys[Math.floor(Math.random() * keys.length)];
      this.add.image(x, y, k).setOrigin(0.5, 0.85).setDepth(y).setScale(0.9 + Math.random() * 0.5).setFlipX(Math.random() < 0.5);
    }
  }

  private createFx() {
    this.hitFx = this.add.particles(0, 0, 'spark', {
      speed: { min: 60, max: 200 }, lifespan: 260, scale: { start: 0.9, end: 0 }, alpha: { start: 1, end: 0 },
      blendMode: 'ADD', emitting: false,
    }).setDepth(Z.vignette - 2);
    this.deathFx = this.add.particles(0, 0, 'puff', {
      speed: { min: 30, max: 120 }, lifespan: 520, scale: { start: 0.5, end: 1.2 }, alpha: { start: 0.65, end: 0 },
      tint: [0x9d4edd, 0xc77dff, 0x6a4c93], emitting: false,
    }).setDepth(Z.vignette - 3);
    this.dustFx = this.add.particles(0, 0, 'puff', {
      speedX: { min: -50, max: 50 }, speedY: { min: -15, max: 0 }, lifespan: 380, scale: { start: 0.25, end: 0.6 },
      alpha: { start: 0.45, end: 0 }, tint: 0xd8cfa6, emitting: false,
    }).setDepth(2);
    this.smoke = this.add.particles(0, 0, 'puff', {
      frequency: 170, lifespan: 1100, speedY: { min: -45, max: -20 }, speedX: { min: -10, max: 10 },
      scale: { start: 0.12, end: 0.45 }, alpha: { start: 0.45, end: 0 },
    }).setDepth(Z.vignette - 4);

    for (let i = 0; i < 40; i++) {
      this.dmgTexts.push(
        this.add.text(0, 0, '', { fontFamily: 'Fredoka', fontSize: '20px', fontStyle: '700', color: '#ffffff', stroke: '#1b1420', strokeThickness: 5 })
          .setOrigin(0.5).setDepth(Z.vignette - 1).setVisible(false),
      );
    }
  }

  // ---------------------------------------------------------------- loop

  update(_time: number, dtMs: number) {
    if (this.paused || this.over) return;
    const dt = Math.min(dtMs, 50) / 1000;
    this.clock += dt * 1000;
    this.elapsed += dt;

    if (this.stats.regen > 0) this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.regen * dt);

    this.movePlayer(dt);
    this.spawnWaves(dt * 1000);
    this.updateWeaponsAndEnemies(dt);
    this.updatePickups(dt);
    this.updateLeaves(dt * 1000);

    if (!this.bossSpawned) sound.music.setIntensity(this.elapsed < 45 ? 1 : 2);
    if (!this.bossSpawned && this.elapsed >= BOSS_TIME) this.spawnBoss();
    this.drawHud();
  }

  private movePlayer(dt: number) {
    const k = this.keys;
    let vx = 0, vy = 0;
    if (k.A.isDown || k.LEFT.isDown) vx -= 1;
    if (k.D.isDown || k.RIGHT.isDown) vx += 1;
    if (k.W.isDown || k.UP.isDown) vy -= 1;
    if (k.S.isDown || k.DOWN.isDown) vy += 1;
    const moving = vx !== 0 || vy !== 0;
    const len = Math.hypot(vx, vy) || 1;
    this.player.setVelocity((vx / len) * this.stats.speed, (vy / len) * this.stats.speed);
    if (vx !== 0) this.saci.setFlipX(vx < 0);

    // pulo numa perna só
    const before = Math.floor(this.hopPhase / Math.PI);
    this.hopPhase += dt * (moving ? 11 : 4);
    const landed = Math.floor(this.hopPhase / Math.PI) !== before;
    const p = hop(this.hopPhase, moving ? 16 : 5);
    const px = this.player.x, py = this.player.y;
    this.saci.setPosition(px, py + 3 - p.lift);
    this.saci.setScale(p.sx, p.sy);
    this.saci.setAngle(moving ? vx * 7 : 0);
    this.saci.setDepth(py);
    this.player.setScale(p.shadow);
    if (landed && moving) this.dustFx.emitParticleAt(px, py, 3);

    const dir = this.saci.flipX ? -1 : 1;
    this.smoke.setPosition(px + dir * 24, this.saci.y - 56);

    const blink = this.clock < this.invulnUntil && Math.floor(this.clock / 80) % 2 === 0;
    this.saci.setAlpha(blink ? 0.4 : 1);
  }

  // ---------------------------------------------------------------- inimigos

  private spawnWaves(dtMs: number) {
    this.spawnAcc += dtMs;
    let interval = Math.max(110, 800 - this.elapsed * 1.6);
    if (this.bossSpawned) interval *= 2.5;
    if (this.spawnAcc < interval) return;
    this.spawnAcc = 0;
    const batch = 1 + Math.floor(this.elapsed / 75);
    for (let i = 0; i < batch; i++) {
      if (this.enemies.countActive() >= MAX_ENEMIES) return;
      const p = this.ringPoint();
      this.spawnEnemy(this.pickKind(), p.x, p.y);
    }
  }

  private pickKind(): EnemyKind {
    const t = this.elapsed, r = Math.random();
    if (t < 45) return KINDS.formiga;
    if (t < 150) return r < 0.65 ? KINDS.formiga : KINDS.capivara;
    return r < 0.5 ? KINDS.formiga : r < 0.8 ? KINDS.capivara : KINDS.cipo;
  }

  private ringPoint() {
    const a = Math.random() * Math.PI * 2;
    const d = Math.hypot(this.scale.width, this.scale.height) / 2 + 60 + Math.random() * 60;
    return {
      x: Phaser.Math.Clamp(this.player.x + Math.cos(a) * d, 20, WORLD - 20),
      y: Phaser.Math.Clamp(this.player.y + Math.sin(a) * d, 20, WORLD - 20),
    };
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number): Enemy | null {
    const e = this.enemies.get(x, y, kind.key) as Enemy | null;
    if (!e) return null;
    e.enableBody(true, x, y, true, true);
    e.setTexture(kind.key);
    e.setOrigin(0.5, kind.originY);
    e.setScale(1).setAngle(0).setAlpha(0);
    e.kind = kind;
    e.hp = kind.boss ? kind.hp : kind.hp * (1 + this.elapsed / 150);
    e.seed = Math.random() * 10;
    e.lastWhirl = -1000;
    e.flashing = false;
    e.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    const r = kind.radius;
    (e.body as Phaser.Physics.Arcade.Body).setCircle(r, e.width / 2 - r, e.height * kind.originY - 2 * r);
    this.tweens.add({ targets: e, alpha: 1, duration: 250 });
    return e;
  }

  private spawnBoss() {
    this.bossSpawned = true;
    const p = this.ringPoint();
    this.boss = this.spawnEnemy(KINDS.cuca, p.x, p.y);
    this.banner('A CUCA CORROMPIDA APARECEU!', '#ff6b8a');
    sound.boss();
    sound.music.play('boss');
    this.cameras.main.shake(500, 0.006);
  }

  private banner(text: string, color: string) {
    const b = label(this, this.scale.width / 2, 170, text, 46, color, '700').setOrigin(0.5).setScrollFactor(0).setDepth(Z.hud + 5).setScale(0.6);
    this.tweens.add({ targets: b, scale: 1, duration: 350, ease: 'back.out' });
    this.tweens.add({ targets: b, alpha: 0, delay: 2200, duration: 700, onComplete: () => b.destroy() });
  }

  private hitEnemy(e: Enemy, dmg: number) {
    if (!e.active) return;
    e.hp -= dmg;
    e.flashUntil = this.clock + 80;
    const cy = e.y - e.kind.radius;
    this.hitFx.emitParticleAt(e.x, cy, 2);
    sound.hit();
    this.showDamage(e.x, cy - e.kind.radius, dmg);
    if (e.hp <= 0) this.killEnemy(e);
  }

  private showDamage(x: number, y: number, dmg: number) {
    if (this.clock - this.lastDmgText < 35) return;
    this.lastDmgText = this.clock;
    const t = this.dmgTexts[this.dmgIdx++ % this.dmgTexts.length];
    this.tweens.killTweensOf(t);
    const big = dmg >= 40;
    t.setText(String(Math.round(dmg))).setPosition(x + Phaser.Math.Between(-8, 8), y).setVisible(true).setAlpha(1)
      .setScale(big ? 1.3 : 1).setColor(big ? '#ffd45c' : '#ffffff');
    this.tweens.add({ targets: t, y: y - 36, alpha: 0, duration: 650, ease: 'cubic.out', onComplete: () => t.setVisible(false) });
  }

  private killEnemy(e: Enemy) {
    const x = e.x, y = e.y - e.kind.radius;
    this.kills++;
    this.deathFx.emitParticleAt(x, y, e.kind.boss ? 40 : 6);
    sound.kill();
    if (e.kind.xp > 0) this.dropGem(x, y, e.kind.xp);
    if (Math.random() < 0.06 * this.stats.goldMult) this.dropCoin(x, y);
    e.disableBody(true, true);
    if (e.kind.boss) {
      for (let i = 0; i < 40; i++) this.dropCoin(x + Phaser.Math.Between(-80, 80), y + Phaser.Math.Between(-80, 80));
      this.boss = null;
      this.cameras.main.shake(600, 0.01);
      this.time.delayedCall(1400, () => this.endRun(true));
    }
  }

  private onPlayerHit(e: Enemy) {
    if (!e.active || this.over || this.paused || this.clock < this.invulnUntil) return;
    this.hp -= e.kind.damage;
    sound.hurt();
    this.invulnUntil = this.clock + 600;
    this.cameras.main.shake(90, 0.004);
    this.cameras.main.flash(80, 120, 0, 20);
    if (this.hp > 0) return;
    if (this.stats.revives > 0) {
      this.stats.revives--;
      this.hp = this.stats.maxHp * 0.5;
      this.invulnUntil = this.clock + 2000;
      this.banner('SEGUNDA CHANCE!', '#ffd45c');
      sound.revive();
      this.cameras.main.flash(400, 255, 230, 140);
      for (const obj of this.enemies.getChildren()) {
        const en = obj as Enemy;
        if (en.active && !en.kind.boss && Phaser.Math.Distance.Between(en.x, en.y, this.player.x, this.player.y) < 320) this.hitEnemy(en, 9999);
      }
      return;
    }
    this.hp = 0;
    this.endRun(false);
  }

  // ---------------------------------------------------------------- armas

  private updateWeaponsAndEnemies(dt: number) {
    const px = this.player.x, py = this.player.y, cy = py - BODY_Y;
    const mult = this.stats.damageMult;

    // Redemoinho
    const w = whirl(this.stats.whirlLevel);
    while (this.orbs.length < w.orbs) this.orbs.push(this.add.image(px, cy, 'whirl').setBlendMode(Phaser.BlendModes.ADD));
    this.whirlAngle += w.spin * dt;
    const orbPos: { x: number; y: number }[] = [];
    this.orbs.forEach((o, i) => {
      const a = this.whirlAngle + (i / this.orbs.length) * Math.PI * 2;
      o.setPosition(px + Math.cos(a) * w.radius, cy + Math.sin(a) * w.radius * 0.8);
      o.rotation += 12 * dt;
      o.setDepth(o.y + BODY_Y + 10);
      orbPos.push({ x: o.x, y: o.y });
    });

    // Assobio
    let pulseR = 0;
    let pulseDmg = 0;
    if (this.stats.pulseLevel > 0) {
      const p = pulse(this.stats.pulseLevel);
      this.pulseAcc += dt * 1000;
      if (this.pulseAcc >= p.cooldown) {
        this.pulseAcc = 0;
        pulseR = p.radius;
        pulseDmg = p.damage * mult;
        sound.pulse();
        const ring = this.add.circle(px, cy, p.radius, 0xaef3ff, 0.12).setStrokeStyle(6, 0xaef3ff, 0.9)
          .setBlendMode(Phaser.BlendModes.ADD).setDepth(Z.vignette - 5).setScale(0.15);
        this.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 420, ease: 'cubic.out', onComplete: () => ring.destroy() });
      }
    }

    for (const obj of this.enemies.getChildren()) {
      const e = obj as Enemy;
      if (!e.active) continue;
      const ex = e.x, ey = e.y - e.kind.radius;
      const dx = px - e.x, dy = py - e.y;
      const d = Math.hypot(dx, dy) || 1;

      if (d > 1200 && !e.kind.boss) {
        const p = this.ringPoint();
        e.setPosition(p.x, p.y);
        continue;
      }

      e.setVelocity((dx / d) * e.kind.speed, (dy / d) * e.kind.speed);
      e.setFlipX(dx < 0);
      const wob = Math.sin(this.clock * 0.014 + e.seed);
      e.setScale(1 - wob * 0.05, 1 + wob * 0.06).setAngle(wob * 5).setDepth(e.y);

      if (this.clock - e.lastWhirl > 350) {
        const reach = 18 + e.kind.radius;
        for (const o of orbPos) {
          if ((o.x - ex) ** 2 + (o.y - ey) ** 2 < reach * reach) {
            e.lastWhirl = this.clock;
            if (!e.kind.boss) e.setPosition(e.x - (dx / d) * 12, e.y - (dy / d) * 12);
            this.hitEnemy(e, w.damage * mult);
            break;
          }
        }
      }
      if (!e.active) continue;

      if (pulseR > 0 && (ex - px) ** 2 + (ey - cy) ** 2 < (pulseR + e.kind.radius) ** 2) this.hitEnemy(e, pulseDmg);
      if (!e.active) continue;

      const flash = this.clock < e.flashUntil;
      if (flash !== e.flashing) {
        e.flashing = flash;
        if (flash) e.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        else e.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      }
    }

    // Folhas Afiadas
    if (this.stats.leafLevel > 0) {
      const l = leaf(this.stats.leafLevel);
      this.leafAcc += dt * 1000;
      if (this.leafAcc >= l.cooldown) {
        const target = this.nearestEnemy(px, py, 620);
        if (target) {
          this.leafAcc = 0;
          sound.leaf();
          const base = Math.atan2(target.y - target.kind.radius - cy, target.x - px);
          for (let i = 0; i < l.count; i++) {
            this.fireLeaf(px, cy, base + (i - (l.count - 1) / 2) * 0.2, l.speed, l.damage * mult, l.pierce);
          }
        }
      }
    }
  }

  private nearestEnemy(x: number, y: number, maxDist: number): Enemy | null {
    let best: Enemy | null = null;
    let bestD = maxDist * maxDist;
    for (const obj of this.enemies.getChildren()) {
      const e = obj as Enemy;
      if (!e.active) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  private fireLeaf(x: number, y: number, angle: number, speed: number, dmg: number, pierce: number) {
    const s = this.leaves.get(x, y, 'leaf') as Spr | null;
    if (!s) return;
    s.enableBody(true, x, y, true, true);
    s.setDepth(Z.vignette - 6).setRotation(angle);
    s.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    s.setData({ dmg, pierce, life: 1400, hits: new Set<Enemy>() });
  }

  private onLeafHit(s: Spr, e: Enemy) {
    if (!s.active || !e.active) return;
    const hits = s.getData('hits') as Set<Enemy>;
    if (hits.has(e)) return;
    hits.add(e);
    this.hitEnemy(e, s.getData('dmg'));
    const left = (s.getData('pierce') as number) - 1;
    s.setData('pierce', left);
    if (left <= 0) s.disableBody(true, true);
  }

  private updateLeaves(dtMs: number) {
    for (const obj of this.leaves.getChildren()) {
      const s = obj as Spr;
      if (!s.active) continue;
      s.rotation += dtMs * 0.004;
      const life = (s.getData('life') as number) - dtMs;
      s.setData('life', life);
      if (life <= 0) s.disableBody(true, true);
    }
  }

  // ---------------------------------------------------------------- coletáveis

  private dropGem(x: number, y: number, xp: number) {
    const key = xp >= 5 ? 'gem5' : xp >= 3 ? 'gem3' : 'gem1';
    const g = this.gems.get(x, y, key) as Img | null;
    if (!g) { this.gainXp(xp); return; }
    g.setTexture(key).setActive(true).setVisible(true).setPosition(x, y).setDepth(2).setScale(0.85);
    g.setData({ xp, pulled: false });
  }

  private dropCoin(x: number, y: number) {
    const c = this.coins.get(x, y, 'coin') as Img | null;
    if (!c) { this.gold++; return; }
    c.setActive(true).setVisible(true).setPosition(x, y).setDepth(2);
    c.setData({ pulled: false });
  }

  private updatePickups(dt: number) {
    const px = this.player.x, py = this.player.y - BODY_Y / 2;
    const mag2 = this.stats.magnet ** 2;
    const step = (items: Phaser.GameObjects.GameObject[], onCollect: (i: Img) => void) => {
      for (const obj of items) {
        const it = obj as Img;
        if (!it.active) continue;
        const dx = px - it.x, dy = py - it.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 26 * 26) {
          onCollect(it);
          it.setActive(false).setVisible(false);
          continue;
        }
        if (!it.getData('pulled') && d2 < mag2) it.setData('pulled', true);
        if (it.getData('pulled')) {
          const d = Math.sqrt(d2);
          const v = 560 * dt;
          it.x += (dx / d) * v;
          it.y += (dy / d) * v;
        }
      }
    };
    step(this.gems.getChildren(), (g) => { sound.gem(); this.gainXp(g.getData('xp') * this.stats.xpMult); });
    step(this.coins.getChildren(), () => { sound.coin(); this.gold++; });
  }

  private gainXp(n: number) {
    this.xp += n;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.xpNext = Math.floor(5 + this.level * 4.5 + this.level * this.level * 0.15);
      this.pendingLevels++;
    }
    if (this.pendingLevels > 0 && !this.paused && !this.over) this.openLevelUp();
  }

  // ---------------------------------------------------------------- escolha de upgrade

  private openLevelUp() {
    this.paused = true;
    this.physics.pause();
    this.player.setVelocity(0, 0);

    sound.levelUp();
    const choices = rollUpgrades(this.stats);
    const { width: W, height: H } = this.scale;
    const ui: Phaser.GameObjects.GameObject[] = [];
    const fix = <T extends Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T, d = 0) => {
      o.setScrollFactor(0).setDepth(Z.overlay + d);
      ui.push(o);
      return o;
    };

    fix(this.add.rectangle(0, 0, W, H, 0x04100b, 0.72).setOrigin(0));
    fix(label(this, W / 2, 120, `Nível ${this.level}!`, 52, COLORS.goldText, '700').setOrigin(0.5), 1);
    fix(label(this, W / 2, 172, 'Escolha um poder', 22, COLORS.sub, '400').setOrigin(0.5), 1);

    const choose = (u: Upgrade) => {
      this.input.keyboard?.off('keydown', onKey);
      sound.select();
      ui.forEach((o) => o.destroy());
      u.apply(this.stats);
      if (u.id === 'hp') this.hp = this.stats.maxHp;
      this.pendingLevels--;
      if (this.pendingLevels > 0) {
        this.openLevelUp();
      } else {
        this.paused = false;
        this.physics.resume();
      }
    };
    const onKey = (ev: KeyboardEvent) => {
      const i = Number(ev.key) - 1;
      if (choices[i]) choose(choices[i]);
    };
    this.input.keyboard?.on('keydown', onKey);

    choices.forEach((u, i) => {
      const cx = W / 2 + (i - (choices.length - 1) / 2) * 330;
      const cy = 410;
      const tag = u.tag(this.stats);
      const tagColor = tag === 'NOVO' ? COLORS.green : tag === 'ATRIBUTO' ? COLORS.gray : COLORS.blue;
      const card = fix(panel(this, cx, cy, 300, 330, { radius: 24 }), 1);
      card.setInteractive({ useHandCursor: true })
        .on('pointerover', () => card.setStrokeStyle(4, COLORS.gold).setFillStyle(COLORS.panelHi))
        .on('pointerout', () => card.setStrokeStyle(2, COLORS.stroke).setFillStyle(COLORS.panel))
        .on('pointerup', () => choose(u));
      fix(this.add.circle(cx, cy - 92, 50, tagColor, 0.18), 2);
      fix(label(this, cx, cy - 92, u.icon, 54).setOrigin(0.5), 3);
      fix(this.add.rectangle(cx, cy - 22, 120, 28, tagColor).setRounded(14), 2);
      fix(label(this, cx, cy - 22, tag, 15, '#ffffff', '700').setOrigin(0.5), 3);
      fix(label(this, cx, cy + 22, u.name, 28, COLORS.text, '700').setOrigin(0.5), 2);
      fix(label(this, cx, cy + 72, u.desc, 18, COLORS.sub, '400').setOrigin(0.5).setAlign('center').setWordWrapWidth(250), 2);
      fix(label(this, cx, cy + 140, `tecla ${i + 1}`, 14, '#6f9483', '400').setOrigin(0.5), 2);

      for (const o of ui.slice(-8)) {
        const t = o as unknown as Phaser.GameObjects.Components.Transform & Phaser.GameObjects.Components.Alpha;
        const y0 = t.y;
        t.y = y0 + 40;
        t.setAlpha(0);
        this.tweens.add({ targets: t, y: y0, alpha: 1, duration: 280, delay: i * 70, ease: 'back.out' });
      }
    });
  }

  // ---------------------------------------------------------------- fim de partida

  private endRun(win: boolean) {
    if (this.over) return;
    this.over = true;
    this.physics.pause();
    const total = addGold(this.gold);
    sound.music.stop();
    if (win) sound.victory(); else sound.defeat();
    const { width: W, height: H } = this.scale;
    const D = Z.overlay;
    const fixed = <T extends Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T, d = 1) => o.setScrollFactor(0).setDepth(D + d);

    fixed(this.add.rectangle(0, 0, W, H, 0x04100b, 0.75).setOrigin(0), 0);
    fixed(panel(this, W / 2, H / 2, 640, 440, { radius: 28, stroke: win ? COLORS.gold : COLORS.red }));
    fixed(label(this, W / 2, H / 2 - 170, win ? 'A Mata está salva!' : 'O Saci caiu...', 50, win ? COLORS.goldText : '#ff7a8a', '700').setOrigin(0.5), 2);

    const stat = (x: number, icon: string, value: string, name: string) => {
      fixed(label(this, x, H / 2 - 92, icon, 30).setOrigin(0.5), 2);
      fixed(label(this, x, H / 2 - 52, value, 30, COLORS.text, '700').setOrigin(0.5), 2);
      fixed(label(this, x, H / 2 - 22, name, 16, COLORS.sub, '400').setOrigin(0.5), 2);
    };
    stat(W / 2 - 210, '⏱️', this.fmtTime(this.elapsed), 'tempo');
    stat(W / 2 - 70, '⭐', String(this.level), 'nível');
    stat(W / 2 + 70, '💀', String(this.kills), 'abates');
    stat(W / 2 + 210, '🪙', `+${this.gold}`, 'ouro');

    fixed(label(this, W / 2, H / 2 + 30, `Ouro guardado: ${total}`, 22, COLORS.goldText).setOrigin(0.5), 2);

    const opts = { fixed: true, depth: D + 3 };
    const buttons: Button[] = [];
    buttons.push(button(this, W / 2, H / 2 + 100, 300, 58, '↻  Jogar de novo', () => this.scene.restart(), { ...opts, size: 24 }));
    buttons.push(button(this, W / 2 - 80, H / 2 + 172, 220, 50, '🌳 Árvore-Mãe', () => this.scene.start('Tree'), { ...opts, color: 0xb07a2a, size: 20 }));
    buttons.push(button(this, W / 2 + 120, H / 2 + 172, 140, 50, 'Menu', () => this.scene.start('Menu'), { ...opts, color: COLORS.gray, size: 20 }));
    buttons.forEach((b) => b.setEnabled(false));
    this.time.delayedCall(600, () => buttons.forEach((b) => b.setEnabled(true)));
    this.input.keyboard?.once('keydown-R', () => this.scene.restart());
  }

  // ---------------------------------------------------------------- HUD

  private createHud() {
    const W = this.scale.width;
    const fx = <T extends Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T) => o.setScrollFactor(0).setDepth(Z.hud + 1);
    this.hud = this.add.graphics().setScrollFactor(0).setDepth(Z.hud);
    this.hudLevel = fx(label(this, 52, 64, '', 20, '#ffffff', '700').setOrigin(0.5));
    this.hudHp = fx(label(this, 196, 64, '', 16, '#ffffff', '600').setOrigin(0.5));
    this.hudTime = fx(label(this, W / 2, 64, '', 28, '#ffffff', '700').setOrigin(0.5));
    this.hudKills = fx(label(this, W - 240, 64, '', 20, '#ffffff', '600').setOrigin(0.5));
    this.hudGold = fx(label(this, W - 90, 64, '', 20, COLORS.goldText, '600').setOrigin(0.5));
    this.hudBoss = fx(label(this, W / 2, this.scale.height - 66, '', 20, '#ff9ab0', '700').setOrigin(0.5));
  }

  private drawHud() {
    const { width: W, height: H } = this.scale;
    const g = this.hud.clear();
    const dark = 0x0b1a14;

    // XP
    g.fillStyle(dark, 0.85).fillRoundedRect(20, 14, W - 40, 16, 8);
    const xpw = (W - 44) * Math.min(1, this.xp / this.xpNext);
    if (xpw > 12) g.fillStyle(COLORS.blue, 1).fillRoundedRect(22, 16, xpw, 12, 6);

    // nível + vida
    g.fillStyle(dark, 0.85).fillRoundedRect(20, 42, 300, 44, 22);
    g.fillStyle(COLORS.blue, 1).fillCircle(52, 64, 20);
    g.fillStyle(0x3a1018, 1).fillRoundedRect(82, 54, 228, 20, 10);
    const hpw = 228 * Math.max(0, this.hp / this.stats.maxHp);
    if (hpw > 20) g.fillStyle(COLORS.red, 1).fillRoundedRect(82, 54, hpw, 20, 10);
    this.hudLevel.setText(String(this.level));
    this.hudHp.setText(`${Math.ceil(this.hp)} / ${this.stats.maxHp}`);

    // tempo
    g.fillStyle(dark, 0.85).fillRoundedRect(W / 2 - 78, 42, 156, 44, 22);
    this.hudTime.setText(this.elapsed < BOSS_TIME ? this.fmtTime(this.elapsed) : 'CHEFE!');

    // abates e ouro
    g.fillStyle(dark, 0.85).fillRoundedRect(W - 310, 42, 140, 44, 22).fillRoundedRect(W - 160, 42, 140, 44, 22);
    this.hudKills.setText(`💀 ${this.kills}`);
    this.hudGold.setText(`🪙 ${this.gold}`);

    if (this.boss && this.boss.active) {
      const frac = Math.max(0, this.boss.hp / KINDS.cuca.hp);
      g.fillStyle(dark, 0.9).fillRoundedRect(W / 2 - 310, H - 46, 620, 26, 13);
      g.fillStyle(COLORS.purple, 1).fillRoundedRect(W / 2 - 306, H - 42, Math.max(18, 612 * frac), 18, 9);
      this.hudBoss.setText('Cuca Corrompida');
    } else {
      this.hudBoss.setText('');
    }
  }

  private fmtTime(s: number) {
    const m = Math.floor(s / 60), r = Math.floor(s % 60);
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }
}
