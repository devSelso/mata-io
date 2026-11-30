import * as Phaser from 'phaser';
import { addGold } from '../game/save';
import { baseStats, leaf, pulse, rollUpgrades, whirl, type Stats, type Upgrade } from '../game/upgrades';

interface EnemyKind {
  key: string;
  hp: number;
  speed: number;
  damage: number;
  xp: number;
  radius: number;
  boss?: boolean;
}

const KINDS = {
  formiga: { key: 'formiga', hp: 6, speed: 82, damage: 4, xp: 1, radius: 7 },
  capivara: { key: 'capivara', hp: 24, speed: 52, damage: 10, xp: 3, radius: 12 },
  cipo: { key: 'cipo', hp: 48, speed: 90, damage: 14, xp: 5, radius: 12 },
  cuca: { key: 'cuca', hp: 4000, speed: 70, damage: 30, xp: 0, radius: 32, boss: true },
} satisfies Record<string, EnemyKind>;

const WORLD = 4000;
const BOSS_TIME = 600; // 10 minutos
const MAX_ENEMIES = 380;
const FONT = 'monospace';

class Enemy extends Phaser.Physics.Arcade.Sprite {
  kind: EnemyKind = KINDS.formiga;
  hp = 0;
  lastWhirl = -1000;
  flashUntil = 0;
  flashing = false;
}

type Img = Phaser.GameObjects.Image;
type Spr = Phaser.Physics.Arcade.Sprite;

export class GameScene extends Phaser.Scene {
  private player!: Spr;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private enemies!: Phaser.Physics.Arcade.Group;
  private leaves!: Phaser.Physics.Arcade.Group;
  private gems!: Phaser.GameObjects.Group;
  private coins!: Phaser.GameObjects.Group;
  private orbs: Img[] = [];

  private stats: Stats = baseStats();
  private hp = 100;
  private xp = 0;
  private xpNext = 5;
  private level = 1;
  private pendingLevels = 0;
  private kills = 0;
  private gold = 0;

  private clock = 0; // ms de jogo (para durante a escolha de upgrade)
  private elapsed = 0; // segundos de partida
  private spawnAcc = 0;
  private leafAcc = 0;
  private pulseAcc = 0;
  private whirlAngle = 0;
  private invulnUntil = 0;
  private paused = false;
  private over = false;
  private boss: Enemy | null = null;
  private bossSpawned = false;

  private hud!: Phaser.GameObjects.Graphics;
  private hudLevel!: Phaser.GameObjects.Text;
  private hudTime!: Phaser.GameObjects.Text;
  private hudRight!: Phaser.GameObjects.Text;
  private hudBoss!: Phaser.GameObjects.Text;

  constructor() {
    super('Game');
  }

  create() {
    // Reinicia o estado (a cena é reutilizada ao jogar de novo)
    this.stats = baseStats();
    this.hp = this.stats.maxHp;
    this.xp = 0; this.xpNext = 5; this.level = 1; this.pendingLevels = 0;
    this.kills = 0; this.gold = 0;
    this.clock = 0; this.elapsed = 0; this.spawnAcc = 0; this.leafAcc = 0; this.pulseAcc = 0;
    this.whirlAngle = 0; this.invulnUntil = 0;
    this.paused = false; this.over = false; this.boss = null; this.bossSpawned = false;
    this.orbs = [];

    if (new URLSearchParams(location.search).has('debug')) {
      this.elapsed = BOSS_TIME - 30;
      Object.assign(this.stats, { whirlLevel: 5, leafLevel: 5, pulseLevel: 5, damageMult: 4, maxHp: 400 });
      this.hp = this.stats.maxHp;
    }

    this.physics.world.setBounds(0, 0, WORLD, WORLD);
    this.add.tileSprite(0, 0, WORLD, WORLD, 'grass').setOrigin(0);

    this.player = this.physics.add.sprite(WORLD / 2, WORLD / 2, 'saci').setDepth(10);
    this.player.setCollideWorldBounds(true);
    (this.player.body as Phaser.Physics.Arcade.Body).setCircle(10, 6, 11);

    this.cameras.main.setBounds(0, 0, WORLD, WORLD);
    this.cameras.main.startFollow(this.player, true, 0.15, 0.15);

    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT') as Record<string, Phaser.Input.Keyboard.Key>;

    this.enemies = this.physics.add.group({ classType: Enemy, maxSize: MAX_ENEMIES + 20 });
    this.leaves = this.physics.add.group({ maxSize: 200 });
    this.gems = this.add.group({ maxSize: 800 });
    this.coins = this.add.group({ maxSize: 200 });

    this.physics.add.overlap(this.player, this.enemies, (_p, e) => this.onPlayerHit(e as unknown as Enemy));
    this.physics.add.overlap(this.leaves, this.enemies, (l, e) => this.onLeafHit(l as unknown as Spr, e as unknown as Enemy));

    this.createHud();
  }

  // ---------------------------------------------------------------- loop

  update(_time: number, dtMs: number) {
    if (this.paused || this.over) return;
    const dt = Math.min(dtMs, 50) / 1000;
    this.clock += dt * 1000;
    this.elapsed += dt;

    this.movePlayer();
    this.spawnWaves(dt * 1000);
    this.updateWeaponsAndEnemies(dt);
    this.updatePickups(dt);
    this.updateLeaves(dt * 1000);

    if (!this.bossSpawned && this.elapsed >= BOSS_TIME) this.spawnBoss();
    this.drawHud();
  }

  private movePlayer() {
    const k = this.keys;
    let vx = 0, vy = 0;
    if (k.A.isDown || k.LEFT.isDown) vx -= 1;
    if (k.D.isDown || k.RIGHT.isDown) vx += 1;
    if (k.W.isDown || k.UP.isDown) vy -= 1;
    if (k.S.isDown || k.DOWN.isDown) vy += 1;
    const len = Math.hypot(vx, vy) || 1;
    this.player.setVelocity((vx / len) * this.stats.speed, (vy / len) * this.stats.speed);
    if (vx !== 0) this.player.setFlipX(vx < 0);
    // balanço ao andar
    this.player.setAngle(vx || vy ? Math.sin(this.clock / 70) * 8 : 0);
    if (this.clock > this.invulnUntil) this.player.setAlpha(1);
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
    const d = Math.hypot(this.scale.width, this.scale.height) / 2 + 40 + Math.random() * 60;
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
    e.kind = kind;
    e.hp = kind.boss ? kind.hp : kind.hp * (1 + this.elapsed / 150);
    e.lastWhirl = -1000;
    e.flashing = false;
    e.clearTint();
    e.setDepth(kind.boss ? 8 : 5);
    (e.body as Phaser.Physics.Arcade.Body).setCircle(kind.radius, e.width / 2 - kind.radius, e.height / 2 - kind.radius);
    return e;
  }

  private spawnBoss() {
    this.bossSpawned = true;
    const p = this.ringPoint();
    this.boss = this.spawnEnemy(KINDS.cuca, p.x, p.y);
    const { width } = this.scale;
    const banner = this.add.text(width / 2, 160, 'A CUCA CORROMPIDA APARECEU!', {
      fontFamily: FONT, fontSize: '42px', color: '#ff5c7a', stroke: '#000', strokeThickness: 8,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(90);
    this.cameras.main.shake(400, 0.006);
    this.tweens.add({ targets: banner, alpha: 0, delay: 2200, duration: 800, onComplete: () => banner.destroy() });
  }

  private hitEnemy(e: Enemy, dmg: number) {
    if (!e.active) return;
    e.hp -= dmg;
    e.flashUntil = this.clock + 70;
    if (e.hp <= 0) this.killEnemy(e);
  }

  private killEnemy(e: Enemy) {
    const { x, y } = e;
    this.kills++;
    if (e.kind.xp > 0) this.dropGem(x, y, e.kind.xp);
    if (Math.random() < 0.06) this.dropCoin(x, y);
    e.disableBody(true, true);
    if (e.kind.boss) {
      for (let i = 0; i < 40; i++) this.dropCoin(x + Phaser.Math.Between(-60, 60), y + Phaser.Math.Between(-60, 60));
      this.boss = null;
      this.time.delayedCall(1200, () => this.endRun(true));
    }
  }

  private onPlayerHit(e: Enemy) {
    if (!e.active || this.over || this.clock < this.invulnUntil) return;
    this.hp -= e.kind.damage;
    this.invulnUntil = this.clock + 600;
    this.player.setAlpha(0.45);
    this.cameras.main.shake(90, 0.004);
    if (this.hp <= 0) {
      this.hp = 0;
      this.endRun(false);
    }
  }

  // ---------------------------------------------------------------- armas

  private updateWeaponsAndEnemies(dt: number) {
    const px = this.player.x, py = this.player.y;
    const mult = this.stats.damageMult;

    // Redemoinho: orbes girando em volta do Saci
    const w = whirl(this.stats.whirlLevel);
    while (this.orbs.length < w.orbs) this.orbs.push(this.add.image(px, py, 'whirl').setDepth(9));
    this.whirlAngle += w.spin * dt;
    const orbPos: { x: number; y: number }[] = [];
    this.orbs.forEach((o, i) => {
      const a = this.whirlAngle + (i / this.orbs.length) * Math.PI * 2;
      o.setPosition(px + Math.cos(a) * w.radius, py + Math.sin(a) * w.radius);
      o.rotation += 12 * dt;
      orbPos.push({ x: o.x, y: o.y });
    });

    // Assobio: pulso em área
    let pulseHit = 0;
    let pulseDmg = 0;
    if (this.stats.pulseLevel > 0) {
      const p = pulse(this.stats.pulseLevel);
      this.pulseAcc += dt * 1000;
      if (this.pulseAcc >= p.cooldown) {
        this.pulseAcc = 0;
        pulseHit = p.radius;
        pulseDmg = p.damage * mult;
        const ring = this.add.circle(px, py, p.radius).setStrokeStyle(4, 0xe8f4ff, 0.9).setDepth(9).setScale(0.15);
        this.tweens.add({ targets: ring, scale: 1, alpha: 0, duration: 380, onComplete: () => ring.destroy() });
      }
    }

    for (const obj of this.enemies.getChildren()) {
      const e = obj as Enemy;
      if (!e.active) continue;
      const dx = px - e.x, dy = py - e.y;
      const d = Math.hypot(dx, dy) || 1;

      // longe demais: reaparece perto do jogador
      if (d > 1100 && !e.kind.boss) {
        const p = this.ringPoint();
        e.setPosition(p.x, p.y);
        continue;
      }

      e.setVelocity((dx / d) * e.kind.speed, (dy / d) * e.kind.speed);
      e.setFlipX(dx < 0);

      if (this.clock - e.lastWhirl > 350) {
        const reach = 13 + e.kind.radius;
        for (const o of orbPos) {
          if ((o.x - e.x) ** 2 + (o.y - e.y) ** 2 < reach * reach) {
            e.lastWhirl = this.clock;
            if (!e.kind.boss) e.setPosition(e.x - (dx / d) * 10, e.y - (dy / d) * 10);
            this.hitEnemy(e, w.damage * mult);
            break;
          }
        }
      }
      if (!e.active) continue;

      if (pulseHit > 0 && d < pulseHit + e.kind.radius) this.hitEnemy(e, pulseDmg);
      if (!e.active) continue;

      const shouldFlash = this.clock < e.flashUntil;
      if (shouldFlash !== e.flashing) {
        e.flashing = shouldFlash;
        if (shouldFlash) e.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        else e.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      }
    }

    // Folhas Afiadas: disparo no mais próximo
    if (this.stats.leafLevel > 0) {
      const l = leaf(this.stats.leafLevel);
      this.leafAcc += dt * 1000;
      if (this.leafAcc >= l.cooldown) {
        const target = this.nearestEnemy(px, py, 520);
        if (target) {
          this.leafAcc = 0;
          const base = Math.atan2(target.y - py, target.x - px);
          for (let i = 0; i < l.count; i++) {
            this.fireLeaf(px, py, base + (i - (l.count - 1) / 2) * 0.2, l.speed, l.damage * mult, l.pierce);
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
    s.setDepth(9).setRotation(angle);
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
      const life = (s.getData('life') as number) - dtMs;
      s.setData('life', life);
      if (life <= 0) s.disableBody(true, true);
    }
  }

  // ---------------------------------------------------------------- coletáveis

  private dropGem(x: number, y: number, xp: number) {
    const g = this.gems.get(x, y, 'gem') as Img | null;
    if (!g) { this.gainXp(xp); return; }
    g.setActive(true).setVisible(true).setPosition(x, y).setDepth(4);
    g.setTint(xp >= 5 ? 0xc77dff : xp >= 3 ? 0x7dff8a : 0xffffff);
    g.setData({ xp, pulled: false });
  }

  private dropCoin(x: number, y: number) {
    const c = this.coins.get(x, y, 'coin') as Img | null;
    if (!c) { this.gold++; return; }
    c.setActive(true).setVisible(true).setPosition(x, y).setDepth(4);
    c.setData({ pulled: false });
  }

  private updatePickups(dt: number) {
    const px = this.player.x, py = this.player.y;
    const mag2 = this.stats.magnet ** 2;
    const step = (items: Phaser.GameObjects.GameObject[], onCollect: (i: Img) => void) => {
      for (const obj of items) {
        const it = obj as Img;
        if (!it.active) continue;
        const dx = px - it.x, dy = py - it.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 18 * 18) {
          onCollect(it);
          it.setActive(false).setVisible(false);
          continue;
        }
        if (!it.getData('pulled') && d2 < mag2) it.setData('pulled', true);
        if (it.getData('pulled')) {
          const d = Math.sqrt(d2);
          const v = 480 * dt;
          it.x += (dx / d) * v;
          it.y += (dy / d) * v;
        }
      }
    };
    step(this.gems.getChildren(), (g) => this.gainXp(g.getData('xp')));
    step(this.coins.getChildren(), () => { this.gold++; });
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

    const choices = rollUpgrades(this.stats);
    const { width: W, height: H } = this.scale;
    const ui: Phaser.GameObjects.GameObject[] = [];
    const fix = <T extends Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T) => {
      o.setScrollFactor(0).setDepth(100);
      ui.push(o);
      return o;
    };

    fix(this.add.rectangle(0, 0, W, H, 0x000000, 0.65).setOrigin(0));
    fix(this.add.text(W / 2, H / 2 - 170, `NÍVEL ${this.level}! Escolha um poder`, {
      fontFamily: FONT, fontSize: '36px', color: '#ffe14a', stroke: '#000', strokeThickness: 6,
    }).setOrigin(0.5));

    const choose = (u: Upgrade) => {
      this.input.keyboard?.off('keydown', onKey);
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
      const cx = W / 2 + (i - (choices.length - 1) / 2) * 300;
      const card = fix(this.add.rectangle(cx, H / 2 + 10, 280, 220, 0x1d2e1a).setStrokeStyle(3, 0x6b8f5e));
      card.setInteractive({ useHandCursor: true })
        .on('pointerover', () => card.setStrokeStyle(4, 0xffe14a))
        .on('pointerout', () => card.setStrokeStyle(3, 0x6b8f5e))
        .on('pointerdown', () => choose(u));
      fix(this.add.text(cx, H / 2 - 70, `[${i + 1}]`, { fontFamily: FONT, fontSize: '18px', color: '#a8c79c' }).setOrigin(0.5));
      fix(this.add.text(cx, H / 2 - 38, u.name, { fontFamily: FONT, fontSize: '26px', color: '#ffffff' }).setOrigin(0.5));
      fix(this.add.text(cx, H / 2 + 30, u.desc(this.stats), {
        fontFamily: FONT, fontSize: '17px', color: '#cfe8c4', align: 'center', wordWrap: { width: 240 },
      }).setOrigin(0.5));
    });
  }

  // ---------------------------------------------------------------- fim de partida

  private endRun(win: boolean) {
    if (this.over) return;
    this.over = true;
    this.physics.pause();
    const total = addGold(this.gold);
    const { width: W, height: H } = this.scale;
    const t = (s: string, y: number, size: number, color: string) =>
      this.add.text(W / 2, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#000', strokeThickness: 6, align: 'center' })
        .setOrigin(0.5).setScrollFactor(0).setDepth(200);

    this.add.rectangle(0, 0, W, H, 0x000000, 0.7).setOrigin(0).setScrollFactor(0).setDepth(199);
    t(win ? 'A MATA ESTÁ SALVA!' : 'O SACI CAIU...', H / 2 - 140, 56, win ? '#ffe14a' : '#ff5c7a');
    t(`Tempo: ${this.fmtTime(this.elapsed)}   ·   Nível: ${this.level}   ·   Abates: ${this.kills}`, H / 2 - 50, 24, '#ffffff');
    t(`Ouro nesta partida: ${this.gold}   ·   Ouro guardado: ${total}`, H / 2, 24, '#ffc933');
    t('(em breve: gaste o ouro na Árvore-Mãe)', H / 2 + 40, 18, '#a8c79c');
    t('R ou clique: jogar de novo   ·   M: menu', H / 2 + 120, 24, '#ffffff');

    this.time.delayedCall(500, () => {
      this.input.keyboard?.once('keydown-R', () => this.scene.restart());
      this.input.keyboard?.once('keydown-M', () => this.scene.start('Menu'));
      this.input.once('pointerdown', () => this.scene.restart());
    });
  }

  // ---------------------------------------------------------------- HUD

  private createHud() {
    const style = { fontFamily: FONT, fontSize: '20px', color: '#ffffff', stroke: '#000', strokeThickness: 4 };
    this.hud = this.add.graphics().setScrollFactor(0).setDepth(50);
    this.hudLevel = this.add.text(20, 46, '', style).setScrollFactor(0).setDepth(51);
    this.hudTime = this.add.text(this.scale.width / 2, 22, '', { ...style, fontSize: '28px' }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(51);
    this.hudRight = this.add.text(this.scale.width - 20, 22, '', { ...style, align: 'right' }).setOrigin(1, 0).setScrollFactor(0).setDepth(51);
    this.hudBoss = this.add.text(this.scale.width / 2, this.scale.height - 62, '', { ...style, color: '#ff5c7a' }).setOrigin(0.5).setScrollFactor(0).setDepth(51);
  }

  private drawHud() {
    const { width: W, height: H } = this.scale;
    const g = this.hud.clear();
    // XP no topo
    g.fillStyle(0x000000, 0.6).fillRect(0, 0, W, 10);
    g.fillStyle(0x4ae3ff).fillRect(0, 0, W * (this.xp / this.xpNext), 10);
    // Vida
    g.fillStyle(0x000000, 0.6).fillRect(20, 20, 264, 22);
    g.fillStyle(0xd62828).fillRect(22, 22, 260 * Math.max(0, this.hp / this.stats.maxHp), 18);
    this.hudLevel.setText(`Nv ${this.level}   ${Math.ceil(this.hp)}/${this.stats.maxHp}`);

    const left = BOSS_TIME - this.elapsed;
    this.hudTime.setText(left > 0 ? this.fmtTime(this.elapsed) : 'CHEFE!');
    this.hudRight.setText(`Abates ${this.kills}\nOuro ${this.gold}`);

    if (this.boss && this.boss.active) {
      const frac = Math.max(0, this.boss.hp / KINDS.cuca.hp);
      g.fillStyle(0x000000, 0.7).fillRect(W / 2 - 300, H - 44, 600, 22);
      g.fillStyle(0x9d4edd).fillRect(W / 2 - 298, H - 42, 596 * frac, 18);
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
