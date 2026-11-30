import * as Phaser from 'phaser';
import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { GameScene } from './scenes/GameScene';
import { TreeScene } from './scenes/TreeScene';
import { SelectScene } from './scenes/SelectScene';
import { StoreScene } from './scenes/StoreScene';
import { DailyScene } from './scenes/DailyScene';
import { PassScene } from './scenes/PassScene';
import { sound } from './audio/sound';

if (import.meta.env.DEV) (window as unknown as { __sound: typeof sound }).__sound = sound; // inspeção em testes

// o navegador só toca som depois da primeira interação
for (const ev of ['pointerdown', 'keydown', 'touchstart']) {
  window.addEventListener(ev, () => sound.unlock(), { capture: true });
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: '#0b1a14',
  antialias: true,
  audio: { noAudio: true }, // usamos nosso próprio sintetizador (src/audio/sound.ts)
  // ?bg = só para testes automatizados: continua rodando com a aba escondida
  ...(new URLSearchParams(location.search).has('bg') ? { disableVisibilityChange: true, fps: { forceSetTimeOut: true, target: 60 } } : {}),
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: { debug: false },
  },
  scene: [BootScene, MenuScene, SelectScene, GameScene, TreeScene, StoreScene, DailyScene, PassScene],
});
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game; // inspeção em testes
