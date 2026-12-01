import * as Phaser from 'phaser';
import { glowDot, lin, limb, OUT, rad, shape, tex, TAU, type Ctx } from './art';
import { drawCurupira, drawSaci } from './art3';

/** Iara e Boitatá com paleta, para as skins. */

interface IaraPal {
  glow: string;
  hair: [string, string];
  tail: [string, string];
  fin: [string, string];
  flower: string;
  eye: string;
  extra?: (c: Ctx) => void;
}

export function drawIara(c: Ctx, p: IaraPal) {
  c.fillStyle = rad(c, 42, 60, 40, p.glow, 'rgba(0,0,0,0)');
  c.beginPath(); c.arc(42, 60, 40, 0, TAU); c.fill();
  shape(c, () => {
    c.moveTo(30, 22); c.quadraticCurveTo(14, 40, 18, 70); c.quadraticCurveTo(26, 64, 30, 72);
    c.quadraticCurveTo(34, 52, 44, 40); c.closePath();
  }, lin(c, 0, 20, 0, 72, p.hair[0], p.hair[1]), 3);
  shape(c, () => {
    c.moveTo(32, 58); c.quadraticCurveTo(30, 78, 42, 86); c.quadraticCurveTo(50, 90, 58, 84);
    c.quadraticCurveTo(52, 82, 50, 76); c.quadraticCurveTo(54, 64, 52, 56); c.closePath();
  }, lin(c, 30, 56, 56, 90, p.tail[0], p.tail[1]), 3);
  c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1.4;
  for (const [x, y] of [[38, 64], [44, 66], [40, 72], [46, 74], [44, 80]]) { c.beginPath(); c.arc(x, y, 3, 0.2, Math.PI - 0.2); c.stroke(); }
  shape(c, () => { c.moveTo(56, 84); c.quadraticCurveTo(70, 76, 76, 84); c.quadraticCurveTo(68, 88, 74, 96); c.quadraticCurveTo(62, 94, 56, 84); },
    lin(c, 56, 76, 76, 96, p.fin[0], p.fin[1]), 3);
  shape(c, () => c.ellipse(42, 50, 10, 10, 0, 0, TAU), rad(c, 39, 45, 14, '#f0c09a', '#b07a55'));
  shape(c, () => { c.ellipse(38, 48, 4, 3.5, 0, 0, TAU); c.ellipse(46, 48, 4, 3.5, 0, 0, TAU); }, p.flower, 2);
  limb(c, [50, 48, 58, 44, 62, 38], '#e8b48c', 5);
  shape(c, () => c.arc(43, 30, 13, 0, TAU), rad(c, 39, 25, 17, '#f7cfa8', '#b07a55'));
  shape(c, () => { c.moveTo(30, 28); c.quadraticCurveTo(36, 12, 52, 18); c.quadraticCurveTo(46, 20, 44, 26); c.quadraticCurveTo(38, 22, 30, 28); },
    lin(c, 0, 14, 0, 28, p.hair[0], p.hair[1]), 2.5);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    c.fillStyle = p.flower;
    c.beginPath(); c.arc(32 + Math.cos(a) * 3, 20 + Math.sin(a) * 3, 2.4, 0, TAU); c.fill();
  }
  c.fillStyle = '#ffe066'; c.beginPath(); c.arc(32, 20, 1.6, 0, TAU); c.fill();
  shape(c, () => c.ellipse(45, 30, 3.6, 4.4, 0, 0, TAU), '#fff', 1.8);
  shape(c, () => c.ellipse(52, 29.5, 3, 4, 0, 0, TAU), '#fff', 1.8);
  c.fillStyle = p.eye;
  c.beginPath(); c.arc(46, 31, 2, 0, TAU); c.arc(52.6, 30.4, 1.8, 0, TAU); c.fill();
  c.strokeStyle = OUT; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(45, 37); c.quadraticCurveTo(49, 39.5, 52, 36.5); c.stroke();
  p.extra?.(c);
}

interface BoiPal {
  glow: string;
  crest: [string, string];
  head: [string, string];
  snout: [string, string];
  eye: string;
}

export function drawBoitata(c: Ctx, p: BoiPal) {
  c.fillStyle = rad(c, 30, 26, 30, p.glow, 'rgba(0,0,0,0)');
  c.beginPath(); c.arc(30, 26, 30, 0, TAU); c.fill();
  shape(c, () => {
    c.moveTo(10, 22); c.lineTo(14, 6); c.lineTo(20, 16); c.lineTo(26, 2); c.lineTo(31, 15); c.lineTo(38, 5); c.lineTo(40, 20); c.closePath();
  }, lin(c, 0, 0, 0, 22, p.crest[0], p.crest[1]), 2);
  shape(c, () => { c.ellipse(28, 30, 20, 14, 0, 0, TAU); }, rad(c, 24, 24, 24, p.head[0], p.head[1]));
  shape(c, () => c.roundRect(34, 26, 24, 14, 7), lin(c, 0, 26, 0, 40, p.snout[0], p.snout[1]));
  glowDot(c, 30, 24, 5.5, '#fffbe0');
  c.fillStyle = p.eye; c.beginPath(); c.ellipse(31, 24, 1.6, 4, 0, 0, TAU); c.fill();
  c.fillStyle = OUT; c.beginPath(); c.arc(55, 31, 1.3, 0, TAU); c.fill();
  c.strokeStyle = '#ff3b6b'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(58, 36); c.lineTo(63, 38); c.moveTo(60, 37); c.lineTo(63, 34); c.stroke();
}

export function buildSkinArt2(scene: Phaser.Scene) {
  // ---------------- skins simples (moeda): só trocam cores
  tex(scene, 'skin_saci_azul', 72, 92, (c) => drawSaci(c, {
    skin: ['#a86d42', '#5e361d'], limb: '#6b3f22', cap: ['#6ab8ff', '#1e5bc0'], pompom: '#ffffff', shorts: ['#ff4d5e', '#b3122a'],
  }));
  tex(scene, 'skin_saci_mateiro', 72, 92, (c) => drawSaci(c, {
    skin: ['#a86d42', '#5e361d'], limb: '#6b3f22', cap: ['#7ad35a', '#2e7d32'], pompom: '#ffe066', shorts: ['#5fae57', '#22502c'],
  }));
  tex(scene, 'skin_curupira_dourado', 76, 96, (c) => drawCurupira(c, {
    skin: ['#e0a675', '#8a5533'], limb: '#b97a4a', hair: ['#fffbd0', '#ffb000'], hairGlow: 'rgba(255,210,80,0.35)',
    leaves: ['#7ad35a', '#2e7d32'], eye: '#2e9e4a',
  }));
  tex(scene, 'skin_curupira_bananeira', 76, 96, (c) => drawCurupira(c, {
    skin: ['#e0a675', '#8a5533'], limb: '#b97a4a', hair: ['#ffe066', '#ff3b1f'], hairGlow: 'rgba(255,140,40,0.35)',
    leaves: ['#e6f06a', '#7a8a1a'], eye: '#2e9e4a',
  }));
  tex(scene, 'skin_iara_coral', 84, 100, (c) => drawIara(c, {
    glow: 'rgba(255,140,200,0.22)', hair: ['#3a2050', '#140a1e'], tail: ['#ff9ad8', '#9a2a7a'], fin: ['#ffd1ec', '#b8407f'],
    flower: '#ffd23f', eye: '#c2407f',
  }));
  tex(scene, 'skin_boitata_verde', 64, 52, (c) => drawBoitata(c, {
    glow: 'rgba(120,255,80,0.45)', crest: ['#eaffb0', '#3fbf2a'], head: ['#c8ff7a', '#2f9a3a'], snout: ['#a6f060', '#237a2c'], eye: '#0a5a14',
  }));

  // ---------------- exclusivas do Passe da Mata (pago)
  tex(scene, 'skin_iara_lua', 84, 100, (c) => drawIara(c, {
    glow: 'rgba(200,225,255,0.5)', hair: ['#f4f8ff', '#8a96b0'], tail: ['#e0ecff', '#5a6a9a'], fin: ['#ffffff', '#7a8ac0'],
    flower: '#cfe0ff', eye: '#5a7aff',
    extra: (cc) => {
      // lua crescente no cabelo e estrelinhas
      glowDot(cc, 30, 18, 3, '#ffffff');
      for (const [x, y] of [[20, 50], [64, 60], [24, 80]]) glowDot(cc, x, y, 1.6, '#e0ecff');
    },
  }));
  tex(scene, 'skin_boitata_azul', 64, 52, (c) => drawBoitata(c, {
    glow: 'rgba(90,170,255,0.6)', crest: ['#ffffff', '#3a8aff'], head: ['#bdf3ff', '#1e6bff'], snout: ['#9fdcff', '#1a4fc0'], eye: '#ffffff',
  }));
}

/** Mais skins da Iara e da Boitatá. */
export function buildSkinArt3(scene: Phaser.Scene) {
  // ---------------- Iara
  tex(scene, 'skin_iara_sol', 84, 100, (c) => drawIara(c, {
    glow: 'rgba(255,170,90,0.25)', hair: ['#a0452a', '#4a160c'], tail: ['#ffb36b', '#d2456b'], fin: ['#ffe0a8', '#e05a7a'],
    flower: '#fff2a8', eye: '#c2407f',
  }));
  tex(scene, 'skin_iara_funda', 84, 100, (c) => drawIara(c, {
    glow: 'rgba(60,200,255,0.45)', hair: ['#1a2a4a', '#060c1a'], tail: ['#2a4a9a', '#0a1440'], fin: ['#5fe8ff', '#1a3a8a'],
    flower: '#5fe8ff', eye: '#5fe8ff',
    extra: (cc) => {
      // pintas que brilham, como bichos do fundo do rio
      for (const [x, y] of [[38, 66], [46, 72], [41, 80], [50, 84], [66, 84]]) glowDot(cc, x, y, 1.8, '#7ff7ff');
    },
  }));
  tex(scene, 'skin_iara_rainha', 84, 100, (c) => drawIara(c, {
    glow: 'rgba(255,210,63,0.45)', hair: ['#3a2050', '#140a1e'], tail: ['#fff2a8', '#c48a00'], fin: ['#ffffff', '#d4a017'],
    flower: '#ffd23f', eye: '#1aa5b0',
    extra: (cc) => {
      // coroa de ouro
      shape(cc, () => {
        cc.moveTo(33, 19); cc.lineTo(35, 9); cc.lineTo(39, 15); cc.lineTo(43, 6); cc.lineTo(47, 15); cc.lineTo(51, 9); cc.lineTo(53, 19); cc.closePath();
      }, lin(cc, 0, 6, 0, 19, '#fff2a8', '#d4a017'), 2);
      glowDot(cc, 43, 13, 1.6, '#4fe3cf');
    },
  }));

  // ---------------- Boitatá
  tex(scene, 'skin_boitata_roxo', 64, 52, (c) => drawBoitata(c, {
    glow: 'rgba(200,120,255,0.45)', crest: ['#f0c8ff', '#9d4edd'], head: ['#e0aaff', '#7b2cbf'], snout: ['#c77dff', '#5a189a'], eye: '#3c096c',
  }));
  tex(scene, 'skin_boitata_brasa', 64, 52, (c) => drawBoitata(c, {
    glow: 'rgba(255,70,30,0.55)', crest: ['#ffcf4a', '#b3120a'], head: ['#ff6b3a', '#5a0a04'], snout: ['#e0401a', '#3a0602'], eye: '#ffe14a',
  }));
  tex(scene, 'skin_boitata_arco', 64, 52, (c) => {
    drawBoitata(c, {
      glow: 'rgba(255,124,242,0.5)', crest: ['#ffffff', '#7cf7ff'], head: ['#fff6fb', '#ff7cf2'], snout: ['#ffd1f5', '#c74ae0'], eye: '#3a0a5a',
    });
    // listras de arco-íris na crista
    const cols = ['#ff4d5e', '#ffb347', '#ffe066', '#4be06a', '#38c9f2', '#9d4edd'];
    cols.forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(14 + i * 5, 18 - (i % 2) * 4, 2.2, 0, TAU); c.fill(); });
  });
}
