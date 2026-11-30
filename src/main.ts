import * as Phaser from 'phaser';
import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { GameScene } from './scenes/GameScene';
import { TreeScene } from './scenes/TreeScene';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: '#0b1a14',
  antialias: true,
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
  scene: [BootScene, MenuScene, GameScene, TreeScene],
});
