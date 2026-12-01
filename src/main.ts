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
import { LoginScene } from './scenes/LoginScene';
import { ProfileScene } from './scenes/ProfileScene';
import { FriendsScene } from './scenes/FriendsScene';
import { RankingScene } from './scenes/RankingScene';
import { sound } from './audio/sound';
import { IS_TOUCH } from './ui/ui';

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
    // EXPAND: ocupa a janela inteira (sem faixas pretas); 1280×720 é a área mínima garantida
    mode: Phaser.Scale.EXPAND,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: { debug: false },
  },
  scene: [BootScene, MenuScene, SelectScene, GameScene, TreeScene, StoreScene, DailyScene, PassScene, LoginScene, ProfileScene, FriendsScene, RankingScene],
  dom: { createContainer: true },
});
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game; // inspeção em testes

// App instalável (ícone na tela do celular) e funcionamento offline
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => undefined));
}

// Celular: no primeiro toque, entra em tela cheia e trava na horizontal (quando o navegador deixa)
const standalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
if (IS_TOUCH && !standalone) {
  window.addEventListener('touchend', () => {
    const el = document.documentElement;
    if (document.fullscreenElement || !el.requestFullscreen) return;
    el.requestFullscreen({ navigationUI: 'hide' })
      .then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape'))
      .catch(() => undefined);
  }, { once: true });
}
// testes: os mesmos módulos que o jogo usa (só em desenvolvimento)
if (import.meta.env.DEV) {
  void Promise.all([import('./game/auth'), import('./game/save')]).then(([auth, save]) => {
    Object.assign(window, { __auth: auth, __save: save });
  });
}
