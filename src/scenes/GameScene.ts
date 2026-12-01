import * as Phaser from 'phaser';
import { hop } from '../art/anim';
import { sound } from '../audio/sound';
import { HEROES, heroById, type HeroDef } from '../game/heroes';
import { addGold, getSave, recordWin } from '../game/save';
import { maybeInterstitial, showRewarded } from '../game/ads';
import { skinById, type SkinDef } from '../game/skins';
import { addPassXp, runPassXp } from '../game/pass';
import { doubleRunGold, finishRun, hasPendingRun, online, startRun, type ServerEconomy } from '../game/economy';
import { recordStats } from '../game/save';
import { CHALLENGE_TIME, challengeScore, recordChallenge, recordRun, shareText, todayChallenge, type ChallengeDef, type RunResult } from '../game/daily';
import { applyTree } from '../game/tree';
import { baseStats, fire, leaf, note, pulse, rollUpgrades, trap, whirl, type Stats, type Upgrade } from '../game/upgrades';
import { button, COLORS, cornerSoundToggles, IS_TOUCH, label, panel, Z, type Button } from '../ui/ui';

type Move = 'chase' | 'zigzag' | 'hop' | 'ranged' | 'charge';

interface EnemyKind {
  key: string;
  name?: string;
  hp: number;
  speed: number;
  damage: number;
  xp: number;
  radius: number;
  originY: number;
  move: Move;
  boss?: boolean;
  elite?: boolean;
  gold?: number;
}

const KINDS = {
  formiga: { key: 'formiga', hp: 6, speed: 100, damage: 6, xp: 1, radius: 11, originY: 0.85, move: 'chase' },
  capivara: { key: 'capivara', hp: 24, speed: 66, damage: 13, xp: 3, radius: 16, originY: 0.87, move: 'chase' },
  cipo: { key: 'cipo', hp: 48, speed: 112, damage: 18, xp: 5, radius: 16, originY: 0.87, move: 'chase' },
  morcego: { key: 'morcego', hp: 5, speed: 150, damage: 8, xp: 1, radius: 11, originY: 0.9, move: 'zigzag' },
  sapo: { key: 'sapo', hp: 30, speed: 200, damage: 13, xp: 3, radius: 15, originY: 0.88, move: 'hop' },
  vagalume: { key: 'vagalume', hp: 18, speed: 95, damage: 8, xp: 4, radius: 11, originY: 0.9, move: 'ranged' },
  lobisomem: { key: 'lobisomem', name: 'Lobisomem', hp: 1400, speed: 100, damage: 30, xp: 40, radius: 26, originY: 0.93, move: 'charge', elite: true, gold: 12 },
  cuca: { key: 'cuca', name: 'Cuca Corrompida', hp: 4000, speed: 85, damage: 40, xp: 0, radius: 44, originY: 0.92, move: 'chase', boss: true, gold: 40 },
} satisfies Record<string, EnemyKind>;

/** Composição das ondas ao longo do tempo: [a partir de (s), [inimigo, peso][]] */
const WAVES: [number, [EnemyKind, number][]][] = [
  [0, [[KINDS.formiga, 1]]],
  [45, [[KINDS.formiga, 0.65], [KINDS.capivara, 0.35]]],
  [90, [[KINDS.formiga, 0.45], [KINDS.capivara, 0.3], [KINDS.morcego, 0.25]]],
  [150, [[KINDS.formiga, 0.3], [KINDS.capivara, 0.25], [KINDS.morcego, 0.2], [KINDS.sapo, 0.15], [KINDS.cipo, 0.1]]],
  [210, [[KINDS.formiga, 0.25], [KINDS.capivara, 0.2], [KINDS.morcego, 0.15], [KINDS.sapo, 0.15], [KINDS.cipo, 0.15], [KINDS.vagalume, 0.1]]],
];

const WORLD = 4000;
const BOSS_TIME = 600; // Cuca aos 10 minutos
const ELITE_TIME = 300; // Lobisomem aos 5 minutos
const MAX_ENEMIES = 380;
const JOY_R = 70; // raio do joystick de toque
const CHOICE_GAP_MS = 40_000; // intervalo mínimo entre escolhas de poder

class Enemy extends Phaser.Physics.Arcade.Sprite {
  kind: EnemyKind = KINDS.formiga;
  hp = 0;
  maxHp = 1;
  seed = 0;
  lastWhirl = -1000;
  lastFire = -1000;
  flashUntil = 0;
  tintState = '';
  confusedUntil = 0;
  charmedUntil = 0;
  charmTarget: Enemy | null = null;
  lastCharmHit = 0;
  nextShot = 0;
  windUntil = 0;
  dashUntil = 0;
  nextDash = 0;
  dashX = 0;
  dashY = 0;
}

interface Trap { img: Phaser.GameObjects.Image; born: number; fired: boolean }
interface Flame { img: Phaser.GameObjects.Image; born: number }

type Img = Phaser.GameObjects.Image;
type Spr = Phaser.Physics.Arcade.Sprite;
type Emitter = Phaser.GameObjects.Particles.ParticleEmitter;

export class GameScene extends Phaser.Scene {
  private hero: HeroDef = HEROES[0];
  private player!: Spr; // sombra com corpo físico (posição = pés)
  private heroImg!: Img;
  private segs: Img[] = [];
  private trail: { x: number; y: number }[] = [];
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private enemies!: Phaser.Physics.Arcade.Group;
  private leaves!: Phaser.Physics.Arcade.Group;
  private notes!: Phaser.Physics.Arcade.Group;
  private spits!: Phaser.GameObjects.Group;
  private gems!: Phaser.GameObjects.Group;
  private coins!: Phaser.GameObjects.Group;
  private hearts!: Phaser.GameObjects.Group;
  private orbs: Img[] = [];
  private traps: Trap[] = [];
  private flames: Flame[] = [];
  private dmgTexts: Phaser.GameObjects.Text[] = [];
  private dmgIdx = 0;
  private lastDmgText = 0;

  private hitFx!: Emitter;
  private deathFx!: Emitter;
  private dustFx!: Emitter;
  private rippleFx!: Emitter;
  private smoke: Emitter | null = null;

  private stats: Stats = baseStats();
  private hp = 100;
  private xp = 0;
  private xpNext = 40;
  private lastChoiceAt = -1; // quando foi a última escolha de poder (ms de jogo)
  private level = 1;
  private pendingLevels = 0;
  private kills = 0;
  private gold = 0;

  private clock = 0;
  private elapsed = 0;
  private spawnAcc = 0;
  private leafAcc = 0;
  private pulseAcc = 0;
  private trapAcc = 0;
  private noteAcc = 0;
  private whirlAngle = 0;
  private animT = 0;
  private lastRipple = 0;
  private dirX = 1;
  private dirY = 0;
  private lastFlameX = 0;
  private lastFlameY = 0;
  private invulnUntil = 0;
  private paused = false;
  private over = false;
  private boss: Enemy | null = null;
  private bossSpawned = false;
  private levelUpOpen = false;
  private pauseUi: Phaser.GameObjects.GameObject[] | null = null;
  private goldBanked = false;
  private adReviveUsed = false;
  private challenge: ChallengeDef | null = null;
  private rng = new Phaser.Math.RandomDataGenerator();
  private eliteKills = 0;
  private passXp = 0;
  /** Conta logada: ticket da partida no servidor e o resultado conferido por ele. */
  private runTicket: Promise<string | null> = Promise.resolve(null);
  private banked: Promise<ServerEconomy | null> | null = null;
  private static lastBank: Promise<unknown> = Promise.resolve();
  private goldLine: Phaser.GameObjects.Text | null = null;
  private joy: { bx: number; by: number; x: number; y: number; id: number } | null = null;
  private joyGfx!: Phaser.GameObjects.Graphics;
  private vignette!: Img;
  private pauseBtn: (Phaser.GameObjects.Arc | Phaser.GameObjects.Text)[] = [];
  private enemySpeed = 1;
  private spawnMult = 1;
  private eliteAt = ELITE_TIME;
  private skin!: SkinDef;
  private trailFx: Emitter | null = null;
  private aura: Img | null = null;
  private lastTrail = 0;
  private eliteSpawned = false;
  private nextElite = 0;

  private hud!: Phaser.GameObjects.Graphics;
  private hudHp!: Phaser.GameObjects.Text;
  private hudLevel!: Phaser.GameObjects.Text;
  private hudTime!: Phaser.GameObjects.Text;
  private hudKills!: Phaser.GameObjects.Text;
  private hudGold!: Phaser.GameObjects.Text;
  private hudBoss!: Phaser.GameObjects.Text;
  private hudPower!: Phaser.GameObjects.Text;
  private mini!: Phaser.GameObjects.Graphics;

  constructor() {
    super('Game');
  }

  init(data?: { challenge?: boolean }) {
    this.challenge = data?.challenge ? todayChallenge() : null;
  }

  /** Recomeça no mesmo modo (normal ou desafio). */
  private restartRun() {
    this.scene.restart({ challenge: !!this.challenge });
  }

  /** Os bichos batem mais forte com o tempo: +1% de dano a cada 3 s (o dobro aos 5 min). */
  private dangerMult() {
    return 1 + this.elapsed / 300;
  }

  private hasMod(m: string) {
    return !!this.challenge?.mods.includes(m);
  }

  create() {
    const save = getSave();
    const c = this.challenge;
    this.hero = c ? heroById(c.hero) : save.heroes.includes(save.hero) ? heroById(save.hero) : HEROES[0];
    const h = this.hero;
    // desafio: mesma semente para todos; partida normal: aleatória
    this.rng = new Phaser.Math.RandomDataGenerator([c ? String(c.seed) : String(Math.random())]);
    this.eliteKills = 0;
    this.enemySpeed = this.hasMod('fast') ? 1.3 : 1;
    this.spawnMult = this.hasMod('horde') ? 0.67 : 1;
    this.eliteAt = c ? 180 : ELITE_TIME;

    this.stats = baseStats();
    this.stats.maxHp = h.hp;
    this.stats.speed = h.speed;
    this.stats.magnet *= h.magnetMult;
    this.stats.weapons[h.weapon] = 1;
    if (c) {
      // desafio justo: sem bônus da Árvore-Mãe, com os modificadores do dia
      if (this.hasMod('glass')) { this.stats.maxHp = Math.round(this.stats.maxHp / 2); this.stats.damageMult *= 2; }
      if (this.hasMod('rich')) this.stats.goldMult *= 2;
      if (this.hasMod('armed')) for (const k of h.kit) this.stats.weapons[k.id] = 2;
    } else {
      applyTree(this.stats);
    }
    this.hp = this.stats.maxHp;
    this.xp = 0; this.xpNext = this.xpFor(1); this.level = 1; this.pendingLevels = 0; this.lastChoiceAt = -1;
    this.kills = 0; this.gold = 0;
    this.clock = 0; this.elapsed = 0; this.spawnAcc = 0; this.leafAcc = 0; this.pulseAcc = 0; this.trapAcc = 0; this.noteAcc = 0;
    this.whirlAngle = 0; this.animT = 0; this.lastRipple = 0; this.dirX = 1; this.dirY = 0; this.invulnUntil = 0;
    this.paused = false; this.over = false; this.boss = null; this.bossSpawned = false; this.eliteSpawned = false; this.nextElite = 0;
    this.levelUpOpen = false; this.pauseUi = null; this.goldBanked = false; this.adReviveUsed = !!c; this.lastTrail = 0;
    this.banked = null;
    this.goldLine = null;
    // a partida nova só abre no servidor depois que a anterior terminou de ser salva (senão ela seria abandonada)
    this.runTicket = online() ? GameScene.lastBank.then(() => startRun(h.id, !!c)) : Promise.resolve(null);
    this.skin = skinById(save.equipped[h.id], h.id);
    if (this.skin.currency !== 'free' && !save.skins.includes(this.skin.id)) this.skin = skinById(undefined, h.id);
    this.orbs = []; this.traps = []; this.flames = []; this.segs = []; this.trail = [];
    this.dmgTexts = []; this.dmgIdx = 0; this.lastDmgText = 0;

    if (new URLSearchParams(location.search).has('debug')) {
      this.elapsed = BOSS_TIME - 30;
      this.eliteSpawned = true;
      this.nextElite = Infinity;
      this.stats.weapons[h.weapon] = 5;
      for (const k of h.kit) this.stats.weapons[k.id] = 5;
      Object.assign(this.stats, { damageMult: 4, maxHp: 400 });
      this.hp = this.stats.maxHp;
    }

    this.physics.world.setBounds(0, 0, WORLD, WORLD);
    this.add.tileSprite(0, 0, WORLD, WORLD, 'ground').setOrigin(0).setDepth(-10);
    this.scatterDecor();

    this.player = this.physics.add.sprite(WORLD / 2, WORLD / 2, 'shadow').setDepth(1);
    this.player.setCollideWorldBounds(true);
    (this.player.body as Phaser.Physics.Arcade.Body).setCircle(14, 14, -4);
    this.lastFlameX = this.player.x;
    this.lastFlameY = this.player.y;

    this.heroImg = this.add.image(WORLD / 2, WORLD / 2, this.skin.tex).setOrigin(0.5, h.anim === 'snake' ? 0.5 : 0.95);
    if (h.anim === 'snake') {
      for (let i = 0; i < 9; i++) {
        const seg = this.add.image(WORLD / 2, WORLD / 2, 'fireseg').setBlendMode(Phaser.BlendModes.ADD).setScale(1.15 - i * 0.07);
        if (this.skin.fx.segTint !== undefined) seg.setTint(this.skin.fx.segTint);
        this.segs.push(seg);
      }
      for (let i = 0; i < 60; i++) this.trail.push({ x: WORLD / 2 - i * 3, y: WORLD / 2 });
    }

    this.cameras.main.setBounds(0, 0, WORLD, WORLD);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.vignette = this.add.image(0, 0, 'vignette').setOrigin(0).setScrollFactor(0).setDepth(Z.vignette).setDisplaySize(this.scale.width, this.scale.height);

    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT') as Record<string, Phaser.Input.Keyboard.Key>;

    this.enemies = this.physics.add.group({ classType: Enemy, maxSize: MAX_ENEMIES + 20 });
    this.leaves = this.physics.add.group({ maxSize: 200 });
    this.notes = this.physics.add.group({ maxSize: 120 });
    this.spits = this.add.group({ maxSize: 80 });
    this.gems = this.add.group({ maxSize: 800 });
    this.coins = this.add.group({ maxSize: 200 });
    this.hearts = this.add.group({ maxSize: 20 });

    this.physics.add.overlap(this.player, this.enemies, (_p, e) => this.onPlayerHit(e as unknown as Enemy));
    this.physics.add.overlap(this.leaves, this.enemies, (l, e) => this.onLeafHit(l as unknown as Spr, e as unknown as Enemy));
    this.physics.add.overlap(this.notes, this.enemies, (n, e) => this.onNoteHit(n as unknown as Spr, e as unknown as Enemy));

    this.createFx();
    sound.music.play('game');
    sound.music.setIntensity(1);
    const refreshToggles = cornerSoundToggles(this, { depth: Z.hud + 2 });
    this.input.keyboard!.on('keydown-ESC', () => this.togglePause());
    this.input.keyboard!.on('keydown-P', () => this.togglePause());
    this.setupTouch();
    this.input.keyboard!.on('keydown-M', () => {
      const on = !(sound.musicOn || sound.sfxOn);
      sound.setMusic(on);
      sound.setSfx(on);
      refreshToggles();
    });
    this.createHud();
  }

  /** Controles de toque: joystick onde o dedo encostar e botão de pausa na tela. */
  private setupTouch() {
    this.joy = null;
    this.joyGfx = this.add.graphics().setScrollFactor(0).setDepth(Z.hud + 3);
    const W = this.scale.width;

    const pb = this.add.circle(W - 46, 122, 26, COLORS.panel, 0.9).setStrokeStyle(2, COLORS.stroke).setScrollFactor(0).setDepth(Z.hud + 2);
    const pbText = label(this, W - 46, 122, 'II', 22, '#ffffff', '700').setOrigin(0.5).setScrollFactor(0).setDepth(Z.hud + 3);
    pb.setInteractive({ useHandCursor: true }).on('pointerup', () => this.togglePause());
    this.pauseBtn = [pb, pbText];

    this.input.addPointer(2);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (this.paused || this.over || over.length || this.joy) return;
      this.joy = { bx: p.x, by: p.y, x: p.x, y: p.y, id: p.id };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.joy || p.id !== this.joy.id) return;
      const dx = p.x - this.joy.bx, dy = p.y - this.joy.by, d = Math.hypot(dx, dy);
      // o dedo arrasta a base junto quando passa do limite (fica confortável no celular)
      if (d > JOY_R) { this.joy.bx = p.x - (dx / d) * JOY_R; this.joy.by = p.y - (dy / d) * JOY_R; }
      this.joy.x = p.x; this.joy.y = p.y;
    });
    const end = (p: Phaser.Input.Pointer) => { if (this.joy && p.id === this.joy.id) this.joy = null; };
    this.input.on('pointerup', end);
    this.input.on('pointerupoutside', end);
  }

  private drawJoystick() {
    const g = this.joyGfx.clear();
    if (!this.joy || this.paused) { if (this.paused) this.joy = null; return; }
    g.fillStyle(0xffffff, 0.08).fillCircle(this.joy.bx, this.joy.by, JOY_R);
    g.lineStyle(3, 0xffffff, 0.35).strokeCircle(this.joy.bx, this.joy.by, JOY_R);
    g.fillStyle(0xffffff, 0.5).fillCircle(this.joy.x, this.joy.y, 30);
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
    const fx = this.skin.fx;
    this.hitFx = this.add.particles(0, 0, 'spark', {
      speed: { min: 60, max: 200 }, lifespan: 260, scale: { start: 0.9, end: 0 }, alpha: { start: 1, end: 0 },
      blendMode: 'ADD', emitting: false, ...(fx.hitTint ? { tint: fx.hitTint } : {}),
    }).setDepth(Z.vignette - 2);
    this.deathFx = this.add.particles(0, 0, 'puff', {
      speed: { min: 30, max: 120 }, lifespan: 520, scale: { start: 0.5, end: 1.2 }, alpha: { start: 0.65, end: 0 },
      tint: fx.deathTint ?? [0x9d4edd, 0xc77dff, 0x6a4c93], emitting: false,
    }).setDepth(Z.vignette - 3);

    // efeitos da skin: rastro ao andar e aura pulsante
    this.trailFx = null;
    this.aura = null;
    if (fx.trailKey) {
      const confetti = fx.trailKey === 'confetti';
      this.trailFx = this.add.particles(0, 0, fx.trailKey, {
        lifespan: confetti ? 900 : 700, speedX: { min: -30, max: 30 }, speedY: confetti ? { min: -60, max: -20 } : { min: -25, max: 5 },
        gravityY: confetti ? 120 : 0, rotate: { min: 0, max: 360 },
        scale: { start: fx.trailKey === 'puff' ? 0.5 : 0.8, end: 0 }, alpha: { start: 0.9, end: 0 },
        tint: fx.trailTint ?? 0xffffff, blendMode: confetti || fx.trailKey === 'leaf' ? 'NORMAL' : 'ADD', emitting: false,
      }).setDepth(Z.vignette - 7);
    }
    if (fx.aura !== undefined) {
      this.aura = this.add.image(0, 0, 'aura').setTint(fx.aura).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.7);
    }
    this.dustFx = this.add.particles(0, 0, 'puff', {
      speedX: { min: -50, max: 50 }, speedY: { min: -15, max: 0 }, lifespan: 380, scale: { start: 0.25, end: 0.6 },
      alpha: { start: 0.45, end: 0 }, tint: 0xd8cfa6, emitting: false,
    }).setDepth(2);
    this.rippleFx = this.add.particles(0, 0, 'puff', {
      speedX: { min: -20, max: 20 }, speedY: { min: -6, max: 6 }, lifespan: 700, scale: { start: 0.3, end: 1 },
      alpha: { start: 0.4, end: 0 }, tint: 0x7ff0ff, blendMode: 'ADD', emitting: false,
    }).setDepth(2);
    if (this.hero.id === 'saci') {
      this.smoke = this.add.particles(0, 0, 'puff', {
        frequency: 170, lifespan: 1100, speedY: { min: -45, max: -20 }, speedX: { min: -10, max: 10 },
        scale: { start: 0.12, end: 0.45 }, alpha: { start: 0.45, end: 0 },
      }).setDepth(Z.vignette - 4);
    } else {
      this.smoke = null;
    }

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
    this.updateTrapsAndFlames(dt);
    this.updateWeaponsAndEnemies(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.tryLevelUp(); // poder guardado esperando o intervalo

    if (!this.bossSpawned) sound.music.setIntensity(this.elapsed < 45 ? 1 : 2);
    if (!this.eliteSpawned && this.elapsed >= this.eliteAt) {
      this.eliteSpawned = true;
      this.nextElite = this.eliteAt + 120;
      this.spawnElite(true);
    } else if (this.eliteSpawned && !this.bossSpawned && this.elapsed >= this.nextElite) {
      this.nextElite += 75;
      this.spawnElite(false);
    }
    if (this.challenge) {
      if (this.elapsed >= CHALLENGE_TIME) this.endRun(true);
    } else if (!this.bossSpawned && this.elapsed >= BOSS_TIME) {
      this.spawnBoss();
    }
    this.drawHud();
    this.drawJoystick();
  }

  // ---------------------------------------------------------------- herói

  private movePlayer(dt: number) {
    const k = this.keys;
    let vx = 0, vy = 0;
    if (k.A.isDown || k.LEFT.isDown) vx -= 1;
    if (k.D.isDown || k.RIGHT.isDown) vx += 1;
    if (k.W.isDown || k.UP.isDown) vy -= 1;
    if (k.S.isDown || k.DOWN.isDown) vy += 1;
    // joystick de toque (analógico: arrastar pouco = andar devagar)
    let analog = 1;
    if (this.joy) {
      const dx = this.joy.x - this.joy.bx, dy = this.joy.y - this.joy.by, d = Math.hypot(dx, dy);
      if (d > JOY_R * 0.15) {
        vx = dx / d; vy = dy / d;
        analog = Math.min(1, 0.35 + d / JOY_R);
      }
    }
    const moving = vx !== 0 || vy !== 0;
    const len = Math.hypot(vx, vy) || 1;
    this.player.setVelocity((vx / len) * this.stats.speed * analog, (vy / len) * this.stats.speed * analog);
    if (moving) { this.dirX = vx / len; this.dirY = vy / len; }

    const img = this.heroImg;
    const px = this.player.x, py = this.player.y;
    if (vx !== 0 && this.hero.anim !== 'snake') img.setFlipX(vx < 0);

    switch (this.hero.anim) {
      case 'hop': {
        const before = Math.floor(this.animT / Math.PI);
        this.animT += dt * (moving ? 11 : 4);
        const p = hop(this.animT, moving ? 16 : 5);
        img.setPosition(px, py + 3 - p.lift).setScale(p.sx, p.sy).setAngle(moving ? vx * 7 : 0);
        this.player.setScale(p.shadow);
        if (Math.floor(this.animT / Math.PI) !== before && moving) this.dustFx.emitParticleAt(px, py, 3);
        break;
      }
      case 'run': {
        const before = Math.floor(this.animT / Math.PI);
        this.animT += dt * (moving ? 15 : 3);
        const b = Math.abs(Math.sin(this.animT));
        const lift = moving ? b * 7 : (Math.sin(this.animT) + 1) * 0.8;
        const sq = moving ? (1 - b) * 0.07 : 0;
        img.setPosition(px, py + 3 - lift).setScale(1 + sq, 1 - sq).setAngle(moving ? vx * 9 + Math.sin(this.animT) * 3 : 0);
        this.player.setScale(1 - b * 0.12);
        if (Math.floor(this.animT / Math.PI) !== before && moving) this.dustFx.emitParticleAt(px, py, 2);
        break;
      }
      case 'float': {
        this.animT += dt;
        const lift = 12 + Math.sin(this.animT * 3) * 5;
        img.setPosition(px, py + 6 - lift).setAngle(Math.sin(this.animT * 2) * 4 + (moving ? vx * 8 : 0));
        this.player.setScale(0.75 + Math.sin(this.animT * 3) * 0.06);
        if (this.clock - this.lastRipple > (moving ? 160 : 500)) {
          this.lastRipple = this.clock;
          this.rippleFx.emitParticleAt(px + Phaser.Math.Between(-8, 8), py, 1);
        }
        break;
      }
      case 'snake': {
        this.animT += dt;
        const head = this.trail[0];
        if (Math.hypot(px - head.x, py - head.y) > 3) {
          this.trail.unshift({ x: px, y: py });
          if (this.trail.length > 90) this.trail.pop();
        }
        const wave = (i: number) => Math.sin(this.animT * 8 - i * 0.6) * 3;
        img.setPosition(px, py - 14 + wave(0)).setRotation(Math.atan2(this.dirY, this.dirX)).setFlipY(this.dirX < 0);
        this.segs.forEach((s, i) => {
          const p = this.trail[Math.min((i + 1) * 5, this.trail.length - 1)];
          s.setPosition(p.x, p.y - 14 + wave(i + 1)).setDepth(p.y);
          s.setScale((1.15 - i * 0.07) * (1 + Math.sin(this.animT * 14 + i) * 0.08));
        });
        this.player.setScale(0.8);
        break;
      }
    }
    img.setDepth(py + 0.5);

    // efeitos da skin
    const bodyCy = py - this.hero.bodyY;
    if (this.aura) {
      const pulse = 1 + Math.sin(this.clock * 0.006) * 0.08;
      this.aura.setPosition(px, bodyCy).setScale(0.9 * pulse).setDepth(py - 0.5).setAlpha(0.55 + Math.sin(this.clock * 0.004) * 0.15);
    }
    if (this.trailFx && this.clock - this.lastTrail > (moving ? 55 : 260)) {
      this.lastTrail = this.clock;
      this.trailFx.emitParticleAt(px + Phaser.Math.Between(-10, 10), bodyCy + Phaser.Math.Between(-12, 22), moving ? 2 : 1);
    }

    if (this.smoke) {
      const dir = img.flipX ? -1 : 1;
      this.smoke.setPosition(px + dir * 24, img.y - 56);
    }

    const blink = this.clock < this.invulnUntil && Math.floor(this.clock / 80) % 2 === 0;
    img.setAlpha(blink ? 0.4 : 1);
  }

  // ---------------------------------------------------------------- inimigos

  private spawnWaves(dtMs: number) {
    this.spawnAcc += dtMs;
    // começo mais tranquilo: o primeiro minuto é para aprender, depois aperta
    let interval = this.elapsed < 45 ? 850 - this.elapsed * 3 : Math.max(100, 720 - (this.elapsed - 45) * 1.6);
    if (this.bossSpawned) interval *= 2.5;
    interval *= this.spawnMult;
    if (this.spawnAcc < interval) return;
    this.spawnAcc = 0;
    const batch = 1 + Math.floor(this.elapsed / 90);
    for (let i = 0; i < batch; i++) {
      if (this.enemies.countActive() >= MAX_ENEMIES) return;
      const p = this.ringPoint();
      this.spawnEnemy(this.pickKind(), p.x, p.y);
    }
  }

  private pickKind(): EnemyKind {
    let table = WAVES[0][1];
    for (const [t, tb] of WAVES) if (this.elapsed >= t) table = tb;
    if (this.hasMod('night') && this.elapsed < 90 && this.rng.frac() < 0.5) return KINDS.morcego;
    let r = this.rng.frac() * table.reduce((a, [, w]) => a + w, 0);
    for (const [k, w] of table) if ((r -= w) <= 0) return k;
    return table[0][0];
  }

  private ringPoint() {
    const a = this.rng.frac() * Math.PI * 2;
    const d = Math.hypot(this.scale.width, this.scale.height) / 2 + 60 + this.rng.frac() * 60;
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
    e.hp = kind.boss ? kind.hp : kind.elite ? kind.hp * (1 + this.elapsed / 600) : kind.hp * (1 + this.elapsed / 150);
    e.maxHp = e.hp;
    e.seed = Math.random() * 10;
    e.lastWhirl = -1000;
    e.lastFire = -1000;
    e.tintState = '';
    e.confusedUntil = 0;
    e.charmedUntil = 0;
    e.charmTarget = null;
    e.nextShot = this.clock + 1000 + Math.random() * 1500;
    e.windUntil = 0;
    e.dashUntil = 0;
    e.nextDash = this.clock + 1500;
    e.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    const r = kind.radius;
    (e.body as Phaser.Physics.Arcade.Body).setCircle(r, e.width / 2 - r, e.height * kind.originY - 2 * r);
    this.tweens.add({ targets: e, alpha: 1, duration: 250 });
    return e;
  }

  private spawnElite(announce: boolean) {
    const p = this.ringPoint();
    const e = this.spawnEnemy(KINDS.lobisomem, p.x, p.y);
    if (!e) return;
    if (!this.boss || !this.boss.active) this.boss = e;
    if (announce) {
      this.banner('O LOBISOMEM ESTÁ À SOLTA!', '#ffb36b');
      sound.boss();
      this.cameras.main.shake(400, 0.005);
    }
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
    const big = e.kind.boss || e.kind.elite;
    this.kills++;
    if (e.kind.elite) this.eliteKills++;
    this.deathFx.emitParticleAt(x, y, big ? 40 : 6);
    sound.kill();
    if (e.kind.xp > 0) this.dropGem(x, y, e.kind.xp);
    if (Math.random() < 0.03 * this.stats.goldMult) this.dropCoin(x, y);
    if (Math.random() < 0.008) this.dropHeart(x, y);
    for (let i = 0; i < (e.kind.gold ?? 0); i++) this.dropCoin(x + Phaser.Math.Between(-70, 70), y + Phaser.Math.Between(-70, 70));
    e.disableBody(true, true);
    if (e === this.boss) this.boss = null;
    if (big) this.cameras.main.shake(400, 0.008);
    if (e.kind.boss) this.time.delayedCall(1400, () => this.endRun(true));
  }

  private onPlayerHit(e: Enemy) {
    if (!e.active || this.clock < e.charmedUntil) return;
    this.damagePlayer(e.kind.damage * this.dangerMult());
  }

  private damagePlayer(dmg: number) {
    if (this.over || this.paused || this.clock < this.invulnUntil) return;
    this.hp -= dmg;
    sound.hurt();
    this.invulnUntil = this.clock + 550;
    this.cameras.main.shake(90, 0.004);
    this.cameras.main.flash(80, 120, 0, 20);
    this.hp = Math.max(0, this.hp);
    this.drawHud();
    if (this.hp > 0) return;
    if (this.stats.revives > 0) {
      this.stats.revives--;
      this.revive(0.5, 'SEGUNDA CHANCE!');
      return;
    }
    this.hp = 0;
    if (!this.adReviveUsed) this.offerRevive();
    else this.endRun(false);
  }

  private revive(frac: number, text: string) {
    this.hp = this.stats.maxHp * frac;
    this.invulnUntil = this.clock + 2500;
    this.banner(text, '#ffd45c');
    sound.revive();
    this.cameras.main.flash(400, 255, 230, 140);
    for (const obj of this.enemies.getChildren()) {
      const en = obj as Enemy;
      if (en.active && !en.kind.boss && !en.kind.elite && Phaser.Math.Distance.Between(en.x, en.y, this.player.x, this.player.y) < 340) this.hitEnemy(en, 9999);
    }
  }

  /** Morreu: oferece continuar assistindo um anúncio (uma vez por partida). */
  private offerRevive() {
    this.adReviveUsed = true;
    this.paused = true;
    this.physics.pause();
    this.player.setVelocity(0, 0);
    const { width: W, height: H } = this.scale;
    const D = Z.overlay;
    const ui: Phaser.GameObjects.GameObject[] = [];
    const fix = <T extends Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T, d = 1) => {
      ui.push(o);
      return o.setScrollFactor(0).setDepth(D + d);
    };
    fix(this.add.rectangle(0, 0, W, H, 0x200408, 0.7).setOrigin(0), 0);
    fix(panel(this, W / 2, H / 2, 560, 340, { radius: 28, stroke: COLORS.red }));
    fix(label(this, W / 2, H / 2 - 110, 'Quase!', 52, '#ff7a8a', '700').setOrigin(0.5), 2);
    fix(label(this, W / 2, H / 2 - 50, 'Assista a um anúncio e volte com 60% da vida', 20, COLORS.text, '500').setOrigin(0.5), 2);
    const count = fix(label(this, W / 2, H / 2 - 12, '', 18, COLORS.sub, '400').setOrigin(0.5), 2);
    let left = 8;
    let decided = false;
    const close = () => { timer.remove(); ui.forEach((o) => o.destroy()); };
    const giveUp = () => { if (decided) return; decided = true; close(); this.paused = false; this.endRun(false); };
    const opts = { fixed: true, depth: D + 3 };
    const yes = button(this, W / 2, H / 2 + 60, 320, 62, '🎬  Reviver', async () => {
      if (decided) return;
      decided = true;
      close();
      const ok = await showRewarded(this);
      if (!ok) { this.paused = false; this.endRun(false); return; }
      this.paused = false;
      this.physics.resume();
      this.revive(0.6, 'DE VOLTA À LUTA!');
    }, { ...opts, size: 26 });
    const no = button(this, W / 2, H / 2 + 128, 200, 44, 'Desistir', giveUp, { ...opts, color: COLORS.gray, size: 18 });
    ui.push(...yes.objects, ...no.objects);
    count.setText(`${left}s`);
    const timer = this.time.addEvent({
      delay: 1000, repeat: left - 1, callback: () => {
        left--;
        count.setText(`${left}s`);
        if (left <= 0) giveUp();
      },
    });
  }

  // ---------------------------------------------------------------- armas

  private updateTrapsAndFlames(dt: number) {
    const px = this.player.x, py = this.player.y;
    const w = this.stats.weapons;

    // Pegadas Trocadas: deixa pegadas viradas para trás
    if (w.trap > 0) {
      const tp = trap(w.trap);
      this.trapAcc += dt * 1000;
      if (this.trapAcc >= tp.interval && this.traps.length < tp.max) {
        this.trapAcc = 0;
        const img = this.add.image(px - this.dirX * 22, py - this.dirY * 22, 'footprint').setDepth(3)
          .setRotation(Math.atan2(this.dirY, this.dirX) + Math.PI / 2).setScale(0);
        this.tweens.add({ targets: img, scale: 1, duration: 200, ease: 'back.out' });
        this.traps.push({ img, born: this.clock, fired: false });
      }
    }
    this.traps = this.traps.filter((t) => {
      const age = this.clock - t.born;
      const life = trap(Math.max(1, w.trap)).life;
      if (age > life) { t.img.destroy(); return false; }
      if (age > life - 600) t.img.setAlpha((life - age) / 600);
      return true;
    });

    // Rastro de Fogo
    if (w.fire > 0) {
      const tail = this.hero.anim === 'snake' ? this.trail[Math.min(45, this.trail.length - 1)] : { x: px, y: py };
      if (Math.hypot(tail.x - this.lastFlameX, tail.y - this.lastFlameY) > 26) {
        this.lastFlameX = tail.x;
        this.lastFlameY = tail.y;
        const img = this.add.image(tail.x, tail.y + 4, 'flame').setOrigin(0.5, 0.9).setBlendMode(Phaser.BlendModes.ADD).setDepth(tail.y);
        this.flames.push({ img, born: this.clock });
        if (this.flames.length > 45) this.flames.shift()!.img.destroy();
      }
    }
    const fl = fire(Math.max(1, w.fire));
    this.flames = this.flames.filter((f) => {
      const age = this.clock - f.born;
      if (age > fl.life) { f.img.destroy(); return false; }
      const fade = age > fl.life - 400 ? (fl.life - age) / 400 : 1;
      f.img.setScale(0.9 + Math.sin(this.clock * 0.03 + f.born) * 0.12, 1 + Math.sin(this.clock * 0.025 + f.born) * 0.18).setAlpha(fade);
      return true;
    });
  }

  private updateWeaponsAndEnemies(dt: number) {
    const px = this.player.x, py = this.player.y, cy = py - this.hero.bodyY;
    const mult = this.stats.damageMult;
    const w = this.stats.weapons;

    // Redemoinho
    const wh = whirl(w.whirl);
    const orbPos: { x: number; y: number }[] = [];
    if (w.whirl > 0) {
      while (this.orbs.length < wh.orbs) this.orbs.push(this.add.image(px, cy, 'whirl').setBlendMode(Phaser.BlendModes.ADD));
      this.whirlAngle += wh.spin * dt;
      this.orbs.forEach((o, i) => {
        const a = this.whirlAngle + (i / this.orbs.length) * Math.PI * 2;
        o.setPosition(px + Math.cos(a) * wh.radius, cy + Math.sin(a) * wh.radius * 0.8);
        o.rotation += 12 * dt;
        o.setDepth(o.y + 40);
        orbPos.push({ x: o.x, y: o.y });
      });
    }

    // Assobio
    let pulseR = 0;
    let pulseDmg = 0;
    if (w.pulse > 0) {
      const p = pulse(w.pulse);
      this.pulseAcc += dt * 1000;
      if (this.pulseAcc >= p.cooldown) {
        this.pulseAcc = 0;
        pulseR = p.radius;
        pulseDmg = p.damage * mult;
        sound.pulse();
        this.ring(px, cy, p.radius, this.hero.pulseColor);
      }
    }

    const fl = fire(Math.max(1, w.fire));
    const flameDmg = fl.damage * mult;
    const fired: Trap[] = [];

    // grade espacial para separar inimigos (evita todos no mesmo ponto)
    const CELL = 48;
    const grid = new Map<number, Enemy[]>();
    const cellKey = (x: number, y: number) => ((x / CELL) | 0) * 4096 + ((y / CELL) | 0);
    for (const obj of this.enemies.getChildren()) {
      const e = obj as Enemy;
      if (!e.active) continue;
      const k = cellKey(e.x, e.y);
      const list = grid.get(k);
      if (list) list.push(e); else grid.set(k, [e]);
    }

    for (const obj of this.enemies.getChildren()) {
      const e = obj as Enemy;
      if (!e.active) continue;
      const dx = px - e.x, dy = py - e.y;
      const d = Math.hypot(dx, dy) || 1;

      if (d > 1200 && !e.kind.boss && !e.kind.elite) {
        const p = this.ringPoint();
        e.setPosition(p.x, p.y);
        continue;
      }

      const charmed = this.clock < e.charmedUntil;
      this.steer(e, dx / d, dy / d, d, charmed, mult);

      if (!e.kind.boss) {
        let sx = 0, sy = 0;
        const gx = (e.x / CELL) | 0, gy = (e.y / CELL) | 0;
        for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            const list = grid.get((gx + ox) * 4096 + gy + oy);
            if (!list) continue;
            for (const o of list) {
              if (o === e) continue;
              const ddx = e.x - o.x, ddy = e.y - o.y;
              const min = (e.kind.radius + o.kind.radius) * 0.85;
              const d2 = ddx * ddx + ddy * ddy;
              if (d2 < min * min && d2 > 0.01) {
                const dist = Math.sqrt(d2);
                const f = (min - dist) / dist;
                sx += ddx * f; sy += ddy * f;
              } else if (d2 <= 0.01) {
                sx += Math.random() - 0.5; sy += Math.random() - 0.5;
              }
            }
          }
        }
        // ficam em roda em volta do herói, sem entrar no centro dele
        const ring = e.kind.radius * 0.6 + 8; // ainda encosta no corpo (causa dano), mas não se amontoa
        if (d < ring && !charmed) { sx -= (dx / d) * (ring - d); sy -= (dy / d) * (ring - d); }
        if (sx || sy) e.setPosition(e.x + sx * 0.35, e.y + sy * 0.35);
      }
      const ex = e.x, ey = e.y - e.kind.radius;

      if (!charmed) {
        if (orbPos.length && this.clock - e.lastWhirl > 350) {
          const reach = 18 + e.kind.radius;
          for (const o of orbPos) {
            if ((o.x - ex) ** 2 + (o.y - ey) ** 2 < reach * reach) {
              e.lastWhirl = this.clock;
              if (!e.kind.boss && !e.kind.elite) e.setPosition(e.x - (dx / d) * 12, e.y - (dy / d) * 12);
              this.hitEnemy(e, wh.damage * mult);
              break;
            }
          }
        }
        if (!e.active) continue;

        if (pulseR > 0 && (ex - px) ** 2 + (ey - cy) ** 2 < (pulseR + e.kind.radius) ** 2) this.hitEnemy(e, pulseDmg);
        if (!e.active) continue;

        if (this.flames.length && this.clock - e.lastFire > fl.tick) {
          const rr = (fl.radius + e.kind.radius) ** 2;
          for (const f of this.flames) {
            if ((f.img.x - e.x) ** 2 + (f.img.y - e.y) ** 2 < rr) {
              e.lastFire = this.clock;
              this.hitEnemy(e, flameDmg);
              break;
            }
          }
        }
        if (!e.active) continue;

        for (const t of this.traps) {
          if (!t.fired && (t.img.x - e.x) ** 2 + (t.img.y - e.y) ** 2 < (24 + e.kind.radius) ** 2) {
            t.fired = true;
            fired.push(t);
          }
        }
      }

      this.applyTint(e, charmed);
    }

    if (fired.length) this.explodeTraps(fired);

    // Folhas Afiadas
    if (w.leaf > 0) {
      const l = leaf(w.leaf);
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

    // Canto da Iara
    if (w.note > 0) {
      const n = note(w.note);
      this.noteAcc += dt * 1000;
      if (this.noteAcc >= n.cooldown) {
        const targets = this.nearestEnemies(px, py, 650, n.count);
        if (targets.length) {
          this.noteAcc = 0;
          targets.forEach((t, i) => this.fireNote(px, cy, t, n.speed, n.damage * mult, n.charm, n.charmTime, i));
        }
      }
    }
  }

  /** Decide para onde cada inimigo anda, conforme o tipo e o estado (encantado, confuso). */
  private steer(e: Enemy, tx: number, ty: number, d: number, charmed: boolean, mult: number) {
    let speed = e.kind.speed * this.enemySpeed;
    let lift = 0;
    if (charmed) {
      let t = e.charmTarget;
      if (!t || !t.active || this.clock < t.charmedUntil) {
        t = this.nearestEnemy(e.x, e.y, 700, e);
        e.charmTarget = t;
      }
      if (t) {
        const ddx = t.x - e.x, ddy = t.y - e.y, dd = Math.hypot(ddx, ddy) || 1;
        tx = ddx / dd; ty = ddy / dd;
        speed *= 1.3;
        if (dd < e.kind.radius + t.kind.radius + 10 && this.clock - e.lastCharmHit > 400) {
          e.lastCharmHit = this.clock;
          this.hitEnemy(t, (e.kind.damage * 2 + 6) * mult);
        }
      } else {
        speed = 0;
      }
    } else if (this.clock < e.confusedUntil) {
      tx = -tx; ty = -ty;
      speed *= 0.7;
    } else {
      switch (e.kind.move) {
        case 'zigzag': {
          const s = Math.sin(this.clock * 0.006 + e.seed * 3) * 1.1;
          const nx = tx - ty * s, ny = ty + tx * s, l = Math.hypot(nx, ny) || 1;
          tx = nx / l; ty = ny / l;
          break;
        }
        case 'hop': {
          const ph = (this.clock * 0.001 + e.seed) % 1.1;
          if (ph > 0.45) speed = 0;
          else { lift = Math.sin((ph / 0.45) * Math.PI); speed *= 0.4 + lift; }
          break;
        }
        case 'ranged': {
          if (d < 230) { tx = -tx; ty = -ty; } else if (d < 330) {
            const s = e.seed > 5 ? 1 : -1;
            const nx = -ty * s, ny = tx * s;
            tx = nx; ty = ny; speed *= 0.6;
          }
          if (d < 560 && this.clock > e.nextShot) {
            e.nextShot = this.clock + 2000 + Math.random() * 1200;
            this.enemyShoot(e);
          }
          break;
        }
        case 'charge': {
          if (this.clock < e.windUntil) speed = 0;
          else if (this.clock < e.dashUntil) { tx = e.dashX; ty = e.dashY; speed *= 3.4; }
          else if (d < 480 && this.clock > e.nextDash) {
            e.windUntil = this.clock + 650;
            e.dashUntil = e.windUntil + 650;
            e.dashX = tx; e.dashY = ty;
            e.nextDash = e.dashUntil + 2600;
            speed = 0;
          }
          break;
        }
        default:
          break;
      }
    }
    e.setVelocity(tx * speed, ty * speed);
    if (speed > 0) e.setFlipX(tx < 0);
    if (e.kind.move === 'hop' && !charmed) {
      e.setScale(1 - lift * 0.08, 1 + lift * 0.16).setAngle(0);
    } else {
      const wob = Math.sin(this.clock * (e.kind.move === 'zigzag' ? 0.03 : 0.014) + e.seed);
      e.setScale(1 - wob * 0.05, 1 + wob * 0.06).setAngle(wob * 5);
    }
    e.setDepth(e.y);
  }

  private applyTint(e: Enemy, charmed: boolean) {
    const state = this.clock < e.flashUntil ? 'flash'
      : charmed ? 'charm'
        : this.clock < e.confusedUntil ? 'confused'
          : this.clock < e.windUntil ? 'wind' : '';
    if (state === e.tintState) return;
    e.tintState = state;
    if (state === 'flash') e.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else if (state === 'charm') e.setTint(0xff9ad8).setTintMode(Phaser.TintModes.MULTIPLY);
    else if (state === 'confused') e.setTint(0xa8ff9a).setTintMode(Phaser.TintModes.MULTIPLY);
    else if (state === 'wind') e.setTint(0xff5050).setTintMode(Phaser.TintModes.MULTIPLY);
    else e.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
  }

  private ring(x: number, y: number, radius: number, color: number) {
    const r = this.add.circle(x, y, radius, color, 0.12).setStrokeStyle(6, color, 0.9)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(Z.vignette - 5).setScale(0.15);
    this.tweens.add({ targets: r, scale: 1, alpha: 0, duration: 420, ease: 'cubic.out', onComplete: () => r.destroy() });
  }

  private explodeTraps(list: Trap[]) {
    const tp = trap(Math.max(1, this.stats.weapons.trap));
    const dmg = tp.damage * this.stats.damageMult;
    sound.trap();
    for (const t of list) {
      const x = t.img.x, y = t.img.y;
      this.ring(x, y - 10, tp.radius, 0x9dff6a);
      this.dustFx.emitParticleAt(x, y, 6);
      for (const obj of this.enemies.getChildren()) {
        const e = obj as Enemy;
        if (!e.active || (e.x - x) ** 2 + (e.y - y) ** 2 > (tp.radius + e.kind.radius) ** 2) continue;
        e.confusedUntil = this.clock + (e.kind.boss || e.kind.elite ? tp.confuse / 3 : tp.confuse);
        this.hitEnemy(e, dmg);
      }
      t.born = -1e9; // some no próximo quadro
    }
  }

  private nearestEnemy(x: number, y: number, maxDist: number, exclude?: Enemy): Enemy | null {
    let best: Enemy | null = null;
    let bestD = maxDist * maxDist;
    for (const obj of this.enemies.getChildren()) {
      const e = obj as Enemy;
      if (!e.active || e === exclude || this.clock < e.charmedUntil) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  private nearestEnemies(x: number, y: number, maxDist: number, n: number): Enemy[] {
    const list: { e: Enemy; d: number }[] = [];
    const max2 = maxDist * maxDist;
    for (const obj of this.enemies.getChildren()) {
      const e = obj as Enemy;
      if (!e.active || this.clock < e.charmedUntil) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < max2) list.push({ e, d });
    }
    list.sort((a, b) => a.d - b.d);
    return list.slice(0, n).map((o) => o.e);
  }

  private fireLeaf(x: number, y: number, angle: number, speed: number, dmg: number, pierce: number) {
    const s = this.leaves.get(x, y, this.hero.projTex) as Spr | null;
    if (!s) return;
    s.enableBody(true, x, y, true, true);
    s.setDepth(Z.vignette - 6).setRotation(angle);
    s.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    s.setData({ dmg, pierce, life: 1400, hits: new Set<Enemy>() });
  }

  private onLeafHit(s: Spr, e: Enemy) {
    if (!s.active || !e.active || this.clock < e.charmedUntil) return;
    const hits = s.getData('hits') as Set<Enemy>;
    if (hits.has(e)) return;
    hits.add(e);
    this.hitEnemy(e, s.getData('dmg'));
    const left = (s.getData('pierce') as number) - 1;
    s.setData('pierce', left);
    if (left <= 0) s.disableBody(true, true);
  }

  private fireNote(x: number, y: number, target: Enemy, speed: number, dmg: number, charm: number, charmTime: number, i: number) {
    const s = this.notes.get(x, y, 'note') as Spr | null;
    if (!s) return;
    s.enableBody(true, x, y, true, true);
    s.setDepth(Z.vignette - 6).setBlendMode(Phaser.BlendModes.ADD).setScale(0.9);
    const a = Math.atan2(target.y - y, target.x - x) + (i % 2 ? 0.6 : -0.6);
    s.setVelocity(Math.cos(a) * speed, Math.sin(a) * speed);
    s.setData({ target, dmg, charm, charmTime, life: 3000, speed });
  }

  private onNoteHit(s: Spr, e: Enemy) {
    if (!s.active || !e.active || this.clock < e.charmedUntil) return;
    s.disableBody(true, true);
    this.hitEnemy(e, s.getData('dmg'));
    if (e.active && !e.kind.boss && !e.kind.elite && Math.random() < (s.getData('charm') as number)) {
      e.charmedUntil = this.clock + (s.getData('charmTime') as number);
      e.charmTarget = null;
      sound.charm();
      this.hitFx.emitParticleAt(e.x, e.y - e.kind.radius, 6);
    }
  }

  private enemyShoot(e: Enemy) {
    const x = e.x, y = e.y - e.kind.radius;
    const s = this.spits.get(x, y, 'spit') as Img | null;
    if (!s) return;
    const tx = this.player.x, ty = this.player.y - this.hero.bodyY * 0.6;
    const a = Math.atan2(ty - y, tx - x);
    s.setActive(true).setVisible(true).setPosition(x, y).setDepth(Z.vignette - 6).setBlendMode(Phaser.BlendModes.ADD);
    s.setData({ vx: Math.cos(a) * 230, vy: Math.sin(a) * 230, life: 3500 });
    sound.enemyShot();
  }

  private updateProjectiles(dt: number) {
    const dtMs = dt * 1000;
    for (const obj of this.leaves.getChildren()) {
      const s = obj as Spr;
      if (!s.active) continue;
      s.rotation += dtMs * 0.004;
      const life = (s.getData('life') as number) - dtMs;
      s.setData('life', life);
      if (life <= 0) s.disableBody(true, true);
    }

    // notas perseguem o alvo, fazendo curva
    for (const obj of this.notes.getChildren()) {
      const s = obj as Spr;
      if (!s.active) continue;
      const life = (s.getData('life') as number) - dtMs;
      s.setData('life', life);
      if (life <= 0) { s.disableBody(true, true); continue; }
      let t = s.getData('target') as Enemy | null;
      if (!t || !t.active || this.clock < t.charmedUntil) {
        t = this.nearestEnemy(s.x, s.y, 500);
        s.setData('target', t);
      }
      const body = s.body as Phaser.Physics.Arcade.Body;
      const cur = Math.atan2(body.velocity.y, body.velocity.x);
      let want = cur;
      if (t) want = Math.atan2(t.y - t.kind.radius - s.y, t.x - s.x);
      let diff = Phaser.Math.Angle.Wrap(want - cur);
      diff = Phaser.Math.Clamp(diff, -6 * dt, 6 * dt);
      const sp = s.getData('speed') as number;
      s.setVelocity(Math.cos(cur + diff) * sp, Math.sin(cur + diff) * sp);
      s.setAngle(Math.sin(this.clock * 0.02 + s.x) * 15);
    }

    // cuspes dos vagalumes
    const hx = this.player.x, hy = this.player.y - this.hero.bodyY * 0.6;
    for (const obj of this.spits.getChildren()) {
      const s = obj as Img;
      if (!s.active) continue;
      s.x += (s.getData('vx') as number) * dt;
      s.y += (s.getData('vy') as number) * dt;
      s.setScale(1 + Math.sin(this.clock * 0.03) * 0.15);
      const life = (s.getData('life') as number) - dtMs;
      s.setData('life', life);
      if ((s.x - hx) ** 2 + (s.y - hy) ** 2 < 24 * 24) {
        this.damagePlayer(10 * this.dangerMult());
        s.setActive(false).setVisible(false);
      } else if (life <= 0) {
        s.setActive(false).setVisible(false);
      }
    }
  }

  // ---------------------------------------------------------------- coletáveis

  private dropGem(x: number, y: number, xp: number) {
    const key = xp >= 5 ? 'gem5' : xp >= 3 ? 'gem3' : 'gem1';
    const g = this.gems.get(x, y, key) as Img | null;
    if (!g) { this.gainXp(xp); return; }
    g.setTexture(key).setActive(true).setVisible(true).setPosition(x, y).setDepth(2).setScale(xp >= 20 ? 1.6 : 0.85);
    g.setData({ xp, pulled: false });
  }

  private dropHeart(x: number, y: number) {
    const hrt = this.hearts.get(x, y, 'heart') as Img | null;
    if (!hrt) return;
    hrt.setActive(true).setVisible(true).setPosition(x, y).setDepth(2);
    hrt.setData({ pulled: false });
  }

  private dropCoin(x: number, y: number) {
    const c = this.coins.get(x, y, 'coin') as Img | null;
    if (!c) { this.gold++; return; }
    c.setActive(true).setVisible(true).setPosition(x, y).setDepth(2);
    c.setData({ pulled: false });
  }

  private updatePickups(dt: number) {
    const px = this.player.x, py = this.player.y - this.hero.bodyY / 2;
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
    step(this.hearts.getChildren(), () => {
      sound.collect();
      this.hp = Math.min(this.stats.maxHp, this.hp + 25);
      this.hitFx.emitParticleAt(this.player.x, this.player.y - this.hero.bodyY, 10);
    });
  }

  /** XP para passar do nível atual: começa em 40 e cada nível pede 50% a mais (~1 poder por minuto). */
  private xpFor(level: number) {
    return Math.round(40 * Math.pow(1.5, level - 1));
  }

  private gainXp(n: number) {
    this.xp += n;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.xpNext = this.xpFor(this.level);
      this.pendingLevels++;
    }
    this.tryLevelUp();
  }

  /** Abre a escolha de poder respeitando o intervalo mínimo (sem parar o jogo toda hora). */
  private tryLevelUp() {
    if (this.pendingLevels <= 0 || this.paused || this.over) return;
    if (this.lastChoiceAt >= 0 && this.clock - this.lastChoiceAt < CHOICE_GAP_MS) return;
    this.openLevelUp();
  }

  // ---------------------------------------------------------------- escolha de upgrade

  private openLevelUp() {
    this.levelUpOpen = true;
    this.paused = true;
    this.physics.pause();
    this.player.setVelocity(0, 0);

    sound.levelUp();
    const choices = rollUpgrades(this.stats, this.hero.kit, 3, () => this.rng.frac());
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
      // um poder por vez; se sobrou nível guardado, ele espera o próximo intervalo
      this.pendingLevels--;
      this.lastChoiceAt = this.clock;
      this.levelUpOpen = false;
      this.paused = false;
      this.physics.resume();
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
        .on('pointerover', () => { card.setStrokeStyle(4, COLORS.gold).setFillStyle(COLORS.panelHi); sound.hover(); })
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
    if (this.pauseUi) this.closePause();
    this.over = true;
    this.physics.pause();
    const total = this.bankGold(win);
    sound.music.stop();
    if (win) sound.victory(); else sound.defeat();
    if (online()) {
      // conta: o servidor confere a partida e devolve ouro, XP, recorde e lendas novas
      this.runPanel(win ? 'win' : 'lose', 'Salvando partida...');
      void this.banked?.then((res) => this.showBanked(res));
    } else if (this.challenge) {
      const score = challengeScore(this.runResult());
      const best = recordChallenge(score);
      this.runPanel(win ? 'win' : 'lose', `🏅 ${score.toLocaleString('pt-BR')} pontos${best ? '  ·  Novo recorde do dia!' : ''}`);
    } else {
      const unlocked = win ? recordWin() : [];
      const extra = unlocked.length ? `   ·   Nova lenda: ${unlocked.map((id) => heroById(id).name).join(', ')}!` : '';
      this.runPanel(win ? 'win' : 'lose', `Moedas: ${total}  ·  +${this.passXp} XP do passe${extra}`);
    }
    this.input.keyboard?.once('keydown-R', () => this.restartRun());
  }

  /** Mostra no painel o que o servidor creditou. */
  private showBanked(res: ServerEconomy | null) {
    const line = this.goldLine;
    if (!line || !line.active) return;
    if (!res?.run) {
      line.setText(hasPendingRun() ? 'Sem conexão: a partida ficou guardada e é salva quando a internet voltar.' : 'O servidor não aceitou esta partida.').setColor('#ff9ab0');
      return;
    }
    const r = res.run;
    if (this.challenge) {
      line.setText(`🏅 ${r.score.toLocaleString('pt-BR')} pontos${r.best ? '  ·  Novo recorde do dia!' : ''}`);
    } else {
      const extra = r.unlocked.length ? `   ·   Nova lenda: ${r.unlocked.map((id) => heroById(id).name).join(', ')}!` : '';
      line.setText(`Moedas: ${res.gold}  ·  +${r.passXp} XP do passe${extra}`);
    }
  }

  private runResult(): RunResult {
    return { kills: this.kills, gold: this.gold, seconds: this.elapsed, level: this.level, elites: this.eliteKills };
  }

  /** Guarda o ouro e o progresso das missões uma única vez (morte, vitória ou saída pela pausa). */
  private bankGold(win = false) {
    if (this.goldBanked) return getSave().gold;
    this.goldBanked = true;
    this.gold += Math.floor(this.elapsed / 4); // pagamento pelo tempo sobrevivido: 1 moeda a cada 4 s
    const r = this.runResult();
    this.passXp = runPassXp(r);
    if (online()) {
      // conta: quem credita é o servidor (confere tempo, abates e ouro possíveis)
      this.banked = this.runTicket.then((id) => (id ? finishRun(id, r, win) : null));
      GameScene.lastBank = this.banked.catch(() => null);
      return getSave().gold;
    }
    // convidado: tudo local
    recordRun(r);
    recordStats({ kills: r.kills, seconds: r.seconds, score: challengeScore(r), win: win && !this.challenge });
    addPassXp(this.passXp);
    return addGold(this.gold);
  }

  private togglePause() {
    if (this.over || this.levelUpOpen) return;
    if (this.pauseUi) { this.closePause(); return; }
    this.paused = true;
    this.physics.pause();
    this.player.setVelocity(0, 0);
    sound.select();
    this.pauseUi = this.runPanel('pause', `Ouro nesta partida: +${this.gold} (guardado se você sair)`);
  }

  private closePause() {
    this.pauseUi?.forEach((o) => o.destroy());
    this.pauseUi = null;
    this.paused = false;
    this.physics.resume();
  }

  /** Painel de pausa / fim de partida: mesmo layout, botões conforme o caso. */
  private runPanel(kind: 'pause' | 'win' | 'lose', goldLine: string): Phaser.GameObjects.GameObject[] {
    const { width: W, height: H } = this.scale;
    const D = Z.overlay;
    const ui: Phaser.GameObjects.GameObject[] = [];
    const fixed = <T extends Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T, d = 1) => {
      ui.push(o);
      return o.setScrollFactor(0).setDepth(D + d);
    };
    const stroke = kind === 'win' ? COLORS.gold : kind === 'lose' ? COLORS.red : COLORS.stroke;
    const title = kind === 'win' ? (this.challenge ? 'Desafio concluído!' : 'A Mata está salva!') : kind === 'lose' ? `${this.hero.name} caiu...` : 'Pausado';
    const titleColor = kind === 'win' ? COLORS.goldText : kind === 'lose' ? '#ff7a8a' : COLORS.text;

    fixed(this.add.rectangle(0, 0, W, H, 0x04100b, 0.75).setOrigin(0), 0);
    fixed(panel(this, W / 2, H / 2, 660, 440, { radius: 28, stroke }));
    fixed(label(this, W / 2, H / 2 - 170, title, 50, titleColor, '700').setOrigin(0.5), 2);

    const stat = (x: number, icon: string, value: string, name: string) => {
      fixed(label(this, x, H / 2 - 92, icon, 30).setOrigin(0.5), 2);
      fixed(label(this, x, H / 2 - 52, value, 30, COLORS.text, '700').setOrigin(0.5), 2);
      fixed(label(this, x, H / 2 - 22, name, 16, COLORS.sub, '400').setOrigin(0.5), 2);
    };
    stat(W / 2 - 210, '⏱️', this.fmtTime(this.elapsed), 'tempo');
    stat(W / 2 - 70, '⭐', String(this.level), 'nível');
    stat(W / 2 + 70, '💀', String(this.kills), 'abates');
    stat(W / 2 + 210, '🪙', `+${this.gold}`, 'ouro');
    const goldText = fixed(label(this, W / 2, H / 2 + 30, goldLine, 20, COLORS.goldText).setOrigin(0.5), 2);
    if (kind !== 'pause') this.goldLine = goldText;

    const opts = { fixed: true, depth: D + 3 };
    // sair da partida: guarda o ouro e, se for a hora, mostra o anúncio de intervalo
    let leaving = false;
    const go = async (action: () => void) => {
      if (leaving) return;
      leaving = true;
      this.bankGold();
      await maybeInterstitial(this);
      action();
    };
    const leave = (scene: string) => go(() => { sound.music.stop(); this.scene.start(scene); });
    const buttons: Button[] = [];
    if (kind === 'pause') {
      buttons.push(button(this, W / 2, H / 2 + 100, 300, 58, '▶  Continuar', () => this.closePause(), { ...opts, size: 24 }));
    } else {
      const canDouble = this.gold > 0 && !this.challenge;
      const side = canDouble || !!this.challenge;
      buttons.push(button(this, side ? W / 2 - 115 : W / 2, H / 2 + 100, 280, 58, '↻  Jogar de novo', () => go(() => this.restartRun()), { ...opts, size: 24 }));
      if (this.challenge) {
        const score = challengeScore(this.runResult());
        const share: Button = button(this, W / 2 + 165, H / 2 + 100, 250, 58, '📤 Compartilhar', async () => {
          const text = shareText(score, this.runResult(), this.hero.name);
          try { await navigator.clipboard.writeText(text); share.setText('✓ Copiado!'); } catch { share.setText('Não deu para copiar'); }
          sound.select();
        }, { ...opts, color: COLORS.blue, size: 20 });
        buttons.push(share);
      }
      if (canDouble) {
        const dbl: Button = button(this, W / 2 + 165, H / 2 + 100, 250, 58, `🎬 Dobrar ouro (+${this.gold})`, async () => {
          dbl.setEnabled(false);
          if (!(await showRewarded(this))) { dbl.setEnabled(true); return; }
          let total: number | null;
          if (online()) {
            await this.banked;
            const id = await this.runTicket;
            total = id ? await doubleRunGold(id) : null;
            if (total === null) { goldText.setText('Não deu para dobrar agora.'); dbl.setEnabled(true); return; }
          } else {
            total = addGold(this.gold);
          }
          sound.buy();
          goldText.setText(`Ouro dobrado! Guardado: ${total}`);
          dbl.setText('✓ Ouro dobrado');
        }, { ...opts, color: 0xb07a2a, size: 19 });
        buttons.push(dbl);
      }
    }
    const row = H / 2 + 172;
    if (kind === 'pause') {
      buttons.push(button(this, W / 2 - 235, row, 150, 50, '↻ Recomeçar', () => go(() => this.restartRun()), { ...opts, color: COLORS.blue, size: 18 }));
    }
    const x0 = kind === 'pause' ? W / 2 - 75 : W / 2 - 150;
    buttons.push(button(this, x0, row, 160, 50, '🌳 Árvore', () => leave('Tree'), { ...opts, color: 0xb07a2a, size: 18 }));
    buttons.push(button(this, x0 + 170, row, 160, 50, '🧙 Lendas', () => leave('Select'), { ...opts, color: COLORS.purple, size: 18 }));
    buttons.push(button(this, x0 + 310, row, 110, 50, 'Menu', () => leave('Menu'), { ...opts, color: COLORS.gray, size: 18 }));
    buttons.forEach((b) => ui.push(...b.objects));
    if (kind !== 'pause') {
      buttons.forEach((b) => b.setEnabled(false));
      this.time.delayedCall(600, () => buttons.forEach((b) => b.setEnabled(true)));
    }
    return ui;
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
    this.hudPower = fx(label(this, W / 2, 106, '', 17, COLORS.goldText, '700').setOrigin(0.5));
    this.mini = this.add.graphics().setScrollFactor(0).setDepth(Z.hud);

    // janela mudou de tamanho (ou celular girou): HUD acompanha as bordas
    const onResize = () => this.layoutHud();
    this.scale.on('resize', onResize);
    this.events.once('shutdown', () => this.scale.off('resize', onResize));
  }

  private layoutHud() {
    const { width: W, height: H } = this.scale;
    this.hudTime.setX(W / 2);
    this.hudKills.setX(W - 240);
    this.hudGold.setX(W - 90);
    this.hudBoss.setPosition(W / 2, H - 66);
    this.hudPower.setX(W / 2);
    this.vignette.setDisplaySize(W, H);
    this.pauseBtn.forEach((o) => o.setX(W - 46));
  }

  private drawHud() {
    const { width: W, height: H } = this.scale;
    const g = this.hud.clear();
    const dark = 0x0b1a14;

    g.fillStyle(dark, 0.85).fillRoundedRect(20, 14, W - 40, 16, 8);
    const xpw = (W - 44) * Math.min(1, this.xp / this.xpNext);
    if (xpw > 12) g.fillStyle(COLORS.blue, 1).fillRoundedRect(22, 16, xpw, 12, 6);

    g.fillStyle(dark, 0.85).fillRoundedRect(20, 42, 300, 44, 22);
    g.fillStyle(this.hero.color, 1).fillCircle(52, 64, 20);
    g.fillStyle(0x3a1018, 1).fillRoundedRect(82, 54, 228, 20, 10);
    const hpw = 228 * Math.max(0, this.hp / this.stats.maxHp);
    if (hpw > 20) g.fillStyle(COLORS.red, 1).fillRoundedRect(82, 54, hpw, 20, 10);
    this.hudLevel.setText(String(this.level));
    this.hudHp.setText(`${Math.ceil(this.hp)} / ${this.stats.maxHp}`);

    g.fillStyle(dark, 0.85).fillRoundedRect(W / 2 - 78, 42, 156, 44, 22);
    this.hudTime.setText(this.challenge ? `🏆 ${this.fmtTime(Math.max(0, CHALLENGE_TIME - this.elapsed))}` : this.elapsed < BOSS_TIME ? this.fmtTime(BOSS_TIME - this.elapsed) : 'CHEFE!');

    g.fillStyle(dark, 0.85).fillRoundedRect(W - 310, 42, 140, 44, 22).fillRoundedRect(W - 160, 42, 140, 44, 22);
    this.hudKills.setText(`💀 ${this.kills}`);
    this.hudGold.setText(`🪙 ${this.gold}`);

    if (this.boss && this.boss.active) {
      const frac = Math.max(0, this.boss.hp / this.boss.maxHp);
      g.fillStyle(dark, 0.9).fillRoundedRect(W / 2 - 310, H - 46, 620, 26, 13);
      g.fillStyle(this.boss.kind.boss ? COLORS.purple : 0xff8a3a, 1).fillRoundedRect(W / 2 - 306, H - 42, Math.max(18, 612 * frac), 18, 9);
      this.hudBoss.setText(this.boss.kind.name ?? '');
    } else {
      this.hudBoss.setText('');
    }

    // poder guardado: avisa quando a próxima escolha vai abrir
    if (this.pendingLevels > 0) {
      const wait = this.lastChoiceAt < 0 ? 0 : Math.ceil((CHOICE_GAP_MS - (this.clock - this.lastChoiceAt)) / 1000);
      const n = this.pendingLevels > 1 ? ` (${this.pendingLevels})` : '';
      this.hudPower.setText(wait > 0 ? `⭐ Novo poder em ${wait}s${n}` : '');
    } else {
      this.hudPower.setText('');
    }

    this.drawMinimap();
  }

  /** Minimapa fixo no canto inferior direito: o mapa inteiro, com a lenda andando nele. */
  private drawMinimap() {
    const { width: W, height: H } = this.scale;
    const S = IS_TOUCH ? 120 : 150, pad = 18;
    const x0 = W - S - pad, y0 = H - S - pad, k = S / WORLD;
    const g = this.mini.clear();
    g.fillStyle(0x0b1a14, 0.78).fillRoundedRect(x0 - 6, y0 - 6, S + 12, S + 12, 14);
    g.fillStyle(0x1f4a35, 0.9).fillRect(x0, y0, S, S);
    // faixa vermelha perto da borda (ali a lenda fica encurralada)
    const edge = 260 * k;
    g.lineStyle(edge, 0xff4d5e, 0.18).strokeRect(x0 + edge / 2, y0 + edge / 2, S - edge, S - edge);
    g.lineStyle(2, COLORS.stroke, 1).strokeRect(x0, y0, S, S);
    // área que a câmera mostra
    const v = this.cameras.main.worldView;
    g.lineStyle(1, 0xffffff, 0.35).strokeRect(x0 + v.x * k, y0 + v.y * k, v.width * k, v.height * k);
    // chefe / elite
    if (this.boss && this.boss.active) {
      g.fillStyle(this.boss.kind.boss ? COLORS.purple : 0xff8a3a, 1).fillCircle(x0 + this.boss.x * k, y0 + this.boss.y * k, 4);
    }
    // a lenda
    const px = x0 + this.player.x * k, py = y0 + this.player.y * k;
    g.fillStyle(0xffffff, 1).fillCircle(px, py, 5);
    g.fillStyle(this.hero.color, 1).fillCircle(px, py, 3.5);
  }

  private fmtTime(s: number) {
    const m = Math.floor(s / 60), r = Math.floor(s % 60);
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }
}
