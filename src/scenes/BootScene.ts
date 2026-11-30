import * as Phaser from 'phaser';

/**
 * Gera sprites provisórios por código (sem arquivos de imagem).
 * Depois trocamos por pixel art de verdade mantendo as mesmas chaves.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    const g = this.add.graphics();

    const make = (key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void) => {
      g.clear();
      draw(g);
      g.generateTexture(key, w, h);
    };

    // Saci: corpo escuro, gorro vermelho, olhos brancos
    make('saci', 32, 36, (g) => {
      g.fillStyle(0x000000, 0.25).fillEllipse(16, 33, 18, 5);
      g.fillStyle(0x5a3a22).fillCircle(16, 21, 10);
      g.fillStyle(0x5a3a22).fillRect(14, 28, 4, 6);
      g.fillStyle(0xd62828).fillTriangle(6, 14, 26, 14, 20, 0);
      g.fillStyle(0xffffff).fillCircle(12, 20, 2.5).fillCircle(20, 20, 2.5);
      g.fillStyle(0x111111).fillCircle(12.5, 20.5, 1).fillCircle(20.5, 20.5, 1);
    });

    // Formiga corrompida: pequena e rápida
    make('formiga', 18, 14, (g) => {
      g.fillStyle(0x3b2f3a).fillCircle(4, 7, 3.5).fillCircle(9, 7, 3).fillCircle(14, 7, 4);
      g.fillStyle(0xff3355).fillCircle(15.5, 6, 1.2);
    });

    // Capivara cinza: tanque lento
    make('capivara', 36, 26, (g) => {
      g.fillStyle(0x000000, 0.25).fillEllipse(18, 23, 30, 5);
      g.fillStyle(0x7d7680).fillEllipse(17, 14, 30, 18);
      g.fillStyle(0x6a6370).fillEllipse(29, 11, 12, 11);
      g.fillStyle(0xff3355).fillCircle(31, 9, 1.8);
    });

    // Cipó corrompido: espinhoso
    make('cipo', 30, 30, (g) => {
      g.fillStyle(0x3d5a33).fillCircle(15, 15, 11);
      g.fillStyle(0x2a3f24);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.fillTriangle(
          15 + Math.cos(a - 0.25) * 10, 15 + Math.sin(a - 0.25) * 10,
          15 + Math.cos(a + 0.25) * 10, 15 + Math.sin(a + 0.25) * 10,
          15 + Math.cos(a) * 15, 15 + Math.sin(a) * 15,
        );
      }
      g.fillStyle(0xb0ff4a).fillCircle(12, 13, 1.8).fillCircle(18, 13, 1.8);
    });

    // Cuca Corrompida: chefe
    make('cuca', 80, 80, (g) => {
      g.fillStyle(0x000000, 0.3).fillEllipse(40, 74, 60, 10);
      g.fillStyle(0x3f6b3a).fillCircle(40, 42, 30);
      g.fillStyle(0x5c2a6b).fillTriangle(10, 30, 70, 30, 40, 2);
      g.fillStyle(0xffe14a).fillCircle(30, 40, 6).fillCircle(50, 40, 6);
      g.fillStyle(0x111111).fillCircle(30, 41, 2.5).fillCircle(50, 41, 2.5);
      g.fillStyle(0x1d2e1a).fillRect(28, 56, 24, 5);
    });

    make('gem', 10, 12, (g) => {
      g.fillStyle(0x4ae3ff).fillTriangle(5, 0, 10, 6, 0, 6).fillTriangle(0, 6, 10, 6, 5, 12);
      g.fillStyle(0xc8f6ff).fillTriangle(5, 1, 7, 5, 3, 5);
    });

    make('coin', 10, 10, (g) => {
      g.fillStyle(0xffc933).fillCircle(5, 5, 5);
      g.fillStyle(0xffe58a).fillCircle(4, 4, 2);
    });

    make('leaf', 14, 8, (g) => {
      g.fillStyle(0x7ed957).fillEllipse(7, 4, 14, 7);
      g.lineStyle(1, 0x3f7d2a).lineBetween(1, 4, 13, 4);
    });

    make('whirl', 26, 26, (g) => {
      g.fillStyle(0xe8f4ff, 0.35).fillCircle(13, 13, 12);
      g.lineStyle(2, 0xffffff, 0.9).beginPath().arc(13, 13, 9, 0, Math.PI * 1.3).strokePath();
      g.lineStyle(2, 0xffffff, 0.6).beginPath().arc(13, 13, 5, Math.PI, Math.PI * 2.2).strokePath();
    });

    // Chão da mata
    make('grass', 64, 64, (g) => {
      g.fillStyle(0x24451f).fillRect(0, 0, 64, 64);
      const rnd = new Phaser.Math.RandomDataGenerator(['mata']);
      for (let i = 0; i < 28; i++) {
        g.fillStyle(rnd.pick([0x2d5426, 0x1d3a19, 0x335e2b]), 1);
        g.fillRect(rnd.between(0, 62), rnd.between(0, 62), 2, rnd.between(2, 4));
      }
    });

    g.destroy();
    this.scene.start('Menu');
  }
}
