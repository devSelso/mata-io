import * as Phaser from 'phaser';
import { glowDot, lin, limb, OUT, rad, shape, tex, TAU, type Ctx } from './art';

/** Skins: os mesmos desenhos do Saci e do Curupira com paletas e detalhes próprios. */

interface SaciPal {
  skin: [string, string];
  limb: string;
  cap: [string, string];
  pompom: string;
  shorts: [string, string];
  glow?: string;
  extra?: (c: Ctx) => void;
}

export function drawSaci(c: Ctx, p: SaciPal) {
  if (p.glow) {
    c.fillStyle = rad(c, 36, 46, 40, p.glow, 'rgba(0,0,0,0)');
    c.beginPath(); c.arc(36, 46, 40, 0, TAU); c.fill();
  }
  limb(c, [34, 64, 35, 76, 36, 84], p.limb, 8);
  shape(c, () => c.ellipse(41, 86, 9, 4.5, 0, 0, TAU), lin(c, 0, 82, 0, 90, p.skin[0], p.skin[1]));
  limb(c, [28, 50, 21, 58, 19, 63], p.limb, 6);
  shape(c, () => c.roundRect(23, 54, 24, 14, 6), lin(c, 0, 54, 0, 68, p.shorts[0], p.shorts[1]));
  shape(c, () => c.ellipse(35, 48, 12.5, 10, 0, 0, TAU), rad(c, 31, 43, 15, p.skin[0], p.skin[1]));
  limb(c, [41, 49, 49, 52, 52, 45], p.limb, 6);
  shape(c, () => c.arc(37, 31, 16, 0, TAU), rad(c, 32, 25, 20, p.skin[0], p.skin[1]));
  c.fillStyle = 'rgba(255,120,110,0.3)';
  c.beginPath(); c.ellipse(46, 37, 4, 2.6, 0, 0, TAU); c.fill();
  shape(c, () => {
    c.moveTo(20, 27);
    c.quadraticCurveTo(22, 5, 42, 6);
    c.quadraticCurveTo(60, 7, 64, 22);
    c.quadraticCurveTo(58, 17, 52, 21);
    c.quadraticCurveTo(38, 17, 20, 27);
  }, lin(c, 20, 6, 50, 28, p.cap[0], p.cap[1]));
  c.strokeStyle = 'rgba(255,255,255,0.45)';
  c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(27, 15); c.quadraticCurveTo(33, 9, 42, 9); c.stroke();
  shape(c, () => c.arc(64, 23, 3.5, 0, TAU), p.pompom, 2);
  shape(c, () => c.ellipse(40, 31, 5, 6, 0, 0, TAU), '#ffffff', 2);
  shape(c, () => c.ellipse(50, 30, 4, 5.5, 0, 0, TAU), '#ffffff', 2);
  c.fillStyle = OUT;
  c.beginPath(); c.arc(42, 32, 2.4, 0, TAU); c.arc(51.5, 31, 2.2, 0, TAU); c.fill();
  c.fillStyle = '#fff';
  c.beginPath(); c.arc(42.8, 31, 0.9, 0, TAU); c.arc(52.2, 30, 0.8, 0, TAU); c.fill();
  shape(c, () => { c.moveTo(39, 39); c.quadraticCurveTo(46, 45, 52, 38); c.quadraticCurveTo(46, 41, 39, 39); }, '#ffffff', 2);
  limb(c, [50, 40, 58, 41], '#3b2a1e', 2.5);
  shape(c, () => c.roundRect(56, 33, 7, 9, 2), lin(c, 56, 0, 63, 0, '#8a5a35', '#4a2c18'), 2);
  p.extra?.(c);
}

interface CuruPal {
  skin: [string, string];
  limb: string;
  hair: [string, string];
  hairGlow: string;
  leaves: [string, string];
  eye: string;
  extra?: (c: Ctx) => void;
}

export function drawCurupira(c: Ctx, p: CuruPal) {
  c.fillStyle = rad(c, 38, 20, 34, p.hairGlow, 'rgba(0,0,0,0)');
  c.beginPath(); c.arc(38, 20, 34, 0, TAU); c.fill();
  limb(c, [32, 64, 30, 82], p.limb, 7);
  limb(c, [41, 64, 43, 82], p.limb, 7);
  shape(c, () => c.ellipse(25, 86, 8, 4, 0, 0, TAU), p.skin[1], 2.5);
  shape(c, () => c.ellipse(38, 86, 8, 4, 0, 0, TAU), p.skin[1], 2.5);
  limb(c, [30, 50, 22, 60], p.limb, 6);
  shape(c, () => c.ellipse(36, 52, 12, 11, 0, 0, TAU), rad(c, 32, 46, 16, p.skin[0], p.skin[1]));
  for (const [x, a] of [[25, -0.4], [31, -0.15], [37, 0.1], [43, 0.35], [48, 0.6]] as const) {
    shape(c, () => c.ellipse(x, 65, 5, 9, a, 0, TAU), lin(c, 0, 56, 0, 74, p.leaves[0], p.leaves[1]), 2);
  }
  limb(c, [44, 50, 52, 56, 56, 50], p.limb, 6);
  shape(c, () => c.arc(39, 33, 15, 0, TAU), rad(c, 34, 27, 19, p.skin[0], p.skin[1]));
  shape(c, () => { c.moveTo(27, 32); c.lineTo(19, 27); c.lineTo(27, 38); }, p.limb, 2.5);
  shape(c, () => {
    c.moveTo(24, 30);
    c.lineTo(20, 14); c.lineTo(28, 20); c.lineTo(28, 3); c.lineTo(36, 16);
    c.lineTo(41, 0); c.lineTo(45, 15); c.lineTo(54, 5); c.lineTo(52, 20); c.lineTo(60, 17); c.lineTo(54, 28);
    c.quadraticCurveTo(40, 20, 24, 30);
  }, lin(c, 0, 0, 0, 30, p.hair[0], p.hair[1]), 2.5);
  shape(c, () => c.ellipse(42, 33, 4.5, 5, 0, 0, TAU), '#fff', 2);
  shape(c, () => c.ellipse(51, 32, 3.8, 4.6, 0, 0, TAU), '#fff', 2);
  c.fillStyle = p.eye;
  c.beginPath(); c.arc(43.5, 34, 2.4, 0, TAU); c.arc(52, 33, 2.1, 0, TAU); c.fill();
  c.fillStyle = OUT;
  c.beginPath(); c.arc(43.8, 34, 1.1, 0, TAU); c.arc(52.2, 33, 1, 0, TAU); c.fill();
  shape(c, () => { c.moveTo(41, 41); c.quadraticCurveTo(47, 45, 52, 40); }, 'rgba(0,0,0,0)', 2);
  p.extra?.(c);
}

export function buildSkinArt(scene: Phaser.Scene) {
  // ---- Saci Junino: gorro de festa, bermuda xadrez, lenço
  tex(scene, 'skin_saci_junino', 72, 92, (c) => drawSaci(c, {
    skin: ['#a86d42', '#5e361d'], limb: '#6b3f22', cap: ['#ff7a3a', '#d62828'], pompom: '#ffd23f',
    shorts: ['#ffffff', '#e8e0d0'],
    extra: (cc) => {
      // xadrez da bermuda
      cc.fillStyle = 'rgba(220,40,60,0.75)';
      for (let x = 24; x < 46; x += 6) cc.fillRect(x, 55, 3, 12);
      for (let y = 56; y < 67; y += 5) cc.fillRect(24, y, 22, 2.4);
      // faixa amarela no gorro
      cc.strokeStyle = '#ffd23f'; cc.lineWidth = 3;
      cc.beginPath(); cc.moveTo(22, 24); cc.quadraticCurveTo(37, 15, 52, 19); cc.stroke();
      // lenço no pescoço
      shape(cc, () => { cc.moveTo(28, 44); cc.lineTo(46, 44); cc.lineTo(37, 54); cc.closePath(); }, lin(cc, 0, 44, 0, 54, '#4be06a', '#1d8a3a'), 2);
    },
  }));

  // ---- Saci da Noite: pele azul-noite, gorro estrelado
  tex(scene, 'skin_saci_noturno', 72, 92, (c) => drawSaci(c, {
    skin: ['#5b5ab8', '#232057'], limb: '#2f2c6e', cap: ['#2b3a8a', '#0d1440'], pompom: '#d4ff4a',
    shorts: ['#3a2a8a', '#1a1050'], glow: 'rgba(110,125,255,0.35)',
    extra: (cc) => {
      for (const [x, y, r] of [[30, 16, 1.6], [38, 11, 1.2], [46, 13, 1.8], [54, 16, 1.2], [33, 22, 1], [58, 20, 1]]) {
        glowDot(cc, x, y, r, '#fff6b0');
      }
      glowDot(cc, 64, 23, 2.5, '#d4ff4a');
    },
  }));

  // ---- Saci Dourado: tudo em ouro, brilho forte
  tex(scene, 'skin_saci_dourado', 72, 92, (c) => drawSaci(c, {
    skin: ['#c98a4a', '#6e3f1a'], limb: '#7a4a1b', cap: ['#fff2a8', '#d4a017'], pompom: '#ffffff',
    shorts: ['#ffe066', '#c48a00'], glow: 'rgba(255,210,63,0.45)',
    extra: (cc) => {
      cc.strokeStyle = 'rgba(255,255,255,0.8)'; cc.lineWidth = 1.5;
      for (const [x, y] of [[18, 40], [58, 52], [14, 70]]) {
        cc.beginPath(); cc.moveTo(x - 4, y); cc.lineTo(x + 4, y); cc.moveTo(x, y - 4); cc.lineTo(x, y + 4); cc.stroke();
      }
      glowDot(cc, 60, 37, 2.6, '#ffffff');
    },
  }));

  // ---- Curupira do Outono
  tex(scene, 'skin_curupira_outono', 76, 96, (c) => drawCurupira(c, {
    skin: ['#e0a675', '#8a5533'], limb: '#b97a4a', hair: ['#ffe066', '#ff3b1f'], hairGlow: 'rgba(255,140,40,0.35)',
    leaves: ['#ffb347', '#b5400f'], eye: '#c46a1a',
    extra: (cc) => {
      // ombreira de folhas
      shape(cc, () => cc.ellipse(29, 46, 7, 4, -0.6, 0, TAU), lin(cc, 0, 42, 0, 50, '#ffd23f', '#d9480f'), 2);
      shape(cc, () => cc.ellipse(45, 46, 7, 4, 0.6, 0, TAU), lin(cc, 0, 42, 0, 50, '#ff9a3a', '#b5400f'), 2);
    },
  }));

  // ---- Curupira Chama Azul
  tex(scene, 'skin_curupira_azul', 76, 96, (c) => drawCurupira(c, {
    skin: ['#e0a675', '#8a5533'], limb: '#b97a4a', hair: ['#e6fbff', '#1e6bff'], hairGlow: 'rgba(80,170,255,0.5)',
    leaves: ['#5fd1ff', '#1a5aa8'], eye: '#1e9bff',
  }));

  // ---- Curupira Sombrio
  tex(scene, 'skin_curupira_sombrio', 76, 96, (c) => drawCurupira(c, {
    skin: ['#8a7a9a', '#3a2f48'], limb: '#5a4c6a', hair: ['#f0c8ff', '#7b2cbf'], hairGlow: 'rgba(180,77,255,0.5)',
    leaves: ['#4a3a5a', '#1c1428'], eye: '#d94dff',
    extra: (cc) => { glowDot(cc, 43.5, 34, 2, '#ff6bff'); glowDot(cc, 52, 33, 1.8, '#ff6bff'); },
  }));

  // ---- partículas de efeito
  tex(scene, 'confetti', 10, 6, (c) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 10, 6); });
  tex(scene, 'aura', 128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 20, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(64, 64, 62, 0, TAU); c.fill();
  });
}
