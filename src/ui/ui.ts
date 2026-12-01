import * as Phaser from 'phaser';
import { sound } from '../audio/sound';
import { cloudBadge } from './cloud';

export const FONT = 'Fredoka, system-ui, sans-serif';

/** Celular/tablet (tela de toque). `?touch` na URL força o modo toque para testar no PC. */
export const IS_TOUCH = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');

export const COLORS = {
  panel: 0x13261f,
  panelHi: 0x1c3a2f,
  stroke: 0x3f7d62,
  gold: 0xffc93c,
  green: 0x3fbf6a,
  red: 0xff4d5e,
  blue: 0x38c9f2,
  purple: 0x9d4edd,
  gray: 0x3a4a44,
  text: '#f6f2e6',
  sub: '#a9c4b5',
  goldText: '#ffd45c',
};

export const Z = { vignette: 9000, hud: 10000, overlay: 20000 };

export function lighten(color: number, amt: number) {
  const r = Math.min(255, ((color >> 16) & 255) + amt);
  const g = Math.min(255, ((color >> 8) & 255) + amt);
  const b = Math.min(255, (color & 255) + amt);
  return (r << 16) | (g << 8) | b;
}

export function darken(color: number, amt: number) {
  const r = Math.max(0, ((color >> 16) & 255) - amt);
  const g = Math.max(0, ((color >> 8) & 255) - amt);
  const b = Math.max(0, (color & 255) - amt);
  return (r << 16) | (g << 8) | b;
}

export function label(
  scene: Phaser.Scene, x: number, y: number, s: string, size: number,
  color: string = COLORS.text, weight: '400' | '500' | '600' | '700' = '600',
) {
  // no celular a tela inteira encolhe: textos pequenos crescem para continuar legíveis
  const sz = IS_TOUCH && size < 18 ? Math.round(size * 1.15 + 1) : size;
  return scene.add
    .text(x, y, s, { fontFamily: FONT, fontSize: `${sz}px`, fontStyle: weight, color, resolution: TEXT_RES })
    .setShadow(0, 2, 'rgba(0,0,0,0.55)', 6, false, true);
}

export interface PanelOpts { color?: number; stroke?: number; radius?: number; alpha?: number }

/** Painel arredondado (retângulo com cantos arredondados e borda). */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, o: PanelOpts = {}) {
  return scene.add
    .rectangle(x, y, w, h, o.color ?? COLORS.panel, o.alpha ?? 0.94)
    .setRounded(o.radius ?? 18)
    .setStrokeStyle(2, o.stroke ?? COLORS.stroke, 1);
}

export interface Button {
  objects: Phaser.GameObjects.GameObject[];
  setEnabled(on: boolean): void;
  setText(s: string): void;
  destroy(): void;
}

export interface ButtonOpts { color?: number; size?: number; fixed?: boolean; depth?: number }

/** Botão "pílula" com sombra 3D, hover e clique. */
export function button(
  scene: Phaser.Scene, x: number, y: number, w: number, h: number,
  text: string, onClick: () => void, o: ButtonOpts = {},
): Button {
  let color = o.color ?? COLORS.green;
  let enabled = true;
  const r = Math.min(h / 2, 18);
  const base = scene.add.rectangle(x, y + 4, w, h, darken(color, 70)).setRounded(r);
  const bg = scene.add.rectangle(x, y, w, h, color).setRounded(r);
  const txt = label(scene, x, y, text, o.size ?? 22, '#ffffff', '600').setOrigin(0.5);
  const objs = [base, bg, txt];
  if (o.fixed) objs.forEach((ob) => ob.setScrollFactor(0));
  if (o.depth !== undefined) objs.forEach((ob, i) => ob.setDepth(o.depth! + i * 0.01));

  bg.setInteractive({ useHandCursor: true })
    .on('pointerover', () => { if (enabled) { bg.setFillStyle(lighten(color, 25)); sound.hover(); } })
    .on('pointerout', () => { bg.setFillStyle(enabled ? color : COLORS.gray); bg.y = y; txt.y = y; })
    .on('pointerdown', () => { if (enabled) { bg.y = y + 3; txt.y = y + 3; } })
    .on('pointerup', () => {
      bg.y = y; txt.y = y;
      if (enabled) { sound.select(); onClick(); }
    });

  return {
    objects: objs,
    setEnabled(on: boolean) {
      enabled = on;
      bg.setFillStyle(on ? color : COLORS.gray);
      base.setFillStyle(darken(on ? color : COLORS.gray, 40));
      txt.setAlpha(on ? 1 : 0.55);
    },
    setText(s: string) { txt.setText(s); },
    destroy() { objs.forEach((ob) => ob.destroy()); },
  };
}

/** Aviso rápido no alto da tela (ex.: "Moedas insuficientes."). */
export function toast(scene: Phaser.Scene, msg: string, color: string = '#ff9ab0') {
  const t = label(scene, scene.scale.width / 2, 96, msg, 22, color, '700').setOrigin(0.5).setScrollFactor(0).setDepth(Z.overlay + 80);
  scene.tweens.add({ targets: t, y: 70, alpha: 0, delay: 1400, duration: 600, onComplete: () => t.destroy() });
}

/** Dois botões redondos: música e efeitos (ficam apagados quando desligados). */
export function soundToggles(scene: Phaser.Scene, x: number, y: number, o: { fixed?: boolean; depth?: number } = {}) {
  const make = (cx: number, icon: string, get: () => boolean, set: (on: boolean) => void) => {
    const bg = scene.add.circle(cx, y, 22, COLORS.panel, 0.94).setStrokeStyle(2, COLORS.stroke);
    const t = label(scene, cx, y, icon, 20).setOrigin(0.5);
    const slash = scene.add.rectangle(cx, y, 34, 4, COLORS.red).setRotation(-0.8);
    const refresh = () => { t.setAlpha(get() ? 1 : 0.45); slash.setVisible(!get()); };
    refresh();
    for (const ob of [bg, t, slash]) {
      if (o.fixed) ob.setScrollFactor(0);
      if (o.depth !== undefined) ob.setDepth(o.depth + (ob === bg ? 0 : 1));
    }
    bg.setInteractive({ useHandCursor: true })
      .on('pointerover', () => bg.setStrokeStyle(2, COLORS.gold))
      .on('pointerout', () => bg.setStrokeStyle(2, COLORS.stroke))
      .on('pointerup', () => { set(!get()); refresh(); sound.select(); });
    return refresh;
  };
  const r1 = make(x, '🎵', () => sound.musicOn, (on) => sound.setMusic(on));
  const r2 = make(x + 54, '🔊', () => sound.sfxOn, (on) => sound.setSfx(on));
  return () => { r1(); r2(); };
}

/** Música e efeitos sempre no mesmo lugar: canto inferior esquerdo da tela, em todas as telas. */
export function cornerSoundToggles(scene: Phaser.Scene, o: { depth?: number } = {}) {
  return soundToggles(scene, 46, scene.scale.height - 40, { depth: Z.hud + 2, ...o, fixed: true });
}

/**
 * Tamanho de referência das telas. O jogo preenche a janela inteira (escala EXPAND):
 * os menus são montados neste quadro 1280×720 e ficam centralizados; o fundo vai até a borda.
 */
export const BASE_W = 1280;
export const BASE_H = 720;

/** Centraliza o quadro 1280×720 dos menus na tela, qualquer que seja o formato da janela. */
export function centerMenu(scene: Phaser.Scene) {
  const apply = () => {
    const { width, height } = scene.scale;
    scene.cameras.main.setScroll(-(width - BASE_W) / 2, -(height - BASE_H) / 2);
  };
  apply();
  // janela mudou de tamanho (ou celular girou): remonta a tela no novo formato
  const onResize = () => scene.time.delayedCall(60, () => { if (scene.scene.isActive()) scene.scene.restart(); });
  scene.scale.on('resize', onResize);
  scene.events.once('shutdown', () => scene.scale.off('resize', onResize));
}

/** Fundo de cena: chão da mata + vinheta, cobrindo a janela inteira. */
export function forestBackdrop(scene: Phaser.Scene) {
  centerMenu(scene);
  const { width: W, height: H } = scene.scale;
  const x0 = -(W - BASE_W) / 2, y0 = -(H - BASE_H) / 2;
  scene.add.tileSprite(x0, y0, W, H, 'ground').setOrigin(0).setTilePosition(x0, y0);
  scene.add.image(0, 0, 'vignette').setOrigin(0).setScrollFactor(0).setDisplaySize(W, H).setDepth(Z.vignette);
  scene.add.rectangle(x0, y0, W, H, 0x06140f, 0.35).setOrigin(0);
  cloudBadge(scene);
}

/** Textos desenhados na densidade real da tela (ficam nítidos mesmo com o jogo esticado). */
export const TEXT_RES = Math.min(3, Math.max(1, Math.ceil((window.devicePixelRatio || 1) * 1.5)));

/** Campo de texto HTML por cima do jogo (teclado do celular funciona). */
export function textInput(
  scene: Phaser.Scene, x: number, y: number, w: number,
  o: { type?: 'text' | 'email' | 'password'; placeholder?: string; maxLength?: number; autocomplete?: string } = {},
) {
  const html = `<input type="${o.type ?? 'text'}" placeholder="${o.placeholder ?? ''}" maxlength="${o.maxLength ?? 64}"
    autocomplete="${o.autocomplete ?? 'off'}" autocapitalize="off" spellcheck="false"
    style="width:${w}px;height:50px;border-radius:16px;border:2px solid #3f7d62;background:#0b1a14;color:#f6f2e6;
    font:500 20px Fredoka,system-ui;padding:0 16px;outline:none;box-sizing:border-box" />`;
  const dom = scene.add.dom(x, y).createFromHTML(html);
  // o Phaser embrulha o HTML numa <div>: o campo de verdade é o <input> lá dentro
  const el = (dom.node as HTMLElement).querySelector('input') as HTMLInputElement;
  el.addEventListener('focus', () => { el.style.borderColor = '#ffc93c'; });
  el.addEventListener('blur', () => { el.style.borderColor = '#3f7d62'; });
  // teclas digitadas no campo não chegam ao jogo (WASD, ESC etc.)
  el.addEventListener('keydown', (e) => e.stopPropagation());
  return el;
}
