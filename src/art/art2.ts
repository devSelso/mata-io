import * as Phaser from 'phaser';
import { glowDot, lin, limb, OUT, rad, shape, softShadow, tex, TAU } from './art';

/** Heróis novos, inimigos novos e efeitos das armas novas. */
export function buildArt2(scene: Phaser.Scene) {
  // ------------------------------------------------------------ Curupira: cabelo de fogo e pés virados para trás
  tex(scene, 'curupira', 76, 96, (c) => {
    // brilho do cabelo
    c.fillStyle = rad(c, 38, 20, 34, 'rgba(255,140,40,0.35)', 'rgba(255,140,40,0)');
    c.beginPath(); c.arc(38, 20, 34, 0, TAU); c.fill();
    // pernas e pés virados para trás (apontam para a esquerda)
    limb(c, [32, 64, 30, 82], '#b97a4a', 7);
    limb(c, [41, 64, 43, 82], '#a86b3f', 7);
    shape(c, () => c.ellipse(25, 86, 8, 4, 0, 0, TAU), '#8a5533', 2.5);
    shape(c, () => c.ellipse(38, 86, 8, 4, 0, 0, TAU), '#8a5533', 2.5);
    // braço de trás
    limb(c, [30, 50, 22, 60], '#9a6239', 6);
    // tronco
    shape(c, () => c.ellipse(36, 52, 12, 11, 0, 0, TAU), rad(c, 32, 46, 16, '#d69a68', '#8a5533'));
    // saia de folhas
    for (const [x, a] of [[25, -0.4], [31, -0.15], [37, 0.1], [43, 0.35], [48, 0.6]] as const) {
      shape(c, () => c.ellipse(x, 65, 5, 9, a, 0, TAU), lin(c, 0, 56, 0, 74, '#7ad35a', '#2e7d32'), 2);
    }
    // braço da frente
    limb(c, [44, 50, 52, 56, 56, 50], '#c98a5a', 6);
    // cabeça e orelha pontuda
    shape(c, () => c.arc(39, 33, 15, 0, TAU), rad(c, 34, 27, 19, '#e0a675', '#8a5533'));
    shape(c, () => { c.moveTo(27, 32); c.lineTo(19, 27); c.lineTo(27, 38); }, '#c98a5a', 2.5);
    // cabelo de fogo
    shape(c, () => {
      c.moveTo(24, 30);
      c.lineTo(20, 14); c.lineTo(28, 20); c.lineTo(28, 3); c.lineTo(36, 16);
      c.lineTo(41, 0); c.lineTo(45, 15); c.lineTo(54, 5); c.lineTo(52, 20); c.lineTo(60, 17); c.lineTo(54, 28);
      c.quadraticCurveTo(40, 20, 24, 30);
    }, lin(c, 0, 0, 0, 30, '#ffe066', '#ff3b1f'), 2.5);
    // olhos verdes marotos
    shape(c, () => c.ellipse(42, 33, 4.5, 5, 0, 0, TAU), '#fff', 2);
    shape(c, () => c.ellipse(51, 32, 3.8, 4.6, 0, 0, TAU), '#fff', 2);
    c.fillStyle = '#2e9e4a';
    c.beginPath(); c.arc(43.5, 34, 2.4, 0, TAU); c.arc(52, 33, 2.1, 0, TAU); c.fill();
    c.fillStyle = OUT;
    c.beginPath(); c.arc(43.8, 34, 1.1, 0, TAU); c.arc(52.2, 33, 1, 0, TAU); c.fill();
    shape(c, () => { c.moveTo(41, 41); c.quadraticCurveTo(47, 45, 52, 40); }, 'rgba(0,0,0,0)', 2);
  });

  // ------------------------------------------------------------ Iara: sereia de cabelo longo
  tex(scene, 'iara', 84, 100, (c) => {
    c.fillStyle = rad(c, 42, 60, 40, 'rgba(90,230,220,0.25)', 'rgba(90,230,220,0)');
    c.beginPath(); c.arc(42, 60, 40, 0, TAU); c.fill();
    // cabelo atrás (cai pelas costas)
    shape(c, () => {
      c.moveTo(30, 22); c.quadraticCurveTo(14, 40, 18, 70); c.quadraticCurveTo(26, 64, 30, 72);
      c.quadraticCurveTo(34, 52, 44, 40); c.closePath();
    }, lin(c, 0, 20, 0, 72, '#3a2050', '#140a1e'), 3);
    // cauda
    shape(c, () => {
      c.moveTo(32, 58); c.quadraticCurveTo(30, 78, 42, 86); c.quadraticCurveTo(50, 90, 58, 84);
      c.quadraticCurveTo(52, 82, 50, 76); c.quadraticCurveTo(54, 64, 52, 56); c.closePath();
    }, lin(c, 30, 56, 56, 90, '#4fe3cf', '#14707f'), 3);
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1.4;
    for (const [x, y] of [[38, 64], [44, 66], [40, 72], [46, 74], [44, 80]]) { c.beginPath(); c.arc(x, y, 3, 0.2, Math.PI - 0.2); c.stroke(); }
    // nadadeira
    shape(c, () => { c.moveTo(56, 84); c.quadraticCurveTo(70, 76, 76, 84); c.quadraticCurveTo(68, 88, 74, 96); c.quadraticCurveTo(62, 94, 56, 84); },
      lin(c, 56, 76, 76, 96, '#8ff7e8', '#1d8a96'), 3);
    // tronco
    shape(c, () => c.ellipse(42, 50, 10, 10, 0, 0, TAU), rad(c, 39, 45, 14, '#f0c09a', '#b07a55'));
    shape(c, () => { c.ellipse(38, 48, 4, 3.5, 0, 0, TAU); c.ellipse(46, 48, 4, 3.5, 0, 0, TAU); }, '#ff8fb1', 2);
    limb(c, [50, 48, 58, 44, 62, 38], '#e8b48c', 5);
    // cabeça
    shape(c, () => c.arc(43, 30, 13, 0, TAU), rad(c, 39, 25, 17, '#f7cfa8', '#b07a55'));
    // franja
    shape(c, () => { c.moveTo(30, 28); c.quadraticCurveTo(36, 12, 52, 18); c.quadraticCurveTo(46, 20, 44, 26); c.quadraticCurveTo(38, 22, 30, 28); },
      lin(c, 0, 14, 0, 28, '#4a2a66', '#1a0f24'), 2.5);
    // flor
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      c.fillStyle = '#ff6fa3';
      c.beginPath(); c.arc(32 + Math.cos(a) * 3, 20 + Math.sin(a) * 3, 2.4, 0, TAU); c.fill();
    }
    c.fillStyle = '#ffe066'; c.beginPath(); c.arc(32, 20, 1.6, 0, TAU); c.fill();
    // olhos
    shape(c, () => c.ellipse(45, 30, 3.6, 4.4, 0, 0, TAU), '#fff', 1.8);
    shape(c, () => c.ellipse(52, 29.5, 3, 4, 0, 0, TAU), '#fff', 1.8);
    c.fillStyle = '#1aa5b0';
    c.beginPath(); c.arc(46, 31, 2, 0, TAU); c.arc(52.6, 30.4, 1.8, 0, TAU); c.fill();
    c.strokeStyle = OUT; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(45, 37); c.quadraticCurveTo(49, 39.5, 52, 36.5); c.stroke();
  });

  // ------------------------------------------------------------ Boitatá: cabeça de cobra de fogo + segmentos
  tex(scene, 'boitata', 64, 52, (c) => {
    c.fillStyle = rad(c, 30, 26, 30, 'rgba(255,170,40,0.5)', 'rgba(255,120,20,0)');
    c.beginPath(); c.arc(30, 26, 30, 0, TAU); c.fill();
    // crista de fogo
    shape(c, () => {
      c.moveTo(10, 22); c.lineTo(14, 6); c.lineTo(20, 16); c.lineTo(26, 2); c.lineTo(31, 15); c.lineTo(38, 5); c.lineTo(40, 20); c.closePath();
    }, lin(c, 0, 0, 0, 22, '#fff27a', '#ff5a1f'), 2);
    // cabeça
    shape(c, () => { c.ellipse(28, 30, 20, 14, 0, 0, TAU); }, rad(c, 24, 24, 24, '#ffcf4a', '#d9480f'));
    shape(c, () => c.roundRect(34, 26, 24, 14, 7), lin(c, 0, 26, 0, 40, '#ffb43a', '#c2410c'));
    // olhos enormes e brilhantes
    glowDot(c, 30, 24, 5.5, '#fffbe0');
    c.fillStyle = '#ff2a00'; c.beginPath(); c.ellipse(31, 24, 1.6, 4, 0, 0, TAU); c.fill();
    c.fillStyle = OUT; c.beginPath(); c.arc(55, 31, 1.3, 0, TAU); c.fill();
    // língua
    c.strokeStyle = '#ff3b6b'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(58, 36); c.lineTo(63, 38); c.moveTo(60, 37); c.lineTo(63, 34); c.stroke();
  });

  tex(scene, 'fireseg', 44, 44, (c) => {
    const g = c.createRadialGradient(22, 22, 0, 22, 22, 22);
    g.addColorStop(0, 'rgba(255,250,200,1)');
    g.addColorStop(0.35, 'rgba(255,190,60,0.95)');
    g.addColorStop(0.7, 'rgba(240,80,20,0.6)');
    g.addColorStop(1, 'rgba(200,40,10,0)');
    c.fillStyle = g; c.beginPath(); c.arc(22, 22, 22, 0, TAU); c.fill();
  });

  tex(scene, 'flame', 40, 52, (c) => {
    const g = c.createLinearGradient(0, 4, 0, 50);
    g.addColorStop(0, 'rgba(255,240,140,0.0)');
    g.addColorStop(0.3, 'rgba(255,200,60,0.9)');
    g.addColorStop(0.75, 'rgba(255,90,20,0.85)');
    g.addColorStop(1, 'rgba(180,30,10,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(20, 2); c.quadraticCurveTo(34, 22, 32, 36); c.quadraticCurveTo(28, 50, 20, 50);
    c.quadraticCurveTo(12, 50, 8, 36); c.quadraticCurveTo(6, 22, 20, 2); c.fill();
    c.fillStyle = 'rgba(255,255,220,0.8)';
    c.beginPath(); c.ellipse(20, 38, 5, 8, 0, 0, TAU); c.fill();
  });

  tex(scene, 'footprint', 48, 36, (c) => {
    c.fillStyle = rad(c, 24, 18, 24, 'rgba(160,255,120,0.45)', 'rgba(160,255,120,0)');
    c.beginPath(); c.arc(24, 18, 24, 0, TAU); c.fill();
    const foot = (x: number, y: number) => {
      c.fillStyle = 'rgba(40,90,30,0.85)';
      c.beginPath(); c.ellipse(x, y, 6, 9, 0, 0, TAU); c.fill();
      for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(x - 5 + i * 2.5, y + 11, 1.6, 0, TAU); c.fill(); }
    };
    foot(16, 13); foot(31, 17);
  });

  tex(scene, 'note', 30, 34, (c) => {
    c.fillStyle = rad(c, 14, 18, 16, 'rgba(255,120,200,0.55)', 'rgba(255,120,200,0)');
    c.beginPath(); c.arc(14, 18, 16, 0, TAU); c.fill();
    shape(c, () => c.ellipse(11, 25, 6, 4.5, -0.4, 0, TAU), lin(c, 0, 20, 0, 30, '#ffd1ec', '#ff4fa8'), 2);
    limb(c, [16, 24, 16, 6], '#ff7cc2', 2.5);
    shape(c, () => { c.moveTo(16, 6); c.quadraticCurveTo(24, 8, 25, 15); c.quadraticCurveTo(22, 11, 16, 12); }, '#ff7cc2', 2);
  });

  // projéteis próprios de cada lenda
  tex(scene, 'smokeball', 30, 30, (c) => {
    c.fillStyle = rad(c, 15, 15, 15, 'rgba(240,240,240,0.95)', 'rgba(200,200,210,0)');
    c.beginPath(); c.arc(15, 15, 15, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.9)';
    for (const [x, y, r] of [[11, 13, 6], [18, 12, 5], [15, 18, 6]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  });

  tex(scene, 'bubble', 28, 28, (c) => {
    c.fillStyle = rad(c, 14, 14, 14, 'rgba(120,240,255,0.25)', 'rgba(60,200,255,0.55)');
    c.beginPath(); c.arc(14, 14, 12, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(200,250,255,0.95)'; c.lineWidth = 2;
    c.beginPath(); c.arc(14, 14, 12, 0, TAU); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.9)';
    c.beginPath(); c.ellipse(10, 9, 3.5, 2.2, -0.6, 0, TAU); c.fill();
  });

  tex(scene, 'fireball', 34, 34, (c) => {
    const g = c.createRadialGradient(17, 17, 0, 17, 17, 17);
    g.addColorStop(0, 'rgba(255,255,220,1)');
    g.addColorStop(0.35, 'rgba(255,200,60,1)');
    g.addColorStop(0.7, 'rgba(255,90,20,0.8)');
    g.addColorStop(1, 'rgba(200,30,10,0)');
    c.fillStyle = g; c.beginPath(); c.arc(17, 17, 17, 0, TAU); c.fill();
  });

  tex(scene, 'heart', 30, 28, (c) => {
    c.fillStyle = rad(c, 15, 14, 15, 'rgba(255,90,110,0.5)', 'rgba(255,90,110,0)');
    c.beginPath(); c.arc(15, 14, 15, 0, TAU); c.fill();
    shape(c, () => {
      c.moveTo(15, 24);
      c.bezierCurveTo(2, 15, 4, 4, 10, 5);
      c.bezierCurveTo(13, 5, 15, 8, 15, 10);
      c.bezierCurveTo(15, 8, 17, 5, 20, 5);
      c.bezierCurveTo(26, 4, 28, 15, 15, 24);
    }, lin(c, 0, 4, 0, 24, '#ff8a9a', '#d61f3c'), 2);
    c.fillStyle = 'rgba(255,255,255,0.7)';
    c.beginPath(); c.ellipse(10, 9, 2.5, 1.6, -0.6, 0, TAU); c.fill();
  });

  tex(scene, 'spit', 22, 22, (c) => {
    c.fillStyle = rad(c, 11, 11, 11, 'rgba(230,255,120,1)', 'rgba(120,255,60,0)');
    c.beginPath(); c.arc(11, 11, 11, 0, TAU); c.fill();
    c.fillStyle = '#ffffe0'; c.beginPath(); c.arc(11, 11, 3, 0, TAU); c.fill();
  });

  // ------------------------------------------------------------ inimigos novos (olhando para a direita)
  tex(scene, 'morcego', 60, 44, (c) => {
    softShadow(c, 30, 40, 14, 3.5, 0.3);
    const wing = (dir: number) => shape(c, () => {
      c.moveTo(30, 16);
      c.quadraticCurveTo(30 + dir * 14, 2, 30 + dir * 28, 8);
      c.quadraticCurveTo(30 + dir * 22, 14, 30 + dir * 24, 22);
      c.quadraticCurveTo(30 + dir * 16, 18, 30 + dir * 12, 26);
      c.quadraticCurveTo(30 + dir * 8, 20, 30, 24);
    }, lin(c, 0, 4, 0, 26, '#5b3a75', '#26153a'), 2.5);
    wing(-1); wing(1);
    shape(c, () => c.ellipse(30, 19, 8, 9, 0, 0, TAU), rad(c, 28, 15, 11, '#6b4a85', '#2a1934'), 2.5);
    shape(c, () => { c.moveTo(25, 12); c.lineTo(24, 4); c.lineTo(29, 10); }, '#3a2450', 2);
    shape(c, () => { c.moveTo(35, 12); c.lineTo(36, 4); c.lineTo(31, 10); }, '#3a2450', 2);
    glowDot(c, 27, 18, 1.8, '#ff3b4f');
    glowDot(c, 33, 18, 1.8, '#ff3b4f');
  });

  tex(scene, 'sapo', 56, 46, (c) => {
    softShadow(c, 28, 40, 22, 5);
    limb(c, [14, 34, 8, 40], '#5c6b2e', 6);
    limb(c, [42, 34, 48, 40], '#5c6b2e', 6);
    shape(c, () => c.ellipse(28, 28, 21, 14, 0, 0, TAU), lin(c, 0, 14, 0, 42, '#8a9a4a', '#4a5520'));
    c.fillStyle = 'rgba(190,110,255,0.8)';
    for (const [x, y, r] of [[16, 24, 2.6], [24, 20, 2], [20, 32, 2.2], [36, 22, 1.8]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    shape(c, () => c.arc(38, 15, 6, 0, TAU), '#7d8c3e', 2.5);
    shape(c, () => c.arc(47, 17, 5.5, 0, TAU), '#7d8c3e', 2.5);
    glowDot(c, 39, 14, 2.6, '#ffd23f');
    glowDot(c, 48, 16, 2.4, '#ffd23f');
    c.strokeStyle = OUT; c.lineWidth = 2;
    c.beginPath(); c.moveTo(34, 30); c.quadraticCurveTo(44, 34, 50, 25); c.stroke();
  });

  tex(scene, 'vagalume', 44, 46, (c) => {
    softShadow(c, 22, 42, 12, 3, 0.3);
    c.fillStyle = 'rgba(200,230,255,0.45)';
    c.strokeStyle = 'rgba(30,20,40,0.8)'; c.lineWidth = 1.5;
    for (const a of [-0.5, 0.5]) { c.beginPath(); c.ellipse(20, 12, 6, 12, a, 0, TAU); c.fill(); c.stroke(); }
    glowDot(c, 13, 24, 7, '#d4ff4a');
    shape(c, () => c.ellipse(14, 24, 8, 7, 0, 0, TAU), 'rgba(210,255,90,0.75)', 2);
    shape(c, () => c.ellipse(25, 22, 6, 5.5, 0, 0, TAU), rad(c, 24, 20, 8, '#5a3d6a', '#24152e'), 2);
    shape(c, () => c.arc(32, 20, 5, 0, TAU), rad(c, 31, 18, 7, '#6b4a85', '#2a1934'), 2);
    glowDot(c, 34, 19, 1.6, '#ff3b4f');
    c.strokeStyle = OUT; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(34, 16); c.quadraticCurveTo(38, 8, 42, 9); c.stroke();
  });

  tex(scene, 'lobisomem', 120, 130, (c) => {
    softShadow(c, 58, 120, 42, 9, 0.45);
    // pernas
    limb(c, [44, 92, 40, 116, 46, 118], '#4a3f45', 11);
    limb(c, [70, 92, 74, 116, 82, 118], '#4a3f45', 11);
    // braço de trás
    limb(c, [42, 58, 28, 82, 22, 92], '#3e3439', 10);
    // corpo peludo
    shape(c, () => {
      c.moveTo(36, 96); c.lineTo(30, 70); c.lineTo(36, 46); c.lineTo(48, 36); c.lineTo(76, 36);
      c.lineTo(86, 50); c.lineTo(84, 74); c.lineTo(80, 96); c.lineTo(70, 90); c.lineTo(60, 98); c.lineTo(50, 90); c.closePath();
    }, lin(c, 0, 36, 0, 98, '#6e6268', '#352c31'), 4);
    shape(c, () => c.ellipse(62, 66, 14, 18, 0, 0, TAU), 'rgba(140,125,120,0.7)', 0);
    // braço da frente com garras
    limb(c, [80, 54, 96, 74, 100, 86], '#5a4e54', 10);
    c.strokeStyle = '#f2ead8'; c.lineWidth = 2.5;
    for (const dx of [-4, 0, 4]) { c.beginPath(); c.moveTo(100 + dx, 88); c.lineTo(102 + dx, 96); c.stroke(); }
    // cabeça de lobo
    shape(c, () => c.ellipse(66, 30, 20, 18, 0, 0, TAU), rad(c, 60, 22, 24, '#7a6e74', '#3a3035'), 4);
    shape(c, () => c.roundRect(76, 28, 30, 16, 8), lin(c, 0, 28, 0, 44, '#6e6268', '#3a3035'), 3.5);
    shape(c, () => { c.moveTo(52, 18); c.lineTo(50, 0); c.lineTo(62, 12); }, '#4a3f45', 3);
    shape(c, () => { c.moveTo(66, 14); c.lineTo(70, -2); c.lineTo(76, 14); }, '#4a3f45', 3);
    c.fillStyle = '#f7f3e6';
    for (let x = 80; x < 104; x += 6) { c.beginPath(); c.moveTo(x, 42); c.lineTo(x + 3, 48); c.lineTo(x + 6, 42); c.fill(); }
    c.fillStyle = OUT; c.beginPath(); c.arc(104, 31, 2.6, 0, TAU); c.fill();
    glowDot(c, 70, 26, 3.6, '#ff2a2a');
  });
}

/** Tocos de árvore do pódio do ranking (alturas diferentes para 1º, 2º e 3º). */
export function buildPodiumArt(scene: Phaser.Scene) {
  const stump = (key: string, h: number) => tex(scene, key, 150, h + 40, (c) => {
    const top = 22, w = 120, x0 = 15;
    // corpo
    shape(c, () => {
      c.moveTo(x0, top); c.lineTo(x0, top + h);
      c.quadraticCurveTo(x0 + w / 2, top + h + 18, x0 + w, top + h);
      c.lineTo(x0 + w, top);
      c.closePath();
    }, lin(c, x0, 0, x0 + w, 0, '#7a4f2c', '#3e2614'), 3);
    // raízes
    for (const [x, d] of [[x0 + 6, -14], [x0 + w - 6, 14]] as const) {
      limb(c, [x, top + h - 18, x + d, top + h + 6], '#5a3a20', 9);
    }
    // casca (linhas)
    c.strokeStyle = 'rgba(20,10,4,0.45)'; c.lineWidth = 2.5;
    for (const x of [x0 + 26, x0 + 58, x0 + 92]) { c.beginPath(); c.moveTo(x, top + 18); c.quadraticCurveTo(x - 4, top + h / 2, x + 2, top + h - 6); c.stroke(); }
    // topo com anéis
    shape(c, () => c.ellipse(x0 + w / 2, top, w / 2, 18, 0, 0, TAU), rad(c, x0 + w / 2, top, w / 2, '#e8c48a', '#b98a52'), 3);
    c.strokeStyle = 'rgba(120,80,40,0.55)'; c.lineWidth = 1.6;
    for (const r of [12, 26, 40]) { c.beginPath(); c.ellipse(x0 + w / 2, top, r, r * 0.3, 0, 0, TAU); c.stroke(); }
  });
  stump('stump1', 190);
  stump('stump2', 140);
  stump('stump3', 105);
}
