import * as Phaser from 'phaser';

export const FONT = 'Fredoka, system-ui, sans-serif';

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
  return scene.add
    .text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: weight, color })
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
    .on('pointerover', () => enabled && bg.setFillStyle(lighten(color, 25)))
    .on('pointerout', () => { bg.setFillStyle(enabled ? color : COLORS.gray); bg.y = y; txt.y = y; })
    .on('pointerdown', () => { if (enabled) { bg.y = y + 3; txt.y = y + 3; } })
    .on('pointerup', () => {
      bg.y = y; txt.y = y;
      if (enabled) onClick();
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

/** Fundo de cena: chão da mata + vinheta. */
export function forestBackdrop(scene: Phaser.Scene) {
  const { width: W, height: H } = scene.scale;
  scene.add.tileSprite(0, 0, W, H, 'ground').setOrigin(0);
  scene.add.image(0, 0, 'vignette').setOrigin(0).setDepth(Z.vignette);
  scene.add.rectangle(0, 0, W, H, 0x06140f, 0.35).setOrigin(0);
}
