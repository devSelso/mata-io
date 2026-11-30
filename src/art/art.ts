import * as Phaser from 'phaser';

/**
 * Arte vetorial gerada por código (Canvas 2D): gradientes, contorno escuro
 * e sombra suave, no estilo "adesivo" dos survivor-likes modernos.
 * Quando tivermos arte final, basta carregar PNGs com as mesmas chaves.
 */

export type Ctx = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;
export const OUT = '#1b1420';

export function tex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Ctx) => void) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const t = scene.textures.createCanvas(key, w, h)!;
  const c = t.getContext();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  draw(c);
  t.refresh();
}

export function lin(c: Ctx, x0: number, y0: number, x1: number, y1: number, a: string, b: string) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}

export function rad(c: Ctx, x: number, y: number, r: number, a: string, b: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}

/** Preenche o caminho e contorna por cima. */
export function shape(c: Ctx, path: () => void, fill: string | CanvasGradient, lw = 3) {
  c.beginPath();
  path();
  c.fillStyle = fill;
  c.fill();
  if (lw > 0) {
    c.lineWidth = lw;
    c.strokeStyle = OUT;
    c.stroke();
  }
}

/** Traço grosso com contorno (pernas, braços, galhos). */
export function limb(c: Ctx, pts: number[], color: string, w: number) {
  const path = () => {
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  };
  path();
  c.strokeStyle = OUT;
  c.lineWidth = w + 5;
  c.stroke();
  path();
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}

export function softShadow(c: Ctx, x: number, y: number, rx: number, ry: number, a = 0.35) {
  c.save();
  c.translate(x, y);
  c.scale(1, ry / rx);
  c.fillStyle = rad(c, 0, 0, rx, `rgba(0,0,0,${a})`, 'rgba(0,0,0,0)');
  c.beginPath();
  c.arc(0, 0, rx, 0, TAU);
  c.fill();
  c.restore();
}

export function glowDot(c: Ctx, x: number, y: number, r: number, color: string) {
  c.fillStyle = rad(c, x, y, r * 2.6, color, 'rgba(0,0,0,0)');
  c.beginPath();
  c.arc(x, y, r * 2.6, 0, TAU);
  c.fill();
  c.fillStyle = '#fff6fb';
  c.beginPath();
  c.arc(x, y, r * 0.55, 0, TAU);
  c.fill();
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.globalAlpha = 0.85;
  c.fill();
  c.globalAlpha = 1;
}

/** Gerador pseudoaleatório com semente (o cenário sai sempre igual). */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildArt(scene: Phaser.Scene) {
  const W = scene.scale.width, H = scene.scale.height;

  // ------------------------------------------------------------ Saci (olhando para a direita)
  tex(scene, 'saci', 72, 92, (c) => {
    // perna única + pé
    limb(c, [34, 64, 35, 76, 36, 84], '#6b3f22', 8);
    shape(c, () => c.ellipse(41, 86, 9, 4.5, 0, 0, TAU), lin(c, 0, 82, 0, 90, '#7a4a2b', '#4a2a16'));
    // braço de trás
    limb(c, [28, 50, 21, 58, 19, 63], '#5b341c', 6);
    // bermuda vermelha
    shape(c, () => c.roundRect(23, 54, 24, 14, 6), lin(c, 0, 54, 0, 68, '#ff4d5e', '#b3122a'));
    // tronco
    shape(c, () => c.ellipse(35, 48, 12.5, 10, 0, 0, TAU), rad(c, 31, 43, 15, '#9a6239', '#5e361d'));
    // braço da frente segurando o cachimbo
    limb(c, [41, 49, 49, 52, 52, 45], '#7a4a2b', 6);
    // cabeça
    shape(c, () => c.arc(37, 31, 16, 0, TAU), rad(c, 32, 25, 20, '#a86d42', '#5e361d'));
    // bochecha
    c.fillStyle = 'rgba(255,120,110,0.35)';
    c.beginPath(); c.ellipse(46, 37, 4, 2.6, 0, 0, TAU); c.fill();
    // gorro vermelho caindo para a frente
    shape(c, () => {
      c.moveTo(20, 27);
      c.quadraticCurveTo(22, 5, 42, 6);
      c.quadraticCurveTo(60, 7, 64, 22);
      c.quadraticCurveTo(58, 17, 52, 21);
      c.quadraticCurveTo(38, 17, 20, 27);
    }, lin(c, 20, 6, 50, 28, '#ff5a6a', '#c0152f'));
    c.strokeStyle = 'rgba(255,255,255,0.45)';
    c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(27, 15); c.quadraticCurveTo(33, 9, 42, 9); c.stroke();
    // pompom
    shape(c, () => c.arc(64, 23, 3.5, 0, TAU), '#ffd6da', 2);
    // olhos
    shape(c, () => c.ellipse(40, 31, 5, 6, 0, 0, TAU), '#ffffff', 2);
    shape(c, () => c.ellipse(50, 30, 4, 5.5, 0, 0, TAU), '#ffffff', 2);
    c.fillStyle = OUT;
    c.beginPath(); c.arc(42, 32, 2.4, 0, TAU); c.arc(51.5, 31, 2.2, 0, TAU); c.fill();
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(42.8, 31, 0.9, 0, TAU); c.arc(52.2, 30, 0.8, 0, TAU); c.fill();
    // sorriso maroto
    shape(c, () => { c.moveTo(39, 39); c.quadraticCurveTo(46, 45, 52, 38); c.quadraticCurveTo(46, 41, 39, 39); }, '#ffffff', 2);
    // cachimbo
    limb(c, [50, 40, 58, 41], '#3b2a1e', 2.5);
    shape(c, () => c.roundRect(56, 33, 7, 9, 2), lin(c, 56, 0, 63, 0, '#8a5a35', '#4a2c18'), 2);
  });

  tex(scene, 'shadow', 56, 20, (c) => softShadow(c, 28, 10, 26, 9, 0.4));

  // ------------------------------------------------------------ inimigos (olhando para a direita)
  tex(scene, 'formiga', 48, 34, (c) => {
    softShadow(c, 24, 29, 20, 5);
    c.strokeStyle = OUT; c.lineWidth = 2.2;
    for (const [x0, dx] of [[16, -5], [22, 0], [28, 5]]) {
      c.beginPath(); c.moveTo(x0, 18); c.lineTo(x0 + dx, 27); c.stroke();
    }
    c.beginPath(); c.moveTo(35, 10); c.quadraticCurveTo(38, 2, 44, 3); c.stroke();
    c.beginPath(); c.moveTo(37, 11); c.quadraticCurveTo(43, 6, 46, 9); c.stroke();
    shape(c, () => c.ellipse(13, 17, 10, 8, 0, 0, TAU), rad(c, 10, 13, 12, '#6b4a7d', '#25162e'), 2.5);
    shape(c, () => c.ellipse(24, 17, 5.5, 5, 0, 0, TAU), rad(c, 22, 15, 7, '#6b4a7d', '#25162e'), 2.5);
    shape(c, () => c.ellipse(33, 14, 7, 6.5, 0, 0, TAU), rad(c, 31, 11, 9, '#7a5690', '#2a1934'), 2.5);
    glowDot(c, 36, 13, 2.4, '#ff3fbf');
  });

  tex(scene, 'capivara', 64, 46, (c) => {
    softShadow(c, 30, 40, 26, 6);
    for (const x of [16, 24, 36, 44]) limb(c, [x, 30, x, 37], '#4e3d31', 4);
    shape(c, () => c.ellipse(29, 24, 22, 13, 0, 0, TAU), lin(c, 0, 11, 0, 37, '#b2967c', '#6c5646'));
    c.fillStyle = 'rgba(110,90,140,0.75)';
    c.beginPath(); c.ellipse(20, 19, 7, 4, -0.4, 0, TAU); c.ellipse(31, 29, 6, 3, 0.2, 0, TAU); c.fill();
    shape(c, () => c.roundRect(40, 9, 18, 17, 7), lin(c, 0, 9, 0, 26, '#a68a70', '#6c5646'));
    shape(c, () => c.roundRect(51, 14, 9, 12, 4), '#5d4a3c', 2.5);
    shape(c, () => c.ellipse(43, 9, 3.5, 3, 0, 0, TAU), '#6c5646', 2);
    glowDot(c, 49, 15, 2.3, '#ff3b4f');
    c.fillStyle = OUT;
    c.beginPath(); c.arc(57, 18, 1.1, 0, TAU); c.fill();
  });

  tex(scene, 'cipo', 54, 54, (c) => {
    softShadow(c, 27, 47, 20, 5);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      shape(c, () => {
        c.moveTo(27 + Math.cos(a - 0.22) * 14, 24 + Math.sin(a - 0.22) * 14);
        c.lineTo(27 + Math.cos(a) * 24, 24 + Math.sin(a) * 24);
        c.lineTo(27 + Math.cos(a + 0.22) * 14, 24 + Math.sin(a + 0.22) * 14);
      }, '#2a4a2c', 2);
    }
    shape(c, () => c.arc(27, 24, 16, 0, TAU), rad(c, 22, 18, 20, '#5fa35a', '#1f3d25'));
    c.strokeStyle = 'rgba(190,110,255,0.85)';
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(14, 26); c.quadraticCurveTo(22, 20, 25, 33); c.stroke();
    c.beginPath(); c.moveTo(30, 12); c.quadraticCurveTo(36, 22, 41, 20); c.stroke();
    glowDot(c, 22, 22, 2.8, '#d9ff4a');
    glowDot(c, 33, 22, 2.8, '#d9ff4a');
    shape(c, () => { c.moveTo(21, 30); c.lineTo(24, 33); c.lineTo(27, 30); c.lineTo(30, 33); c.lineTo(33, 30); }, 'rgba(0,0,0,0)', 2);
  });

  tex(scene, 'cuca', 150, 160, (c) => {
    softShadow(c, 72, 148, 58, 10, 0.45);
    // manto
    shape(c, () => {
      c.moveTo(48, 70); c.lineTo(96, 70);
      c.quadraticCurveTo(122, 120, 118, 144);
      c.quadraticCurveTo(72, 152, 26, 144);
      c.quadraticCurveTo(22, 120, 48, 70);
    }, lin(c, 0, 70, 0, 150, '#7b3fa3', '#2c1240'), 4);
    c.strokeStyle = 'rgba(255,220,120,0.5)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(72, 78); c.lineTo(72, 142); c.stroke();
    // garras
    limb(c, [44, 96, 30, 112, 26, 106], '#4f8f45', 7);
    limb(c, [100, 96, 116, 108, 124, 100], '#4f8f45', 7);
    // capuz atrás da cabeça
    shape(c, () => c.ellipse(62, 52, 34, 30, 0, 0, TAU), lin(c, 0, 20, 0, 80, '#5c2a80', '#2c1240'), 4);
    // cabeça de jacaré
    shape(c, () => c.ellipse(70, 54, 26, 22, 0, 0, TAU), rad(c, 64, 44, 30, '#7fc461', '#2f5d2f'), 4);
    shape(c, () => c.roundRect(76, 50, 66, 22, 10), lin(c, 0, 50, 0, 72, '#76b85a', '#2f5d2f'), 4);
    c.fillStyle = '#f7f3e6';
    for (let x = 84; x < 138; x += 9) {
      c.beginPath(); c.moveTo(x, 66); c.lineTo(x + 4, 74); c.lineTo(x + 8, 66); c.fill();
    }
    c.fillStyle = OUT;
    c.beginPath(); c.arc(134, 55, 2, 0, TAU); c.arc(127, 55, 2, 0, TAU); c.fill();
    // olhos amarelos com pupila de fenda
    for (const x of [62, 82]) {
      shape(c, () => c.arc(x, 38, 9, 0, TAU), rad(c, x, 36, 10, '#fff58a', '#e8b400'), 3);
      c.fillStyle = OUT;
      c.beginPath(); c.ellipse(x + 1, 38, 2, 7, 0, 0, TAU); c.fill();
    }
    // escamas
    c.fillStyle = 'rgba(30,70,30,0.5)';
    for (const [x, y] of [[56, 60], [66, 66], [74, 60]]) { c.beginPath(); c.arc(x, y, 3, 0, TAU); c.fill(); }
  });

  // ------------------------------------------------------------ poderes e coletáveis
  tex(scene, 'whirl', 64, 64, (c) => {
    c.fillStyle = rad(c, 32, 32, 30, 'rgba(160,240,255,0.45)', 'rgba(160,240,255,0)');
    c.beginPath(); c.arc(32, 32, 30, 0, TAU); c.fill();
    for (let i = 0; i < 3; i++) {
      const a0 = (i / 3) * TAU;
      c.strokeStyle = `rgba(255,255,255,${0.95 - i * 0.2})`;
      c.lineWidth = 4 - i;
      c.beginPath();
      for (let t = 0; t <= 1; t += 0.05) {
        const a = a0 + t * 4, r = 4 + t * 20;
        const x = 32 + Math.cos(a) * r, y = 32 + Math.sin(a) * r;
        if (t === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }
  });

  tex(scene, 'leaf', 32, 16, (c) => {
    shape(c, () => {
      c.moveTo(2, 8);
      c.quadraticCurveTo(14, -3, 30, 8);
      c.quadraticCurveTo(14, 19, 2, 8);
    }, lin(c, 0, 0, 32, 16, '#c8ff7a', '#3f9a3a'), 2);
    c.strokeStyle = 'rgba(30,80,30,0.7)'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(4, 8); c.lineTo(28, 8); c.stroke();
  });

  const gem = (key: string, light: string, mid: string, dark: string) =>
    tex(scene, key, 30, 34, (c) => {
      c.fillStyle = rad(c, 15, 17, 15, light.replace(')', ',0.55)').replace('rgb', 'rgba'), 'rgba(0,0,0,0)');
      c.beginPath(); c.arc(15, 17, 15, 0, TAU); c.fill();
      shape(c, () => { c.moveTo(15, 5); c.lineTo(24, 15); c.lineTo(15, 29); c.lineTo(6, 15); c.closePath(); }, mid, 2);
      c.fillStyle = light; c.beginPath(); c.moveTo(15, 7); c.lineTo(21, 15); c.lineTo(15, 15); c.closePath(); c.fill();
      c.fillStyle = dark; c.beginPath(); c.moveTo(15, 15); c.lineTo(22, 16); c.lineTo(15, 27); c.closePath(); c.fill();
    });
  gem('gem1', 'rgb(200,250,255)', '#38c9f2', '#1677a8');
  gem('gem3', 'rgb(210,255,200)', '#4be06a', '#1d8a3a');
  gem('gem5', 'rgb(240,210,255)', '#b26bff', '#6427b0');

  tex(scene, 'coin', 22, 22, (c) => {
    shape(c, () => c.arc(11, 11, 9, 0, TAU), rad(c, 8, 7, 12, '#fff0a0', '#e0a000'), 2);
    c.strokeStyle = 'rgba(160,100,0,0.7)'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(11, 11, 5.5, 0, TAU); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.ellipse(8, 7, 2.5, 1.5, -0.6, 0, TAU); c.fill();
  });

  tex(scene, 'puff', 32, 32, (c) => {
    c.fillStyle = rad(c, 16, 16, 16, 'rgba(255,255,255,0.9)', 'rgba(255,255,255,0)');
    c.beginPath(); c.arc(16, 16, 16, 0, TAU); c.fill();
  });

  tex(scene, 'spark', 16, 16, (c) => {
    c.fillStyle = rad(c, 8, 8, 8, 'rgba(255,255,230,1)', 'rgba(255,200,80,0)');
    c.beginPath(); c.arc(8, 8, 8, 0, TAU); c.fill();
  });

  // ------------------------------------------------------------ cenário
  tex(scene, 'ground', 256, 256, (c) => {
    const r = rng(7);
    c.fillStyle = '#2c5a3c';
    c.fillRect(0, 0, 256, 256);
    // manchas suaves (repetem nas bordas para o ladrilho não ter costura)
    for (let i = 0; i < 46; i++) {
      const x = r() * 256, y = r() * 256, rr = 20 + r() * 50;
      const col = ['rgba(64,118,78,0.22)', 'rgba(30,70,45,0.25)', 'rgba(80,130,70,0.16)'][i % 3];
      for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
        c.fillStyle = rad(c, x + ox, y + oy, rr, col, 'rgba(0,0,0,0)');
        c.beginPath(); c.arc(x + ox, y + oy, rr, 0, TAU); c.fill();
      }
    }
    // tufos de grama
    for (let i = 0; i < 160; i++) {
      const x = r() * 250 + 3, y = r() * 250 + 3;
      c.strokeStyle = r() < 0.5 ? 'rgba(110,170,100,0.55)' : 'rgba(20,50,30,0.5)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(x, y); c.lineTo(x - 2, y - 5);
      c.moveTo(x, y); c.lineTo(x + 1, y - 6);
      c.moveTo(x, y); c.lineTo(x + 3, y - 4);
      c.stroke();
    }
    // florzinhas
    for (let i = 0; i < 7; i++) {
      const x = r() * 240 + 8, y = r() * 240 + 8;
      c.fillStyle = r() < 0.5 ? '#ffe27a' : '#ffffff';
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU;
        c.beginPath(); c.arc(x + Math.cos(a) * 2.2, y + Math.sin(a) * 2.2, 1.6, 0, TAU); c.fill();
      }
      c.fillStyle = '#e07a1f'; c.beginPath(); c.arc(x, y, 1.3, 0, TAU); c.fill();
    }
  });

  const bush = (key: string, a: string, b: string) =>
    tex(scene, key, 92, 72, (c) => {
      softShadow(c, 46, 62, 40, 8, 0.4);
      for (const [x, y, rr] of [[28, 42, 20], [62, 42, 20], [45, 30, 24], [44, 48, 20]]) {
        shape(c, () => c.arc(x, y, rr, 0, TAU), rad(c, x - 6, y - 8, rr + 8, a, b), 3);
      }
      c.fillStyle = 'rgba(255,255,255,0.18)';
      c.beginPath(); c.ellipse(38, 20, 8, 4, -0.4, 0, TAU); c.fill();
      for (const [x, y] of [[30, 38], [58, 44], [48, 26]]) {
        c.fillStyle = '#ff6b6b'; c.beginPath(); c.arc(x, y, 2.6, 0, TAU); c.fill();
      }
    });
  bush('bush', '#5fae57', '#22502c');
  bush('bush2', '#4a9a5a', '#1b4530');

  tex(scene, 'rock', 60, 44, (c) => {
    softShadow(c, 30, 37, 26, 6);
    shape(c, () => { c.moveTo(8, 34); c.lineTo(14, 14); c.lineTo(30, 6); c.lineTo(48, 12); c.lineTo(54, 32); c.closePath(); },
      lin(c, 0, 6, 0, 36, '#a7b0b8', '#5c646e'));
    c.fillStyle = 'rgba(255,255,255,0.25)';
    c.beginPath(); c.moveTo(16, 16); c.lineTo(30, 9); c.lineTo(36, 14); c.lineTo(20, 20); c.closePath(); c.fill();
    c.fillStyle = 'rgba(80,140,70,0.8)';
    c.beginPath(); c.ellipse(22, 33, 9, 3, 0, 0, TAU); c.fill();
  });

  tex(scene, 'mushroom', 34, 38, (c) => {
    softShadow(c, 17, 33, 13, 4);
    shape(c, () => c.roundRect(13, 18, 8, 14, 3), '#f2e6d0', 2.5);
    shape(c, () => { c.moveTo(3, 20); c.quadraticCurveTo(17, -2, 31, 20); c.closePath(); }, lin(c, 0, 4, 0, 20, '#ff6b6b', '#b8162a'), 2.5);
    c.fillStyle = '#fff';
    for (const [x, y, rr] of [[11, 14, 2.4], [20, 9, 2], [25, 16, 1.8]]) { c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fill(); }
  });

  tex(scene, 'fern', 60, 50, (c) => {
    softShadow(c, 30, 44, 22, 5);
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.42;
      const ex = 30 + Math.cos(a) * 26, ey = 42 + Math.sin(a) * 30;
      limb(c, [30, 42, (30 + ex) / 2 + Math.cos(a + 1.2) * 4, (42 + ey) / 2, ex, ey], i % 2 ? '#4f9c4f' : '#3d8a46', 4);
    }
  });

  tex(scene, 'vignette', W, H, (c) => {
    const g = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.65);
    g.addColorStop(0, 'rgba(4,14,10,0)');
    g.addColorStop(1, 'rgba(4,14,10,0.62)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  });

  // ------------------------------------------------------------ Árvore-Mãe
  tex(scene, 'tree', 380, 420, (c) => {
    c.fillStyle = rad(c, 190, 170, 190, 'rgba(255,230,140,0.28)', 'rgba(255,230,140,0)');
    c.beginPath(); c.arc(190, 170, 190, 0, TAU); c.fill();
    softShadow(c, 190, 396, 150, 18, 0.45);
    // raízes
    for (const [x, dx] of [[150, -70], [170, -30], [210, 30], [230, 75]]) {
      limb(c, [x, 340, x + dx * 0.5, 375, x + dx, 392], '#6b4428', 12);
    }
    // tronco
    shape(c, () => {
      c.moveTo(150, 390); c.quadraticCurveTo(165, 300, 158, 210);
      c.lineTo(222, 210); c.quadraticCurveTo(215, 300, 232, 390); c.closePath();
    }, lin(c, 150, 0, 232, 0, '#8a5a35', '#4a2c18'), 4);
    c.strokeStyle = 'rgba(30,15,5,0.45)'; c.lineWidth = 3;
    for (const x of [175, 192, 208]) { c.beginPath(); c.moveTo(x, 230); c.quadraticCurveTo(x - 6, 300, x + 2, 380); c.stroke(); }
    // copa
    for (const [x, y, rr, a, b] of [
      [110, 170, 70, '#4f9c4f', '#1f4a2a'], [270, 170, 70, '#4f9c4f', '#1f4a2a'],
      [190, 110, 90, '#64b35c', '#24552f'], [150, 200, 66, '#58a656', '#22502c'], [235, 205, 66, '#58a656', '#22502c'],
    ] as const) {
      shape(c, () => c.arc(x, y, rr, 0, TAU), rad(c, x - rr * 0.3, y - rr * 0.4, rr * 1.3, a, b), 4);
    }
    c.fillStyle = 'rgba(255,255,255,0.15)';
    c.beginPath(); c.ellipse(160, 60, 34, 14, -0.4, 0, TAU); c.fill();
    // frutos dourados
    for (const [x, y] of [[120, 150], [200, 80], [262, 140], [168, 200], [238, 215], [295, 190], [90, 190], [205, 150]]) {
      glowDot(c, x, y, 6, '#ffd23f');
    }
  });
}
